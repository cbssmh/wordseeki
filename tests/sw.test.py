"""Service worker: an update replaces the old cache, and a stalled network does not delay opening."""
import functools, http.server, pathlib, re, shutil, tempfile, threading, time
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
site = pathlib.Path(tempfile.mkdtemp()) / 'app'
shutil.copytree(ROOT, site, ignore=shutil.ignore_patterns('.git', 'tests'))
stall = threading.Event()

class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if stall.is_set():
            time.sleep(20)  # weak signal: connected, but nothing arrives
        super().do_GET()
    def log_message(self, *args):
        pass

class Server(http.server.ThreadingHTTPServer):
    daemon_threads = True
    def handle_error(self, *args):
        pass

server = Server(('localhost', 8767), functools.partial(Handler, directory=str(site)))
threading.Thread(target=server.serve_forever, daemon=True).start()
keys = "caches.keys()"
ready = "navigator.serviceWorker.ready.then(() => 1)"

with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context()
    page = ctx.new_page()
    page.goto('http://localhost:8767/')
    page.evaluate(ready)
    page.wait_for_timeout(1500)
    old = page.evaluate(keys)

    # Ship an update: new page title and a new cache name.
    sw = (site / 'sw.js').read_text()
    changed, n = re.subn(r"(const CACHE = [^;]+);", r"\1 + '-next';", sw)
    assert n == 1
    (site / 'sw.js').write_text(changed)
    html = (site / 'index.html').read_text()
    (site / 'index.html').write_text(html.replace('<title>Word Seeki<', '<title>Word Seeki next<'))
    page.reload()
    for _ in range(50):
        if page.evaluate(keys) == [old[0] + '-next']:
            break
        page.wait_for_timeout(200)
    assert page.evaluate(keys) == [old[0] + '-next'], f'caches after update: {page.evaluate(keys)}'
    ctx.set_offline(True)
    page.reload()
    page.wait_for_selector('#words li')
    assert page.title() == 'Word Seeki next', 'offline served the old version: ' + page.title()
    ctx.set_offline(False)
    print('update ok')

    stall.set()
    start = time.time()
    page.reload(timeout=8000)
    page.wait_for_selector('#words li', timeout=8000)
    took = time.time() - start
    assert took < 3, f'stalled network delayed opening by {took:.1f}s'
    print(f'stalled network ok ({took:.2f}s)')
    browser.close()
server.shutdown()

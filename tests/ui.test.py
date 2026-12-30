import os, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SHOTS') or tempfile.mkdtemp()
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8765', '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
FIND = """w => { const g = game().grid; for (let r=0;r<12;r++) for (let c=0;c<10;c++) for (const [a,b] of Puzzle.DIRS)
  if ([...w].every((ch,i) => (g[r+a*i]||'')[c+b*i] === ch)) return [r, c, r+a*(w.length-1), c+b*(w.length-1)] }"""
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 393, 'height': 759}, has_touch=True, is_mobile=True, device_scale_factor=2)
        pg = ctx.new_page(); errors = []
        pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
        pg.goto('http://localhost:8765/'); pg.wait_for_selector('#words li')
        pg.add_init_script("window.game = () => { const s = JSON.parse(localStorage.getItem('wordseeki-v1')); return s.games[s.current] }")
        pg.reload(); pg.wait_for_selector('#words li')
        game = lambda: pg.evaluate('game()')
        cdp = ctx.new_cdp_session(pg)
        def xy(r, c, off=0):
            box = pg.locator('#board').bounding_box(); s = box['width'] / 10
            return {'x': box['x'] + (c + .5) * s + off, 'y': box['y'] + (r + .5) * s + off}
        def touch(kind, pts=()):
            cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': list(pts)})
        def swipe(r, c, r2, c2, off=0, end='touchEnd'):
            a, z = xy(r, c), xy(r2, c2, off)
            touch('touchStart', [a])
            for i in range(1, 9):
                touch('touchMove', [{k: a[k] + (z[k] - a[k]) * i / 8 for k in a}])
            touch(end); pg.wait_for_timeout(60)
        first = game(); assert first['topic'] == 'food' and not first['found']
        words = first['words']
        # a single tap and a cancelled touch select nothing
        r, c, r2, c2 = pg.evaluate(FIND, words[0])
        swipe(r, c, r, c); swipe(r, c, r2, c2, end='touchCancel'); assert not game()['found']
        # a swipe that ends a little off the letter still counts; backwards counts too
        swipe(r, c, r2, c2, off=9); assert len(game()['found']) == 1
        swipe(r, c, r2, c2); assert len(game()['found']) == 1
        r, c, r2, c2 = pg.evaluate(FIND, words[1]); swipe(r2, c2, r, c); assert len(game()['found']) == 2
        assert pg.locator('#words li.found').count() == 2 and pg.locator('#marks line').count() == 2
        pg.screenshot(path=SHOTS + '/play.png')
        # resume; each topic keeps its own puzzle
        snap = game(); pg.reload(); pg.wait_for_selector('#words li'); assert game() == snap
        def topic(name):
            pg.locator('#topic').tap(); pg.locator('#picker').get_by_text(name, exact=True).tap(); pg.wait_for_timeout(350)
        topic('Animals & cats'); other = game(); assert other['topic'] == 'animals'
        topic('Food & desserts'); assert game() == snap
        topic('Animals & cats'); assert game() == other
        topic('Food & desserts')
        pg.locator('#topic').tap(); pg.wait_for_timeout(350); pg.screenshot(path=SHOTS + '/picker.png'); pg.locator('#cancel').tap()
        # new puzzle asks first
        pg.locator('#new').tap(); assert pg.locator('#confirm p').inner_text() == 'Start a new Food puzzle?'
        pg.locator('#confirm .cancel').tap(); assert game() == snap
        # opening a sheet must not scroll the dialog (it looked like a jump upwards on iPhone)
        for button, sheet in (('#topic', '#picker'), ('#new', '#confirm')):
            assert pg.evaluate(f"() => {{ document.querySelector('{button}').click(); return document.querySelector('{sheet}').scrollTop }}") == 0, sheet
            pg.wait_for_timeout(400); pg.keyboard.press('Escape'); pg.wait_for_selector(sheet, state='hidden')
        # zoom is turned off, and the board still takes the drag itself
        assert pg.evaluate("[getComputedStyle(document.documentElement).touchAction, getComputedStyle(document.querySelector('#board')).touchAction]") == ['pan-x pan-y', 'none']
        assert pg.evaluate("!document.dispatchEvent(new Event('gesturestart', {cancelable: true}))")
        # a tap outside closes either sheet and changes nothing; so does Esc; the sheet slides out first
        for button, sheet in (('#topic', '#picker'), ('#new', '#confirm')):
            for leave in ('outside', 'esc'):
                pg.locator(button).tap(); pg.wait_for_timeout(400)
                if leave == 'outside': pg.touchscreen.tap(200, 100)
                else: pg.keyboard.press('Escape')
                assert pg.locator(sheet + '.closing').count() == 1, (sheet, leave)
                pg.wait_for_selector(sheet, state='hidden'); assert game() == snap
                assert pg.locator(sheet + '.closing').count() == 0
            # a tap on the sheet itself, between the buttons, keeps it open
            pg.locator(button).tap(); pg.wait_for_timeout(400)
            box = pg.locator(sheet + ' .sheet').bounding_box(); pg.touchscreen.tap(box['x'] + box['width'] / 2, box['y'] + 6); pg.wait_for_timeout(400)
            assert pg.locator(sheet).is_visible()
            pg.touchscreen.tap(200, 100); pg.wait_for_selector(sheet, state='hidden')
        # offline
        pg.evaluate('navigator.serviceWorker.ready.then(() => 1)'); pg.wait_for_timeout(1500)
        ctx.set_offline(True); srv.terminate(); srv.wait(); pg.reload(); pg.wait_for_selector('#words li'); assert game() == snap; ctx.set_offline(False)
        print('offline ok')
        for w in words[2:]:
            swipe(*pg.evaluate(FIND, w))
        assert len(game()['found']) == 12, game()['found']
        pg.wait_for_selector('#win', state='visible'); assert pg.locator('#solvedtopic').inner_text() == 'Food solved'
        pg.wait_for_timeout(1200); pg.screenshot(path=SHOTS + '/win.png')
        cats = lambda: pg.evaluate("JSON.parse(localStorage.getItem('wordseeki-cats'))")
        assert cats() == {'food': 1, 'animals': 0}
        assert pg.locator('#prize .collage b').count() == 1 and pg.locator('#prize .fresh').count() == 1 and pg.locator('.hero').is_hidden()
        # reopening the finished screen gives no second piece
        pg.reload(); pg.wait_for_selector('#win', state='visible'); assert cats() == {'food': 1, 'animals': 0}
        pg.locator('#again').tap(); pg.wait_for_timeout(400); pg.screenshot(path=SHOTS + '/picker-card.png')
        assert 'Food 1 / 9' in pg.locator('#catscard').inner_text()
        pg.locator('#catscard').tap(); pg.wait_for_selector('#album', state='visible'); pg.wait_for_timeout(500)
        assert pg.evaluate("document.querySelector('#album').scrollTop") == 0
        assert pg.locator('#cats figcaption').all_inner_texts() == ['Food · 1 / 9', 'Food · 0 / 9', 'Animals · 0 / 9', 'Animals · 0 / 9']
        pg.screenshot(path=SHOTS + '/album.png')
        pg.locator('#album .cancel').tap(); pg.wait_for_selector('#album', state='hidden'); assert pg.locator('#win').is_visible()
        pg.locator('#again').tap(); pg.locator('#picker').get_by_text('Food & desserts').tap(); pg.wait_for_timeout(350)
        assert not game()['found'] and pg.locator('#win').is_hidden()
        # each topic fills its own pictures; the 10th piece starts the second one; a full topic gets the big cat back
        def solve(topic, have):
            pg.evaluate(f"localStorage.setItem('wordseeki-cats', JSON.stringify({{food: 0, animals: 0, {topic}: {have}}})); localStorage.removeItem('wordseeki-v1')")
            pg.reload(); pg.wait_for_selector('#words li')
            if topic == 'animals':
                pg.locator('#topic').tap(); pg.locator('#picker').get_by_text('Animals & cats').tap(); pg.wait_for_timeout(350)
            for w in game()['words']:
                swipe(*pg.evaluate(FIND, w))
            pg.wait_for_selector('#win', state='visible'); pg.wait_for_timeout(2200)
        solve('animals', 9); assert cats() == {'food': 0, 'animals': 10} and pg.locator('#prize .collage b').count() == 1
        assert 'cat-chick' in pg.locator('#prize b').get_attribute('style')
        solve('food', 8); assert cats()['food'] == 9 and pg.locator('#prize .collage b').count() == 9
        pg.screenshot(path=SHOTS + '/win-full.png')
        solve('food', 18); assert cats()['food'] == 18 and pg.locator('.hero').is_visible() and pg.locator('#prize').is_hidden()
        pg.evaluate("localStorage.setItem('wordseeki-cats', JSON.stringify({food: 18, animals: 13}))")
        pg.locator('#again').tap(); pg.wait_for_timeout(350); pg.locator('#catscard').tap(); pg.wait_for_timeout(400)
        pg.reload(); pg.wait_for_selector('#win', state='visible')
        pg.locator('#again').tap(); pg.wait_for_timeout(350); pg.locator('#catscard').tap(); pg.wait_for_timeout(500)
        pg.screenshot(path=SHOTS + '/album-many.png')
        pg.locator('#album .cancel').tap(); pg.wait_for_selector('#album', state='hidden')
        pg.evaluate("localStorage.setItem('wordseeki-cats', 'oops')"); pg.reload(); pg.wait_for_selector('#win', state='visible')
        # broken saved data starts a new game instead of a blank screen
        pg.evaluate("localStorage.setItem('wordseeki-v1', '{\"current\":\"food\",\"games\":{\"food\":{}}}')")
        pg.reload(); pg.wait_for_selector('#words li'); assert pg.locator('#words li').count() == 12
        for w, h in ((320, 568), (375, 647), (393, 659), (393, 759), (430, 850), (1280, 800)):
            pg.set_viewport_size({'width': w, 'height': h}); pg.wait_for_timeout(400)
            pg.screenshot(path=f'{SHOTS}/w{w}x{h}.png')
            m = pg.evaluate('''() => { const q = s => document.querySelector(s).getBoundingClientRect(); return {
                sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, cell: q('#board').width / 10,
                bottom: q('#words').bottom, gap: q('#words').top - q('#frame').bottom } }''')
            print((w, h), {k: round(v, 1) for k, v in m.items()})
            assert m['sw'] <= w and m['sh'] <= h and m['bottom'] <= h and m['gap'] >= 0, m
        assert not errors, errors
        print('UI OK', SHOTS)
finally:
    srv.terminate()

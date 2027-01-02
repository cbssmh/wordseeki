# Word Seeki

An ad-free word search that works offline: open, swipe, leave. No account, timer, ranking or hints. Each topic keeps its own unfinished puzzle.

**Play:** https://cbssmh.github.io/wordseeki/<br>
On iPhone: Safari → Share → Add to Home Screen (keep "Open as Web App" on).

<p>
  <img src="screenshots/play.png" width="30%" alt="A puzzle in progress with found words marked">
  <img src="screenshots/complete.png" width="30%" alt="A finished puzzle that completes a cat picture">
  <img src="screenshots/my-cats.png" width="30%" alt="The My cats collection">
</p>

## Puzzles

10 × 12 letters, 12 words, all 8 directions. Words are picked at random from a topic pool (food 54, animals 56). Each word appears exactly once, and random filler is checked against a short list of offensive words.

## My cats

Each solved puzzle opens one of the nine pieces of a cat picture for its topic. There are two pictures per topic; open "My cats" in the topic popup to see them.

## Code

Plain HTML, CSS and JavaScript with no dependencies or build step.

- `words.js` — topic word pools
- `puzzle.js` — generator
- `app.js` — game state, swipe and screen
- `sw.js` — offline cache. Bump `CACHE` on every deploy, or installed apps keep the old version.

## Tests

```sh
node tests/gen.test.js      # 1000 puzzles per topic
pip install playwright && playwright install chromium
python3 tests/ui.test.py    # swipe through a puzzle, save and resume, offline, screen sizes
python3 tests/sw.test.py    # update replaces the old cache; weak network still opens
```

Design decisions are recorded in [DEVLOG.md](DEVLOG.md).

const assert = require('assert');
const Puzzle = require('../puzzle.js');
const TOPICS = require('../words.js');

for (const [topic, { words: pool }] of Object.entries(TOPICS)) {
  assert.strictEqual(new Set(pool).size, pool.length, topic + ': repeated word');
  assert(pool.length >= 50, topic + ': pool too small');
  for (const w of pool) {
    assert(/^[A-Z]{3,10}$/.test(w), 'bad word ' + w);
    for (const f of [w, [...w].reverse().join('')]) assert(!Puzzle.BLOCKED.some(b => f.includes(b)), 'blocked letters in ' + w);
  }
  const used = new Set(), dirs = new Set();
  const start = Date.now();
  for (let n = 0; n < 1000; n++) {
    const { words, grid } = Puzzle.generate(pool);
    assert.strictEqual(words.length, 12);
    assert.strictEqual(new Set(words).size, 12);
    assert(grid.length === 12 && grid.every(r => /^[A-Z]{10}$/.test(r)));
    for (const w of words) {
      used.add(w);
      let places = 0;
      for (let r = 0; r < 12; r++) for (let c = 0; c < 10; c++) Puzzle.DIRS.forEach(([dr, dc], d) => {
        if ([...w].every((ch, i) => (grid[r + dr * i] || '')[c + dc * i] === ch)) { places++; dirs.add(d); }
      });
      assert.strictEqual(places, 1, w + ' appears ' + places + ' times');
    }
    for (const line of Puzzle.lines(grid)) assert(!Puzzle.BLOCKED.some(b => line.startsWith(b)), 'blocked: ' + line);
  }
  assert.strictEqual(dirs.size, 8);
  assert.strictEqual(used.size, pool.length, 'some words never appear');
  console.log(topic, pool.length, 'words, 1000 puzzles ok', ((Date.now() - start) / 1000).toFixed(1) + 'ms each');
}

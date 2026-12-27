// Puzzle generator: 12 words hidden in a 10 x 12 grid, in all 8 directions.
(function (root) {
  const COLS = 10, ROWS = 12, COUNT = 12;
  const DIRS = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  // Random filler must not spell these, in any direction.
  const BLOCKED = ['ASS', 'SEX', 'FUCK', 'FUK', 'SHIT', 'CUNT', 'DICK', 'COCK', 'PISS', 'TITS', 'CUM', 'FAG', 'NIG',
    'NAZI', 'RAPE', 'KKK', 'PORN', 'SLUT', 'WHORE', 'ANUS', 'ANAL', 'DAMN', 'CRAP', 'BITCH', 'KILL', 'DIE', 'ARSCH', 'FOTZE'];

  const pickFrom = (list, rng) => list[Math.floor(rng() * list.length)];
  function shuffle(list, rng) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const reverse = s => [...s].reverse().join('');

  // Every straight line of the grid, read from every cell in every direction to the edge.
  function lines(grid) {
    const out = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (const [dr, dc] of DIRS) {
      let s = '';
      for (let y = r, x = c; y >= 0 && y < ROWS && x >= 0 && x < COLS; y += dr, x += dc) s += grid[y][x];
      out.push(s);
    }
    return out;
  }

  // Words that are not inside one another, so each has exactly one place to be found.
  function choose(pool, rng) {
    const words = [];
    for (const w of shuffle(pool, rng)) {
      if (words.some(o => [w, reverse(w)].some(f => o.includes(f) || f.includes(o)))) continue;
      words.push(w);
      if (words.length === COUNT) break;
    }
    return words;
  }

  function place(words, rng) {
    const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(''));
    for (const word of [...words].sort((a, b) => b.length - a.length)) {
      const fits = DIRS.map(([dr, dc]) => {
        const spots = [];
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
          if ([...word].every((ch, i) => {
            const y = r + dr * i, x = c + dc * i;
            return y >= 0 && y < ROWS && x >= 0 && x < COLS && (!grid[y][x] || grid[y][x] === ch);
          })) spots.push([r, c, dr, dc]);
        }
        return spots;
      }).filter(spots => spots.length);
      if (!fits.length) return null;
      // Pick the direction first so that diagonals and backwards turn up as often as the rest.
      const [r, c, dr, dc] = pickFrom(pickFrom(fits, rng), rng);
      [...word].forEach((ch, i) => { grid[r + dr * i][c + dc * i] = ch; });
    }
    const letters = words.join('');
    for (const row of grid) for (let c = 0; c < COLS; c++) row[c] = row[c] || pickFrom(letters, rng);
    return grid;
  }

  function generate(pool, rng = Math.random) {
    for (;;) {
      const words = choose(pool, rng);
      const grid = place(words, rng);
      if (!grid) continue;
      const all = lines(grid);
      if (all.some(line => BLOCKED.some(bad => line.startsWith(bad)))) continue;
      // Filler must not create a second copy of a word.
      if (words.some(w => all.filter(line => line.startsWith(w)).length !== 1)) continue;
      return { words, grid: grid.map(row => row.join('')) };
    }
  }

  const api = { COLS, ROWS, COUNT, DIRS, BLOCKED, lines, generate };
  if (typeof module !== 'undefined') module.exports = api; else root.Puzzle = api;
})(this);

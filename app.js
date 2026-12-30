(function () {
  const KEY = 'wordseeki-v1';
  const { COLS, ROWS, COUNT } = Puzzle;
  const $ = id => document.getElementById(id);
  const colours = ['#f7a8c4', '#9fe0cd', '#ffd98a', '#c9bdf5'];
  let game = null;  // { topic, words, grid, found: [[word, r1, c1, r2, c2]] }
  let games = {};   // one saved game per topic
  let drag = null;  // { id, from, to }

  const save = () => {
    games[game.topic] = game;
    try { localStorage.setItem(KEY, JSON.stringify({ current: game.topic, games })); } catch (e) {}
  };
  const valid = g => !!g && !!TOPICS[g.topic] && Array.isArray(g.words) && g.words.length === COUNT &&
    Array.isArray(g.grid) && g.grid.length === ROWS && g.grid.every(row => typeof row === 'string' && row.length === COLS) &&
    Array.isArray(g.found);
  function load() {
    try {
      const store = JSON.parse(localStorage.getItem(KEY));
      for (const g of Object.values(store.games)) if (valid(g)) games[g.topic] = g;
      return games[store.current] || null;
    } catch (e) { return null; }
  }

  const solved = () => game.found.length === COUNT;

  // Goes to a topic: its unfinished game if there is one, otherwise a new one.
  function pick(topic) {
    const kept = games[topic];
    if (!kept || kept.found.length === COUNT) return newGame(topic);
    open(kept);
  }
  function newGame(topic) {
    const { words, grid } = Puzzle.generate(TOPICS[topic].words);
    open({ topic, words, grid, found: [] });
  }
  function open(next) {
    game = next;
    drag = null;
    hideWin();
    save();
    render();
  }

  // Cat pictures for each topic, collected one ninth per solved puzzle of that topic. Add new ones at the end.
  const PICTURES = {
    food: ['cat-chef.webp', 'cat-cream.webp'],
    animals: ['cat-butterfly.webp', 'cat-chick.webp'],
  };
  const ORDER = [4, 0, 8, 2, 6, 1, 5, 7, 3]; // which tile opens next
  const CATS_KEY = 'wordseeki-cats';
  let stored = null;
  try { stored = JSON.parse(localStorage.getItem(CATS_KEY)); } catch (e) {}
  const pieces = {};
  for (const topic in PICTURES)
    pieces[topic] = Math.max(0, Math.min(Math.floor(Number(stored && stored[topic]) || 0), PICTURES[topic].length * 9));
  function award() {
    const { topic } = game;
    if (pieces[topic] >= PICTURES[topic].length * 9) return;
    game.piece = ++pieces[topic];
    try { localStorage.setItem(CATS_KEY, JSON.stringify(pieces)); } catch (e) {}
    save();
  }
  const shownOf = (topic, n) => Math.max(0, Math.min(9, pieces[topic] - n * 9));
  function collage(src, shown, caption, fresh) {
    const picture = document.createElement('span'); // a span, so that it may also sit inside a button
    picture.className = 'collage';
    picture.setAttribute('role', 'img');
    picture.setAttribute('aria-label', `cat picture, ${shown} of 9 pieces`);
    for (let i = 0; i < 9; i++) {
      const tile = document.createElement('i');
      const turn = ORDER.indexOf(i);
      if (turn < shown) {
        const part = document.createElement('b');
        part.style.cssText = `left:${-(i % 3) * 100}%;top:${-Math.floor(i / 3) * 100}%;background-image:url(${src})`;
        tile.append(part);
        if (turn === fresh) tile.className = 'fresh';
      }
      picture.append(tile);
    }
    const box = document.createElement('figure');
    box.append(picture);
    if (caption) {
      const text = document.createElement('figcaption');
      text.textContent = caption;
      box.append(text);
    }
    return box;
  }
  // The card in the topic popup shows the picture being collected for the topic on screen.
  function fillCard() {
    const { topic } = game;
    const n = Math.min(PICTURES[topic].length - 1, Math.floor(pieces[topic] / 9)), shown = shownOf(topic, n);
    const title = document.createElement('span'), count = document.createElement('small');
    title.textContent = 'My cats';
    count.textContent = `${TOPICS[topic].short} ${shown} / 9`;
    title.append(count);
    $('catscard').replaceChildren(collage(PICTURES[topic][n], shown).firstChild, title);
    $('catscard').setAttribute('aria-label', `My cats, ${TOPICS[topic].short}, ${shown} of 9 pieces`);
  }
  function showAlbum() {
    $('cats').replaceChildren(...Object.entries(PICTURES).flatMap(([topic, list]) => list.map((src, n) => {
      const shown = shownOf(topic, n);
      return collage(src, shown, TOPICS[topic].short + (shown < 9 ? ` · ${shown} / 9` : ''));
    })));
    $('album').showModal();
  }

  // Looks for a word between two cells, read in either direction.
  function select(from, to) {
    const dr = Math.sign(to[0] - from[0]), dc = Math.sign(to[1] - from[1]);
    const length = Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1])) + 1;
    let s = '';
    for (let i = 0; i < length; i++) s += game.grid[from[0] + dr * i][from[1] + dc * i];
    const back = [...s].reverse().join('');
    const word = game.words.find(w => (w === s || w === back) && !game.found.some(f => f[0] === w));
    if (!word) return;
    game.found.push([word, ...from, ...to]);
    save();
    if (solved()) { award(); winTimer = setTimeout(showWin, 900); }
  }

  const board = $('board');
  // Finger position in cell units.
  function point(e) {
    const box = board.getBoundingClientRect();
    return [(e.clientY - box.top) / box.height * ROWS, (e.clientX - box.left) / box.width * COLS];
  }
  // Snaps the finger to the nearest of the 8 directions from the first cell.
  function snap(from, [y, x]) {
    const dy = y - from[0] - .5, dx = x - from[1] - .5;
    const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
    const sy = Math.round(Math.sin(angle)), sx = Math.round(Math.cos(angle));
    let n = Math.max(0, Math.round((dy * sy + dx * sx) / (sy * sy + sx * sx)));
    while (n && (from[0] + sy * n < 0 || from[0] + sy * n >= ROWS || from[1] + sx * n < 0 || from[1] + sx * n >= COLS)) n--;
    return [from[0] + sy * n, from[1] + sx * n];
  }
  board.addEventListener('pointerdown', e => {
    if (drag || solved() || e.button > 0) return; // a second finger is ignored
    const [y, x] = point(e);
    const from = [Math.min(ROWS - 1, Math.max(0, Math.floor(y))), Math.min(COLS - 1, Math.max(0, Math.floor(x)))];
    drag = { id: e.pointerId, from, to: from };
    try { board.setPointerCapture(e.pointerId); } catch (x) {}
    drawMarks();
  });
  board.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.to = snap(drag.from, point(e));
    drawMarks();
  });
  board.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const { from } = drag, to = snap(from, point(e));
    drag = null;
    select(from, to);
    render();
  });
  // The system can take a touch away (a call, a swipe from the edge): drop it without selecting.
  const cancel = e => { if (drag && e.pointerId === drag.id) { drag = null; drawMarks(); } };
  board.addEventListener('pointercancel', cancel);
  board.addEventListener('lostpointercapture', cancel);

  const svg = $('marks');
  function line(from, to, colour) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    for (const [k, v] of [['x1', from[1]], ['y1', from[0]], ['x2', to[1]], ['y2', to[0]]]) el.setAttribute(k, v + .5);
    el.setAttribute('stroke', colour);
    return el;
  }
  function drawMarks() {
    const lines = game.found.map(([, r1, c1, r2, c2], i) => line([r1, c1], [r2, c2], colours[i % colours.length]));
    if (drag) lines.push(line(drag.from, drag.to, '#10897a40'));
    svg.replaceChildren(...lines);
  }

  const cells = [...Array(ROWS * COLS)].map(() => $('letters').appendChild(document.createElement('span')));
  function render() {
    cells.forEach((el, i) => { el.textContent = game.grid[Math.floor(i / COLS)][i % COLS]; });
    $('words').replaceChildren(...game.words.map(w => {
      const li = document.createElement('li');
      li.textContent = w;
      if (game.found.some(f => f[0] === w)) li.className = 'found';
      return li;
    }));
    $('topic').textContent = TOPICS[game.topic].short;
    drawMarks();
  }

  // Kiki's looks for the finished screen; one is picked at random each time.
  const heroes = ['cat-grad.webp', 'cat-glasses.webp'];
  let winTimer = 0;
  function showWin() {
    $('solvedtopic').textContent = TOPICS[game.topic].short + ' solved';
    // The puzzle that filled a piece shows its picture; once the topic's pictures are complete, the big cat is back.
    const hero = document.querySelector('.hero'), prize = $('prize');
    const piece = game.piece, list = PICTURES[game.topic];
    const collecting = piece > 0 && piece <= list.length * 9;
    prize.hidden = !collecting;
    hero.hidden = collecting;
    if (collecting) {
      const fresh = (piece - 1) % 9;
      prize.replaceChildren(collage(list[Math.floor((piece - 1) / 9)], fresh + 1, `${fresh + 1} / 9`, fresh));
    } else hero.src = heroes[Math.floor(Math.random() * heroes.length)];
    $('win').hidden = false;
    document.querySelector('main').inert = true;
    $('again').focus({ preventScroll: true });
  }
  function hideWin() {
    clearTimeout(winTimer);
    $('win').hidden = true;
    document.querySelector('main').inert = false;
  }

  // Both sheets slide away before they close. A tap outside and Esc count as Cancel.
  function dismiss(dialog, value) {
    if (dialog.classList.contains('closing')) return;
    dialog.classList.add('closing');
    Promise.allSettled(dialog.getAnimations({ subtree: true }).map(a => a.finished)).then(() => {
      dialog.classList.remove('closing');
      dialog.close(value);
    });
  }
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('click', e => { if (!e.target.closest('.sheet')) dismiss(dialog, ''); });
    dialog.addEventListener('cancel', e => { e.preventDefault(); dismiss(dialog, ''); });
    dialog.querySelector('form').addEventListener('submit', e => { e.preventDefault(); dismiss(dialog, e.submitter.value); });
  }

  // iOS can ignore the viewport setting, so its pinch gesture is stopped here too.
  document.addEventListener('gesturestart', e => e.preventDefault());

  const picker = $('picker');
  $('topic').onclick = $('again').onclick = () => { picker.returnValue = ''; fillCard(); picker.showModal(); };
  picker.addEventListener('close', () => {
    const value = picker.returnValue;
    if (value === 'cats') showAlbum();
    else if (value) pick(value);
  });
  const confirmNew = $('confirm');
  $('new').onclick = () => {
    confirmNew.querySelector('p').textContent = `Start a new ${TOPICS[game.topic].short} puzzle?`;
    confirmNew.returnValue = '';
    confirmNew.showModal();
  };
  confirmNew.addEventListener('close', () => { if (confirmNew.returnValue) newGame(game.topic); });

  for (let k = 0; k < 46; k++) {
    const piece = document.createElement('i');
    const angle = k / 46 * 2 * Math.PI, far = 26 + (k * 47) % 28;
    piece.style.cssText = `left:${50 + Math.cos(angle) * far}%;top:${44 + Math.sin(angle) * far}%;` +
      `background:${['#0a7268', '#d94a78', '#e8a0b4', '#7fc8b4', '#f2c14e'][k % 5]};--turn:${k * 37}deg;animation-delay:${0.75 + (k % 3) * 0.07}s`;
    $('confetti').appendChild(piece);
  }

  // Blink: half, closed, half, open. The pause differs each time so it does not feel mechanical.
  const kiki = $('kiki');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const wait = ms => new Promise(done => setTimeout(done, ms));
  (async function blink() {
    for (;;) {
      await wait(2800 + Math.random() * 4200);
      if (still.matches || document.hidden) continue;
      for (const [eyes, ms] of [['half', 70], ['shut', 110], ['half', 90]]) {
        kiki.dataset.eyes = eyes;
        await wait(ms);
      }
      delete kiki.dataset.eyes;
    }
  })();

  game = load();
  if (game) { render(); if (solved()) showWin(); } else newGame('food');

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();

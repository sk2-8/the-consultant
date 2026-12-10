/* =====================================================================
   ART.JS: all pixel art, drawn in code. Palette: "H16DA" by RABBITKNG on Lospec (16 colors).
   Internal resolution is 240x160; the canvas is scaled up crisply.
   ===================================================================== */
(function () {
  const P = {
    lav: '#e2d9e4', teal: '#6c9a9a', sage: '#52675d', moss: '#37403b',
    gold: '#f3c893', peach: '#e5987d', coral: '#cb5e5c', plum: '#72334c',
    rose: '#c0a5a9', pink: '#bf7d85', brick: '#804d53', cocoa: '#403038',
    sky: '#7c8fb2', slate: '#4c5274', navy: '#2e334d', ink: '#1f2025',
  };
  const SHADE = {
    lav: 'rose', teal: 'sage', sage: 'moss', moss: 'ink', gold: 'peach',
    peach: 'pink', coral: 'brick', plum: 'cocoa', rose: 'pink', pink: 'brick',
    brick: 'cocoa', cocoa: 'ink', sky: 'slate', slate: 'navy', navy: 'ink', ink: 'ink',
  };
  const W = 240, H = 160, T = 16;

  /* ---------- primitive helpers ---------- */
  function rect(c, x, y, w, h, col) { c.fillStyle = P[col] || col; c.fillRect(x | 0, y | 0, w | 0, h | 0); }
  function px(c, x, y, col) { rect(c, x, y, 1, 1, col); }
  function dither(c, x, y, w, h, a, b, phase = 0) {
    rect(c, x, y, w, h, a);
    c.fillStyle = P[b];
    for (let j = 0; j < h; j++) for (let i = (j + phase) % 2; i < w; i += 2) c.fillRect(x + i, y + j, 1, 1);
  }
  // vertical bands of colors with dithered seams
  function bands(c, x, y, w, list) {
    let yy = y;
    list.forEach(([col, h], i) => {
      rect(c, x, yy, w, h, col);
      if (i > 0) dither(c, x, yy, w, 2, col, list[i - 1][0]);
      yy += h;
    });
  }
  function ellipse(c, cx, cy, rx, ry, col) {
    c.fillStyle = P[col] || col;
    for (let j = -ry; j <= ry; j++) {
      const hw = Math.round(rx * Math.sqrt(1 - (j * j) / (ry * ry)));
      c.fillRect(cx - hw, cy + j, hw * 2, 1);
    }
  }
  function frame(c, x, y, w, h, col) {
    rect(c, x, y, w, 1, col); rect(c, x, y + h - 1, w, 1, col);
    rect(c, x, y, 1, h, col); rect(c, x + w - 1, y, 1, h, col);
  }
  function canvas(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }

  /* ---------- sprites from strings ---------- */
  // rows: array of strings; map: char -> palette key. Adds a 1px outline.
  function sprite(rows, map, outline = 'ink') {
    const h = rows.length, w = rows[0].length;
    const cv = canvas(w + 2, h + 2), c = cv.getContext('2d');
    const solid = (x, y) => y >= 0 && y < h && x >= 0 && x < w && rows[y][x] !== '.' && map[rows[y][x]];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ch = rows[y][x];
      if (ch !== '.' && map[ch]) px(c, x + 1, y + 1, map[ch]);
      else if (outline && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) px(c, x + 1, y + 1, outline);
    }
    if (outline) { // outer ring
      for (let x = -1; x <= w; x++) { if (solid(x, 0)) px(c, x + 1, 0, outline); if (solid(x, h - 1)) px(c, x + 1, h + 1, outline); }
      for (let y = -1; y <= h; y++) { if (solid(0, y)) px(c, 0, y + 1, outline); if (solid(w - 1, y)) px(c, w + 1, y + 1, outline); }
    }
    return cv;
  }

  /* ---------- people ---------- */
  const BODY = {
    down: [
      '................',
      '.....hhhhhh.....',
      '....hhhhhhhh....',
      '....hhhhhhhh....',
      '....hssssssh....',
      '....sesssses....',
      '....ssssssss....',
      '.....SssssS.....',
      '....ccwwwwCC....',
      '...cccwttwcCC...',
      '...cccwttwcCC...',
      '...sccccccCCs...',
      '....ccccccCC....',
    ],
    up: [
      '................',
      '.....hhhhhh.....',
      '....hhhhhhhh....',
      '....hhhhhhhh....',
      '....hhhhhhhh....',
      '....hhhhhhhh....',
      '....shhhhhhs....',
      '.....SssssS.....',
      '....ccccccCC....',
      '...cccccccCCC...',
      '...cccccccCCC...',
      '...sccccccCCs...',
      '....ccccccCC....',
    ],
    side: [
      '................',
      '....hhhhhh......',
      '...hhhhhhhh.....',
      '...hhhhhhhhh....',
      '...hhhhssssh....',
      '...hhhsssses....',
      '....hsssssss....',
      '.....SsssS......',
      '.....cccwwc.....',
      '....ccccwcc.....',
      '....cccccCc.....',
      '....ccccCsc.....',
      '.....cccccC.....',
    ],
  };
  const LEGS = {
    down: [
      ['....pppppppp....', '....pp....pp....', '....ff....ff....'],
      ['....pppppppp....', '....pp....pp....', '....ff..........'],
      ['....pppppppp....', '....pp....pp....', '..........ff....'],
    ],
    side: [
      ['.....pppppp.....', '.....pp..pp.....', '.....ff..ff.....'],
      ['.....pppppp.....', '....pp....pp....', '...ff......ff...'],
      ['.....pppppp.....', '......pppp......', '......ffff......'],
    ],
  };
  LEGS.up = LEGS.down;

  function withHair(rows, pose, style) {
    const r = rows.map(s => s.split(''));
    const set = (x, y) => { if (r[y] && r[y][x] === '.') r[y][x] = 'h'; };
    if (style === 'long') {
      if (pose === 'down') for (let y = 4; y <= 9; y++) { set(3, y); set(12, y); }
      if (pose === 'up') for (let y = 6; y <= 9; y++) for (let x = 4; x <= 11; x++) r[y][x] = 'h';
      if (pose === 'side') for (let y = 4; y <= 9; y++) { set(2, y); set(3, y); }
    }
    if (style === 'bun') { for (let x = 6; x <= 9; x++) set(x, 0); }
    if (style === 'crop') { // shorter, rounder hair
      if (pose !== 'up') r[1] = r[1].map(ch => (ch === 'h' ? '.' : ch));
    }
    return r.map(a => a.join(''));
  }

  const personCache = {};
  // look: {hair, hairStyle, skin, coat, shirt, pants, accent}
  function person(look, pose = 'down', frame = 0) {
    const key = JSON.stringify(look) + pose + frame;
    if (personCache[key]) return personCache[key];
    const base = pose === 'left' || pose === 'right' ? 'side' : pose;
    let rows = withHair(BODY[base], base, look.hairStyle).concat(LEGS[base][frame % 3]);
    if (pose === 'left') rows = rows.map(s => s.split('').reverse().join(''));
    const map = {
      h: look.hair, s: look.skin, S: SHADE[look.skin], e: 'ink',
      c: look.coat, C: SHADE[look.coat], w: look.shirt || 'lav',
      t: look.accent || look.shirt || 'lav', p: look.pants || 'navy', f: 'ink',
    };
    return (personCache[key] = sprite(rows, map));
  }

  const LOOKS = {
    player:  { hair: 'ink',   hairStyle: 'long', skin: 'peach', coat: 'coral', shirt: 'lav', pants: 'navy' },
    player2: { hair: 'ink',   hairStyle: 'short', skin: 'brick', coat: 'teal', shirt: 'lav', accent: 'gold', pants: 'navy' },
    manager: { hair: 'cocoa', hairStyle: 'crop', skin: 'gold',  coat: 'slate', shirt: 'lav', accent: 'plum', pants: 'navy' },
    newhire: { hair: 'gold',  hairStyle: 'short', skin: 'gold', coat: 'sky', shirt: 'lav', pants: 'slate' },
    partner: { hair: 'rose',  hairStyle: 'crop', skin: 'peach', coat: 'navy', shirt: 'lav', accent: 'coral', pants: 'ink' },
  };
  const CROWD = [
    { hair: 'cocoa', hairStyle: 'long',  skin: 'brick', coat: 'teal',  pants: 'navy' },
    { hair: 'ink',   hairStyle: 'crop',  skin: 'gold',  coat: 'navy',  accent: 'coral', pants: 'slate' },
    { hair: 'brick', hairStyle: 'bun',   skin: 'gold',  coat: 'plum',  pants: 'navy' },
    { hair: 'ink',   hairStyle: 'short', skin: 'brick', coat: 'sage',  pants: 'navy' },
    { hair: 'gold',  hairStyle: 'long',  skin: 'peach', coat: 'slate', pants: 'ink' },
    { hair: 'cocoa', hairStyle: 'short', skin: 'peach', coat: 'brick', accent: 'gold', pants: 'navy' },
    { hair: 'ink',   hairStyle: 'bun',   skin: 'peach', coat: 'sky',   pants: 'slate' },
    { hair: 'moss',  hairStyle: 'crop',  skin: 'gold',  coat: 'teal',  accent: 'plum', pants: 'navy' },
  ];

  /* ---------- small icon sprites ---------- */
  const ICONS = {
    heart: sprite(['.hh.hh.', 'hhhhhhh', 'hhhhhhh', '.hhhhh.', '..hhh..', '...h...'], { h: 'coral' }),
    spark: sprite(['..g..', '..g..', 'gglgg', '..g..', '..g..'], { g: 'gold', l: 'lav' }, null),
    drop: sprite(['.b.', 'bbb', 'bbb', '.b.'], { b: 'sky' }),
    bang: sprite(['.ggg.', '.ggg.', '.ggg.', '.ggg.', '..g..', '.....', '.ggg.', '.ggg.'], { g: 'gold' }),
    dots: sprite(['.lllllllll.', 'lllllllllll', 'llillillill', 'lllllllllll', '.lllllllll.', '..ll.......', '..l........'], { l: 'lav', i: 'ink' }),
    zzz: sprite(['lll.', '..l.', '.l..', 'lll.'], { l: 'lav' }),
    bulb: sprite(['.ggg.', 'ggggg', 'ggggg', '.ggg.', '.lll.', '..l..'], { g: 'gold', l: 'rose' }),
  };

  /* ---------- tiny 3x5 font for floating numbers ---------- */
  const DIGITS = {
    '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111',
    '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001001001001',
    '8': '111101111101111', '9': '111101111001111', '+': '000010111010000', '/': '001001010100100',
  };
  function drawNum(c, str, x, y, col, s = 2) {
    const glyph = (ch, gx, gy, color) => {
      const g = DIGITS[ch]; if (!g) return;
      for (let i = 0; i < 15; i++) if (g[i] === '1') rect(c, gx + (i % 3) * s, gy + Math.floor(i / 3) * s, s, s, color);
    };
    const width = str.length * 4 * s - s;
    let gx = Math.round(x - width / 2);
    for (const ch of str) {
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) glyph(ch, gx + dx, y + dy, 'ink');
      glyph(ch, gx, y, col);
      gx += 4 * s;
    }
  }

  /* ---------- reusable props ---------- */
  function plant(c, x, y) { // 16x16 tile-ish, x,y top-left
    rect(c, x + 4, y + 10, 8, 6, 'brick'); rect(c, x + 4, y + 10, 8, 1, 'cocoa'); rect(c, x + 5, y + 15, 6, 1, 'cocoa');
    ellipse(c, x + 8, y + 6, 6, 5, 'sage'); ellipse(c, x + 6, y + 5, 3, 3, 'teal'); ellipse(c, x + 10, y + 7, 3, 2, 'moss');
    px(c, x + 5, y + 3, 'teal'); px(c, x + 11, y + 4, 'teal');
  }
  function monitor(c, x, y, screen = 'teal', w = 10, h = 7) {
    rect(c, x, y, w, h, 'ink'); rect(c, x + 1, y + 1, w - 2, h - 2, screen);
    rect(c, x + 1, y + 1, 2, 1, 'lav');
    rect(c, x + (w >> 1) - 1, y + h, 2, 2, 'ink'); rect(c, x + (w >> 1) - 2, y + h + 2, 4, 1, 'ink');
  }
  function robotScreen(c, x, y, w, h) { // the new hire's AI on screen
    rect(c, x, y, w, h, 'teal');
    const cx = x + (w >> 1);
    rect(c, cx - 4, y + 3, 8, 6, 'lav'); rect(c, cx - 3, y + 5, 2, 2, 'ink'); rect(c, cx + 1, y + 5, 2, 2, 'ink');
    rect(c, cx, y + 1, 1, 2, 'lav'); px(c, cx, y, 'coral');
    rect(c, cx - 2, y + 8, 4, 1, 'ink');
  }
  function paperStack(c, x, y, n) {
    for (let i = 0; i < n; i++) { rect(c, x + (i % 2), y - i * 2, 10, 2, i % 2 ? 'lav' : 'rose'); }
  }
  function skyline(c, y0, base, lit, seed = 3) {
    let x = 0, s = seed;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    while (x < W) {
      const bw = 14 + Math.floor(rnd() * 18), bh = 18 + Math.floor(rnd() * 40);
      rect(c, x, y0 - bh, bw, bh + 80, base);
      for (let wy = y0 - bh + 4; wy < y0 + 20; wy += 5) for (let wx = x + 3; wx < x + bw - 3; wx += 4) if (rnd() < 0.35) rect(c, wx, wy, 2, 2, lit);
      x += bw + 1 + Math.floor(rnd() * 3);
    }
  }

  /* =====================================================================
     OVERWORLD: the office floor, 15x10 tiles.
     ===================================================================== */
  const MAP = { w: 15, h: 10 };
  const solids = new Set();
  const S = (x, y) => solids.add(x + ',' + y);
  for (let x = 0; x < 15; x++) S(x, 0);
  for (let x = 10; x < 15; x++) for (let y = 1; y < 3; y++) S(x, y);   // manager office
  [[3, 1], [5, 1], [8, 1], [0, 9], [14, 9]].forEach(([x, y]) => S(x, y)); // plant, printer, cooler, plants
  [[1, 6], [2, 6], [3, 6], [4, 6]].forEach(([x, y]) => S(x, y));        // team pod
  [[7, 5], [8, 5]].forEach(([x, y]) => S(x, y));                        // your desk
  [[12, 6], [13, 6]].forEach(([x, y]) => S(x, y));                      // bulletin board
  [[10, 9], [11, 9], [12, 9], [11, 8]].forEach(([x, y]) => S(x, y));    // couch + coffee table
  MAP.solids = solids;
  MAP.start = { x: 7, y: 6 };
  // One "spot" per week: tiles that trigger it, tiles you can tap, marker position
  MAP.spots = [
    { triggers: [[1, 1], [2, 1]], taps: [[1, 0], [2, 0]], marker: [32, 18] },
    { triggers: [[2, 8], [1, 7], [3, 7]], taps: [[2, 7], [1, 6], [2, 6]], marker: [44, 76] },
    { triggers: [[12, 3]], taps: [[10, 1], [11, 1], [12, 1], [13, 1], [14, 1], [10, 2], [11, 2], [12, 2], [13, 2], [14, 2], [12, 0], [13, 0], [11, 0]], marker: [200, 50] },
    { triggers: [[12, 7], [13, 7]], taps: [[12, 6], [13, 6]], marker: [208, 62] },
  ];
  MAP.npcs = [
    { look: 'newhire', x: 2, y: 7, pose: 'up' },
    { look: 'crowd3', x: 3, y: 5, pose: 'down' },
    { look: 'manager', x: 11, y: 1, pose: 'down' },
    { look: 'crowd0', x: 9, y: 2, pose: 'left' },
  ];
  MAP.npcs.forEach(n => S(n.x, n.y));

  function drawOverworld(c) {
    // floor
    for (let y = 1; y < 10; y++) for (let x = 0; x < 15; x++) {
      rect(c, x * T, y * T, T, T, 'rose');
      rect(c, x * T, y * T, T, 1, 'pink'); rect(c, x * T, y * T, 1, T, 'pink');
      px(c, x * T + 8, y * T + 8, 'lav');
    }
    // lounge rug
    rect(c, 9 * T, 7 * T + 4, 5 * T, 3 * T - 4, 'teal'); frame(c, 9 * T + 2, 7 * T + 6, 5 * T - 4, 3 * T - 8, 'sage');
    // wall
    rect(c, 0, 0, W, 12, 'slate'); rect(c, 0, 12, W, 4, 'navy');
    [[58, 22], [100, 30], [130, 20]].forEach(([x, w]) => { rect(c, x, 2, w, 9, 'navy'); rect(c, x + 1, 3, w - 2, 7, 'sky'); rect(c, x + 3, 4, 3, 1, 'lav'); rect(c, x + 2, 5, 2, 1, 'lav'); });
    // elevator (week 1)
    rect(c, 17, 0, 30, 16, 'navy'); rect(c, 19, 2, 26, 14, 'rose'); rect(c, 31, 2, 2, 14, 'ink');
    rect(c, 20, 3, 2, 12, 'lav'); rect(c, 34, 3, 2, 12, 'lav'); rect(c, 30, 0, 4, 2, 'gold');
    // manager office (week 3)
    rect(c, 160, 16, 80, 32, 'lav');
    for (let x = 160; x < 240; x += 8) px(c, x + 4, 30, 'rose');
    rect(c, 184, 18, 34, 9, 'cocoa'); rect(c, 184, 18, 34, 2, 'brick'); monitor(c, 205, 10, 'teal', 10, 7);
    plant(c, 222, 16);
    // glass walls
    rect(c, 158, 12, 2, 36, 'sky');
    rect(c, 160, 44, 80, 4, 'sky'); rect(c, 160, 44, 80, 1, 'lav');
    rect(c, 192, 44, 16, 4, 'slate'); rect(c, 205, 45, 2, 2, 'gold');
    // plant / printer / cooler
    plant(c, 48, 14);
    rect(c, 81, 18, 14, 12, 'lav'); rect(c, 81, 18, 14, 3, 'rose'); rect(c, 83, 23, 10, 2, 'ink'); rect(c, 84, 27, 8, 4, 'lav'); frame(c, 81, 18, 14, 12, 'slate');
    rect(c, 132, 22, 8, 10, 'lav'); rect(c, 133, 13, 6, 9, 'sky'); rect(c, 134, 14, 1, 6, 'lav'); frame(c, 132, 22, 8, 10, 'slate'); px(c, 133, 26, 'coral');
    plant(c, 0, 144); plant(c, 224, 144);
    // team pod (week 2)
    rect(c, 16, 96, 64, 12, 'brick'); rect(c, 16, 104, 64, 4, 'cocoa'); rect(c, 16, 96, 64, 1, 'peach');
    monitor(c, 24, 88, 'teal'); monitor(c, 56, 88, 'teal');
    robotScreen(c, 25, 89, 8, 5);
    paperStack(c, 40, 100, 2); paperStack(c, 66, 100, 3);
    // your desk
    rect(c, 112, 80, 32, 12, 'brick'); rect(c, 112, 88, 32, 4, 'cocoa'); rect(c, 112, 80, 32, 1, 'peach');
    monitor(c, 120, 72, 'sky'); paperStack(c, 132, 86, 3); rect(c, 138, 81, 3, 3, 'coral');
    // bulletin board (week 4)
    rect(c, 194, 92, 2, 12, 'cocoa'); rect(c, 220, 92, 2, 12, 'cocoa');
    rect(c, 190, 82, 36, 16, 'cocoa'); rect(c, 192, 84, 32, 12, 'gold');
    rect(c, 194, 86, 6, 7, 'lav'); rect(c, 214, 85, 7, 6, 'sky'); rect(c, 203, 87, 7, 6, 'lav');
    c.drawImage(ICONS.heart, 203, 86); px(c, 197, 85, 'coral'); px(c, 217, 85, 'plum');
    // couch + coffee table
    rect(c, 160, 146, 48, 14, 'plum'); rect(c, 160, 146, 48, 3, 'cocoa');
    rect(c, 164, 150, 12, 6, 'coral'); rect(c, 180, 150, 12, 6, 'coral'); rect(c, 196, 150, 9, 6, 'coral');
    rect(c, 178, 132, 20, 8, 'cocoa'); rect(c, 178, 132, 20, 2, 'brick'); rect(c, 184, 130, 3, 3, 'gold');
  }

  /* =====================================================================
     SCENARIO SCENES. Each returns a static backdrop; actors are added
     by game.js. Also returns actor placements.
     ===================================================================== */
  const SCENES = {
    title(c) {
      bands(c, 0, 0, W, [['ink', 30], ['navy', 40], ['slate', 40], ['plum', 50]]);
      for (let i = 0; i < 40; i++) px(c, (i * 53) % W, (i * 29) % 70, i % 3 ? 'lav' : 'gold');
      ellipse(c, 218, 13, 7, 7, 'lav'); ellipse(c, 221, 11, 6, 6, 'ink');
      skyline(c, 112, 'cocoa', 'gold', 5);
      skyline(c, 130, 'ink', 'peach', 11);
      rect(c, 0, 140, W, 20, 'ink');
    },
    floor(c) { drawOverworld(c); },
    // character select: a small stage with two spotlights
    select(c) {
      bands(c, 0, 0, W, [['ink', 20], ['navy', 90]]);
      for (let i = 0; i < 24; i++) px(c, (i * 37 + 11) % W, (i * 13) % 18, i % 4 ? 'slate' : 'lav');
      [80, 160].forEach(cx => {
        for (let y = 0; y < 110; y++) { const w = 6 + y * 0.3; rect(c, Math.round(cx - w), y, Math.round(w * 2), 1, y % 2 ? 'navy' : 'slate'); }
      });
      rect(c, 0, 110, W, 50, 'cocoa'); rect(c, 0, 110, W, 2, 'brick');
      for (let x = 0; x < W; x += 24) rect(c, x, 112, 1, 48, 'plum');
      [80, 160].forEach(cx => { ellipse(c, cx, 124, 30, 8, 'ink'); ellipse(c, cx, 121, 30, 8, 'slate'); ellipse(c, cx, 120, 26, 6, 'sky'); });
    },
    ballroom(c) {
      rect(c, 0, 0, W, 76, 'plum');
      for (let x = 6; x < W; x += 38) { rect(c, x, 0, 8, 76, 'brick'); rect(c, x + 1, 0, 1, 76, 'pink'); }
      rect(c, 0, 66, W, 10, 'cocoa'); rect(c, 0, 66, W, 1, 'brick');
      // screen with a slide
      rect(c, 72, 10, 96, 48, 'ink'); rect(c, 74, 12, 92, 44, 'lav'); rect(c, 74, 12, 92, 8, 'navy');
      rect(c, 78, 14, 30, 2, 'lav');
      [[82, 16], [94, 24], [106, 30], [118, 20], [130, 34]].forEach(([x, h]) => rect(c, x, 52 - h, 8, h, x === 130 ? 'coral' : 'teal'));
      rect(c, 140, 26, 20, 2, 'slate'); rect(c, 140, 31, 16, 2, 'slate'); rect(c, 140, 36, 18, 2, 'slate');
      // chandeliers
      [[30, 0], [210, 0]].forEach(([x]) => { rect(c, x, 0, 1, 8, 'gold'); ellipse(c, x, 12, 10, 4, 'gold'); for (let i = -8; i <= 8; i += 4) px(c, x + i, 17, 'lav'); });
      // carpet
      rect(c, 0, 76, W, 84, 'brick');
      for (let y = 80; y < H; y += 10) for (let x = (y / 10) % 2 ? 0 : 10; x < W; x += 20) { px(c, x, y, 'plum'); px(c, x - 1, y + 1, 'plum'); px(c, x + 1, y + 1, 'plum'); px(c, x, y + 2, 'plum'); }
      // round tables
      [[46, 118], [194, 118]].forEach(([x, y]) => { ellipse(c, x, y + 3, 22, 8, 'rose'); ellipse(c, x, y, 22, 8, 'lav'); rect(c, x - 3, y - 4, 2, 4, 'gold'); rect(c, x + 6, y - 2, 3, 2, 'coral'); });
    },
    desks(c) {
      rect(c, 0, 0, W, 82, 'slate');
      rect(c, 150, 10, 76, 50, 'navy'); rect(c, 152, 12, 72, 46, 'sky');
      ellipse(c, 170, 24, 8, 3, 'lav'); ellipse(c, 205, 18, 6, 2, 'lav');
      for (let x = 152; x < 224; x += 12) rect(c, x, 58 - (10 + ((x * 7) % 22)), 10, 10 + ((x * 7) % 22), 'slate');
      rect(c, 187, 12, 2, 46, 'navy');
      ellipse(c, 44, 26, 10, 10, 'lav'); frame(c, 34, 16, 21, 21, 'ink'); rect(c, 44, 18, 1, 8, 'ink'); rect(c, 44, 26, 6, 1, 'ink');
      rect(c, 0, 78, W, 4, 'navy');
      rect(c, 0, 82, W, 78, 'rose');
      for (let x = 0; x < W; x += 16) rect(c, x, 82, 1, 78, 'pink');
      for (let y = 98; y < H; y += 16) rect(c, 0, y, W, 1, 'pink');
    },
    desksFront(c) { // drawn over the seated new hire
      rect(c, 16, 100, 84, 14, 'brick'); rect(c, 16, 100, 84, 1, 'peach'); rect(c, 16, 114, 84, 6, 'cocoa');
      monitor(c, 28, 82, 'sky', 16, 12); paperStack(c, 70, 98, 7); rect(c, 54, 95, 4, 5, 'coral');
      rect(c, 136, 100, 84, 14, 'brick'); rect(c, 136, 100, 84, 1, 'peach'); rect(c, 136, 114, 84, 6, 'cocoa');
      rect(c, 140, 82, 22, 16, 'ink'); robotScreen(c, 141, 83, 20, 12); rect(c, 149, 98, 4, 2, 'ink');
      paperStack(c, 194, 98, 2);
    },
    office(c) {
      rect(c, 0, 0, W, 86, 'sage');
      rect(c, 128, 8, 104, 64, 'ink'); rect(c, 130, 10, 100, 60, 'sky');
      dither(c, 130, 10, 100, 14, 'sky', 'lav');
      c.save(); c.beginPath(); c.rect(130, 10, 100, 60); c.clip();
      skyline(c, 60, 'slate', 'gold', 7);
      c.restore();
      rect(c, 128, 70, 104, 3, 'ink'); rect(c, 178, 10, 2, 60, 'ink');
      // whiteboard with a market-size chart
      rect(c, 12, 12, 100, 54, 'ink'); rect(c, 14, 14, 96, 50, 'lav');
      rect(c, 22, 58, 80, 1, 'ink'); rect(c, 22, 20, 1, 38, 'ink');
      rect(c, 34, 46, 14, 12, 'teal');
      for (let y = 24; y < 58; y += 3) rect(c, 70, y, 14, 2, 'coral');
      for (let y = 30; y < 44; y += 3) px(c, 56, y, 'ink');
      px(c, 55, 31, 'ink'); px(c, 57, 31, 'ink'); px(c, 54, 32, 'ink'); px(c, 58, 32, 'ink');
      rect(c, 14, 64, 96, 3, 'slate');
      rect(c, 0, 84, W, 2, 'moss');
      rect(c, 0, 86, W, 74, 'brick');
      for (let y = 92; y < H; y += 8) { rect(c, 0, y, W, 1, 'cocoa'); for (let x = (y * 3) % 40; x < W; x += 40) rect(c, x, y - 7, 1, 7, 'cocoa'); }
      plant(c, 218, 88);
    },
    officeFront(c) {
      rect(c, 120, 104, 104, 10, 'cocoa'); rect(c, 120, 104, 104, 1, 'brick'); rect(c, 124, 114, 96, 20, 'cocoa'); rect(c, 126, 116, 92, 16, 'brick');
      rect(c, 150, 96, 18, 8, 'ink'); rect(c, 151, 97, 16, 6, 'slate'); rect(c, 148, 103, 22, 1, 'ink');
      rect(c, 196, 98, 6, 6, 'lav'); rect(c, 203, 100, 2, 2, 'lav');
    },
    lounge(c) {
      rect(c, 0, 0, W, 80, 'teal');
      for (let y = 6; y < 80; y += 12) for (let x = (y / 6) % 2 ? 0 : 12; x < W; x += 24) px(c, x, y, 'lav');
      // bulletin board
      rect(c, 56, 6, 128, 60, 'cocoa'); rect(c, 60, 10, 120, 52, 'gold');
      dither(c, 60, 10, 120, 52, 'gold', 'peach', 0);
      rect(c, 66, 14, 22, 26, 'lav'); rect(c, 69, 18, 16, 1, 'slate'); rect(c, 69, 22, 14, 1, 'slate'); rect(c, 69, 26, 16, 1, 'slate');
      rect(c, 94, 14, 52, 42, 'lav'); frame(c, 94, 14, 52, 42, 'rose');
      const bigHeart = sprite(['.hhh.hhh.', 'hhhhhhhhh', 'hhhhhhhhh', 'hhhhhhhhh', '.hhhhhhh.', '..hhhhh..', '...hhh...', '....h....'], { h: 'coral' });
      c.save(); c.imageSmoothingEnabled = false; c.drawImage(bigHeart, 106, 20, 28, 25); c.restore();
      rect(c, 104, 48, 32, 2, 'plum');
      rect(c, 152, 16, 22, 18, 'sky'); rect(c, 155, 20, 16, 1, 'lav'); rect(c, 155, 24, 12, 1, 'lav');
      rect(c, 150, 40, 24, 18, 'lav'); ellipse(c, 162, 49, 5, 5, 'sage'); rect(c, 162, 44, 1, 10, 'moss');
      rect(c, 70, 44, 18, 14, 'peach'); rect(c, 73, 48, 12, 1, 'brick');
      [[76, 13], [118, 12], [162, 15], [160, 39], [78, 43]].forEach(([x, y]) => px(c, x, y, 'coral'));
      rect(c, 0, 76, W, 4, 'sage');
      rect(c, 0, 80, W, 80, 'rose');
      for (let x = 0; x < W; x += 20) rect(c, x, 80, 1, 80, 'pink');
      // couch
      rect(c, 6, 96, 62, 30, 'plum'); rect(c, 6, 96, 62, 4, 'cocoa'); rect(c, 4, 104, 6, 22, 'cocoa'); rect(c, 64, 104, 6, 22, 'cocoa');
      rect(c, 12, 106, 16, 10, 'coral'); rect(c, 30, 106, 16, 10, 'coral'); rect(c, 48, 106, 14, 10, 'peach');
      plant(c, 220, 66); plant(c, 210, 140);
      rect(c, 84, 140, 30, 6, 'cocoa'); rect(c, 84, 140, 30, 2, 'brick'); rect(c, 92, 137, 4, 4, 'gold'); rect(c, 100, 138, 3, 3, 'sky');
    },
    rooftop(c) {
      bands(c, 0, 0, W, [['plum', 22], ['coral', 20], ['peach', 18], ['gold', 22], ['lav', 6]]);
      ellipse(c, 168, 82, 16, 16, 'lav'); ellipse(c, 168, 82, 13, 13, 'gold');
      skyline(c, 96, 'brick', 'gold', 2);
      skyline(c, 118, 'cocoa', 'peach', 9);
      rect(c, 0, 120, W, 40, 'slate'); rect(c, 0, 120, W, 3, 'ink');
      for (let x = 0; x < W; x += 24) rect(c, x, 123, 1, 37, 'navy');
      rect(c, 0, 140, W, 1, 'navy');
      rect(c, 18, 104, 20, 16, 'sage'); rect(c, 18, 104, 20, 2, 'moss'); rect(c, 22, 100, 4, 4, 'sage');
      plant(c, 206, 106);
    },
  };

  window.ART = { P, SHADE, W, H, T, rect, px, sprite, person, LOOKS, CROWD, ICONS, drawNum, MAP, SCENES, canvas, ellipse };
})();

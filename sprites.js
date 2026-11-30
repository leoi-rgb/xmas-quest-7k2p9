// Pixel-art sprites, drawn from code. Flat colour shapes are run through
// polish(): outline + top-left highlight + bottom-right shadow + dithered shading,
// which is what gives them that finer, shaded "real pixel art" look.
window.Sprites = (() => {
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const hex2 = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const rgb = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const shade = (h, f) => { const [r, g, b] = hex2(h); return rgb(r * f, g * f, b * f); };
  const lighten = (h, a) => { const [r, g, b] = hex2(h); return rgb(r + (255 - r) * a, g + (255 - g) * a, b + (255 - b) * a); };
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]].map((r) => r.map((v) => (v + 0.5) / 16));

  const rc = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const ell = (g, cx, cy, rx, ry, c) => {
    g.fillStyle = c;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) g.fillRect(x, y, 1, 1);
      }
    }
  };
  const tri = (g, x, y, w, h, c) => {
    g.fillStyle = c;
    for (let r = 0; r < h; r++) {
      const ww = Math.max(1, Math.round(w * (r + 1) / h));
      g.fillRect(x + Math.round((w - ww) / 2), y + r, ww, 1);
    }
  };

  // Outline + light + shadow pass. Output is 2px larger in each direction.
  function polish(src, outline = '#0a0f1c') {
    const w = src.width, h = src.height;
    const sd = src.getContext('2d').getImageData(0, 0, w, h).data;
    const W2 = w + 2, H2 = h + 2;
    const out = mk(W2, H2), og = out.getContext('2d');
    const od = og.createImageData(W2, H2), o = od.data;
    const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && sd[(y * w + x) * 4 + 3] > 40;
    const same = (x, y, xx, yy) => {
      if (!op(xx, yy)) return false;
      const i = (y * w + x) * 4, j = (yy * w + xx) * 4;
      return Math.abs(sd[i] - sd[j]) + Math.abs(sd[i + 1] - sd[j + 1]) + Math.abs(sd[i + 2] - sd[j + 2]) < 30;
    };
    let x0 = w, x1 = 0, y0 = h, y1 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (op(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const sx = (x1 - x0) || 1, sy = (y1 - y0) || 1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!op(x, y)) continue;
        const i = (y * w + x) * 4;
        const t = ((x - x0) / sx) * 0.5 + ((y - y0) / sy) * 0.5 + (BAYER[y & 3][x & 3] - 0.5) * 0.4;
        let k = t < 0.32 ? 1 : t > 0.68 ? -1 : 0;
        if (!same(x, y, x, y - 1) || !same(x, y, x - 1, y)) k += 1;
        if (!same(x, y, x, y + 1) || !same(x, y, x + 1, y)) k -= 1;
        const f = (v) => (k > 0 ? v + (255 - v) * 0.15 * Math.min(k, 2) + 8 * Math.min(k, 2) : v * (1 + 0.17 * Math.max(k, -2)));
        const j = ((y + 1) * W2 + (x + 1)) * 4;
        o[j] = Math.max(0, Math.min(255, f(sd[i])));
        o[j + 1] = Math.max(0, Math.min(255, f(sd[i + 1])));
        o[j + 2] = Math.max(0, Math.min(255, f(sd[i + 2])));
        o[j + 3] = 255;
      }
    }
    const ol = hex2(outline);
    const edge = [];
    for (let y = 0; y < H2; y++) {
      for (let x = 0; x < W2; x++) {
        const j = (y * W2 + x) * 4;
        if (o[j + 3]) continue;
        for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W2 || ny >= H2) continue;
          const n = (ny * W2 + nx) * 4;
          if (o[n + 3]) { edge.push([j, o[n] * 0.22 + ol[0] * 0.5, o[n + 1] * 0.22 + ol[1] * 0.5, o[n + 2] * 0.22 + ol[2] * 0.5]); break; }
        }
      }
    }
    for (const [j, r, g, b] of edge) { o[j] = r; o[j + 1] = g; o[j + 2] = b; o[j + 3] = 255; }
    og.putImageData(od, 0, 0);
    return out;
  }

  // Shift rows sideways so the top leans toward one side (keeps pixels crisp).
  function lean(src, px) {
    const w = src.width, h = src.height, pad = Math.abs(px);
    const c = mk(w + pad, h), g = c.getContext('2d');
    const off = px < 0 ? pad : 0;
    for (let y = 0; y < h; y++) {
      const s = Math.round(px * (1 - y / (h - 1)));
      g.drawImage(src, 0, y, w, 1, off + s, y, w, 1);
    }
    return c;
  }

  const finish = (c, scale) => { c.style.width = c.width * scale + 'px'; c.style.height = c.height * scale + 'px'; return c; };
  const clone = (src, scale = 3) => { const c = mk(src.width, src.height); c.getContext('2d').drawImage(src, 0, 0); return finish(c, scale); };
  const cache = {};
  const cached = (key, fn) => cache[key] || (cache[key] = fn());

  // ------------------------------------------------------------------ people
  const LOOK_DEFAULT = {
    him: { skin: '#c68a5e', hair: '#2a1a12', beanie: '#d6303d', pom: '#ffffff', coat: '#25324f', scarf: '#3b9ed8', pants: '#2e4470', boots: '#5a3a24', mitten: '#d6303d' },
    her: { skin: '#e0a982', hair: '#3a2218', beanie: '#ff8fb1', pom: '#ffffff', coat: '#efe6d6', scarf: '#d6303d', pants: '#1d1d2b', boots: '#4a2f22', mitten: '#ff8fb1' },
  };
  const look = (who) => ({ ...LOOK_DEFAULT[who], ...((window.CONFIG && window.CONFIG.looks && window.CONFIG.looks[who]) || {}) });

  function person(who) {
    const L = look(who), female = who === 'her';
    const c = mk(32, 46), g = c.getContext('2d');
    g.translate(0, 2);
    rc(g, 10, 40, 6, 3, L.boots); rc(g, 17, 40, 6, 3, L.boots);
    rc(g, 11, 30, 5, 10, L.pants); rc(g, 17, 30, 5, 10, L.pants);
    ell(g, 16, 19, 9, 4, L.coat); rc(g, 7, 19, 18, 12, L.coat);
    rc(g, 4, 19, 4, 11, L.coat); rc(g, 24, 19, 4, 11, L.coat);
    rc(g, 4, 30, 4, 3, L.mitten); rc(g, 24, 30, 4, 3, L.mitten);
    if (female) { ell(g, 16, 12, 8, 10, L.hair); rc(g, 8, 12, 3, 15, L.hair); rc(g, 21, 12, 3, 15, L.hair); }
    ell(g, 16, 12, 6, 7, L.skin);
    if (!female) { rc(g, 9, 9, 2, 4, L.hair); rc(g, 21, 9, 2, 4, L.hair); }
    ell(g, 16, 6, 7, 5, L.beanie); rc(g, 9, 7, 14, 3, L.beanie);
    ell(g, 16, 0, 2, 2, L.pom);
    rc(g, 9, 18, 14, 3, L.scarf); rc(g, 13, 21, 4, 6, L.scarf);
    const o = polish(c), og = o.getContext('2d');
    const D = (x, y, w, h, col) => rc(og, x + 1, y + 3, w, h, col);
    D(13, 11, 1, 2, '#1a1220'); D(18, 11, 1, 2, '#1a1220');
    D(15, 15, 3, 1, '#9a4455'); D(14, 14, 1, 1, '#9a4455'); D(18, 14, 1, 1, '#9a4455');
    if (female) { D(11, 13, 2, 1, '#ff9aa8'); D(20, 13, 2, 1, '#ff9aa8'); }
    D(9, 9, 14, 1, shade(L.beanie, 0.78));
    D(8, 24, 16, 1, shade(L.coat, 0.72)); D(8, 28, 16, 1, shade(L.coat, 0.72)); D(16, 27, 1, 3, shade(L.coat, 0.6));
    D(9, 19, 14, 1, lighten(L.scarf, 0.35));
    return o;
  }

  function miles() {
    const K = '#20202e', R = '#e8404c';
    const c = mk(32, 46), g = c.getContext('2d');
    g.translate(0, 2);
    rc(g, 10, 40, 6, 3, R); rc(g, 17, 40, 6, 3, R);
    rc(g, 11, 28, 5, 12, K); rc(g, 17, 28, 5, 12, K);
    ell(g, 16, 19, 8, 3, K); rc(g, 9, 19, 14, 10, K);
    rc(g, 5, 19, 4, 11, K); rc(g, 23, 19, 4, 11, K);
    rc(g, 5, 30, 4, 3, R); rc(g, 23, 30, 4, 3, R);
    ell(g, 16, 10, 8, 9, K);
    const o = polish(c), og = o.getContext('2d');
    const D = (x, y, w, h, col) => rc(og, x + 1, y + 3, w, h, col);
    // lenses
    D(12, 8, 4, 1, '#f4f7ff'); D(11, 9, 5, 1, '#f4f7ff'); D(12, 10, 3, 1, '#f4f7ff');
    D(17, 8, 4, 1, '#f4f7ff'); D(17, 9, 5, 1, '#f4f7ff'); D(18, 10, 3, 1, '#f4f7ff');
    // web lines + spider + suit stripes + soles
    D(16, 2, 1, 5, R); D(13, 5, 1, 1, R); D(19, 5, 1, 1, R); D(12, 13, 1, 1, R); D(20, 13, 1, 1, R); D(14, 14, 5, 1, shade(R, 0.8));
    D(14, 21, 1, 1, R); D(18, 21, 1, 1, R); D(15, 22, 1, 1, R); D(17, 22, 1, 1, R); D(16, 21, 1, 4, R); D(15, 24, 1, 1, R); D(17, 24, 1, 1, R); D(14, 25, 1, 1, R); D(18, 25, 1, 1, R);
    D(10, 21, 1, 8, R); D(22, 21, 1, 8, R); D(12, 31, 1, 9, R); D(20, 31, 1, 9, R);
    D(10, 42, 6, 1, '#ffffff'); D(17, 42, 6, 1, '#ffffff');
    return o;
  }

  function gwen() {
    const W = '#f2f4ff', K = '#20202e', P = '#ff7eb6', B = '#52d1f6';
    const c = mk(32, 46), g = c.getContext('2d');
    g.translate(0, 2);
    rc(g, 10, 40, 6, 3, P); rc(g, 17, 40, 6, 3, B);
    rc(g, 11, 30, 5, 10, K); rc(g, 17, 30, 5, 10, K);
    rc(g, 10, 28, 12, 3, W);
    ell(g, 16, 20, 8, 3, W); rc(g, 9, 19, 14, 9, W);
    rc(g, 5, 19, 4, 10, W); rc(g, 23, 19, 4, 10, W);
    rc(g, 5, 29, 4, 3, K); rc(g, 23, 29, 4, 3, K);
    ell(g, 16, 10, 9, 10, W);
    const o = polish(c), og = o.getContext('2d');
    const D = (x, y, w, h, col) => rc(og, x + 1, y + 3, w, h, col);
    D(8, 6, 1, 9, P); D(24, 6, 1, 9, B);
    D(11, 9, 5, 3, K); D(12, 10, 3, 1, '#ffffff'); D(17, 9, 5, 3, K); D(18, 10, 3, 1, '#ffffff');
    D(10, 22, 12, 1, P); D(10, 23, 12, 1, B); D(10, 28, 12, 1, K);
    return o;
  }

  function hugCanvas() {
    const m = lean(miles(), 3), gw = lean(gwen(), -3);
    const w = m.width + gw.width - 14, h = 50;
    const c = mk(w, h), g = c.getContext('2d');
    g.drawImage(m, 0, 2);
    g.drawImage(gw, m.width - 14, 2);
    const arm = (len, col, glove) => {
      const f = mk(len, 5), fg = f.getContext('2d');
      rc(fg, 0, 0, len, 4, col); rc(fg, len - 3, 0, 3, 4, glove);
      return polish(f);
    };
    g.drawImage(arm(26, '#f2f4ff', '#20202e'), 8, 24);
    g.drawImage(arm(26, '#20202e', '#e8404c'), 20, 29);
    return c;
  }

  // ------------------------------------------------------------------ extras
  const HEART = ['.RRR.RRR.', 'RRRRRRRRR', 'RRRRRRRRR', 'RRRRRRRRR', '.RRRRRRR.', '..RRRRR..', '...RRR...', '....R....'];
  function fromGrid(grid, pal) {
    const c = mk(grid[0].length, grid.length), g = c.getContext('2d');
    grid.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.' && pal[ch]) rc(g, x, y, 1, 1, pal[ch]); }));
    return c;
  }
  const GP = { K: '#20202e', R: '#e63946', W: '#f4f7ff', Y: '#ffd23f', G: '#2a9d5c', N: '#8a5a3b', C: '#5b3a29', L: '#c9d3f2', B: '#4cc9f0', P: '#ff8fb1' };
  const GRIDS = {
    market: ['.RWRWRWRWRW.', 'RWRWRWRWRWRW', 'RRRRRRRRRRRR', '.N........N.', '.N.YY..YY.N.', '.N.YY..YY.N.', '.NNNNNNNNNN.', '.NGGNGGNGGN.', '.NGGNGGNGGN.', '.NNNNNNNNNN.', '.N........N.', '.N........N.'],
    cup: ['...L...L....', '....L...L...', '...L...L....', '............', '.WWWWWWWWW..', '.WCCCCCCCWWW', '.WWWWWWWWW.W', '.WWWWWWWWW.W', '.WWWWWWWWWWW', '..WWWWWWW...', '.RRRRRRRRR..', '............'],
    skate: ['..WWWW......', '..WWWW......', '..WWWW......', '..WWWW......', '..WWWWWWW...', '..WWWWWWWW..', '..WWWWWWWWW.', '..RRRRRRRRR.', '.LLLLLLLLLLL', '.BBBBBBBBBBB', '............', '............'],
    rollerskate: ['..WWW.........', '..WWW.........', '..WWW.........', '..WWWW........', '..WWWWWW......', '..WWWWWWWW....', '.PPPPPPPPPPP..', '.KKKKKKKKKKK..', '..KK.....KK...', '.KKKK...KKKK..', '.KKKK...KKKK..', '..KK.....KK...'],
    gift: ['...RR..RR...', '..R..RR..R..', '...RRYYRR...', '.PPPPYYPPPP.', '.PPPPYYPPPP.', '.YYYYYYYYYY.', '.PPPPYYPPPP.', '.PPPPYYPPPP.', '.PPPPYYPPPP.', '.PPPPYYPPPP.', '.PPPPYYPPPP.', '............'],
  };

  function digicam() {
    const c = mk(22, 16), g = c.getContext('2d');
    rc(g, 1, 4, 20, 11, '#cfd6e6');
    g.clearRect(1, 4, 1, 1); g.clearRect(20, 4, 1, 1); g.clearRect(1, 14, 1, 1); g.clearRect(20, 14, 1, 1);
    rc(g, 4, 2, 6, 2, '#cfd6e6'); rc(g, 5, 1, 4, 1, '#ffe9a0'); rc(g, 14, 2, 4, 2, '#e8404c');
    ell(g, 11, 9.5, 4.8, 4.8, '#2a2f45'); ell(g, 11, 9.5, 3.4, 3.4, '#2f86c4');
    rc(g, 2, 12, 5, 1, '#9aa5bd'); rc(g, 17, 6, 3, 2, '#ffe9a0');
    const o = polish(c), og = o.getContext('2d');
    rc(og, 10, 8, 2, 1, '#bfe6ff'); rc(og, 10, 9, 1, 1, '#ffffff');
    return o;
  }
  function player() {
    const c = mk(14, 22), g = c.getContext('2d');
    rc(g, 1, 1, 12, 20, '#f48fb6');
    g.clearRect(1, 1, 1, 1); g.clearRect(12, 1, 1, 1); g.clearRect(1, 20, 1, 1); g.clearRect(12, 20, 1, 1);
    rc(g, 3, 3, 8, 7, '#8fe3ee'); ell(g, 7, 15.5, 4, 4, '#eef1fb'); ell(g, 7, 15.5, 1.6, 1.6, '#f48fb6');
    return polish(c);
  }
  function stripIcon() {
    const c = mk(10, 24), g = c.getContext('2d');
    rc(g, 0, 0, 10, 24, '#f6f2e6');
    for (let i = 0; i < 4; i++) { rc(g, 1, 1 + i * 6, 8, 5, '#33415f'); rc(g, 4, 3 + i * 6, 2, 1, '#ff8fb1'); }
    return polish(c);
  }
  function books() {
    const c = mk(20, 15), g = c.getContext('2d');
    rc(g, 1, 10, 17, 4, '#2f6fb5'); rc(g, 2, 6, 15, 4, '#d6303d'); rc(g, 3, 2, 13, 4, '#2a9d5c');
    rc(g, 17, 10, 2, 4, '#f4efe0'); rc(g, 16, 6, 2, 4, '#f4efe0'); rc(g, 15, 2, 2, 4, '#f4efe0');
    const o = polish(c), og = o.getContext('2d');
    rc(og, 4, 12, 9, 1, '#ffd23f'); rc(og, 5, 8, 8, 1, '#ffd23f'); rc(og, 6, 4, 6, 1, '#ffd23f');
    return o;
  }
  function tree() {
    const c = mk(34, 44), g = c.getContext('2d');
    for (let k = 0; k < 5; k++) {
      const top = 4 + k * 7, max = 4 + k * 3;
      for (let r = 0; r < 10; r++) {
        const half = Math.round(max * (r + 1) / 10);
        rc(g, 17 - half, top + r, half * 2 + 1, 1, k % 2 ? '#1d8a52' : '#17784a');
      }
    }
    rc(g, 15, 39, 4, 5, '#6b4428');
    rc(g, 17, 0, 1, 3, '#ffd23f'); rc(g, 16, 1, 3, 1, '#ffd23f');
    [[14, 12, '#e63946'], [21, 17, '#ffd23f'], [11, 24, '#4cc9f0'], [24, 26, '#e63946'], [17, 31, '#ffd23f'], [8, 35, '#4cc9f0'], [27, 36, '#e63946'], [18, 20, '#ff8fb1']]
      .forEach(([x, y, col]) => rc(g, x, y, 2, 2, col));
    return polish(c);
  }

  // --------------------------------------------------------- cats and dogs
  function cat(kind, fur) {
    const belly = lighten(fur, 0.5), dark = shade(fur, 0.62);
    const c = mk(32, 32), g = c.getContext('2d');
    ell(g, 27, 24, 2.5, 6, fur);
    ell(g, 15, 24, 9, 7, fur); ell(g, 15, 26, 5, 5, belly);
    rc(g, 8, 29, 4, 2, belly); rc(g, 18, 29, 4, 2, belly);
    tri(g, 5, 1, 9, 9, fur); tri(g, 18, 1, 9, 9, fur);
    tri(g, 8, 4, 4, 5, '#f6a6b8'); tri(g, 20, 4, 4, 5, '#f6a6b8');
    ell(g, 16, 13, 10, 8, fur); ell(g, 16, 17, 5, 3, belly);
    const o = polish(c), og = o.getContext('2d');
    const D = (x, y, w, h, col) => rc(og, x + 1, y + 1, w, h, col);
    D(15, 6, 1, 3, dark); D(12, 7, 1, 2, dark); D(19, 7, 1, 2, dark);
    D(15, 16, 2, 1, '#f07a98');
    if (kind === 'judge') {
      D(10, 11, 5, 3, '#f4f7d8'); D(17, 11, 5, 3, '#f4f7d8');
      D(13, 12, 2, 2, '#14121f'); D(20, 12, 2, 2, '#14121f');
      D(10, 11, 5, 1, dark); D(17, 11, 5, 1, dark);
      D(14, 19, 4, 1, dark);
    } else if (kind === 'happy') {
      // closed, smiling eyes (^ ^), rosy cheeks, big open grin
      D(10, 12, 1, 1, '#14121f'); D(11, 11, 2, 1, '#14121f'); D(13, 12, 1, 1, '#14121f');
      D(19, 12, 1, 1, '#14121f'); D(20, 11, 2, 1, '#14121f'); D(22, 12, 1, 1, '#14121f');
      D(8, 15, 3, 1, '#f6a6b8'); D(22, 15, 3, 1, '#f6a6b8');
      ell(og, 17, 20.5, 3.4, 2.6, '#4a1020'); ell(og, 17, 22, 2, 1.2, '#f06a8a');
    } else {
      D(10, 11, 1, 1, '#14121f'); D(11, 12, 2, 1, '#14121f'); D(10, 13, 1, 1, '#14121f');
      D(21, 11, 1, 1, '#14121f'); D(19, 12, 2, 1, '#14121f'); D(21, 13, 1, 1, '#14121f');
      ell(og, 17, 21, 3.2, 3, '#4a1020'); ell(og, 17, 22.5, 2, 1.4, '#f06a8a');
    }
    return o;
  }
  function dog(kind, fur) {
    const light = lighten(fur, 0.5), dark = shade(fur, 0.62);
    const c = mk(32, 32), g = c.getContext('2d');
    ell(g, 27, 22, 2, 4, fur);
    ell(g, 16, 25, 9, 6, fur); ell(g, 16, 27, 5, 4, light);
    rc(g, 9, 29, 4, 2, light); rc(g, 19, 29, 4, 2, light);
    ell(g, 6, 14, 3, 6, dark); ell(g, 26, 14, 3, 6, dark);
    ell(g, 16, 12, 9, 8, fur); ell(g, 16, 17, 5, 4, light);
    const o = polish(c), og = o.getContext('2d');
    const D = (x, y, w, h, col) => rc(og, x + 1, y + 1, w, h, col);
    D(15, 15, 3, 2, '#1b1424');
    if (kind === 'happy') {
      D(11, 9, 2, 2, '#1b1424'); D(19, 9, 2, 2, '#1b1424'); D(11, 9, 1, 1, '#ffffff'); D(19, 9, 1, 1, '#ffffff');
      D(13, 19, 1, 1, '#1b1424'); D(19, 19, 1, 1, '#1b1424'); D(14, 20, 5, 1, '#1b1424');
      D(15, 21, 3, 4, '#f06a8a');
    } else {
      ell(og, 13, 11, 3, 3, '#ffffff'); ell(og, 21, 12, 2, 2, '#ffffff');
      D(14, 12, 2, 2, '#1b1424'); D(21, 12, 1, 1, '#1b1424');
      D(13, 19, 6, 1, '#1b1424'); D(17, 20, 3, 4, '#f06a8a');
    }
    return o;
  }
  function cardinal() {
    const c = mk(18, 16), g = c.getContext('2d');
    rc(g, 0, 10, 5, 3, '#a81b2b');
    ell(g, 8, 9, 6, 5, '#d62839'); ell(g, 11, 5, 4, 4, '#d62839');
    tri(g, 9, 0, 4, 4, '#d62839'); ell(g, 7, 10, 4, 3, '#a81b2b');
    rc(g, 15, 6, 2, 2, '#ffb347'); rc(g, 13, 5, 2, 3, '#14121f');
    rc(g, 7, 14, 1, 2, '#3a2a20'); rc(g, 10, 14, 1, 2, '#3a2a20');
    return polish(c);
  }

  // ------------------------------------------------------- bench (story art)
  function bench() {
    const S = '#08111c';
    const c = mk(70, 46), g = c.getContext('2d');
    rc(g, 4, 34, 62, 3, S); rc(g, 6, 24, 58, 2, S); rc(g, 6, 28, 58, 2, S);
    rc(g, 6, 24, 2, 12, S); rc(g, 62, 24, 2, 12, S);
    rc(g, 8, 37, 3, 8, S); rc(g, 59, 37, 3, 8, S);
    // him: broad shoulders, round head, beanie with a pom
    ell(g, 24, 29, 11, 6, S); rc(g, 13, 29, 22, 6, S);
    rc(g, 22, 22, 5, 5, S);
    ell(g, 24, 19, 6, 6.5, S); ell(g, 24, 14.5, 7, 4.5, S); ell(g, 24, 9.5, 2.6, 2.6, S);
    // her: leaning on his shoulder, long hair, beanie with a pom
    ell(g, 44, 31, 9, 5, S); rc(g, 35, 31, 18, 4, S);
    ell(g, 38, 21, 6, 6.5, S); ell(g, 38, 16.5, 7, 4.5, S); ell(g, 38, 11.5, 2.6, 2.6, S);
    rc(g, 31, 21, 4, 12, S); rc(g, 41, 22, 5, 11, S);
    const d = c.getContext('2d').getImageData(0, 0, 70, 46);
    const o = new Uint8ClampedArray(d.data);
    const a = (x, y) => (x < 0 || y < 0 || x >= 70 || y >= 46) ? 0 : d.data[(y * 70 + x) * 4 + 3];
    for (let y = 0; y < 46; y++) for (let x = 0; x < 70; x++) {
      if (!a(x, y)) continue;
      const i = (y * 70 + x) * 4;
      let col = null;
      if (!a(x - 1, y)) col = [88, 150, 186]; else if (!a(x, y - 1)) col = [46, 90, 120];
      if (col) { o[i] = col[0]; o[i + 1] = col[1]; o[i + 2] = col[2]; }
    }
    g.putImageData(new ImageData(o, 70, 46), 0, 0);
    rc(g, 33, 33, 2, 1, '#ffd98a'); rc(g, 31, 32, 2, 2, '#e9eef7'); rc(g, 36, 32, 2, 2, '#e9eef7');
    return c;
  }

  // ----------------------------------------------------------- photo booth
  const FW = 56, FH = 52;
  const POSES = [
    { him: [-4, 8, 0], her: [26, 8, 0], hearts: 0 },
    { him: [-1, 8, 2], her: [23, 8, -2], hearts: 0 },
    { him: [2, 8, 4], her: [20, 8, -4], hearts: 1 },
    { him: [3, 10, 5], her: [19, 10, -5], hearts: 3 },
  ];
  function frame(i) {
    const P = POSES[i % POSES.length];
    const c = mk(FW, FH), g = c.getContext('2d');
    for (let x = 0; x < FW; x += 4) rc(g, x, 0, 4, FH, (x / 4) % 2 ? '#8a2132' : '#9c2a3c');
    for (let y = 0; y < FH; y += 2) { g.fillStyle = `rgba(255,220,200,${0.1 - y / FH * 0.08})`; g.fillRect(0, y, FW, 1); }
    const him = lean(cached('him', () => person('him')), P.him[2]);
    const her = lean(cached('her', () => person('her')), P.her[2]);
    g.drawImage(him, P.him[0], P.him[1]);
    g.drawImage(her, P.her[0], P.her[1]);
    for (let h = 0; h < P.hearts; h++) {
      const hs = cached('hs', () => polish(fromGrid(HEART, { R: '#ff8fb1' })));
      g.drawImage(hs, 22 + h * 8 - 8, 2 + (h % 2) * 5);
    }
    rc(g, 0, 0, FW, 1, '#14121f'); rc(g, 0, FH - 1, FW, 1, '#14121f');
    rc(g, 0, 0, 1, FH, '#14121f'); rc(g, FW - 1, 0, 1, FH, '#14121f');
    return c;
  }
  function strip(frames, cap1, cap2) {
    const W = FW + 12, H = 6 + 4 * FH + 3 * 4 + 24;
    const c = mk(W, H), g = c.getContext('2d');
    rc(g, 0, 0, W, H, '#f8f3e8');
    rc(g, 0, 0, 1, H, '#e2dccb'); rc(g, W - 1, 0, 1, H, '#e2dccb');
    for (let i = 0; i < 4; i++) {
      const y = 6 + i * (FH + 4);
      if (frames[i]) g.drawImage(frames[i], 6, y);
      else { rc(g, 6, y, FW, FH, '#2a2d42'); rc(g, 6 + FW / 2 - 1, y + FH / 2 - 3, 2, 5, '#4b4f73'); }
    }
    g.fillStyle = '#33415f'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const fit = (txt, size) => { g.font = `${size}px VT323, monospace`; while (size > 6 && g.measureText(txt).width > W - 6) { size--; g.font = `${size}px VT323, monospace`; } };
    fit(cap1, 13); g.fillText(cap1, W / 2, H - 12);
    g.fillStyle = '#c0452f'; fit(cap2, 11); g.fillText(cap2, W / 2, H - 3);
    return c;
  }
  function stripBlob(frames, cap1, cap2, cb) {
    const s = strip(frames, cap1, cap2), k = 6;
    const big = mk(s.width * k, s.height * k), g = big.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(s, 0, 0, big.width, big.height);
    big.toBlob(cb, 'image/png');
  }

  // --------------------------------------------------------------- public API
  const API = {
    him: (s = 3) => clone(cached('him', () => person('him')), s),
    her: (s = 3) => clone(cached('her', () => person('her')), s),
    miles: (s = 3) => clone(cached('miles', miles), s),
    gwen: (s = 3) => clone(cached('gwen', gwen), s),
    hug: (s = 4) => clone(cached('hug', hugCanvas), s),
    tree: (s = 4) => clone(cached('tree', tree), s),
    bench: (s = 4) => clone(cached('bench', bench), s),
    heart(s = 3, variant = 'full') {
      const pal = variant === 'empty' ? { R: '#2a2d52' } : variant === 'pink' ? { R: '#ff8fb1' } : { R: '#e63946' };
      return clone(cached('heart' + variant, () => polish(fromGrid(HEART, pal))), s);
    },
    icon(name, s = 3) {
      if (GRIDS[name]) return clone(cached('i' + name, () => polish(fromGrid(GRIDS[name], GP))), s);
      const fn = { digicam, player, strip: stripIcon, books }[name];
      return clone(cached('i' + name, fn || (() => polish(fromGrid(GRIDS.gift, GP)))), s);
    },
    cat: (kind = 'judge', fur = '#e9a35a', s = 4) => clone(cached(`cat${kind}${fur}`, () => cat(kind, fur)), s),
    dog: (kind = 'happy', fur = '#c98f4d', s = 4) => clone(cached(`dog${kind}${fur}`, () => dog(kind, fur)), s),
    cardinalRaw: () => cached('cardinal', cardinal),
    // Small roller-skating versions of the two of them for the quest map.
    skater(who, s = 2) {
      const src = cached(who, () => person(who));
      const c = mk(18, 26), g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(src, 0, 0, src.width, src.height, 0, 0, 17, 24);
      rc(g, 3, 22, 5, 2, '#f4f7ff'); rc(g, 9, 22, 5, 2, '#f4f7ff');
      rc(g, 3, 24, 5, 1, '#ff8fb1'); rc(g, 9, 24, 5, 1, '#ff8fb1');
      rc(g, 3, 25, 1, 1, '#14121f'); rc(g, 7, 25, 1, 1, '#14121f'); rc(g, 9, 25, 1, 1, '#14121f'); rc(g, 13, 25, 1, 1, '#14121f');
      return finish(c, s);
    },
    frame, strip: (frames, a, b, s = 2) => finish(strip(frames, a, b), s), stripBlob, POSES,
  };
  return API;
})();

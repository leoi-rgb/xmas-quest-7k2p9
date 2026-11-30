// Moonlit pixel-art Chicago: dithered sky, shaded moon, aurora, drifting clouds,
// layered skyline with warm windows, lake reflections, snowy pines, string lights
// and falling snow. Everything is drawn at low resolution (2 css px per art pixel
// on phones) and scaled up crisp. A separate canvas handles confetti.
window.Scenery = (() => {
  const bg = document.getElementById('bg');
  const fx = document.getElementById('fx');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const bgCtx = bg.getContext('2d');
  const fxCtx = fx.getContext('2d');

  let P = 2, W = 0, H = 0, horizon = 0, lakeB = 0, timer = null, frame = 0;
  let skyC, cityC, cloudC, auroraC, vignetteC;
  let moon, stars, wins, beacons, wheel, flakesFar, flakesNear, bulbs, wire, confetti = [];
  let cast = null;   // Annie and Sandy, who stroll back and forth in front of the bus

  // ----------------------------------------------------------- tiny helpers
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]].map((r) => r.map((v) => (v + 0.5) / 16));
  const bay = (x, y) => BAYER[y & 3][x & 3];
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
  function hash(ix, iy, seed) {
    let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function vnoise(x, y, seed, period) {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx_ = x - x0, fy_ = y - y0;
    const wr = (v) => (period ? ((v % period) + period) % period : v);
    const a = hash(wr(x0), y0, seed), b = hash(wr(x0 + 1), y0, seed);
    const c = hash(wr(x0), y0 + 1, seed), d = hash(wr(x0 + 1), y0 + 1, seed);
    const sx = fx_ * fx_ * (3 - 2 * fx_), sy = fy_ * fy_ * (3 - 2 * fy_);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  function fbm(x, y, seed, period) {
    let v = 0, a = 0.5, f = 1, t = 0;
    for (let o = 0; o < 4; o++) { v += a * vnoise(x * f, y * f, seed + o, period ? period * f : 0); t += a; a *= 0.5; f *= 2; }
    return v / t;
  }
  const mkCanvas = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const rc = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  function line(g, x0, y0, x1, y1, c) {
    g.fillStyle = c;
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    for (let n = 0; n < 400; n++) {
      g.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }

  // ------------------------------------------------------------------ build
  function build() {
    P = innerWidth >= 900 ? 3 : 2;
    W = Math.ceil(innerWidth / P);
    H = Math.ceil(innerHeight / P);
    for (const c of [bg, fx]) { c.width = W; c.height = H; c.style.width = W * P + 'px'; c.style.height = H * P + 'px'; }
    const rand = rng(1225);
    horizon = Math.floor(H * 0.6);
    lakeB = Math.floor(H * 0.69);

    buildSky(rand);
    buildAurora();
    buildClouds();
    buildCity(rand);
    buildSnow(rand);
    buildLights();

    vignetteC = mkCanvas();
    const vg = vignetteC.getContext('2d');
    const grad = vg.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.35, W / 2, H * 0.5, Math.max(W, H) * 0.75);
    grad.addColorStop(0, 'rgba(1,4,10,0)');
    grad.addColorStop(1, 'rgba(1,4,10,0.55)');
    vg.fillStyle = grad;
    vg.fillRect(0, 0, W, H);
  }

  function buildSky(rand) {
    skyC = mkCanvas();
    const g = skyC.getContext('2d');
    const img = g.createImageData(W, H), px = img.data;
    const stops = [[0, '#03060d'], [0.3, '#071322'], [0.55, '#0c2740'], [0.8, '#14455e'], [1, '#2f7088']].map(([t, h]) => [t, hex(h)]);
    const colorAt = (t) => {
      for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) return mix(stops[i - 1][1], stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
      return stops[stops.length - 1][1];
    };
    const N = 16;
    const set = (x, y, c) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255; };
    const get = (x, y) => { const i = (y * W + x) * 4; return [px[i], px[i + 1], px[i + 2]]; };
    for (let y = 0; y <= horizon + 2 && y < H; y++) {
      for (let x = 0; x < W; x++) {
        const t = Math.floor(clamp(y / horizon) * N + bay(x, y)) / N;
        set(x, y, colorAt(clamp(t)));
      }
    }
    // Moon with halo, lit from the top left, maria and craters.
    moon = { x: Math.floor(W * 0.3), y: Math.floor(H * 0.14), r: Math.max(14, Math.floor(W * 0.15)) };
    const { x: mx, y: my, r: R } = moon;
    const halo = [120, 190, 225];
    for (let y = my - R * 3; y <= my + R * 3; y++) {
      for (let x = mx - R * 3; x <= mx + R * 3; x++) {
        if (x < 0 || y < 0 || x >= W || y > horizon) continue;
        const d = Math.hypot(x - mx, y - my);
        if (d > R * 0.98 && d < R * 2.7) {
          const a = Math.pow(1 - (d - R) / (R * 1.7), 2) * 0.55;
          const m = Math.floor(a * 8 + bay(x, y)) / 8;
          if (m > 0) set(x, y, mix(get(x, y), halo, clamp(m)));
        }
      }
    }
    const ramp = ['#17384f', '#2c6282', '#58a0c2', '#9bd2e6', '#e2f6fb'].map(hex);
    const L = [-0.5, -0.6, 0.62];
    for (let y = my - R; y <= my + R; y++) {
      for (let x = mx - R; x <= mx + R; x++) {
        const nx = (x - mx) / R, ny = (y - my) / R, d2 = nx * nx + ny * ny;
        if (d2 > 1) continue;
        const nz = Math.sqrt(1 - d2);
        let lam = clamp(nx * L[0] + ny * L[1] + nz * L[2]);
        const n = fbm(x * 0.09, y * 0.09, 7, 0);
        if (n > 0.56) lam *= 0.72;
        const cr = Math.hypot(x - (mx + R * 0.35), y - (my + R * 0.2));
        if (cr < R * 0.16 && cr > R * 0.1) lam *= 0.8;
        const cr2 = Math.hypot(x - (mx - R * 0.3), y - (my + R * 0.45));
        if (cr2 < R * 0.12) lam *= 0.78;
        const lv = Math.min(ramp.length - 1, Math.floor(lam * ramp.length * 1.05 + bay(x, y) - 0.2));
        set(x, y, ramp[Math.max(0, lv)]);
      }
    }
    g.putImageData(img, 0, 0);

    stars = [];
    const n = Math.floor(W * horizon / 420);
    for (let i = 0; i < n; i++) {
      const x = Math.floor(rand() * W), y = Math.floor(rand() * horizon * 0.8);
      if (Math.hypot(x - mx, y - my) < R * 1.6) continue;
      stars.push({ x, y, ph: Math.floor(rand() * 16), big: rand() < 0.1, c: rand() < 0.2 ? '#bfe3ff' : '#fff4d6' });
    }
  }

  function buildAurora() {
    auroraC = mkCanvas();
    const g = auroraC.getContext('2d');
    const img = g.createImageData(W, H), px = img.data;
    const top = [150, 110, 235], mid = [60, 220, 190], low = [90, 245, 150];
    for (let x = 0; x < W; x++) {
      const u = x / W * Math.PI * 2;
      const c = H * 0.2 + Math.sin(u * 1.5) * H * 0.04 + Math.sin(u * 3 + 1) * H * 0.015;
      const ray = 0.55 + 0.45 * vnoise(x * 0.22, 0.5, 11, 0);
      const bh = H * 0.15;
      const away = smooth(moon.r * 1.0, moon.r * 2.0, Math.hypot(x - moon.x, c - moon.y));
      for (let y = Math.floor(c - bh); y < c + bh * 0.5; y++) {
        if (y < 0) continue;
        const t = (y - (c - bh)) / (bh * 1.5);
        const a = Math.pow(smooth(0, 0.7, t) * (1 - smooth(0.7, 1, t)), 1.2) * ray * 0.42 * away;
        const q = Math.floor(a * 6 + bay(x, y)) / 6;
        if (q <= 0) continue;
        const col = t < 0.5 ? mix(top, mid, t * 2) : mix(mid, low, (t - 0.5) * 2);
        const i = (y * W + x) * 4;
        px[i] = col[0]; px[i + 1] = col[1]; px[i + 2] = col[2]; px[i + 3] = Math.floor(q * 255);
      }
    }
    g.putImageData(img, 0, 0);
  }

  function buildClouds() {
    cloudC = mkCanvas();
    const g = cloudC.getContext('2d');
    const img = g.createImageData(W, H), px = img.data;
    const dark = [8, 22, 36], light = [118, 178, 206];
    const cov = (x, y) => {
      const yy = y / H;
      const band = smooth(0.08, 0.2, yy) * (1 - smooth(0.36, 0.5, yy));
      return smooth(0.5, 0.68, fbm(x / W * 6, y / H * 16, 3, 6)) * band;
    };
    for (let y = Math.floor(H * 0.07); y < H * 0.52; y++) {
      for (let x = 0; x < W; x++) {
        const c = cov(x, y);
        const q = Math.floor(c * 4 + bay(x, y)) / 4;
        if (q <= 0) continue;
        const dm = Math.hypot(x - moon.x, y - moon.y) / moon.r;
        let lit = clamp(0.1 + 0.85 * Math.exp(-dm * 0.42) * (1 - c * 0.45));
        if (cov(x, y - 2) < c - 0.12) lit = clamp(lit + 0.28);
        const col = mix(dark, light, lit);
        const i = (y * W + x) * 4;
        px[i] = col[0]; px[i + 1] = col[1]; px[i + 2] = col[2]; px[i + 3] = Math.floor(q * 235);
      }
    }
    g.putImageData(img, 0, 0);
  }

  const WARM = ['#ffb454', '#ff9a3d', '#ffd98a', '#ffc66b'];

  function buildCity(rand) {
    cityC = mkCanvas();
    const g = cityC.getContext('2d');
    wins = []; beacons = []; wheel = null;

    function building(x, w, h, col, rim, density, tw) {
      const y = horizon - h;
      rc(g, x, y, w, h, col);
      rc(g, x, y, 1, h, rim);
      rc(g, x, y - 1 + 1, w, 1, rim);
      const r = rand();
      if (r < 0.3 && w > 7) rc(g, x + 2, y - 2, w - 4, 2, col);
      else if (r < 0.5) rc(g, x + Math.floor(w / 2), y - 5, 1, 5, col);
      else if (r < 0.62 && w > 8) { rc(g, x + 2, y - 3, 3, 3, col); rc(g, x + 2, y - 4, 3, 1, rim); }
      if (density > 0) {
        for (let wy = y + 3; wy < horizon - 2; wy += 4) {
          for (let wx = x + 2; wx < x + w - 1; wx += 3) {
            if (rand() < density) {
              const c = WARM[Math.floor(rand() * WARM.length)];
              const o = { x: wx, y: wy, c, bc: col, on: true, tw: tw && rand() < 0.1 };
              wins.push(o);
            }
          }
        }
      }
    }
    const layer = (col, rim, hmin, hmax, wmin, wmax, density, tw, overlap) => {
      let x = -4;
      while (x < W) {
        const w = wmin + Math.floor(rand() * (wmax - wmin + 1));
        building(x, w, Math.floor(H * (hmin + rand() * (hmax - hmin))), col, rim, density, tw);
        x += w - overlap + Math.floor(rand() * 2);
      }
    };
    layer('#16364b', '#24526b', 0.07, 0.17, 7, 13, 0.04, false, 1);
    layer('#0d2536', '#27526e', 0.09, 0.24, 8, 15, 0.3, true, 1);

    // Willis Tower and Hancock Center.
    const willis = (cx) => {
      const col = '#050f19', rim = '#2b5878';
      const tiers = [[18, 0.15], [14, 0.1], [10, 0.07], [6, 0.05]];
      let y = horizon;
      tiers.forEach(([w, hf]) => {
        const h = Math.floor(H * hf);
        y -= h;
        rc(g, cx - Math.floor(w / 2), y, w, h, col);
        rc(g, cx - Math.floor(w / 2), y, 1, h, rim);
        for (let gx = cx - Math.floor(w / 2) + 3; gx < cx + Math.floor(w / 2); gx += 4) rc(g, gx, y + 1, 1, h - 1, '#0b2236');
      });
      rc(g, cx - 2, y - 9, 1, 9, col); rc(g, cx + 1, y - 9, 1, 9, col);
      beacons.push({ x: cx - 2, y: y - 10 }, { x: cx + 1, y: y - 10 });
      for (let wy = horizon - Math.floor(H * 0.3); wy < horizon - 3; wy += 4) {
        for (let wx = cx - 6; wx < cx + 6; wx += 3) if (rand() < 0.28) wins.push({ x: wx, y: wy, c: WARM[1], bc: col, on: true, tw: false });
      }
    };
    const hancock = (cx) => {
      const col = '#050f19', rim = '#2b5878';
      const h = Math.floor(H * 0.3);
      for (let i = 0; i < h; i++) {
        const half = 8 - Math.floor(i / h * 4.5);
        rc(g, cx - half, horizon - 1 - i, half * 2, 1, col);
        rc(g, cx - half, horizon - 1 - i, 1, 1, rim);
      }
      line(g, cx - 7, horizon - 2, cx + 3, horizon - h + 2, '#0b2236');
      line(g, cx + 6, horizon - 2, cx - 3, horizon - h + 2, '#0b2236');
      rc(g, cx - 2, horizon - h - 8, 1, 8, col); rc(g, cx + 1, horizon - h - 8, 1, 8, col);
      beacons.push({ x: cx - 2, y: horizon - h - 9 }, { x: cx + 1, y: horizon - h - 9 });
      for (let wy = horizon - h + 4; wy < horizon - 3; wy += 4) {
        for (let wx = cx - 5; wx < cx + 5; wx += 3) if (rand() < 0.28) wins.push({ x: wx, y: wy, c: WARM[0], bc: col, on: true, tw: false });
      }
    };
    willis(Math.floor(W * 0.64));
    hancock(Math.floor(W * 0.87));
    layer('#071622', '#1f4764', 0.05, 0.14, 9, 16, 0.22, true, 1);

    // Ferris wheel on the pier.
    wheel = { cx: Math.floor(W * 0.13), cy: horizon - 17, r: 13 };
    const wc = '#0f3047';
    for (let a = 0; a < 360; a += 4) { const t = a * Math.PI / 180; rc(g, Math.round(wheel.cx + Math.cos(t) * wheel.r), Math.round(wheel.cy + Math.sin(t) * wheel.r), 1, 1, wc); }
    for (let k = 0; k < 8; k++) { const t = k * Math.PI / 4; line(g, wheel.cx, wheel.cy, Math.round(wheel.cx + Math.cos(t) * wheel.r), Math.round(wheel.cy + Math.sin(t) * wheel.r), '#0b2236'); }
    line(g, wheel.cx, wheel.cy, wheel.cx - 7, horizon, '#0b2236'); line(g, wheel.cx, wheel.cy, wheel.cx + 7, horizon, '#0b2236');

    // Windows with a soft warm glow.
    for (const w of wins) {
      g.fillStyle = 'rgba(255,170,70,0.12)';
      g.fillRect(w.x - 1, w.y - 1, 3, 4);
    }
    for (const w of wins) rc(g, w.x, w.y, 1, 2, w.c);

    // Lake.
    for (let y = horizon; y < lakeB; y++) {
      const t = (y - horizon) / (lakeB - horizon);
      const c = mix(hex('#0d3248'), hex('#05121f'), t);
      rc(g, 0, y, W, 1, `rgb(${c.map(Math.round)})`);
    }
    for (let i = 0; i < W * 0.7; i++) {
      const x = Math.floor(rand() * W), y = horizon + 1 + Math.floor(rand() * (lakeB - horizon - 1));
      rc(g, x, y, 2 + Math.floor(rand() * 4), 1, rand() < 0.5 ? '#1a4a66' : '#0a2538');
    }
    g.globalAlpha = 0.28;
    for (const w of wins) {
      const ry = horizon + Math.round((horizon - w.y) * 0.5);
      if (ry < lakeB) rc(g, w.x, ry, 1, 1, w.c);
    }
    g.globalAlpha = 1;

    // Snowy shore.
    const gy = (x) => lakeB + 3 + Math.round(Math.sin(x * 0.05) * 2 + Math.sin(x * 0.13) * 1.2);
    for (let x = 0; x < W; x++) {
      const top = gy(x);
      for (let y = top; y < H; y++) {
        const d = y - top;
        const base = d < 2 ? '#f4faff' : d < 7 ? '#dcebf8' : d < 22 ? '#b8cfe8' : d < 52 ? '#8fb0d2' : '#6f94bd';
        const next = d < 2 ? '#dcebf8' : d < 7 ? '#b8cfe8' : d < 22 ? '#8fb0d2' : d < 52 ? '#6f94bd' : '#5a80ab';
        const edge = (d === 1 || d === 6 || d === 21 || d === 51) && (x + y) % 2 === 0;
        rc(g, x, y, 1, 1, edge ? next : base);
      }
    }
    for (let i = 0; i < W * 0.5; i++) {
      const x = Math.floor(rand() * W), y = gy(x) + 4 + Math.floor(rand() * (H - gy(x) - 6));
      if (y < H) rc(g, x, y, 3 + Math.floor(rand() * 5), 1, '#a4bddb');
    }

    // Pines framing the scene, lamp post, cardinal.
    const pine = (x, base, h) => {
      const tiers = Math.max(4, Math.floor(h / 9));
      for (let k = 0; k < tiers; k++) {
        const top = base - h + Math.floor(k * h / tiers * 0.85);
        const th = Math.floor(h / tiers) + 4;
        const max = 3 + Math.floor(k * (h * 0.22) / tiers) + 2;
        for (let r = 0; r < th; r++) {
          const half = Math.max(1, Math.round(max * (r + 1) / th));
          rc(g, x - half, top + r, half * 2 + 1, 1, '#0a3326');
          rc(g, x - half, top + r, Math.max(1, Math.round(half * 0.5)), 1, '#145e43');
          if (r === 0 || (r === 1 && half > 2)) rc(g, x - half + 1, top + r, half * 2 - 1, 1, '#e6f2ff');
        }
        rc(g, x - max, top + th - 1, 2, 1, '#e6f2ff'); rc(g, x + max - 1, top + th - 1, 2, 1, '#e6f2ff');
      }
      rc(g, x - 1, base - 3, 3, 5, '#2a1a12');
    };
    pine(Math.floor(W * 0.05), gy(W * 0.05) + 14, Math.floor(H * 0.17));
    pine(Math.floor(W * 0.95), gy(W * 0.95) + 18, Math.floor(H * 0.2));
    pine(Math.floor(W * 0.2), gy(W * 0.2) + 6, Math.floor(H * 0.09));
    pine(Math.floor(W * 0.74), gy(W * 0.74) + 5, Math.floor(H * 0.08));
    pine(Math.floor(W * 0.84), gy(W * 0.84) + 6, Math.floor(H * 0.1));

    const lx = Math.floor(W * 0.62), lb = gy(lx) + 4;
    for (let r = 7; r > 0; r--) { g.fillStyle = `rgba(255,205,120,${0.035 + (7 - r) * 0.012})`; g.beginPath(); g.ellipse(lx, lb - 12, r * 3, r * 2.4, 0, 0, Math.PI * 2); g.fill(); }
    rc(g, lx, lb - 22, 1, 22, '#0a1018'); rc(g, lx - 2, lb - 24, 5, 1, '#0a1018');
    rc(g, lx - 1, lb - 23, 3, 2, '#ffe2a0'); rc(g, lx - 2, lb - 22, 5, 1, 'rgba(255,226,160,0.55)');
    rc(g, lx - 6, lb - 1, 13, 2, 'rgba(255,230,170,0.5)');

    // A Lagos danfo (yellow minibus) parked in the snow, a long way from home.
    // Everything here stands at the lamp post's depth, so the UI panels don't hide it.
    const dbx = Math.floor(W * 0.28);
    const BUS_S = 1.5;
    const oc = document.createElement('canvas');
    oc.width = 62; oc.height = 26;
    danfo(oc.getContext('2d'), 4, 4);
    g.imageSmoothingEnabled = false;
    g.drawImage(oc, dbx - Math.round(4 * BUS_S), Math.round(gy(dbx + 25) + 3 - 21 * BUS_S),Math.round(62 * BUS_S), Math.round(26 * BUS_S));

    // Annie (big curls, red dress) and Sandy: drawn 2x and nearer the viewer than the bus. On wide screens they
    // stand in the clear strip right of the music player; on phones just above it.
    // They are not baked in: draw() animates them live, strolling back and forth with Sandy trotting beside her.
    const wide = P === 3;
    const ax = Math.floor(W * 0.84);
    const nearGb = (x) => gy(x) + (wide ? 30 : 1);
    const mkFrame = (w, h, fn) => { const oc = document.createElement('canvas'); oc.width = w; oc.height = h; fn(oc.getContext('2d')); return oc; };
    // The snowman keeps watch at the far right, clear of their path; on phones they turn round before reaching him.
    const snowX = Math.floor(W * (wide ? 0.74 : 0.9));
    cast = {
      s: 2, gb: nearGb,
      minX: Math.floor(W * (wide ? 0.83 : 0.34)), maxX: wide ? W - 34 : snowX - 45,
      x: ax, dir: -1, pause: 0, step: 0,
      annie: [0, 1].map((f) => mkFrame(24, 22, (og) => annie(og, 12, 20, f))),
      sandy: [0, 1].map((f) => mkFrame(16, 12, (og) => sandy(og, 8, 10, f))),
    };
    cast.x = Math.min(cast.maxX, Math.max(cast.minX, ax));
    // A snowman keeping watch.
    const sx = snowX;
    scaled(g, 2, 24, 30, 12, 28, sx, gy(sx) + 3, (og, cx, gb) => snowman(og, cx, gb));

    const bird = window.Sprites && window.Sprites.cardinalRaw && window.Sprites.cardinalRaw();
    if (bird) {
      const bx = Math.floor(W * 0.05) - 6, by = gy(W * 0.05) + 14 - Math.floor(H * 0.17) + Math.floor(H * 0.04);
      rc(g, bx - 3, by + bird.height - 1, 22, 2, '#2a1a12');
      g.drawImage(bird, bx, by);
      rc(g, bx + 5, by + 2, 6, 1, '#e6f2ff');
    }
  }

  // Yellow danfo with its black stripe, facing right, roof and sills buried in snow.
  // bx = left edge, ty = top of the snow cap; the tyres touch the ground at ty + 17.
  function danfo(g, bx, ty) {
    const w = 34, cw = 28;
    const Y = '#f6c21a', Yd = '#c99410', K = '#17120d', GL = '#35546f', SN = '#f4faff', SH = '#c9ddf0';
    // Soft shadow on the snow.
    g.fillStyle = 'rgba(40,70,110,0.4)';
    g.beginPath(); g.ellipse(bx + w / 2, ty + 17, w * 0.62, 2.6, 0, 0, Math.PI * 2); g.fill();
    // Headlight glow spilling over the snow.
    for (let r = 4; r > 0; r--) {
      g.fillStyle = `rgba(255,236,170,${0.05 + (4 - r) * 0.02})`;
      g.beginPath(); g.ellipse(bx + w + 5, ty + 15, r * 4, r * 1.2, 0, 0, Math.PI * 2); g.fill();
    }
    // Cabin: its right edge slopes forward as the windscreen.
    for (let r = 0; r < 6; r++) rc(g, bx, ty + 3 + r, cw + r, 1, Y);
    // Lower body and hood.
    rc(g, bx, ty + 9, w, 6, Y);
    rc(g, bx, ty + 14, w, 1, Yd);
    rc(g, bx, ty + 11, w, 2, K);                    // the danfo stripe
    rc(g, bx + 12, ty + 3, 1, 12, Yd);              // door seam
    // Side windows; two have the interior light on.
    for (let i = 0; i < 4; i++) {
      const wx = bx + 2 + i * 6;
      rc(g, wx, ty + 4, 5, 4, GL);
      rc(g, wx, ty + 4, 5, 1, '#5f8fb3');
      if (i === 1 || i === 3) rc(g, wx, ty + 7, 5, 1, '#ffcf6b');
    }
    rc(g, bx + 26, ty + 4, 2, 4, GL);               // door window
    for (let r = 1; r < 6; r++) rc(g, bx + cw - 1 + r, ty + 3 + r, 1, 1, '#8dc0e0'); // windscreen glint
    rc(g, bx + cw, ty + 4, 1, 1, GL); rc(g, bx + cw + 1, ty + 5, 1, 1, GL);
    // Nigerian flag sticker, tail light, headlight, bumper.
    rc(g, bx + 3, ty + 9, 1, 2, '#1f9d55'); rc(g, bx + 4, ty + 9, 1, 2, '#ffffff'); rc(g, bx + 5, ty + 9, 1, 2, '#1f9d55');
    rc(g, bx, ty + 9, 1, 2, '#e0313f');
    rc(g, bx + w - 2, ty + 9, 2, 2, '#fff1b8');
    rc(g, bx + w - 5, ty + 14, 5, 1, '#aeb7c2');
    // Tyres, half buried.
    for (const wx of [bx + 5, bx + w - 10]) {
      rc(g, wx, ty + 14, 5, 3, '#0b0b0f');
      rc(g, wx + 1, ty + 13, 3, 1, '#0b0b0f');
      rc(g, wx + 2, ty + 15, 1, 1, '#6b7280');
    }
    // Snow: thick roof cap with a lumpy luggage pile, ice on the sills, hood and drifts.
    rc(g, bx - 1, ty + 2, cw + 2, 1, SH);
    rc(g, bx, ty + 1, cw, 1, SN);
    rc(g, bx + 2, ty, cw - 6, 1, SN);
    rc(g, bx + 8, ty - 2, 9, 2, SN); rc(g, bx + 10, ty - 3, 5, 1, SN); rc(g, bx + 8, ty - 1, 1, 1, SH);
    for (let x = bx + 1; x < bx + cw; x += 3) rc(g, x, ty + 3, 1, 1 + (x % 2), '#dcebf8');   // icicles
    for (let x = bx + 2; x < bx + 25; x++) if (x % 6 !== 1) rc(g, x, ty + 8, 1, 1, SN);        // sills
    rc(g, bx + cw, ty + 9, w - cw - 3, 1, SN);                                                 // hood
    rc(g, bx + cw + 1, ty + 8, 2, 1, SH);
    for (const x of [bx + 8, bx + 15, bx + 21]) rc(g, x, ty + 9, 2, 1, SN);                    // side streaks
    rc(g, bx - 2, ty + 16, w + 4, 1, '#e6f2ff');
    rc(g, bx - 1, ty + 15, 6, 1, '#e6f2ff'); rc(g, bx + w - 8, ty + 15, 6, 1, '#e6f2ff');
    rc(g, bx + w + 1, ty + 16, 5, 1, '#dcebf8');
  }

  // Run fn on a small scratch canvas, then blow it up s times (crisp) so its (lcx, lgb) lands on (cx, gb).
  function scaled(g, s, w, h, lcx, lgb, cx, gb, fn) {
    const oc = document.createElement('canvas');
    oc.width = w; oc.height = h;
    fn(oc.getContext('2d'), lcx, lgb);
    g.imageSmoothingEnabled = false;
    g.drawImage(oc, cx - lcx * s, gb - lgb * s, w * s, h * s);
  }

  // Draw a pixel-art picture from rows of letters; '.' is empty. (x, y) is the top left.
  function art(g, x, y, rows, pal) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (row[i] !== '.') rc(g, x + i, y + j, 1, 1, pal[row[i]]);
    });
  }
  const shadow = (g, cx, gb, rx) => { g.fillStyle = 'rgba(40,70,110,0.35)'; g.beginPath(); g.ellipse(cx, gb, rx, 1.6, 0, 0, Math.PI * 2); g.fill(); };

  // Annie from the 2014 film: big natural curls, red dress, white collar. cx = centre, gb = ground.
  function annie(g, cx, gb, f = 0) {
    shadow(g, cx, gb, 7);
    // Frame 0: feet apart. Frame 1: feet together and a little hop, so alternating them reads as walking.
    const legs = f
      ? ['...SS.SS...', '...WW.WW...', '...BB.BB...']
      : ['.SS.....SS.', '.WW.....WW.', '.BB.....BB.'];
    const dy = f ? -1 : 0;
    art(g, cx - 5, gb - 17 + dy, [
      '...RRwRR...',
      '.RRrRRRrRR.',
      'RrRRRRRRRrR',
      'RRRSSSSSRRR',
      'RrSSSSSSSrR',
      'RRSeSSSeSRR',
      '.RSSSSSSSR.',
      '..RSSmSSR..',
      '...WSSSW...',
      '..WWWWWWW..',
      '.SDDDDDDDS.',
      '.SDDDDDDDS.',
      '..DDDDDDD..',
      '.DDDDDDDDD.',
      ...legs,
    ], { R: '#2e1b12', r: '#150b07', w: '#f4faff', S: '#8d5b3d', e: '#0d0806', m: '#5a2a28', W: '#ffffff', D: '#e03040', B: '#17120d' });
    rc(g, cx - 3, gb - 15 + dy, 2, 1, '#f4faff'); rc(g, cx + 2, gb - 14 + dy, 1, 1, '#f4faff');   // snowflakes caught in her curls
  }

  // Sandy, her shaggy dog, facing her.
  function sandy(g, cx, gb, f = 0) {
    shadow(g, cx, gb, 5);
    // Frame 0: tail up, legs as drawn. Frame 1: tail wagging down, legs swapped, and a little hop.
    const rows = f
      ? ['kk......', 'kkOOOOOt', 'neOOOOOt', '.OOOOOOO', 'O.O.O.O.', 'o.o.o.o.']
      : ['kk.....t', 'kkOOOOtt', 'neOOOOOO', '.OOOOOOO', '.O.O.O.O', '.o.o.o.o'];
    const dy = f ? -1 : 0;
    art(g, cx - 4, gb - 6 + dy, rows, { k: '#a86a22', O: '#e2a04a', o: '#c9822d', t: '#e2a04a', n: '#17120d', e: '#17120d' });
    rc(g, cx, gb - 7 + dy, 3, 1, '#f4faff');   // snow on his back
  }

  // Annie and Sandy stroll back and forth in front of the bus; they stop at each end for a few seconds.
  // Sandy trots beside her and faces the way they are heading.
  function drawCast(g) {
    const c = cast;
    if (!reduced) {
      if (c.pause > 0) c.pause--;
      else {
        c.x += c.dir * 0.4;
        if (c.x <= c.minX) { c.x = c.minX; c.dir = 1; c.pause = 45; }
        else if (c.x >= c.maxX) { c.x = c.maxX; c.dir = -1; c.pause = 45; }
      }
      c.step++;
    }
    const moving = !reduced && c.pause <= 0;
    const af = reduced ? 0 : moving ? (c.step >> 2) & 1 : (c.step >> 3) & 1;   // walking feet / idle sway
    const sf = reduced ? 0 : moving ? (c.step >> 1) & 1 : (c.step >> 2) & 1;   // trot / tail wag
    const s = c.s, x = Math.round(c.x);
    g.imageSmoothingEnabled = false;
    g.drawImage(c.annie[af], x - 12 * s, c.gb(x) - 20 * s, 24 * s, 22 * s);
    const dx = x + 21;
    const x0 = dx - 8 * s, y0 = c.gb(dx) + 1 - 10 * s;
    if (c.dir > 0) {   // heading right: Sandy turns around
      g.save();
      g.translate(x0 + 16 * s, y0);
      g.scale(-1, 1);
      g.drawImage(c.sandy[sf], 0, 0, 16 * s, 12 * s);
      g.restore();
    } else {
      g.drawImage(c.sandy[sf], x0, y0, 16 * s, 12 * s);
    }
  }

  // Snowman with a top hat, red scarf, carrot nose and stick arms.
  function snowman(g, cx, gb) {
    const SN = '#f4faff', SH = '#c9ddf0', K = '#17120d';
    const disc = (x, y, r) => {
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (i * i + j * j > r * r + r * 0.6) continue;
        rc(g, x + i, y + j, 1, 1, i + j > r * 0.8 ? SH : SN);
      }
    };
    shadow(g, cx, gb, 7);
    line(g, cx - 4, gb - 12, cx - 9, gb - 16, '#5a3a22'); rc(g, cx - 9, gb - 17, 1, 1, '#5a3a22'); rc(g, cx - 8, gb - 15, 1, 1, '#5a3a22');
    line(g, cx + 4, gb - 12, cx + 9, gb - 14, '#5a3a22'); rc(g, cx + 9, gb - 16, 1, 3, '#5a3a22');
    disc(cx, gb - 5, 5);
    disc(cx, gb - 12, 4);
    disc(cx, gb - 17, 3);
    rc(g, cx - 1, gb - 12, 1, 1, K); rc(g, cx - 1, gb - 9, 1, 1, K);   // coal buttons
    rc(g, cx - 1, gb - 18, 1, 1, K); rc(g, cx + 1, gb - 18, 1, 1, K);   // eyes
    rc(g, cx, gb - 17, 3, 1, '#ff8a2a');                                 // carrot nose
    rc(g, cx - 1, gb - 15, 1, 1, K); rc(g, cx + 1, gb - 15, 1, 1, K); rc(g, cx, gb - 14, 1, 1, K);   // smile
    rc(g, cx - 3, gb - 14 + 0, 7, 1, '#d6303d'); rc(g, cx + 2, gb - 13, 2, 3, '#d6303d');           // scarf
    rc(g, cx - 4, gb - 20, 9, 1, K); rc(g, cx - 2, gb - 24, 5, 4, K); rc(g, cx - 2, gb - 21, 5, 1, '#d6303d');   // top hat
    rc(g, cx - 2, gb - 25, 5, 1, SN);                                    // snow on the hat
  }

  function buildSnow(rand) {
    flakesFar = []; flakesNear = [];
    const nf = Math.min(110, Math.max(40, Math.floor(W * H / 700)));
    for (let i = 0; i < nf; i++) flakesFar.push({ x: rand() * W, y: rand() * H, vy: 0.25 + rand() * 0.35, ph: rand() * 6.28 });
    const nn = Math.min(55, Math.max(18, Math.floor(W * H / 1700)));
    for (let i = 0; i < nn; i++) flakesNear.push({ x: rand() * W, y: rand() * H, vy: 0.7 + rand() * 0.8, ph: rand() * 6.28, sp: rand() < 0.25 });
  }

  function buildLights() {
    const swags = Math.max(3, Math.round(W / 56));
    const sw = W / swags;
    wire = []; bulbs = [];
    for (let x = 0; x < W; x++) {
      const t = (x % sw) / sw;
      const y = 2 + Math.round(6 * Math.sin(Math.PI * t));
      wire.push([x, y]);
      if (x % 9 === 4) bulbs.push({ x, y: y + 1 });
    }
  }

  // ------------------------------------------------------------------- draw
  const BULB = ['#ff4b5c', '#ffd23f', '#3ddc84', '#4cc9f0', '#ff8fb1'];
  const GONDOLA = ['#ff5a6a', '#ffd23f', '#4cc9f0', '#7bd88f'];

  function draw() {
    frame++;
    const g = bgCtx;
    g.drawImage(skyC, 0, 0);

    for (const s of stars) {
      const on = reduced || (frame + s.ph) % 16 < 11;
      g.fillStyle = on ? s.c : '#5a6c8e';
      g.fillRect(s.x, s.y, 1, 1);
      if (s.big && on) { g.fillRect(s.x - 1, s.y, 3, 1); g.fillRect(s.x, s.y - 1, 1, 3); }
    }

    g.globalAlpha = reduced ? 0.8 : 0.65 + 0.3 * Math.sin(frame * 0.05);
    g.drawImage(auroraC, reduced ? 0 : Math.round(Math.sin(frame * 0.02) * 2), 0);
    g.globalAlpha = 1;

    const off = reduced ? 0 : Math.floor((frame * 0.15) % W);
    g.drawImage(cloudC, -off, 0);
    g.drawImage(cloudC, W - off, 0);

    g.drawImage(cityC, 0, 0);
    if (cast) drawCast(g);

    for (const w of wins) {
      if (!w.tw || reduced) continue;
      if (Math.random() < 0.01) w.on = !w.on;
      if (!w.on) rc(g, w.x, w.y, 1, 2, w.bc);
    }
    const blink = reduced || (frame >> 2) % 2 === 0;
    for (const b of beacons) {
      if (!blink) continue;
      g.fillStyle = 'rgba(255,60,70,0.3)'; g.fillRect(b.x - 1, b.y - 1, 3, 3);
      g.fillStyle = '#ff4b5c'; g.fillRect(b.x, b.y, 1, 1);
    }
    if (wheel) {
      for (let i = 0; i < 12; i++) {
        const t = (reduced ? 0 : frame * 0.03) + i * Math.PI / 6;
        g.fillStyle = GONDOLA[i % GONDOLA.length];
        g.fillRect(Math.round(wheel.cx + Math.cos(t) * wheel.r) - 1, Math.round(wheel.cy + Math.sin(t) * wheel.r) - 1, 2, 2);
      }
    }
    // Moon reflection on the lake.
    for (let y = horizon + 1; y < lakeB; y++) {
      const w = 2 + ((y * 7 + (reduced ? 0 : frame)) % 6);
      const x = Math.round(moon.x - w / 2 + (reduced ? 0 : Math.sin(y * 0.9 + frame * 0.25) * 1.5));
      g.fillStyle = y % 2 ? 'rgba(155,210,230,0.55)' : 'rgba(155,210,230,0.28)';
      g.fillRect(x, y, w, 1);
    }

    for (const f of flakesFar) {
      if (!reduced) { f.y += f.vy; f.x += Math.sin(frame * 0.1 + f.ph) * 0.18; if (f.y > H) { f.y = -1; f.x = Math.random() * W; } }
      g.fillStyle = 'rgba(207,230,245,0.75)';
      g.fillRect(Math.floor((f.x + W) % W), Math.floor(f.y), 1, 1);
    }
    for (const f of flakesNear) {
      if (!reduced) { f.y += f.vy; f.x += Math.sin(frame * 0.12 + f.ph) * 0.35; if (f.y > H) { f.y = -2; f.x = Math.random() * W; } }
      const x = Math.floor((f.x + W) % W), y = Math.floor(f.y);
      g.fillStyle = '#ffffff';
      g.fillRect(x, y, 2, 2);
      if (f.sp) { g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(x - 1, y, 1, 2); g.fillRect(x + 2, y, 1, 2); g.fillRect(x, y - 1, 2, 1); g.fillRect(x, y + 2, 2, 1); }
    }

    g.fillStyle = '#0b2a22';
    for (const [x, y] of wire) g.fillRect(x, y, 1, 1);
    bulbs.forEach((b, i) => {
      const lit = reduced || ((frame >> 1) + i) % 4 !== 0;
      const c = BULB[i % BULB.length];
      if (lit) { g.globalAlpha = 0.2; g.fillStyle = c; g.fillRect(b.x - 2, b.y - 1, 5, 6); g.globalAlpha = 1; }
      g.fillStyle = lit ? c : '#33384f';
      g.fillRect(b.x, b.y, 2, 3);
      g.fillStyle = lit ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.15)';
      g.fillRect(b.x, b.y, 1, 1);
    });

    g.drawImage(vignetteC, 0, 0);
    drawConfetti();
  }

  const CONF = ['#e63946', '#ffd23f', '#2a9d5c', '#4cc9f0', '#ff8fb1', '#ffffff'];
  function burst(n = 150) {
    if (reduced) n = 30;
    for (let i = 0; i < n; i++) {
      confetti.push({
        x: Math.random() * W, y: -Math.random() * H * 0.5, vx: (Math.random() - 0.5) * 1.2,
        vy: 0.6 + Math.random() * 1.8, c: CONF[i % CONF.length], s: Math.random() < 0.3 ? 3 : 2,
      });
    }
    if (reduced || !timer) draw();
  }
  function drawConfetti() {
    fxCtx.clearRect(0, 0, W, H);
    if (!confetti.length) return;
    confetti = confetti.filter((p) => p.y < H + 3);
    for (const p of confetti) {
      p.x += p.vx + Math.sin((p.y + p.x) * 0.2) * 0.25;
      p.y += p.vy;
      fxCtx.fillStyle = p.c;
      fxCtx.fillRect(Math.floor(p.x), Math.floor(p.y), p.s, p.s);
    }
  }

  function start() { stop(); if (reduced) { draw(); return; } timer = setInterval(draw, 1000 / 14); }
  function stop() { if (timer) { clearInterval(timer); timer = null; } }

  function init() { build(); start(); }
  init();

  let resizeTimer;
  addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(init, 150); });
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

  return { burst };
})();

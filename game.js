// Game flow: title -> storybook -> quiz -> level cleared -> the ask (running "no")
// -> hug -> photo booth -> quest map. The dialogue box is a mini music player and the
// whole screen is a digicam viewfinder.
(() => {
  'use strict';

  const C = window.CONFIG;
  const Sp = window.Sprites;
  const Snd = window.Sound;
  const Fx = window.Scenery;

  const $ = (sel) => document.querySelector(sel);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pad = (n) => String(n).padStart(2, '0');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nicks = (C.nicknames && C.nicknames.length) ? C.nicknames : [C.herNick || C.herName];
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  // {name} = her main nickname, {nick} = a random nickname, {real} = Amara, {from} = Agu
  const fill = (s) => String(s)
    .replaceAll('{name}', C.herNick || C.herName)
    .replaceAll('{nick}', () => pick(nicks))
    .replaceAll('{real}', C.herName)
    .replaceAll('{from}', C.fromName);
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  const stage = $('#stage');
  const choices = $('#choices');
  const hearts = $('#hearts');
  const muteBtn = $('#mute');
  const dlg = {
    box: $('#dialog'), who: $('#dlg-who'), text: $('#dlg-text'), next: $('#dlg-next'),
    track: $('#dlg-track'), bar: $('#dlg-bar'), timer: null, skip: null, onTap: null, indicator: null,
  };
  const state = { answers: [], dodges: 0, saved: false };
  const DUO = innerHeight < 740 ? 2 : 3;

  // ------------------------------------------------------------- viewfinder
  const vf = { date: $('#vf-date'), shot: $('#vf-shot'), af: $('#vf-af'), time: $('#vf-time') };
  vf.date.textContent = `'${String(C.date.year).slice(2)} ${pad(C.date.month)} ${pad(C.date.day)}`;
  let recSec = 0;
  setInterval(() => { recSec++; vf.time.textContent = `REC ${pad(Math.floor(recSec / 60) % 60)}:${pad(recSec % 60)}`; }, 1000);
  const setShot = (t) => { vf.shot.textContent = t || ''; };
  function flash() {
    const f = $('#flash');
    f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
    Snd.shutter();
  }

  // --------------------------------------------------------------- dialogue
  function stopTyping() { clearTimeout(dlg.timer); dlg.skip = null; dlg.box.classList.remove('typing'); }

  function typeInto(node, raw, { speed = 26 } = {}) {
    stopTyping();
    const text = fill(raw);
    const chars = Array.from(text);   // whole characters, so an emoji is never typed in half
    const isPlayer = node === dlg.text;
    node.textContent = '';
    if (isPlayer) { dlg.box.hidden = false; dlg.next.style.visibility = 'hidden'; dlg.box.classList.remove('ready'); dlg.bar.style.width = '0%'; }
    return new Promise((resolve) => {
      if (reduced) { node.textContent = text; if (isPlayer) dlg.bar.style.width = '100%'; resolve(); return; }
      let i = 0;
      if (isPlayer) dlg.box.classList.add('typing');
      const done = () => { stopTyping(); node.textContent = text; if (isPlayer) dlg.bar.style.width = '100%'; resolve(); };
      dlg.skip = done;
      const step = () => {
        i++;
        node.textContent = chars.slice(0, i).join('');
        if (isPlayer) dlg.bar.style.width = (i / chars.length * 100) + '%';
        if (chars[i - 1] !== ' ' && i % 3 === 0) Snd.blip();
        if (i >= chars.length) { done(); return; }
        dlg.timer = setTimeout(step, /[.,!?]/.test(chars[i - 1]) ? speed * 6 : speed);
      };
      step();
    });
  }

  function type(raw, { who = C.fromName, ...opts } = {}) {
    dlg.who.textContent = fill(who).toUpperCase();
    return typeInto(dlg.text, raw, opts);
  }

  function waitTap(indicator = dlg.next) {
    return new Promise((resolve) => {
      indicator.style.visibility = 'visible';
      if (indicator === dlg.next) dlg.box.classList.add('ready');
      dlg.indicator = indicator;
      dlg.onTap = resolve;
    });
  }

  function advance() {
    if (dlg.skip) { dlg.skip(); return; }
    if (dlg.onTap) {
      const f = dlg.onTap;
      dlg.onTap = null;
      if (dlg.indicator) dlg.indicator.style.visibility = 'hidden';
      dlg.box.classList.remove('ready');
      f();
    }
  }

  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, #hud, .slider')) return;
    advance();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    if (document.activeElement && document.activeElement.tagName === 'BUTTON') return;
    e.preventDefault();
    advance();
  });

  async function say(lines, opts) {
    for (const line of [].concat(lines)) {
      await type(line, opts);
      await waitTap();
    }
  }

  const setTrack = (t) => { dlg.track.textContent = t || ''; };

  function choose(labels) {
    return new Promise((resolve) => {
      choices.className = '';
      choices.replaceChildren();
      labels.forEach((label, i) => {
        const b = el('button', 'pbtn opt', label);
        b.type = 'button';
        b.addEventListener('click', () => { Snd.select(); choices.replaceChildren(); resolve(i); });
        choices.append(b);
      });
    });
  }

  const shuffled = (n) => {
    const a = [...Array(n).keys()];
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };

  // Only one option is right. Wrong picks grey out with a funny line; she tries again.
  function chooseCorrect(item) {
    return new Promise((resolve) => {
      choices.className = '';
      choices.replaceChildren();
      let tries = 0, busy = false;
      shuffled(item.options.length).forEach((i) => {
        const o = item.options[i];
        const b = el('button', 'pbtn opt', o.label);
        b.type = 'button';
        b.addEventListener('click', async () => {
          if (busy) { advance(); return; }                 // tapping a tile while reading = continue
          if (b.disabled) return;
          busy = true;
          // Options with a `full` text show it first (tap to continue), then the reply.
          if (o.full) { Snd.select(); await type(o.full, { speed: 20 }); await waitTap(); }
          if (i === item.correct) { Snd.select(); choices.replaceChildren(); resolve({ idx: i, tries }); return; }
          tries++;
          b.disabled = true;
          b.classList.add('wrong');
          Snd.dodge();
          type(o.wrong || pick(C.wrongLines), { speed: 16 });
          busy = false;
        });
        choices.append(b);
      });
    });
  }

  // Every option is right. The first few say "almost there", then the final line.
  function chooseAll(item) {
    return new Promise((resolve) => {
      choices.className = '';
      choices.replaceChildren();
      const seen = new Set();
      const need = Math.min(item.needed || 3, item.options.length);
      item.options.forEach((o, i) => {
        const b = el('button', 'pbtn opt', o.label);
        b.type = 'button';
        b.addEventListener('click', () => {
          if (seen.has(i)) return;
          seen.add(i);
          b.classList.add('done');
          if (seen.size >= need) { Snd.select(); choices.replaceChildren(); resolve({ idx: i, picked: [...seen] }); return; }
          Snd.heart();
          type(item.almost[(seen.size - 1) % item.almost.length], { speed: 16 });
        });
        choices.append(b);
      });
    });
  }

  // Memory question: no wrong answers. Picking a normal option shows the full memory and a sweet
  // "try another" line; the option marked end:true shows its line and finishes the question.
  function chooseMemory(item) {
    return new Promise((resolve) => {
      choices.className = '';
      choices.replaceChildren();
      let busy = false, endBtn = null, endLabel = '', doneCount = 0;
      const picked = [];
      const others = item.options.filter((o) => !o.end).length;
      item.options.forEach((o, i) => {
        // The finishing option stays locked until she has tried all the others.
        const locked = !!o.end && others > 0;
        const b = el('button', 'pbtn opt' + (locked ? ' locked' : ''), locked ? '??? LOCKED ???' : o.label);
        b.type = 'button';
        if (locked) { endBtn = b; endLabel = o.label; }
        b.addEventListener('click', async () => {
          if (busy) { advance(); return; }                 // tapping a tile while reading = continue
          if (b.classList.contains('done') || b.classList.contains('locked')) return;
          busy = true;
          Snd.select();
          picked.push(i);
          await type(o.full || o.label, { speed: 20 });
          await waitTap();
          await type(o.line, { speed: 20 });
          if (o.end) {
            await waitTap();
            choices.replaceChildren();
            resolve({ idx: i, picked });
            return;
          }
          b.classList.add('done');
          doneCount++;
          Snd.heart();
          if (endBtn && doneCount >= others) {
            endBtn.classList.remove('locked');
            endBtn.textContent = endLabel;
            endBtn.style.animation = 'none'; void endBtn.offsetWidth; endBtn.style.animation = '';
            Snd.unlockStop();
          }
          busy = false;
        });
        choices.append(b);
      });
    });
  }

  function chooseMemes(options) {
    return new Promise((resolve) => {
      choices.className = 'memes';
      choices.replaceChildren();
      options.forEach((o, i) => {
        const b = el('button', `meme ${o.animal}1`);
        b.type = 'button';
        b.setAttribute('aria-label', `${o.top} ${o.bottom}`);
        const art = o.animal === 'cat' ? Sp.cat(o.mood, o.fur, 4) : Sp.dog(o.mood, o.fur, 4);
        b.append(art, el('div', 'cap t', o.top), el('div', 'cap b', o.bottom));
        b.addEventListener('click', () => { Snd.select(); flash(); choices.className = ''; choices.replaceChildren(); resolve(i); });
        choices.append(b);
      });
    });
  }

  async function card(big, small) {
    dlg.box.hidden = true;
    choices.className = '';
    choices.replaceChildren();
    const c = el('div', 'card');
    c.append(el('div', 'card-big', big), el('div', 'card-small', fill(small || '')), el('div', 'card-hint', 'TAP TO CONTINUE'));
    document.body.append(c);
    Snd.level();
    await new Promise((resolve) => {
      const done = () => { c.removeEventListener('pointerdown', done); resolve(); };
      setTimeout(() => c.addEventListener('pointerdown', done), 600);
      setTimeout(done, 3500);
    });
    c.remove();
  }

  function setHearts(total, filled) {
    hearts.replaceChildren();
    for (let i = 0; i < total; i++) hearts.append(Sp.heart(2, i < filled ? 'full' : 'empty'));
  }

  const duo = (s = DUO) => {
    const d = el('div', 'duo');
    d.append(Sp.him(s), Sp.her(s));
    return d;
  };
  const setStage = (cls, ...nodes) => { stage.className = 'stage ' + cls; stage.replaceChildren(...nodes.filter(Boolean)); };

  // ---- Song lyric one-liners ("now playing" cards above the screen) ----
  // Each lyric in config.lyrics has an `at`: 'ask' | 'yes' | 'compat' | 'booth' | 'map',
  // a question number (1, 2, 3...), or 'quiz' to fill any quiz question that has none.
  const lyricList = Array.isArray(C.lyrics) ? C.lyrics : [];
  const lyricAt = (at) => lyricList.find((l) => l.at === at);
  const autoLyrics = lyricList.filter((l) => l.at === 'quiz');
  function quizLyric(i) {
    const exact = lyricList.find((l) => l.at === i + 1);
    if (exact) return exact;
    const claimed = new Set(lyricList.filter((l) => typeof l.at === 'number').map((l) => l.at));
    const slots = [];
    for (let q = 1; q <= C.quiz.length; q++) if (!claimed.has(q)) slots.push(q);
    const idx = slots.indexOf(i + 1);
    return idx >= 0 ? autoLyrics[idx] : null;
  }
  function lyricNode(l) {
    if (!l) return null;
    const box = el('div', 'lyric');
    const eq = el('span', 'eq2');
    eq.append(el('i'), el('i'), el('i'));
    const body = el('div', 'lbody');
    body.append(el('div', 'ltxt', `“${fill(l.text)}”`));
    if (l.song || l.artist) body.append(el('div', 'lsrc', [l.song, l.artist].filter(Boolean).join(' · ').toUpperCase()));
    box.append(eq, body);
    return box;
  }

  // ----------------------------------------------------------------- scenes
  async function titleScene() {
    hearts.replaceChildren();
    dlg.box.hidden = true;
    choices.replaceChildren();
    setShot('');
    const h1 = el('h1');
    C.titleLines.forEach((l, i) => { if (i) h1.append(document.createElement('br')); h1.append(l); });
    const sub = el('p', 'for');
    sub.append(fill(C.titleSub || 'a quest for').toUpperCase(), document.createElement('br'),
      Object.assign(el('b'), { textContent: fill(C.titleName || '{real}').toUpperCase() }));
    const art = el('div', 'postcard');
    art.append(Sp.bench(innerHeight < 740 ? 3 : 4));
    const items = el('div', 'items');
    items.append(Sp.icon('digicam', 2), Sp.icon('player', 2), Sp.icon('strip', 2), Sp.icon('books', 2), Sp.icon('rollerskate', 2));
    const start = el('button', 'pbtn start', 'PRESS START');
    start.type = 'button';
    setStage('title', art, h1, sub, items, start);
    await new Promise((resolve) => {
      start.addEventListener('click', () => { Snd.unlock(); Snd.select(); flash(); resolve(); });
    });
  }

  async function storyScene() {
    const S = C.story;
    if (!S || !S.pages || !S.pages.length) return;
    dlg.box.hidden = true;
    choices.replaceChildren();
    const book = el('div', 'book');
    const illus = el('div', 'illus');
    illus.style.background = 'radial-gradient(circle at 22% 30%, #e2f6fb 0 12px, rgba(140,205,235,.5) 13px, transparent 48px), radial-gradient(ellipse at 50% 100%, rgba(255,170,70,.5), transparent 55%), linear-gradient(#071428, #14405e 60%, #3a7f92)';
    illus.append(Sp.bench(innerHeight < 740 ? 3 : 4));
    const ptext = el('p', 'ptext');
    const turn = el('span', 'turn', 'TAP TO TURN PAGE');
    const num = el('span', '', '');
    const foot = el('div', 'pfoot');
    foot.append(num, turn);
    book.append(el('div', 'btitle', fill(S.title || 'OUR STORY')), illus, ptext, foot);
    setStage('', book);
    for (let i = 0; i < S.pages.length; i++) {
      num.textContent = `PAGE ${i + 1} / ${S.pages.length}`;
      turn.style.visibility = 'hidden';
      await typeInto(ptext, S.pages[i], { speed: 28 });
      await waitTap(turn);
      Snd.select();
    }
    flash();
  }

  async function introScene() {
    setStage('', duo());
    setTrack('INTRO');
    await say(C.intro);
  }

  async function quizScene() {
    await card(C.levelOne.big, C.levelOne.small);
    const total = C.quiz.length;
    setHearts(total, 0);
    for (let i = 0; i < total; i++) {
      const item = C.quiz[i];
      const memes = item.kind === 'memes';
      const ly = lyricNode(quizLyric(i));
      // The meme cards take lots of room, so with a lyric card the little duo steps out.
      setStage('', ly, el('div', 'qno', `QUESTION ${i + 1} / ${total}`), memes && ly ? null : duo(memes || ly ? 2 : DUO));
      setTrack(`TRACK ${pad(i + 1)}/${pad(total)}`);
      setShot(`${pad(i + 1)}/${pad(total)}`);
      await type(item.q);
      let answer, reaction, tries = 0;
      if (memes) {
        const idx = await chooseMemes(item.options);
        const o = item.options[idx];
        answer = `${o.animal}-${o.mood}: ${o.top} ${o.bottom}`; reaction = o.reaction;
      } else if (item.kind === 'allcorrect') {
        const r = await chooseAll(item);
        answer = r.picked.map((k) => item.options[k].label).join(' / '); reaction = item.final;
      } else if (item.kind === 'memory') {
        const r = await chooseMemory(item);
        answer = r.picked.map((k) => item.options[k].label).join(' / '); reaction = null; // lines already shown
      } else if (item.correct != null) {
        const r = await chooseCorrect(item);
        tries = r.tries; answer = item.options[r.idx].label; reaction = item.options[r.idx].reaction;
      } else {
        const idx = await choose(item.options.map((o) => o.label));
        answer = item.options[idx].label; reaction = item.options[idx].reaction;
      }
      state.answers.push({ q: item.q, a: answer, ...(tries ? { tries } : {}) });
      setHearts(total, i + 1);
      Snd.heart();
      if (reaction) { await type(reaction); await waitTap(); }
      // First time she nails an answer-checked question straight away: nudge her toward the funny wrong answers.
      if (item.correct != null && tries === 0 && !state.hinted && C.wrongHint && i < total - 1) {
        state.hinted = true;
        await type(C.wrongHint);
        await waitTap();
      }
    }
  }

  async function clearedScene() {
    await card(C.cleared.big, '');
    const K = C.compat;
    const fmt = (n) => Math.round(n).toLocaleString('en-US') + '%';
    const wrap = el('div', 'compat-wrap');
    const num = el('div', 'compat-num', '0%');
    const slider = el('div', 'slider');
    slider.tabIndex = 0;
    slider.setAttribute('role', 'slider');
    slider.setAttribute('aria-label', 'Compatibility');
    const track = el('div', 'track');
    const fillBar = el('div', 'fillbar');
    track.append(fillBar);
    const thumb = el('div', 'thumb');
    thumb.append(Sp.heart(3, 'full'));
    slider.append(track, thumb);
    const hint = el('div', 'compat-hint');
    wrap.append(el('div', 'compat-label', 'COMPATIBILITY'), num, slider, hint);
    setStage('', lyricNode(lyricAt('compat')), wrap);
    setTrack('RESULT');
    setShot('');
    await type(K.prompt);

    await new Promise((resolve) => {
      // Phase 1: the scale runs 0 to 100. At 100 the game says "that's not enough" and the scale
      // extends to 1,000%. Phase 2: she pushes the heart to the new end.
      let v = 0, max = 100, phase = 1, locked = false, dragging = false, lastTick = 0;
      const render = () => {
        const p = Math.min(100, v / max * 100);
        fillBar.style.width = p + '%';
        thumb.style.left = p + '%';
        num.textContent = fmt(v);
        if (phase === 2) num.classList.toggle('huge', v >= 400);
      };
      let hintTimer = setTimeout(() => { if (!locked) hint.textContent = fill(K.hint); }, 4500);

      async function reachedHundred() {
        locked = true;
        clearTimeout(hintTimer);
        hint.textContent = '';
        v = 100; render();
        num.classList.add('big');
        Snd.win(); flash(); Fx.burst(40);
        type(K.breakLine, { speed: 16 });
        await sleep(reduced ? 100 : 1700);
        // The scale gets longer: the heart slides back to the 100 mark on a 1,000 scale.
        max = 1000; phase = 2;
        slider.classList.add('extended', 'anim');
        const ticks = el('div', 'ticks');
        ticks.append(el('span', 't100', '100%'), el('span', 't1000', '1,000%'));
        slider.append(ticks);
        Snd.level();
        render();
        type(K.extendLine, { speed: 16 });
        await sleep(reduced ? 100 : 900);
        slider.classList.remove('anim');
        locked = false;
        hintTimer = setTimeout(() => { if (!locked) hint.textContent = fill(K.hint2); }, 4500);
      }

      async function reachedEnd() {
        locked = true;
        clearTimeout(hintTimer);
        hint.textContent = '';
        v = 1000; render();
        num.classList.add('huge');
        fillBar.classList.add('overflow');
        flash(); Fx.burst(170); Snd.win();
        // The scale cannot take it: it creaks, then sags down on the right as if overloaded.
        await sleep(reduced ? 100 : 500);
        slider.classList.add('overloaded');
        Snd.groan();
        await sleep(reduced ? 100 : 1900);
        resolve();
      }

      const setFrom = (e) => {
        if (locked) return;
        const r = track.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
        v = phase === 1 ? ratio * 100 : Math.max(100, ratio * 1000);
        render();
        const now = performance.now();
        if (now - lastTick > 90) { Snd.blip(); lastTick = now; }
        if (phase === 1 && v >= 99.5) reachedHundred();
        else if (phase === 2 && v >= 995) reachedEnd();
      };
      slider.addEventListener('pointerdown', (e) => {
        if (locked) return;
        dragging = true;
        try { slider.setPointerCapture(e.pointerId); } catch { /* synthetic pointers */ }
        setFrom(e);
      });
      slider.addEventListener('pointermove', (e) => { if (dragging) setFrom(e); });
      const stop = () => { dragging = false; };
      slider.addEventListener('pointerup', stop);
      slider.addEventListener('pointercancel', stop);
      slider.addEventListener('keydown', (e) => {
        if (locked) return;
        const step = phase === 1 ? 5 : 50;
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          e.preventDefault(); v = Math.min(max, v + step); render();
          if (phase === 1 && v >= 100) reachedHundred(); else if (phase === 2 && v >= 1000) reachedEnd();
        }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); v = Math.max(phase === 1 ? 0 : 100, v - step); render(); }
      });
      render();
    });
    await say(K.final);
  }

  async function askScene() {
    await card(C.finalLevel.big, C.finalLevel.small);
    const A = C.ask;
    const bigHeart = el('div', 'bigheart');
    const askLyric = lyricNode(lyricAt('ask'));
    bigHeart.append(Sp.heart(askLyric || innerHeight < 740 ? 6 : 10, 'full'));
    setStage('', askLyric, bigHeart, duo(askLyric ? 2 : DUO));
    setTrack('FINAL TRACK');
    setShot('');
    choices.className = '';
    choices.replaceChildren();
    vf.af.classList.remove('lock');
    vf.af.classList.add('on');
    await type(A.question, { speed: 30 });

    await new Promise((resolve) => {
      const yes = el('button', 'pbtn yes', A.yes);
      const no = el('button', 'pbtn no', A.no);
      yes.type = no.type = 'button';
      choices.classList.add('row');
      choices.append(yes, no);

      let dodges = 0, last = 0, fixed = false, done = false;
      const max = A.maxDodges;

      const finish = () => {
        if (done) return;
        done = true;
        state.dodges = dodges;
        document.removeEventListener('pointermove', onMove);
        removeEventListener('resize', onResize);
        no.remove();
        choices.classList.remove('row');
        choices.replaceChildren();
        vf.af.classList.remove('on');
        vf.af.classList.add('lock');
        Snd.select();
        resolve();
      };
      yes.addEventListener('click', finish);

      const obstacles = () => [yes.getBoundingClientRect(), dlg.box.getBoundingClientRect()]
        .filter((r) => r.width > 0)
        .map((r) => ({ l: r.left - 16, t: r.top - 16, r: r.right + 16, b: r.bottom + 16 }));

      function pickSpot(avoid, w, h) {
        const vw = innerWidth, vh = innerHeight, padv = 10, top = 60;
        const obs = obstacles();
        const minD = Math.min(vw, vh) * 0.4;
        let best = null, bestD = -1;
        for (let i = 0; i < 80; i++) {
          const x = padv + Math.random() * Math.max(1, vw - w - padv * 2);
          const y = top + Math.random() * Math.max(1, vh - h - top - padv - 24);
          if (obs.some((o) => x < o.r && x + w > o.l && y < o.b && y + h > o.t)) continue;
          const d = Math.hypot(x + w / 2 - avoid.x, y + h / 2 - avoid.y);
          if (d >= minD) return { x, y };
          if (d > bestD) { bestD = d; best = { x, y }; }
        }
        return best || { x: padv, y: top };
      }

      function surrender() {
        setTimeout(() => {
          if (done) return;
          no.textContent = fill(A.noFinal);
          no.classList.remove('fixed');
          no.classList.add('surrender');
          no.style.left = no.style.top = no.style.transform = '';
          choices.append(no);
          Snd.heart();
        }, 450);
      }

      function dodge(pt) {
        if (done || dodges >= max) return;
        const now = performance.now();
        if (now - last < 200) return;
        last = now;
        dodges++;
        if (!fixed) {
          const r = no.getBoundingClientRect();
          no.style.left = r.left + 'px';
          no.style.top = r.top + 'px';
          no.classList.add('fixed');
          document.body.append(no);
          fixed = true;
          void no.offsetWidth;
        }
        const scale = Math.max(0.55, 1 - dodges * 0.06);
        no.style.transform = `scale(${scale})`;
        yes.style.transform = `scale(${Math.min(1.3, 1 + dodges * 0.04)})`;
        const r = no.getBoundingClientRect();
        const from = pt || { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        const spot = pickSpot(from, no.offsetWidth * scale, no.offsetHeight * scale);
        no.style.left = spot.x + 'px';
        no.style.top = spot.y + 'px';
        Snd.dodge();
        type(A.noTaunts[Math.min(dodges - 1, A.noTaunts.length - 1)], { speed: 14 });
        if (dodges >= max) surrender();
      }

      function onMove(e) {
        if (e.pointerType !== 'mouse') return;
        const r = no.getBoundingClientRect();
        const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
        if (d < Math.max(r.width, 80) * 0.85) dodge({ x: e.clientX, y: e.clientY });
      }
      function onResize() {
        if (!fixed || done) return;
        const r = no.getBoundingClientRect();
        no.style.left = Math.max(10, Math.min(innerWidth - r.width - 10, r.left)) + 'px';
        no.style.top = Math.max(60, Math.min(innerHeight - r.height - 10, r.top)) + 'px';
      }
      document.addEventListener('pointermove', onMove);
      addEventListener('resize', onResize);

      no.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') dodge({ x: e.clientX, y: e.clientY }); });
      no.addEventListener('pointerdown', (e) => {
        if (dodges >= max) return;
        e.preventDefault();
        dodge({ x: e.clientX, y: e.clientY });
      });
      no.addEventListener('focus', () => { if (dodges < max) { dodge(null); no.blur(); } });
      no.addEventListener('click', (e) => {
        if (dodges < max) { e.preventDefault(); dodge(null); return; }
        finish();
      });
    });
  }

  function saveResponse() {
    const s = C.supabase;
    if (state.saved || !s || !s.url || !s.anonKey) return;
    state.saved = true;
    const headers = { apikey: s.anonKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' };
    if (s.anonKey.startsWith('eyJ')) headers.Authorization = 'Bearer ' + s.anonKey;
    try {
      fetch(`${s.url.replace(/\/$/, '')}/rest/v1/${s.table}`, {
        method: 'POST', headers, keepalive: true,
        body: JSON.stringify({ said_yes: true, no_dodges: state.dodges, quiz_answers: state.answers }),
      }).catch(() => {});
    } catch { /* never block the moment */ }
  }

  async function yesScene() {
    saveResponse();
    Snd.win();
    flash();
    Fx.burst();
    dlg.box.hidden = false;
    setTrack('YES!');
    setShot('');
    vf.af.classList.remove('on');
    const wrap = el('div', 'hugstage');
    const runL = el('div', 'runner l');
    const runR = el('div', 'runner r');
    runL.append(Sp.miles(3));
    runR.append(Sp.gwen(3));
    wrap.append(runL, runR);
    setStage('', lyricNode(lyricAt('yes')), wrap);
    requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('meet')));

    await say(C.yesLines);
    wrap.replaceChildren();
    const hugged = Sp.hug(4);
    hugged.classList.add('hugged');
    hugged.style.marginLeft = `-${parseInt(hugged.style.width, 10) / 2}px`;
    wrap.append(hugged);
    Snd.heart();
    Fx.burst(90);
    const spawn = () => {
      const h = Sp.heart(3, 'pink');
      h.className = 'floaty';
      h.style.left = `calc(50% + ${Math.round((Math.random() - 0.5) * 140)}px)`;
      wrap.append(h);
      setTimeout(() => h.remove(), 2100);
    };
    const t = setInterval(spawn, 450);
    await say(C.hugLines);
    clearInterval(t);
  }

  async function boothScene() {
    const B = C.photobooth;
    vf.af.classList.remove('lock', 'on');
    dlg.box.hidden = true;
    choices.className = '';
    choices.replaceChildren();
    setShot('PHOTO');
    const cap1 = fill(B.caption), cap2 = fill(B.captionDate);
    const frames = [];

    const camBox = el('div', 'cam');
    const countEl = el('div', 'count');
    const showFrame = (i) => {
      const f = Sp.frame(i);
      f.style.width = f.width * 3 + 'px'; f.style.height = f.height * 3 + 'px';
      camBox.replaceChildren(f, countEl);
      return f;
    };
    showFrame(0);
    const note = el('div', 'booth-note', 'Step inside, close the curtain, and say cheese.');
    const smile = el('button', 'pbtn', B.button);
    smile.type = 'button';
    const buttons = el('div', 'booth-buttons');
    buttons.append(smile);

    const stripWrap = el('div', 'stripwrap');
    const renderStrip = () => stripWrap.replaceChildren(Sp.strip(frames, cap1, cap2, 2));
    renderStrip();

    const main = el('div', 'booth-main');
    main.append(el('div', 'booth-title', B.intro), camBox, note, buttons);
    const booth = el('div', 'booth');
    booth.append(main, stripWrap);
    setStage('', lyricNode(lyricAt('booth')), booth);

    await new Promise((resolve) => smile.addEventListener('click', () => { Snd.select(); resolve(); }));
    buttons.replaceChildren();
    note.textContent = '';

    for (let i = 0; i < 4; i++) {
      showFrame(i);
      for (let n = 3; n >= 1; n--) {
        countEl.textContent = n;
        Snd.blip();
        await sleep(reduced ? 100 : 650);
      }
      countEl.textContent = '';
      flash();
      frames.push(Sp.frame(i));
      renderStrip();
      await sleep(reduced ? 100 : 700);
    }

    Snd.win();
    note.textContent = B.after;
    const save = el('button', 'pbtn', B.save);
    const next = el('button', 'pbtn', B.next);
    save.type = next.type = 'button';
    save.addEventListener('click', () => {
      Snd.select();
      Sp.stripBlob(frames, cap1, cap2, (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = Object.assign(document.createElement('a'), { href: url, download: 'our-photostrip.png' });
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 3000);
      });
    });
    buttons.append(save, next);
    await new Promise((resolve) => next.addEventListener('click', () => { Snd.select(); resolve(); }));
  }

  function icsDownload() {
    const d = C.date;
    const utc = (hhmm) => {
      const [h, m] = hhmm.split(':').map(Number);
      const t = new Date(Date.UTC(d.year, d.month - 1, d.day, h + d.utcOffsetHours, m));
      return `${t.getUTCFullYear()}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}T${pad(t.getUTCHours())}${pad(t.getUTCMinutes())}00Z`;
    };
    const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/[,;]/g, (m) => '\\' + m).replace(/\r?\n/g, '\\n');
    const desc = C.stops.filter((s) => !s.secret).map((s) => `${s.time} ${s.title} (${s.where})`).join('\n') + '\n+ a surprise';
    const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//christmas-date//EN', 'BEGIN:VEVENT',
      `UID:${Date.now()}@christmas-date`, `DTSTAMP:${stamp}`,
      `DTSTART:${utc(d.startTime)}`, `DTEND:${utc(d.endTime)}`,
      `SUMMARY:${esc(C.calendar.title)}`, `DESCRIPTION:${esc(desc)}`, `LOCATION:${esc(C.calendar.location)}`,
      'END:VEVENT', 'END:VCALENDAR',
    ];
    const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'christmas-date.ics' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function itineraryScene() {
    dlg.box.hidden = true;
    choices.className = '';
    choices.replaceChildren();
    setShot('MAP');
    const map = el('div', 'map');
    const walker = el('div', 'walker');
    walker.append(Sp.skater('him', 2), Sp.skater('her', 2));
    const stops = C.stops.map((s) => {
      const row = el('div', 'stop locked');
      const box = el('div', 'card-box pbox');
      const lock = el('div', 'lock', '??? LOCKED ???');
      const real = el('div', 'real');
      const head = el('div', 'head');
      const info = el('div');
      info.append(el('div', 'time', s.time), el('h3', '', fill(s.title)));
      head.append(Sp.icon(s.icon, 3), info);
      real.append(head, el('div', 'where', fill(s.where)), el('div', 'blurb', fill(s.blurb)));
      box.append(lock, real);
      row.append(box);
      return row;
    });
    map.append(walker, ...stops);
    const intro = el('div', 'mapintro', fill(C.itineraryIntro).toUpperCase());
    setStage('scroll', lyricNode(lyricAt('map')), intro, map);
    walker.style.top = '0px';

    await sleep(600);
    for (const row of stops) {
      walker.style.top = row.offsetTop + 10 + 'px';
      row.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
      await sleep(reduced ? 0 : 1250);
      row.classList.replace('locked', 'unlocked');
      Snd.unlockStop();
      await sleep(reduced ? 0 : 900);
    }

    const end = el('div', 'endrow');
    const pets = el('div', 'pets');
    pets.append(Sp.cat('judge', '#e9a35a', 3), Sp.dog('happy', '#c98f4d', 3));
    end.append(pets, el('div', 'banner', fill(C.date.label)));
    const cal = el('button', 'pbtn', 'ADD TO CALENDAR');
    cal.type = 'button';
    cal.addEventListener('click', () => { Snd.select(); icsDownload(); });
    end.append(cal, el('div', 'note', fill(C.footer)));
    stage.append(end);
    end.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'end' });
    Fx.burst(60);
  }

  // ------------------------------------------------------------------- main
  muteBtn.addEventListener('click', () => {
    muteBtn.classList.toggle('off', !Snd.toggle());
    muteBtn.textContent = Snd.on ? 'SND ON' : 'SND OFF';
  });

  // Testing helper: a tiny bar to jump to any part of the game. It only appears when
  // the page runs on your own computer (localhost / local network) or with ?dev in the URL,
  // so it never shows up on the link you send her.
  const isLocal = /^(localhost|127\.|192\.168\.|10\.)/.test(location.hostname);
  if (isLocal || new URLSearchParams(location.search).has('dev')) {
    const bar = el('div', 'devbar');
    [['START', ''], ['STORY', 'story'], ['QUIZ', 'quiz'], ['SLIDER', 'compat'], ['ASK', 'ask'], ['YES', 'yes'], ['BOOTH', 'booth'], ['MAP', 'itinerary']].forEach(([label, scene]) => {
      const b = el('button', '', label);
      b.type = 'button';
      b.addEventListener('click', () => { location.href = location.pathname + (scene ? `?scene=${scene}` : ''); });
      bar.append(b);
    });
    document.body.append(bar);
  }

  async function main() {
    // Dev shortcut: ?scene=story|quiz|ask|yes|booth|itinerary jumps ahead for testing.
    const order = ['title', 'story', 'quiz', 'compat', 'ask', 'yes', 'booth', 'itinerary'];
    const jump = Math.max(0, order.indexOf(new URLSearchParams(location.search).get('scene')));
    if (jump === 0) await titleScene(); else Snd.unlock();
    if (jump <= 1) await storyScene();
    if (jump <= 2) { if (jump <= 1) await introScene(); await quizScene(); }
    if (jump <= 3) await clearedScene();
    if (jump <= 4) await askScene();
    if (jump <= 5) await yesScene();
    if (jump <= 6) await boothScene();
    await itineraryScene();
  }

  main();
})();

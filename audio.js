// Tiny chiptune-style sound effects using WebAudio. Silent until her first tap.
window.Sound = (() => {
  let ctx = null;
  let on = true;

  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function tone(freq, dur, { type = 'square', vol = 0.05, at = 0, slide = 0 } = {}) {
    if (!ctx || !on) return;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.linearRampToValueAtTime(freq + slide, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  const seq = (notes, step = 0.09, opts) => notes.forEach((n, i) => tone(n, step * 1.4, { ...opts, at: i * step }));

  return {
    unlock,
    get on() { return on; },
    toggle() { on = !on; if (on) { unlock(); tone(880, 0.08); } return on; },
    blip()   { tone(520 + Math.random() * 80, 0.03, { vol: 0.025 }); },
    select() { seq([660, 880], 0.06); },
    heart()  { seq([784, 1047], 0.07, { type: 'triangle', vol: 0.07 }); },
    dodge()  { tone(300, 0.14, { type: 'sawtooth', vol: 0.04, slide: 420 }); },
    level()  { seq([392, 523, 659, 784], 0.1); },
    win()    { seq([523, 659, 784, 1047, 784, 1047, 1319], 0.11, { type: 'square', vol: 0.05 }); },
    // A tired, creaking groan: used when the compatibility scale is overloaded.
    groan() {
      tone(240, 1.1, { type: 'sawtooth', vol: 0.04, slide: -170 });
      tone(180, 1.2, { type: 'square', vol: 0.025, slide: -120, at: 0.15 });
      [0.1, 0.45, 0.8].forEach((t) => tone(95 + Math.random() * 30, 0.1, { type: 'square', vol: 0.03, at: t }));
    },
    shutter() {
      if (!ctx || !on) return;
      const len = Math.floor(ctx.sampleRate * 0.09), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = buf; g.gain.value = 0.18;
      src.connect(g).connect(ctx.destination); src.start();
      tone(1800, 0.03, { vol: 0.04 }); tone(900, 0.05, { vol: 0.04, at: 0.07 });
    },
    unlockStop() { seq([587, 740, 880], 0.08, { type: 'triangle', vol: 0.07 }); },
  };
})();

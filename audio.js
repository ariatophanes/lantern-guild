// Звук без файлов: эффекты и музыка синтезируются на лету.
const Sound = (() => {
  let ac, mus, sfx, comp, noise, on = false, mood = 'hall', step = 0, next = 0, mel = 4, lastFx = {};
  const vol = () => Game.s.opt;
  function start() {
    if (on) { if (ac.state === 'suspended' && !document.hidden) ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    comp = ac.createDynamicsCompressor(); comp.connect(ac.destination); mus = ac.createGain(); sfx = ac.createGain(); mus.connect(comp); sfx.connect(comp);
    const n = ac.sampleRate; noise = ac.createBuffer(1, n, n); const d = noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    on = true; levels(); next = ac.currentTime + .1; setInterval(sched, 90);
    document.addEventListener('visibilitychange', () => document.hidden ? ac.suspend() : ac.resume());
  }
  function levels() { if (!on) return; mus.gain.value = vol().music * .5; sfx.gain.value = vol().sfx * .7; }
  let pm = 1; const VARY = { hit: 1, thud: 1, arrow: 1, zap: 1, magic: 1, crit: 1, bite: 1, miss: 1, chain: 1, blood: 1 }; // удары звучат каждый раз чуть иначе
  function tone(f, t, len, type, v, out, f2, atk = .005) { f *= pm; if (f2) f2 *= pm; const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(v, t + atk); a.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(a); a.connect(out); o.start(t); o.stop(t + len + .02); }
  function hiss(t, len, f, q, v, f2, type = 'bandpass') { f *= pm; if (f2) f2 *= pm; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = noise; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + len); b.Q.value = q; a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(b); b.connect(a); a.connect(sfx); s.start(t, Math.random() * .5, len + .02); }
  const F = {
    hit: t => { hiss(t, .09, 1400, .8, .5, 500); tone(170, t, .1, 'square', .16, sfx, 70); },
    crit: t => { hiss(t, .16, 2600, .7, .7, 500); tone(260, t, .16, 'sawtooth', .22, sfx, 60); tone(1200, t, .12, 'square', .07, sfx, 1900); },
    thud: t => { hiss(t, .06, 900, 1, .5, 300); tone(140, t, .07, 'triangle', .3, sfx, 80); },
    bite: t => { hiss(t, .05, 2200, 2, .4); hiss(t + .05, .06, 1200, 2, .4); },
    arrow: t => hiss(t, .14, 3200, 2, .28, 1100),
    zap: t => { tone(500, t, .16, 'sawtooth', .08, sfx, 1300); hiss(t, .14, 4200, 3, .14, 2000); },
    magic: t => { tone(720, t, .2, 'triangle', .2, sfx, 220); hiss(t, .14, 1900, 1.5, .25, 700); },
    blink: t => { hiss(t, .18, 500, 1.2, .3, 3600); tone(880, t, .16, 'sine', .08, sfx, 200); },
    chain: t => [0, .05, .1, .16].forEach((d, i) => { hiss(t + d, .05, 4200 - i * 500, 7, .4); tone(1900 - i * 260, t + d, .06, 'square', .035, sfx); }),
    blood: t => { hiss(t, .16, 500, 1.5, .5, 160); tone(120, t, .18, 'sine', .22, sfx, 60); },
    miss: t => hiss(t, .12, 900, 1.5, .16, 2600),
    heal: t => [660, 880, 1175].forEach((f, i) => tone(f, t + i * .05, .22, 'sine', .13, sfx)),
    bless: t => [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * .06, .4, 'triangle', .11, sfx)),
    song: t => [587, 740, 880, 740].forEach((f, i) => tone(f, t + i * .08, .25, 'triangle', .14, sfx)),
    charge: t => { tone(180, t, .28, 'sawtooth', .1, sfx, 640); hiss(t, .28, 700, 2, .16, 3000); },
    die: t => { tone(300, t, .25, 'square', .1, sfx, 70); hiss(t, .2, 700, .8, .25, 200); },
    bossdie: t => { for (let i = 0; i < 5; i++) hiss(t + i * .1, .3, 900 - i * 120, .7, .5, 100); tone(110, t, .9, 'sawtooth', .25, sfx, 35); },
    boss: t => { tone(73, t, 1.1, 'sawtooth', .22, sfx, 55); tone(110, t + .15, .9, 'square', .1, sfx, 82); },
    win: t => [523, 784].forEach((f, i) => tone(f, t + i * .07, .18, 'square', .05, sfx)),
    lose: t => [392, 330, 262, 196].forEach((f, i) => tone(f, t + i * .16, .35, 'triangle', .18, sfx)),
    rain: t => hiss(t, 1.5, 5200, .4, .07, 4200),
    storm: t => { hiss(t, .1, 5200, 3, .4, 1600); tone(1400, t, .1, 'sawtooth', .09, sfx, 180); hiss(t + .05, .5, 420, .7, .35, 90); },
    tale: t => [440, 554, 494, 659].forEach((f, i) => tone(f, t + i * .11, .5, 'triangle', .1, sfx)),
    click: t => tone(660, t, .045, 'square', .06, sfx, 480),
    no: t => { tone(180, t, .12, 'square', .1, sfx, 130); },
    coin: t => { tone(988, t, .07, 'square', .08, sfx); tone(1319, t + .06, .22, 'square', .08, sfx); },
    craft: t => { [0, .13].forEach(d => { hiss(t + d, .07, 3600, 5, .5); tone(1500, t + d, .22, 'triangle', .12, sfx, 1400); }); },
    level: t => [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * .07, .22, 'square', .07, sfx)),
    promo: t => { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * .09, .5, 'triangle', .16, sfx)); hiss(t + .4, .8, 6000, 1, .12, 2000); },
    rare: t => [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, t + i * .06, .4, 'sine', .13, sfx)),
    unlock: t => { [262, 330, 392, 523].forEach((f, i) => tone(f, t + i * .14, .8, 'triangle', .18, sfx)); tone(131, t, 1.2, 'sine', .25, sfx); },
  };
  function fx(n, p) { if (!on || !vol().sfx || document.hidden) return; const t = ac.currentTime; if (t - (lastFx[n] || 0) < .045) return; lastFx[n] = t; pm = VARY[n] ? (p || 1) * (.84 + Math.random() * .34) : 1; F[n](t); pm = 1; }
  // музыка: у каждой зоны свой лад, темп и рисунок
  const M = {
    hall: { bpm: 84, root: 53, sc: [0, 2, 4, 5, 7, 9, 10], ch: [0, 3, 1, 4], d: .55, w: 'triangle' },
    forest: { bpm: 100, root: 50, sc: [0, 2, 3, 5, 7, 9, 10], ch: [0, 6, 3, 4], d: .6, w: 'triangle' },
    salt: { bpm: 88, root: 52, sc: [0, 1, 4, 5, 7, 8, 10], ch: [0, 1, 0, 6], d: .45, w: 'sine' },
    crypt: { bpm: 70, root: 48, sc: [0, 2, 3, 5, 7, 8, 11], ch: [0, 5, 3, 4], d: .32, w: 'sine' },
    tower: { bpm: 112, root: 45, sc: [0, 1, 3, 5, 7, 8, 11], ch: [0, 0, 5, 4], d: .62, w: 'sawtooth' },
  };
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  function sched() {
    if (ac.state !== 'running') return; const m = M[mood], dur = 60 / m.bpm / 2; if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .25) {
      const bar = Math.floor(step / 8) % m.ch.length, b = step % 8, deg = m.ch[bar], note = d => m.root + m.sc[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
      if (vol().music) {
        if (b === 0) { [0, 2, 4].forEach(i => { tone(hz(note(deg + i)), next, dur * 8.5, 'triangle', .06, mus, 0, dur * 2); }); tone(hz(note(deg) - 12), next, dur * 4, 'sine', .26, mus, 0, .02); }
        if (b === 4) tone(hz(note(deg + 4) - 12), next, dur * 3, 'sine', .16, mus, 0, .02);
        if (mood === 'tower' && b % 2 === 0) tone(90, next, .12, 'sine', .3, mus, 45);
        if (Math.random() < (b % 2 ? m.d * .55 : m.d)) { mel += Math.floor(Math.random() * 5) - 2; if (b === 0) mel = deg + 2 * Math.floor(Math.random() * 3) + 7; mel = Math.max(4, Math.min(16, mel)); tone(hz(note(mel)), next, dur * (Math.random() < .3 ? 3 : 1.6), m.w, m.w === 'sawtooth' ? .035 : .1, mus, 0, .01); }
        if (Math.random() < .3) tone(hz(note(deg + [0, 2, 4][b % 3]) + 12), next, dur * 1.2, 'sine', .04, mus);
      }
      next += dur; step++;
    }
  }
  return { start, fx, levels, setMood: m => { m = M[m] ? m : { pond: 'forest', temple: 'salt', peaks: 'salt', nest: 'salt', mines: 'crypt', heart: 'crypt', city: 'tower', port: 'crypt', kraken: 'crypt', waste: 'tower', eclipse: 'tower', grove: 'forest', vault: 'crypt', sands: 'salt', edge: 'tower' }[m]; if (M[m]) mood = m; }, get state() { return on ? ac.state : 'off'; } };
})();

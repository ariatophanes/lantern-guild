// Сцена боя: проигрывает события движка как анимацию.
const Scene = (() => {
  const H = 190; // логическая высота сцены, ширина W зависит от экрана
  let cv, g, k = 1, W = 240, z = null, acts = [], cur = null, act = null, V = new Map(), fx = [], num = [], ground = [], shake = 0, banner = null, last = 0, T = 0, shadeKey = '', shade = null, dead = false;
  // чем выглядит снаряд: первый подходящий элемент, остальные оставляют след
  const BODY = ['chains', 'stone', 'blood', 'ice', 'many', 'gold', 'mirror', 'time', 'fire', 'storm', 'venom', 'death', 'shadow', 'song', 'light', 'arcane', 'aim', 'steel', 'pact'];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const COL = { wet: '#8fc4ff', sun: '#ffb347', mirror: '#cfe6ff', late: '#7fe0c0', guard: '#ff8f80', fury: '#ff6a4a', burn: '#ff8a3d', poison: '#b6e04a', stun: '#ffe96b', silence: '#c9d2e6', taunt: '#ff7a59', bleed: '#e2425a', chill: '#8fdcff', shock: '#7fb8ff', held: '#b48cff', fog: '#dfe9ee', link: '#d8c39a', veil: '#9a8cff', thorn: '#e8b0a0', heal: '#7df0a5', song: '#ffd77a', strike: '#fff8ea', regen: '#7df0a5' };
  const spd = () => Game.s.speed;
  function init(c) { cv = c; g = c.getContext('2d'); new ResizeObserver(fit).observe(c); fit(); requestAnimationFrame(loop); }
  function fit() {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; const d = Math.min(2, devicePixelRatio || 1, Math.max(1, 1400 / w)); cv.width = Math.round(w * d); cv.height = Math.round(h * d); k = cv.height / H;
    const nw = Math.min(620, cv.width / k); if (Math.abs(nw - W) > 1) { W = nw; shadeKey = ''; if (z) flush(); }
  }
  function spots(list, side) { // бойцы стоят змейкой, чтобы подписи не слипались
    const c = W / 2, dir = side ? 1 : -1;
    if (side && list[0].boss) return list.map((_, i) => i ? [c + 96, i % 2 ? 124 : 183] : [c + 52, 156]);
    const P = [[[46, 148]], [[42, 128], [76, 170]], [[38, 118], [80, 146], [38, 176]], [[34, 122], [78, 112], [34, 178], [78, 166]], [[30, 122], [70, 112], [30, 180], [70, 168], [107, 144]]][Math.min(5, list.length) - 1];
    return list.map((_, i) => P[i] ? [c + dir * P[i][0], P[i][1]] : [c + dir * 107, 186]);
  }
  // Существа стоят в строю как бойцы: у каждого своё место рядом с хозяином, имя и полоса здоровья
  const PS = new Map(), AIR = ['m_pact', 'm_storm', 'm_light', 'm_aim', 'm_arcane', 'm_grav', 'm_many', 'm_song', 'm_time'], PETN = {};
  let petN = 0; // когда существ много, они мельче и подписаны короче: иначе строй не читается
  const petName = k => { const K = Game.petKind(k), h = D.helpers && D.helpers[k.replace(/^m_/, '')]; return PETN[k] || (K.name !== 'Помощник' ? K.name : typeof h === 'string' ? h : K.name); };
  let petSig = '', petAt = {};
  let formN = 0, formS = 1, formB = 1; // formB: на узком экране бойцы крупнее, иначе на телефоне их не разглядеть
  function petSpots(dt) { // общий строй: герои и их существа занимают одинаковые места, существо встаёт сразу за хозяином
    const RK = { front: 0, mid: 1, back: 2 }, rk = v => { const h = Game.hero(v.id); return h ? RK[Game.posOf(h)] : 1; }, hs = [...V.values()].filter(v => !v.side).map((v, i) => [v, rk(v), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]), c = W / 2, seen = new Set(), // герои встают по выбранным местам: передние ближе к врагу
      e = calm.matches ? 1 : Math.min(1, dt * 8); petN = hs.reduce((n, v) => n + (v.down || !v.mob ? 0 : v.mob.length), 0);
    const sig = Math.round(W) + ';' + hs.map(v => v.u + (v.down ? 'x' : '') + rk(v) + ':' + (v.mob || []).map(m => m.split('|')[0]).join(',')).join(';');
    if (sig !== petSig) { petSig = sig; petAt = {}; // места пересчитываются, только когда кто-то пришёл или ушёл
      const L = []; for (const v of hs) { L.push(v); if (!v.down && v.mob) v.mob.forEach((mm, i) => L.push(v.u + ':' + i + ':' + mm.split('|')[0])); }
      const n = formN = L.length; let cells = [];
      if (n <= 5) cells = spots(L, 0).map((q, i) => [q, i]).sort((a, b) => b[0][0] - a[0][0] || a[1] - b[1]).map(x => x[0]);
      else { // колонна на героя: он стоит во главе, его существа выстраиваются под ним, лишние уходят в соседние колонны
        const H = hs.length, cols = Math.min(5, Math.max(H, Math.ceil(n / 3))), r = Math.max(2, Math.ceil(n / cols)), dx = Math.min(32, (c - 42) / Math.max(1, cols - 1)), y0 = r === 2 ? 134 : r === 3 ? 128 : 124, dy = (184 - y0) / (r - 1);
        const at = (k, j) => [c - 26 - k * dx, Math.round(y0 + j * dy - (k % 2 ? 14 : 0))], free = [], used = new Set(), colN = {}, hc = []; for (let q = 0; q < H; q++) { const k = H <= cols ? q : Math.floor(q * cols / H), j = colN[k] = (colN[k] || 0) + 1; hc.push([k, j - 1]); used.add(k + ',' + (j - 1)); } for (let j = 0; j < r; j++) for (let k = 0; k < cols; k++) if (!used.has(k + ',' + j)) free.push([k, j]); // герои занимают первые места по рядам, остальное достаётся существам
        let hi = -1; L.forEach((u, i) => { if (typeof u !== 'string') { hi++; cells[i] = at(hc[hi][0], hc[hi][1]); return; }
          let b = 0, bc = 1e9; free.forEach(([k, j], q) => { const cost = Math.abs(k - hc[hi][0]) * 3 + j; if (cost < bc) { bc = cost; b = q; } }); const [k, j] = free.splice(b, 1)[0] || [cols - 1, r - 1]; cells[i] = at(k, j); }); }
      formS = n <= 6 ? 1 : n <= 9 ? .9 : .8; formB = W < 280 ? (n <= 5 ? 1.28 : 1.12) : 1;
      L.forEach((u, i) => { if (typeof u === 'string') petAt[u] = cells[i]; else { u.x0 = cells[i][0]; u.y0 = cells[i][1]; u.s = (u.s0 = u.s0 || u.s) * formS * formB; if (u.nw) { u.x = u.x0; u.y = u.y0; u.nw = 0; } } }); }
    for (const v of hs) { v.x += (v.x0 - v.x) * e; v.y += (v.y0 - v.y) * e; v.pets = []; v.pl = Math.max(0, (v.pl || 0) - dt * 4); if (v.down || !v.mob) continue;
      v.mob.forEach((mm, i) => { const [k, pc, hp, hpm] = mm.split('|'), key = v.u + ':' + i + ':' + k, best = petAt[key] || [v.x0, v.y0]; seen.add(key); let q = PS.get(key); if (!q) PS.set(key, q = { x: best[0], y: best[1], a: 0, fl: 0, pl: 0 });
        q.x += (best[0] - q.x) * e; q.y += (best[1] - q.y) * e; q.a = Math.min(1, q.a + dt * 4); q.fl = Math.max(0, q.fl - dt * 6); q.pl = Math.max(0, (q.pl || 0) - dt * 4);
        v.pets.push({ k, pc: +pc, hp: hp === undefined ? null : +hp, hpm: +hpm || 1, q }); }); }
    for (const key of [...PS.keys()]) if (!seen.has(key)) PS.delete(key);
  }
  const heroPic = u => { const h = Game.hero(u.id); return Art.hero(u.cls, u.ln, u.f, h && h.laws); }, heroRank = u => { const h = Game.hero(u.id); return h ? Game.rank(h) + (D.cls(h.cls).legend ? .5 : 0) : 1; };
  function addSide(list, side, pop) {
    if (!list.length) return; const sp = spots(list, side);
    list.forEach((u, i) => { const spr = side ? Art.ofFoe(u.key) : heroPic(u);
      if (!side) petSig = ''; V.set(u.u, { u: u.u, id: u.id, key: u.key, side, nw: 1, spr, x: sp[i][0], y: sp[i][1], x0: sp[i][0], y0: sp[i][1], vis: 1, lift: 1, hp: u.hp, sh: u.hp, hpm: u.hpm, mp: u.mp, cost: u.cost || 50, mana: u.a && u.a.mana, st: Object.keys(u.st), sd: { ...u.st }, mob: (u.mob || []).filter(m => m.hpm).map(m => m.k + '|' + Math.max(1, Math.round(m.hp / m.hpm * 100)) + '|' + Math.max(0, Math.round(m.hp)) + '|' + m.hpm), ward: u.ward || 0, wm: u.ward || 0, fly: u.fly, boss: u.boss, s: spr.k * (u.boss ? 1.9 : 1.1 * (side && W < 280 ? 1.2 : 1)) * (u.size || 1), ox: 0, oy: 0, fl: 0, a: pop ? 0 : 1, ph: Math.random() * 6, el: side ? '' : u.cls, name: u.name, rank: side ? 1 : heroRank(u), down: u.hp <= 0 }); });
  }
  function rebuild(pop) { V.clear(); const p = Game.party(z); if (!p) return; addSide(p.units, 0, false); addSide(p.foes, 1, pop); }
  let sky = '', drip = 0;
  function show(zone) { z = zone; { const p = Game.party(zone); sky = p && p.sky || ''; } Game.setWatch(zone); acts = []; cur = act = null; fx = []; num = []; ground = []; banner = null; shake = 0; rebuild(false); }
  const unitsNow = () => { const p = Game.party(z); return p ? p.units : []; };

  function feed(e) {
    if (e.e === 'turn') { act = { a: e.a, pet: e.pet, ev: [] }; return; }
    if (e.e === 'end') { if (act) { act.end = e; acts.push(act); act = null; } return; }
    if (act) act.ev.push(e); else {
      if (e.e === 'spawn') { const p = Game.party(z); e.foes = p ? p.foes.map(x => ({ ...x, st: {} })) : []; e.units = p ? p.units.map(x => ({ ...x })) : []; e.sky = p ? p.sky : ''; }
      acts.push({ sys: e });
    }
    if (acts.length > 7) { skips++; flush(); }
  }
  function flush() { acts = []; cur = null; rebuild(false); }
  function renew(light) { Art.drop(light); shadeKey = ''; const us = unitsNow(); for (const v of V.values()) { const u = v.side ? 0 : us.find(q => q.u === v.u); if (v.side) v.spr = Art.ofFoe(v.key); else if (u) v.spr = heroPic(u); } }
  const P = (x, y, vx, vy, col, life, s = 1.5, gr = 0) => { if (fx.length < 260 && !calm.matches) fx.push({ x, y, vx, vy, col, t: 0, life, s, gr }); };
  const burst = (x, y, col, n, sp = 40) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = sp * (.4 + Math.random()); P(x, y, Math.cos(a) * v, Math.sin(a) * v - 12, col, .35 + Math.random() * .3, 1 + Math.random() * 1.5, 90); } };
  const mid = v => [v.x + v.ox, v.y + (v.oy || 0) * (cur && cur.blink ? 1 : 0) - v.spr.height * v.s * .45 - (v.fly ? 14 * v.lift : 0)];
  function number(v, txt, col, big, wait = 0) { const [x, y] = mid(v); num.push({ x: x + (Math.random() * 10 - 5), y: y - 8, txt, col, t: -wait * Math.max(1, spd() * .6), big }); if (num.length > 24) num.shift(); }

  // ---------- пиксельные эффекты: рисуются в маленький холст px, см. pixel.js ----------
  const buf = document.createElement('canvas'), pg = buf.getContext('2d'), X = Pixel(pg), { cl, out } = X, FPS = 14; let skips = 0;
  const paint = (life, fn, wait = 0) => { if (!calm.matches && fx.length < 300) fx.push({ fn, t: -wait, life }); };
  const smoke = (x, y, n = 6) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = 4 + Math.random() * 10, c = i % 2 ? '#4b3f86' : '#2a2050'; paint(.35 + Math.random() * .2, q => X.disk(x + Math.cos(a) * v * q, y + Math.sin(a) * v * q - q * 6, 4 * (1 - q) + 1, 4 * (1 - q) + 1, q < .3 ? '#9a8cff' : c)); } };
  const SOUND = { steel: 'crit', aim: 'arrow', arcane: 'magic', shadow: 'blink', fire: 'magic', light: 'bless', beast: 'bite', venom: 'magic', song: 'song', stone: 'thud', storm: 'zap', death: 'charge', many: 'magic', grav: 'charge', ice: 'crit', blood: 'blood', chains: 'chain', time: 'click', mirror: 'crit', gold: 'coin', pact: 'bless' };
  // Удар умения: оба элемента героя один за другим прямо на цели. Размер зависит от ранга, а не от числа эффектов
  function impact(v, els, by, rank = 1) {
    const [x, y] = mid(v), u = [...new Set(els)].slice(0, 3), s = [.85, .85, .95, 1.15, 1.35][Math.min(4, rank)] * (v.boss ? 1.25 : 1), red = els.includes('blood'), from = by && mid(by);
    u.forEach((e, i) => { const h = X.HIT[e]; if (!h) return; const rnd = Array.from({ length: 20 }, Math.random); paint(h.t, q => h.d(q, x, y, s, v.y, rnd, from, red), i * .13); if (!i || rank > 2) Sound.fx(SOUND[e]); });
    if (rank > 2) paint(.4, q => X.nova(q, x, y, s, D.ess[u[0]].col, D.ess[u[u.length - 1]].col), u.length * .13);
  }
  const paintAll = dt => { for (const f of fx) if (f.fn) { f.t += dt; const q = f.t / f.life; if (q < 0 || q >= 1) continue; pg.save(); f.fn(Math.floor(q * f.life * FPS) / (f.life * FPS)); pg.restore(); } };
  // Следы состояний на бойце, пока они действуют
  function marks(v, x, y, w, h, dt) {
    const has = k => v.st.includes(k), cy = y - h * .45, ch = n => Math.random() < n * dt, F = Math.floor(T * 10), rx = () => x + (Math.random() - .5) * w * .8; if (calm.matches) return;
    if (has('burn') && ch(12)) { const a = rx(), b = y - Math.random() * h * .5; paint(.4, q => { X.disk(a, b - 10 * q, 3 * (1 - q), 3 * (1 - q), '#e0561e'); X.dot(a, b - 10 * q + 1, 2, '#ffd27a'); }); }
    if (has('poison') && ch(7)) P(rx(), y - Math.random() * h * .6, 0, -14, '#a5e04a', .7, 2);
    if (has('bleed') && ch(9)) P(rx(), cy, 0, 8, '#e2425a', .5, 2, 120);
    if (has('chill') && ch(4)) { const a = rx(), b = y - h * Math.random(); paint(.5, () => X.art(X.PLUS, a, b, '#e2f7ff')); }
    if (has('shock') && ch(6)) { const a = rx(), b = y - Math.random() * h; paint(.14, () => X.zig(a - 5, b - 4, a + 5, b + 5, a, 1, '#dff4ff')); }
    if (has('stun')) for (let i = 0; i < 3; i++) { const a = F * .4 + i * 2.1; X.art(X.PLUS, x + Math.cos(a) * w * .4, y - h - 1 + Math.sin(a) * 3, '#ffe96b'); }
    if (has('held')) for (let i = 0; i < 2; i++) { const q = (F / 11 + i / 2) % 1; X.ring(x, v.y, w * .6 * (1 - q) + 3, (w * .6 * (1 - q) + 3) * .32, '#b48cff'); }
    if (has('late') && F % 10 < 5) X.HIT.time.d(F % 10 / 40, x + w * .45, y - h * .8, .4);
    if (has('silence') && F % 12 < 8) for (let i = 0; i < 3; i++) X.dot(x + w * .3 + i * 4, y - h * .8, 2, '#e8edf6');
    if (has('taunt') || has('fury')) { if (F % 6 < 4) for (const d of [-4, 0, 4]) X.line(x + d, y - h - 1, x + d * 1.5, y - h - 5, '#ff7a59'); }
    if (has('fog') && ch(4)) { const a = rx(); paint(.8, q => X.disk(a + q * 6, y - h * .6 - q * 6, 5 * Math.sin(q * Math.PI), 3 * Math.sin(q * Math.PI), '#dfe9ee')); }
    if (has('regen') && ch(5)) { const a = rx(), b = y - Math.random() * h * .5; paint(.7, q => X.art(X.PLUS, a, b - q * 14, '#8ff5b0')); }
    if (v.ward > 0 && F % 3) { const n = 14; for (let i = 0; i < n; i++) if ((i + F) % 3) X.dot(x + Math.cos(i / n * 6.283) * (w * .55 + 3), cy + Math.sin(i / n * 6.283) * (h * .55 + 2), 1, '#dff1ff'); }
    if (has('veil') && !v.side && ch(14)) { const a = Math.random() * 6.3; P(x + Math.cos(a) * w * .5, y - Math.random() * h, 0, -14 - Math.random() * 10, ['#9a8cff', '#5c4bb0', '#d6ceff'][Math.random() * 3 | 0], .7, 2); }
  }
  function tether(list) { // цепь держит скованных вместе
    const l = list.filter(v => v.side && !v.down && v.a > .4 && v.st.includes('link')).sort((a, b) => a.x - b.x || a.y - b.y);
    l.forEach((v, i) => { const [x, y] = mid(v), w = v.spr.width * v.s * .5, sway = calm.matches ? 0 : Math.sin(T * 5 + i) * 1.5; X.chain(x - w, y + 3, x + w, y + 5, v.red, 3); if (i) { const [a, b] = mid(l[i - 1]); X.chain(a, b + 4, x, y + 4, v.red, 9 + sway); } });
  }
  // Телепорт: где сейчас стоит герой, который бьёт из-за спины
  function behind(t) { return [Math.min(W - 11, t.x + t.spr.width * t.s / 2 + 9), t.y + 2]; }
  function start(a) {
    cur = { ...a, t: 0, d: 0, done: false };
    if (a.sys) { sys(a.sys); cur = null; return; }
    const v = V.get(a.a); if (!v) { cur = null; return; }
    const pq = a.pet !== undefined && v.mob && v.mob[a.pet] && PS.get(v.u + ':' + a.pet + ':' + v.mob[a.pet].split('|')[0]); if (pq) pq.pl = 1; // ходит существо: выпад делает оно, а не хозяин
    const sk = a.ev.find(e => e.e === 'skill'), sw = a.ev.find(e => e.e === 'swing'), cs = a.ev.find(e => e.e === 'cast'), c = sk && sk.c;
    cur.v = v; cur.sk = sk; cur.els = sk ? [...new Set(sk.els || (sk.fx ? [sk.fx] : []))] : []; cur.w = sk ? sk.w : sw ? sw.w : cs ? 'cast' : 'none';
    cur.tg = [...new Set(a.ev.filter(e => e.e === 'hit' || e.e === 'miss').filter(e => !e.o || e.o === 'skill').map(e => e.d))].map(u => V.get(u)).filter(Boolean);
    // снаряды умения летят один за другим, каждое событие ждёт свой снаряд
    cur.shots = c ? a.ev.filter(e => e.e === 'shot') : []; if (c && (c.sky || cur.shots.length > 1 || cur.w !== 'melee')) cur.fly = 1; if (cur.fly) cur.w = 'cast';
    const n = cur.shots.length, gap = Math.min(.09, .7 / Math.max(1, n)); cur.d = Math.min(.95, .95 / spd()) * (1 + Math.max(0, n - 1) * gap * .7);
    if (c && !v.side && !calm.matches) cur.d = Math.max(cur.d, 1.05 / spd());
    cur.shots.forEach((e, i) => { e.go = .18 + i / Math.max(1, n) * .4; e.land = e.go + .26; });
    if (!v.side && !calm.matches && cur.tg.length && (c && c.blink || sw && sw.back)) { cur.blink = 1; cur.d *= 1.25; if (n < 2 && cur.fly && !c.sky && v.el !== 'aim') { cur.fly = 0; cur.w = 'melee'; } }
    if (c && c.echo && !calm.matches) for (let i = 1; i <= 2; i++) paint(cur.d, q => { const w = v.spr.width * v.s, h = v.spr.height * v.s; pg.globalAlpha = .5; pg.drawImage(Art.dye(v.spr, '#ff9ac0'), v.x - w / 2 - i * 11 * Math.sin(q * Math.PI), v.y - h, w, h); });
    a.ev.filter(e => e.e === 'dot' && e.i === undefined && e.d === a.a).forEach(e => { apply(e, v); e.ok = 1; });
    if (sk) { banner = { who: v, txt: sk.name, col: v.side ? '#ff9a8a' : '#ffe2a0', t: 0 }; const [x, y] = mid(v); for (let i = 0; i < 16; i++) { const q = i / 16 * 6.3, e = cur.els[i % (cur.els.length || 1)]; P(x + Math.cos(q) * 18, y + Math.sin(q) * 18, -Math.cos(q) * 44, -Math.sin(q) * 44, e ? D.ess[e].col : COL.strike, .35, 2.4); } Sound.fx(c && c.mend ? 'bless' : c && c.mana ? 'song' : 'charge'); if (c && c.pull) { const f = [...V.values()].filter(x => x.side && !x.down); if (f.length) fx.push({ vortex: 1, x: f.reduce((q, x) => q + x.x, 0) / f.length, y: f.reduce((q, x) => q + x.y, 0) / f.length - 14, t: 0, life: cur.d * .9 }); } }
    if (sk && sk.fx && !cur.tg.length) impact(v, [sk.fx], null);
    const r = Math.random; cur.arc = calm.matches ? 8 : 5 + r() * 8; cur.reach = .9 + r() * .15; cur.wind = .34 + r() * .1; cur.rot = (r() - .5) * .6; cur.big = .8 + r() * .6; cur.pit = v.boss ? .7 : v.s > 1.2 ? .85 : 1; if (!calm.matches && cur.w !== 'none') cur.d *= .82 + r() * .4;
    cur.hitAt = cur.w === 'none' ? .1 : cur.w === 'melee' ? cur.wind + .02 : .5;
    if (pq) { cur.d *= .5; cur.hitAt = .3; }
  }
  function launch(e) { // вид снаряда складывается из элементов умения
    const t = V.get(e.d); if (!t) return; const [b, c] = mid(t), [x, y] = mid(cur.v), sky = cur.sk.c.sky, mass = cur.sk.c.mass || 0, body = BODY.find(q => cur.els.includes(q)) || 'arcane';
    fx.push({ bolt: body, els: cur.els, x: sky ? b - 26 : x, y: sky ? -12 : y, x0: sky ? b - 26 : x, y0: sky ? -12 : y, x1: b, y1: c, s: (sky ? 1.1 : .75) * (1 + mass * .25), sky, t: 0, life: cur.d * .26 }); if (body === 'chains') { const red = cur.els.includes('blood'), by = cur.v; paint(cur.d * .5, q => { const e = Math.min(1, q * 1.9), [a, d] = mid(by); X.chain(a, d, a + (b - a) * e, d + (c - d) * e, red, 5 * (1 - q)); }); }
    Sound.fx(body === 'chains' ? 'chain' : body === 'blood' ? 'blood' : body === 'stone' || body === 'steel' ? 'thud' : body === 'aim' ? 'arrow' : 'zap');
  }
  function sys(e) {
    if (e.e === 'fields') { ground = e.l; return; }
    if (e.e === 'dot' || e.e === 'die' || e.e === 'st' || e.e === 'mobs') return apply(e);
    if (e.e === 'spawn' || e.e === 'reset' || e.e === 'win') { ground = []; for (const v of V.values()) { if (e.e === 'reset') v.mob = []; v.ward = 0; } }
    if (e.e === 'spawn' && (e.sky || '') !== sky) { sky = e.sky || ''; if (sky) { num.push({ x: W / 2, y: 62, txt: D.sky[sky].name, col: D.sky[sky].col, t: -.4, big: 1, slow: 1 }); Sound.fx(sky === 'rain' ? 'storm' : 'charge'); } }
    if (e.e === 'spawn') { [...V.values()].filter(v => v.side).forEach(v => V.delete(v.u)); const have = new Set([...V.keys()]); if (e.units.some(u => !have.has(u.u))) { V.clear(); addSide(e.units, 0); } addSide(e.foes, 1, true); if (e.foes.some(f => f.boss)) { shake = 3; Sound.fx('boss'); } }
    else if (e.e === 'reset' || e.e === 'wipe') { rebuild(false); if (e.e === 'wipe') { V.clear(); Sound.fx('lose'); } }
    else if (e.e === 'sync' || e.e === 'win') { const p = Game.party(z); if (p) p.units.forEach(u => { const v = V.get(u.u); if (v) { v.hp = u.hp; v.hpm = u.hpm; v.mp = u.mp; v.st = Object.keys(u.st); v.sd = { ...u.st }; v.ward = u.ward || 0; v.name = u.name; v.rank = heroRank(u); v.spr = heroPic(u); if (u.hp > 0 && v.down) { v.down = false; v.a = 1; } } }); if (e.e === 'win') Sound.fx('win'); }
    else if (e.e === 'loot') lootFx(e);
  }
  function lootFx(e) { const d = D.items[e.it]; num.push({ x: W / 2 + 20 + Math.random() * 60, y: 84, txt: `+${e.n} ${d.name}`, col: d.price >= 30 ? '#ffcf5c' : '#dfeadf', t: 0, small: 1 }); if (d.price >= 30) burst(W / 2 + 50, 96, '#ffcf5c', 20, 50); }
  const lag = e => (e.hop || 0) * .17 / Math.max(1, spd() * .7);
  function apply(e, by) {
    const v = V.get(e.d);
    if (e.e === 'loot') return lootFx(e);
    if (e.e === 'trick') { const q = V.get(e.a); if (q) { const [x, y] = mid(q); num.push({ x, y: y - 14, txt: e.name, col: '#ffb39a', t: -.2, small: 1 }); if (e.fx) paint(.5, u => X.nova(u, x, y, .8, D.ess[e.fx].col, '#fff')); } return; }
    if (e.e === 'more') { const q = V.get(e.a); if (q) number(q, 'Ещё раз!', '#7fd8ff'); return; }
    if (e.e === 'call') { const l = [...V.values()].filter(q => q.side), free = [[108, 124], [108, 184], [84, 108], [30, 184]].map(([a, b]) => [W / 2 + a, b]).find(([a, b]) => !l.some(q => !q.down && Math.hypot(q.x - a, q.y - b) < 26)) || [W / 2 + 100, 150]; addSide([e.unit], 1, true); const q = V.get(e.unit.u); q.x = q.x0 = Math.min(W - 14, free[0]); q.y = q.y0 = free[1]; smoke(q.x, q.y - 12, 8); return Sound.fx('blink'); }
    if (!v) return;
    if (e.e === 'hit') {
      if (e.o === 'pet' && e.pi === undefined) { const o = V.get(e.a); if (o) o.pl = 1; } // зверь делает выпад со своего места
      v.hp = e.hp; v.fl = 1; v.kb = (v.side ? 1 : -1) * (e.crit ? 7 : 4); number(v, e.v, e.hop ? '#a8e0ff' : e.crit ? '#ffcf5c' : v.side ? '#fff8ea' : '#ff8f80', e.crit, lag(e));
      if (cur && cur.els.length && v.side !== cur.v.side && e.o !== 'pet' && !(cur.seen ||= new Set()).has(v.u)) { cur.seen.add(v.u); impact(v, cur.els, cur.v, cur.v.side ? 1 : cur.v.rank); }
      if (e.aff && cur && !cur.told) { cur.told = 1; const [a, b] = mid(v); num.push({ x: a, y: b + 12, txt: e.aff > 0 ? 'слабое место!' : 'не берёт', col: e.aff > 0 ? '#ffe08a' : '#9fb0b4', t: -.05, small: 1 }); }
      if (e.luck) { const [a, b] = mid(v); num.push({ x: a, y: b - 18, txt: 'Удача!', col: '#ffc93c', t: 0, small: 1 }); Sound.fx('coin'); }
      const [x, y] = mid(v); burst(x, y, e.crit ? '#ffcf5c' : '#fff0d0', e.crit ? 14 : 6); if (e.crit) shake = Math.max(shake, 1.5);
      if (cur && cur.w === 'melee' && !e.o || e.o === 'counter' || cur && cur.sk && cur.w === 'melee') fx.push({ slash: 1, x, y, t: 0, rot: cur ? cur.rot : 0, big: cur ? cur.big : 1, life: .2, dir: v.side ? 1 : -1, col: e.crit ? '#ffcf5c' : cur && D.ess[cur.v.el] ? D.ess[cur.v.el].col : '#ffffff' });
      
      Sound.fx(e.crit ? 'crit' : e.o === 'pet' ? 'bite' : cur && cur.w === 'bolt' ? 'magic' : cur && cur.w === 'arrow' ? 'thud' : 'hit', cur ? cur.pit : 1);
    } else if (e.e === 'miss') { number(v, 'мимо', '#b9c9c6'); v.dg = 1; Sound.fx('miss'); }
    else if (e.e === 'heal') { v.hp = e.hp; if (!e.mute) { number(v, '+' + e.v, '#8ff5b0'); const [x, y] = mid(v); for (let i = 0; i < 8; i++) P(x + Math.random() * 14 - 7, y + 8, 0, -20 - Math.random() * 25, '#7df0a5', .6, 2); Sound.fx('heal'); } }
    else if (e.e === 'dot') { if (e.from) { const q = V.get(e.from); if (q) paint(.3, u => { const [a, b] = mid(q), [c, d] = mid(v); X.dot(a + (c - a) * u, b + (d - b) * u + 5, 4, v.red ? '#ff8a9a' : '#fff2cc'); }); } v.hp = e.hp; number(v, e.v, e.hop ? '#a8e0ff' : COL[e.id], 0, lag(e)); const [x, y] = mid(v); for (let i = 0; i < 6; i++) P(x + Math.random() * 12 - 6, y + 4, 0, -25 * Math.random(), COL[e.id], .5, 2); }
    else if (e.e === 'item') { const [x, y] = mid(v), d = D.items[e.id]; num.push({ x, y: y - 14, txt: d.name, col: '#ffe08a', t: -.1, small: 1 }); fx.push({ ring: 1, x, y, r: 16, col: '#ffcf5c', t: 0, life: .3 }); }
    else if (e.e === 'revive') { v.hp = e.hp; v.down = false; v.a = 1; const [x, y] = mid(v); number(v, 'Встаёт!', '#ffe08a', 1); for (let i = 0; i < 20; i++) P(x + Math.random() * 20 - 10, y + 12, 0, -30 - Math.random() * 40, '#ffe08a', .8, 2); Sound.fx('bless'); }
    else if (e.e === 'pay') { v.hp = e.hp; number(v, '−' + e.v, '#ff5a70'); const [x, y] = mid(v); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.3; P(x + Math.cos(a) * 20, y + Math.sin(a) * 20, -Math.cos(a) * 40, -Math.sin(a) * 40, '#e2425a', .45, 2.8); } Sound.fx('blood'); }
    else if (e.e === 'link') { for (const u of e.l) { const q = V.get(u); if (q) { q.red = e.red; if (!q.st.includes('link')) q.st.push('link'); } } Sound.fx('chain'); }
    else if (e.e === 'block') { if (!e.pet) number(v, 'щит', '#c9d8e2'); }
    else if (e.e === 'mobs') { const was = v.mob || [], now = e.mob || []; let hit = -1;
      for (let i = 0; i < was.length; i++) { const a = was[i].split('|'), b = (now[i] || '').split('|'); if (a[0] !== b[0]) { const q = PS.get(v.u + ':' + i + ':' + a[0]); if (q && now.length < was.length) smoke(q.x, q.y - 12, 6); break; } if (+b[1] < +a[1] && hit < 0) hit = i; }
      v.mob = now; const q = hit >= 0 && PS.get(v.u + ':' + hit + ':' + now[hit].split('|')[0]); if (q) { q.fl = 1; if (e.v) { num.push({ x: q.x + (Math.random() * 8 - 4), y: q.y - 24, txt: e.v, col: '#ff8f80', t: 0 }); if (num.length > 24) num.shift(); } } else if (e.v) number(v, e.v, '#ffb38a', 0, 0); }
    else if (e.e === 'ward') { v.ward = e.v; v.wm = e.v; const [x, y] = mid(v); fx.push({ ring: 1, x, y, r: 15, col: '#dfe9ee', t: 0, life: .4 }); }
    else if (e.e === 'react') { const q = D.react[e.k], [x, y] = mid(v); num.push({ x, y: y - 16, txt: q.name + '!', col: q.col, t: -.25, big: 1 }); fx.push({ ring: 1, x, y, r: e.k === 'boom' ? 34 : 20, col: q.col, t: 0, life: .45 }); burst(x, y, q.col, e.k === 'boom' ? 20 : 10, 60); shake = Math.max(shake, e.k === 'boom' ? 3 : 1.5); Sound.fx(e.k === 'shatter' ? 'crit' : e.k === 'arc' ? 'zap' : 'bossdie'); }
    else if (e.e === 'zap') { const q = V.get(e.a); if (q) { const [a, b] = mid(q), [c, d] = mid(v); fx.push({ arc: 1, x: a, y: b, x1: c, y1: d, col: '#a8e8ff', t: -lag(e), life: .5, seed: Math.random() * 99, hop: e.hop }); if (e.hop) { fx.push({ ring: 1, x: c, y: d, r: 13, col: '#bfe6ff', t: -lag(e) - .12, life: .3 }); if (e.hop === 1) Sound.fx('storm'); } } }
    else if (e.e === 'unst') { v.st = v.st.filter(q => q !== e.id); delete v.sd[e.id]; if (e.txt) { const [x, y] = mid(v); num.push({ x, y: y - 10, txt: e.txt, col: COL[e.id], t: -.1, small: 1 }); } }
    else if (e.e === 'st' && e.mute) { v.sd = { ...v.sd, [e.id]: { t: e.t, m: e.t } }; if (!v.st.includes(e.id)) v.st.push(e.id); }
    else if (e.e === 'st') { v.sd = { ...v.sd, [e.id]: { t: e.t, m: e.t } }; if (v.dial) v.dial[e.id] = 1; if (e.id === 'veil') { const [x, y] = mid(v); smoke(x, y, 6); Sound.fx('blink'); } if (e.id === 'held') { if (!v.st.includes('held')) v.st.push('held'); return; } if (v.st.includes(e.id)) return; v.st.push(e.id); const [x, y] = mid(v); num.push({ x, y: Math.min(188, v.y + 9) + (v.st.length % 3) * 6 - 6, txt: D.status[e.id].name.toLowerCase(), col: COL[e.id], t: -.15, small: 1 }); }
    else if (e.e === 'mana') { v.mp = e.mp; const [x, y] = mid(v); for (let i = 0; i < 6; i++) P(x + Math.random() * 14 - 7, y, 0, -26, '#ffd77a', .6, 2); }
    else if (e.e === 'die') { v.down = true; v.st = []; const [x, y] = mid(v); burst(x, y, v.side ? '#c9d2cc' : '#ff8f80', v.boss ? 50 : 14, v.boss ? 80 : 35); if (v.boss) shake = 4; Sound.fx(v.boss ? 'bossdie' : 'die'); }
    else if (e.e === 'flee') { v.run = 1; Sound.fx('miss'); }
  }
  function loop(now) {
    requestAnimationFrame(loop); if (now - last < 30) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now; if (!cv.clientWidth || document.hidden) return; T += dt;
    let guard = 0; while (!cur && acts.length && guard++ < 9) start(acts.shift());
    if (cur) {
      cur.t += dt; const q = cur.t / cur.d, v = cur.v; let lx = 0, ly = 0;
      if (!calm.matches) {
        if (cur.blink) { // исчез, возник за спиной, ударил, вернулся
          const sh = cur.shots.filter(e => q >= e.go - .1), t = cur.shots.length > 1 && sh.length ? V.get(sh[sh.length - 1].d) || cur.tg[0] : cur.tg[0], back = q > .8, at = q < .12 || back ? null : t;
          if (at !== cur.at) { const [a, b] = mid(v); smoke(a, b, 5); cur.at = at; if (at) { const [m, n] = behind(at); smoke(m, n - 14, 7); Sound.fx('blink'); } else if (back) smoke(v.x, v.y - 14, 6); }
          if (at) { const [m, n] = behind(at); lx = m - v.x - Math.max(0, Math.sin((q - .3) / .2 * Math.PI)) * (q > .3 && q < .5 ? 7 : 0); ly = n - v.y; }
        } else if (cur.w === 'melee' && cur.tg.length) { const t = cur.tg[0], many = cur.tg.length > 1, gx = (many ? W / 2 + (v.side ? -30 : 30) : t.x + (v.side ? 24 : -24)) - v.x, gy = (many ? 150 : t.y) - v.y; const w = cur.wind, e = q < w ? Math.pow(q / w, 2) : q < w + .15 ? 1 : Math.max(0, 1 - (q - w - .15) / (.85 - w)); lx = gx * e * cur.reach; ly = gy * e * cur.reach - Math.sin(Math.min(1, e) * Math.PI) * cur.arc; }
        else if (cur.w === 'arrow' || cur.w === 'bolt') { lx = (v.side ? 1 : -1) * (q < .25 ? q * 16 : Math.max(0, 4 - (q - .25) * 16)) * cur.big; ly = -Math.sin(Math.min(1, q * 2) * Math.PI) * Math.abs(cur.arc) * .2; }
        else if (cur.w === 'cast') { ly = -Math.sin(Math.min(1, q * 1.6) * Math.PI) * 5 * cur.big; lx = Math.sin(Math.min(1, q * 1.6) * Math.PI) * cur.rot * 3; }
      }
      v.ox = lx; v.oy = ly;
      if ((cur.w === 'arrow' || cur.w === 'bolt') && !cur.fly && !cur.shot && q > .2) { cur.shot = 1; Sound.fx(cur.w === 'arrow' ? 'arrow' : 'zap'); const [x, y] = mid(v); cur.tg.forEach(t => { const [a, b] = mid(t); fx.push({ proj: cur.w, x, y, x0: x, y0: y, x1: a, y1: b, t: 0, life: cur.d * .3, col: v.side ? '#ff9ac0' : D.ess[v.el] ? D.ess[v.el].col : '#a8e8ff' }); }); }
      if (cur.fly) for (const e of cur.shots) if (!e.gone && q >= e.go) { e.gone = 1; launch(e); }
      const lands = i => { const e = cur.shots.find(x => x.i === i); return e ? e.land : cur.shots.length ? cur.shots[cur.shots.length - 1].land : cur.hitAt; };
      if (q >= Math.min(cur.hitAt, 1)) for (const e of cur.ev) if (!e.ok && e.e !== 'shot' && q >= Math.min(.97, cur.fly ? lands(e.i) : cur.hitAt)) { e.ok = 1; if (e.e === 'fields') ground = e.l; else apply(e, v); }
      if (q >= 1) { cur.ev.forEach(e => { if (!e.ok && e.e !== 'shot') { if (e.e === 'fields') ground = e.l; else apply(e, v); } }); v.ox = v.oy = 0; if (cur.end) { v.mp = cur.end.mp; v.mob = cur.end.mob || []; if (cur.end.ward !== undefined) v.ward = cur.end.ward; if (!v.down) { v.sd = cur.end.st; v.st = Object.keys(v.sd); } } cur = null; }
    }
    draw(dt);
  }
  function draw(dt) {
    g.setTransform(k, 0, 0, k, 0, 0); g.imageSmoothingEnabled = false;
    shake = Math.max(0, shake - dt * 16); if (shake && !calm.matches) g.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
    const here = Game.party(z), q = Math.max(.75, W / 440); g.drawImage(Art.bg(here && here.place ? 'p_' + here.place : z), (440 - W / q) / 2, 108 - 81 / q, W / q, H / q, 0, 0, W, H); ambient(); if (sky) skies(dt);
    // след на земле: пара пикселей под ногами каждого врага, не на полэкрана
    if (ground.length) for (const v of V.values()) if (v.side && !v.down && v.a > .5) ground.forEach((q, n) => { const c = COL[q]; for (let i = 0; i < 9; i++) { const a = i * .7 + n, t = calm.matches ? .5 : (T * .7 + i * .37) % 1; g.globalAlpha = .75 * (1 - t); g.fillStyle = c; g.fillRect(Math.round(v.x + Math.cos(a) * (9 + i % 3 * 4)), Math.round(v.y + Math.sin(a) * 4 - t * (q === 'burn' ? 9 : 4)), 2, 2); } g.globalAlpha = 1; });
    aimed(); const p = Game.party(z), list = [...V.values()].sort((a, b) => a.y + (a.oy || 0) - b.y - (b.oy || 0)); petSpots(dt);
    { const l = list.filter(v => v.side && !v.down && !v.run), f = l.filter(v => v.st.includes('held')), cx = f.reduce((q, v) => q + v.x0, 0) / (f.length || 1), cy = f.reduce((q, v) => q + v.y0, 0) / (f.length || 1), e = calm.matches ? 1 : Math.min(1, dt * 7); // притяжение сдвигает врагов в кучу
      for (const v of l) { const on = f.length > 1 && f.includes(v); v.x += ((on ? cx + (v.x0 - cx) * .5 : v.x0) - v.x) * e; v.y += ((on ? cy + (v.y0 - cy) * .62 : v.y0) - v.y) * e; v.lift += ((v.st.includes('held') ? .1 : 1) - v.lift) * e; } }
    if (buf.width !== Math.ceil(W) || buf.height !== H) { buf.width = Math.ceil(W); buf.height = H; } pg.clearRect(0, 0, buf.width, H); pg.imageSmoothingEnabled = false; pg.globalAlpha = 1;
    if (p && p.phase === 'rest') camp(); if (p && p.phase === 'event' && p.tale) meeting(p.tale);
    for (const v of list) {
      v.sh += (v.hp - v.sh) * Math.min(1, dt * 9); v.fl = Math.max(0, v.fl - dt * 6); v.kb = (v.kb || 0) * Math.max(0, 1 - dt * 10); v.dg = Math.max(0, (v.dg || 0) - dt * 4);
      if (v.run) { v.x += dt * 160; v.a = Math.max(0, v.a - dt); } else if (v.down) v.a = Math.max(v.side ? 0 : .35, v.a - dt * 2.5); else v.a = Math.min(1, v.a + dt * 4);
      if (v.a <= 0) continue;
      const w = v.spr.width * v.s, h = v.spr.height * v.s, walk = p && p.phase === 'walk' && !v.side, bob = calm.matches ? 0 : v.down ? 0 : walk ? Math.abs(Math.sin(T * 9 + v.ph)) * -3 : Math.sin(T * 2.6 + v.ph) * .9 - .9, fly = v.fly ? (-14 + (calm.matches ? 0 : Math.sin(T * 5 + v.ph) * 2)) * v.lift : 0;
      const veil = !v.side && v.st.includes('veil') && !(cur && cur.v === v), flip = cur && cur.v === v && cur.at; v.vis += ((veil ? .34 : 1) - v.vis) * Math.min(1, dt * 8);
      const x = v.x + v.ox + v.kb + (v.dg ? (v.side ? 8 : -8) * Math.sin(v.dg * 3) : 0) + (v.side && v.a < 1 && !v.down && !v.run ? (1 - v.a) * 20 : 0), y = v.y + v.oy;
      g.globalAlpha = v.a * .35; g.fillStyle = '#081012'; g.beginPath(); g.ellipse(x, v.y + v.oy * (flip ? 1 : .2), w * .36, 3 * v.s, 0, 0, 7); g.fill(); g.globalAlpha = v.a * v.vis;
      g.save(); g.translate(x, y + fly + bob); if (v.down && !v.side) g.rotate(-1.4);
      if (flip) g.scale(-1, 1);
      if (veil && !calm.matches) { g.globalAlpha = .3 * v.a; const o = Math.sin(T * 5 + v.ph) * 2.5; g.drawImage(Art.dye(v.spr, '#8f7dff'), -w / 2 - o, -h, w, h); g.drawImage(Art.dye(v.spr, '#4a3a9a'), -w / 2 + o, -h, w, h); g.globalAlpha = v.a * v.vis; }
      if (aimS.has(v.u)) { const o = Art.dye(v.spr, '#ffcf5c'); g.globalAlpha = calm.matches ? .9 : .7 + Math.sin(T * 6) * .3; for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) g.drawImage(o, -w / 2 + dx, -h + dy, w, h); g.globalAlpha = v.a * v.vis; }
      g.drawImage(v.spr, -w / 2, -h, w, h); for (const k of ['chill', 'poison']) if (v.st.includes(k)) { g.globalAlpha = .34 * v.a; g.drawImage(Art.dye(v.spr, k === 'chill' ? '#6fd0ff' : '#7fd02a'), -w / 2, -h, w, h); g.globalAlpha = v.a * v.vis; break; } if (v.fl > 0) { g.globalAlpha = v.fl * .85 * v.a; g.drawImage(Art.flash(v.spr), -w / 2, -h, w, h); }
      g.restore(); g.globalAlpha = 1; if (!v.down) marks(v, x, y + fly, w, h, dt);
      v.mobAt = []; if (!v.down) for (const t of v.pets || []) { const m = t.k, q = t.q, air = AIR.includes(m), twin = m === 'm_twin', img = twin ? v.spr : Art.fxOf(m), ms = twin ? v.s : (m === 'ghost' ? .9 : 1) * formS * formB, lg = Math.max(v.pl || 0, q.pl || 0), mw = img.width * ms, mh = img.height * ms; // двойник выглядит как хозяин
        const px = q.x + (lg ? Math.sin(lg * Math.PI) * 12 : 0), py = q.y - (air ? 10 : 0), mb = calm.matches ? 0 : Math.sin(T * (air ? 5 : 2.6) + q.x) * (air ? 2 : .9);
        g.globalAlpha = q.a * .35; g.fillStyle = '#081012'; g.beginPath(); g.ellipse(px, q.y, mw * .34, 2.6, 0, 0, 7); g.fill();
        g.save(); g.translate(px, py + mb); if (!twin) g.scale(-1, 1); g.globalAlpha = q.a * (m === 'ghost' ? .8 : twin ? .8 : 1); g.drawImage(img, -mw / 2, -mh, mw, mh); if (twin) { g.globalAlpha = q.a * .3; g.drawImage(Art.dye(img, '#8fd0ff'), -mw / 2, -mh, mw, mh); } if (q.fl > 0) { g.globalAlpha = q.fl * .85 * q.a; g.drawImage(Art.flash(img), -mw / 2, -mh, mw, mh); } g.restore(); g.globalAlpha = 1;
        t.lx = px; t.top = py - mh; v.mobAt.push([px, py - mh / 2, Math.max(11, mw / 2), Math.max(11, mh / 2)]); }
      v.top = y + fly - h; v.lx = x;
    }
    tether(list); paintAll(dt);
    for (const f of fx) {
      if (f.fn) continue; f.t += dt; const q = f.t / f.life; if (q < 0) continue;
      if (f.proj) { const e = Math.min(1, q); f.x = f.x0 + (f.x1 - f.x0) * e; f.y = f.y0 + (f.y1 - f.y0) * e - Math.sin(e * Math.PI) * (f.proj === 'arrow' ? 10 : 3); const d = f.x1 > f.x0 ? 1 : -1; if (f.proj === 'arrow') { X.line(f.x - 5 * d, f.y, f.x + 3 * d, f.y, '#f0e4c4'); X.dot(f.x + 4 * d, f.y, 2, '#fff'); X.dot(f.x - 6 * d, f.y, 3, '#ff7a59'); } else { X.disk(f.x, f.y, 3, 3, f.col); X.dot(f.x, f.y, 2, '#fff'); if (Math.random() < .5) P(f.x, f.y, 0, 0, f.col, .25, 2); } }
      else if (f.bolt) { const e = Math.min(1, q); f.x = f.x0 + (f.x1 - f.x0) * e; f.y = f.y0 + (f.y1 - f.y0) * (f.sky ? e * e : e) - (f.sky ? 0 : Math.sin(e * Math.PI) * 8); if (f.bolt === 'shadow') { X.disk(f.x, f.y, 6 * f.s, 6 * f.s, '#5a48b8'); X.disk(f.x, f.y, 4 * f.s, 4 * f.s, '#17122e'); } else X.put(f.bolt, f.x, f.y, f.s, 1, f.bolt === 'stone' ? T * 9 : 0, f.bolt === 'many');
        for (const c of f.els) if (Math.random() < .4) P(f.x + Math.random() * 6 - 3, f.y + Math.random() * 6 - 3, 0, f.sky ? -20 : 0, D.ess[c].col, .3, 2); }
      else if (f.vortex) { const s = Math.sin(Math.min(1, q) * Math.PI); for (let i = 0; i < 3; i++) X.ring(f.x, f.y + 14, (30 - i * 9 - (T * 20 % 9)) * s, (10 - i * 3 - (T * 20 % 9) / 3) * s, i % 2 ? '#e6c8ff' : '#8a5cff'); }
      else if (f.ring) X.ring(f.x, f.y, f.r * Math.sqrt(q), f.r * Math.sqrt(q) * .7, f.col, q < .4 ? 2 : 1);
      else if (f.arc) { const n = Math.floor(f.t * 14); if (f.hop) { const u = Math.min(1, q * 2.4), a = f.x + (f.x1 - f.x) * u, b = f.y + (f.y1 - f.y) * u; X.zig(f.x, f.y, a, b, f.seed + n, 5, '#2f7fe0'); X.zig(f.x, f.y, a, b, f.seed + n, 3, '#8fd0ff'); X.zig(f.x, f.y, a, b, f.seed + n, 1, '#fff'); if (u < 1) X.disk(a, b, 4, 4, '#fff'); continue; } X.zig(f.x, f.y, f.x1, f.y1, f.seed + n, 3, '#4aa8f0'); X.zig(f.x, f.y, f.x1, f.y1, f.seed + n, 1, '#fff'); }
      else if (f.slash) { const up = 0, a0 = (f.dir > 0 ? -1.1 : 2) + (f.rot || 0), n = 9, R = 14 * (f.big || 1); for (let i = 0; i < n; i++) { const z = q * 1.6 - i / n * .6; if (z < 0 || z > 1) continue; const a = a0 + (up ? n - i : i) / n * 2; X.dot(f.x - f.dir * 6 + Math.cos(a) * R, f.y + Math.sin(a) * R, 3 * (1 - z) + 1, z < .5 ? '#fff' : f.col); } }
      else { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += f.gr * dt; X.dot(f.x, f.y, q > .65 ? 1 : f.s, f.col); }
    }
    g.drawImage(buf, 0, 0); labels(list, dt);
    fx = fx.filter(f => f.t < f.life);
    darkness(p);
    g.textAlign = 'center'; g.lineJoin = 'round';
    for (const n of num) { n.t += dt * (n.slow ? .55 : Math.max(1, spd() * .6)); const s = n.big ? 13 : n.small ? 7 : 10, y = n.y - 20 * (1 - Math.pow(1 - Math.min(1, n.t), 2)); g.globalAlpha = Math.max(0, Math.min(1, (1 - n.t) * 2.5)); if (n.el) { const im = Art.node8(n.el); g.drawImage(im, n.x - 7, y - 24, 14, 14 * im.height / im.width); } text(n.txt, n.x, y, s * (n.big ? 1 + Math.max(0, .2 - n.t) * 2 : 1), n.col); }
    g.globalAlpha = 1; num = num.filter(n => n.t < 1);
    if (banner) { banner.t += dt * spd(); if (banner.t > 1.3) banner = null; else { g.globalAlpha = Math.min(1, (1.3 - banner.t) * 3); text(banner.txt, W / 2, 62, 12, banner.col); g.globalAlpha = 1; } }
    if (!p || !p.ids.length) { g.fillStyle = 'rgba(8,18,20,.55)'; g.fillRect(-9, -9, W + 18, H + 18); text('Здесь пока никого', W / 2, 100, 12, '#eef3e6'); }
  }
  function dials(v, x, y, dt) { // состояния: значок и дуга вокруг него, которая тает вместе со сроком
    const l = [...v.st.filter(k => D.status[k]), ...(v.ward > 0 ? ['ward'] : [])], n = Math.min(l.length, l.length > 4 ? 3 : 4), more = l.length - n, step = 14.5, d = v.dial || (v.dial = {});
    for (const k in d) if (!l.includes(k)) delete d[k];
    const w = (n + (more ? 1 : 0)) * step, x0 = Math.max(1, Math.min(W - w - 1, x - w / 2)) + step / 2;
    for (let i = 0; i < n; i++) { const k = l[i], q = v.sd && v.sd[k], to = k === 'ward' ? v.ward / Math.max(v.wm || 0, v.ward) : q ? Math.max(0, q.t / (q.m || q.t || 1)) : 1; if (!(k in d)) d[k] = 1; d[k] += (to - d[k]) * (calm.matches ? 1 : Math.min(1, dt * 3));
      const a = x0 + i * step, good = D.status[k].good; g.fillStyle = good ? '#12302a' : '#1b1216'; g.beginPath(); g.arc(a, y, 7, 0, 7); g.fill();
      g.lineWidth = 1.7; g.strokeStyle = '#4a4a4e'; g.beginPath(); g.arc(a, y, 6.2, 0, 7); g.stroke(); g.strokeStyle = D.status[k].col; g.beginPath(); g.arc(a, y, 6.2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * d[k]); g.stroke();
      g.drawImage(Art.sign(k), a - 4, y - 4, 8, 8); }
    if (more) text('+' + more, x0 + n * step, y + 3, 7, '#eef3e6');
  }
  function labels(list, dt) { // имя, здоровье числом, мана и состояния над каждым бойцом
    for (const v of list) {
      if (v.down || v.run || v.a < .5) continue;
      const bw = v.boss ? 78 : 38, fs = v.boss ? 9 : 7; g.font = `700 ${fs * 1.25}px "Handjet", sans-serif`;
      const half = Math.max(bw, g.measureText(v.name).width) / 2 + 2, x = Math.max(half, Math.min(W - half, v.lx)), y = Math.max((v.boss ? 18 : 16) + (v.st.length || v.ward > 0 ? 15 : 0), v.top - 2);
      const on = cur && cur.v === v; g.textAlign = 'center';
      text(v.name, x, y - 8.5, fs, on ? '#ffcf5c' : v.side ? '#ffc9bb' : '#eaf6ec');
      g.fillStyle = '#0d1518'; g.fillRect(x - bw / 2 - 1, y - 7.5, bw + 2, 8); g.fillStyle = v.side ? '#c4452f' : '#2f8f5b'; g.fillRect(x - bw / 2, y - 6.5, bw * cl(v.sh / v.hpm), 6);
      if (v.ward > 0) { g.fillStyle = '#dfe9ee'; g.fillRect(x - bw / 2, y - 6.5, bw * Math.min(1, v.ward / v.hpm), 1.6); }
      if (!v.side || v.mana) { g.fillStyle = '#0d1518'; g.fillRect(x - bw / 2 - 1, y, bw + 2, 2.5); g.fillStyle = v.side ? '#c58bff' : '#8fc8ff'; g.fillRect(x - bw / 2, y, bw * Math.min(1, v.mp / (v.cost || 50)), 1.5); }
      g.font = '700 8px "Handjet", sans-serif'; g.fillStyle = '#fff'; g.fillText(`${Math.max(0, Math.round(v.hp))}/${v.hpm}`, x, y - 1.2);
      if (v.st.length || v.ward > 0) dials(v, x, y - (v.boss ? 24 : 22), dt);
    }
    for (const v of list) if (!v.side && !v.down && v.a >= .5) for (const t of v.pets || []) { if (t.q.a < .5 || t.lx === undefined) continue; // существо подписано как боец: имя, полоса, числа
      const bw = 30, name = petName(t.k); g.font = '700 7.5px "Handjet", sans-serif'; const half = Math.max(bw, g.measureText(name).width) / 2 + 2, x = Math.max(half, Math.min(W - half, t.lx)), y = Math.max(16, t.top - 2); g.textAlign = 'center';
      if (formN > 10) { g.fillStyle = '#0d1518'; g.fillRect(x - 11, y - 4, 22, 4); g.fillStyle = '#2f8f5b'; g.fillRect(x - 10, y - 3, 20 * cl(t.pc / 100), 2); continue; }
      if (formN > 6) { text(name, x, y - 4.5, 6, '#cfe8d6'); g.fillStyle = '#0d1518'; g.fillRect(x - 13, y - 4, 26, 4); g.fillStyle = '#2f8f5b'; g.fillRect(x - 12, y - 3, 24 * cl(t.pc / 100), 2); continue; } // трое и больше: имя и тонкая полоса, числа в карточке существа
      text(name, x, y - 8.5, 6, '#cfe8d6'); g.fillStyle = '#0d1518'; g.fillRect(x - bw / 2 - 1, y - 7.5, bw + 2, 8); g.fillStyle = '#2f8f5b'; g.fillRect(x - bw / 2, y - 6.5, bw * cl(t.pc / 100), 6);
      if (t.hp !== null) { g.font = '700 7px "Handjet", sans-serif'; g.fillStyle = '#fff'; g.fillText(`${t.hp}/${t.hpm}`, x, y - 1.2); } }
  }
  function text(t, x, y, s, col) { g.font = `700 ${s * 1.25}px "Handjet", sans-serif`; g.lineWidth = s * .28; g.strokeStyle = '#0d1518'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); }
  function skies(dt) { // дождь косыми штрихами и круги на земле, жара маревом
    if (here0()) return; const still = calm.matches;
    if (sky === 'rain') { g.fillStyle = 'rgba(16,34,62,.34)'; g.fillRect(0, 0, W, H); g.fillStyle = '#b4d6ff';
      for (let i = 0; i < 46; i++) { const a = (i * 71.3 + (still ? 0 : T * 60)) % (W + 30) - 15, y = (i * 43.7 + (still ? 0 : T * (250 + i % 5 * 30))) % H; g.globalAlpha = .28 + i % 3 * .1; g.fillRect(Math.round(a), Math.round(y), 1, 7); g.fillRect(Math.round(a) - 1, Math.round(y) + 5, 1, 3); }
      for (let i = 0; i < 12; i++) { const t = still ? .4 : (T * 1.6 + i * .37) % 1, a = (i * 97.1 + Math.floor(T * 1.6 + i * .37) * 53) % W, y = 100 + (i * 31.7 + Math.floor(T * 1.6 + i * .37) * 17) % 86; g.globalAlpha = .5 * (1 - t); g.fillRect(Math.round(a - 2 - t * 4), Math.round(y), 2, 1); g.fillRect(Math.round(a + 1 + t * 4), Math.round(y), 2, 1); }
      drip -= dt; if (drip <= 0) { drip = 1.1; Sound.fx('rain'); }
    } else { g.globalAlpha = still ? .2 : .2 + Math.sin(T * 1.3) * .03; const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#ffb02e'); s.addColorStop(1, '#ff5a1e'); g.fillStyle = s; g.fillRect(0, 0, W, H);
      g.globalAlpha = .9; g.fillStyle = '#fff2b0'; g.beginPath(); g.arc(W - 34, 24, 10, 0, 7); g.fill(); g.globalAlpha = .28; g.beginPath(); g.arc(W - 34, 24, 15 + (still ? 0 : Math.sin(T * 2) * 1.5), 0, 7); g.fill();
      g.fillStyle = '#fff0c8'; for (let i = 0; i < 14; i++) { const t = still ? .5 : (T * .35 + i * .19) % 1, a = (i * 61.7) % W + (still ? 0 : Math.sin(T * 2.4 + i) * 5); g.globalAlpha = .3 * Math.sin(t * Math.PI); g.fillRect(Math.round(a), Math.round(180 - t * 80), 8, 1); g.fillRect(Math.round(a) + 3, Math.round(183 - t * 80), 8, 1); } }
    g.globalAlpha = 1;
  }
  const here0 = () => { const p = Game.party(z); return !p || p.place || p.phase === 'rest'; };
  function meeting(t) { // тот, кого встретили в пути, и знак вопроса над ним
    const o = Game.story(t.id); if (!o) return; const c = Art.pic(o.art), s = c.width > 34 ? 1.6 : 2.2, w = c.width * s, h = c.height * s, x = W / 2 + 62, b = calm.matches ? 0 : Math.sin(T * 2.2) * 1.5;
    g.globalAlpha = .3; g.fillStyle = '#000'; g.beginPath(); g.ellipse(x, 172, w * .42, 5, 0, 0, 7); g.fill(); g.globalAlpha = 1; g.drawImage(c, Math.round(x - w / 2), Math.round(172 - h + b), w, h);
    if (!t.res) { g.font = '600 24px Handjet, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#17121c'; g.fillText('?', x + 1.5, 166 - h + b * 2); g.fillStyle = '#ffcf5c'; g.fillText('?', x, 164.5 - h + b * 2); }
  }
  function camp() { const f = calm.matches ? 0 : Math.sin(T * 12) * 1.5, x = W / 2; g.fillStyle = '#5a3a28'; g.fillRect(x - 11, 152, 22, 3); g.fillRect(x - 7, 149, 14, 3); g.fillStyle = '#ff7a3d'; g.fillRect(x - 5, 137 - f, 10, 13 + f); g.fillStyle = '#ffd27a'; g.fillRect(x - 2, 141 + f, 4, 9 - f); text('Привал', x, 128, 10, '#ffe2a0'); if (Math.random() < .2) P(x, 136, Math.random() * 10 - 5, -26, '#ffb060', .9, 1.5); }
  function ambient() { // живые мелочи на фоне
    if (calm.matches) return;
    for (let i = 0; i < 12; i++) { const s = i * 57.3; if (z === 'forest') { g.globalAlpha = .4 + .5 * Math.sin(T * 2 + s); if (g.globalAlpha > .3) { g.fillStyle = '#f6ffb0'; g.fillRect((s * 7 + Math.sin(T * .5 + s) * 16) % W, 58 + (s * 3) % 70 + Math.cos(T * .7 + s) * 6, 1.5, 1.5); } }
      else if (z === 'salt') { g.globalAlpha = .6; g.fillStyle = '#fff4ec'; g.fillRect((s * 9 + T * (22 + i * 3)) % (W + 10) - 5, 74 + (s * 5) % 70, 5, .8); }
      else if (z === 'crypt') { g.globalAlpha = .45; g.fillStyle = '#8fd8d8'; const y = (s * 4 + T * 55) % H; g.fillRect((s * 11) % W, y, .8, 4); }
      else { g.globalAlpha = .7; g.fillStyle = '#ffb060'; g.fillRect((s * 7 + Math.sin(T + s) * 8) % W, H - (s * 3 + T * 16) % H, 1.5, 1.5); } }
    g.globalAlpha = 1;
  }
  function darkness(p) { // тьма рассеивается светом отряда
    if (!D.zones[z].dark) return; const d = p && p.units.length ? Game.dark(p) : D.zones[z].dark, key = z + d;
    if (key !== shadeKey) { shadeKey = key; shade = Art.mk(W, H); const q = shade.getContext('2d'), x = W / 2 - 50, r = q.createRadialGradient(x, 140, 20 + (40 - d), x + 14, 136, 160 + (40 - d) * 3); r.addColorStop(0, 'rgba(6,12,20,0)'); r.addColorStop(1, `rgba(6,12,20,${Math.min(.8, d * .02)})`); q.fillStyle = r; q.fillRect(0, 0, W, H); }
    g.drawImage(shade, 0, 0);
  }
  let aim = () => [], aimS = new Set(); const aimed = () => aimS = new Set(aim().map(u => u.u)); // кого сейчас можно выбрать целью расходника: их обводит золотом
  function target(px, py) { // подходящая цель под пальцем, остальные не мешают
    const r = cv.getBoundingClientRect(), x = (px - r.left) * cv.width / r.width / k, y = (py - r.top) * cv.height / r.height / k, mid = v => Math.hypot(v.x - x, v.y - v.spr.height * v.s / 2 - y);
    aimed(); return [...V.values()].filter(v => aimS.has(v.u) && Math.abs(x - v.x) < Math.max(26, v.spr.width * v.s / 2 + 4) && y > v.y - v.spr.height * v.s - 30 && y < v.y + 14).sort((a, b) => mid(a) - mid(b))[0] || null;
  }
  function hit(px, py) { // кто под пальцем: { hero }, { foe } или { skill } по надписи с названием умения
    const r = cv.getBoundingClientRect(), x = (px - r.left) * cv.width / r.width / k, y = (py - r.top) * cv.height / r.height / k;
    if (banner && Math.abs(y - 58) < 12 && Math.abs(x - W / 2) < 60) return { skill: banner.who.side ? `f:${banner.who.key}:${Math.max(0, D.enemies[banner.who.key].skills.findIndex(q => q.name === banner.txt))}` : banner.who.id };
    for (const v of V.values()) if (!v.side && v.mobAt) for (let i = 0; i < v.mobAt.length; i++) { const [mx, my, rw, rh] = v.mobAt[i]; if (Math.abs(x - mx) <= rw && Math.abs(y - my) <= rh + 2) return { pet: v.id + ':' + i }; }
    const l = [...V.values()].filter(v => v.a > .2 && Math.abs(x - v.x) < 24 && y > v.y - v.spr.height * v.s - (v.st.length || v.ward > 0 ? 42 : 26) && y < v.y + 10).sort((a, b) => Math.hypot(a.x - x, a.y - 20 - y) - Math.hypot(b.x - x, b.y - 20 - y))[0];
    return l ? l.side ? { foe: l.key + ':' + l.u } : { hero: l.id } : null;
  }
  return { init, renew, show, feed, fit, hit, target, setAim: f => aim = f, get aiming() { return aimed().size > 0; }, get zone() { return z; }, get busy() { return !!(cur && cur.sk); }, get skips() { return skips; } };
})();

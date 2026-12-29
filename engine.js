// Правила игры без интерфейса. Работает и в браузере, и в node для проверки баланса.
const Game = (() => {
  const R = Math.random, ri = (a, b) => a + Math.floor(R() * (b - a + 1)), pick = a => a[Math.floor(R() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const CAPS = [0, 5, 10, 15, 60], ACT = 1.1, WALK = 1.6, REST = 10, CHEST = 600;
  let s, watch = null, quiet = false, uid = 1;
  const bus = []; // сообщения для интерфейса: {k, ...}
  const say = (k, o) => { if (!quiet) bus.push({ k, ...o }); };
  // Что когда появляется. Новичок видит поход, героев, кузню, склад, таверну и заказы; остальное приходит, когда пригодится
  const GATES = { mix: () => false, quests: s => s.tot.waves >= 6 || s.tot.time >= 120, map: s => s.tot.waves >= 9 || s.tot.time >= 180, shop: s => s.tot.time >= 900 || Object.keys(s.zones).length > 1, dreams: s => s.tot.time >= 1500 };
  const gate = k => !!s.fl['g_' + k];
  // Лавка редкостей: шесть случайных товаров, меняются раз в пять минут игры
  function restock() {
    const zs = Object.keys(s.zones).filter(z => !D.zones[z].raid), tier = D.maxTier(s), l = [], pick = a => a[Math.floor(R() * a.length)], k = .8 + R() * .5;
    const mats = [...new Set(zs.flatMap(z => [...D.zones[z].forage, ...D.zones[z].pool.flatMap(x => D.enemies[x[0]].drops.map(q => q[0]))]))].filter(m => D.items[m].kind === 'mat' && !D.items[m].quest);
    for (let i = 0; i < 2; i++) { const m = pick(mats), n = 8 + Math.floor(R() * 20); if (!l.some(x => x.it === m)) l.push({ k: 'item', it: m, n, c: Math.ceil(D.items[m].price * n * 3.5 * k), was: D.items[m].price * n * 5 }); }
    const gear = Object.values(D.items).filter(x => x.kind === 'gear' && x.rec && !x.rare && !x.cursed && x.tier <= tier && x.tier >= tier - 1 && !Object.keys(x.rec).some(m => D.items[m].quest)); if (gear.length) { const g = pick(gear); l.push({ k: 'item', it: g.id, n: 1, c: Math.round(g.price * 2.6 * k) }); }
    
    if (R() < .45) { const cs = Object.values(D.items).filter(x => x.cursed && x.tier <= tier + 1); const c = pick(cs); l.push({ k: 'item', it: c.id, n: 1, c: Math.round(c.price * 2 * k) }); }
    const r = R(); if (r < .08) l.push({ k: 'item', it: 'uncurse', n: 1, c: 100000 * tier }); else if (r < .14) l.push({ k: 'item', it: 'revive', n: 1, c: 30000 * tier }); // цена растёт с землями: около десяти часов дохода за снятие проклятия else if (r < .45) l.push({ k: 'xp', n: 1, c: Math.round(300 * zs.length * zs.length * k) });
    while (l.length < 6) { const j = pick(['junk1', 'junk2', 'junk3']); if (l.some(x => x.it === j)) break; l.push({ k: 'item', it: j, n: 1, c: D.items[j].price * 6 }); }
    s.shop = { t: s.tot.time + 300, l, n: ((s.shop || {}).n || 0) + 1, seen: 0 };
  }
  function shopBuy(i) {
    const x = s.shop && s.shop.l[i]; if (!x || x.sold) return false; if (s.coin < x.c) return false;
    if (x.k === 'item') { if (!add(x.it, x.n)) return false; } else if (x.k === 'xp') s.heroes.forEach(h => learn(h, need(h.lv) * .5));
    s.coin -= x.c; x.sold = 1; return true;
  }
  function gates() { if (gate('shop') && (!s.shop || s.tot.time >= s.shop.t)) restock(); for (const k in GATES) if (!gate(k) && GATES[k](s)) { s.fl['g_' + k] = 1; say('gate', { g: k }); } }

  const cls = h => D.jobOf(h.cls, h.laws || []), line = h => D.lines[h.ln];
  const title = h => cls(h).name === D.jobs[h.cls].name ? cls(h).name : `${cls(h).name}, ${D.jobs[h.cls].name.toLowerCase()}`; // архетип: класс и чем он ещё владеет
  // ранг: класс и по единице за каждый узел дерева. От ранга зависят сила и предел уровня
  const rank = h => 1 + (h.laws || []).length;
  const cap = h => CAPS[rank(h)];
  const need = l => Math.round(26 * Math.pow(l, 2.05) + 14);
  const promoCost = t => [0, 40, 400, 3000][t];

  // черты: goodOnly для первых героев, дальше бывают всякие. Великан приходит редко
  function rollTraits(ln, goodOnly) {
    const out = [], ok = t => { const q = D.traits[t]; return !out.includes(t) && !(q.only && !q.only.includes(ln)) && !(q.not && q.not.includes(ln)) && !D.apart.some(l => l.includes(t) && out.some(x => l.includes(x))); };
    const from = f => { const l = Object.keys(D.traits).filter(t => !D.traits[t].rare && f(D.traits[t]) && ok(t)); if (l.length) out.push(pick(l)); };
    if (goodOnly) { from(q => q.kind === 'good' && q.v < 2); return out; }
    if (R() < .09) out.push('giant');
    from(q => q.kind === 'good'); if (R() < .75) from(q => q.kind !== 'good'); if (R() < .4) from(() => true);
    return out;
  }
  const isF = n => /[ая]$/.test(n) && !['Лука', 'Савва', 'Кузьма'].includes(n);
  const newHero = (e, traits) => { const ln = D.ess[e].line, name = pick(D.names); return { id: s.nid++, name, f: isF(name) ? 1 : 0, ln, start: e, cls: e, laws: [], lv: 1, xp: 0, tr: traits || rollTraits(ln), eq: {}, aim: 'any', ch: pick(Object.keys(D.chars)), ok: {} }; };
  const BASE = D.jobStart;

  function fresh() {
    s = { v: 1, nid: 1, coin: 60, t: Date.now(), speed: 1, heroes: [], tavern: [], tavT: 0, wel: 0, lock: false, inv: { wood: 10, fiber: 10, copper: 6, pelt: 6 }, seen: {}, auto: {}, jobs: [], up: {}, parties: {}, zones: { forest: { best: 0, open: 1 } }, kills: {}, orders: [], ordT: 0, known: {}, sets: {}, teams: {}, soft: {}, combos: {}, keep: {}, evs: {}, fl: {}, diary: [], evT: 100, evN: 0, evLast: '', cnt: {}, qd: {}, qs: {}, letters: ['forest'], raidWins: 0, raidT: 0, tot: { waves: 0, crafts: 0, sold: 0, time: 0 }, opt: { music: .5, sfx: .7 } };
    for (const k in D.up) s.up[k] = 0;
    s.g = 2; s.heroes.push(Object.assign(newHero('warrior', ['brawn']), { ch: 'sunny' }));
    s.heroes.forEach(h => know(h.cls));
    Object.keys(s.inv).forEach(i => s.seen[i] = 1);
    fillOrders(); openQuests();
    return s;
  }
  // Первые товарищи: [элемент, черты, характер, после какой волны, или через сколько секунд]
  const FRIENDS = [['archer', ['swift'], 'dandy', 1, 25], ['cleric', ['kind'], 'lazy', 3, 75], ['mage', [], '', 5, 120], ['thief', ['nimble'], '', 7, 170]];
  function friends(all) {
    while (s.wel < FRIENDS.length && (all || s.tot.waves >= FRIENDS[s.wel][3] || s.tot.time >= FRIENDS[s.wel][4])) { const [e, tr, ch] = FRIENDS[s.wel++], h = newHero(e, tr); if (ch) h.ch = ch; s.tavern.push(h); say('friend', { name: h.name }); }
  }
  const know = c => { const f = !s.known[c]; s.known[c] = 1; return f; };
  const up = k => s.up[k] || 0;

  // ---------- характеристики ----------
  // Отряд mates влияет на героя: чужие черты (ally) и настроение. Без отряда считаются только свои черты
  const TR = h => h.tr.map(t => D.traits[t]).filter(Boolean);
  const spark = h => Math.max(0, -TR(h).reduce((a, t) => a + t.v, 0)) * .04; // неудачные черты возмещаются общей силой
  function mood(h, mates) { // настроение: число от −5 до 5 и причины
    const why = [], put = (n, text, line) => { if (n) why.push({ n, text, line }); };
    for (const m of mates) for (const t of TR(m)) if (t.mood) put(t.mood, `${m.name}: ${t.name.toLowerCase()}`, t.say && t.say[0]);
    for (const t of TR(h)) if (t.self) { const q = t.self(h, mates, power), [n, line] = Array.isArray(q) ? q : [q]; put(n, t.name, line); }
    for (const k in h.eq) { const it = h.eq[k]; if (temper(h).no.some(t => tagged(h, it, t)) && !loves(h, it) && !(h.ch === 'proud' && h.lv < 6)) put(-1, `Не нравится: ${D.items[it].name}`); }
    let v = clamp(why.reduce((a, x) => a + x.n, 0), -5, 5); if (TR(h).some(t => t.calm)) v = Math.max(0, v); return { v, why };
  }
  // законы бойца: класс, выученные законы, вещи и знамёна соседей, всё в одну сумму
  function laws(h, mates) {
    const o = {}, eat = m => { for (const k in m) o[k] = +((o[k] || 0) + m[k]).toFixed(4); }; const p = cls(h).pas; for (const k in p) if (D.lawKeys.has(k)) eat({ [k]: p[k] });
    for (const e of h.laws || []) eat(D.laws[e].law); for (const k in h.eq) { const d = D.items[h.eq[k]]; if (d) { eat(d.law); eat(d.lawAll); } }
    for (const m of mates || []) for (const k in m.eq) { const d = D.items[m.eq[k]]; if (d) eat(d.lawAll); } return o;
  }
  function stats(h, mates) {
    const c = cls(h), L = line(h), W = laws(h, mates), T = 1 + (rank(h) - 1) * .12, mul = {}, plus = {}, sp = 1 + spark(h);
    const eat = m => { if (!m) return; for (const k in m.mul) mul[k] = (mul[k] || 1) * m.mul[k]; for (const k in m.add) plus[k] = (plus[k] || 0) + m.add[k]; };
    TR(h).forEach(t => eat(t.m)); (c.nodes || []).forEach(n => eat(n.M)); const X = k => mul[k] || 1, A = k => plus[k] || 0;
    if (mates) { new Set(mates.flatMap(TR)).forEach(t => eat(t.ally)); mates.forEach(m => (cls(m).nodes || []).forEach(n => eat(n.ally))); const v = 1 + mood(h, mates).v * .04; mul.atk = X('atk') * v; mul.hp = X('hp') * v; }
    const b = L.base.map((v, i) => (v + L.grow[i] * (h.lv - 1)) * T * X(['con', 'dex', 'int'][i]));
    const g = { atk: 0, hp: 0, def: 0, mdef: 0, con: 0, dex: 0, int: 0, crit: 0, dodge: 0, light: 0, mana: 0, heal: 0, regen: 0, leech: 0, first: 0 };
    for (const k in h.eq) { const it = D.items[h.eq[k]]; if (it) { const m = loves(h, it.id) ? 1.1 : 1; for (const q in it.st) g[q] += it.st[q] * (it.st[q] >= 2 ? m : 1); } }
    const u = h.up || {}, uk = 1 + (h.lv - 1) * .08; g.light += (u.light || 0) * 2; // подарки из историй растут вместе с героем
    const con = b[0] + g.con + (u.con || 0) * uk, dex = b[1] + g.dex + (u.dex || 0) * uk, int = b[2] + g.int + (u.int || 0) * uk, p = c.pas;
    const neg = { int: int < 0, dex: dex < 0, con: con < 0, luck: g.crit + A('crit') <= -1 }, pos = v => Math.max(0, v), mainV = L.main === 2 && neg.int ? -int * .25 : pos([con, dex, int][L.main]), brute = (neg.int ? 1.5 : 1) * (neg.con ? 1.25 : 1);
    const hp = Math.max(10, Math.round((22 + pos(con) * 6.5 + g.hp) * (1 + up('drill') * .04) * X('hp') * sp * (neg.con ? .5 : 1))), def = L.def * T + g.def + A('def'), mdef = L.mdef * T + g.mdef, crit = neg.luck ? 0 : Math.max(0, .05 + pos(dex) * .003 + g.crit + (p.crit || 0) + (W.crit || 0) + A('crit'));
    return {
      con, dex: neg.dex ? -1 : dex, int, hp, neg, dr: neg.dex ? .25 : 0, atk: brute * ((mainV * .85 + g.atk) * (1 + up('arms') * .04) + (def + mdef) * (W.defatk || 0) + hp * (W.hpatk || 0)) * X('atk') * sp * (1 + (W.golden || 0) * String(Math.floor(s.coin)).length),
      def, mdef, crit, critMul: 1.6 + A('critMul') + Math.max(0, crit - .4) * (W.critover || 0), L: W,
      acc: A('acc'), dodge: neg.dex ? 0 : g.dodge + A('dodge') + (W.dodge || 0), mana: neg.int ? 0 : 10 + g.mana + (p.mana || 0) + A('mana') + (neg.con ? 5 : 0),
      threat: (p.threat || 1) * X('threat') * (neg.luck ? .5 : 1), light: g.light + (p.light || 0), heal: 1 + g.heal + A('heal'),
      regen: g.regen + A('regen'), leech: g.leech + (p.leech || 0), first: g.first || A('first') ? 1 : 0, flat: A('flat') * rank(h),
      ranged: L.ranged ? 1 : 0, magic: L.magic ? 1 : 0, owl: A('owl') ? 1 : 0, xp: X('xp'), coin: X('coin'),
    };
  }
  // умение героя: свойства класса, узлов дерева и особых вещей
  const skillOf = h => { const x = Object.values(h.eq).map(i => D.items[i] && D.items[i].mod).filter(Boolean); return D.skill(cls(h), [...x, ...(h.laws || [])], rank(h)); };
  const cnt = (k, n = 1) => { s.cnt[k] = (s.cnt[k] || 0) + n; };
  const LP = { critbleed: .5, critover: .05, manast: .05, dodgecrit: .08, spread: .1, over: .12, pack: .1, stack: .08, share: .3, repeat: 1, each: 1.2, split: .15, frost: .3, dotleech: .6, reflect: .3, dur: .05, healhit: .25, forever: .15, wardhit: .4, low: .3, guard: .5, twinhit: .8, kin: .3, bounce: .05, stay: .02 }; // примерная ценность свойств
  const power = h => { const a = stats(h), W = a.L, lw = 1 + Object.keys(W).reduce((q, k) => q + (LP[k] || 0) * W[k], 0) + links(h).on.length * .03; return Math.round((h.trick ? 1.08 : 1) * (a.atk * (1 + a.crit * (a.critMul - 1)) * 3 + a.hp * .5 + a.def + a.mdef) * (1 + a.dodge * .8 + a.regen * 2 + a.leech + (a.mana - 10) * .03 + (a.heal - 1) * .2 + Object.values(h.eq).reduce((q, i) => { const d = D.items[i]; return q + (d && d.mod ? .12 : 0) + (d && d.fx ? .05 + (d.lvl || 1) * .02 : 0); }, 0)) * lw + a.light); };
  // чужие умения: 'враг:номер'. Изучается после побед, за монеты
  const trickOf = t => { if (!t) return null; const [k, i] = t.split(':'), e = D.enemies[k]; return e && e.skills[+i] || null; };
  const trickNeed = k => D.enemies[k].place ? 1 : D.enemies[k].boss ? 2 : Object.values(D.zones).some(Z => Z.rare && Z.rare[0] === k) ? 5 : 20;
  const trickCost = k => { const e = D.enemies[k]; return { c: 8 * Math.round((e.boss ? 260 : 60) * (e.place ? 2 : 1 + D.zoneOrder.findIndex(z => { const Z = D.zones[z]; return Z.boss === k || Z.rare && Z.rare[0] === k || (Z.pool || []).some(x => x[0] === k) || (Z.stages || []).flat().includes(k); }))) }; };
  const canTrick = t => { const k = t.split(':')[0], c = trickCost(k); return (s.kills[k] || 0) >= trickNeed(k) && s.coin >= c.c; };
  function learnTrick(id, t) { const h = hero(id); if (!h || !trickOf(t) || !canTrick(t)) return false; const c = trickCost(t.split(':')[0]); s.coin -= c.c; h.trick = t; cnt('trick'); refresh(h); return true; }
  // какие свойства сборки у героя есть и что с чем складывается
  function traitsOf(h) { const c = skillOf(h).c, W = laws(h), o = new Set(Object.keys(W)); if (c.burn || c.poison || c.bleed || W.critbleed) o.add('dot'); if (c.chill) o.add('chill'); if (c.rage) o.add('rage'); if (c.luck) o.add('luck'); if (stats(h).regen || c.mend || c.drain) o.add('regen'); return o; }
  function links(h) { const t = traitsOf(h), on = [], near = []; for (const [a, b, name, text] of D.links) { const x = t.has(a), y = t.has(b); if (x && y) on.push({ name, text }); else if (x || y) near.push({ name, text, miss: x ? b : a }); } return { on, near }; }
  // ---------- характер ----------
  const tagged = (h, it, t) => t === 'cheap' ? D.items[it].tier === 1 : t === 'rich' ? D.items[it].tier >= 3 : t === 'any' ? (h.id * 7 + [...it].reduce((a, c) => a * 3 + c.charCodeAt(0), 0)) % 4 === 0 : (D.tags[it] || []).includes(t);
  const temper = h => D.chars[h.ch] || D.chars.sunny;
  const loves = (h, it) => temper(h).yes.some(t => tagged(h, it, t));
  const whim = (h, it) => !(h.ok && h.ok[D.baseId(it)]) && !(h.ch === 'proud' && h.lv < 6) && !loves(h, it) && temper(h).no.some(t => tagged(h, it, t)); // откажется ли герой
  const bribe = it => Math.max(5, Math.round(D.items[it].price * .4));
  function persuade(h, it, pay) { // уговоры: шанс растёт с каждой попыткой, монеты действуют сразу
    if (pay) { if (s.coin < bribe(it)) return false; s.coin -= bribe(it); }
    h.no = h.no || {}; h.no[it] = (h.no[it] || 0) + 1; if (!pay && R() > h.no[it] * .35) return false;
    h.ok = h.ok || {}; h.ok[D.baseId(it)] = 1; delete h.no[it]; cnt('talk'); return true;
  }

  // ---------- бой ----------
  const mates = (h, ids) => ids.filter(i => i !== h.id).map(hero).filter(Boolean);
  function heroUnit(h, ids) {
    const a = stats(h, mates(h, ids)), c = cls(h);
    return { u: uid++, side: 0, id: h.id, name: h.name, cls: h.cls, ln: h.ln, f: h.f, size: TR(h).reduce((q, t) => q * (t.size || 1), 1), hpm: a.hp, hp: a.hp, mp: 0, a, p: { ...c.pas, pet: (c.pas.pet || 0) + (a.L.pet || 0) }, sk: skillOf(h), cost: skillOf(h).c.cost || 50, trick: trickOf(h.trick), L: a.L, fx: fxOf(h), ward: 0, mob: [], st: {}, aim: h.aim, sworn: D.canSworn(h) ? h.foe : '' };
  }
  function foeUnit(key, m, z) {
    let e = D.enemies[key]; if (e.place) { const b = D.enemies[D.zones[z].boss]; e = { ...e, hp: b.hp * e.hp * 1.2, atk: b.atk * e.atk * 1.1, def: b.def * e.def, mdef: b.mdef * e.mdef, dex: b.dex + 4 }; } // хозяин тайного места равен боссу той земли, откуда пришли
    return { u: uid++, side: 1, key, name: e.name, hpm: Math.round(e.hp * m), hp: Math.round(e.hp * m), mp: 0, fly: e.fly, flee: e.flee, turns: 0, boss: e.boss, st: {}, sks: e.skills, L: {}, fx: 0,
      inv: e.inv, p: { onhit: e.onhit && [e.onhit], night: e.night }, ward: 0, a: { atk: e.atk * m, def: e.def, mdef: e.mdef, dex: e.dex, crit: .05, critMul: 1.5, acc: 0, dodge: 0, mana: e.boss ? 17 : e.skills && e.skills.some(q => !q.sky) ? 10 + Math.floor(R() * 4) : 0, threat: 1, light: 0, heal: 1, regen: e.regen || 0, first: e.first ? 1 : 0, leech: e.leech || 0, flat: 0, ranged: e.ranged, magic: e.magic } };
  }
  const P = z => s.parties[z], party = z => s.parties[z];
  const alive = a => a.filter(x => x.hp > 0);
  const ev = (p, o) => { if (p.z === watch && !quiet) bus.push({ k: 'fx', ...o }); };
  const log = (p, c, t) => { if (quiet) return; p.log.unshift([c, t]); if (p.log.length > 60) p.log.pop(); p.logN = (p.logN || 0) + 1; };

  function send(z, ids) {
    ids.forEach(id => { const o = where(id); if (o) recall(o, id); });
    const old = P(z);
    s.parties[z] = { z, ids: ids.slice(0, D.zones[z].size), wave: old ? done(old) : 0, chest: old ? old.chest : {}, coin: old ? old.coin : 0, buf: old && old.buf, next: old && old.next, rep: {}, repT: 0, log: [], units: [], foes: [], q: [], phase: 'walk', t: 0, dl: WALK };
    if (D.zones[z].raid) s.parties[z].wave = 0;
    muster(P(z)); log(P(z), 'sys', 'Отряд вышел в путь.');
    ev(P(z), { e: 'reset' });
  }
  const done = p => p.phase === 'fight' ? Math.max(0, p.wave - 1) : p.wave; // незаконченная волна не засчитывается
  const where = id => Object.keys(s.parties).find(z => P(z).ids.includes(id));
  function recall(z, id) {
    const p = P(z); if (!p) return;
    p.ids = id ? p.ids.filter(x => x !== id) : [];
    p.units = p.units.filter(x => p.ids.includes(x.id)); p.wave = done(p); p.foes = []; p.q = []; p.phase = 'walk'; p.t = 0; p.dl = WALK;
    if (!p.ids.length && !Object.keys(p.chest).length && !p.coin) delete s.parties[z];
    else { p.ids.forEach(i => refresh(hero(i))); ev(p, { e: 'reset' }); }
  }
  function muster(p) { p.units = p.ids.map(id => heroUnit(hero(id), p.ids)); }
  const hero = id => s.heroes.find(h => h.id === id);
  // после смены вещей или уровня обновляет бойца прямо в походе
  function refresh(h) {
    const z = where(h.id); if (!z) return;
    const x = P(z).units.find(q => q.id === h.id); if (!x) return;
    const f = x.hp / x.hpm, n = heroUnit(h, P(z).ids);
    Object.assign(x, { a: n.a, hpm: n.hpm, hp: Math.max(x.hp > 0 ? 1 : 0, Math.round(n.hpm * f)), p: n.p, sk: n.sk, trick: n.trick, L: n.L, fx: n.fx, size: n.size, cls: n.cls, ln: n.ln, aim: h.aim, name: h.name, sworn: D.canSworn(h) ? h.foe : '' });
    ev(P(z), { e: 'sync' });
  }

  const dark = p => p.place ? 0 : Math.max(0, Math.min(100, D.zones[p.z].dark + (p.dkx || 0)) - (p.lit || 0) - up('glow') * 3 - alive(p.units).reduce((a, x) => a + x.a.light, 0));

  function spawn(p) {
    const Z = D.zones[p.z]; p.wave++; p.dkx = 0;
    let keys = [];
    const nx = p.next; p.next = null; p.place = nx && nx.place;
    if (Z.raid) keys = Z.stages[p.wave - 1];
    else if (p.place) { keys = [D.places[p.place].boss]; }
    else if (nx && nx.foe) keys = [nx.foe];
    else if (p.wave % 10 === 0) keys = [Z.boss];
    else if (R() < Z.rare[1]) keys = [Z.rare[0]];
    else {
      const n = clamp(ri(1, 2) + (p.wave > 4 || p.z !== D.zoneOrder[0] ? 1 : 0) + (p.wave > 16 && R() < .5 ? 1 : 0), 1, p.ids.length + (p.ids.length > 1 ? 1 : 0)), tot = Z.pool.reduce((a, x) => a + x[1], 0);
      for (let i = 0; i < n; i++) { let r = R() * tot; keys.push(Z.pool.find(x => (r -= x[1]) < 0)[0]); }
    }
    const m = (Z.str || 1) * (Z.raid ? 1 : 1 + Math.min(p.wave, 40) * .008 + Math.max(0, p.wave - 40) * .03); // str: сила врагов этой земли. После 40-й волны растёт без конца: рекорд показывает, чего стоит сборка
    if (nx && nx.amb) keys.push(keys[0]);
    p.m = m; p.foes = keys.map(k => foeUnit(k, m, p.z)); p.phase = 'fight'; p.sky = skyFor(p, keys); p.q = []; p.round = 0; p.fell = 0; p.fields = []; p.units.forEach(x => { x.once = x.saved = x.opened = x.undy = x.angel = 0; trig(p, x, 'start', x); });
    ev(p, { e: 'spawn' });
    if (D.enemies[keys[0]].boss) log(p, 'boss', `${D.enemies[keys[0]].name} преграждает путь.`);
  }

  // ---------- погода, см. sky.js ----------
  function skyFor(p, keys) {
    if (p.place || p.wave < 3 || p.z === D.zoneOrder[0]) return ''; // в первой земле погоды нет: сначала надо освоиться
    const c = { rain: 0, heat: 0, ...D.skyZone[p.z] }; for (const k of new Set(keys)) if (D.skyFoe[k]) c[D.skyFoe[k][0]] += D.skyFoe[k][1];
    const x = R(), sky = x < c.rain ? 'rain' : x < c.rain + c.heat ? 'heat' : ''; if (sky && !s.fl['sky_' + sky] && p.z === watch && !quiet) { s.fl['sky_' + sky] = 1; say('sky', { sky }); } return sky;
  }
  function weather(p) { // в начале каждого круга
    const K = D.skyRule; for (const x of [...alive(p.units), ...alive(p.foes)]) if (p.sky === 'rain') { if (x.st.sun) cure(p, x, 'sun', 'остыл'); if (x.st.wet) x.st.wet.t = 2; else put(p, x, 'wet', 2, 1); } else if (p.sky === 'heat' && !x.st.sun && !x.st.wet && R() < K.stroke) put(p, x, 'sun', 4);
  }
  const put = (p, x, id, t, mute) => { x.st[id] = { t, m: t, v: 0 }; ev(p, { e: 'st', d: x.u, id, t, mute }); };
  function cure(p, x, id, txt) { delete x.st[id]; ev(p, { e: 'unst', d: x.u, id, txt }); }
  const isElec = o => !!(o.c && ((o.c.chain || 0) >= .4 || (o.c.shock || 0) >= .4) || o.fx === 'storm'), isFire = o => !!(o.c && (o.c.burn || 0) >= .4 || o.fx === 'fire');
  function leap(p, a, d, dm, i) { // заряд уходит по мокрым: каждый прыжок виден отдельно
    const l = alive(d.side ? p.foes : p.units).filter(x => x !== d && x.st.wet).sort(() => R() - .5).slice(0, D.skyRule.jumps); let from = d;
    l.forEach((x, q) => { const v = Math.max(1, Math.round(dm * D.skyRule.leap * Math.pow(.8, q))); if (x.hp <= 0) return; x.hp = Math.max(0, x.hp - v); tally(p, a, 'd', v); tally(p, x, 't', v);
      ev(p, { e: 'zap', a: from.u, d: x.u, i, hop: q + 1 }); ev(p, { e: 'dot', d: x.u, v, hp: x.hp, id: 'shock', i, hop: q + 1 }); from = x; if (x.hp <= 0) die(p, x, a); });
  }

  function order(p) {
    p.round++;
    const all = [...alive(p.units), ...alive(p.foes)].map(x => [x, x.a.dex * (.85 + R() * .3) * (!x.side && p.buf && p.buf.swift ? 1.35 : 1) + (p.round === 1 && x.a.first ? 1000 : 0)]);
    p.q = all.sort((a, b) => b[1] - a[1]).map(x => x[0].u);
  }

  function chance(p, a, d) { // шанс попасть
    if (d.st.held || d.st.link) return .98; if (a.st.veil) return .99;
    const dk = dark(p); let c = .94 - (d.a.dex - a.a.dex) * .008 + a.a.acc - d.a.dodge;
    if (a.side === 0) c += a.p.night ? dk * .004 : -dk * .006;
    if (a.st.fog) c -= .3;
    if (a.side) { const n = d.p.night; c += n ? -dk * .005 : dk * .002; }
    return clamp(c, .2, .99);
  }
  function hit(p, a, d, mul, o = {}) {
    if (d.hp <= 0) return 0;
    const magic = a.a.magic && !o.phys;
    if (!o.sure && R() > chance(p, a, d)) { log(p, a.side ? 'foe' : 'us', `${a.name} мажет по цели «${d.name}».`); ev(p, { e: 'miss', a: a.u, d: d.u, o: o.w, i: o.i }); if (d.L.dodgecrit) d.sure = 1; trig(p, d, 'dodge', a); return 0; }
    let dm = a.a.atk * mul * (.88 + R() * .24) * aimMul(a, d);
    const dk = dark(p); if (dk && (a.p.night || a.a.owl)) dm *= 1 + dk * .006 * (o.dark || 1);
    const L = a.L, sts = Object.keys(d.st).length; if (L.each && !a.side) dm *= 1 + L.each * sts; if (L.low) dm *= 1 + L.low * (1 - a.hp / a.hpm); if (L.frost && d.st.chill) dm *= 1 + L.frost; if (L.wardhit && a.ward > 0) dm += a.ward * L.wardhit * Math.min(1, mul);
    if (L.pack && o.w === 'pet') dm *= 1 + L.pack;
    const luck = o.c && o.w && !['pet', 'more'].includes(o.w) && o.c.luck && R() < o.c.luck; if (luck) { dm *= 2; if (d.side) p.coin += 1 + Math.floor(p.wave / 8); }
    const sure = a.sure; if (sure) a.sure = 0; const crit = sure || R() < a.a.crit + (o.crit || 0) + (a.st.veil ? .5 : 0) + (d.st.chill && o.c ? o.c.frail || 0 : 0); if (crit) dm *= a.a.critMul;
    if (d.fly && !d.st.held && !d.st.link && !a.a.ranged && !o.reach) dm *= .3;
    if (d.st.shock) dm *= 1.2; if (!a.side && a.sworn && d.key === a.sworn) dm *= 1.1; if (a.st.fury) dm *= 1.3; if (d.st.mark) dm *= 1.25; if (a.st.weak) dm *= .75; if (L.bigboss && d.boss) dm *= 1 + L.bigboss; if (L.lone && !a.side) dm *= 1 + L.lone * Math.max(0, 4 - alive(p.units).length); if (d.L.lone && !d.side) dm *= Math.max(.3, 1 - d.L.lone * .4 * Math.max(0, 4 - alive(p.units).length)); if (L.opener && !a.side && !a.opened) { a.opened = 1; dm *= L.opener; }
    const aff = d.side && a.sk ? affinity(d, a.sk.els, o.c && o.w ? 1 : .5) : 1; dm *= aff; { const b = p.buf || {}; if (!a.side && b.brave) dm *= 1.25; if (!a.side && b.curse) dm *= .8; if (!d.side && b.tough) dm *= .75; if (d.a.dr) dm *= 1 - d.a.dr; if (b.hurt) dm *= a.side ? 1.15 : .8; }
    const el = isElec(o), fire = isFire(o), wet = !!d.st.wet, sun = !!d.st.sun, main = o.w === 'skill'; if (el && wet) dm *= D.skyRule.elec; if (fire && wet) dm *= D.skyRule.soak; if (fire && sun) dm *= D.skyRule.sear; if (a.st.sun) dm *= D.skyRule.faint;
    const re = o.c ? reactions(p, a, d, o.c) : []; if (re.includes('shatter')) dm *= 1.6;
    if (main && el && wet) { re.push('flash'); if (!a.side) { cnt('flash'); cnt('arc'); } } if (main && fire && sun) { re.push('sear'); if (!a.side) cnt('sear'); }
    const df = (magic ? d.a.mdef : d.a.def) * (o.c && o.c.sunder && o.w ? 0 : 1); dm *= 70 / (70 + df);
    if (d.p.tough) dm *= 1 - d.p.tough;
    dm = Math.max(1, Math.round(dm - d.a.flat));
    const AN = d.side && d.key ? D.enemies[d.key].anti || '' : '', RU = d.side && d.key ? D.enemies[d.key].rule : '';
    if (d.inv) { ev(p, { e: 'block', d: d.u, i: o.i }); return 0; }
    if (RU === 'phase' && (Math.floor((d.turns || 0) / 2) % 2 ? magic : !magic)) dm = 1; if (RU === 'arms' && p.foes.some(x => x.hp > 0 && x !== d && !x.boss)) dm = Math.max(1, Math.round(dm * .2));
    if (AN.includes('hard')) dm = Math.min(dm, Math.ceil(d.hpm * .15)); if (RU === 'stone') dm = Math.min(dm, Math.ceil(d.hpm * .08));
    if (a.side && a.key && (D.enemies[a.key].anti || '').includes('drain') && !d.side && d.mp > 0) { d.mp = Math.max(0, d.mp - 15); ev(p, { e: 'mana', d: d.u, mp: d.mp }); }
    if (!d.side && !deep) { const g = p.units.find(x => x !== d && x.hp > 1 && x.L.guard); if (g) { const v = Math.min(g.hp - 1, Math.round(dm * Math.min(.5, g.L.guard))); if (v > 0) { dm -= v; raw(p, a, g, v, 'guard'); back(p, g, a, v); } } }
    if (d.st.late) d.st.late.v += Math.round(dm * .35);
    const full = dm;
    if (d.ward > 0) { const w = Math.min(d.ward, dm); d.ward -= w; dm -= w; if (!dm) { ev(p, { e: 'block', d: d.u, i: o.i }); back(p, d, a, full); return 1; } }
    if (!d.side && dm >= d.hp) { if (d.L.undying && !d.undy) { d.undy = 1; dm = d.hp - 1; } else if (!d.angel && p.units.some(x => x.hp > 0 && x.L.angel)) { d.angel = 1; dm = d.hp - 1; } }
    d.hp = Math.max(0, d.hp - dm);
    if (L.exec && d.side && !d.boss && d.hp > 0 && d.hp < d.hpm * L.exec) { dm += d.hp; d.hp = 0; }
    tally(p, a, 'd', dm); tally(p, d, 't', dm);
    log(p, a.side ? 'foe' : 'us', `${a.name}: ${o.w === 'pet' ? 'зверь бьёт' : o.w === 'counter' ? 'ответный удар' : 'удар'} по цели «${d.name}», ${dm}${crit ? ', крит!' : ''}`);
    ev(p, { e: 'hit', a: a.u, d: d.u, v: dm, crit, hp: d.hp, o: o.w, i: o.i, luck: luck ? 1 : 0, hop: o.hop, aff: aff > 1.05 ? 1 : aff < .95 ? -1 : 0 });
    for (const k of re) ev(p, { e: 'react', d: d.u, k, i: o.i });
    if (a.a.leech) heal(p, a, a, dm * a.a.leech, 1);
    if (a.side && a.key && D.enemies[a.key].rule === 'jelly' && d.hp > 0) { if (d.ward) { d.ward = 0; ev(p, { e: 'ward', d: d.u, v: 0 }); } afflict(p, a, d, 'weak', 2); }
    if (a.side && a.key && d.hp > 0) { const an = D.enemies[a.key].anti || ''; if (an.includes('wither')) afflict(p, a, d, 'wither', 2); if (an.includes('parch') && R() < .5) afflict(p, a, d, 'dry', 2); }
    for (const oh of a.p.onhit || []) if (d.hp > 0 && R() < oh[1]) afflict(p, a, d, oh[0], oh[2]);
    if (o.st && d.hp > 0 && R() < o.st[1]) afflict(p, a, d, o.st[0], o.st[2]);
    if (crit && L.critbleed && d.hp > 0) afflict(p, a, d, 'bleed', 3, o.i, dm * L.critbleed);
    if (L.cut && d.hp > 0 && R() < L.cut) afflict(p, a, d, 'bleed', 3, o.i);
    if (o.c && d.hp > 0) infect(p, a, d, o.c, L.pack && o.w === 'pet' ? 1 : o.load || 1, o.i);
    if (re.includes('boom')) burst(p, a, d, o.i);
    if (re.includes('feast')) heal(p, a, a, a.hpm * .08);
    if (d.st.link) share(p, a, d, dm, o.i);
    if (re.includes('flash')) leap(p, a, d, dm, o.i);
    if (a.L.twinhit && o.w !== 'pet' && d.side !== a.side) { const x = pick(alive(d.side ? p.foes : p.units).filter(q => q !== d)); if (x) raw(p, a, x, dm * a.L.twinhit, 'mirror', o.i); }
    if (re.includes('arc')) { const n = pick(alive(a.side ? p.units : p.foes).filter(x => x !== d)); if (n) hit(p, a, n, mul * .6, { w: 'chain', i: o.i, sure: 1, reach: 1 }); }
    if (d.hp <= 0) die(p, d, a); else { trig(p, d, 'hurt', a, dm); if (d.hp < d.hpm * .34) trig(p, d, 'low', a); }
    if (crit) trig(p, a, 'crit', d); back(p, d, a, full); if (AN.includes('thorn') && a.hp > 0 && !a.side) raw(p, d, a, dm * .25, 'thorn');
    if (d.side && !a.side && a.hp > 0 && d.hp > 0 && !deep) { if (AN.includes('counter') && R() < .5 || RU === 'volley') raw(p, d, a, d.a.atk * (RU === 'volley' ? .35 : .5), 'thorn'); if (!a.a.ranged) { if (AN.includes('hot')) afflict(p, d, a, 'burn', 2); if (AN.includes('cold')) afflict(p, d, a, 'chill', 1); } }
    return dm;
  }
  // урон мимо брони: сдача, отражённое лечение, чужие шишки
  function raw(p, a, d, v, id, i) { v = Math.max(1, Math.round(v)); if (d.hp <= 0) return 0; v = Math.min(v, d.hp); d.hp -= v; tally(p, a, 'd', v); tally(p, d, 't', v); ev(p, { e: 'dot', d: d.u, v, hp: d.hp, id, i }); if (d.hp <= 0) die(p, d, a); return v; }
  function back(p, d, a, v) { if (d.L.reflect && d.hp > 0 && a.side !== d.side && a.hp > 0) raw(p, d, a, v * d.L.reflect, 'thorn'); }
  function affinity(d, els, load) { // слабое место: виды урона в умении героя против природы врага
    const e = D.enemies[d.key], w = e.weak.filter(x => els.includes(x)), h = e.hard.filter(x => els.includes(x)), f = s.soft[d.key] || (s.soft[d.key] = {});
    for (const x of [...w, ...h]) if (!f[x]) { f[x] = 1; if (w.includes(x)) say('soft', { key: d.key, el: x }); }
    return 1 + ((w.length ? .4 : 0) - (h.length ? .25 : 0)) * load;
  }
  // ---------- эффекты вещей ----------
  const fxOf = h => [...Object.values(h.eq).map(i => D.items[i]).filter(d => d && d.fx).map(d => ({ ...d.fx, n: d.fx.n && d.fx.n[(d.lvl || 1) - 1], v: d.fx.v && d.fx.v[(d.lvl || 1) - 1], id: d.base || d.id, c: 0 })), ...(cls(h).nodes || []).filter(n => n.fx).map(n => ({ ...n.fx, id: n.id, c: 0 }))];
  const DO = { // что умеют вещи: p поход, a владелец, f эффект, t цель, x подробности
    again: (p, a, f, t) => { const q = t.hp > 0 ? t : target(p, a); if (q) hit(p, a, q, 1, { c: a.sk.c, load: .35, w: 'more' }); },
    wave: (p, a, f, t) => alive(p.foes).forEach(q => q !== t && hit(p, a, q, f.v, { c: a.sk.c, load: .25, w: 'splash', sure: 1, reach: 1 })),
    fan: (p, a, f, t) => alive(p.foes).filter(q => q !== t).slice(0, 2).forEach(q => hit(p, a, q, f.v, { c: a.sk.c, load: .3, w: 'pierce', reach: 1 })),
    mini: (p, a, f) => { const m = a.mp; release(p, a, { ...a.sk, c: { ...a.sk.c, shot: a.sk.c.shot * f.v, echo: 0, pet: 0, summon: 0, taunt: 0, raise: 0, mend: (a.sk.c.mend || 0) * f.v, ward: 0, charge: 0, linger: 0, mana: 0 } }); a.mp = m; },
    chaos: (p, a, f, t) => { const e = pick(D.essList), q = t.hp > 0 ? t : target(p, a); if (q) shoot(p, a, q, { c: D.ability([D.parts[e]], 1) }, .7, undefined, { sum: 0, reap: 0 }); },
    venom: (p, a, f, t) => t.hp > 0 && afflict(p, a, t, 'poison', 3), bleed: (p, a, f, t) => t.hp > 0 && afflict(p, a, t, 'bleed', 3), burnall: (p, a) => alive(p.foes).forEach(q => afflict(p, a, q, 'burn', 2)),
    heal: (p, a, f) => heal(p, a, a, a.hpm * f.v), mend: (p, a, f) => { const w = alive(p.units).reduce((q, x) => x.hp / x.hpm < q.hp / q.hpm ? x : q, a); heal(p, a, w, a.a.atk * f.v * a.a.heal); },
    mana: (p, a, f) => { a.mp = Math.min(a.cost || 50, a.mp + f.v); ev(p, { e: 'mana', d: a.u, mp: a.mp }); }, sheen: (p, a, f) => { a.sheen = f.v * a.sk.els.length; },
    echo: (p, a) => { const m = a.mp; if (alive(p.foes).length) release(p, a, a.sk); a.mp = m; },
    thorns: (p, a, f, t, x) => { if (!t || t.hp <= 0) return; const v = Math.max(1, Math.round(x * f.v)); t.hp = Math.max(0, t.hp - v); tally(p, a, 'd', v); ev(p, { e: 'dot', d: t.u, v, hp: t.hp, id: 'thorn' }); if (t.hp <= 0) die(p, t, a); },
    strike: (p, a, f, t) => t && t.hp > 0 && a.hp > 0 && hit(p, a, t, f.v, { c: a.sk.c, load: .2, w: 'counter', reach: 1 }),
    shield: (p, a, f) => { if (a.once) return; a.once = 1; a.ward = (a.ward || 0) + Math.round(a.hpm * f.v); ev(p, { e: 'ward', d: a.u, v: a.ward }); },
    shieldall: (p, a, f) => alive(p.units).forEach(x => { x.ward = Math.max(x.ward || 0, Math.round(x.hpm * f.v)); }),
    revive: (p, a, f, t) => { if (a.saved || a.hp <= 0 && t !== a) return; a.saved = 1; t.hp = Math.round(t.hpm * f.v); t.st = {}; ev(p, { e: 'revive', d: t.u, hp: t.hp }); },
  };
  let deep = 0; // эффект не запускает сам себя
  function trig(p, a, on, t, x) {
    if (deep || !a.fx) return; for (const f of a.fx) if (f.on === on) { if (f.n && ++f.c % f.n) continue; deep++; try { DO[f.do](p, a, f, t, x); } finally { deep--; } if (f.n && f.n > 1) ev(p, { e: 'item', d: a.u, id: f.id }); }
  }
  const aimMul = (a, d) => { let m = 1; for (const f of a.fx || []) if (f.do === 'finish' && d.hp < d.hpm * f.v) m *= 1.5; else if (f.do === 'fresh' && d.hp >= d.hpm) m *= 1 + f.v; return m; };

  // ---------- системы: каждая знает одно свойство и ничего не знает об элементах ----------
  function reactions(p, a, d, c) { // состояние цели встречает свойства снаряда
    const out = []; for (const k in D.react) { const q = D.react[k], id = Object.keys(d.st).find(x => D.status[x].tag === q.tag); if (k === 'flash' || k === 'sear') continue; if (id && q.by.some(b => (c[b] || 0) >= .4)) { out.push(k); if (!a.side) cnt(k); if (k === 'boom') d.fuel = d.st[id].v * d.st[id].t; if (k !== 'arc') delete d.st[id]; if (k === 'steam' && d.hp > 0) put(p, d, 'wet', 2); if (k === 'snap') [d, ...chained(p, d)].forEach(x => { delete x.st.link; afflict(p, a, x, 'stun', 1); }); if (k === 'steam') alive(a.side ? p.units : p.foes).forEach(x => afflict(p, a, x, 'fog', 2)); } } return out;
  }
  function infect(p, a, d, c, load, i) { for (const k in D.carry) if (c[k] && R() < c[k] * load) { const l = d.st.link ? [d, ...chained(p, d).filter(() => c.link || R() < .5)] : [d]; if (c.twin) l.push(...alive(p.foes).filter(x => !l.includes(x)).sort(() => R() - .5).slice(0, c.twin)); for (const x of l) k === 'soak' ? put(p, x, 'wet', 2) : afflict(p, a, x, D.carry[k][0], D.carry[k][1], i); } if (c.mass && R() < c.mass * .25 * load) afflict(p, a, d, 'stun', 1, i); }
  const chained = (p, d) => alive(d.side ? p.foes : p.units).filter(x => x !== d && x.st.link);
  function share(p, a, d, dm, i) { // урон бежит по цепи
    const v = Math.round(dm * d.st.link.v / 100); if (v > 0) for (const x of chained(p, d)) { x.hp = Math.max(0, x.hp - v); tally(p, a, 'd', v); ev(p, { e: 'dot', d: x.u, v, hp: x.hp, id: 'link', from: d.u, i }); if (x.hp <= 0) die(p, x, a); }
  }
  function bind(p, a, first, c, i) { // сковывает врагов цепью
    const l = alive(p.foes), t = [first, ...l.filter(x => x !== first)].slice(0, 2 + c.link); if (t.length < 2) { if (R() < .3) afflict(p, a, first, 'stun', 1, i); }
    for (const x of t) { afflict(p, a, x, 'link', 3, i); if (!x.st.link) continue; x.st.link.v = c.rage ? 15 + c.link * 10 : 0; x.st.link.zap = c.chain || c.shock ? 1 : 0; x.st.link.red = c.rage ? 1 : 0; } ev(p, { e: 'link', d: first.u, l: t.map(x => x.u), red: c.rage ? 1 : 0, i });
  }
  function burst(p, a, d, i) { const v = Math.max(1, Math.round((d.fuel || 0) * 1.4)); d.fuel = 0; alive(a.side ? p.units : p.foes).forEach(x => { x.hp = Math.max(0, x.hp - v); tally(p, a, 'd', v); ev(p, { e: 'dot', d: x.u, v, hp: x.hp, id: 'burn', i }); if (x.hp <= 0 && x !== d) die(p, x, a); }); }
  function shoot(p, a, t, k, mul, i, st) { // один снаряд со всеми свойствами умения
    const c = k.c, foes = alive(p.foes), at = p.foes.indexOf(t), w = 'skill', base = { c, crit: c.crit, reach: c.sky || c.chain, i };
    if (!t || t.hp <= 0) return; ev(p, { e: 'shot', a: a.u, d: t.u, i });
    const m = mul * (1 + (c.mass || 0) * (c.sky ? .35 : .1)); st.sum += hit(p, a, t, m * (1 + (c.blink || 0) * .2), { ...base, w, sure: c.blink });
    const near = c.pull ? foes : p.foes.filter((x, q) => Math.abs(q - at) === 1);
    if (c.splash) for (const x of near) if (x !== t && x.hp > 0) st.sum += hit(p, a, x, m * c.splash, { ...base, load: .6, w: 'splash', sure: 1, reach: 1 });
    if (c.pierce) foes.filter(x => x !== t && x.hp > 0).slice(0, c.pierce).forEach(x => st.sum += hit(p, a, x, m * .6, { ...base, load: .6, w: 'pierce' }));
    let from = t; for (let q = 0, jumps = c.chain ? c.chain + (p.sky === 'rain' ? 1 : 0) : 0; q < jumps; q++) { const l = alive(p.foes).filter(x => x !== from); if (!l.length) break; const x = pick(l); ev(p, { e: 'zap', a: from.u, d: x.u, i, hop: q + 1 }); st.sum += hit(p, a, x, m * .55 * Math.pow(.85, q), { ...base, load: .5, w: 'chain', sure: 1, hop: q + 1 }); from = x; }
    if (t.hp <= 0 && st.reap > 0) { st.reap--; const l = alive(p.foes); if (l.length) shoot(p, a, l.reduce((q, x) => x.hp < q.hp ? x : q), k, mul * .8, i + .5, st); }
  }
  function release(p, a, k) { // умение целиком
    const c = k.c, st = { sum: 0, reap: c.reap || 0 }, was = alive(p.foes).length, low = 1 - a.hp / a.hpm; let i = 0; a.mp = Math.min(25, c.charge || 0); const fury = c.rage ? 1 + c.rage * (.1 + .3 * low) : 1;
    if (c.rage) { const v = Math.min(a.hp - 1, Math.round(a.hpm * .05 * c.rage)); if (v > 0) { a.hp -= v; ev(p, { e: 'pay', d: a.u, v, hp: a.hp }); } }
    for (let e = 0; e <= (c.echo || 0); e++) {
      const mul = c.shot * fury * (e ? .5 : 1), first = target(p, a); if (!first) break;
      if (c.link && !e) bind(p, a, first, c, i);
      if (c.pull) alive(p.foes).forEach(x => afflict(p, a, x, 'held', 2, i));
      for (let n = 0; n <= (c.count || 0); n++, i++) { const l = alive(p.foes); if (!l.length) break; shoot(p, a, n || first.hp <= 0 ? l[(l.indexOf(first) + n + l.length) % l.length] : first, k, mul, i, st); }
    }
    const dead = was - alive(p.foes).length; if (dead >= 2) cnt('multi');
    if (c.raise) for (let q = 0; q < dead; q++) a.mob.push({ k: 'ghost', t: 5 });
    if (c.pet) for (let q = 0; q < c.pet + Math.floor((c.count || 0) / 2); q++) a.mob.push({ k: 'wolf', t: 4 });
    if (c.summon) { const n = D.helperN(c), v = D.helperHit(c) * (1 + (a.L.kin || 0)); a.mob = a.mob.filter(m => !m.big); for (let q = 0; q < n; q++) a.mob.push({ k: 'm_' + c.helper, t: 4 + (a.L.stay || 0), v, big: 1 });
      log(p, 'skill', `${a.name} зовёт: ${D.helpers[c.helper]}`); ev(p, { e: 'trick', a: a.u, name: D.helpers[c.helper] + (n > 1 ? ' ×' + n : '') + '!', fx: 'pact' }); }
    a.mob = a.mob.slice(-10);
    if (c.linger) { p.fields = (p.fields || []).filter(f => f.by !== a.u); p.fields.push({ by: a.u, t: c.linger + 1, v: a.a.atk * .3 * c.help, c }); }
    if (c.drain) heal(p, a, a, st.sum * c.drain, 0);
    if (c.veil) { afflict(p, a, a, 'veil', 2); a.st.veil.v = 0; }
    if (c.fury && a.hp > 0) afflict(p, a, a, 'fury', 3);
    if (c.cleanse) for (const x of alive(p.units)) for (const k in x.st) if (!D.status[k].good && k !== 'veil') cure(p, x, k, 'снято');
    for (const x of alive(p.units)) { if (c.chill && x.st.sun) cure(p, x, 'sun', 'остыл'); if (c.mend) heal(p, a, x, a.a.atk * c.mend * c.help * a.a.heal); if (c.ward) { x.ward = Math.max(x.ward || 0, Math.round(a.hpm * .07 * c.ward * c.help)); ev(p, { e: 'ward', d: x.u, v: x.ward }); } if (c.mana && x !== a) { x.mp = Math.min(50, x.mp + c.mana); ev(p, { e: 'mana', d: x.u, mp: x.mp }); } }
    if (c.taunt && a.hp > 0) { for (const x of alive(p.foes)) afflict(p, a, x, 'taunt', 2, 0); a.ward = (a.ward || 0) + Math.round(a.hpm * .1 * c.taunt * c.help); ev(p, { e: 'ward', d: a.u, v: a.ward }); }
  }
  function fields(p) { // облака на земле работают в начале каждого круга
    for (const f of p.fields || []) { const a = p.units.find(x => x.u === f.by); if (!a) { f.t = 0; continue; } f.t--; for (const x of alive(p.foes)) { const v = Math.max(1, Math.round(f.v)); x.hp = Math.max(0, x.hp - v); tally(p, a, 'd', v); ev(p, { e: 'dot', d: x.u, v, hp: x.hp, id: 'poison' }); if (x.hp > 0) infect(p, a, x, f.c, .3); else die(p, x, a); } }
    p.fields = (p.fields || []).filter(f => f.t > 0); ev(p, { e: 'fields', l: p.fields.map(f => f.c.burn ? 'burn' : f.c.chill ? 'chill' : 'poison') });
  }
  let rebound = 0;
  const DOT = ['poison', 'burn', 'bleed', 'root'], LONG = ['chill', 'shock', 'late', 'mark', 'weak', ...DOT], SKIP = ['stun', 'chill', 'root', 'link', 'charm', 'held']; // что тянут часы и что складывается
  function afflict(p, a, d, id, t, i, own) {
    const L = a.L, was = d.st[id], anti = d.side && d.key && D.enemies[d.key].anti || '';
    if (d.side && d.key && D.enemies[d.key].rule === 'perfect' && !D.status[id].good) return ev(p, { e: 'unst', d: d.u, id, txt: 'не берёт' });
    if (d.side && d.key && D.enemies[d.key].rule === 'stone' && SKIP.includes(id)) return ev(p, { e: 'unst', d: d.u, id, txt: 'не берёт' });
    if (anti && !D.status[id].good) { if (anti.includes('steady') && SKIP.includes(id) || anti.includes('pure') && DOT.includes(id) || anti.includes('clear') && ['mark', 'weak', 'shock', 'silence', 'fog'].includes(id)) return ev(p, { e: 'unst', d: d.u, id, txt: 'не берёт' }); if (anti.includes('mirror') && !a.side && !rebound && a.hp > 0) { rebound = 1; try { afflict(p, d, a, id, t, i, own); } finally { rebound = 0; } } }
    if (d.side && LONG.includes(id)) { t += L.dur || 0; if (id === 'chill' && L.frost >= .3) t *= 2; if (L.manast && (a.gain || 0) < 16) { a.mp = Math.min(a.cost || 50, a.mp + L.manast); a.gain = (a.gain || 0) + L.manast; } }
    if (id === 'late') { if (was) { was.t = Math.max(was.t, 1); return; } d.st.late = { t: 2 + (L.dur ? 1 : 0), m: 2, by: a.u, v: 0 }; return ev(p, { e: 'st', d: d.u, id, t: 2, i }); }
    if (id === 'burn') { if (d.st.wet) return cure(p, d, 'wet', 'высох'); if (d.st.sun) t++; } // мокрого не поджечь, перегретый горит дольше
    if (id === 'chill' && d.st.sun) { cure(p, d, 'sun', 'остыл'); put(p, d, 'wet', 2, 1); }
    let v = Math.max(1, Math.round(own || a.a.atk * (id === 'bleed' ? .3 : .36))); // яд, огонь и раны копятся, если у героя есть закон дозы
    if (was && DOT.includes(id)) { v = Math.max(was.v, Math.min(was.v + v, v * (1 + (L.stack || 0)))); t = Math.max(was.t, t); }
    d.st[id] = { t, m: t, by: a.u, v, n: was && v > was.v ? (was.n || 1) + 1 : was ? was.n || 1 : 1, ...(id === 'bleed' && (L.forever || was && was.ever) ? { ever: 1, d: was && was.d || v } : {}) };
    log(p, d.side ? 'us' : 'foe', `${d.name}: ${D.status[id].name.toLowerCase()}, ходов: ${t}`);
    if (!d.side && a.side && d.L.bounce && !rebound && a.hp > 0 && !D.status[id].good) { rebound = 1; try { afflict(p, d, a, id, t, i); } finally { rebound = 0; } }
    ev(p, { e: 'st', d: d.u, id, t, i });
  }
  const terms = st => Object.fromEntries(Object.entries(st).map(([k, q]) => [k, { t: q.t, m: q.ever ? q.t : q.m || q.t, n: q.n }])); // сколько ходов осталось и сколько было
  function heal(p, a, d, v, mute) {
    if (d.hp <= 0) return; if (d.st.wither) v *= .5; if (!d.side && p.foes.some(x => x.hp > 0 && x.key && (D.enemies[x.key].anti || '').includes('rot'))) v *= .5; const all = Math.round(v), L = d.L; v = Math.min(d.hpm - d.hp, all);
    if (L.over && all > v) { const w = Math.min(Math.round(d.hpm * .6), Math.round((d.ward || 0) + (all - Math.max(0, v)) * Math.min(1, L.over))); if (w > (d.ward || 0)) { d.ward = w; ev(p, { e: 'ward', d: d.u, v: w }); } }
    if (!d.side && all > 0 && !loop) { loop = 1; try { // лечение запускает свои законы один раз, по кругу не ходит
      if (L.share) for (const x of alive(p.units)) if (x !== d) heal(p, d, x, all * L.share, 1);
      const w = Math.max(L.healhit || 0, a.L.healhit || 0); if (w) { const t = pick(alive(p.foes)); if (t) raw(p, L.healhit >= w ? d : a, t, all * w, 'mirror'); }
    } finally { loop = 0; } }
    if (!mute && all > 0 && d.st.sun) cure(p, d, 'sun', 'остыл');
    if (v <= 0) return;
    d.hp += v; tally(p, a, 'h', v);
    if (!mute) log(p, 'heal', `${a.name} лечит: ${d.name}, +${v}`);
    ev(p, { e: 'heal', a: a.u, d: d.u, v, hp: d.hp, mute });
  }
  let loop = 0;
  function tally(p, x, k, v) { if (x.side) return; const r = p.rep[x.id] = p.rep[x.id] || { d: 0, h: 0, t: 0 }; r[k] += v; }
  function die(p, d, by) {
    ev(p, { e: 'die', d: d.u });
    if (!d.side) { for (const x of p.units) if (d.hp <= 0) trig(p, x, 'fall', d); if (d.hp > 0) return; p.fell = 1; log(p, 'foe', `${d.name} без сил.`); return; }
    if (d.gone) return; d.gone = 1; if (d.boss) for (const x of p.foes) if (x.inv && x.hp > 0) { x.hp = 0; x.gone = 1; ev(p, { e: 'die', d: x.u }); }
    if (by && !by.side && by.L.spread && Object.keys(d.st).length) { const sp = by.L.spread, l = alive(p.foes).sort(() => R() - .5).slice(0, sp >= 2 ? 9 : R() < sp ? 1 : 0); for (const x of l) for (const k in d.st) if (LONG.includes(k) && k !== 'late') { const q = d.st[k], w = x.st[k]; x.st[k] = { ...q, t: Math.max(q.t, 2), v: Math.max(q.v, w ? w.v : 0) }; ev(p, { e: 'st', d: x.u, id: k, t: x.st[k].t }); } }
    if (d.minion) return; const e = D.enemies[d.key]; s.kills[d.key] = (s.kills[d.key] || 0) + 1; if (e.boss && p.ids.length === 1) cnt('solo'); if (by && !by.side && by.hp > 0) trig(p, by, 'kill', d);
    const zb = e.place && D.enemies[D.zones[p.z].boss], ex = zb ? zb.xp * 1.2 : e.xp;
    const share = ex * (1 + s.up.lantern * .06) / Math.pow(p.ids.length, .75);
    p.ids.forEach(id => learn(hero(id), share));
    p.coin += Math.round((zb ? zb.coin * 1.5 : e.coin) * Math.max(1, (p.m || 1) / 1.4) * (.7 + R() * .6) * p.units.reduce((a, x) => a * x.a.coin, 1)) || (e.coin && R() < e.coin ? 1 : 0);
    const jinx = p.units.some(x => x.a.neg && x.a.neg.luck) ? .75 : 1; // невезучий в отряде: добычи меньше
    for (const [it, ch, a, b] of e.drops) if (R() < ch * jinx) loot(p, it, ri(a, b));
    
  }
  function loot(p, it, n) {
    const tot = Object.values(p.chest).reduce((a, b) => a + b, 0); if (tot >= (CHEST + up('carts') * 200) * (D.zones[p.z].raid ? 9 : 1) && D.items[it].price < 30) return;
    p.chest[it] = (p.chest[it] || 0) + n; s.seen[D.baseId(it)] = 1; ev(p, { e: 'loot', it, n });
    if (D.items[it].price >= 30) { log(p, 'loot', `Редкая находка: ${D.items[it].name}`); say('rare', { it }); }
  }
  function learn(h, x) {
    if (h.lv >= cap(h)) { h.xp = 0; return; }
    h.xp += x * TR(h).reduce((a, t) => a * (t.m && t.m.mul && t.m.mul.xp || 1), 1);
    while (h.xp >= need(h.lv) && h.lv < cap(h)) { h.xp -= need(h.lv); h.lv++; refresh(h); say('level', { h: h.id }); if (h.lv >= cap(h)) h.xp = 0; }
  }

  function target(p, a) {
    let en = alive(a.side ? p.units : p.foes); if (!en.length) return null; const seen = a.side && a.key && (D.enemies[a.key].anti || '').includes('seer') ? en : en.filter(x => !x.st.veil); if (seen.length) en = seen; // невидимых не трогают
    if (a.side) { const b = en.find(x => x.st.bait); if (b) return b; if (a.key && (D.enemies[a.key].anti || '').includes('killer')) return en.reduce((q, x) => x.hp < q.hp ? x : q); }
    else { const v = en.filter(x => !x.inv); if (v.length) en = v; }
    const t = a.st.taunt && en.find(x => x.u === a.st.taunt.by); if (t) return t;
    if (!a.side) { const m = en.find(x => x.st.mark && x.st.mark.focus); if (m) return m; if (a.sworn) { const w = en.find(x => x.key === a.sworn); if (w) return w; } }
    if (a.side) { // враги выбирают по угрозе
      let w = en.map(x => x.a.threat), r = R() * w.reduce((q, v) => q + v, 0); return en.find((x, i) => (r -= w[i]) < 0) || en[0];
    }
    // ближний бой не лезет к летающим, пока есть кто-то на земле
    let c = a.a.ranged ? en : en.filter(x => !x.fly); if (!c.length) c = en;
    // железо не тратится на тех, кого оно не берёт
    if (!a.a.magic) { const soft = c.filter(x => x.a.def < 120); if (soft.length) c = soft; }
    if (a.aim === 'weak') return c.reduce((q, x) => x.hp < q.hp ? x : q);
    if (a.aim === 'strong') return c.reduce((q, x) => x.a.atk > q.a.atk ? x : q);
    if (a.aim === 'fly') return c.find(x => x.fly) || pick(c);
    return pick(c);
  }

  function act(p) { // одно действие, возвращает задержку
    if (!p.q.length) { if ((p.fields || []).length) { fields(p); if (!alive(p.foes).length) return .4; } if (p.sky) weather(p); order(p); }
    const id = p.q.shift(), a = [...p.units, ...p.foes].find(x => x.u === id);
    if (!a || a.hp <= 0) return 0;
    ev(p, { e: 'turn', a: a.u });
    a.gain = 0;
    for (const k of DOT) if (a.st[k] && a.hp > 0) {
      if (a.st[k].ever) a.st[k].v = Math.min(a.st[k].v + a.st[k].d * .3, a.st[k].d * 12); const v = Math.min(Math.round(a.st[k].v), Math.ceil(a.hpm * (a.side ? .3 : .12))); a.hp = Math.max(0, a.hp - v);
      const src = p.units.find(x => x.u === a.st[k].by); if (src) tally(p, src, 'd', v);
      ev(p, { e: 'dot', d: a.u, v, hp: a.hp, id: k });
      if (a.side) for (const x of p.units) if (x.L.dotleech && x.hp > 0) heal(p, x, x, v * x.L.dotleech, 1);
      if (a.hp <= 0) { die(p, a, src); }
    }
    if (a.st.late && a.st.late.t <= 1 && a.hp > 0) { const q = a.st.late; delete a.st.late; if (q.v > 0) raw(p, p.units.find(x => x.u === q.by) || a, a, q.v, 'late'); }
    if (a.hp > 0) {
      if (a.st.regen) heal(p, a, a, a.hpm * .06, 1); if (a.st.hot) heal(p, a, a, a.st.hot.pct ? a.hpm * a.st.hot.pct : a.st.hot.v, 1);
      if (a.a.regen && !(a.side && a.key && D.enemies[a.key].rule === 'thaw' && (a.st.burn || a.st.poison || a.st.bleed))) heal(p, a, a, a.hpm * a.a.regen * (a.side ? Math.max(0, 1 - (a.turns || 0) / 25) : 1), 1); // у врага раны затягиваются всё хуже: бой не может длиться вечно
      const stun = a.st.stun || a.st.root || a.st.chill && R() < .5 || a.st.link && R() < .3, sil = a.st.silence, charm = !stun && a.st.charm && alive(a.side ? p.foes : p.units).filter(x => x !== a);
      if (stun) { log(p, a.side ? 'us' : 'foe', `${a.name} не может двигаться.`); }
      else if (charm && charm.length) { const t = pick(charm); log(p, a.side ? 'us' : 'foe', `${a.name} бьёт своего.`); ev(p, { e: 'swing', a: a.u, d: t.u, w: 'melee' }); const v = Math.max(1, Math.round(a.a.atk * 70 / (70 + t.a.def))); t.hp = Math.max(0, t.hp - v); ev(p, { e: 'hit', a: a.u, d: t.u, v, hp: t.hp }); if (t.hp <= 0) die(p, t, a.side ? p.units.find(x => x.hp > 0) : a); }
      else {
        a.turns = (a.turns || 0) + 1;
        if (a.side && a.key) foeRule(p, a);
        const aura = a.side ? 0 : alive(p.units).reduce((q, x) => q + (x.p.aura || 0), 0);
        a.mp = Math.min(a.cost || 50, a.mp + (a.st.dry ? 0 : a.a.mana + aura)); if (a.bank > 0) { const q = Math.min(a.bank, (a.cost || 50) - a.mp); a.mp += q; a.bank -= q; }
        if (a.flee && a.turns > 1) { a.hp = 0; log(p, 'foe', `${a.name} убегает!`); ev(p, { e: 'flee', d: a.u }); }
        else if (!sil && (a.side ? a.sks && a.a.mana && a.mp >= 50 : a.sk && a.mp >= (a.cost || 50))) { cast(p, a); if (again(a) && alive(p.foes).length) { const m = a.mp; ev(p, { e: 'more', a: a.u }); cast(p, a, .6); a.mp = m; } }
        else { basic(p, a); if (again(a)) basic(p, a); }
      }
    }
    for (const k in a.st) if (!a.st[k].ever && --a.st[k].t <= 0) delete a.st[k];
    ev(p, { e: 'end', a: a.u, mp: a.mp, st: terms(a.st), mob: a.mob && a.mob.map(m => m.k), ward: a.ward });
    return ACT;
  }
  function foeRule(p, a) { // защита и правила боссов, см. jobs.js
    const e = D.enemies[a.key], an = e.anti || '', us = alive(p.units);
    if (an.includes('hunter')) { const h = us.find(x => x.mob && x.mob.length); if (h) { h.mob.pop(); log(p, 'foe', `${a.name} прогоняет призванного.`); ev(p, { e: 'end', a: h.u, mp: h.mp, st: terms(h.st), mob: h.mob.map(m => m.k), ward: h.ward }); } }
    const fs = alive(p.foes);
    if (an.includes('healer')) { const t = fs.filter(x => x.hp < x.hpm && !x.inv).sort((x, y) => x.hp / x.hpm - y.hp / y.hpm)[0]; if (t) heal(p, a, t, t.hpm * .12, 1); }
    if (an.includes('cleanse')) for (const x of fs) for (const k of Object.keys(x.st)) if (!D.status[k].good) cure(p, x, k, 'снято');
    if (an.includes('purify')) { for (const x of us) { if (x.ward) { x.ward = 0; ev(p, { e: 'ward', d: x.u, v: 0 }); } for (const k of Object.keys(x.st)) if (D.status[k].good) cure(p, x, k, 'сорвано'); } }
    if (an.includes('totem')) { const b = fs.find(x => x.boss); if (b) heal(p, a, b, b.hpm * .03 * Math.max(0, 1 - (a.turns || 0) / 30), 1); } // тотем выдыхается: бой не длится вечно
    if (e.rule === 'decree' && a.turns % 3 === 0 && us.length) { const t = us.reduce((q, x) => x.a.atk > q.a.atk ? x : q); put(p, t, 'stun', 1); log(p, 'boss', `${a.name} издаёт указ: ${t.name} пропускает ход.`); }
    if (e.rule === 'gale' && a.turns % 2 === 0) { for (const k of ['link', 'root', 'held']) if (a.st[k]) cure(p, a, k, 'сдуло'); for (const h of us) if (h.mob && h.mob.length) { h.mob = []; ev(p, { e: 'end', a: h.u, mp: h.mp, st: terms(h.st), mob: [], ward: h.ward }); } log(p, 'boss', `${a.name} бьёт крыльями: призванных сдуло.`); }
    if (e.rule === 'eclipse') { p.dkx = Math.min(100, (p.dkx || 0) + 12); if (a.turns === 1) log(p, 'boss', 'Свет меркнет с каждым его ходом.'); }
    if (e.rule === 'phase' && a.turns % 2 === 0) log(p, 'boss', Math.floor(a.turns / 2) % 2 ? `${a.name} каменеет: магия его не берёт.` : `${a.name} тает в дымке: железо его не берёт.`);
    if (e.rule === 'grow') { a.a.atk *= 1.12; if (a.turns === 3) log(p, 'boss', `${a.name} крепнет с каждым ходом.`); }
    if (e.rule === 'toll') { a.a.atk *= 1.08; if (a.turns % 3 === 0) { for (const x of us) { if (x.ward) { x.ward = 0; ev(p, { e: 'ward', d: x.u, v: 0 }); } afflict(p, a, x, 'silence', 1); } log(p, 'boss', `${a.name} бьёт в набат: щиты сорваны, голоса нет.`); } }
    if (e.rule === 'shuffle' && a.turns % 2 === 0 && us.length > 1) { const t = pick(us); put(p, t, 'bait', 2); log(p, 'boss', `${a.name} выдёргивает вперёд: ${t.name}.`); }
  }
  const again = a => a.L.repeat && a.hp > 0 && R() < Math.min(.6, a.L.repeat);
  function basic(p, a) {
    if (a.p.mend) {
      const w = alive(p.units).reduce((q, x) => x.hp / x.hpm < q.hp / q.hpm ? x : q);
      if (w.hp < w.hpm * .8 || w.st.sun) { ev(p, { e: 'cast', a: a.u, w: 'heal' }); heal(p, a, w, a.a.atk * a.p.mend * a.a.heal * (.9 + R() * .2)); return; }
    }
    if (a.p.nohit) { const w = alive(p.units).reduce((q, x) => x.hp / x.hpm < q.hp / q.hpm ? x : q); ev(p, { e: 'cast', a: a.u, w: 'heal' }); w.ward = Math.max(w.ward || 0, Math.round(w.hpm * .12)); ev(p, { e: 'ward', d: w.u, v: w.ward }); for (const m of a.mob || []) m.t--; a.mob = (a.mob || []).filter(m => m.t > 0); return; }
    const t = target(p, a); if (!t) return;
    ev(p, { e: 'swing', a: a.u, d: t.u, w: weapon(a), back: a.st.veil ? 1 : 0 });
    const c = a.side ? null : a.sk.c, o = c ? { c, load: .35 } : {}; const m1 = (1 + (a.sheen || 0)) * (a.p.basic || 1); a.sheen = 0;
    if (a.L.split) for (let n = 0; n < 3; n++) { const q = t.hp > 0 ? t : target(p, a); if (!q || a.hp <= 0) break; hit(p, a, q, m1 * .45, n ? { ...o, w: 'more' } : o); trig(p, a, 'hit', q); } else { hit(p, a, t, m1, o); trig(p, a, 'hit', t); }
    if (a.p.flurry && R() < a.p.flurry) { const q = t.hp > 0 ? t : target(p, a); if (q) hit(p, a, q, .7, { ...o, w: 'more' }); }
    for (const m of a.mob || []) { const q = target(p, a); if (q) hit(p, a, q, m.v || .22 * (1 + (a.L.kin || 0)), { w: 'pet', phys: !m.big, reach: 1, c, load: m.big ? .5 : .2 }); m.t--; } if (a.mob) a.mob = a.mob.filter(m => m.t > 0);
    if (a.p.pet) { const q = t.hp > 0 ? t : target(p, a); if (q) hit(p, a, q, a.p.pet, { w: 'pet', phys: 1, reach: 1 }); }
    if (t.hp > 0 && t.p.counter && !a.a.ranged && R() < t.p.counter && a.hp > 0) hit(p, t, a, .9, { w: 'counter' });
  }
  const weapon = a => a.a.ranged ? a.a.magic ? 'bolt' : 'arrow' : 'melee';
  function cast(p, a, weak) {
    const now = a.side && a.sks.filter(q => q.sky && q.sky === p.sky), std = a.side && a.sks.filter(q => !q.sky);
    const k = a.side ? now.length && R() < .6 ? pick(now) : std[(a.casts = (a.casts || 0) + 1) % std.length] : weak ? { ...a.sk, c: { ...a.sk.c, shot: a.sk.c.shot * weak } } : a.sk; a.mp = 0;
    log(p, a.side ? 'foe' : 'skill', `${a.name}: «${k.name}»`);
    ev(p, { e: 'skill', a: a.u, name: k.name, w: a.side && !k.mul ? 'cast' : weapon(a), els: k.els, c: k.c, n: k.n, fx: k.fx });
    if (k.c) { release(p, a, k); trig(p, a, 'cast'); if (a.trick && !weak && a.hp > 0 && alive(p.foes).length && (a.casts = (a.casts || 0) + 1) % 2 === 0) { log(p, 'skill', `${a.name}: «${a.trick.name}»`); ev(p, { e: 'trick', a: a.u, name: a.trick.name, fx: a.trick.fx }); act2(p, a, a.trick); } return; }
    act2(p, a, k);
  }
  function act2(p, a, k) { // простые умения: враги и герои, которые их переняли
    const mine = a.side ? p.foes : p.units, own = k.all ? alive(mine) : [a];
    if (k.buff) for (const x of own) afflict(p, a, x, k.buff[0], k.buff[1] + (x === a ? 1 : 0));
    if (k.ward) for (const x of own) { x.ward = Math.max(x.ward || 0, Math.round(x.hpm * k.ward)); ev(p, { e: 'ward', d: x.u, v: x.ward }); }
    if (k.heal) for (const x of own) heal(p, a, x, x.hpm * k.heal);
    if (k.call && !a.side) a.mob = [...(a.mob || []), { k: 'wolf', t: 4 }, { k: 'wolf', t: 4 }].slice(-6);
    else if (k.call && alive(p.foes).length < 4) { const u = foeUnit(k.call, p.m || 1); u.minion = 1; p.foes.push(u); ev(p, { e: 'call', unit: { ...u, st: {} } }); }
    if (!k.mul) return; const en = alive(a.side ? p.units : p.foes), ts = k.n >= en.length ? en : en.sort(() => R() - .5).slice(0, k.n);
    for (const t of ts) hit(p, a, t, k.mul * (a.side ? 1 : 1.2), { st: k.st, w: 'skill', reach: 1, fx: k.fx });
  }

  function event(p) { // случай между волнами
    const Z = D.zones[p.z]; if (Z.raid || R() > .14) return;
    const r = R();
    if (r < .35) { const it = pick(Z.forage), n = ri(3, 7); loot(p, it, n); log(p, 'loot', `Привал у брошенной телеги: ${D.items[it].name} ×${n}`); }
    else if (r < .6) { alive(p.units).forEach(x => x.mp = Math.min(x.cost || 50, x.mp + 15)); log(p, 'heal', 'Старый фонарь у дороги ещё тёплый. Отряд получает по 15 маны.'); }
    else if (r < .8) { const thief = alive(p.units).find(x => x.p.traps);
      if (thief) { p.coin += 5 + p.wave; log(p, 'loot', `${thief.name} обезвреживает ловушку и забирает монеты.`); }
      else { alive(p.units).forEach(x => x.hp = Math.max(1, x.hp - Math.round(x.hpm * .15))); log(p, 'foe', 'Ловушка! Отряд теряет 15% здоровья. Вор её заметил бы.'); } }
    else { alive(p.units).forEach(x => x.hp = Math.min(x.hpm, x.hp + Math.round(x.hpm * .3))); log(p, 'heal', 'Чистый родник. Отряд переводит дух.'); }
    ev(p, { e: 'sync' });
  }

  // ---------- истории в пути, см. events.js ----------
  // Случаются только там, куда смотрит игрок. Не выбрал вовремя, отряд идёт дальше, а история вернётся в другой раз
  const EVT = 75, GAP = [210, 330], UNIT = { forest: 6, salt: 22, crypt: 70 }, BUFFS = { brave: 6, tough: 6, swift: 6, curse: 4 };
  const known = o => o.key || o.name, flag = k => k === 'raid' ? s.raidWins > 0 : !!s.fl[k];
  const canTell = (o, z) => (o.zones === '*' || o.zones === z[0]) && !s.evs[o.id] && (!o.need || flag(o.need)) && (!o.not || !flag(o.not)) && (!o.only || flag(o.only));
  function nextStory(z) {
    let l = D.stories.filter(o => canTell(o, z));
    if (!l.some(o => !o.need)) { for (const o of D.stories) if (!o.need && !o.not && (o.zones === '*' || o.zones === z[0]) && !o.pick.some(x => x.out.some(y => y.startsWith('fl:')))) delete s.evs[o.id]; l = D.stories.filter(o => canTell(o, z)); } // всё рассказано, можно начать сначала
    if (s.evLast) l = l.filter(o => o.name !== s.evLast).length ? l.filter(o => o.name !== s.evLast) : l;
    let r = R() * l.reduce((a, o) => a + o.w, 0); return l.find(o => (r -= o.w) < 0) || l[0];
  }
  function meet(p) {
    if (quiet || p.z !== watch || D.zones[p.z].raid || s.opt.tales === 0 || s.evT > 0 || p.wave < 3 || (p.wave + 1) % 10 === 0 || !p.ids.length) return false;
    const o = nextStory(p.z); if (!o) return false; return tell(p, o);
  }
  function tell(p, o, who) {
    const h = who || pick(p.ids); p.phase = 'event'; p.foes = []; p.t = 0; p.tale = { id: o.id, h, end: EVT, res: null }; s.evLast = o.name;
    ev(p, { e: 'tale' }); say('tale', { h, name: o.name, z: p.z }); return true;
  }
  function charge(id) { const z = where(id), x = z && P(z).units.find(u => u.id === id); if (x && x.hp > 0) { x.mp = x.cost || 50; ev(P(z), { e: 'sync' }); } } // новое умение хочется увидеть сразу
  const story = id => D.stories.find(o => o.id === id);
  // шанс: сложность, умноженная на то, насколько герой лучше обычного для своего уровня
  function odds(p, x) {
    const h = hero(p.tale.h); if (!h) return 0; if (x.stat === 'sure' || x.stat === 'pay' || x.stat === 'el') return 1;
    const a = stats(h, mates(h, p.ids)), T = 1 + (rank(h) - 1) * .12, n = h.lv - 1, base = [0, .74, .56, .38][x.v];
    const q = x.stat === 'con' ? a.con / ((6.5 + 1.1 * n) * T) : x.stat === 'dex' ? a.dex / ((6.2 + .95 * n) * T) : x.stat === 'int' ? a.int / ((4.5 + .55 * n) * T) : x.stat === 'light' ? .75 + alive(p.units).reduce((v, u) => v + u.a.light, 0) * .035 : .8 + a.crit * 1.6;
    const bk = { con: 'hardy', dex: 'nimble', int: 'wise', light: 'lucky' }[x.stat] || 'lucky', bq = p.buf && (p.buf[bk] || p.buf.lucky) ? 1.6 : 1; // зелья и свитки на удачу и характеристики
    return clamp(base * Math.pow(q * bq, .5), .12, .95);
  }
  const owner = (p, e) => p.ids.map(hero).find(h => skillOf(h).els.includes(e) || (h.laws || []).includes(e));
  const taleUnit = z => (UNIT[z] || D.zones[z].unit || 70) * (1 + Math.min(60, (s.zones[z] || { best: 0 }).best) / 40), payFor = (z, v) => Math.round([0, 5, 14, 36][v] * taleUnit(z));
  function choices(p) {
    const o = story(p.tale.id); return o.pick.map((x, i) => { const e = x.stat === 'el', w = e && owner(p, x.v), cost = x.stat === 'pay' ? payFor(p.z, x.v) : 0; return { ...x, i, who: w, cost, hide: e && !w, off: cost > s.coin, odds: odds(p, x), deadly: x.bad.includes('wipe'), harsh: x.bad.some(b => b === 'hurt3' || b === 'me3') }; }).filter(x => !x.hide);
  }
  function choose(z, i) {
    const p = P(z); if (!p || p.phase !== 'event' || p.tale.res) return null; const x = choices(p).find(q => q.i === i); if (!x || x.off) return null;
    if (x.cost) s.coin -= x.cost; const ok = R() < x.odds, o = story(p.tale.id), got = [];
    s.evs[o.id] = 1; s.evN = 0; p.tale.res = { ok, text: ok ? x.ok : x.no, label: x.label, got }; p.t = 0; p.tale.end = 45;
    if (x.cost) got.push(['coin', -x.cost]);
    for (const c of ok ? x.out : x.bad) result(p, c, got);
    s.diary.unshift({ n: o.name, h: (hero(p.tale.h) || {}).name || '', f: (hero(p.tale.h) || {}).f ? 1 : 0, c: x.label, t: p.tale.res.text, ok: ok ? 1 : 0, sure: x.odds === 1 ? 1 : 0 }); if (s.diary.length > 40) s.diary.pop();
    cnt('tales'); log(p, ok ? 'loot' : 'foe', `${o.name}: ${x.label.toLowerCase()}. ${ok ? 'Получилось' : 'Не вышло'}.`); ev(p, { e: 'told', ok }); ev(p, { e: 'sync' }); return p.tale.res;
  }
  function result(p, c, got) { // исходы: слово и сила, например coin2, hurt1, up:dex, boss:moon
    const [k, v] = c.split(':'), m = c.match(/^([a-z]+)(-?\d+)$/), w = m ? m[1] : k, n = m ? +m[2] : 1, U = taleUnit(p.z), Z = D.zones[p.z], zi = (D.zones[p.z].tier || 1) - 1, h = hero(p.tale.h), us = alive(p.units), give = (it, q) => { p.chest[it] = (p.chest[it] || 0) + q; s.seen[D.baseId(it)] = 1; got.push(['item', it, q]); };
    const cut = (x, f) => { x.hp = Math.max(1, Math.round(x.hp - x.hpm * f)); };
    if (w === 'coin' && n > 0) { const q = Math.round([0, 4, 11, 30][n] * U * (.85 + R() * .3)); s.coin += q; got.push(['coin', q]); }
    else if (w === 'coin') { const q = Math.min(Math.round(s.coin * .3), Math.round([0, 5, 14, 30][-n] * U)); s.coin -= q; got.push(['coin', -q]); }
    else if (w === 'ess') { const q = Math.round([0, 6, 14, 30][n] * (1 + zi * 1.2)); s.coin += q * 8; got.push(['coin', q * 8]); }
    else if (w === 'mat' && n > 0) { const l = [...new Set([...Z.forage, ...Z.pool.flatMap(q => D.enemies[q[0]].drops.filter(y => y[1] > .3 && D.items[y[0]].price < 30).map(y => y[0]))])]; for (let i = 0; i < Math.min(n + 1, 3); i++) give(l.splice(ri(0, l.length - 1), 1)[0], ri(3, 5) * (n + 1)); }
    else if (w === 'mat') { let q = 0; for (const it in p.chest) if (D.items[it].kind === 'mat' && !D.items[it].quest) { const y = Math.floor(p.chest[it] * [0, .35, .6][-n]); p.chest[it] -= y; q += y; if (!p.chest[it]) delete p.chest[it]; } got.push(['lost', q]); }
    else if (w === 'rare') { const l = { forest: ['amber', 'amber', 'fluff'], salt: ['glass', 'glass', 'mirage'], crypt: ['ecto', 'pearl'] }[p.z] || D.zones[p.z].rares || ['pearl']; give(pick(l), p.z === 'forest' ? ri(1, 2) : 1); }
    else if (w === 'item') give(v, 1);
    else if (w === 'gear') { const l = Object.values(D.items).filter(d => d.kind === 'gear' && !d.rare && !d.lvl && !d.giant && !(D.rar(d.id) > 3) && d.tier <= zi + 1 && d.tier >= zi && s.heroes.some(q => fits(q, d.id))), odd = l.filter(d => d.odd), d = pick(odd.length && R() < .3 ? odd : l); if (d) give(d.id, 1); }
    else if (w === 'el') { s.coin += 240; got.push(['coin', 240]); }
    else if (w === 'heal') { const f = [0, .3, .6, 1][n]; p.units.forEach(x => { x.hp = Math.min(x.hpm, Math.round(x.hp + x.hpm * f)); }); got.push(['heal', Math.round(f * 100)]); }
    else if (w === 'hurt') { const f = [0, .2, .4, .65][n]; us.forEach(x => cut(x, f)); got.push(['hurt', Math.round(f * 100)]); }
    else if (w === 'me') { const f = [0, .3, .55, .85][n], x = p.units.find(q => q.id === p.tale.h); if (x) cut(x, f); got.push(['me', Math.round(f * 100)]); }
    else if (w === 'xp') { const q = [0, .12, .3, .6][n]; p.ids.forEach(id => { const y = hero(id); learn(y, need(y.lv) * q); }); got.push(['xp', Math.round(q * 100)]); }
    else if (w === 'mana') { us.forEach(x => { x.mp = x.cost || 50; }); got.push(['mana']); }
    else if (BUFFS[w]) { p.buf = p.buf || {}; p.buf[w] = (p.buf[w] || 0) + BUFFS[w]; got.push(['buf', w, BUFFS[w]]); }
    else if (w === 'way') { const t = Math.floor(p.wave / 10) * 10 + 8, q = Math.max(0, Math.min(t, p.wave + n) - p.wave); p.wave += q; if (q) got.push(['way', q]); else { s.coin += 64; got.push(['coin', 64]); } }
    else if (w === 'back') { const q = Math.min(p.wave % 10, n + 1); p.wave -= q; got.push(['way', -q]); }
    else if (w === 'up' && h) { h.up = h.up || {}; h.up[v] = (h.up[v] || 0) + 1; got.push(['up', v, h.id]); refresh(h); }
    else if (w === 'amb') { p.next = { amb: 1 }; got.push(['amb']); }
    else if (w === 'boss') { p.next = { place: v }; got.push(['boss', v]); }
    else if (w === 'fl') s.fl[v] = 1;
    else if (w === 'wipe') { p.dead = 1; got.push(['wipe']); }
  }
  function leave(p) { // дальше в путь: сам или по нажатию
    const t = p.tale; p.tale = null; p.phase = 'walk'; p.t = 0; p.dl = WALK; ev(p, { e: 'left' }); if (!t) return;
    if (t.res) { s.evT = ri(...GAP); s.evN = 0; } else { s.evN = Math.min(4, (s.evN || 0) + 1); s.evT = GAP[1] * 2 ** s.evN; log(p, 'sys', 'Отряд проходит мимо. Может, ещё встретятся.'); } // не отвечают, значит не до историй: зовём реже
    if (p.dead) { p.dead = 0; p.units.forEach(x => { x.hp = 0; }); p.wave = Math.floor(p.wave / 10) * 10; p.phase = 'rest'; p.dl = REST; p.next = null; say('wipe', { z: p.z }); ev(p, { e: 'wipe' }); }
  }
  const go = z => { const p = P(z); if (p && p.phase === 'event') leave(p); };
  function beaten(p) { // победа в тайном месте: вещь, которой больше нигде нет
    const id = p.place, q = D.places[id], own = s.fl['won_' + id]; s.fl['won_' + id] = 1; p.fields = []; p.place = ''; p.wave--; p.foes = [];
    p.units.forEach(x => { x.st = {}; x.ward = 0; x.mob = []; x.hp = Math.max(x.hp, Math.round(x.hpm * .6)); });
    if (own) s.coin += 480; else { p.chest[q.loot] = (p.chest[q.loot] || 0) + 1; s.seen[q.loot] = 1; }
    log(p, 'boss', q.win); say('place', { z: p.z, id, win: 1, own: own ? 1 : 0 }); p.phase = 'walk'; ev(p, { e: 'reset' }); return WALK;
  }

  function step(p) {
    const Z = D.zones[p.z];
    if (p.phase === 'walk') { spawn(p); return .7; }
    if (p.phase === 'event') { leave(p); return WALK; }
    if (p.phase === 'rest') { muster(p); p.phase = 'walk'; ev(p, { e: 'reset' }); return WALK; }
    const d = act(p);
    if (!alive(p.foes).length) {
      if (p.place) return beaten(p) + d;
      s.tot.waves++; for (const b in p.buf) if (!--p.buf[b]) delete p.buf[b]; if (p.fell) { if ((s.cnt.safe || 0) < 8) s.cnt.safe = 0; } else cnt('safe'); p.fields = []; p.lit = 0; p.units.forEach(x => x.mob = []);
      const z = s.zones[p.z] = s.zones[p.z] || { best: 0, open: 1 };
      if (p.wave > z.best) { z.best = p.wave; unlock(p.z); }
      if (Z.raid && p.wave >= Z.goal) { s.raidWins++; (s.rt = s.rt || {})[p.z] = Z.cd; (s.rw = s.rw || {})[p.z] = ((s.rw || {})[p.z] || 0) + 1; log(p, 'boss', `${Z.name}: рейд пройден. Добыча ждёт в сундуке.`); say('raid', { win: 1, z: p.z, first: s.rw[p.z] === 1 }); p.ids = []; p.units = []; p.foes = []; ev(p, { e: 'reset' }); return 1; }
      alive(p.units).forEach(x => { x.st = {}; x.ward = 0; x.hp = Math.min(x.hpm, x.hp + Math.round(x.hpm * (.22 + up('mend') * .04))); });
      p.units.forEach(x => { if (x.hp <= 0) { x.hp = Math.round(x.hpm * .35); x.mp = 0; x.st = {}; } });
      for (const it of Z.forage) if (R() < .22) loot(p, it, ri(1, 2));
      p.phase = 'walk'; const told = meet(p); if (!told) event(p); ev(p, { e: 'win' }); return told ? 1e9 : d + WALK;
    }
    if (!alive(p.units).length) {
      if (p.place) { const w = p.wave - 1; log(p, 'boss', `${D.places[p.place].name}: отряд едва выбрался. Счёт волн не изменился.`); say('place', { z: p.z, id: p.place, win: 0 }); for (const o of D.stories) if (s.evs[o.id] && o.pick.some(x => [...x.out, ...x.bad].includes('boss:' + p.place))) { delete s.evs[o.id]; if (o.not) delete s.fl[o.not]; } // история позовёт ещё раз
        Object.assign(p, { place: '', wave: w, phase: 'rest', foes: [], fields: [] }); ev(p, { e: 'wipe' }); return REST; }
      if (bagSpend(p.z, 'revive')) { p.units.forEach(x => { x.hp = x.hpm; x.st = {}; }); log(p, 'boss', 'Свиток возрождения сгорает. Отряд встаёт.'); say('revive', { z: p.z }); ev(p, { e: 'sync' }); return d; }
      let lost = 0, lc = 0; if (!Z.raid) { for (const k in p.chest) { const n = Math.ceil(p.chest[k] / 2); lost += n; if (!(p.chest[k] -= n)) delete p.chest[k]; } lc = Math.ceil(p.coin / 2); p.coin -= lc; p.buf = p.buf || {}; p.buf.hurt = 5; } // разгром стоит дорого: половина несобранного и ранения
      log(p, 'boss', Z.raid ? `Отряд отступает: ${Z.name}.` : `Отряд разбит и отступает к привалу. Брошена половина добычи. Герои ранены на 5 волн. Счёт волн: ${Math.floor((p.wave - 1) / 10) * 10}.`);
      say('wipe', { z: p.z, lost, coin: lc });
      if (Z.raid) { p.ids = []; p.units = []; p.foes = []; p.wave = 0; ev(p, { e: 'reset' }); if (!Object.keys(p.chest).length && !p.coin) delete s.parties[p.z]; return 1; }
      p.wave = Math.floor((p.wave - 1) / 10) * 10; p.phase = 'rest'; p.foes = []; ev(p, { e: 'wipe' }); return REST * 3;
    }
    return d;
  }
  function unlock(z) {
    const main = D.zoneOrder.filter(k => !D.zones[k].raid), n = main[main.indexOf(z) + 1], best = (s.zones[z] || {}).best || 0, open = k => { if (!k || s.zones[k]) return; s.zones[k] = { best: 0, open: 1 }; s.letters.push(k); say('unlock', { z: k }); };
    if (!D.zones[z].raid && best >= D.zones[z].goal) open(n); for (const k of D.zoneOrder) if (D.zones[k].raid && D.zones[k].from === z && best >= (D.zones[k].at || 40)) open(k);
  }

  // ---------- штаб ----------
  const upCost = k => D.up[k].costs ? D.up[k].costs[up(k)] || 1e12 : Math.round(D.up[k].base * Math.pow(D.up[k].k, up(k)));
  const slots = () => 1 + s.up.barracks, tavCap = () => 2 + s.up.tavern, tavTime = () => 420 * Math.pow(.85, s.up.tavern);
  const invCap = () => 25 + s.up.storage * 5, benches = () => 2 + s.up.bench, craftSpeed = () => 1 + s.up.forge * .15;
  const upOpen = k => { const f = D.up[k].from; return !f || up(f[0]) >= f[1] && upOpen(f[0]) || up(k) > 0; };
  // постройка идёт по таймеру: чем дороже уровень, тем дольше. Разные постройки строятся одновременно
  const buildTime = k => Math.min(43200, Math.round(30 * Math.pow(upCost(k) / 50, .45))), building = k => (s.builds || {})[k] || null;
  function upgrade(k) { const c = upCost(k); if (s.coin < c || up(k) >= D.up[k].max || !upOpen(k) || building(k)) return false; const t = buildTime(k); s.coin -= c; (s.builds = s.builds || {})[k] = { left: t, tot: t }; return true; }
  function built(k) { s.up[k] = up(k) + 1; if (k === 'drill' || k === 'arms') s.heroes.forEach(refresh); if (k === 'recruit') s.tavern.unshift(newHero(D.jobChain[up(k) - 1])); say('built', { up: k }); }
  function tickBuilds(dt) { for (const k in s.builds || {}) { const b = s.builds[k]; b.left -= dt; if (b.left <= 0) { delete s.builds[k]; built(k); } } }
  function join(id) { // новый герой сразу идёт в отряд, где есть место
    const z = D.zoneOrder.filter(k => s.parties[k] && !D.zones[k].raid).reverse().find(k => P(k).ids.length && P(k).ids.length < D.zones[k].size); if (!z) return ''; send(z, [...P(z).ids, id]); s.teams[z] = P(z).ids.slice(); return z;
  }
  // Цена найма: чем больше гильдия, тем дороже. Хорошие черты и редкий класс поднимают цену, плохие сбивают
  function hireCost(h) { const q = (h.tr || []).reduce((a, t) => a + ({ good: .25, bad: -.15, mixed: .08 }[D.traits[t].kind] || 0), 1) + (h.lv - 1) * .1; return Math.max(5, Math.round(15 * Math.pow(s.heroes.length, 1.5) * Math.max(.5, q) * (D.jobs[h.cls] ? D.jobs[h.cls].hire : 1) / 5) * 5); }
  function recruit(i) { if (s.heroes.length >= slots()) return false; const c = s.tavern[i] && hireCost(s.tavern[i]); if (!s.tavern[i] || s.coin < c) return false; s.coin -= c; const h = s.tavern.splice(i, 1)[0]; if (!h) return false; s.heroes.push(h); know(h.cls); return h; }
  // отпустить героя: койка свободна, но в дорогу ему дают денег, и чем он опытнее, тем больше
  const leaveCost = h => 20 * h.lv * h.lv;
  function dismiss(id) { const h = hero(id), z = where(id); if (!h || s.heroes.length < 2 || s.coin < leaveCost(h)) return false; s.coin -= leaveCost(h); if (z) recall(z, id); Object.keys(h.eq).forEach(k => unequip(h, k, 1)); s.heroes = s.heroes.filter(x => x !== h); return true; }
  // чего не хватает и сколько стоит докупить: материалы за монеты впятеро дороже продажи
  function lackMat(rec) { const l = Object.keys(rec).filter(m => has(m) < rec[m]).map(m => [m, rec[m] - has(m)]); return l.some(([m]) => D.items[m].quest || !s.seen[m]) ? null : { l, c: l.reduce((a, [m, n]) => a + Math.ceil(D.items[m].price * n * 5), 0) }; }
  function buyMats(rec, extra = 0) { const q = lackMat(rec); if (!q || !q.l.length || s.coin < q.c + extra) return false; s.coin -= q.c; q.l.forEach(([m, n]) => add(m, n, 1)); return true; }
  // дерево класса: узел на 5, 10 и 15 уровнях. Вершина стоит ресурс класса. Выбор навсегда
  const nodeCost = h => (h.laws || []).length === 2 ? D.jobs[h.cls].mat : null;
  const canNode = h => !!D.jobs[h.cls] && (h.laws || []).length < 3 && h.lv >= CAPS[(h.laws || []).length + 1];
  const nodeReady = h => { if (!canNode(h)) return false; const c = nodeCost(h); return !c || has(c[0]) >= c[1]; }; // можно выбрать прямо сейчас: и уровень есть, и ресурс вершины
  function learnNode(id, n) { const h = hero(id); if (!h || !canNode(h) || !D.nextNodes(h).some(x => x.id === n)) return false; const c = nodeCost(h); if (c && !take(c[0], c[1])) return false; h.laws = [...(h.laws || []), n]; h.xp = 0; cnt('node'); refresh(h); noteLinks(h); say('promo', { h: id }); return true; }

  // ---------- сумка отряда: расходники, которые мастер применяет сам ----------
  const STACK = 5, bagCap = () => up('apoth'), bagOf = z => { s.bags = s.bags || {}; const b = s.bags[z] = s.bags[z] || []; while (b.length < bagCap()) b.push(null); return b; };
  function bagPut(z, i, it) { const b = bagOf(z); if (i < 0 || i >= bagCap() || !D.items[it] || D.items[it].kind !== 'use') return false; if (b[i] && b[i].it !== it) bagTake(z, i); const n = Math.min(STACK - (b[i] ? b[i].n : 0), has(it)); if (n <= 0) return false; take(it, n); b[i] = { it, n: (b[i] ? b[i].n : 0) + n }; return true; }
  function bagTake(z, i) { const b = bagOf(z), x = b[i]; if (!x) return false; s.inv[x.it] = has(x.it) + x.n; b[i] = null; return true; }
  function bagSpend(z, it) { const b = bagOf(z), i = b.findIndex(x => x && x.it === it); if (i < 0) return false; if (!--b[i].n) b[i] = null; return true; }
  // на кого действует расходник: hero живой герой, fallen упавший, foe враг, party и foes все сразу, any без цели и вне боя
  function useBag(z, i, tg) {
    const p = P(z), b = bagOf(z), x = b[i]; if (!p || !x || !p.ids.length) return false; const d = D.items[x.it], U = d.use, fight = p.phase === 'fight' && alive(p.foes).length > 0;
    if (U.on !== 'any' && !fight) return false;
    const M = { u: -1, side: 0, id: 0, name: 'Мастер', hp: 0, hpm: 1, L: {}, a: { atk: U.pow || 0 }, st: {}, p: {} }; // от чьего имени действует расходник
    const hs = alive(p.units), fs = alive(p.foes).filter(f => !f.inv);
    let ts = U.on === 'hero' ? hs.filter(h => tg && h.id === tg.hero) : U.on === 'fallen' ? p.units.filter(h => h.hp <= 0) : U.on === 'foe' ? fs.filter(f => tg && f.u === tg.foe) : U.on === 'foes' ? fs : hs;
    if (U.on !== 'any' && !ts.length) return false;
    log(p, 'skill', `Мастер: ${d.name}`); if (fight && (ts[0] || hs[0])) ev(p, { e: 'trick', a: (ts[0] || hs[0]).u, name: d.name, fx: U.fx || 'light' });
    const mend = (t, v) => { if (t.st.wither) v *= .5; v = Math.min(t.hpm - t.hp, Math.round(v)); if (v > 0) { t.hp += v; ev(p, { e: 'heal', a: t.u, d: t.u, v, hp: t.hp }); } };
    const hurt = (t, v) => { const e = D.enemies[t.key] || {}, an = e.anti || ''; if (e.rule === 'stone') v = Math.min(v, t.hpm * .08); if (an.includes('hard')) v = Math.min(v, t.hpm * .15); if (e.rule === 'arms' && alive(p.foes).some(q => q !== t && !q.boss)) v *= .2; raw(p, M, t, v, 'bomb'); if (t.hp <= 0) die(p, t, hs[0]); };
    const put = (t, id, n, o) => { if (o && o.focus) { afflict(p, M, t, id, n); if (t.st[id]) t.st[id].focus = 1; } else if (id === 'hot') { t.st.hot = { t: n, m: n, ...o }; ev(p, { e: 'st', d: t.u, id, t: n }); } else afflict(p, M, t, id, n, 0, o && o.own); };
    if (U.revive) for (const t of ts) { t.hp = Math.round(t.hpm * U.revive); t.st = {}; ev(p, { e: 'revive', d: t.u, hp: t.hp }); }
    for (const t of ts) {
      if (U.cure) for (const k of Object.keys(t.st)) if (!D.status[k].good) cure(p, t, k, 'снято');
      if (U.heal) mend(t, U.heal); if (U.healp) mend(t, t.hpm * U.healp);
      if (U.hot) put(t, 'hot', U.hot[1], { v: U.hot[0] }); if (U.hotp) put(t, 'hot', U.hotp[1], { pct: U.hotp[0] });
      if (U.mana) { const c = t.cost || 50, q = Math.min(U.mana, c - t.mp); t.mp += q; t.bank = (t.bank || 0) + U.mana - q; }
      if (U.ward) { t.ward = Math.max(t.ward || 0, Math.round(t.hpm * U.ward)); ev(p, { e: 'ward', d: t.u, v: t.ward }); }
      if (U.sac) { t.hp = Math.max(1, Math.round(t.hp / 2)); for (const h of hs) put(h, 'fury', 3); }
      if (U.summon) { t.mob = [...(t.mob || []).filter(m => !m.scroll), ...Array.from({ length: U.summon[3] || 1 }, () => ({ k: 'm_' + U.summon[0], t: U.summon[1], v: U.summon[2], big: 1, scroll: 1 }))].slice(-10); }
      if (U.pack) for (const m of t.mob || []) { m.v = (m.v || .22) * U.pack; m.t += 2; }
      if (U.drain) { t.mp = 0; t.bank = 0; }
      if (U.strip) { if (t.ward) { t.ward = 0; ev(p, { e: 'ward', d: t.u, v: 0 }); } for (const k of Object.keys(t.st)) if (D.status[k].good) cure(p, t, k, 'сорвано'); }
      if (U.st) put(t, U.st[0], U.st[1], { focus: U.focus });
      if (U.st2) put(t, U.st2[0], U.st2[1]);
      if (U.dot) put(t, U.dot[0], U.dot[2], { own: U.dot[1] });
      if (U.exec && t.hp > 0) { if (t.boss) hurt(t, t.hpm * .1); else if (t.hp / t.hpm < U.exec) hurt(t, t.hp); else hurt(t, t.hpm * .1); }
      if (U.dmg && t.hp > 0) hurt(t, U.dmg);
    }
    if (U.shift) for (const h of hs) for (const k of Object.keys(h.st)) if (!D.status[k].good) { const q = h.st[k], f = pick(alive(p.foes).filter(v => !v.inv)); cure(p, h, k, 'сброшено'); if (f) afflict(p, M, f, k, q.t, 0, q.v); }
    if (U.hush) for (const t of [...hs, ...fs]) put(t, 'silence', U.hush);
    if (U.light) p.lit = (p.lit || 0) + U.light;
    if (U.buf) { p.buf = p.buf || {}; p.buf[U.buf] = (p.buf[U.buf] || 0) + (U.n || 5); }
    delete p.rep[0]; if (!--x.n) b[i] = null; ev(p, { e: 'sync' }); s.tot.used = (s.tot.used || 0) + 1;
    if (fight && !alive(p.foes).length) p.t = Math.min(p.t || 0, .3);
    return true;
  }
  function setSworn(id, k) { const h = hero(id); if (!h || !D.canSworn(h)) return false; h.foe = h.foe === k ? '' : k; const z = where(id), u = z && P(z).units.find(x => x.id === id); if (u) u.sworn = h.foe; return true; }
  function surrender(z) { const p = P(z); if (!p || p.phase !== 'fight') return false; p.wave = Math.max(0, p.wave - 1); p.foes = []; p.q = []; p.phase = 'rest'; p.t = 0; p.dl = REST; p.units.forEach(x => { x.st = {}; x.mob = []; x.hp = Math.max(1, Math.round(x.hpm * .5)); x.mp = 0; }); log(p, 'sys', 'Отряд отступил и переводит дух.'); ev(p, { e: 'reset' }); return true; }
  // найденные сочетания: имя открывается, когда оно впервые сложилось у кого-нибудь
  function noteLinks(h) { for (const l of links(h).on) if (!s.combos[l.name]) { s.combos[l.name] = 1; s.coin += 240; say('combo', { h: h.id, name: l.name }); } }
  // уязвимости: открываются ударом нужного вида или после 30 побед
  const soft = k => { const e = D.enemies[k], all = (s.kills[k] || 0) >= 30, f = l => l.map(x => [x, all || !!(s.soft[k] || {})[x]]); return { weak: f(e.weak), hard: f(e.hard) }; };
  // склад: force кладёт вещь даже в полный склад, чтобы ничего не терялось
  const has = it => s.inv[it] || 0, used = () => Object.keys(s.inv).length;
  function add(it, n, force) { if (!s.inv[it] && used() >= invCap() && !force) return false; s.inv[it] = has(it) + n; s.seen[D.baseId(it)] = 1; return true; }
  function take(it, n) { if (has(it) < n) return false; s.inv[it] -= n; if (!s.inv[it]) delete s.inv[it]; return true; }
  const SLOTS = ['h', 'w', 'a', 'n', 'o', 'b'];
  const cursed = it => !!(it && D.items[D.baseId(it)].cursed && !(s.clean || {})[D.baseId(it)]), mute = h => stats(h).neg.int;
  function uncurse(h, k) { const it = h.eq[k]; if (!cursed(it) || !take('uncurse', 1)) return false; s.clean = s.clean || {}; s.clean[D.baseId(it)] = 1; return true; }
  const fits = (h, it) => { const d = D.items[it], L = line(h); return d.kind === 'gear' && !(D.jobs[h.cls] && D.jobs[h.cls].bare && 'waho'.includes(d.slot)) && (!'hab'.includes(d.slot) || !!d.giant === h.tr.includes('giant')) && (!d.need || d.need === (d.slot === 'w' ? L.weapon : L.armor)); };
  function equip(h, it, force) { if (cursed(h.eq[D.items[it].slot])) return false; if (!fits(h, it) || !force && whim(h, it) || !take(it, 1)) return false; const k = D.items[it].slot; if (h.eq[k]) add(h.eq[k], 1, 1); h.eq[k] = it; refresh(h); noteLinks(h); return true; }
  // насколько герой станет сильнее, если наденет вещь
  function gain(h, it) { if (cursed(it) || cursed(h.eq[D.items[it].slot])) return 0; const k = D.items[it].slot, o = h.eq[k], was = power(h); h.eq[k] = it; const v = power(h) - was; if (o) h.eq[k] = o; else delete h.eq[k]; return v; }
  const suits = it => s.heroes.filter(h => fits(h, it)).map(h => ({ h, v: h.eq[D.items[it].slot] === it ? 0 : gain(h, it), no: whim(h, it) })).sort((a, b) => b.v - a.v);
  function unequip(h, k, silent) { if (!h.eq[k] || cursed(h.eq[k])) return; add(h.eq[k], 1, 1); delete h.eq[k]; if (!silent) refresh(h); }
  function equipBest(h) { // возвращает, сколько вещей сменилось и от чего герой отказался
    let n = 0; const no = [];
    for (const k of SLOTS) {
      const l = Object.keys(s.inv).filter(it => D.items[it].slot === k && fits(h, it)).map(it => [it, gain(h, it)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
      for (const [it] of l) if (whim(h, it)) no.push(it); else { equip(h, it); n++; break; }
    }
    return { n, no };
  }
  // улучшение вещи в кузне: из рюкзака или прямо на герое
  // улучшение занимает верстак, как ковка: вещь уходит в кузню и возвращается владельцу, когда готова
  const upgTime = it => { const d = D.items[D.baseId(it)]; return Math.round((d.time || [0, 30, 90, 240, 480, 1200, 3600][d.tier] || 240) * (.5 + .5 * D.lvl(it))); };
  function canUpg(it) { const u = D.upg(it); return !!u && s.jobs.length < benches() && s.coin >= u.coin && Object.keys(u.mats).every(m => has(m) >= u.mats[m]); }
  function giveBack(j, it) { const h = j.hero && hero(j.hero), sl = D.items[it].slot; if (h && (!h.eq[sl] || D.items[it].cursed)) { if (h.eq[sl]) add(h.eq[sl], 1, 1); h.eq[sl] = it; h.ok[D.baseId(it)] = 1; refresh(h); } else add(it, 1, 1); }
  function improve(it, h) {
    const u = D.upg(it); if (!u || !canUpg(it) || !(h ? h.eq[D.items[it].slot] === it : has(it))) return false; s.coin -= u.coin; for (const m in u.mats) take(m, u.mats[m]);
    if (h) { delete h.eq[D.items[it].slot]; refresh(h); } else take(it, 1); const t = upgTime(it); s.jobs.push({ it: u.to, left: t, tot: t, up: it, hero: h ? h.id : 0 }); return u.to;
  }
  function saveSet(k) { s.sets[k] = s.heroes.map(h => [h.id, { ...h.eq }]); }
  function loadSet(k) {
    const set = (s.sets[k] || []).filter(([id]) => hero(id)); let miss = 0;
    set.forEach(([id]) => { const h = hero(id); Object.keys(h.eq).forEach(q => unequip(h, q, 1)); });
    set.forEach(([id, eq]) => { const h = hero(id); for (const q in eq) if (!equip(h, eq[q], 1)) miss++; refresh(h); });
    return miss;
  }
  function autosell() { let c = 0; if (!up('clerk')) return 0; for (const it in s.auto) { const x = has(it) - s.auto[it]; if (x > 0) c += sell(it, x); } return c; }
  // Прилавок: проданное не превращается в монеты сразу. Вещи ложатся лотами, покупатели приходят по одному и забирают по лоту
  const LOT = 20, mktCap = () => 3 + up('shop'), mktTime = () => 45 * Math.pow(.9, up('shop')), mktFree = () => mktCap() - (s.mkt || []).length;
  function sell(it, n) { n = Math.min(n, has(it), mktFree() * LOT); if (n <= 0) return 0; s.mkt = s.mkt || []; take(it, n); const c = worth(it, n); for (let k = n; k > 0; k -= LOT) s.mkt.push({ it, n: Math.min(LOT, k) }); return c; }
  function unsell(i) { const l = (s.mkt || [])[i]; if (!l) return false; s.mkt.splice(i, 1); s.inv[l.it] = has(l.it) + l.n; if (!s.mkt.length) s.mktT = 0; return true; }
  function market(dt) { if (!(s.mkt || []).length) { s.mktT = 0; return; } s.mktT = (s.mktT || 0) + dt; const T = mktTime(); while (s.mktT >= T && s.mkt.length) { s.mktT -= T; const l = s.mkt.shift(), c = worth(l.it, l.n); s.coin += c; s.tot.sold += l.n; say('sold', { it: l.it, n: l.n, c }); } if (!s.mkt.length) s.mktT = 0; }
  const worth = (it, n) => Math.round(n * D.items[it].price * (1 + up('shop') * .05));
  function collect(z) {
    let got = {}, left = 0, coin = 0;
    for (const k of z ? [z] : Object.keys(s.parties)) {
      const p = P(k); if (!p) continue; coin += p.coin; s.coin += p.coin; p.coin = 0;
      for (const it in p.chest) {
        const n = p.chest[it];
        if (it in s.auto && !has(it) && s.auto[it] === 0) { s.coin += worth(it, n); coin += worth(it, n); s.tot.sold += n; delete p.chest[it]; got[it] = (got[it] || 0) + n; }
        else if (add(it, n)) { got[it] = (got[it] || 0) + n; delete p.chest[it]; } else left++;
      }
      if (!p.ids.length && !Object.keys(p.chest).length) delete s.parties[k];
    }
    coin += autosell(); return { got, left, coin };
  }
  const canCraft = it => { const r = D.items[it].rec; return !!r && Object.keys(r).every(m => has(m) >= r[m]); };
  const pay = it => { if (R() < up('thrift') * .05) return 1; const r = D.items[it].rec; for (const m in r) take(m, r[m]); return 0; }; // 1, если материалы не потрачены
  function craft(it, auto) {
    if (s.jobs.length >= benches() || !canCraft(it)) return false;
    const free = pay(it); s.jobs.push({ free, it, left: D.items[it].time, auto: !!auto }); return true;
  }
  function cancel(i) { const j = s.jobs.splice(i, 1)[0]; if (j && j.up) { const u = D.upg(j.up); giveBack(j, j.up); for (const m in u.mats) add(m, u.mats[m], 1); s.coin += u.coin; return; } if (j && !j.wait && !j.free) { const r = D.items[j.it].rec; for (const m in r) add(m, r[m], 1); } }
  function tickJobs(dt) {
    let left = dt * craftSpeed(); const fin = [];
    for (let i = s.jobs.length - 1; i >= 0; i--) {
      const j = s.jobs[i]; let q = left, guard = 0;
      while (q > 0 && guard++ < 3000) {
        if (j.wait) { if (!canCraft(j.it)) break; j.free = pay(j.it); j.wait = 0; j.left = D.items[j.it].time; }
        if (j.left > q) { j.left -= q; break; }
        if (j.up) { giveBack(j, j.it); cnt('upg'); fin.push(j.it); s.jobs.splice(i, 1); break; }
        q -= j.left; add(j.it, 1, 1); s.tot.crafts++; fin.push(j.it);
        if (j.it in s.auto) autosell();
        if (j.auto) { j.wait = 1; j.left = 0; } else { s.jobs.splice(i, 1); break; }
      }
    }
    for (const it of new Set(fin)) say('craft', { it, n: fin.filter(x => x === it).length }); return fin;
  }
  function newOrder() {
    const zs = Object.keys(s.zones).filter(z => !D.zones[z].raid), pool = [];
    const tierOf = { forest: ['wood', 'fiber', 'copper', 'pelt', 'fang'], salt: ['salt', 'chitin', 'feather', 'iron'], crypt: ['bone', 'shroud', 'silver'] };
    zs.forEach(z => pool.push(...(tierOf[z] || D.zones[z].mats || [])));
    if (R() < .3) { const g = Object.values(D.items).filter(i => i.kind === 'gear' && !i.rare && !i.odd && !i.giant && i.tier <= D.maxTier(s)); const i = pick(g); return { w: ri(1, 1e6), it: i.id, n: ri(1, 2), k: 1.9 }; }
    return { w: ri(1, 1e6), it: pick(pool), n: ri(3, 9) * 5, k: 2.4 };
  }
  const orderPay = o => Math.round(D.items[o.it].price * o.n * o.k * (1 + up('board') * .12)) + 10;
  function fillOrders() { while (s.orders.length < 3) s.orders.push(newOrder()); }
  function deliver(i) { const o = s.orders[i]; if (!take(o.it, o.n)) return 0; const c = orderPay(o); s.coin += c; cnt('orders'); s.orders[i] = newOrder(); return c; }
  function swapOrder(i) { if (s.ordT > 0) return false; s.orders[i] = newOrder(); s.ordT = 120; return true; }

  // ---------- задания ----------
  const questVal = q => q.pay ? Object.entries(q.pay).reduce((a, [m, n]) => a + Math.min(n, has(m)), 0) : Math.max(0, q.val(s) - (s.qs[q.id] || 0));
  const questDone = q => questVal(q) >= q.need, questOpen = q => q.id in s.qs;
  function openQuests() { // новые задания появляются, когда выполнены прежние или открыта земля
    for (const q of D.quests) if (!questOpen(q) && !s.qd[q.id] && (!q.zone || s.zones[q.zone]) && (q.after || []).every(x => s.qd[x])) { s.qs[q.id] = q.run ? q.val(s) : 0; say('quest', { id: q.id }); }
  }
  function claim(id) { const q = D.quests.find(x => x.id === id); if (!q || s.qd[id] || !questOpen(q) || !questDone(q)) return false; for (const m in q.pay) take(m, q.pay[m]); s.qd[id] = 1; s.coin += q.give.coin || 0; if (q.give.item) add(q.give.item[0], q.give.item[1], 1); openQuests(); return q; }
  // лучший состав: перебирает сочетания и учитывает, кто с кем ладит
  function bestTeam(z) {
    const n = D.zones[z].size, l = s.heroes.filter(h => { const w = where(h.id); return !w || w === z; }).map(h => [h, power(h)]).sort((a, b) => b[1] - a[1]).slice(0, 10); let best = [], bv = -1;
    const go = (i, t) => { if (t.length === n || i === l.length) { const hs = t.map(x => x[0]), v = t.reduce((a, [h, pw]) => a + pw * (1 + mood(h, hs.filter(q => q !== h)).v * .04), 0) * (hs.some(h => cls(h).pas.mend) ? 1.15 : 1); if (v > bv) { bv = v; best = hs; } return; } go(i + 1, [...t, l[i]]); if (l.length - i - 1 + t.length >= n) go(i + 1, t); };
    go(0, []); return best.map(h => h.id);
  }
  const claimable = () => D.quests.filter(q => !s.qd[q.id] && questOpen(q) && questDone(q));

  // ---------- время ----------
  function tick(dt, sp) {
    s.tot.time += dt; gates();
    for (const z of Object.keys(s.parties)) {
      const p = P(z); if (!p || !p.ids.length) continue;
      p.repT += dt * sp; p.t += dt * sp; let g = 0;
      if (p.phase === 'event') { p.t = 0; if (quiet || p.z !== watch) leave(p); else { p.tale.end -= dt; if (p.tale.end <= 0) leave(p); } continue; }
      while (p.t >= p.dl && p.ids.length && g++ < 200000) { p.t -= p.dl; p.dl = step(p); }
    }
    if (!quiet) s.evT = Math.max(0, (s.evT || 0) - dt);
    for (const k in s.rt || {}) s.rt[k] = Math.max(0, s.rt[k] - dt); s.ordT = Math.max(0, s.ordT - dt);
    market(dt); friends(); openQuests();
    if (!s.lock) { s.tavT += dt; const T = tavTime(); while (s.tavT >= T) { s.tavT -= T; const rare = D.jobChain.filter(e => D.jobOpen(e, s)), h = newHero(rare.length && R() < .3 ? (R() < .5 ? rare[rare.length - 1] : pick(rare)) : pick(BASE)); h.lv = 1 + up('rooms'); s.tavern.push(h); if (s.tavern.length > tavCap()) s.tavern.shift(); say('guest', {}); } }
    tickJobs(dt); tickBuilds(dt);
  }
  const awayCap = () => (12 + up('beam') * 2) * 3600;
  function offline(sec) {
    sec = Math.min(sec, awayCap()); quiet = true;
    const b = { waves: s.tot.waves, crafts: s.tot.crafts, lv: s.heroes.reduce((a, h) => a + h.lv, 0) }, zn = Object.keys(s.zones).length;
    for (let t = 0; t < sec; t += 30) tick(Math.min(30, sec - t), 1);
    quiet = false;
    return { sec, waves: s.tot.waves - b.waves, crafts: s.tot.crafts - b.crafts, lv: s.heroes.reduce((a, h) => a + h.lv, 0) - b.lv, zone: Object.keys(s.zones).length > zn };
  }
  function save() { // бой не сохраняется, волна начнётся заново
    return JSON.stringify({ ...s, t: Date.now(), parties: Object.fromEntries(Object.entries(s.parties).map(([z, p]) => [z, { z, ids: p.ids, wave: done(p), chest: p.chest, coin: p.coin, rep: p.rep, repT: p.repT, buf: p.buf, next: p.next }])) });
  }
  function load(txt) {
    const o = JSON.parse(txt); if (!o || o.v !== 1 || !Array.isArray(o.heroes) || !o.up) throw new Error('bad save');
    if (o.g !== 2 || o.heroes.some(h => !D.jobs[h.cls])) return fresh(); // сохранения до классов не переносятся
    const old = s, base = JSON.parse(JSON.stringify(fresh()));
    try {
      s = { ...base, ...o, wel: o.wel ?? FRIENDS.length, opt: { ...base.opt, ...o.opt }, up: { ...base.up, ...o.up }, tot: { ...base.tot, ...o.tot } };
      const fix = h => {
        if (!D.chars[h.ch]) h.ch = Object.keys(D.chars)[h.id * 5 % 9]; h.tr = h.tr.filter(t => D.traits[t]); h.ok = h.ok || {}; h.eq = slotFix(h.eq); for (const k in h.eq) h.ok[D.baseId(h.eq[k])] = 1; };
      const slotFix = eq => Object.fromEntries(Object.values(eq || {}).filter(i => D.items[i]).map(i => [D.items[i].slot, i])); // раньше всё, кроме оружия и брони, лежало в одном слоте
      for (const k in s.sets) s.sets[k] = s.sets[k].map(([id, eq]) => [id, slotFix(eq)]);
      s.heroes.forEach(fix); s.tavern.forEach(fix); s.heroes.forEach(h => know(h.cls));
      if (!o.qs) { s.qs = {}; for (const q of D.quests) if (!q.pay && !s.qd[q.id] && (!q.zone || s.zones[q.zone]) && q.val(s) >= q.need) s.qs[q.id] = 0; } // выполненное раньше не пропадает
      if (s.tot.waves >= 12 && !s.fl.g_map) { for (const k in GATES) s.fl['g_' + k] = 1; if (Object.keys(s.auto).length || s.tot.waves > 60) s.up.clerk = 1; } // кто уже играл, ничего не теряет
      openQuests();
      for (const k of ['el', 'ess', 'dust', 'brews', 'tries', 'cl5']) delete s[k]; // следы прежнего стола элементов
      if (s.cl) { s.up.recruit = Math.max(s.up.recruit || 0, ...Object.keys(s.cl).map(c => D.jobChain.indexOf(c) + 1)); delete s.cl; } // классы, открытые заданиями, остаются
      if (!o.combos) { s.combos = {}; s.heroes.forEach(h => links(h).on.forEach(l => { s.combos[l.name] = 1; })); } s.keep = s.keep || {}; s.evs = s.evs || {}; s.fl = s.fl || {}; s.diary = s.diary || [];
      for (const z in s.parties) { if (!D.zones[z]) { delete s.parties[z]; continue; } const p = s.parties[z]; p.ids = p.ids.filter(hero); Object.assign(p, { log: [], units: [], foes: [], q: [], phase: 'walk', t: 0, dl: WALK }); muster(p); }
    } catch (e) { s = old; throw e; }
    return s;
  }
  const unit = u => { for (const z in s.parties) { const p = s.parties[z], x = p && [...(p.units || []), ...(p.foes || [])].find(q => q.u === u); if (x) return x; } return null; };
  return { leaveCost, upgTime, buildTime, building, setSworn, bagCap, bagOf, bagPut, bagTake, useBag, unsell, mktCap, mktTime, mktFree, nodeCost, canNode, nodeReady, learnNode, surrender, gate, title, hireCost, cursed, mute, uncurse, shopBuy, lackMat, buyMats, charge, story, choices, choose, go, tell, owner, get s() { return s; }, bus, unit, fresh, load, save, tick, offline, stats, power, cls, line, cap, need, promoCost, send, recall, where, canUpg, improve, mood, spark, mates, bestTeam, skillOf, claim, claimable, questOpen, questVal, openQuests, trickOf, trickNeed, trickCost, canTrick, learnTrick, rank, laws, links, traitsOf, cap4: CAPS, soft, SLOTS, gain, suits, whim, loves, persuade, bribe, temper, hero, party, dark, alive, refresh, upCost, upgrade, upOpen, worth, awayCap, slots, tavCap, tavTime, invCap, benches, craftSpeed, recruit, join, friends, dismiss, has, used, take, add, fits, equip, unequip, equipBest, saveSet, loadSet, sell, autosell, collect, canCraft, craft, cancel, orderPay, deliver, swapOrder, chestCap: () => CHEST + up('carts') * 200, setWatch: z => watch = z, setQuiet: q => quiet = q };
})();
if (typeof module !== 'undefined') module.exports = Game;

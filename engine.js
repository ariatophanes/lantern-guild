// Правила игры без интерфейса. Работает и в браузере, и в node для проверки баланса.
const Game = (() => {
  const R = Math.random, ri = (a, b) => a + Math.floor(R() * (b - a + 1)), pick = a => a[Math.floor(R() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const CAPS = [0, 5, 15, 30, 50, 75, 100, 100], TIER = [1, 1.12, 1.24, 1.32, 1.4, 1.48, 1.6], // пороги уровней по ступеням дерева и множитель силы за каждую
    XPN = [0,25,36,86,153,219,343,517,749,1045,1409,1838,2323,2851,3407,4036,4773,5575,6442,7377,8390,9494,10709,12066,13606,15385,17475,19970,22994,26710,30846,35155,39965,45312,51231,57755,64912,72723,81204,90361,100186,110662,121752,133403,145544,158079,170890,183836,196749,209436,223262,238921,255252,272283,290049,308589,327953,348199,369394,391618,414964,439535,465454,492859,521906,552773,585660,620794,658430,698855,742391,789402,840295,895532,955628,1011655,1061449,1113431,1167814,1224838,1284773,1347919,1414614,1485232,1560188,1639946,1725017,1815972,1913442,2018129,2130810,2252351,2383713,2525968,2680311,2848073,3030744,3229993,3447688,3685930], ACT = 1.1, WALK = 1.6, REST = 10, CHEST = 600;
  let s, watch = null, quiet = false, uid = 1;
  const bus = []; // сообщения для интерфейса: {k, ...}
  const say = (k, o) => { if (!quiet) bus.push({ k, ...o }); };
  // Что когда появляется. Новичок видит поход, героев, кузню, склад, таверну и заказы; остальное приходит, когда пригодится
  const GATES = { mix: () => false, quests: s => s.tot.waves >= 6 || s.tot.time >= 120, map: s => s.tot.waves >= 9 || s.tot.time >= 180 || s.tavern.length > 0 && s.heroes.length >= slots(), shop: s => s.tot.time >= 900 || Object.keys(s.zones).length > 1, dreams: s => s.tot.time >= 1500 };
  const gate = k => !!s.fl['g_' + k];
  // Чего не хватает для дела: улучшения надетых вещей и новые вещи, которые кому-то из героев подойдут и сделают его сильнее.
  // Только материалы открытых земель и только если хватит одной партии. Возвращает [материал, сколько не хватает]
  const WANT_MAX = 40;
  function wantMat(mats, tier) {
    const rs = []; for (const h of s.heroes) for (const k in h.eq) { const u = D.upg(h.eq[k]); if (u) rs.push([u.mats]); }
    for (const x of Object.values(D.items)) if (x.kind === 'gear' && x.rec && !x.rare && !x.cursed && x.tier <= tier && x.tier >= tier - 1 && !has(x.id)) rs.push([x.rec, x.id]);
    while (rs.length) {
      const [rec, it] = rs.splice(Math.floor(R() * rs.length), 1)[0], l = Object.keys(rec).filter(m => has(m) < rec[m] && mats.includes(m) && rec[m] - has(m) <= WANT_MAX);
      if (l.length && (!it || s.heroes.some(h => fits(h, it) && gain(h, it) > 0))) { const m = l[Math.floor(R() * l.length)]; return [m, rec[m] - has(m)]; }
    }
    return null;
  }
  // Лавка редкостей: шесть случайных товаров, меняются раз в пять минут игры. В половине завозов одна партия материала нужна для крафта
  function restock() {
    const zs = Object.keys(s.zones).filter(z => !D.zones[z].raid), tier = D.maxTier(s), l = [], pick = a => a[Math.floor(R() * a.length)], k = .8 + R() * .5;
    const mats = [...new Set(zs.flatMap(z => [...D.zones[z].forage, ...D.zones[z].pool.flatMap(x => D.enemies[x[0]].drops.map(q => q[0]))]))].filter(m => D.items[m].kind === 'mat' && !D.items[m].quest);
    const want = R() < .5 ? wantMat(mats, tier) : null;
    for (let i = 0; i < 2; i++) { const w = i ? null : want, m = w ? w[0] : pick(mats), n = Math.max(w ? w[1] : 0, 8 + Math.floor(R() * 20)); if (!l.some(x => x.it === m)) l.push({ k: 'item', it: m, n, c: Math.ceil(D.items[m].price * n * 3.5 * k * (1 - up('changer') * .08)), was: D.items[m].price * n * 5 }); }
    const gear = Object.values(D.items).filter(x => x.kind === 'gear' && x.rec && !x.rare && !x.cursed && x.tier <= tier && x.tier >= tier - 1 && !Object.keys(x.rec).some(m => D.items[m].quest)); if (gear.length) { const g = pick(gear); l.push({ k: 'item', it: g.id, n: 1, c: Math.round(g.price * 2.6 * k) }); }
    
    if (R() < .45) { const cs = Object.values(D.items).filter(x => x.cursed && x.tier <= tier + 1); const c = pick(cs); l.push({ k: 'item', it: c.id, n: 1, c: Math.round(c.price * 2 * k) }); }
    const r = R() / (1 + up('backdoor') * .25); if (r < .1) l.push({ k: 'item', it: 'revive', n: 1, c: 30000 * tier }); // цена растёт с землями: около десяти часов дохода
    else if (r < .45 && s.tot.time >= (s.xpT || 0)) l.push({ k: 'xp', n: 1, c: Math.round(300 * zs.length * zs.length * k) });
    while (l.length < 6) { const j = pick(['junk1', 'junk2', 'junk3']); if (l.some(x => x.it === j)) break; l.push({ k: 'item', it: j, n: 1, c: D.items[j].price * 6 }); }
    s.shop = { t: s.tot.time + 300, l, n: ((s.shop || {}).n || 0) + 1, seen: 0 };
  }
  function shopBuy(i) {
    const x = s.shop && s.shop.l[i]; if (!x || x.sold) return false; if (s.coin < x.c) return false;
    if (x.k === 'item') { if (!add(x.it, x.n)) return false; } else if (x.k === 'xp') { const top = need(8 * Object.keys(s.zones).filter(z => !D.zones[z].raid).length + 4); s.xpT = s.tot.time + 43200; s.heroes.forEach(h => learn(h, Math.min(need(h.lv), top) * .5)); } // учебник учит тому, что гильдия уже повидала, и новый привозят не раньше чем через полдня
    s.coin -= x.c; x.sold = 1; return true;
  }
  function gates() { if (gate('shop') && (!s.shop || s.tot.time >= s.shop.t)) restock(); if (gate('quests') && (!s.rq || s.rq.done) && s.tot.time >= (s.rqT = s.rqT || s.tot.time + 1200)) rqNew(); for (const k in GATES) if (!gate(k) && GATES[k](s)) { s.fl['g_' + k] = 1; say('gate', { g: k }); } }

  const cls = h => D.jobOf(h.cls, h.laws || []), line = h => D.lines[h.ln];
  const title = h => cls(h).name === D.jobs[h.cls].name ? cls(h).name : `${cls(h).name}, ${D.jobs[h.cls].name.toLowerCase()}`; // архетип: класс и чем он ещё владеет
  // ранг: класс и по единице за каждый узел дерева. От ранга зависят сила и предел уровня
  const rank = h => 1 + (h.laws || []).length;
  const cap = h => CAPS[rank(h)];
  const need = l => XPN[Math.min(l, XPN.length - 1)] || 25; // 5 уровень за десять минут, 15 за несколько часов, 30 за сутки с лишним игры, сотый за месяцы
  const promoCost = t => [0, 40, 400, 3000][t];

  // черты: goodOnly для первых героев, дальше бывают всякие. Великан приходит редко
  function rollTraits(ln, goodOnly) {
    const out = [], ok = t => { const q = D.traits[t]; return !out.includes(t) && !(q.only && !q.only.includes(ln)) && !(q.not && q.not.includes(ln)) && !D.apart.some(l => l.includes(t) && out.some(x => l.includes(x))); };
    const from = f => { const l = Object.keys(D.traits).filter(t => !D.traits[t].rare && f(D.traits[t]) && ok(t)); if (l.length) out.push(pick(l)); };
    if (goodOnly) { from(q => q.kind === 'good' && q.v < 2); return out; }
    if (R() < .09 * (1 + up('well') * .25)) { const l = Object.keys(D.traits).filter(t => D.traits[t].rare && ok(t)); if (l.length) out.push(pick(l)); }
    from(q => q.kind === 'good'); if (R() < .75) from(q => q.kind !== 'good'); if (R() < .4) from(() => true);
    return out;
  }
  const isF = n => /[ая]$/.test(n) && !['Лука', 'Савва', 'Кузьма', 'Гаврила', 'Добрыня'].includes(n);
  const newHero = (e, traits) => { const ln = D.ess[e].line, busy = new Set([...(s && s.heroes || []), ...(s && s.tavern || [])].map(h => h.name)), free = D.names.filter(n => !busy.has(n)), name = pick(free.length ? free : D.names); return { id: s.nid++, name, f: isF(name) ? 1 : 0, ln, start: e, cls: e, laws: [], lv: 1, xp: 0, tr: traits || rollTraits(ln), eq: {}, aim: 'any', ch: pick(Object.keys(D.chars)), ok: {} }; };
  const BASE = D.jobStart;

  function fresh() {
    s = { v: 1, nid: 1, coin: 60, t: Date.now(), speed: 1, heroes: [], tavern: [], tavT: 0, wel: 0, lock: false, inv: { wood: 10, fiber: 10, copper: 6, pelt: 6 }, seen: {}, auto: {}, jobs: [], up: {}, parties: {}, zones: { forest: { best: 0, open: 1 } }, kills: {}, orders: [], ordT: 0, known: {}, sets: {}, teams: {}, soft: {}, combos: {}, keep: {}, evs: {}, fl: {}, diary: [], evT: 100, evN: 0, evLast: '', cnt: {}, qd: {}, qs: {}, letters: ['forest'], raidWins: 0, raidT: 0, cls: [], tot: { waves: 0, crafts: 0, sold: 0, time: 0 }, opt: { music: .5, sfx: .7 } };
    for (const k in D.up) s.up[k] = 0;
    s.g = 2; s.heroes.push(Object.assign(newHero('warrior', ['brawn']), { ch: 'sunny' }));
    s.heroes.forEach(h => know(h.cls));
    Object.keys(s.inv).forEach(i => s.seen[i] = 1);
    rqMake(); fillOrders(); openQuests();
    return s;
  }
  // Первые товарищи: [элемент, черты, характер, после какой волны, или через сколько секунд]
  const FRIENDS = [['archer', ['swift'], 'dandy', 1, 25], ['cleric', ['kind'], 'lazy', 3, 75], ['mage', [], '', 5, 120], ['thief', ['nimble'], '', 7, 170]];
  function friends(all) {
    while (s.wel < FRIENDS.length && (all || s.tot.waves >= FRIENDS[s.wel][3] || s.tot.time >= FRIENDS[s.wel][4])) { const [e, tr, ch] = FRIENDS[s.wel++], h = newHero(e, tr); if (ch) h.ch = ch; h.hold = 1; s.tavern.push(h); say('friend', { name: h.name }); }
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
    for (const e of D.full(h.laws || [])) eat(D.laws[e].law); for (const k in h.eq) { const d = D.items[h.eq[k]]; if (d) { eat(d.law); eat(d.lawAll); } }
    for (const m of mates || []) for (const k in m.eq) { const d = D.items[m.eq[k]]; if (d) eat(d.lawAll); } return o;
  }
  // место в строю: впереди бьют чаще, сзади реже. Пока игрок не выбрал сам, ближний бой идёт вперёд, стрелки в середину, маги назад
  const POSW = { front: 1.25, mid: 1, back: .8 }, posOf = h => POSW[h.pos] ? h.pos : !line(h).ranged ? 'front' : line(h).magic ? 'back' : 'mid';
  function stats(h, mates, buf) {
    const c = cls(h), L = line(h), W = laws(h, mates), T = TIER[rank(h) - 1] || 1.6, mul = {}, plus = {}, sp = 1 + spark(h);
    const eat = m => { if (!m) return; for (const k in m.mul) mul[k] = (mul[k] || 1) * m.mul[k]; for (const k in m.add) plus[k] = (plus[k] || 0) + m.add[k]; };
    TR(h).forEach(t => eat(t.m)); (c.nodes || []).forEach(n => eat(n.M)); for (const k in h.eq) { const it = D.items[h.eq[k]]; if (it) eat(it.M); } const X = k => mul[k] || 1, A = k => plus[k] || 0;
    if (mates) { new Set(mates.flatMap(TR)).forEach(t => eat(t.ally)); mates.forEach(m => (cls(m).nodes || []).forEach(n => eat(n.ally))); const v = 1 + mood(h, mates).v * .04; mul.atk = X('atk') * v; mul.hp = X('hp') * v; const kin = m => m.id !== h.id && m.cls === h.cls, tw = h.tr.includes('twin') ? (mates.some(kin) ? 1.1 : .95) : mates.some(m => kin(m) && m.tr.includes('twin')) ? 1.1 : 1; mul.atk *= tw; mul.hp *= tw; }
    const b = L.base.map((v, i) => (v + L.grow[i] * (h.lv - 1)) * T * X(['con', 'dex', 'int'][i]));
    const g = { atk: 0, hp: 0, def: 0, mdef: 0, con: 0, dex: 0, int: 0, crit: 0, dodge: 0, light: 0, mana: 0, heal: 0, regen: 0, leech: 0, first: 0 };
    for (const k in h.eq) { const it = D.items[h.eq[k]]; if (it) { const m = loves(h, it.id) ? 1.1 : 1; for (const q in it.st) g[q] += it.st[q] * (it.st[q] >= 2 ? m : 1); } }
    const u = h.up || {}, uk = 1 + (h.lv - 1) * .08; g.light += (u.light || 0) * 2; // подарки из историй растут вместе с героем
    const sb = (k, v) => buf && buf[k] && v > 0 ? v * 1.25 : v, con = sb('hardy', b[0] + g.con + (u.con || 0) * uk), dex = sb('nimble', b[1] + g.dex + (u.dex || 0) * uk), int = sb('wise', b[2] + g.int + (u.int || 0) * uk), p = c.pas; // свитки силы, ловкости и ума поднимают саму характеристику
    const neg = { int: int < 0, dex: dex < 0, con: con < 0, luck: g.crit + A('crit') <= -1 }, pos = v => Math.max(0, v), mainV = L.main === 2 && neg.int ? -int * .25 : pos([con, dex, int][L.main]), brute = (neg.int ? 1.5 : 1) * (neg.con ? 1.25 : 1);
    const hp = Math.max(10, Math.round((22 + pos(con) * 6.5 + g.hp) * (1 + up('drill') * .04) * X('hp') * sp * (neg.con ? .5 : 1))), def = L.def * T + g.def + A('def'), mdef = L.mdef * T + g.mdef, crit = neg.luck ? 0 : Math.max(0, .05 + pos(dex) * .003 + g.crit + (p.crit || 0) + (W.crit || 0) + A('crit'));
    return {
      con, dex: neg.dex ? -1 : dex, int, hp, neg, dr: neg.dex ? .25 : 0, atk: brute * ((mainV * .85 + g.atk) * (1 + up('arms') * .04) + (def + mdef) * (W.defatk || 0) + hp * (W.hpatk || 0)) * X('atk') * sp * (1 + (W.golden || 0) * String(Math.floor(s.coin)).length),
      def, mdef, crit: Math.max(0, crit + (buf ? (buf.keen ? .1 : 0) - (buf.jinx ? .1 : 0) : 0)), critMul: 1.6 + A('critMul') + Math.max(0, crit - .4) * (W.critover || 0), L: W,
      acc: A('acc'), dodge: neg.dex ? 0 : g.dodge + A('dodge') + (W.dodge || 0), mana: neg.int ? 0 : (10 + g.mana + (p.mana || 0) + A('mana') + (neg.con ? 5 : 0)) * (buf && buf.dull ? .5 : 1),
      threat: (p.threat || 1) * X('threat') * (neg.luck ? .5 : 1) * POSW[posOf(h)], light: g.light + (p.light || 0), heal: 1 + g.heal + A('heal'),
      regen: g.regen + A('regen'), leech: g.leech + (p.leech || 0), first: g.first || A('first') ? 1 : 0, flat: A('flat') * rank(h),
      ranged: L.ranged ? 1 : 0, magic: L.magic ? 1 : 0, owl: A('owl') ? 1 : 0, xp: X('xp'), coin: X('coin'), tough: A('tough'), sober: A('sober'), herbal: A('herbal'), thin: A('thin'), moon: A('moon'), petm: A('petm'), finder: A('finder'), rod: A('rod'),
    };
  }
  // умение героя: свойства класса, узлов дерева и особых вещей
  const skillOf = h => { const x = Object.values(h.eq).map(i => D.items[i] && D.items[i].mod).filter(Boolean); return D.skill(cls(h), [...x, ...D.full(h.laws || [])], rank(h)); };
  const cnt = (k, n = 1) => { s.cnt[k] = (s.cnt[k] || 0) + n; };
  const LP = { critbleed: .5, critover: .05, manast: .05, dodgecrit: .08, spread: .1, over: .12, pack: .1, stack: .08, share: .3, repeat: 1, each: 1.2, split: .15, frost: .3, dotleech: .6, reflect: .3, dur: .05, healhit: .25, forever: .15, wardhit: .4, low: .3, guard: .5, twinhit: .8, kin: .3, bounce: .05, stay: .02 }; // примерная ценность свойств
  // удар за ход в долях атаки: обычные удары класса и умение, пока копится мана
  const punch = h => { const c = cls(h), k = c.job ? skillOf(h).c : null, a = stats(h); if (!k) return 1; const v = q => k[q] || 0, T = Math.max(2, Math.ceil((k.cost || 50) / Math.max(4, a.mana)));
    const area = 1 + v('splash') * .6 + v('pierce') * .3 + v('chain') * .25 + v('link') * .2 + v('pull') * .15, more = 1 + v('echo') * .5 + v('luck') * .6 + v('blink') * .1 + v('mark') * .15 + v('fury') * .25 + v('sunder') * .15 + v('rage') * .2, dot = (v('poison') + v('burn') + v('bleed')) * .5 + v('summon') * .9 + v('pet') * .5 + v('raise') * .4 + v('mend') * .5 + v('mana') * .03;
    return ((T - 1) * (c.pas.basic ?? 1) + v('shot') * (1 + v('count')) * area * more + dot) / T; };
  const power = h => { const a = stats(h), W = a.L, lw = 1 + Object.keys(W).reduce((q, k) => q + (LP[k] || 0) * W[k], 0) + links(h).on.length * .03; return Math.round((h.trick ? 1.08 : 1) * (a.atk * (1 + a.crit * (a.critMul - 1)) * 4 * punch(h) + a.hp * .35 + a.def + a.mdef) * (1 + a.dodge * .8 + a.regen * 2 + a.leech + (a.mana - 10) * .03 + (a.heal - 1) * .2 + Object.values(h.eq).reduce((q, i) => { const d = D.items[i]; return q + (d && d.mod ? .12 : 0) + (d && d.fx ? .05 + (d.lvl || 1) * .02 : 0); }, 0)) * lw + a.light); };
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
  function persuade(h, it, pay) { // уговорить можно один раз на вещь: не вышло, дальше только монеты
    if (pay) { if (s.coin < bribe(it)) return false; s.coin -= bribe(it); }
    const b = D.baseId(it); h.no = h.no || {}; if (!pay) { if (h.no[b] || h.no[it]) return false; if (R() > .4) { h.no[b] = 1; return false; } }
    h.ok = h.ok || {}; h.ok[b] = 1; delete h.no[b]; delete h.no[it]; cnt('talk'); return true;
  }

  // ---------- бой ----------
  const mates = (h, ids) => ids.filter(i => i !== h.id).map(hero).filter(Boolean);
  function heroUnit(h, ids, buf) {
    const a = stats(h, mates(h, ids), buf), c = cls(h);
    return { u: uid++, side: 0, id: h.id, name: h.name, cls: h.cls, ln: h.ln, f: h.f, size: TR(h).reduce((q, t) => q * (t.size || 1), 1), hpm: a.hp, hp: a.hp, mp: 0, a, p: { ...c.pas, pet: (c.pas.pet || 0) + (a.L.pet || 0) }, sk: skillOf(h), cost: Math.round((skillOf(h).c.cost || 50) * (1 - (a.L.cheap || 0))), trick: trickOf(h.trick), L: a.L, fx: fxOf(h), ward: 0, mob: [], st: {}, aim: h.aim, sworn: D.canSworn(h) ? h.foe : '' };
  }
  function foeUnit(key, m, z) { (s.met = s.met || {})[key] = 1; // встреченного в бою врага игра уже знает по имени
    let e = D.enemies[key]; if (e.place) { const b = D.enemies[D.zones[z].boss]; e = { ...e, hp: b.hp * e.hp * 1.2, atk: b.atk * e.atk * 1.1, def: b.def * e.def, mdef: b.mdef * e.mdef, dex: b.dex + 4 }; } // хозяин тайного места равен боссу той земли, откуда пришли
    return { u: uid++, side: 1, key, name: e.name, hpm: Math.round(e.hp * m), hp: Math.round(e.hp * m), mp: 0, fly: e.fly, flee: e.flee, turns: 0, boss: e.boss, st: {}, sks: e.skills, L: {}, fx: 0,
      inv: e.inv, p: { onhit: e.onhit && [e.onhit], night: e.night }, ward: 0, a: { atk: e.atk * m * (D.zones[z].bite || 1), def: e.def, mdef: e.mdef, dex: e.dex, crit: .05, critMul: 1.5, acc: 0, dodge: 0, mana: e.boss ? 17 : e.skills && e.skills.some(q => !q.sky) ? 10 + Math.floor(R() * 4) : 0, threat: 1, light: 0, heal: 1, regen: e.regen || 0, first: e.first ? 1 : 0, leech: e.leech || 0, flat: 0, ranged: e.ranged, magic: e.magic } };
  }
  const P = z => s.parties[z], party = z => s.parties[z];
  const alive = a => a.filter(x => x.hp > 0);
  const ev = (p, o) => { if (p.z === watch && !quiet) bus.push({ k: 'fx', ...o }); };
  const log = (p, c, t) => { if (quiet) return; p.log.unshift([c, t]); if (p.log.length > 60) p.log.pop(); p.logN = (p.logN || 0) + 1; };

  function send(z, ids) {
    if (D.zones[z].raid && (s.rt || {})[z] > 0) return false; // пройденный рейд закрыт, пока не выйдет срок
    const hurt = {}, from = {}; for (const q of Object.values(s.parties)) for (const x of q.units || []) if (ids.includes(x.id)) hurt[x.id] = x.hp > 0 ? x.hp / x.hpm : .35;
    ids.forEach(id => { const o = where(id); if (o) { if (o !== z) from[id] = o; recall(o, id); } });
    const old = P(z);
    s.parties[z] = { z, ids: ids.slice(0, psize(z)), wave: old ? done(old) : 0, chest: old ? old.chest : {}, coin: old ? old.coin : 0, buf: old && old.buf, next: old && old.next, rep: {}, repT: 0, log: [], units: [], foes: [], q: [], phase: 'walk', t: 0, dl: WALK }; if (up('kitchen')) { const b = s.parties[z].buf = s.parties[z].buf || {}; b.swift = Math.max(b.swift || 0, up('kitchen') * 2); }
    if (D.zones[z].raid) { s.parties[z].wave = 0; s.parties[z].home = from; }
    muster(P(z)); for (const x of P(z).units) if (hurt[x.id] < 1) x.hp = Math.max(1, Math.round(x.hpm * hurt[x.id])); log(P(z), 'sys', 'Отряд вышел в путь.'); // перестановка не лечит
    ev(P(z), { e: 'reset' });
  }
  const done = p => p.phase === 'fight' ? Math.max(0, p.wave - 1) : p.wave; // незаконченная волна не засчитывается
  const where = id => Object.keys(s.parties).find(z => P(z).ids.includes(id));
  // что носил отряд в этой земле: запоминается, когда герои уходят, чтобы вернуть их сюда в тех же вещах
  function kitSave(z) { const p = P(z); if (!p || !p.ids.length) return; s.kits = s.kits || {}; s.kits[z] = p.ids.map(id => [id, { ...hero(id).eq }]); }
  const kitDiff = z => ((s.kits || {})[z] || []).filter(([id]) => hero(id)).reduce((n, [id, eq]) => n + Object.keys(eq).filter(k => hero(id).eq[k] !== eq[k] && has(eq[k]) && fits(hero(id), eq[k])).length, 0);
  function kitLoad(z) { let n = 0; for (const [id, eq] of (s.kits || {})[z] || []) { const h = hero(id); if (!h) continue; for (const k in eq) if (h.eq[k] !== eq[k] && has(eq[k]) && equip(h, eq[k], 1, k)) n++; refresh(h); } return n; }
  function recall(z, id) {
    const p = P(z); if (!p) return; kitSave(z);
    p.ids = id ? p.ids.filter(x => x !== id) : [];
    p.units = p.units.filter(x => p.ids.includes(x.id)); p.wave = done(p); p.foes = []; p.q = []; p.phase = 'walk'; p.t = 0; p.dl = WALK;
    if (!p.ids.length && !Object.keys(p.chest).length && !p.coin) delete s.parties[z];
    else { p.ids.forEach(i => refresh(hero(i))); ev(p, { e: 'reset' }); }
  }
  const STATBUF = { hardy: 1, nimble: 1, wise: 1, keen: 1, jinx: 1, dull: 1 };
  function muster(p) { p.units = p.ids.map(id => heroUnit(hero(id), p.ids, p.buf)); }
  const hero = id => s.heroes.find(h => h.id === id);
  // после смены вещей или уровня обновляет бойца прямо в походе
  function refresh(h) {
    suitC = {};
    const z = where(h.id); if (!z) return;
    const x = P(z).units.find(q => q.id === h.id); if (!x) return;
    const f = x.hp / x.hpm, n = heroUnit(h, P(z).ids, P(z).buf);
    Object.assign(x, { a: n.a, hpm: n.hpm, hp: Math.max(x.hp > 0 ? 1 : 0, Math.round(n.hpm * f)), p: n.p, sk: n.sk, trick: n.trick, L: n.L, fx: n.fx, size: n.size, cls: n.cls, ln: n.ln, aim: h.aim, name: h.name, sworn: D.canSworn(h) ? h.foe : '' });
    ev(P(z), { e: 'sync' });
  }

  const dark = p => p.place ? 0 : Math.max(0, Math.min(100, D.zones[p.z].dark + (p.dkx || 0)) - (p.lit || 0) - up('glow') * 3 - alive(p.units).reduce((a, x) => a + x.a.light, 0));

  function spawn(p) {
    const Z = D.zones[p.z]; p.wave++; p.dkx = 0; bagFill(p.z);
    let keys = [], form = '';
    const nx = p.next; p.next = null; p.place = nx && nx.place;
    if (Z.raid) keys = Z.stages[p.wave - 1];
    else if (p.place) { keys = [D.places[p.place].boss]; }
    else if (nx && nx.foe) keys = [nx.foe];
    else if (p.wave % 10 === 0) keys = [Z.boss];
    else if (p.z === D.zoneOrder[0] && p.wave === 4) { keys = Array(clamp(p.ids.length + 2, 3, 5)).fill('pup'); form = 'Стая выходит из-за деревьев.'; } // первая задача бора: много слабых
    else if (p.z === D.zoneOrder[0] && p.wave === 7) keys = ['tusk']; // вторая: один толстый
    else if (p.wave % 10 === 5 && (p.wave > 5 || p.z !== D.zoneOrder[0])) { const k = Z.pool[Math.floor(p.wave / 10) % Z.pool.length][0]; keys = Array(clamp(p.ids.length + 1, 2, 5)).fill(k); form = `${D.enemies[k].name}: целый строй.`; } // строй: все одного вида, и слабое место сборки видно сразу
    else if (R() < Z.rare[1] * (1 + up('scout') * .25)) keys = [Z.rare[0]];
    else {
      const n = clamp(ri(1, 2) + (p.wave > 4 || p.z !== D.zoneOrder[0] ? 1 : 0) + (p.wave > 16 && R() < .5 ? 1 : 0), 1, p.ids.length + (p.ids.length > 1 ? 1 : 0)), tot = Z.pool.reduce((a, x) => a + x[1], 0);
      for (let i = 0; i < n; i++) { let r = R() * tot; keys.push(Z.pool.find(x => (r -= x[1]) < 0)[0]); }
    }
    const m = (Z.str || 1) * (Z.raid ? 1 : 1 + Math.min(p.wave, 40) * (Z.grow || .008) + Math.max(0, p.wave - 40) * .03); // grow: насколько каждая волна сильнее прежней. str: сила врагов этой земли. После 40-й волны растёт без конца: рекорд показывает, чего стоит сборка
    if (nx && nx.amb) keys.push(keys[0]);
    p.m = m; p.foes = keys.map(k => foeUnit(k, m, p.z)); p.phase = 'fight'; p.sky = skyFor(p, keys); p.q = []; p.round = 0; p.fell = 0; p.fields = []; p.zeal = p.zn = p.vg = 0; p.units.forEach(x => { x.once = x.fl7 = x.fl8 = x.mirc = x.spr = x.stk = x.tgt = x.xk = x.xh = x.saved = x.opened = x.undy = x.angel = x.skin = x.aveng = x.heir = x.waited = x.patx = x.mirrored = x.owed = x.mk = x.sil = x.ramp = x.decoyed = x.fs = x.slipped = x.parried = x.swapped = x.reborn = x.rise = x.svd = x.tc = x.bul = x.lastcrit = x.aimed = x.hk = x.quaked = x.lock = x.flipped = x.encore = x.doomed = x.xt = x.rewall = x.doll = 0; x.away = []; x.wall = 0; if (x.hp > 0) { if (x.L.startward) { x.ward = Math.max(x.ward || 0, Math.round(x.hpm * x.L.startward)); } if (x.L.startmana) x.mp = x.cost || 50; } trig(p, x, 'start', x); }); p.sav = p.fate = p.fh = 0;
    ev(p, { e: 'spawn' });
    if (p.omen) { const o = p.omen, me = p.units.find(x => x.id === o.h && x.hp > 0); p.omen = null; // след истории: состояние героя ложится на врагов или на своих в начале боя
      if (me) { const all = alive(p.units), ts = o.to === 1 ? alive(p.foes) : o.to === 2 ? all : all.length > 1 ? all.filter(x => x !== me) : all; log(p, o.to ? 'skill' : 'foe', `${me.name}: ${D.status[o.id].name.toLowerCase()} ${o.to === 1 ? 'на врагах' : 'на своих'}.`);
        for (const t of ts) { if (o.id === 'ward') { t.ward = Math.max(t.ward || 0, Math.round(t.hpm * .2)); ev(p, { e: 'ward', d: t.u, v: t.ward }); } else afflict(p, me, t, o.id, o.id === 'stun' ? 1 : o.to === 2 ? 3 : 2, 0, me.a.atk * .2); } } }
    if (D.enemies[keys[0]].boss) log(p, 'boss', `${D.enemies[keys[0]].name} преграждает путь.`);
    if (form) log(p, 'foe', form);
  }

  // ---------- погода, см. sky.js ----------
  function skyFor(p, keys) {
    if (p.place || p.wave < 3 || p.z === D.zoneOrder[0]) return ''; // в первой земле погоды нет: сначала надо освоиться
    const c = { rain: 0, heat: 0, ...D.skyZone[p.z] }; for (const k of new Set(keys)) if (D.skyFoe[k]) c[D.skyFoe[k][0]] += D.skyFoe[k][1];
    const x = (p.skyX = p.skyX || []).length ? p.skyX.shift() : R(), sky = x < c.rain ? 'rain' : x < c.rain + c.heat ? 'heat' : ''; if (sky && !s.fl['sky_' + sky] && p.z === watch && !quiet) { s.fl['sky_' + sky] = 1; say('sky', { sky }); } return sky;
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
    p.round++; if (p.round > 60) for (const x of alive(p.foes)) x.a.atk *= 1.1; // бой не может длиться вечно
   
    for (const x of p.units) if (x.hp <= 0 && x.rise > 0 && --x.rise === 0 && alive(p.units).length) { x.hp = Math.round(x.hpm * x.L.rebirth); x.st = {}; log(p, 'heal', `${x.name} встаёт.`); ev(p, { e: 'revive', d: x.u, hp: x.hp }); }
    for (const x of alive(p.units)) { let f;
      if (p.round === 10 && (f = fxv(x, 'hourglass'))) { log(p, 'skill', `${x.name}: песок вышел.`); ev(p, { e: 'item', d: x.u, id: f.id }); for (const q of alive(p.foes)) raw(p, x, q, q.hpm * (q.boss ? f.v / 4 : f.v), 'late'); }
      if (p.round === 6 && (f = fxv(x, 'debt')) && x.ward > 0) { const w = x.ward; x.ward = 0; ev(p, { e: 'ward', d: x.u, v: 0 }); ev(p, { e: 'item', d: x.u, id: f.id }); for (const q of alive(p.foes)) raw(p, x, q, w * f.v, 'thorn'); }
    }
    const pro = p.units.some(x => x.hp > 0 && x.L.prophet); for (const x of p.units) x.xt = x.xk = x.xh = 0; for (const x of p.foes) x.xt = 0;
    const all = [...alive(p.units), ...alive(p.foes)].map(x => [x, x.a.dex * (.85 + R() * .3) * (!x.side && p.buf && p.buf.swift ? 1.35 : 1) * (!x.side && p.buf && p.buf.slow ? .65 : 1) + (p.round === 1 && (x.a.first || !x.side && p.vg) ? 1000 : 0) + (pro && !x.side ? 5000 : 0)]);
    for (const x of alive(p.units)) for (const m of x.mob || []) { m.uid = m.uid || (p.pid = (p.pid || 0) + 1); all.push([{ u: 'p' + x.u + ':' + m.uid }, x.a.dex * (.75 + R() * .3) * (p.buf && p.buf.swift ? 1.35 : 1)]); } // у существа свой ход, чуть позже хозяина
    p.q = all.sort((a, b) => b[1] - a[1]).map(x => x[0].u);
  }
  function petTurn(p, id) { // ход существа: один удар по своей цели
    const [u, uid] = id.slice(1).split(':').map(Number), a = p.units.find(x => x.u === u), m = a && a.hp > 0 && (a.mob || []).find(q => q.uid === uid); if (!m || !alive(p.foes).length) return 0;
    const i = a.mob.indexOf(m), q = a.L.petmark && alive(p.foes).find(x => x.st.mark) || target(p, a); if (!q) return 0;
    ev(p, { e: 'turn', a: a.u, pet: i });
    hit(p, a, q, m.v || .22 * (1 + (a.L.kin || 0)) * (m.k === 'ghost' ? 1 + (a.L.ghostup || 0) : 1), { w: 'pet', phys: !m.big, reach: 1, c: a.sk.c, load: m.big ? .5 : .2, pi: i });
    if (a.L.petmark && q.hp > 0 && !q.st.mark) afflict(p, a, q, 'mark', 2); if (m.big && a.L.petsap && q.hp > 0) sap(p, q, a.L.petsap, a);
    ev(p, { e: 'end', a: a.u, mp: a.mp, st: terms(a.st), mob: mobs(a), ward: a.ward });
    return ACT * .35;
  }

  function chance(p, a, d) { // шанс попасть
    if (d.st.held || d.st.link) return .98; if (a.st.veil) return .99;
    const dk = dark(p); let c = .94 - (d.a.dex - a.a.dex) * .008 + a.a.acc - d.a.dodge;
    if (a.side === 0) c += a.p.night ? dk * .004 : -dk * .006;
    if (a.st.fog) c -= .3;
    if (!d.side) { if (d.L.backrow && p.units.slice(0, p.units.indexOf(d)).some(x => x.hp > 0)) c -= d.L.backrow; if (d.L.bleeddodge) c -= d.L.bleeddodge * alive(p.foes).filter(x => x.st.bleed).length; if (p.round <= 1) c -= Math.max(0, ...p.units.map(x => x.hp > 0 && x.L.foresee || 0)); }
    if (a.side) { const n = d.p.night; c += n ? -dk * .005 : dk * .002; }
    if (!d.side && p.round <= 1) { const hr = fxv(d, 'hare'); if (hr) c *= 1 - hr.v; }
    if (!d.side && d.L.firstblade && a.st.taunt && a.st.taunt.duel && a.st.taunt.by === d.u) { a.dn = (a.dn || 0) + 1; if (a.dn % 5 === 0) return .99; c = 1 - (1 - c) * 1.5; }
    return clamp(c, !d.side && p.round <= 1 && fxv(d, 'hare') ? 0 : .2, .99);
  }
  function hit(p, a, d, mul, o = {}) {
    if (d.hp <= 0) return 0;
    const magic = a.a.magic && !o.phys;
    const fs = !a.side && a.L.firststun && !a.fs && o.w !== 'pet', slip = a.side && !d.side && d.L.slip && !d.slipped, must = o.sure || fs || a.aimed || a.L.marksure && d.st.mark || !a.side && a.L.hawkeye && !a.hk && o.w !== 'pet'; if (slip) d.slipped = 1; if (a.aimed && o.w !== 'pet') a.aimed = 0;
    if (slip || !must && R() > chance(p, a, d)) { log(p, a.side ? 'foe' : 'us', `${a.name} мажет по цели «${d.name}».`); ev(p, { e: 'miss', a: a.u, d: d.u, o: o.w, i: o.i }); if (!a.side && a.L.missmana) { a.mp = Math.min(a.cost || 50, a.mp + a.L.missmana); ev(p, { e: 'mana', d: a.u, mp: a.mp }); } if (d.L.dodgecrit) d.sure = 1; if (d.L.dodgesure) d.aimed = 1; trig(p, d, 'dodge', a); if (!d.side && d.L.windblade && d.hp > 0 && (d.xt || 0) < d.L.windblade) { d.xt = (d.xt || 0) + 1; p.q.unshift(d.u); } if (!d.side && d.L.riposte && d.hp > 0 && a.hp > 0 && o.w !== 'counter') hit(p, d, a, d.L.riposte, { w: 'counter' }); return 0; }
    let dm = a.a.atk * mul * (.88 + R() * .24) * aimMul(a, d) * gearMul(p, a, d);
    const dk = dark(p); if (dk && (a.p.night || a.a.owl)) dm *= 1 + dk * .006 * (o.dark || 1);
    const L = a.L, sts = Object.keys(d.st).length; if (L.each && !a.side) dm *= 1 + L.each * sts; if (L.low) dm *= 1 + L.low * (1 - a.hp / a.hpm); if (L.frost && d.st.chill) dm *= 1 + L.frost; if (L.wardhit && a.ward > 0) dm += a.ward * L.wardhit * Math.min(1, mul);
    if (L.pack && o.w === 'pet') dm *= 1 + L.pack;
    if (L.ramp && a.ramp) dm *= 1 + L.ramp * a.ramp; if (L.shadowhit && a.st.veil) dm *= 1 + L.shadowhit; if (L.stunhit && d.st.stun) dm *= 1 + L.stunhit; if (L.hunt && (o.w === 'pet' ? d.arrow === a.u : d.bit === a.u)) dm *= 1 + L.hunt;
    if (!a.side && (d.st.root || d.st.link)) { const r = Math.max(0, ...p.units.map(x => x.hp > 0 && x.L.rootdmg || 0)); if (r) dm *= 1 + r; }
    const luck = o.c && o.w && !['pet', 'more'].includes(o.w) && o.c.luck && R() < o.c.luck; if (luck) { dm *= 2 + (L.luckx || 0); if (d.side) p.coin += 1 + Math.floor(p.wave / 8); } else if (L.unluck && o.c && o.c.luck && o.w === 'skill') a.mp = Math.min(a.cost || 50, a.mp + L.unluck);
    const sure = a.sure; if (sure) a.sure = sure > 1 ? sure - 1 : 0; let crit = sure || R() < a.a.crit + (o.crit || 0) + (a.st.veil ? .5 : 0) + (d.st.chill && o.c ? o.c.frail || 0 : 0); if (crit && d.L.calm && d.lastcrit) crit = false; d.lastcrit = crit ? 1 : 0; if (crit) dm *= a.a.critMul; if (crit && L.bare && d.side) (d.bare = d.bare || {})[a.u] = 1; if (a.side && a.st.bleed && a.st.bleed.flay) dm *= a.boss ? .75 : .5;
    if (d.fly && !d.st.held && !d.st.link && !a.a.ranged && !o.reach) dm *= .3;
    if (d.st.shock) dm *= 1.2; if (!d.side && d.a.rod && isElec(o)) dm *= 1.3; if (!a.side && a.sworn && d.key === a.sworn) dm *= 1.1; if (a.st.fury) dm *= 1.3; if (d.st.mark) dm *= 1.25; if (a.st.weak) dm *= .75 - (a.st.weak.x || 0); if (a.st.mark && a.st.mark.x) dm *= 1 - a.st.mark.x; if (L.bigboss && d.boss) dm *= 1 + L.bigboss; if (L.lone && !a.side) dm *= 1 + L.lone * Math.max(0, 4 - alive(p.units).length); if (d.L.lone && !d.side) dm *= Math.max(.3, 1 - d.L.lone * .4 * Math.max(0, 4 - alive(p.units).length)); if (L.opener && !a.side && !a.opened) { a.opened = 1; dm *= L.opener; }
    const aff = d.side && a.sk ? affinity(d, a.sk.els, o.c && o.w ? 1 : .5) : 1; dm *= aff; { const b = p.buf || {}; if (!a.side && b.brave) dm *= 1.25; if (!a.side && b.curse) dm *= .8; if (!d.side && b.tough) dm *= .75; if (!d.side && b.frail) dm *= 1.2; if (d.a.dr) dm *= 1 - d.a.dr; if (b.hurt) dm *= a.side ? 1.15 : .8; }
    const el = isElec(o), fire = isFire(o), wet = !!d.st.wet, sun = !!d.st.sun, main = o.w === 'skill'; if (el && wet) dm *= D.skyRule.elec; if (fire && wet) dm *= D.skyRule.soak; if (fire && sun) dm *= D.skyRule.sear; if (a.st.sun) dm *= D.skyRule.faint;
    const re = o.c ? reactions(p, a, d, o.c) : []; if (re.includes('shatter')) dm *= 1.6;
    if (main && el && wet) { re.push('flash'); if (!a.side) { cnt('flash'); cnt('arc'); } } if (main && fire && sun) { re.push('sear'); if (!a.side) cnt('sear'); }
    const df = (magic ? d.a.mdef : d.a.def) * (o.c && o.c.sunder && o.w || crit && a.st.veil && L.shadowcut || d.bare && d.bare[a.u] ? 0 : o.c && o.w && L.pen ? 1 - Math.min(1, L.pen) : 1); dm *= 70 / (70 + df);
    if (d.p.tough) dm *= 1 - d.p.tough;
    if (!d.side) { const ag = Math.max(0, ...p.units.map(x => x.hp > 0 && x.L.aegis || 0)); if (ag) dm *= 1 - ag; if (d.st.brace) dm *= .8; if (magic && d.L.magres) dm *= 1 - d.L.magres; if (d.L.furyguard && d.st.fury) dm *= 1 - d.L.furyguard; if (d.L.mobguard && d.mob.length) dm *= 1 - d.L.mobguard; if (d.L.bigguard && d.mob.some(m => m.big)) dm *= 1 - d.L.bigguard;
      if (a.side && !p.fh && p.units.some(x => x.hp > 0 && x.L.omen)) { p.fh = 1; dm *= .5; } }
    dm = Math.max(1, Math.round(dm - d.a.flat));
    if (!d.side && d.L.cavebear && d.st.fury) dm = Math.min(dm, Math.ceil(d.hpm * d.L.cavebear));
    if (!a.side && d.side && a.L.hawkeye && !a.hk && o.w !== 'pet') { a.hk = 1; dm = Math.max(dm, Math.round(d.boss ? d.hpm * .25 : d.hp + (d.ward || 0))); }
    const AN = d.side && d.key ? D.enemies[d.key].anti || '' : '', RU = d.side && d.key ? D.enemies[d.key].rule : '';
    if (d.inv) { ev(p, { e: 'block', d: d.u, i: o.i }); return 0; }
    if (AN.includes('brittle')) dm = Math.max(1, Math.round(dm * (crit ? 2 : .5))); // стекло: точный удар колет, простой скользит
    if (RU === 'phase' && (Math.floor((d.turns || 0) / 2) % 2 ? magic : !magic)) dm = 1; if (RU === 'arms' && p.foes.some(x => x.hp > 0 && x !== d && !x.boss)) dm = Math.max(1, Math.round(dm * .2));
    if (AN.includes('hard')) dm = Math.min(dm, Math.ceil(d.hpm * .15)); if (RU === 'stone') dm = Math.min(dm, Math.ceil(d.hpm * .08));
    if (a.side && a.key && (D.enemies[a.key].anti || '').includes('drain') && !d.side && d.mp > 0) { d.mp = Math.max(0, d.mp - 15); ev(p, { e: 'mana', d: d.u, mp: d.mp }); }
    if (!d.side && !deep) { const g = p.units.find(x => x !== d && x.hp > 1 && x.L.guard); if (g) { const v = Math.min(g.hp - 1, Math.round(dm * Math.min(.5, g.L.guard))); if (v > 0) { dm -= v; raw(p, a, g, v, 'guard'); back(p, g, a, v); } } }
    if (d.st.late) d.st.late.v += Math.round(dm * .35);
    if (!d.side && a.side && !o.nopet && o.w !== 'thorn' && o.w !== 'counter') { const l = []; for (const x of p.units) if (x.hp > 0) for (const m of x.mob || []) if (petKind(m.k).life !== 'beast' || m.hp > m.hpm * .35) l.push([x, m]); // существа стоят впереди и принимают часть ударов, раненый зверь отходит за спину хозяина
      if (l.length) { const wt = l.reduce((n, e) => n + (petKind(e[1].k).lure || 1), 0); if (R() < Math.min(.45, .09 * wt)) { let r = R() * wt, e = l[0]; for (const q of l) { r -= petKind(q[1].k).lure || 1; if (r <= 0) { e = q; break; } } petHit(p, a, e[0], e[1], mul, o.i); return 0; } } }
    if (!d.side && a.side && d.L.decoy && !d.decoyed) { const q = d.mob.findIndex(m => m.big); if (q >= 0) { d.decoyed = 1; const m = d.mob[q]; log(p, 'skill', `${d.name}: удар принял помощник.`); ev(p, { e: 'block', d: d.u, i: o.i }); petDie(p, d, m); return 0; } }
    if (!d.side && d.fx) { // вещи того, кого бьют
      let f; if ((f = fxv(d, 'secondskin')) && (d.skin || 0) < f.v) { d.skin = (d.skin || 0) + 1; ev(p, { e: 'block', d: d.u, i: o.i }); ev(p, { e: 'item', d: d.u, id: f.id }); return 0; }
      const i = p.units.indexOf(d), nb = [p.units[i - 1], p.units[i + 1]].filter(x => x && x.hp > 0), sh = nb.length && (fxv(d, 'shoulder') || nb.map(x => fxv(x, 'shoulder')).find(Boolean)); if (sh) dm *= 1 - sh.v;
      if ((f = fxv(d, 'rear')) && alive(p.units).length === 1) dm *= .7;
      if ((f = fxv(d, 'manashield')) && d.mp > 0) { const per = d.hpm * .01, v = Math.min(Math.round(dm * f.v), Math.floor(d.mp * per)); if (v > 0) { dm -= v; d.mp = Math.max(0, d.mp - Math.ceil(v / per)); ev(p, { e: 'mana', d: d.u, mp: d.mp }); } }
      if (f = fxv(d, 'delay')) { const v = Math.round(dm * f.v); d.owed = (d.owed || 0) + v; dm -= v; }
      dm = Math.max(0, Math.round(dm));
    }
    const full = dm;
    if (!d.side && a.side && dm > 0) { const g = p.units.find(x => x.hp > 0 && x !== d && x.L.bulwark && x.ward > 0); if (g) { const v = Math.min(dm, g.ward); g.ward -= v; dm -= v; ev(p, { e: 'ward', d: g.u, v: g.ward }); if (!dm) { ev(p, { e: 'block', d: d.u, i: o.i }); return 1; } } }
    const hadW = d.ward > 0; if (hadW && o.c && o.w && L.wardcut) d.ward = Math.round(d.ward * (1 - Math.min(1, L.wardcut)));
    if (d.ward > 0) { const wb = 1 + (L.wardbreak || 0), w = Math.min(d.ward, dm * wb); d.ward = Math.round(d.ward - w); dm = Math.max(0, Math.round(dm - w / wb)); const g = d.wall && p.units.find(x => x.u === d.wall[0] && x.hp > 0); if (g && g.L.voidarch && a.hp > 0 && a.side !== d.side) raw(p, g, a, w / wb * g.L.voidarch, 'thorn'); if (d.ward <= 0 && d.wall) { d.ward = 0; if (g && a.hp > 0 && g.L.wallburst) raw(p, g, a, d.wall[1] * g.L.wallburst, 'thorn'); if (g && g.L.voidarch && !d.rewall) { d.rewall = 1; d.ward = d.wall[1]; ev(p, { e: 'ward', d: d.u, v: d.ward }); } else d.wall = 0; } if (!dm) { ev(p, { e: 'block', d: d.u, i: o.i }); back(p, d, a, full, 1); return 1; } }
    if (!d.side && dm >= d.hp && a.side) { // знаки: двойник или паладин принимают смертельный удар
      const q = d.L.mirage ? d.mob.findIndex(m => m.big) : -1, pal = q < 0 && p.units.find(x => x.hp > 0 && x !== d && x.L.paladin);
      if (q >= 0) { const m = d.mob[q]; log(p, 'skill', `${d.name}: удар забрал двойник.`); ev(p, { e: 'block', d: d.u, i: o.i }); petDie(p, d, m); return 0; }
      if (pal) { log(p, 'skill', `${pal.name} принимает удар: ${d.name} стоит.`); ev(p, { e: 'block', d: d.u, i: o.i }); raw(p, a, pal, dm * 2, 'guard', o.i); return 0; } }
    if (!d.side && dm >= d.hp) { const sv = () => (d.svd || 0) < 2 && (d.svd = (d.svd || 0) + 1); // не больше двух спасений от смерти на героя за бой
      if (d.L.undying && !d.undy && sv()) { d.undy = 1; dm = d.hp - 1; } else if (!d.angel && p.units.some(x => x.hp > 0 && x.L.angel) && sv()) { d.angel = 1; dm = d.hp - 1; }
      else if (!p.fate && p.units.some(x => x.hp > 0 && x !== d && x.L.fate) && sv()) { p.fate = 1; log(p, 'skill', `${d.name}: не судьба.`); ev(p, { e: 'miss', a: a.u, d: d.u, o: o.w, i: o.i }); return 0; }
      else if (!p.sav && p.units.some(x => x.hp > 0 && x !== d && x.L.savior) && sv()) { p.sav = 1; dm = d.hp - 1; } }
    d.hp = Math.max(0, d.hp - dm);
    if (L.mower && o.c && o.w && o.w !== 'pet' && d.side && dm > 0 && !a.side) { const s = Math.min(Math.round(dm * L.mower * (d.boss ? .25 : 1)), (a.hpm0 = a.hpm0 || a.hpm) * 2 - a.hpm, d.hpm - 1); if (s > 0) { d.hpm -= s; d.hp = Math.min(d.hp, d.hpm); a.hpm += s; a.hp += s; } }
    if (L.exec && d.side && !d.boss && d.hp > 0 && d.hp < d.hpm * L.exec) { dm += d.hp; d.hp = 0; }
    tally(p, a, 'd', dm); tally(p, d, 't', dm);
    log(p, a.side ? 'foe' : 'us', `${a.name}: ${o.w === 'pet' ? 'зверь бьёт' : o.w === 'counter' ? 'ответный удар' : 'удар'} по цели «${d.name}», ${dm}${crit ? ', крит!' : ''}`);
    ev(p, { e: 'hit', a: a.u, d: d.u, v: dm, crit, hp: d.hp, o: o.w, i: o.i, pi: o.pi, luck: luck ? 1 : 0, hop: o.hop, aff: aff > 1.05 ? 1 : aff < .95 ? -1 : 0 });
    for (const k of re) ev(p, { e: 'react', d: d.u, k, i: o.i });
    if (L.hunt) { if (o.w === 'pet') d.bit = a.u; else d.arrow = a.u; } if (fs) { a.fs = 1; if (d.hp > 0) afflict(p, a, d, 'stun', 1, o.i); } if (crit && L.critsap) sap(p, d, L.critsap, a);
    if (d.side && d.hp > 0 && (L.witherhit && o.w !== 'pet' || L.witherskill && o.w === 'skill')) afflict(p, a, d, 'wither', 2, o.i);
    if (!a.side && d.side) { // знаки эволюции нападающего
      if (L.archmage && o.c && o.w && o.w !== 'pet' && d.hp > 0) { afflict(p, a, d, 'burn', 3, o.i); afflict(p, a, d, 'chill', 2, o.i); afflict(p, a, d, 'shock', 3, o.i); }
      if (L.titan && !a.quaked && o.w !== 'pet') { a.quaked = 1; for (const x of alive(p.foes)) if (x !== d) raw(p, a, x, a.hpm * L.titan, 'thorn', o.i); }
      if (L.dragon && o.w !== 'pet') { if (a.lock && a.lock !== d.u) a.lock = 0; if (d.hp > 0 && (d.boss || d.st.stun)) { a.lock = d.u; if (!d.boss && d.st.stun) d.st.stun.t = Math.max(d.st.stun.t, 2); } }
    }
    if (!d.side && a.side && d.L.hag && d.doll && dm > 0) { const x = p.foes.find(q => q.u === d.doll && q.hp > 0); if (x) raw(p, d, x, dm, 'mirror', o.i); }
    if (!d.side && a.side && d.L.basilisk && d.st.fury && !a.a.ranged && a.hp > 0 && d.hp > 0 && (!a.boss || (a.tk || 0) - (a.pet0 === undefined ? -9 : a.pet0) >= 3)) { a.pet0 = a.tk || 0; afflict(p, d, a, 'stun', a.st.poison ? 2 : 1); }
    if (a.a.leech) heal(p, a, a, dm * a.a.leech, 1);
    if (a.side && a.key && D.enemies[a.key].rule === 'jelly' && d.hp > 0) { if (d.ward && !wardlock(p)) { d.ward = 0; ev(p, { e: 'ward', d: d.u, v: 0 }); } afflict(p, a, d, 'weak', 2); }
    if (a.side && a.key && d.hp > 0) { const an = D.enemies[a.key].anti || ''; if (an.includes('wither')) afflict(p, a, d, 'wither', 2); if (an.includes('parch') && R() < .5) afflict(p, a, d, 'dry', 2); }
    for (const oh of a.p.onhit || []) if (d.hp > 0 && R() < oh[1]) afflict(p, a, d, oh[0], oh[2]);
    if (o.st && d.hp > 0 && R() < o.st[1]) afflict(p, a, d, o.st[0], o.st[2]);
    if (crit && L.critbleed && d.hp > 0) afflict(p, a, d, 'bleed', 3, o.i, dm * L.critbleed);
    if (L.cut && d.hp > 0 && R() < L.cut) afflict(p, a, d, 'bleed', 3, o.i);
    if (o.c && d.hp > 0) infect(p, a, d, o.c, L.pack && o.w === 'pet' ? 1 : o.load || 1, o.i);
    if (re.includes('boom')) burst(p, a, d, o.i);
    if (re.includes('feast')) heal(p, a, a, a.hpm * .08, 0, `«${D.react.feast.name}»`);
    if (d.st.link) share(p, a, d, dm, o.i);
    if (re.includes('flash')) leap(p, a, d, dm, o.i);
    if (a.L.twinhit && o.w !== 'pet' && d.side !== a.side) { const x = pick(alive(d.side ? p.foes : p.units).filter(q => q !== d)); if (x) raw(p, a, x, dm * a.L.twinhit, 'mirror', o.i); }
    if (re.includes('arc')) { const n = pick(alive(a.side ? p.units : p.foes).filter(x => x !== d)); if (n) hit(p, a, n, mul * .6, { w: 'chain', i: o.i, sure: 1, reach: 1 }); }
    if (d.hp <= 0) die(p, d, a); else { trig(p, d, 'hurt', a, dm); if (d.hp < d.hpm * .34) trig(p, d, 'low', a); }
    if (crit) trig(p, a, 'crit', d); back(p, d, a, full, hadW); if (AN.includes('thorn') && a.hp > 0 && !a.side) raw(p, d, a, dm * .25, 'thorn'); if (RU === 'glass' && d.mir && a.hp > 0 && !a.side && o.w !== 'pet') raw(p, d, a, dm * .35, 'thorn');
    if (d.side && !a.side && a.hp > 0 && d.hp > 0 && !deep) { if (AN.includes('counter') && R() < .5 || RU === 'volley') raw(p, d, a, d.a.atk * (RU === 'volley' ? .35 : .5), 'thorn'); if (!a.a.ranged) { if (AN.includes('hot')) afflict(p, d, a, 'burn', 2); if (AN.includes('cold')) afflict(p, d, a, 'chill', 1); } }
    return dm;
  }
  // урон мимо брони: сдача, отражённое лечение, чужие шишки
  function raw(p, a, d, v, id, i) { v = Math.max(1, Math.round(v)); if (d.hp <= 0) return 0; v = Math.min(v, d.hp); d.hp -= v; tally(p, a, 'd', v); tally(p, d, 't', v); ev(p, { e: 'dot', d: d.u, v, hp: d.hp, id, i }); if (d.hp <= 0) die(p, d, a); return v; }
  function back(p, d, a, v, w) { const r = (d.L.reflect || 0) + ((w === undefined ? d.ward > 0 : w) && d.L.wardback || 0); if (r && d.hp > 0 && a.side !== d.side && a.hp > 0) raw(p, d, a, v * r, 'thorn'); }
  // инструменты ступеней: сжечь ману, сорвать усиление, снять состояние, проводить помощника
  const wardlock = p => p.units.some(x => x.hp > 0 && x.L.wardlock);
  function sap(p, d, n, to) { if (!d.side || d.hp <= 0 || !(d.mp > 0)) return; const v = Math.min(d.mp, n); d.mp -= v; ev(p, { e: 'mana', d: d.u, mp: d.mp }); if (to && to.hp > 0) { to.mp = Math.min(to.cost || 50, to.mp + v); ev(p, { e: 'mana', d: to.u, mp: to.mp }); } }
  function strip(p, a, d, take) { const k = Object.keys(d.st).find(x => D.status[x].good); if (k) { const q = d.st[k]; cure(p, d, k, 'сорвано'); if (take && a.hp > 0) { a.st[k] = { ...q, t: Math.max(2, q.t) }; ev(p, { e: 'st', d: a.u, id: k, t: a.st[k].t }); } } else if (d.ward > 0) { const w = d.ward; d.ward = 0; ev(p, { e: 'ward', d: d.u, v: 0 }); if (take && a.hp > 0) { a.ward = (a.ward || 0) + Math.round(Math.min(w, a.hpm * .3)); ev(p, { e: 'ward', d: a.u, v: a.ward }); } } }
  const BAD = ['stun', 'charm', 'silence', 'root', 'poison', 'burn', 'bleed', 'weak', 'mark', 'chill', 'shock', 'fog', 'wither', 'dry', 'bait', 'link', 'held', 'late', 'sun'];
  function cleanse1(p, x) { const k = BAD.find(q => x.st[q]); if (k) cure(p, x, k, 'снято'); return !!k; }
  // Существа стоят перед героями: у каждого своё здоровье, по ним бьют, они гибнут. Общего срока у них нет, у каждого вида своя цена потери
  const PETS = { wolf: { hp: .5, life: 'beast', name: 'Волк' }, m_boar: { hp: .9, life: 'beast', name: 'Кабан', lure: 2 }, m_cat: { hp: .6, life: 'beast', name: 'Фамильяр', lure: .5 }, m_turret: { hp: 1, life: 'mech', name: 'Турель', fix: 2 }, m_golem: { hp: 1.5, life: 'mech', name: 'Голем', fix: 5, lure: 2 }, m_bones: { hp: .35, life: 'dead', name: 'Скелет' }, ghost: { hp: .25, life: 'dead', name: 'Поднятый враг' }, m_twin: { hp: 0, life: 'illusion', name: 'Двойник' } };
  const petKind = k => PETS[k] || { hp: .3, life: 'dead', name: 'Помощник' }, mobs = a => (a.mob || []).map(m => m.k + '|' + Math.max(1, Math.round((m.hp || 1) / (m.hpm || 1) * 100)) + '|' + Math.max(0, Math.round(m.hp || 1)) + '|' + (m.hpm || 1)); // вид, доля здоровья, здоровье и его предел: сцене хватает строки
  const bond = (id, k) => { const h = hero(id), b = h && h.pets && h.pets[k]; return petKind(k).life === 'beast' && b ? Math.min(.4, Math.floor((b.w || 0) / 10) * .02) : 0; }, tameTime = h => D.notame ? 1 : Math.round(300 * (1 + h.lv / 50)); // новый зверь приходит через пять-пятнадцать минут, привязанность к прежнему теряется
  const petSync = (p, x, v) => ev(p, { e: 'mobs', d: x.u, mob: mobs(x), v });
  function mkPet(p, a, k, o = {}) { // новое существо хозяина. Вернёт null, если места нет, зверь ещё не приручен или машина в починке
    const K = petKind(k), h = hero(a.id), wide = a.L.builder || a.L.boneking, all = p.units.reduce((n, x) => n + (x.mob || []).length, 0); a.mob = a.mob || [];
    if (a.mob.length >= (wide ? 6 : 4) || all >= (wide ? 8 : 6)) return null;
    if (K.life === 'beast' && h && h.petd && h.petd[k] && a.mob.filter(m => m.k === k).length + h.petd[k].length >= (o.max || 1)) return null;
    if (K.life === 'mech' && p.fix && p.fix[a.id + k] > 0) return null;
    const b = bond(a.id, k), pm = 1 + Math.max(0, ...p.units.map(x => x.a && x.a.petm || 0)), hpm = k === 'm_twin' ? 1 + (a.L.stay || 0) : Math.max(1, Math.round(a.hpm * K.hp * (1 + .15 * (k === 'ghost' ? a.L.ghoststay || 0 : a.L.stay || 0)) * (1 + b)));
    const m = { k, t: 99, hp: hpm, hpm, ...o.m }; if (m.v) m.v *= (1 + b) * pm; if (k !== 'm_twin') m.hp = m.hpm = Math.round(m.hpm * pm); a.mob.push(m); return m; }
  function petHit(p, a, x, m, mul, i) { // враг попал по существу
    let dm = m.k === 'm_twin' ? 1 : Math.max(1, Math.round(a.a.atk * (mul || 1) * (.85 + R() * .3) * 70 / (70 + x.a.def))); // броня у существа хозяйская
    if (x.L.matriarch && x.hp > 0) dm = Math.min(dm, m.hp - 1);
    m.hp -= dm; ev(p, { e: 'block', d: x.u, i, pet: 1 }); if (m.hp <= 0) petDie(p, x, m); else petSync(p, x, m.k === 'm_twin' ? 0 : dm); }
  function petDie(p, x, m) { const K = petKind(m.k), h = hero(x.id); x.mob = x.mob.filter(q => q !== m);
    if (K.life === 'beast' && h) { ((h.petd = h.petd || {})[m.k] = h.petd[m.k] || []).push(tameTime(h)); if (h.pets) delete h.pets[m.k]; log(p, 'boss', `${K.name} погиб: ${x.name}. Новый придёт через ${Math.ceil(tameTime(h) / 60)} мин.`); say('pet', { id: x.id, k2: m.k }); }
    else if (K.life === 'mech') { if (!x.L.rebuild) (p.fix = p.fix || {})[x.id + m.k] = K.fix; log(p, 'foe', `${K.name} сломана: ${x.name}.`.replace('Голем сломана', 'Голем сломан')); }
    else log(p, 'foe', `${K.name} ${K.life === 'illusion' ? 'рассеялся' : 'разбит'}: ${x.name}.`);
    petSync(p, x); lost(p, x, m, 2); }
  function lost(p, a, m, gone) { // помощник уходит: его прогнали (1) или убили (2)
    if (gone === 2 && a.L.rebuild && petKind(m.k).life === 'mech' && a.hp > 0) (a.away = a.away || []).push({ m: { ...m, hp: m.hpm }, n: 2 });
    if (gone === 1 && (a.L.rebuild || a.L.matriarch) && a.hp > 0) (a.away = a.away || []).push({ m: { ...m, t: Math.max(m.t, 3) }, n: a.L.matriarch ? 1 : 2 });
    if (m.big && a.hp > 0) { if (a.L.boom) for (const x of alive(p.foes)) raw(p, a, x, a.a.atk * a.L.boom, 'burn'); if (a.L.mobheal) heal(p, a, a, a.hpm * a.L.mobheal, 1, fromLaw(a, 'mobheal')); }
  }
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
    heal: (p, a, f) => heal(p, a, a, a.hpm * f.v, 0, fromFx(f)), mend: (p, a, f) => { const w = alive(p.units).reduce((q, x) => x.hp / x.hpm < q.hp / q.hpm ? x : q, a); heal(p, a, w, a.a.atk * f.v * a.a.heal, 0, fromFx(f)); },
    mana: (p, a, f) => { a.mp = Math.min(a.cost || 50, a.mp + f.v); ev(p, { e: 'mana', d: a.u, mp: a.mp }); }, sheen: (p, a, f) => { a.sheen = f.v * a.sk.els.length; },
    echo: (p, a) => { const m = a.mp; if (alive(p.foes).length) release(p, a, a.sk); a.mp = m; },
    thorns: (p, a, f, t, x) => { if (!t || t.hp <= 0) return; const v = Math.max(1, Math.round(x * f.v)); t.hp = Math.max(0, t.hp - v); tally(p, a, 'd', v); ev(p, { e: 'dot', d: t.u, v, hp: t.hp, id: 'thorn' }); if (t.hp <= 0) die(p, t, a); },
    strike: (p, a, f, t) => t && t.hp > 0 && a.hp > 0 && hit(p, a, t, f.v, { c: a.sk.c, load: .2, w: 'counter', reach: 1 }),
    shield: (p, a, f) => { if (a.once) return; a.once = 1; a.ward = (a.ward || 0) + Math.round(a.hpm * f.v); ev(p, { e: 'ward', d: a.u, v: a.ward }); },
    shieldall: (p, a, f) => alive(p.units).forEach(x => { x.ward = Math.max(x.ward || 0, Math.round(x.hpm * f.v)); }),
    mark: (p, a, f, t) => { if (a.mk || t.hp <= 0) return; a.mk = 1; afflict(p, a, t, 'mark', f.v); ev(p, { e: 'item', d: a.u, id: f.id }); },
    avenger: (p, a, f, t) => { if (t !== a && a.hp > 0) a.aveng = f.v; },
    will: (p, a, f, t) => { if (t !== a) return; const x = alive(p.units).filter(q => q !== a).sort((q, w) => w.a.atk - q.a.atk)[0]; if (x) { x.heir = (x.heir || 0) + f.v * a.a.atk / Math.max(1, x.a.atk); log(p, 'skill', `${a.name} падает, и ${x.name} бьёт за двоих.`); ev(p, { e: 'item', d: x.u, id: f.id }); } },
    lastword: (p, a, f, t) => { if (t !== a || a.said || !alive(p.foes).length) return; a.said = 1; log(p, 'skill', `${a.name}: последнее слово.`); ev(p, { e: 'item', d: a.u, id: f.id }); DO.mini(p, a, f); },
    feast: (p, a, f) => alive(p.units).forEach(x => heal(p, a, x, x.hpm * f.v, 1, fromFx(f))),
    manathief: (p, a, f, t) => { if (t.hp > 0 && t.mp > 0) t.mp = Math.max(0, t.mp - f.v); },
    disarm: (p, a, f, t) => { if (t.hp <= 0 || (t.dis || 0) >= 3) return; t.dis = (t.dis || 0) + 1; t.a = { ...t.a, atk: t.a.atk * (1 - f.v) }; ev(p, { e: 'unst', d: t.u, id: 'weak', txt: 'слабее' }); },
    fuse: (p, a, f, t) => { const q = t.hp > 0 && t.st.burn; if (!q) return; const v = q.v * Math.max(1, q.t) * f.v; cure(p, t, 'burn', 'вспыхнул'); raw(p, a, t, v, 'burn'); },
    chain: (p, a, f) => { const q = a.hp > 0 && target(p, a); if (q) hit(p, a, q, f.v, { c: a.sk.c, load: .3, w: 'more' }); },
    pin: (p, a, f, t) => { if (t.hp > 0 && !t.boss && R() < f.v) afflict(p, a, t, 'root', 1); },
    blind: (p, a, f) => alive(p.foes).forEach(q => { if (!q.boss && R() < f.v) afflict(p, a, q, 'weak', 2); }),
    order: (p, a, f) => { const x = alive(p.units).filter(q => q !== a).sort((q, w) => w.a.atk - q.a.atk)[0]; if (x) { x.mp = Math.min(x.cost || 50, x.mp + f.v); ev(p, { e: 'mana', d: x.u, mp: x.mp }); } },
    slip: (p, a, f) => { if (a.fl7 || a.hp <= 0) return; a.fl7 = 1; DO.vanish(p, a); heal(p, a, a, a.hpm * f.v, 0, fromFx(f)); ev(p, { e: 'item', d: a.u, id: f.id }); },
    rally: (p, a, f, t) => { if (t !== a && a.hp > 0) heal(p, a, a, a.hpm * f.v, 0, fromFx(f)); },
    bastion: (p, a, f) => { if (a.fl8 || a.hp <= 0) return; a.fl8 = 1; DO.shieldall(p, a, f); alive(p.units).forEach(x => ev(p, { e: 'ward', d: x.u, v: x.ward })); ev(p, { e: 'item', d: a.u, id: f.id }); },
    hex: (p, a, f, t) => { if (t && t.side && t.hp > 0 && R() < f.v) afflict(p, a, t, 'weak', 2); },
    shatter: (p, a, f, t) => { if (t.hp <= 0 || (t.brk || 0) >= 3) return; t.brk = (t.brk || 0) + 1; t.a = { ...t.a, def: t.a.def * (1 - f.v), mdef: t.a.mdef * (1 - f.v) }; ev(p, { e: 'unst', d: t.u, id: 'weak', txt: 'броня треснула' }); },
    ricochet: (p, a, f, t) => { const q = R() < f.v && pick(alive(p.foes).filter(x => x !== t)); if (q) hit(p, a, q, 1, { c: a.sk.c, load: .3, w: 'pierce', reach: 1 }); },
    lens: (p, a, f) => { if (R() >= f.v) return; const x = pick(alive(p.units).filter(q => q !== a)) || a; x.sure = Math.max(x.sure || 0, 1); ev(p, { e: 'item', d: x.u, id: f.id }); },
    bleedall: (p, a, f) => alive(p.foes).forEach(q => afflict(p, a, q, 'bleed', f.v)),
    glassback: (p, a, f, t, x) => { a.mirc = (a.mirc || 0) + 1; if (a.mirc % 3 === 0) { DO.thorns(p, a, f, t, x); ev(p, { e: 'item', d: a.u, id: f.id }); } },
    glint: (p, a, f, t) => { if (t && t.side && t.hp > 0) afflict(p, a, t, 'fog', f.v); },
    share: (p, a, f, t, x) => { const w = alive(p.units).filter(q => q !== a && q.hp < q.hpm).sort((q, z) => q.hp / q.hpm - z.hp / z.hpm)[0]; if (w && x > 0) heal(p, a, w, x * f.v, 0, fromFx(f)); },
    aegis: (p, a, f) => { if (a.hp <= 0) return; a.ward = Math.max(a.ward || 0, Math.round(a.hpm * f.v)); ev(p, { e: 'ward', d: a.u, v: a.ward }); },
    keen: (p, a, f) => { a.sure = f.v; },
    siphon: (p, a, f, t) => { if (t.hp <= 0 || !(t.mp > 0)) return; const v = Math.min(t.mp, f.v); t.mp -= v; a.mp = Math.min(a.cost || 50, a.mp + v); ev(p, { e: 'mana', d: a.u, mp: a.mp }); },
    gag: (p, a, f, t) => { if (t.hp > 0 && !t.boss && R() < f.v) afflict(p, a, t, 'silence', 2); },
    chorus: (p, a, f) => alive(p.units).forEach(x => { if (x !== a) { x.mp = Math.min(x.cost || 50, x.mp + f.v); ev(p, { e: 'mana', d: x.u, mp: x.mp }); } }),
    prolong: (p, a, f, t) => { if (t.hp > 0) for (const k of ['poison', 'burn', 'bleed']) if (t.st[k] && !t.st[k].ever) t.st[k].t = Math.min(9, t.st[k].t + f.v); },
    blot: (p, a, f, t) => { if (t && t.side && t.hp > 0 && t.mp > 0 && R() < f.v) { t.mp = t.boss ? Math.floor(t.mp / 2) : 0; ev(p, { e: 'unst', d: t.u, id: 'silence', txt: 'сбит' }); } },
    cover: (p, a, f) => { if (a.hp <= 0) return; const w = alive(p.units).reduce((q, x) => x.hp / x.hpm < q.hp / q.hpm ? x : q, a); w.ward = Math.max(w.ward || 0, Math.round(a.hpm * f.v)); ev(p, { e: 'ward', d: w.u, v: w.ward }); },
    hushall: (p, a, f) => alive(p.foes).forEach(q => { if (!q.boss) afflict(p, a, q, 'silence', f.v); }),
    tidy: (p, a, f) => { let n = f.v; for (const k of Object.keys(a.st)) if (n > 0 && !D.status[k].good && k !== 'silence') { cure(p, a, k, 'снято'); n--; } },
    rebuke: (p, a, f, t) => { if (a.fl7 || a.hp <= 0 || !t || !t.side || t.hp <= 0) return; a.fl7 = 1; afflict(p, a, t, 'stun', f.v); ev(p, { e: 'item', d: a.u, id: f.id }); },
    tick: (p, a, f, t) => { if (a.tgt === t.u) a.stk = Math.min(5, (a.stk || 0) + 1); else { a.tgt = t.u; a.stk = 0; } },
    stall: (p, a, f, t) => { const i = p.q.indexOf(t.u); if (t.hp > 0 && i >= 0 && i < p.q.length - 1 && R() < f.v) { p.q.splice(i, 1); p.q.push(t.u); ev(p, { e: 'unst', d: t.u, id: 'chill', txt: 'позже' }); } },
    haste: (p, a, f) => { if (a.xh || R() >= f.v || !alive(p.foes).length) return; const x = pick(alive(p.units).filter(q => q !== a)); if (x) { a.xh = 1; p.q.unshift(x.u); ev(p, { e: 'item', d: x.u, id: f.id }); } },
    quick: (p, a, f) => { if (a.xk || a.hp <= 0 || R() >= f.v || !alive(p.foes).length) return; a.xk = 1; p.q.unshift(a.u); ev(p, { e: 'item', d: a.u, id: f.id }); },
    spring: (p, a, f) => { if (a.hp <= 0) return; a.spr = (a.spr || 0) + 1; if (a.spr % 5) return; ev(p, { e: 'item', d: a.u, id: f.id }); alive(p.foes).forEach(q => hit(p, a, q, f.v, { w: 'splash', sure: 1, reach: 1 })); },
    trip: (p, a, f, t) => { if (t && t.side && t.hp > 0 && !t.boss && R() < f.v) afflict(p, a, t, 'stun', 1); },
    rewind: (p, a, f) => { if (a.fl8 || a.hp <= 0) return; a.fl8 = 1; for (const k of Object.keys(a.st)) if (!D.status[k].good) cure(p, a, k, 'отмотано'); heal(p, a, a, a.hpm * f.v, 0, fromFx(f)); ev(p, { e: 'item', d: a.u, id: f.id }); },
    alarm: (p, a, f, t) => { if (t === a) return; alive(p.units).forEach(x => { x.mp = Math.min(x.cost || 50, x.mp + f.v); ev(p, { e: 'mana', d: x.u, mp: x.mp }); }); },
    vanguard: p => { p.vg = 1; },
    zeal: (p, a, f) => { p.zn = (p.zn || 0) + 1; if (p.zn <= 5) p.zeal = (p.zeal || 0) + f.v; },
    pyre: (p, a, f) => { const t = a.hp > 0 && target(p, a); if (!t) return; afflict(p, a, t, 'burn', 3, 0, a.a.atk * f.v); if (t.st.burn) t.st.burn.keep = 1; },
    snuffout: (p, a, f, t) => { if (t.hp > 0 && !t.boss && !t.inv && t.hp < t.hpm * f.v) { ev(p, { e: 'item', d: a.u, id: f.id }); raw(p, a, t, t.hp, 'late'); } },
    oath: (p, a, f) => { if (a.hp > 0) alive(p.foes).forEach(q => afflict(p, a, q, 'taunt', f.v)); },
    fade: (p, a, f) => { if (a.hp > 0 && R() < f.v) { afflict(p, a, a, 'veil', 1); if (a.st.veil) a.st.veil.v = 0; } },
    vigil: (p, a, f, t) => { if (t === a || a.hp <= 0) return; a.mp = a.cost || 50; a.ward = Math.max(a.ward || 0, Math.round(a.hpm * f.v)); ev(p, { e: 'mana', d: a.u, mp: a.mp }); ev(p, { e: 'ward', d: a.u, v: a.ward }); },
    lit: (p, a, f) => { p.lit = (p.lit || 0) + f.v; },
    secondwind: (p, a, f) => { if (a.fl7 || a.hp <= 0) return; a.fl7 = 1; heal(p, a, a, a.hpm * f.v, 0, fromFx(f)); a.mp = a.cost || 50; ev(p, { e: 'mana', d: a.u, mp: a.mp }); p.q.unshift(a.u); ev(p, { e: 'item', d: a.u, id: f.id }); },
    debt: (p, a) => { a.ward = Math.max(a.ward || 0, Math.round(a.hpm * .4)); ev(p, { e: 'ward', d: a.u, v: a.ward }); },
    vanish: (p, a) => { if (a.hp > 0) { afflict(p, a, a, 'veil', 2); if (a.st.veil) a.st.veil.v = 0; } },
    bonesup: (p, a, f, t) => { if (t === a || a.hp <= 0) return; mkPet(p, a, 'm_bones', { m: { v: .5 * (1 + (a.L.kin || 0)), big: 1 } }); log(p, 'skill', `${a.name}: ${t.name} встаёт скелетом.`); ev(p, { e: 'end', a: a.u, mp: a.mp, st: terms(a.st), mob: mobs(a), ward: a.ward }); },
    swap: (p, a, f, t) => { if (a.swapped || !t || !t.side || t.hp <= 0 || a.hp <= 0) return; const fa = a.hp / a.hpm, ft = t.hp / t.hpm; if (ft <= fa) return; a.swapped = 1; const was = a.hp, th = t.hp; a.hp = Math.max(1, Math.round(a.hpm * ft)); t.hp = Math.max(1, Math.round(t.hpm * (t.boss ? Math.max(fa, ft - .25) : fa))); log(p, 'skill', `${a.name} меняется здоровьем: ${t.name}.`); ev(p, { e: 'heal', a: a.u, d: a.u, v: a.hp - was, hp: a.hp }); ev(p, { e: 'dot', d: t.u, v: th - t.hp, hp: t.hp, id: 'late' }); },
    revive: (p, a, f, t) => { if (a.saved || a.hp <= 0 && t !== a || (t.svd || 0) >= 2) return; t.svd = (t.svd || 0) + 1; a.saved = 1; t.hp = Math.round(t.hpm * f.v); t.st = {}; ev(p, { e: 'revive', d: t.u, hp: t.hp }); },
  };
  let deep = 0; // эффект не запускает сам себя
  // свойства, которые не ждут события, а действуют всё время
  const fxv = (u, k) => u.fx ? u.fx.find(f => f.do === k) : undefined;
  function gearMul(p, a, d) {
    if (a.side) return 1; let m = 1 + (p.zeal || 0), f; if (!a.fx) return m;
    if ((f = fxv(a, 'tick')) && a.stk && a.tgt === d.u) m *= 1 + f.v * Math.min(5, a.stk);
    if ((f = fxv(a, 'voice')) && d.spoke) m *= 1 + f.v;
    if (f = fxv(a, 'ramp')) m *= 1 + f.v * Math.min(10, p.round);
    if (f = fxv(a, 'firstblood')) m *= p.round <= 2 ? f.v : .85;
    if ((f = fxv(a, 'rear')) && alive(p.units).length === 1) m *= f.v;
    if (f = fxv(a, 'bighunt')) m *= d.hpm > a.hpm ? 1 + f.v : .85;
    if (f = fxv(a, 'crowd')) m *= 1 + f.v * alive(p.foes).length;
    if ((f = fxv(a, 'clean')) && !Object.keys(d.st).length) m *= 1 + f.v;
    if (a.aveng) m *= 1 + a.aveng; if (a.heir) m *= 1 + a.heir; if (a.patx) { m *= a.patx; a.patx = 0; }
    for (const x of p.units) if (x.hp > 0 && (f = fxv(x, 'banner'))) m *= Math.max(.5, 1 + f.v * alive(p.units).length - (x === a ? f.v * 2 * p.units.filter(q => q.hp <= 0).length : 0));
    return m;
  }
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
    const c = k.c, foes = alive(p.foes), at = p.foes.indexOf(t), w = 'skill', third = a.L.third && !a.side && ++a.bul % 3 === 0, base = { c, crit: (c.crit || 0) + (third ? 1 : 0), reach: c.sky || c.chain, i };
    if (!t || t.hp <= 0) return; ev(p, { e: 'shot', a: a.u, d: t.u, i });
    const m = mul * (1 + (c.mass || 0) * (c.sky ? .35 : .1)); st.sum += hit(p, a, t, m * (1 + (c.blink || 0) * .2), { ...base, w, sure: c.blink });
    if (a.L.forestlord && !a.side && t.hp > 0) { const m = a.mob[st.pets = st.pets || 0]; if (m) { st.pets++; hit(p, a, t, m.v || .22 * (1 + (a.L.kin || 0)), { w: 'pet', phys: !m.big, reach: 1, i }); } }
    if (t.hp > 0 && !a.side && a.hp > 0) { const W = a.L; if (W.steal) strip(p, a, t, 1); if (W.dispel) strip(p, a, t); if (W.sapskill) sap(p, t, W.sapskill); if (W.dare) afflict(p, a, t, 'taunt', 2, i); if (W.firstblade) { afflict(p, a, t, 'taunt', t.boss ? 3 : 99, i); if (t.st.taunt) t.st.taunt.duel = 1; } if (W.hag) a.doll = t.u;
      if (W.thiefking && !t.robbed && t.sks) { const q = t.sks.find(x => !x.sky); if (q) { t.robbed = 1; if (!t.boss) { t.a.mana = 0; t.mp = 0; ev(p, { e: 'mana', d: t.u, mp: 0 }); } log(p, 'skill', `${a.name} крадёт умение «${q.name}».`); ev(p, { e: 'trick', a: a.u, name: q.name, fx: q.fx }); act2(p, a, q); } }
      if (W.doom && t.hp > 0 && t.st.mark) { if (t.boss) { if (!a.doomed) { a.doomed = 1; raw(p, a, t, t.hpm * .2, 'late', i); } } else if (!p.foes.some(x => x.hp > 0 && x.doom === a.u)) { t.doom = a.u; t.dn = 5; t.st.mark.t = Math.max(t.st.mark.t, 7); log(p, 'skill', `${t.name} обречён.`); } } if (W.knock) { const q = p.q.indexOf(t.u); if (q >= 0) { p.q.splice(q, 1); p.q.push(t.u); } } }
    const near = c.pull ? foes : p.foes.filter((x, q) => Math.abs(q - at) === 1);
    if (c.splash) for (const x of near) if (x !== t && x.hp > 0) st.sum += hit(p, a, x, m * c.splash, { ...base, load: .6, w: 'splash', sure: 1, reach: 1 });
    if (c.pierce) foes.filter(x => x !== t && x.hp > 0).slice(0, c.pierce).forEach(x => st.sum += hit(p, a, x, m * .6, { ...base, load: .6, w: 'pierce' }));
    let from = t; for (let q = 0, jumps = c.chain ? c.chain + (p.sky === 'rain' ? 1 : 0) : 0; q < jumps; q++) { const l = alive(p.foes).filter(x => x !== from); if (!l.length) break; const x = pick(l); ev(p, { e: 'zap', a: from.u, d: x.u, i, hop: q + 1 }); st.sum += hit(p, a, x, m * .55 * Math.pow(.85, q), { ...base, load: .5, w: 'chain', sure: 1, hop: q + 1 }); from = x; }
    if (t.hp <= 0 && st.reap > 0) { st.reap--; const l = alive(p.foes); if (l.length) shoot(p, a, l.reduce((q, x) => x.hp < q.hp ? x : q), k, mul * .8, i + .5, st); }
  }
  function release(p, a, k) { // умение целиком
    const c = k.c, st = { sum: 0, reap: c.reap || 0 }, was = alive(p.foes).length, low = 1 - a.hp / a.hpm; let i = 0; a.mp = Math.min(25, c.charge || 0); const fury = c.rage ? 1 + c.rage * (.1 + .3 * low) : 1;
    if (c.rage) { const v = Math.min(a.hp - 1, Math.round(a.hpm * .05 * c.rage * (1 - (a.L.ragecut || 0)))); if (v > 0) { a.hp -= v; ev(p, { e: 'pay', d: a.u, v, hp: a.hp }); } }
    for (let e = 0; e <= (c.echo || 0); e++) {
      const mul = c.shot * fury * (e ? .5 : 1), first = target(p, a); if (!first) break;
      if (c.link && !e) bind(p, a, first, c, i);
      if (c.pull) alive(p.foes).forEach(x => afflict(p, a, x, 'held', 2, i));
      let left = alive(p.foes).length; for (let n = 0; n <= (c.count || 0); n++, i++) { const l = alive(p.foes); if (!l.length) break; shoot(p, a, n || first.hp <= 0 ? l[(l.indexOf(first) + n + l.length) % l.length] : first, k, mul, i, st); }
      while (a.L.noon && !a.side && a.hp > 0 && alive(p.foes).length && alive(p.foes).length < left) { left = alive(p.foes).length; for (let n = 0; n <= (c.count || 0); n++, i++) { const l = alive(p.foes); if (!l.length) break; shoot(p, a, l[n % l.length], k, mul, i, st); } } // пока очередь убивает, она идёт заново
    }
    const dead = was - alive(p.foes).length; if (dead >= 2) cnt('multi');
    if (a.L.reapmana && dead) a.mp = Math.min(a.cost || 50, a.mp + a.L.reapmana * dead);
    if (c.raise) for (let q = 0; q < dead; q++) mkPet(p, a, 'ghost');
    if (c.pet) { const n = Math.min(4, c.pet); while (a.mob.filter(m => m.k === 'wolf').length < n && mkPet(p, a, 'wolf', { max: n, m: { v: .22 * (1 + (a.L.kin || 0)) } })); } // стаю зовут до полного числа, живые волки остаются
    if (c.summon) { const n = D.helperN(c), v = D.helperHit(c) * (1 + (a.L.kin || 0)); const hk = 'm_' + c.helper, v2 = hk === 'm_bones' ? v * 1.35 : v; a.mob = a.mob.filter(m => !m.big || m.k === hk); while (a.mob.filter(m => m.k === hk).length < n) { if (hk === 'm_bones') { if (!(p.corpse > 0)) break; p.corpse--; } if (!mkPet(p, a, hk, { max: n, m: { v: v2, big: 1 } })) break; } // скелету нужен свежий труп
      log(p, 'skill', `${a.name} зовёт: ${D.helpers[c.helper]}`); ev(p, { e: 'trick', a: a.u, name: D.helpers[c.helper] + (n > 1 ? ' ×' + n : '') + '!', fx: 'pact' }); }
    a.mob = a.mob.slice(-10);
    if (c.linger) { p.fields = (p.fields || []).filter(f => f.by !== a.u); p.fields.push({ by: a.u, t: c.linger + 1, v: a.a.atk * .3 * c.help, c }); }
    if (c.drain) heal(p, a, a, st.sum * c.drain, 0, `умение «${k.name}», часть нанесённого урона`);
    if (c.veil && !a.L.basilisk) { afflict(p, a, a, 'veil', 2 + (a.L.veildur || 0)); a.st.veil.v = 0; }
    if (c.fury && a.hp > 0) afflict(p, a, a, 'fury', 3 + (a.L.furydur || 0));
    if (c.cleanse) for (const x of alive(p.units)) for (const k in x.st) if (!D.status[k].good && k !== 'veil') cure(p, x, k, 'снято');
    for (const x of alive(p.units)) { if (c.chill && x.st.sun) cure(p, x, 'sun', 'остыл'); if (c.mend) heal(p, a, x, a.a.atk * c.mend * c.help * a.a.heal, 0, `умение «${k.name}»`); if (c.ward) { x.ward = Math.max(x.ward || 0, Math.round(a.hpm * .07 * c.ward * c.help * (1 + (a.L.wardup || 0)))); if (a.L.wallburst || a.L.voidarch) x.wall = [a.u, x.ward]; ev(p, { e: 'ward', d: x.u, v: x.ward }); } if (c.mana && x !== a) { x.mp = Math.min(x.cost || 50, x.mp + c.mana); ev(p, { e: 'mana', d: x.u, mp: x.mp }); } }
    if (c.taunt && a.hp > 0) { for (const x of alive(p.foes)) afflict(p, a, x, 'taunt', 2 + (a.L.tauntdur || 0), 0); a.ward = Math.min(a.hpm, (a.ward || 0) + Math.round(a.hpm * .1 * c.taunt * c.help * (1 + (a.L.wardup || 0)))); ev(p, { e: 'ward', d: a.u, v: a.ward }); }
    if (a.hp > 0 && !a.side) { const W = a.L; for (let q = 0; q < (W.castclean || 0); q++) if (!cleanse1(p, a)) break; if (W.castcleanall) alive(p.units).forEach(x => cleanse1(p, x)); if (W.castsap) { const t = pick(alive(p.foes).filter(x => x.mp > 0)); if (t) sap(p, t, W.castsap); }
      if (W.brace) afflict(p, a, a, 'brace', 2); if (W.roar && c.taunt) alive(p.foes).forEach(x => afflict(p, a, x, 'weak', 2)); if (W.dispelall) alive(p.foes).forEach(x => strip(p, a, x));
      if (W.elder && a.turns - (a.zen === undefined ? -9 : a.zen) >= 6) { a.zen = a.turns; log(p, 'skill', `${a.name} останавливает время.`); for (const x of alive(p.foes)) if (!x.boss && !/steady/.test(D.enemies[x.key] && D.enemies[x.key].anti || '') && !['stone', 'perfect'].includes((D.enemies[x.key] || {}).rule)) { x.st.stun = { t: 1, m: 1, by: a.u, v: 0 }; ev(p, { e: 'st', d: x.u, id: 'stun', t: 1 }); } }
      if (W.maestro && c.mana) for (const x of alive(p.units)) if (x !== a) x.encore = 1;
      if (W.coven && !alive(p.foes).some(x => x.poss === a.u)) { const t = alive(p.foes).filter(x => !x.inv).sort((x, y) => y.a.atk - x.a.atk)[0]; if (t) { t.poss = a.u; log(p, 'skill', `Фамильяр вселяется: ${t.name}.`); if (!t.boss) { t.st.charm = { t: 99, m: 99, by: a.u, v: 0 }; ev(p, { e: 'st', d: t.u, id: 'charm', t: 99 }); } } }
      if (W.knockall) { const f = alive(p.foes).map(x => x.u); p.q = [...p.q.filter(u => !f.includes(u)), ...p.q.filter(u => f.includes(u))]; } }
  }
  function fields(p) { // облака на земле работают в начале каждого круга
    for (const f of p.fields || []) { const a = p.units.find(x => x.u === f.by); if (!a) { f.t = 0; continue; } f.t--; for (const x of alive(p.foes)) { const v = Math.max(1, Math.round(f.v)); x.hp = Math.max(0, x.hp - v); tally(p, a, 'd', v); ev(p, { e: 'dot', d: x.u, v, hp: x.hp, id: 'poison' }); if (x.hp > 0) infect(p, a, x, f.c, .3); else die(p, x, a); } }
    p.fields = (p.fields || []).filter(f => f.t > 0); ev(p, { e: 'fields', l: p.fields.map(f => f.c.burn ? 'burn' : f.c.chill ? 'chill' : 'poison') });
  }
  let rebound = 0;
  const DOT = ['poison', 'burn', 'bleed', 'root'], LONG = ['chill', 'shock', 'late', 'mark', 'weak', ...DOT], SKIP = ['stun', 'chill', 'root', 'link', 'charm', 'held']; // что тянут часы и что складывается
  function afflict(p, a, d, id, t, i, own) {
    const L = a.L, was = d.st[id], anti = d.side && d.key && D.enemies[d.key].anti || '';
    if (!D.status[id].good && a.side !== d.side) {
      if (!a.side && id !== 'mark' && fxv(a, 'clean')) return;
      const mr = !d.side && a.hp > 0 && fxv(d, 'mirror'); if (mr && (d.mirrored || 0) < mr.v) { d.mirrored = (d.mirrored || 0) + 1; ev(p, { e: 'unst', d: d.u, id, txt: 'вернул' }); ev(p, { e: 'item', d: d.u, id: mr.id }); return afflict(p, d, a, id, t, i); }
    }
    if (!d.side && a.side && !D.status[id].good) { // защита героя от состояний
      if (d.L.wardpure && d.ward > 0 || id === 'stun' && d.L.shrug && --t <= 0) return ev(p, { e: 'unst', d: d.u, id, txt: 'не берёт' }); if (d.L.shrugall && t > 1) t--; if (d.a.tough && t > 1) t--;
      if (d.L.hop && !rebound && a.hp > 0 && R() < d.L.hop) { rebound = 1; try { afflict(p, d, a, id, t, i); } finally { rebound = 0; } return ev(p, { e: 'unst', d: d.u, id, txt: 'перескочило' }); }
    }
    if (d.side && d.key && D.enemies[d.key].rule === 'perfect' && !D.status[id].good) return ev(p, { e: 'unst', d: d.u, id, txt: 'не берёт' });
    if (d.side && d.key && D.enemies[d.key].rule === 'stone' && SKIP.includes(id)) return ev(p, { e: 'unst', d: d.u, id, txt: 'не берёт' });
    const deeproot = id === 'root' && L.deeproot && anti.includes('steady'); if (deeproot) t = 1;
    if (anti && !D.status[id].good) { if (anti.includes('steady') && SKIP.includes(id) && !deeproot || anti.includes('pure') && DOT.includes(id) || anti.includes('clear') && ['mark', 'weak', 'shock', 'silence', 'fog'].includes(id)) return ev(p, { e: 'unst', d: d.u, id, txt: 'не берёт' }); if (anti.includes('mirror') && !a.side && !rebound && a.hp > 0) { rebound = 1; try { afflict(p, d, a, id, t, i, own); } finally { rebound = 0; } } }
    if (d.side && LONG.includes(id)) { t += L.dur || 0; if (id === 'chill' && L.frost >= .3) t *= 2; if (L.manast && (a.gain || 0) < 16) { a.mp = Math.min(a.cost || 50, a.mp + L.manast); a.gain = (a.gain || 0) + L.manast; } }
    if (d.side) { if (id === 'mark') t += L.markdur || 0; if ((id === 'root' || id === 'link') && !deeproot) t += L.rootdur || 0; if (id === 'burn') t += L.burndur || 0; }
    if (id === 'late') { if (was) { was.t = Math.max(was.t, 1); return; } d.st.late = { t: 2 + (L.dur ? 1 : 0), m: 2, by: a.u, v: 0 }; return ev(p, { e: 'st', d: d.u, id, t: 2, i }); }
    if (id === 'burn') { if (d.st.wet) return cure(p, d, 'wet', 'высох'); if (d.st.sun) t++; } // мокрого не поджечь, перегретый горит дольше
    if (id === 'chill' && d.st.sun) { cure(p, d, 'sun', 'остыл'); put(p, d, 'wet', 2, 1); }
    let v = Math.max(1, Math.round(own || a.a.atk * (id === 'bleed' ? .3 : .36))); // яд, огонь и раны копятся, если у героя есть закон дозы
    if (id === 'bleed' && !d.side && d.a.thin) v = Math.round(v * (1 + d.a.thin));
    if (!own) { if (id === 'bleed' && L.bleedup) v = Math.round(v * (1 + L.bleedup)); if (id === 'poison' && L.poisonup) v = Math.round(v * (1 + L.poisonup)); }
    if (was && DOT.includes(id)) { v = Math.max(was.v, Math.min(was.v + v, v * (1 + (L.stack || 0)))); t = Math.max(was.t, t); }
    d.st[id] = { t, m: t, by: a.u, v, n: was && v > was.v ? (was.n || 1) + 1 : was ? was.n || 1 : 1, ...(id === 'bleed' && (L.forever || was && was.ever) ? { ever: 1, d: was && was.d || v } : {}) };
    if (d.side && !a.side) { const q = d.st[id]; if (id === 'weak' && L.weakplus) q.x = L.weakplus; if (id === 'mark') { if (L.markweak) q.x = L.markweak; if (L.markwither) q.w = 1; } if (id === 'poison' && L.poisonwither) q.w = 1; if (id === 'stun' && L.stunsap) sap(p, d, L.stunsap);
      if (id === 'poison' && L.venomlord) q.grow = a.u; if (id === 'root' && L.thicket && !d.boss) q.deep = a.u; if (id === 'bleed' && L.flayer) { q.flay = 1; q.crip = d.boss ? (was ? was.crip || 0 : d.cripd ? 0 : (d.cripd = 1, 2)) : 99; }
      if (id === 'mark' && L.grandinq) { q.ban = 1; for (const k of Object.keys(d.st)) if (D.status[k].good) cure(p, d, k, 'сгорело'); if (d.ward) { d.ward = 0; ev(p, { e: 'ward', d: d.u, v: 0 }); } } }
    if (!d.side && a.side && d.L.hag && d.doll && !rebound && !D.status[id].good) { const x = p.foes.find(q => q.u === d.doll && q.hp > 0); if (x) { rebound = 1; try { afflict(p, d, x, id, t, i); } finally { rebound = 0; } } }
    log(p, d.side ? 'us' : 'foe', `${d.name}: ${D.status[id].name.toLowerCase()}, ходов: ${t}`);
    if (!d.side && a.side && d.L.bounce && !rebound && a.hp > 0 && !D.status[id].good) { rebound = 1; try { afflict(p, d, a, id, t, i); } finally { rebound = 0; } }
    ev(p, { e: 'st', d: d.u, id, t, i });
  }
  const terms = st => Object.fromEntries(Object.entries(st).map(([k, q]) => [k, { t: q.t, m: q.ever ? q.t : q.m || q.t, n: q.n }])); // сколько ходов осталось и сколько было
  // откуда лечение, словами для журнала: вещь или талант по эффекту f, либо по закону k
  const fromFx = f => D.items[f.id] ? `вещь «${D.items[f.id].name}»` : D.nodes[f.id] ? `талант «${D.nodes[f.id].name}»` : '';
  function fromLaw(u, k) {
    const h = hero(u.id); if (!h) return ''; const it = Object.values(h.eq).map(i => D.items[i]).find(d => d && (d.law && d.law[k] || d.lawAll && d.lawAll[k])); if (it) return `вещь «${it.name}»`;
    const n = (cls(h).nodes || []).find(q => q.L && q.L[k]); return n ? `талант «${n.name}»` : '';
  }
  const healLog = (p, a, d, v, why) => log(p, d.side ? 'foe' : 'heal', `${a === d ? `${d.name} лечит себя` : `${a.name} лечит: ${d.name}`}, +${v} здоровья${why ? ` (${why})` : ''}`);
  // mute: без вспышки на поле. why: чем лечит, для журнала. Молчаливое лечение без why в журнал не попадает: оно идёт каждый ход
  function heal(p, a, d, v, mute, why) {
    if (d.hp <= 0 || d.side && (d.st.mark && d.st.mark.ban || d.st.taunt && d.st.taunt.duel && a !== d)) return; let cut = 1; if (d.st.wither || d.side && Object.values(d.st).some(q => q.w)) cut *= .5; if (!d.side && p.foes.some(x => x.hp > 0 && x.key && (D.enemies[x.key].anti || '').includes('rot'))) cut *= .5; if (a.L.sureheal) cut = Math.max(.5, cut); v *= cut; const all = Math.round(v), L = d.L, ov = Math.max(L.over || 0, !d.side && (a.L.saint ? 1 : a.L.overall || 0)); v = Math.min(d.hpm - d.hp, all);
    if (!d.side && a !== d && all > 0 && d.mob && d.mob.length) { let ch = 0; for (const m of d.mob) if (petKind(m.k).life !== 'mech' && m.k !== 'm_twin' && m.hp < m.hpm) { m.hp = Math.min(m.hpm, m.hp + Math.max(1, Math.round(m.hpm * all / d.hpm * .5))); ch = 1; } if (ch) petSync(p, d); }
    if (!mute && !d.side && a !== d && a.L.healclean) cleanse1(p, d);
    if (ov && all > v) { const w = Math.min(Math.round(d.hpm * (a.L.saint && !d.side ? 1 : .6)), Math.round((d.ward || 0) + (all - Math.max(0, v)) * Math.min(1, ov))); if (w > (d.ward || 0)) { d.ward = w; ev(p, { e: 'ward', d: d.u, v: w }); } }
    if (!d.side && all > 0 && !loop) { loop = 1; try { // лечение запускает свои законы один раз, по кругу не ходит
      if (L.share) for (const x of alive(p.units)) if (x !== d) heal(p, d, x, all * L.share, 1);
      const dn = fxv(d, 'donor'); if (dn) { const w = alive(p.units).filter(x => x !== d && x.hp < x.hpm).sort((x, y) => x.hp / x.hpm - y.hp / y.hpm)[0]; if (w) heal(p, d, w, all * dn.v, 1, fromFx(dn)); }
      const w = Math.max(L.healhit || 0, a.L.healhit || 0); if (w) { const t = pick(alive(p.foes)); if (t) raw(p, L.healhit >= w ? d : a, t, all * w, 'mirror'); }
    } finally { loop = 0; } }
    if (!mute && all > 0 && d.st.sun) cure(p, d, 'sun', 'остыл');
    if (v <= 0) return;
    d.hp += v; tally(p, a, 'h', v);
    if (!mute || why) healLog(p, a, d, v, why);
    ev(p, { e: 'heal', a: a.u, d: d.u, v, hp: d.hp, mute });
  }
  let loop = 0;
  function tally(p, x, k, v) { if (x.side) return; const r = p.rep[x.id] = p.rep[x.id] || { d: 0, h: 0, t: 0 }; r[k] += v; }
  function die(p, d, by) {
    if (d.side && d.key && !d.boss && !d.minion && !d.inv && !d.gone && d.hp <= 0) { const w = p.foes.find(x => x !== d && x.hp > 0 && !x.rew && x.key && (D.enemies[x.key].anti || '').includes('rewind')); if (w) { w.rew = 1; d.hp = Math.round(d.hpm * .5); d.st = {}; log(p, 'foe', `${w.name} отматывает время: ${d.name} снова в строю.`); ev(p, { e: 'heal', a: w.u, d: d.u, v: d.hp, hp: d.hp }); return; } } // часовщик заводит убитого заново, один раз за бой
    ev(p, { e: 'die', d: d.u }); if (d.side && !d.minion) p.corpse = (p.corpse || 0) + 1;
    if (!d.side && d.hp <= 0 && d.mob && d.mob.length) { if (d.L.matriarch) for (const m of d.mob.slice()) petDie(p, d, m); else { d.mob = []; petSync(p, d); } } // без хозяина существа уходят с поля
    if (!d.side) { for (const x of p.units) if (d.hp <= 0) trig(p, x, 'fall', d); if (d.hp > 0) return; p.fell = 1; log(p, 'foe', `${d.name} без сил.`);
      if (d.L.rebirth && !d.reborn && (d.svd || 0) < 2) { d.reborn = 1; d.svd = (d.svd || 0) + 1; d.rise = 3; }
      if (d.L.curse && by && by.side && by.hp > 0) { for (const k of BAD) if (d.st[k] && !['bait', 'late', 'sun', 'held', 'link'].includes(k)) afflict(p, d, by, k, Math.max(2, d.st[k].t)); afflict(p, d, by, 'poison', 5, 0, d.a.atk * .7); }
      return; }
    if (d.gone) return; d.gone = 1; if (d.key && (D.enemies[d.key].anti || '').includes('shard')) { log(p, 'foe', `${d.name} разлетается осколками.`); for (const x of alive(p.units)) raw(p, d, x, d.a.atk * .35, 'thorn'); }
    if (d.boss) for (const x of p.foes) if (x.inv && x.hp > 0) { x.hp = 0; x.gone = 1; ev(p, { e: 'die', d: x.u }); }
    if (by && !by.side && by.L.spread && Object.keys(d.st).length) { const sp = by.L.spread, l = alive(p.foes).sort(() => R() - .5).slice(0, sp >= 2 ? 9 : R() < sp ? 1 : 0); for (const x of l) for (const k in d.st) if (LONG.includes(k) && k !== 'late') { const q = d.st[k], w = x.st[k]; x.st[k] = { ...q, t: Math.max(q.t, 2), v: Math.max(q.v, w ? w.v : 0) }; ev(p, { e: 'st', d: x.u, id: k, t: x.st[k].t }); } }
    if (by && !by.side && by.hp > 0) { if (by.L.remark && d.st.mark) { const x = pick(alive(p.foes)); if (x) afflict(p, by, x, 'mark', 3); } if (by.L.ramp && !d.minion) by.ramp = (by.ramp || 0) + 1;
      if (!d.minion) { if (by.L.bloodlord) heal(p, by, by, by.hpm, 1, fromLaw(by, 'bloodlord')); if (by.L.direwolf) p.q.unshift(by.u); if (by.L.boneking && !d.boss && by.mob.length < 8) mkPet(p, by, 'ghost', { m: { v: .35 * (1 + (by.L.kin || 0)) } }); } }
    if (d.st.poison && d.st.poison.grow) { const x = pick(alive(p.foes)); if (x && !(x.st.poison && x.st.poison.grow)) { const q = d.st.poison; x.st.poison = { ...q, v: q.v0 || q.v, v0: q.v0 || q.v, t: 3 }; ev(p, { e: 'st', d: x.u, id: 'poison', t: 3 }); } } // призванные враги в счёт убийств не идут
    if (d.minion) return; const e = D.enemies[d.key]; s.kills[d.key] = (s.kills[d.key] || 0) + 1; if (e.boss && p.ids.length === 1) cnt('solo'); if (by && !by.side && by.hp > 0) trig(p, by, 'kill', d);
    const zb = e.place && D.enemies[D.zones[p.z].boss], deepx = D.zones[p.z].raid ? 1 : (D.zones[p.z].xpk || 1) + Math.min(100, Math.max(0, p.wave - 40)) * .02, ex = (zb ? zb.xp * 1.2 : e.xp) * deepx; // за сороковой волной враги крепнут, и опыта за них больше: глубокий поход не медленнее мелкого
    const share = ex * (1 + s.up.lantern * .06) / Math.pow(p.ids.length, .75);
    { const hs = p.ids.map(hero).filter(Boolean); p.xg = p.xg || {}; hs.forEach(h => { p.xg[h.id] = (p.xg[h.id] || 0) + learn(h, share * (1 + .15 * hs.filter(x => x !== h && x.tr.includes('mentor')).length)); }); }
    p.coin += Math.round((zb ? zb.coin * 1.5 : e.coin) * clamp((p.m || 1) / 1.4, 1, 6) * (.7 + R() * .6) * p.units.reduce((a, x) => a * x.a.coin, 1) * (quiet && p.units.some(x => x.a.moon) ? 1.1 : 1) * (1 + up('fame') * .01 * s.heroes.filter(h => h.lv >= 50).length)) || (e.coin && R() < e.coin ? 1 : 0);
    const jinx = p.units.some(x => x.a.neg && x.a.neg.luck) ? .75 : 1; // невезучий в отряде: добычи меньше
    { const pr = by && !by.side && fxv(by, 'prospector'), pk = pr ? 1 + pr.v : 1; for (const [it, ch, a, b] of e.drops) if (R() < ch * jinx * (D.items[it].kind === 'mat' ? pk : 1) * (D.items[it].price >= 30 ? (1 + Math.max(0, ...p.units.map(x => x.a.finder || 0))) * (e.boss ? 1 + up('trophy') * .1 : 1) : 1)) loot(p, it, ri(a, b)); }
    if (e.boss && R() < .01) loot(p, 'uncurse', 1);
    if (e.boss && D.zones[p.z].boss === d.key) for (const m in D.qmats) if (D.qmats[m][1] === p.z && R() < .005 * (1 + ((s.lean || {})[D.qmats[m][0]] || 0) * .25)) loot(p, m, 1); // запасной путь к редкому материалу // свиток снятия проклятия: редкая добыча с любого босса
  }
  function loot(p, it, n) {
    const tot = Object.entries(p.chest).reduce((a, [k, n]) => a + n * (D.items[k].kind === 'mat' ? 1 / (1 + up('barn') * .25) : 1), 0); if (tot >= (CHEST + up('carts') * 200) * (D.zones[p.z].raid ? 9 : 1) && D.items[it].price < 30) return;
    p.chest[it] = (p.chest[it] || 0) + n; s.seen[D.baseId(it)] = 1; ev(p, { e: 'loot', it, n });
    if (D.items[it].price >= 30) { log(p, 'loot', `Редкая находка: ${D.items[it].name}`); say('rare', { it }); }
  }
  function learn(h, x) {
    if (h.lv >= cap(h)) { const w = h.xp; h.xp = Math.min(need(h.lv), h.xp + x); return h.xp - w; } // у предела опыт копится на один уровень вперёд
    const g = x * TR(h).reduce((a, t) => a * (t.m && t.m.mul && t.m.mul.xp || 1), 1); h.xp += g;
    while (h.xp >= need(h.lv) && h.lv < cap(h)) { h.xp -= need(h.lv); h.lv++; refresh(h); say('level', { h: h.id }); if (h.lv >= cap(h)) h.xp = Math.min(h.xp, need(h.lv)); }
    return g; // сколько опыта герой получил на самом деле: для журнала
  }

  function target(p, a) {
    let en = alive(a.side ? p.units : p.foes); if (!en.length) return null; const seen = a.side && a.key && (D.enemies[a.key].anti || '').includes('seer') ? en : en.filter(x => !x.st.veil); if (seen.length) en = seen; // невидимых не трогают
    if (a.side) { const b = en.find(x => x.st.bait); if (b) return b; if (a.key && (D.enemies[a.key].anti || '').includes('killer')) return en.reduce((q, x) => x.hp < q.hp ? x : q); if (a.key && (D.enemies[a.key].anti || '').includes('envy')) return en.reduce((q, x) => x.a.atk > q.a.atk ? x : q); }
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
    const id = p.q.shift(); if (typeof id === 'string') return petTurn(p, id);
    const a = [...p.units, ...p.foes].find(x => x.u === id);
    if (!a || a.hp <= 0) return 0;
    ev(p, { e: 'turn', a: a.u });
    a.gain = 0; if (a.side) a.tk = (a.tk || 0) + 1;
    if (a.side && a.doom) { const w = p.units.find(x => x.u === a.doom && x.hp > 0); if (!w || !a.st.mark) a.doom = 0; else if (--a.dn <= 0) { log(p, 'skill', `${a.name}: срок вышел.`); const v = a.hp; a.hp = 0; ev(p, { e: 'dot', d: a.u, v, hp: 0, id: 'late' }); die(p, a, w); return ACT; } }
    for (const k of DOT) if (a.st[k] && a.hp > 0) {
      if (a.st[k].ever) a.st[k].v = Math.min(a.st[k].v + a.st[k].d * .3, a.st[k].d * 12); if (a.st[k].grow && p.units.some(x => x.u === a.st[k].grow && x.hp > 0)) { const q = a.st[k]; q.v0 = q.v0 || q.v; q.v = Math.min(q.v * 1.2, q.v0 * (a.boss ? 1 : 2)); } const v = Math.min(Math.round(a.st[k].v), Math.ceil(a.hpm * (a.side ? .3 : .12))); a.hp = Math.max(0, a.hp - v);
      const src = p.units.find(x => x.u === a.st[k].by); if (src) tally(p, src, 'd', v);
      ev(p, { e: 'dot', d: a.u, v, hp: a.hp, id: k });
      if (a.side) for (const x of p.units) if (x.L.dotleech && x.hp > 0) heal(p, x, x, v * x.L.dotleech, 1);
      if (k === 'burn' && a.side) { const py = p.units.find(x => x.hp > 0 && x.L.pyro); if (py) { const q = p.foes.indexOf(a), bv = a.st.burn.v; for (const x of [p.foes[q - 1], p.foes[q + 1]]) if (x && x.hp > 0) { raw(p, py, x, v, 'burn'); if (x.hp > 0 && !x.st.burn) afflict(p, py, x, 'burn', 2, 0, bv); } } }
      if (a.hp <= 0) { die(p, a, src); }
    }
    if (a.owed > 0 && a.hp > 0) { const v = Math.min(a.hp, Math.ceil(a.owed / 3)); a.owed -= v; a.hp -= v; ev(p, { e: 'dot', d: a.u, v, hp: a.hp, id: 'late' }); if (a.hp <= 0) die(p, a, null); }
    if (a.st.late && a.st.late.t <= 1 && a.hp > 0) { const q = a.st.late; delete a.st.late; if (q.v > 0) raw(p, p.units.find(x => x.u === q.by) || a, a, q.v, 'late'); }
    if (a.hp > 0 && !a.side) { const W = a.L; a.tc = (a.tc || 0) + 1; a.quaked = 0; // свои дела в начале хода героя
      if (W.bulwark && a.ward < a.hpm) { a.ward = Math.min(a.hpm, (a.ward || 0) + Math.round(a.hpm * W.bulwark)); ev(p, { e: 'ward', d: a.u, v: a.ward }); }
      if (W.builder) { const b = a.mob.filter(m => m.big); if (b.length && b.length < W.builder) mkPet(p, a, b[0].k, { max: 9, m: { v: b[0].v, big: 1 } }); }
      if (W.cardinal && a.tc % W.cardinal === 0) { const t = alive(p.foes).filter(x => !x.boss && !x.inv).sort((x, y) => y.a.atk - x.a.atk)[0]; if (t) afflict(p, a, t, 'charm', 1); }
      if (W.joker && !a.flipped) { const us = alive(p.units), fs = alive(p.foes), av = l => l.reduce((q, x) => q + x.hp / x.hpm, 0) / (l.length || 1), fu = av(us), ff = av(fs); if (fu < .5 && ff > fu + .2) { a.flipped = 1; log(p, 'skill', `${a.name} переворачивает стол.`); for (const x of us) { const w = x.hp; x.hp = Math.max(1, Math.round(x.hpm * ff)); ev(p, { e: 'heal', a: a.u, d: x.u, v: x.hp - w, hp: x.hp }); } for (const x of fs) { const w = x.hp; x.hp = Math.max(1, Math.round(x.hpm * (x.boss ? Math.max(fu, w / x.hpm - .25) : Math.min(w / x.hpm, fu)))); ev(p, { e: 'dot', d: x.u, v: w - x.hp, hp: x.hp, id: 'late' }); } } }
      if (a.away && a.away.length) { for (const w of a.away) if (--w.n <= 0) a.mob.push({ ...w.m, hp: w.m.hp > 0 ? w.m.hp : w.m.hpm }); a.away = a.away.filter(w => w.n > 0); }
      if (W.selfclean && a.tc % W.selfclean === 0) cleanse1(p, a); if (W.furyregen && a.st.fury) heal(p, a, a, a.hpm * W.furyregen, 1);
      if (W.tend) { const w = alive(p.units).filter(x => x.hp < x.hpm).sort((x, y) => x.hp / x.hpm - y.hp / y.hpm)[0]; if (w) heal(p, a, w, w.hpm * W.tend, 1, fromLaw(a, 'tend')); }
      if (W.wardmana && a.ward > 0) for (const x of alive(p.units)) if (x !== a) { x.mp = Math.min(x.cost || 50, x.mp + W.wardmana); ev(p, { e: 'mana', d: x.u, mp: x.mp }); }
    }
    if (a.hp > 0) {
      if (a.st.regen) heal(p, a, a, a.hpm * .06, 1, `состояние «${D.status.regen.name}»`); if (a.st.hot) heal(p, a, a, a.st.hot.pct ? a.hpm * a.st.hot.pct : a.st.hot.v, 1, 'действие зелья');
      if (a.a.regen && !(a.side && a.key && D.enemies[a.key].rule === 'thaw' && (a.st.burn || a.st.poison || a.st.bleed))) heal(p, a, a, a.hpm * a.a.regen * (a.side ? Math.max(0, 1 - (a.turns || 0) / 25) : 1), 1); // у врага раны затягиваются всё хуже: бой не может длиться вечно
      const stun = a.st.stun || a.st.root || a.st.chill && R() < .5 || a.st.link && R() < .3 || a.side && a.boss && a.tk % 3 === 0 && p.units.some(x => x.hp > 0 && x.L.dragon && x.lock === a.u), sil = a.st.silence || a.side && a.st.bleed && a.st.bleed.crip > 0 && a.st.bleed.crip--, charm = !stun && (a.st.charm || a.side && a.boss && a.poss && a.tk % 3 === 0) && alive(a.side ? p.foes : p.units).filter(x => x !== a);
      if (stun) { log(p, a.side ? 'us' : 'foe', `${a.name} не может двигаться.`); }
      else if (charm && charm.length) { const t = pick(charm); log(p, a.side ? 'us' : 'foe', `${a.name} бьёт своего.`); ev(p, { e: 'swing', a: a.u, d: t.u, w: 'melee' }); const v = Math.max(1, Math.round(a.a.atk * 70 / (70 + t.a.def))); t.hp = Math.max(0, t.hp - v); ev(p, { e: 'hit', a: a.u, d: t.u, v, hp: t.hp }); if (t.hp <= 0) die(p, t, a.side ? p.units.find(x => x.hp > 0) : a); }
      else {
        a.turns = (a.turns || 0) + 1;
        if (a.side && a.key) foeRule(p, a);
        if (!a.side && a.L.minibomb && a.turns % 3 === 0) { log(p, 'skill', `${a.name} бросает малую бомбу.`); for (const x of alive(p.foes)) hit(p, a, x, a.L.minibomb, { w: 'more', sure: 1, reach: 1 }); }
        const aura = a.side ? 0 : alive(p.units).reduce((q, x) => q + (x.p.aura || 0), 0);
        a.mp = Math.min(a.cost || 50, a.mp + (a.st.dry ? 0 : Math.max(0, a.a.mana + aura - (!quiet && a.a.moon ? 1 : 0) + (a.a.rod && a.st.shock ? 3 : 0)))); if (a.bank > 0) { const q = Math.min(a.bank, (a.cost || 50) - a.mp); a.mp += q; a.bank -= q; }
        const pt = !a.side && !a.waited && fxv(a, 'patience'), sl = a.side && !sil && a.sks && a.a.mana && a.mp >= 50 && p.units.find(x => x.hp > 0 && fxv(x, 'silence') && (x.sil || 0) < fxv(x, 'silence').v);
        if (pt) { a.waited = 1; a.sure = 1; a.patx = pt.v; log(p, 'us', `${a.name} ждёт своего удара.`); ev(p, { e: 'item', d: a.u, id: pt.id }); }
        else if (sl) { sl.sil = (sl.sil || 0) + 1; a.mp = 0; log(p, 'skill', `${sl.name}: умение врага сорвано.`); ev(p, { e: 'item', d: sl.u, id: fxv(sl, 'silence').id }); ev(p, { e: 'unst', d: a.u, id: 'silence', txt: 'сорвано' }); basic(p, a); }
        else if (a.flee && a.turns > 1) { a.hp = 0; log(p, 'foe', `${a.name} убегает!`); ev(p, { e: 'flee', d: a.u }); }
        else if (a.side && !sil && a.sks && a.a.mana && a.mp >= 50 && !a.fizz && p.units.some(x => x.hp > 0 && x.L.prophet)) { a.fizz = 1; a.mp = 0; log(p, 'skill', `${a.name}: умение уходит в пустоту.`); ev(p, { e: 'unst', d: a.u, id: 'silence', txt: 'в пустоту' }); basic(p, a); }
        else if (!sil && (a.side ? a.sks && a.a.mana && a.mp >= 50 : a.sk && a.mp >= (a.cost || 50))) { cast(p, a); if (!a.side && a.encore && a.hp > 0) { a.encore = 0; if (!a.sk.c.mana && alive(p.foes).length) { const m = a.mp; ev(p, { e: 'more', a: a.u }); cast(p, a, 1); a.mp = m; } } else if (again(a) && alive(p.foes).length) { const m = a.mp; ev(p, { e: 'more', a: a.u }); cast(p, a, .6); a.mp = m; } }
        else { basic(p, a); if (again(a)) basic(p, a); }
      }
    }
    for (const k in a.st) if (!a.st[k].ever && !a.st[k].keep && !a.st[k].grow && !(a.st[k].deep && a.hp > a.hpm * .5 && p.units.some(x => x.u === a.st[k].deep && x.hp > 0)) && --a.st[k].t <= 0) delete a.st[k];
    ev(p, { e: 'end', a: a.u, mp: a.mp, st: terms(a.st), mob: a.mob && mobs(a), ward: a.ward });
    return ACT;
  }
  function foeRule(p, a) { // защита и правила боссов, см. jobs.js
    const e = D.enemies[a.key], us = alive(p.units); let an = e.anti || '';
    if (e.rule === 'three') { const f = a.hp / a.hpm, ph = f > .66 ? 1 : f > .33 ? 2 : 3; if (a.ph !== ph) { a.ph = ph; log(p, 'boss', ph === 1 ? `${a.name} гасит свет.` : ph === 2 ? `${a.name} срывает щиты и гонит призванных.` : `${a.name} больше не ждёт: бьёт всё сильнее.`); } if (ph === 1) p.dkx = Math.min(100, (p.dkx || 0) + 10); else if (ph === 2) an += ' purify hunter'; else a.a.atk += (a.atk0 = a.atk0 || a.a.atk) * .05; }
    if (an.includes('twice') && !a.xt) { a.xt = 1; p.q.unshift(a.u); }
    if (an.includes('snuff')) p.dkx = Math.min(100, (p.dkx || 0) + 6);
    if (an.includes('mute') && a.turns % 3 === 0 && us.length) { const t = us.reduce((q, x) => x.mp > q.mp ? x : q); afflict(p, a, t, 'silence', 2); log(p, 'foe', `${a.name} вычёркивает: ${t.name} без голоса.`); }
    if (e.rule === 'glass') { a.mir = a.turns % 3 === 0 ? 1 : 0; if (a.mir) log(p, 'boss', `${a.name} поднимает зеркало: удары возвращаются.`); }
    if (e.rule === 'clock' && a.turns % 5 === 0) { const n = a.turns / 5; if (n >= 12) { log(p, 'boss', `${a.name} бьёт двенадцать. Время вышло.`); for (const x of us) raw(p, a, x, x.hp, 'late'); } else log(p, 'boss', `Часы бьют: ${n} из 12.`); }
    if (an.includes('hunter')) { const h = us.find(x => x.mob && x.mob.length && !x.L.anchor); if (h) { const m = h.mob.pop(); lost(p, h, m, 1); log(p, 'foe', `${a.name} прогоняет призванного.`); ev(p, { e: 'end', a: h.u, mp: h.mp, st: terms(h.st), mob: mobs(h), ward: h.ward }); } }
    const fs = alive(p.foes);
    if (an.includes('healer')) { const t = fs.filter(x => x.hp < x.hpm && !x.inv).sort((x, y) => x.hp / x.hpm - y.hp / y.hpm)[0]; if (t) heal(p, a, t, t.hpm * .12 * Math.max(0, 1 - (a.turns || 0) / 30), 1, 'лекарь'); } // лекарь выдыхается, как и тотем: бой не длится вечно
    if (an.includes('cleanse')) for (const x of fs) for (const k of Object.keys(x.st)) if (!D.status[k].good) { const by = p.units.find(u => u.u === x.st[k].by); if (by && by.hp > 0 && (k === 'taunt' && by.L.tauntlock || k === 'poison' && by.L.deeppoison)) continue; cure(p, x, k, 'снято'); }
    if (an.includes('purify')) { for (const x of us) { if (x.ward && !wardlock(p)) { x.ward = 0; ev(p, { e: 'ward', d: x.u, v: 0 }); } for (const k of Object.keys(x.st)) if (D.status[k].good) cure(p, x, k, 'сорвано'); } }
    if (an.includes('totem')) { const b = fs.find(x => x.boss); if (b) heal(p, a, b, b.hpm * .03 * Math.max(0, 1 - (a.turns || 0) / 30), 1, 'тотем'); } // тотем выдыхается: бой не длится вечно
    if (e.rule === 'decree' && a.turns % 3 === 0 && us.length) { const t = us.reduce((q, x) => x.a.atk > q.a.atk ? x : q); put(p, t, 'stun', 1); log(p, 'boss', `${a.name} издаёт указ: ${t.name} пропускает ход.`); }
    if (e.rule === 'gale' && a.turns % 2 === 0) { for (const k of ['link', 'root', 'held']) if (a.st[k]) cure(p, a, k, 'сдуло'); for (const h of us) if (h.mob && h.mob.length && !h.L.anchor) { const l = h.mob; h.mob = []; l.forEach(m => lost(p, h, m, 1)); ev(p, { e: 'end', a: h.u, mp: h.mp, st: terms(h.st), mob: [], ward: h.ward }); } log(p, 'boss', `${a.name} бьёт крыльями: призванных сдуло.`); }
    if (e.rule === 'eclipse') { p.dkx = Math.min(100, (p.dkx || 0) + 12); if (a.turns === 1) log(p, 'boss', 'Свет меркнет с каждым его ходом.'); }
    if (e.rule === 'phase' && a.turns % 2 === 0) log(p, 'boss', Math.floor(a.turns / 2) % 2 ? `${a.name} каменеет: магия его не берёт.` : `${a.name} тает в дымке: железо его не берёт.`);
    if (e.rule === 'grow') { a.a.atk *= 1.12; if (a.turns === 3) log(p, 'boss', `${a.name} крепнет с каждым ходом.`); }
    if (e.rule === 'toll') { a.a.atk *= 1.08; if (a.turns % 3 === 0) { for (const x of us) { if (x.ward && !wardlock(p)) { x.ward = 0; ev(p, { e: 'ward', d: x.u, v: 0 }); } afflict(p, a, x, 'silence', 1); } log(p, 'boss', `${a.name} бьёт в набат: щиты сорваны, голоса нет.`); } }
    if (e.rule === 'shuffle' && a.turns % 2 === 0 && us.length > 1) { const t = pick(us); put(p, t, 'bait', 2); log(p, 'boss', `${a.name} выдёргивает вперёд: ${t.name}.`); }
  }
  const again = a => a.L.repeat && a.hp > 0 && R() < Math.min(.6, a.L.repeat);
  function basic(p, a) {
    if (a.p.mend) {
      const w = alive(p.units).reduce((q, x) => x.hp / x.hpm < q.hp / q.hpm ? x : q);
      if (w.hp < w.hpm * .8 || w.st.sun) { ev(p, { e: 'cast', a: a.u, w: 'heal' }); heal(p, a, w, a.a.atk * a.p.mend * a.a.heal * (.9 + R() * .2), 0, 'обычное лечение вместо удара'); return; }
    }
    if (a.p.nohit) { const w = alive(p.units).reduce((q, x) => x.hp / x.hpm < q.hp / q.hpm ? x : q); ev(p, { e: 'cast', a: a.u, w: 'heal' }); w.ward = Math.max(w.ward || 0, Math.round(w.hpm * .12 * (1 + (a.L.coverup || 0)))); ev(p, { e: 'ward', d: w.u, v: w.ward }); if (a.L.coverclean) cleanse1(p, w); return; }
    const t = target(p, a); if (!t) return;
    ev(p, { e: 'swing', a: a.u, d: t.u, w: weapon(a), back: a.st.veil ? 1 : 0 });
    const c = a.side ? null : a.sk.c, o = c ? { c, load: .35 } : {}; const m1 = (1 + (a.sheen || 0)) * (a.p.basic || 1); a.sheen = 0;
    if (a.L.split) for (let n = 0; n < 3; n++) { const q = t.hp > 0 ? t : target(p, a); if (!q || a.hp <= 0) break; hit(p, a, q, m1 * .45, n ? { ...o, w: 'more' } : o); trig(p, a, 'hit', q); } else { hit(p, a, t, m1, o); trig(p, a, 'hit', t); }
    if (a.p.flurry && R() < a.p.flurry) { const q = t.hp > 0 ? t : target(p, a); if (q) hit(p, a, q, .7, { ...o, w: 'more' }); }
    if (a.p.pet) { const q = t.hp > 0 ? t : target(p, a); if (q) hit(p, a, q, a.p.pet, { w: 'pet', phys: 1, reach: 1 }); }
    if (t.hp > 0 && t.p.counter && !a.a.ranged && R() < t.p.counter && a.hp > 0) hit(p, t, a, .9, { w: 'counter' });
  }
  const weapon = a => a.a.ranged ? a.a.magic ? 'bolt' : 'arrow' : 'melee';
  function cast(p, a, weak) {
    const now = a.side && a.sks.filter(q => q.sky && q.sky === p.sky), std = a.side && a.sks.filter(q => !q.sky);
    const k = a.side ? now.length && R() < .6 ? pick(now) : std[(a.casts = (a.casts || 0) + 1) % std.length] : weak ? { ...a.sk, c: { ...a.sk.c, shot: a.sk.c.shot * weak } } : a.sk; a.mp = 0;
    log(p, a.side ? 'foe' : 'skill', `${a.name}: «${k.name}»`);
    ev(p, { e: 'skill', a: a.u, name: k.name, w: a.side && !k.mul ? 'cast' : weapon(a), els: k.els, c: k.c, n: k.n, fx: k.fx });
    if (a.side) a.spoke = 1; else { const b = p.foes.find(x => x.hp > 0 && x.key && D.enemies[x.key].rule === 'hush'); if (b && (b.hsh = (b.hsh || 0) + 1) <= 50) b.a.atk += (b.atk0 = b.atk0 || b.a.atk) * .03; }
    if (k.c) { release(p, a, k); trig(p, a, 'cast'); if (a.trick && !weak && a.hp > 0 && alive(p.foes).length && (a.casts = (a.casts || 0) + 1) % 2 === 0) { log(p, 'skill', `${a.name}: «${a.trick.name}»`); ev(p, { e: 'trick', a: a.u, name: a.trick.name, fx: a.trick.fx }); act2(p, a, a.trick); } return; }
    act2(p, a, k);
  }
  function act2(p, a, k) { // простые умения: враги и герои, которые их переняли
    const mine = a.side ? p.foes : p.units, own = (k.all ? alive(mine) : [a]).filter(x => !(x.side && (x.st.mark && x.st.mark.ban || x.st.taunt && x.st.taunt.duel && x !== a))); // под знаком инквизитора и на дуэли помощи нет
    if (k.buff) for (const x of own) afflict(p, a, x, k.buff[0], k.buff[1] + (x === a ? 1 : 0));
    if (k.ward) for (const x of own) { x.ward = Math.max(x.ward || 0, Math.round(x.hpm * k.ward)); ev(p, { e: 'ward', d: x.u, v: x.ward }); }
    if (k.heal) for (const x of own) heal(p, a, x, x.hpm * k.heal, 0, `умение «${k.name}»`);
    if (k.call && !a.side) { mkPet(p, a, 'wolf', { max: 9 }); mkPet(p, a, 'wolf', { max: 9 }); }
    else if (k.call && alive(p.foes).length < 4) { const u = foeUnit(k.call, p.m || 1, p.z); u.minion = 1; p.foes.push(u); ev(p, { e: 'call', unit: { ...u, st: {} } }); }
    if (!k.mul) return; const en = alive(a.side ? p.units : p.foes), ts = k.n >= en.length ? en : en.sort(() => R() - .5).slice(0, k.n);
    const wide = a.side && ts.length > 1; if (wide) for (const x of p.units) if (x.hp > 0) for (const m of (x.mob || []).slice()) petHit(p, a, x, m, k.mul * .4); // удар по площади задевает и существ
    for (const t of ts) { if (a.side && !t.side && t.L.parry && !t.parried && t.hp > 0) { t.parried = 1; log(p, 'skill', `${t.name} возвращает удар.`); hit(p, t, a, k.mul, { w: 'counter', sure: 1, reach: 1 }); continue; } hit(p, a, t, k.mul * (a.side ? 1 : 1.2), { st: k.st, w: 'skill', reach: 1, fx: k.fx, nopet: wide }); }
  }

  function event(p) { // случай между волнами
    const Z = D.zones[p.z]; if (Z.raid || R() > .14 * (1 + up('archive') * .2)) return;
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
  const EVT = 75, GAP = [210, 330], UNIT = { forest: 6, salt: 22, crypt: 70 }, BUFFS = { brave: 6, tough: 6, swift: 6, curse: 4, hardy: 5, nimble: 5, wise: 5, keen: 5, regen: 5, lucky: 5, frail: 4, slow: 4, dull: 4, jinx: 4 };
  const known = o => o.key || o.name, flag = k => k === 'raid' ? s.raidWins > 0 : !!s.fl[k];
  const TELL = { f: ['forest'], s: ['salt'], c: ['crypt'], p: ['peaks'], m: ['mines'], g: ['city'], h: ['port'], w: ['waste'], l: ['grove'], a: ['vault'], t: ['sands'], e: ['edge'] }, own = (o, z) => o.zones === '*' || (TELL[o.zones] || []).includes(z);
  const canTell = (o, z) => own(o, z) && !s.evs[o.id] && (!o.need || flag(o.need)) && (!o.not || !flag(o.not)) && (!o.only || flag(o.only));
  function nextStory(z) {
    let l = D.stories.filter(o => canTell(o, z));
    if (!l.some(o => !o.need)) { for (const o of D.stories) if (!o.need && !o.not && own(o, z) && !o.pick.some(x => x.out.some(y => y.startsWith('fl:')))) delete s.evs[o.id]; l = D.stories.filter(o => canTell(o, z)); } // всё рассказано, можно начать сначала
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
    const a = stats(h, mates(h, p.ids), p.buf), T = TIER[rank(h) - 1] || 1.6, n = h.lv - 1, base = [0, .74, .56, .38][x.v];
    const q = x.stat === 'con' ? a.con / ((6.5 + 1.1 * n) * T) : x.stat === 'dex' ? a.dex / ((6.2 + .95 * n) * T) : x.stat === 'int' ? a.int / ((4.5 + .55 * n) * T) : x.stat === 'light' ? .75 + alive(p.units).reduce((v, u) => v + u.a.light, 0) * .035 : .8 + a.crit * 1.6;
    const bq = (p.buf && p.buf.lucky ? 1.6 : 1) * (p.buf && p.buf.jinx ? .7 : 1); // удача помогает в любой проверке; свитки характеристик уже сидят в самих характеристиках
    return clamp(base * Math.pow(q * bq, .5), .12, .95);
  }
  const owner = (p, e) => p.ids.map(hero).find(h => skillOf(h).els.includes(e) || (h.laws || []).includes(e));
  const taleUnit = z => (UNIT[z] || D.zones[z].unit || 70) * (1 + Math.min(60, (s.zones[z] || { best: 0 }).best) / 40), payFor = (z, v) => Math.round([0, 5, 14, 36][v] * taleUnit(z));
  // ---------- склонности: выбор в событиях незаметно решает, какой редкий материал попросят добыть ----------
  const LEAN = { con: 'fire', light: 'fire', dex: 'swarm', int: 'star', pay: 'star', luck: 'storm', sure: 'ice' }, LEANEL = { fire: 'fire', ice: 'ice', stone: 'ice', storm: 'storm', many: 'swarm', beast: 'swarm', song: 'star', time: 'star' };
  function lean(o, x) { const k = x.stat === 'el' ? LEANEL[x.v] : LEAN[x.stat]; if (!k) return; const L = s.lean = s.lean || {}; L[k] = Math.min(12, (L[k] || 0) + (x.stat === 'sure' ? .5 : 1)); (s.leanBy = s.leanBy || {})[k] = o.name; }
  const RQWHO = ['Собиратель редкостей', 'Мастер без вывески', 'Вдова алхимика', 'Человек в дорожном плаще', 'Старьёвщик с Кривой улицы'], RQEND = ['Как договаривались. Откуда оно у меня, не спрашивай.', 'Держи. Я таких вещей боюсь, а тебе в самый раз.', 'Честная работа. Вещь твоя, и я её не видел.'];
  function rqMake() { // задание живёт в сохранении, а в список заданий встаёт заново при каждой загрузке
    const r = s.rq; D.quests = D.quests.filter(q => !q.rep); if (!r || !D.enemies[r.foe] || !D.items[r.mat]) return;
    D.quests.push({ id: 'rq' + r.n, rep: 1, name: D.items[r.mat].name, text: `${D.enemies[r.foe].name}: победи ${r.need}`, need: r.need, run: 1, val: st => st.kills[r.foe] || 0, give: { item: [r.mat, 1] }, zone: r.z, who: r.who, tale: r.tale, thanks: r.thanks });
  }
  function rqNew() {
    const L = s.lean || {}, l = Object.keys(D.qmats).filter(m => s.zones[D.qmats[m][1]]).map(m => [m, 1 + (L[D.qmats[m][0]] || 0)]); if (!l.length) return;
    let x = R() * l.reduce((a, q) => a + q[1], 0), mat = l[0][0]; for (const [m, w] of l) { if ((x -= w) < 0) { mat = m; break; } }
    const [k, z] = D.qmats[mat], Z = D.zones[z], zi = D.zoneOrder.filter(q => !D.zones[q].raid).indexOf(z), foe = pick(Z.pool)[0], n = ((s.rq || {}).n || 0) + 1, by = (L[k] || 0) >= 1 && (s.leanBy || {})[k];
    if (s.rq) { delete s.qs['rq' + s.rq.n]; delete s.qd['rq' + s.rq.n]; }
    s.rq = { n, mat, foe, z, need: 40 + zi * 15, who: pick(RQWHO), thanks: pick(RQEND), tale: `${Z.name}: ${D.enemies[foe].name}. Разберитесь с ними, и ${D.items[mat].name.toLowerCase()} ваш${by ? `. О вас говорят после случая «${by}». Потому я и пришёл к вам, а не к другим` : ''}.` };
    for (const q in L) L[q] *= .8; // склонность выветривается
    rqMake(); s.qs['rq' + n] = s.kills[foe] || 0; say('quest', { id: 'rq' + n });
  }
  function choices(p) {
    const o = story(p.tale.id); return o.pick.map((x, i) => { const e = x.stat === 'el', w = e && owner(p, x.v), cost = x.stat === 'pay' ? payFor(p.z, x.v) : 0; return { ...x, i, who: w, cost, hide: e && !w, off: cost > s.coin, odds: odds(p, x), deadly: x.bad.includes('wipe'), harsh: x.bad.some(b => b === 'hurt3' || b === 'me3') }; }).filter(x => !x.hide);
  }
  function choose(z, i) {
    const p = P(z); if (!p || p.phase !== 'event' || p.tale.res) return null; const x = choices(p).find(q => q.i === i); if (!x || x.off) return null;
    if (x.cost) s.coin -= x.cost; const ok = R() < x.odds, o = story(p.tale.id), got = [];
    s.evs[o.id] = 1; s.evN = 0; lean(o, x); p.tale.res = { ok, text: ok ? x.ok : x.no, label: x.label, got }; p.t = 0; p.tale.end = 45;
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
    else if (w === 'mat' && n > 0) { const l = [...new Set([...Z.forage, ...Z.pool.flatMap(q => D.enemies[q[0]].drops.filter(y => y[1] > .3 && D.items[y[0]].price < 30).map(y => y[0]))])]; if (l.length < 3) l.push(...new Set(Z.pool.flatMap(q => D.enemies[q[0]].drops.map(y => y[0])).filter(y => D.items[y].kind === 'mat' && !D.items[y].quest && D.items[y].price < 1000 && !l.includes(y)))); // в дальних землях дешёвых материалов нет: дают местные, но меньше
      for (let i = 0; i < Math.min(n + 1, 3) && l.length; i++) { const it = l.splice(ri(0, l.length - 1), 1)[0]; give(it, Math.max(1, Math.round(ri(3, 5) * (n + 1) * Math.min(1, 30 / D.items[it].price)))); } }
    else if (w === 'mat') { let q = 0; for (const it in p.chest) if (D.items[it].kind === 'mat' && !D.items[it].quest) { const y = Math.floor(p.chest[it] * [0, .35, .6][-n]); p.chest[it] -= y; q += y; if (!p.chest[it]) delete p.chest[it]; } got.push(['lost', q]); }
    else if (w === 'rare') { const l = { forest: ['amber', 'amber', 'fluff'], salt: ['glass', 'glass', 'mirage'], crypt: ['ecto', 'pearl'] }[p.z] || D.zones[p.z].rares || ['pearl']; give(pick(l), p.z === 'forest' ? ri(1, 2) : 1); }
    else if (w === 'item') give(v, 1);
    else if (w === 'gear') { const l = Object.values(D.items).filter(d => d.kind === 'gear' && !d.rare && !d.lvl && !d.size && !(D.prize(d.id) > 3) && d.tier <= zi + 1 && d.tier >= zi && s.heroes.some(q => fits(q, d.id))), odd = l.filter(d => d.odd), d = pick(odd.length && R() < .3 ? odd : l); if (d) give(d.id, 1); }
    else if (w === 'el') { s.coin += 240; got.push(['coin', 240]); }
    else if (w === 'heal') { const f = [0, .3, .6, 1][n]; p.units.forEach(x => { x.hp = Math.min(x.hpm, Math.round(x.hp + x.hpm * f)); }); got.push(['heal', Math.round(f * 100)]); }
    else if (w === 'hurt') { const f = [0, .2, .4, .65][n]; us.forEach(x => cut(x, f)); got.push(['hurt', Math.round(f * 100)]); }
    else if (w === 'me') { const f = [0, .3, .55, .85][n], x = p.units.find(q => q.id === p.tale.h); if (x) cut(x, f); got.push(['me', Math.round(f * 100)]); }
    else if (w === 'xp') { const q = [0, .12, .3, .6][n]; p.ids.forEach(id => { const y = hero(id); learn(y, need(y.lv) * q); }); got.push(['xp', Math.round(q * 100)]); }
    else if ((w === 'own' || w === 'gift') && h) { const c = skillOf(h).c || {}, bad = ['mark', 'burn', 'poison', 'bleed', 'chill', 'shock', 'stun', 'weak', 'root', 'link'].find(k => c[k] > 0) || 'weak', good = c.ward || c.mend ? 'ward' : c.veil ? 'veil' : c.rage || c.fury ? 'fury' : '';
      const o = w === 'own' ? { h: h.id, id: bad, to: 0 } : good ? { h: h.id, id: good, to: 2 } : { h: h.id, id: bad, to: 1 }; p.omen = o; got.push(['omen', o.id, o.to]); }
    else if (w === 'mana') { us.forEach(x => { x.mp = x.cost || 50; }); got.push(['mana']); }
    else if (BUFFS[w]) { p.buf = p.buf || {}; p.buf[w] = (p.buf[w] || 0) + BUFFS[w]; got.push(['buf', w, BUFFS[w]]); if (STATBUF[w]) p.ids.map(hero).filter(Boolean).forEach(refresh); }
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
    if (t.res) { s.evT = ri(...GAP); s.evN = 0; } else { s.evN = Math.min(4, (s.evN || 0) + 1); s.evT = Math.min(900, GAP[1] * 2 ** s.evN); log(p, 'sys', 'Отряд проходит мимо. Может, ещё встретятся.'); } // не отвечают, значит не до историй: зовём реже
    if (p.dead) { p.dead = 0; p.units.forEach(x => { x.hp = 0; }); p.wave = Math.floor(p.wave / 10) * 10; p.phase = 'rest'; p.dl = REST; p.next = null; say('wipe', { z: p.z }); ev(p, { e: 'wipe' }); }
  }
  const go = z => { const p = P(z); if (p && p.phase === 'event') leave(p); };
  function beaten(p) { // победа в тайном месте: вещь, которой больше нигде нет
    const id = p.place, q = D.places[id], own = s.fl['won_' + id]; s.fl['won_' + id] = 1; p.fields = []; p.place = ''; p.wave--; p.foes = [];
    p.units.forEach(x => { x.st = {}; x.ward = 0; x.mob = []; x.hp = Math.max(x.hp, Math.round(x.hpm * .6)); });
    if (own) s.coin += 480; else { p.chest[q.loot] = (p.chest[q.loot] || 0) + 1; s.seen[q.loot] = 1; }
    log(p, 'boss', q.win); say('place', { z: p.z, id, win: 1, own: own ? 1 : 0 }); p.phase = 'walk'; ev(p, { e: 'reset' }); return WALK;
  }

  const bank = p => { p.safe = { c: { ...p.chest }, m: p.coin }; }; // привал: всё, что донесли, разгром уже не тронет
  function step(p) {
    const Z = D.zones[p.z]; if (!p.safe) bank(p);
    if (p.phase === 'walk') { spawn(p); return .7; }
    if (p.phase === 'event') { leave(p); return WALK; }
    if (p.phase === 'rest') { muster(p); p.phase = 'walk'; ev(p, { e: 'reset' }); return WALK; }
    const d = act(p);
    if (!alive(p.foes).length) {
      if (p.place) return beaten(p) + d;
      s.tot.waves++; { const l = p.ids.map(hero).filter(h => h && p.xg && p.xg[h.id] >= .5).map(h => `${h.name} +${Math.round(p.xg[h.id])}`); if (l.length) log(p, 'loot', `Опыт: ${l.join(', ')}.`); p.xg = null; } if (p.buf && p.buf.regen) for (const x of alive(p.units)) heal(p, x, x, x.hpm * .12, 1, 'добрый знак'); { let re = 0; for (const b in p.buf) if (!--p.buf[b]) { delete p.buf[b]; re = re || STATBUF[b]; } if (re) p.ids.map(hero).filter(Boolean).forEach(refresh); } if (p.fell) { if ((s.cnt.safe || 0) < 8) s.cnt.safe = 0; } else cnt('safe'); p.fields = []; p.lit = 0; p.corpse = Math.min(2, p.corpse || 0); for (const k in p.fix || {}) if (p.fix[k] > 0) p.fix[k]--;
      p.units.forEach(x => { x.mob = (x.mob || []).filter(m => x.hp > 0 && ['beast', 'mech'].includes(petKind(m.k).life)); const seen = {}, h = hero(x.id); // звери и машины идут дальше, нежить и двойники остаются в бою
        for (const m of x.mob) if (petKind(m.k).life === 'beast') { m.hp = Math.min(m.hpm, m.hp + Math.round(m.hpm * .35)); if (h && !seen[m.k]) { seen[m.k] = 1; const b = (h.pets = h.pets || {})[m.k] = h.pets[m.k] || { w: 0 }; b.w++; } } petSync(p, x); });
      const z = s.zones[p.z] = s.zones[p.z] || { best: 0, open: 1 };
      if (p.wave > z.best) { z.best = p.wave; unlock(p.z); }
      if (Z.raid && p.wave >= Z.goal) { s.raidWins++; (s.rt = s.rt || {})[p.z] = Z.cd; (s.rw = s.rw || {})[p.z] = ((s.rw || {})[p.z] || 0) + 1; log(p, 'boss', `${Z.name}: рейд пройден. Добыча ждёт в сундуке.`); if (s.rw[p.z] === 1) loot(p, 'uncurse', 1); say('raid', { win: 1, z: p.z, first: s.rw[p.z] === 1 }); homeward(p); p.ids = []; p.units = []; p.foes = []; ev(p, { e: 'reset' }); return 1; }
      const keep = p.units.some(x => x.hp > 0 && x.L.saint); alive(p.units).forEach(x => { x.st = {}; x.ward = keep ? Math.round((x.ward || 0) / 2) : 0; x.hp = Math.min(x.hpm, x.hp + Math.round(x.hpm * (.22 + up('mend') * .04))); });
      p.units.forEach(x => { if (x.hp <= 0) { x.hp = Math.round(x.hpm * (.35 + up('chapel') * .1)); x.mp = 0; x.st = {}; } });
      for (const it of Z.forage) if (R() < .22) loot(p, it, ri(1, 2));
      if (p.wave % 10 === 0) bank(p);
      p.phase = 'walk'; const told = meet(p); if (!told) event(p); ev(p, { e: 'win' }); return told ? 1e9 : d + WALK * Math.pow(.9, up('stable'));
    }
    if (!alive(p.units).length) {
      if (p.place) { const w = p.wave - 1; log(p, 'boss', `${D.places[p.place].name}: отряд едва выбрался. Счёт волн не изменился.`); say('place', { z: p.z, id: p.place, win: 0 }); for (const o of D.stories) if (s.evs[o.id] && o.pick.some(x => [...x.out, ...x.bad].includes('boss:' + p.place))) { delete s.evs[o.id]; if (o.not) delete s.fl[o.not]; } // история позовёт ещё раз
        Object.assign(p, { place: '', wave: w, phase: 'rest', foes: [], fields: [] }); ev(p, { e: 'wipe' }); return REST; }
      if (Z.raid && (p.tries || 0) < up('raidhq')) { p.tries = (p.tries || 0) + 1; p.units.forEach(x => { x.hp = Math.round(x.hpm * .5); x.mp = 0; x.st = {}; x.mob = []; }); log(p, 'boss', `Отряд собирается и идёт снова. Попыток осталось: ${up('raidhq') - p.tries}.`); ev(p, { e: 'sync' }); return d; }
      if (bagSpend(p.z, 'revive')) { p.units.forEach(x => { x.hp = x.hpm; x.st = {}; }); log(p, 'boss', 'Свиток возрождения сгорает. Отряд встаёт.'); say('revive', { z: p.z }); ev(p, { e: 'sync' }); return d; }
      let lost = 0, lc = 0; if (!Z.raid) { const sf = p.safe || { c: {}, m: 0 }; for (const k in p.chest) { const n = Math.ceil(Math.max(0, p.chest[k] - (sf.c[k] || 0)) / 2); lost += n; if (!(p.chest[k] -= n)) delete p.chest[k]; } lc = Math.ceil(Math.max(0, p.coin - sf.m) / 2); p.coin -= lc; bank(p); p.buf = p.buf || {}; p.buf.hurt = Math.max(1, 5 - up('bath')); } // разгром стоит половину того, что собрано после привала, и ранения. Донесённое до привала в сохранности
      log(p, 'boss', Z.raid ? `Отряд отступает: ${Z.name}.` : `Отряд разбит и отступает к привалу. Брошена половина добытого после привала. Герои ранены, волн: ${Math.max(1, 5 - up('bath'))}. Счёт волн: ${Math.floor((p.wave - 1) / 10) * 10}.`);
      if (lost || lc) { const f = (s.fell = s.fell || {})[p.z] = (s.fell || {})[p.z] || { n: 0, c: 0 }; f.n += lost; f.c += lc; } // потери видны в походе, пока игрок не заберёт добычу
      s.zones[p.z].wipes = (s.zones[p.z].wipes || 0) + 1; say('wipe', { z: p.z, lost, coin: lc });
      if (Z.raid) { homeward(p); p.ids = []; p.units = []; p.foes = []; p.wave = 0; ev(p, { e: 'reset' }); if (!Object.keys(p.chest).length && !p.coin) delete s.parties[p.z]; return 1; }
      p.wave = Math.floor((p.wave - 1) / 10) * 10; p.phase = 'rest'; p.foes = []; ev(p, { e: 'wipe' }); return REST * 3;
    }
    return d;
  }
  // после рейда герои сами возвращаются в земли, откуда их позвали, если там осталось место
  function homeward(p) { const by = {}; for (const id of p.ids) { const z = (p.home || {})[id]; if (z && s.zones[z] && hero(id)) (by[z] = by[z] || []).push(id); } p.home = null; const ids = p.ids; p.ids = []; p.units = []; for (const z in by) { const on = P(z) ? P(z).ids : [], l = [...on, ...by[z]].slice(0, psize(z)); if (l.length > on.length) send(z, l); } return ids; }
  function unlock(z) {
    const main = D.zoneOrder.filter(k => !D.zones[k].raid), n = main[main.indexOf(z) + 1], best = (s.zones[z] || {}).best || 0, open = k => { if (!k || s.zones[k]) return; s.zones[k] = { best: 0, open: 1 }; s.letters.push(k); say('unlock', { z: k }); };
    if (!D.zones[z].raid && best >= D.zones[z].goal) open(n); for (const k of D.zoneOrder) if (D.zones[k].raid && D.zones[k].from === z && best >= (D.zones[k].at || 40)) open(k);
  }

  // ---------- штаб ----------
  const CHEAP = new Set(['storage', 'carts', 'clerk', 'tavern', 'shop']); // склад и рынок нужны каждому, их цена растёт обычным шагом
  const upCost = k => D.up[k].costs ? D.up[k].costs[up(k)] || 1e12 : Math.round(D.up[k].base * Math.pow(D.up[k].k, up(k)) * (CHEAP.has(k) ? 1 : Math.pow(2.5, Math.max(0, up(k) - 1))));
  const psize = z => Math.min(8, 1 + (s.up.squad || 0) + (D.zones[z].raid ? 1 : 0)); // мест в составе: одно на старте, плац добавляет по одному, в рейд идёт на одного больше
  const slots = () => 1 + D.beds(s.up.barracks) + (s.up.squad || 0), /* место в отряде всегда даёт и место в гильдии: иначе ставить туда некого */ tavCap = () => 2 + s.up.tavern, tavTime = () => 420 * Math.pow(.85, s.up.tavern);
  const invCap = () => 25 + s.up.storage * 5, benches = () => 2 + s.up.bench + Math.min(up('apprentice'), s.jobs.filter(j => j.up).length), craftSpeed = () => 1 + s.up.forge * .15;
  const upOpen = k => { const f = D.up[k].from; return !f || up(f[0]) >= f[1] && upOpen(f[0]) || up(k) > 0; };
  // постройка идёт по таймеру: чем дороже уровень, тем дольше. Разные постройки строятся одновременно
  const buildTime = k => Math.min(43200, Math.round(30 * Math.pow(upCost(k) / 50, .45))), building = k => (s.builds || {})[k] || null;
  function upgrade(k) { const c = upCost(k); if (s.coin < c || up(k) >= D.up[k].max || !upOpen(k) || building(k)) return false; const t = buildTime(k); s.coin -= c; (s.builds = s.builds || {})[k] = { left: t, tot: t }; return true; }
  // класс выбирают сразу, до оплаты: пока его ищут, выбор можно поменять
  function callClass(id) { if (!D.jobChain.includes(id) || D.jobOpen(id, s)) return false; if (D.jobPicks(s)) return pickClass(id); if (!building('recruit') && !upgrade('recruit')) return false; s.wish = id; return true; }
  function built(k) { s.up[k] = up(k) + 1; if (k === 'recruit' && s.wish) { const w = s.wish, h = pickClass(w); delete s.wish; if (h) return say('built', { up: k, cls: w, name: h.name, in: s.heroes.includes(h) ? 1 : 0 }); } if (k === 'drill' || k === 'arms') s.heroes.forEach(refresh); say('built', { up: k }); }
  function pickClass(id) { if (!D.jobChain.includes(id) || D.jobOpen(id, s) || !D.jobPicks(s)) return false; (s.cls = s.cls || []).push(id); const h = newHero(id); h.lv = 1 + up('rooms') + up('mentor') * 2; h.hold = 1; h.paid = 1; s.tavern.unshift(h); if (recruit(0)) { join(h.id); return h; } crowd(); return h; } // за знакомство уже заплачено: первый герой класса идёт в гильдию даром
  function crowd() { while (s.tavern.length > tavCap()) { const i = s.tavern.findIndex(h => !h.hold); if (i < 0) return; s.tavern.splice(i, 1); } } // лишние гости уходят, но тот, кого позвали, ждёт найма // класс выбирает игрок: под ту землю, где застрял
  function tickBuilds(dt) { for (const k in s.builds || {}) { const b = s.builds[k]; b.left -= dt; if (b.left <= 0) { delete s.builds[k]; built(k); } } }
  function join(id) { // новый герой сразу идёт в отряд, где есть место
    const z = D.zoneOrder.filter(k => s.parties[k] && !D.zones[k].raid).reverse().find(k => P(k).ids.length && P(k).ids.length < psize(k)); if (!z) return ''; send(z, [...P(z).ids, id]); s.teams[z] = P(z).ids.slice(); return z;
  }
  // Цена найма: чем больше гильдия, тем дороже. Хорошие черты и редкий класс поднимают цену, плохие сбивают
  function hireCost(h) { if (h.paid) return 0; const q = (h.tr || []).reduce((a, t) => a + ({ good: .25, bad: -.15, mixed: .08 }[D.traits[t].kind] || 0), 1) + (h.lv - 1) * .1; return Math.max(5, Math.round(15 * Math.pow(s.heroes.length, 1.5) * Math.max(.5, q) * (D.jobs[h.cls] ? D.jobs[h.cls].hire : 1) / 5) * 5); }
  function recruit(i) { if (s.heroes.length >= slots()) return false; const c = s.tavern[i] && hireCost(s.tavern[i]); if (!s.tavern[i] || s.coin < c) return false; s.coin -= c; const h = s.tavern.splice(i, 1)[0]; if (!h) return false; delete h.hold; delete h.paid; s.heroes.push(h); know(h.cls); return h; }
  // отпустить героя: койка свободна, но в дорогу ему дают денег, и чем он опытнее, тем больше
  const leaveCost = h => Math.round(20 * h.lv * h.lv * (1 - up('farewell') * .15));
  // Плавильня, Аукцион, Кладовая вещей, Обсерватория
  function scrapOf(it) { const d = D.items[it], r = d && d.kind === 'gear' && (d.rec || (D.items[D.baseId(it)] || {}).rec), q = up('smelt') ? .2 + up('smelt') * .1 : 0, o = {}; if (!r || !q) return null; for (const m in r) if (!D.items[m].quest) { const n = Math.floor(r[m] * q); if (n) o[m] = n; } return Object.keys(o).length ? o : null; }
  function scrap(it) { const o = scrapOf(it); if (!o || !has(it)) return false; take(it, 1); for (const m in o) add(m, o[m], 1); return true; }
  const aucWait = () => Math.max(0, (s.aucT || 0) + (28 - up('auction') * 4) * 3600e3 - Date.now());
  function auction(it) { if (!up('auction') || aucWait() > 0 || !has(it) || D.items[it].kind !== 'gear') return 0; const c = worth(it, 1) * 3; take(it, 1); s.coin += c; s.aucT = Date.now(); return c; }
  function swapSet(h) { if (!h || !up('wardrobe') || Object.keys(h.eq).some(k => stuck(h, k))) return false; const o = h.eq2 || {}; h.eq2 = h.eq; h.eq = o; refresh(h); return true; }
  function forecast(z) { const p = P(z); if (!p || !up('observ') || p.place || p.z === D.zoneOrder[0]) return []; const c = { rain: 0, heat: 0, ...D.skyZone[p.z] }; if (!(c.rain + c.heat)) return []; p.skyX = p.skyX || []; while (p.skyX.length < 5) p.skyX.push(R()); return p.skyX.slice(0, up('observ')).map(x => x < c.rain ? 'rain' : x < c.rain + c.heat ? 'heat' : ''); }
  function dismiss(id) { const h = hero(id), z = where(id); if (!h || s.heroes.length < 2 || s.coin < leaveCost(h)) return false; s.coin -= leaveCost(h); if (z) recall(z, id); Object.keys(h.eq).forEach(k => unequip(h, k, 1)); for (const k in h.eq2 || {}) add(h.eq2[k], 1, 1); s.heroes = s.heroes.filter(x => x !== h); return true; }
  // чего не хватает и сколько стоит докупить: материалы за монеты впятеро дороже продажи
  // докупить можно только то, что прямо сейчас лежит в лавке редкостей, и только целой партией по её цене
  function lackMat(rec) { const l = Object.keys(rec).filter(m => has(m) < rec[m]).map(m => [m, rec[m] - has(m)]); if (!l.length) return { l, c: 0, lots: [] }; if (!gate('shop') || !s.shop) return null;
    const lots = l.map(([m, n]) => s.shop.l.findIndex(x => x.k === 'item' && x.it === m && !x.sold && x.n >= n)); return lots.includes(-1) ? null : { l, lots, c: lots.reduce((a, i) => a + s.shop.l[i].c, 0) }; }
  function buyMats(rec, extra = 0) { const q = lackMat(rec); if (!q || !q.l.length || s.coin < q.c + extra) return false; s.coin -= q.c; q.lots.forEach(i => { const x = s.shop.l[i]; add(x.it, x.n, 1); x.sold = 1; }); return true; }
  // дерево класса: узел на 5, 10 и 15 уровнях. Вершина стоит ресурс класса. Выбор навсегда
  const nodeCost = h => { const k = [0, 0, 1, 3, 8, 20][(h.laws || []).length], m = D.jobs[h.cls].mat; return k ? [m[0], m[1] * k] : null; }; // с тридцатого уровня каждая ступень стоит ресурс класса, и чем выше, тем больше
  const canNode = h => !!D.jobs[h.cls] && (h.laws || []).length < 6 && h.lv >= CAPS[(h.laws || []).length + 1];
  const nodeReady = h => { if (!canNode(h)) return false; const c = nodeCost(h); return !c || has(c[0]) >= c[1]; }; // можно выбрать прямо сейчас: и уровень есть, и ресурс вершины
  // свиток сброса: вербовщик продаёт его всё дороже. Цена в золотых
  const RESET = [25, 50, 150, 300, 500, 800, 1200, 1800, 2500, 3500, 5000, 7000, 10000], resetCost = () => RESET[Math.min(RESET.length - 1, s.cnt.rst || 0)] * 10000;
  function buyReset() { const c = resetCost(); if (!up('recruit') || s.coin < c) return false; add('reset', 1, 1); s.coin -= c; cnt('rst'); return true; }
  function useReset(id) { const h = hero(id); if (!h || !(h.laws || []).length || !take('reset', 1)) return false; h.laws = []; h.xp = 0; delete h.foe; refresh(h); noteLinks(h); return true; }
  function learnNode(id, n) { const h = hero(id); if (!h || !canNode(h) || !D.nextNodes(h).some(x => x.id === n)) return false; const c = nodeCost(h); if (c && !take(c[0], c[1])) return false; h.laws = [...(h.laws || []), n]; learn(h, 0); cnt('node'); refresh(h); noteLinks(h); say('promo', { h: id }); return true; }

  // ---------- сумка отряда: расходники, которые мастер применяет сам ----------
  const stackN = () => 1 + up('pouch'), bagCap = () => up('apoth'), bagOf = z => { s.bags = s.bags || {}; const b = s.bags[z] = s.bags[z] || []; while (b.length < bagCap()) b.push(null); return b; };
  function bagPut(z, i, it) { const b = bagOf(z); if (i < 0 || i >= bagCap() || !D.items[it] || D.items[it].kind !== 'use') return false; if (b[i] && b[i].it !== it) bagTake(z, i); const n = Math.min(stackN() - (b[i] ? b[i].n : 0), has(it)); if (n <= 0) return false; take(it, n); b[i] = { it, n: (b[i] ? b[i].n : 0) + n }; return true; }
  function bagTake(z, i) { const b = bagOf(z), x = b[i]; if (!x) return false; if (x.n) s.inv[x.it] = has(x.it) + x.n; b[i] = null; return true; }
  function bagFill(z) { for (const x of bagOf(z)) if (x && x.n < stackN() && has(x.it) > 0) { const n = Math.min(stackN() - x.n, has(x.it)); take(x.it, n); x.n += n; } } // между боями ячейка добирает своё со склада
  function bagSpend(z, it) { const b = bagOf(z), i = b.findIndex(x => x && x.it === it && x.n > 0); if (i < 0) return false; --b[i].n; return true; }
  // на кого действует расходник: hero живой герой, fallen упавший, foe враг, party и foes все сразу, any без цели и вне боя
  // кого можно выбрать целью прямо сейчас. Сколько у героя здоровья и маны, не важно. Лечение и мана работают и в пути между волнами
  function bagTargets(z, i) {
    const p = P(z), x = p && bagOf(z)[i]; if (!x || !x.n || !p.ids.length) return []; const U = D.items[x.it].use, hs = alive(p.units), fight = p.phase === 'fight' && alive(p.foes).length > 0;
    if (U.on === 'any') return hs.length ? hs : p.units;
    if (!fight) return p.phase === 'walk' && (U.on === 'hero' || U.on === 'party') && (U.heal || U.healp || U.mana) ? hs : [];
    return U.on === 'fallen' ? p.units.filter(h => h.hp <= 0) : U.on === 'foe' || U.on === 'foes' ? alive(p.foes).filter(f => !f.inv) : hs;
  }
  function useBag(z, i, tg) {
    const p = P(z), b = bagOf(z), x = b[i]; if (!p || !x || !x.n || !p.ids.length) return false; const d = D.items[x.it], U = d.use, fight = p.phase === 'fight' && alive(p.foes).length > 0;
    if (!bagTargets(z, i).length) return false;
    const M = { u: -1, side: 0, id: 0, name: 'Мастер', hp: 0, hpm: 1, L: {}, a: { atk: U.pow || 0 }, st: {}, p: {} }; // от чьего имени действует расходник
    const hs = alive(p.units), fs = alive(p.foes).filter(f => !f.inv);
    let ts = U.on === 'hero' ? hs.filter(h => tg && h.id === tg.hero) : U.on === 'fallen' ? p.units.filter(h => h.hp <= 0) : U.on === 'foe' ? fs.filter(f => tg && f.u === tg.foe) : U.on === 'foes' ? fs : hs;
    if (U.on !== 'any' && !ts.length) return false;
    log(p, 'skill', `Мастер: ${d.name}`); if (fight && (ts[0] || hs[0])) ev(p, { e: 'trick', a: (ts[0] || hs[0]).u, name: d.name, fx: U.fx || 'light' });
    const mend = (t, v) => { if (!t.side && t.a.sober) return; if (!t.side && t.a.herbal) v *= 1.5; if (t.st.wither) v *= .5; v = Math.min(t.hpm - t.hp, Math.round(v)); if (v > 0) { t.hp += v; log(p, 'heal', `${t.name}: +${v} здоровья («${d.name}»)`); ev(p, { e: 'heal', a: t.u, d: t.u, v, hp: t.hp }); } };
    const hurt = (t, v) => { const e = D.enemies[t.key] || {}, an = e.anti || ''; if (e.rule === 'stone') v = Math.min(v, t.hpm * .08); if (an.includes('hard')) v = Math.min(v, t.hpm * .15); if (e.rule === 'arms' && alive(p.foes).some(q => q !== t && !q.boss)) v *= .2; raw(p, M, t, v, 'bomb'); if (t.hp <= 0) die(p, t, hs[0]); };
    const put = (t, id, n, o) => { if (!t.side && D.status[id].good) { if (t.a.sober) return; if (t.a.herbal) n = Math.round(n * 1.5); } if (o && o.focus) { afflict(p, M, t, id, n); if (t.st[id]) t.st[id].focus = 1; } else if (id === 'hot') { t.st.hot = { t: n, m: n, ...o }; ev(p, { e: 'st', d: t.u, id, t: n }); } else afflict(p, M, t, id, n, 0, o && o.own); };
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
    if (U.buf) { p.buf = p.buf || {}; p.buf[U.buf] = (p.buf[U.buf] || 0) + (U.n || 5); if (STATBUF[U.buf]) p.ids.map(hero).filter(Boolean).forEach(refresh); }
    { const th = U.on === 'hero' && ts[0] && fxv(ts[0], 'thrifty'); if (!(th && R() < th.v)) --x.n; else log(p, 'heal', `${ts[0].name} приберёг расходник.`); } delete p.rep[0]; ev(p, { e: 'sync' }); s.tot.used = (s.tot.used || 0) + 1;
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
  const has = it => s.inv[it] || 0, used = () => Object.keys(s.inv).filter(i => D.items[i].kind !== 'mat').length; // у материалов своя полка, место занимают вещи и расходники
  function add(it, n, force) { if (!s.inv[it] && !force && D.items[it].kind !== 'mat' && used() >= invCap()) return false; s.inv[it] = has(it) + n; s.seen[D.baseId(it)] = 1; return true; }
  function take(it, n) { if (has(it) < n) return false; s.inv[it] -= n; if (!s.inv[it]) delete s.inv[it]; return true; }
  const SLOTS = ['h', 'w', 'a', 'n', 'o', 'b'];
  const cursed = it => !!(it && D.items[D.baseId(it)].cursed && !(s.clean || {})[D.baseId(it)]), stuck = (h, k) => cursed(h.eq[k]) && !h.tr.includes('charmed'), mute = h => stats(h).neg.int;
  function uncurse(h, k) { const it = h.eq[k]; if (!cursed(it) || !take('uncurse', 1)) return false; s.clean = s.clean || {}; s.clean[D.baseId(it)] = 1; return true; }
  const hsize = h => h.tr.includes('giant') ? 'L' : h.tr.includes('dwarf') ? 'S' : 'M';
  // перешить готовую вещь под другой размер: половина её цены
  function resize(it, z) { const to = D.resized(it, z), c = Math.round(D.items[it].price * .5); if (!to || to === it || !has(it) || s.coin < c) return false; take(it, 1); add(to, 1, 1); s.coin -= c; return true; }
  // Сорока шлемов не носит: на их месте у неё второй амулет. kind: что кладут в место k, at: где надета вещь, spot: куда она сядет
  const pie = h => h.tr.includes('magpie'), kind = (h, k) => k === 'h' && pie(h) ? 'n' : k, at = (h, it) => Object.keys(h.eq).find(k => h.eq[k] === it) || '';
  const spot = (h, it, to) => { const k = D.items[it].slot, e = h.eq; if (k !== 'n' || !pie(h)) return k; const tw = q => e[q] && D.baseId(e[q]) === D.baseId(it);
    if (tw('n')) return 'n'; if (tw('h')) return 'h'; if (to === 'h' || to === 'n') return to; if (!e.n || stuck(h, 'h')) return 'n'; if (!e.h || stuck(h, 'n')) return 'h';
    const w = q => { const o = e[q], p = power(h); delete e[q]; const v = p - power(h); e[q] = o; return v; }; return w('n') <= w('h') ? 'n' : 'h'; };
  const fits = (h, it) => { const d = D.items[it], L = line(h); return d.kind === 'gear' && !(d.slot === 'h' && pie(h)) && !(D.jobs[h.cls] && D.jobs[h.cls].bare && 'waho'.includes(d.slot)) && (!'hab'.includes(d.slot) || (d.size || 'M') === hsize(h)) && (!d.need || d.need === (d.slot === 'w' ? L.weapon : L.armor)); };
  function equip(h, it, force, to) { if (!fits(h, it)) return false; const k = spot(h, it, to); if (stuck(h, k)) return false; if (!force && whim(h, it) || !take(it, 1)) return false; if (h.eq[k]) add(h.eq[k], 1, 1); h.eq[k] = it; refresh(h); noteLinks(h); return true; }
  // насколько герой станет сильнее, если наденет вещь
  function gain(h, it, to) { const k = spot(h, it, to); if (cursed(it) || stuck(h, k)) return 0; const o = h.eq[k], was = power(h); h.eq[k] = it; const v = power(h) - was; if (o) h.eq[k] = o; else delete h.eq[k]; return v; }
  // кому вещь подойдёт: считается долго, поэтому ответ живёт полторы секунды или пока кто-то из героев не изменился
  let suitC = {}, suitT = 0;
  const suits = it => { const t = Date.now(); if (t - suitT > 1500 || t < suitT) { suitC = {}; suitT = t; } return suitC[it] = suitC[it] || suits1(it); };
  const suits1 = it => s.heroes.filter(h => fits(h, it)).map(h => ({ h, v: at(h, it) ? 0 : gain(h, it), no: whim(h, it) })).sort((a, b) => b.v - a.v);
  function unequip(h, k, silent) { if (!h.eq[k] || stuck(h, k)) return; add(h.eq[k], 1, 1); delete h.eq[k]; if (!silent) refresh(h); }
  function equipBest(h) { // возвращает, сколько вещей сменилось и от чего герой отказался
    let n = 0; const no = [];
    for (const k of SLOTS) {
      const l = Object.keys(s.inv).filter(it => D.items[it].slot === kind(h, k) && fits(h, it) && spot(h, it, k) === k).map(it => [it, gain(h, it, k)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
      for (const [it] of l) if (whim(h, it)) no.push(it); else { equip(h, it, 0, k); n++; break; }
    }
    return { n, no };
  }
  // улучшение вещи в кузне: из рюкзака или прямо на герое
  // улучшение занимает верстак, как ковка: вещь уходит в кузню и возвращается владельцу, когда готова
  const upgTime = it => { const d = D.items[D.baseId(it)]; return Math.round((d.time || 240) * 2 ** (D.lvl(it) - 1)); }; // каждая ступень вдвое дольше прошлой
  function canUpg(it) { const u = D.upg(it); return !!u && (s.jobs.filter(j => j.up).length < up('apprentice') || s.jobs.length < benches()) && s.coin >= u.coin && Object.keys(u.mats).every(m => has(m) >= u.mats[m]); }
  function giveBack(j, it) { const h = j.hero && hero(j.hero), sl = h && j.sl && kind(h, j.sl) === D.items[it].slot ? j.sl : D.items[it].slot; if (h && fits(h, it) && (!h.eq[sl] || D.items[it].cursed)) { if (h.eq[sl]) add(h.eq[sl], 1, 1); h.eq[sl] = it; h.ok[D.baseId(it)] = 1; refresh(h); return true; } add(it, 1, 1); return false; }
  function improve(it, h) {
    const u = D.upg(it); const sl = h ? at(h, it) : ''; if (!u || !canUpg(it) || !(h ? sl : has(it))) return false; s.coin -= u.coin; const kept = {}; for (const m in u.mats) take(m, u.mats[m]);
    if (h) { delete h.eq[sl]; refresh(h); } else take(it, 1); const t = upgTime(it); s.jobs.push({ it: u.to, left: t, tot: t, up: it, hero: h ? h.id : 0, sl, kept }); return u.to;
  }
  function saveSet(k) { s.sets[k] = s.heroes.map(h => [h.id, { ...h.eq }]); }
  function loadSet(k) {
    const set = (s.sets[k] || []).filter(([id]) => hero(id)); let miss = 0;
    set.forEach(([id]) => { const h = hero(id); Object.keys(h.eq).forEach(q => unequip(h, q, 1)); });
    set.forEach(([id, eq]) => { const h = hero(id); for (const q in eq) if (!equip(h, eq[q], 1, q)) miss++; refresh(h); });
    return miss;
  }
  function autosell() { let c = 0; if (!up('clerk')) return 0; for (const it in s.auto) { const x = has(it) - s.auto[it]; if (x > 0) c += sell(it, x); } return c; }
  // Прилавок: проданное не превращается в монеты сразу. Вещи ложатся лотами, покупатели приходят по одному и забирают по лоту
  const LOT = 20, mktCap = () => 3 + up('shop'), mktTime = () => 45 * Math.pow(.9, up('shop') + up('barker')), mktFree = () => mktCap() - (s.mkt || []).length;
  function sell(it, n) { n = Math.min(n, has(it), mktFree() * LOT); if (n <= 0) return 0; s.mkt = s.mkt || []; take(it, n); const c = worth(it, n); for (let k = n; k > 0; k -= LOT) s.mkt.push({ it, n: Math.min(LOT, k) }); return c; }
  function unsell(i) { const l = (s.mkt || [])[i]; if (!l) return false; s.mkt.splice(i, 1); s.inv[l.it] = has(l.it) + l.n; if (!s.mkt.length) s.mktT = 0; return true; }
  function market(dt) { if (!(s.mkt || []).length) { s.mktT = 0; return; } s.mktT = (s.mktT || 0) + dt; const T = mktTime(); while (s.mktT >= T && s.mkt.length) { s.mktT -= T; const l = s.mkt.shift(), c = worth(l.it, l.n); s.coin += c; s.tot.sold += l.n; say('sold', { it: l.it, n: l.n, c }); } if (!s.mkt.length) s.mktT = 0; }
  const worth = (it, n) => Math.round(n * D.items[it].price * (1 + up('shop') * .05 + up('scales') * .03));
  function collect(z) {
    let got = {}, left = 0, coin = 0; if (z) { if (s.fell) delete s.fell[z]; } else s.fell = {};
    for (const k of z ? [z] : Object.keys(s.parties)) {
      const p = P(k); if (!p) continue; coin += p.coin; s.coin += p.coin; p.coin = 0; p.safe = null;
      for (const it in p.chest) {
        const n = p.chest[it];
        if (it in s.auto && !has(it) && s.auto[it] === 0) { s.coin += worth(it, n); coin += worth(it, n); s.tot.sold += n; delete p.chest[it]; got[it] = (got[it] || 0) + n; }
        else if (add(it, n)) { got[it] = (got[it] || 0) + n; delete p.chest[it]; } else left++;
      }
      if (!p.ids.length && !Object.keys(p.chest).length) delete s.parties[k];
    }
    coin += autosell(); return { got, left, coin };
  }
  const jobTime = it => { const d = D.items[it]; return d.time / (d.kind === 'use' ? (d.group === 'scroll' ? 1 + up('script') * .3 : 1 + up('kettle')) : 1 + up('bellows') * .1); }; // у снаряжения, зелий и свитков свои ускорители
  const canCraft = it => { const r = D.items[it].rec; return !!r && !(/^lg_/.test(it) && !up('relic')) && Object.keys(r).every(m => has(m) >= r[m]); };
  const pay = it => { const r = D.items[it].rec; for (const m in r) take(m, r[m]); return 0; };
  const spareMats = it => { if (R() < up('thrift') * .05) { const r = D.items[it].rec; for (const m in r) add(m, r[m], 1); } }; // бережливость срабатывает, когда вещь готова: отменой её не выпросить
  const QN = [1, 5, 10, 50, 0], queues = () => QN.slice(0, 1 + up('queue')); // сколько штук подряд можно заказать, 0 значит без конца
  function craft(it, n) {
    n = n === true ? 0 : +n || (n === 0 ? 0 : 1); if (!queues().includes(n)) n = 1;
    if (s.jobs.length >= benches() || !canCraft(it)) return false;
    const free = pay(it); s.jobs.push({ free, it, left: jobTime(it), auto: !n, n }); return true;
  }
  function cancel(i) { const j = s.jobs.splice(i, 1)[0]; if (j && j.up) { const u = D.upg(j.up); giveBack(j, j.up); for (const m in u.mats) if (!(j.kept && j.kept[m])) add(m, u.mats[m], 1); s.coin += u.coin; return; } if (j && !j.wait && !j.free) { const r = D.items[j.it].rec; for (const m in r) add(m, r[m], 1); } }
  function tickJobs(dt) {
    let left = dt * craftSpeed(); const fin = [];
    for (let i = s.jobs.length - 1; i >= 0; i--) {
      const j = s.jobs[i]; let q = left, guard = 0;
      while (q > 0 && guard++ < 3000) {
        if (j.wait) { if (!canCraft(j.it)) break; j.free = pay(j.it); j.wait = 0; j.left = jobTime(j.it); }
        if (j.left > q) { j.left -= q; break; }
        if (j.up) { const um = D.upg(j.up).mats; for (const m in um) if (!(j.kept && j.kept[m]) && D.items[m].price >= 30 && R() < up('temper') * .1) add(m, um[m], 1); const on = giveBack(j, j.it); cnt('upg'); say('upg', { it: j.it, hero: hero(j.hero) ? j.hero : 0, on }); s.jobs.splice(i, 1); break; }
        q -= j.left; add(j.it, 1, 1); if (!j.free) spareMats(j.it); s.tot.crafts++; fin.push(j.it);
        if (j.it in s.auto) autosell();
        if (j.auto || --j.n > 0) { j.wait = 1; j.left = 0; } else { s.jobs.splice(i, 1); break; }
      }
    }
    for (const it of new Set(fin)) say('craft', { it, n: fin.filter(x => x === it).length }); return fin;
  }
  function newOrder() {
    const zs = Object.keys(s.zones).filter(z => !D.zones[z].raid), pool = [];
    const tierOf = { forest: ['wood', 'fiber', 'copper', 'pelt', 'fang'], salt: ['salt', 'chitin', 'feather', 'iron'], crypt: ['bone', 'shroud', 'silver'] };
    zs.forEach(z => pool.push(...(tierOf[z] || D.zones[z].mats || [])));
    if (R() < .3) { const g = Object.values(D.items).filter(i => i.kind === 'gear' && !i.rare && !i.odd && !i.size && i.tier <= D.maxTier(s)); const i = pick(g); return { w: ri(1, 1e6), it: i.id, n: ri(1, 2), k: 1.9 }; }
    return { w: ri(1, 1e6), it: pick(pool), n: ri(3, 9) * 5, k: 2.4 };
  }
  const orderPay = o => Math.round(D.items[o.it].price * o.n * o.k * (1 + up('board') * .12)) + 10;
  function fillOrders() { while (s.orders.length < 3 + up('caravan')) s.orders.push(newOrder()); }
  function deliver(i) { const o = s.orders[i]; if (!take(o.it, o.n)) return 0; const c = orderPay(o); s.coin += c; cnt('orders'); s.orders[i] = newOrder(); return c; }
  function swapOrder(i) { if (s.ordT > 0) return false; s.orders[i] = newOrder(); s.ordT = 120; return true; }

  // ---------- задания ----------
  const questVal = q => q.pay ? Object.entries(q.pay).reduce((a, [m, n]) => a + Math.min(n, has(m)), 0) : Math.max(0, q.val(s) - (s.qs[q.id] || 0));
  const questDone = q => questVal(q) >= q.need, questOpen = q => q.id in s.qs;
  function openQuests() { // новые задания появляются, когда выполнены прежние или открыта земля
    for (const q of D.quests) if (!questOpen(q) && !s.qd[q.id] && (!q.zone || s.zones[q.zone]) && (q.after || []).every(x => s.qd[x])) { s.qs[q.id] = q.run ? q.val(s) : 0; say('quest', { id: q.id }); }
  }
  function claim(id) { const q = D.quests.find(x => x.id === id); if (!q || s.qd[id] || !questOpen(q) || !questDone(q)) return false; for (const m in q.pay) take(m, q.pay[m]); s.qd[id] = 1; s.coin += q.give.coin || 0; if (q.give.item) add(q.give.item[0], q.give.item[1], 1); if (q.rep && s.rq) { s.rq.done = 1; s.rqT = s.tot.time + 7200 + 1800 * D.zoneOrder.filter(k => !D.zones[k].raid).indexOf(q.zone); } openQuests(); return q; }
  // лучший состав: перебирает сочетания и учитывает, кто с кем ладит
  // урон без живучести и живучесть без урона стоят мало: отряд сильнее, когда есть и то и другое
  const mix = hs => { let d = 0, e = 0; for (const h of hs) { const a = stats(h); d += a.atk * punch(h) * 4; e += a.hp * .35 + a.def + a.mdef; } return Math.pow(d, .65) * Math.pow(e, .35) / (d + e); };
  function bestTeam(z) {
    const n = psize(z), rank = l => l.map(h => [h, power(h)]).sort((a, b) => b[1] - a[1]), free = rank(s.heroes.filter(h => { const w = where(h.id); return !w || w === z; })), l = [...free, ...(free.length < n ? rank(s.heroes.filter(h => { const w = where(h.id); return w && w !== z; })).slice(0, n - free.length) : [])].slice(0, 10); let best = [], bv = -1; // свободных не хватает на все места: добираем сильнейших из других земель
    const go = (i, t) => { if (t.length === n || i === l.length) { const hs = t.map(x => x[0]), v = t.reduce((a, [h, pw]) => a + pw * (1 + mood(h, hs.filter(q => q !== h)).v * .04), 0) * mix(hs) * (hs.some(h => cls(h).pas.mend) ? 1.15 : 1); if (v > bv) { bv = v; best = hs; } return; } go(i + 1, [...t, l[i]]); if (l.length - i - 1 + t.length >= n) go(i + 1, t); };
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
    if (up('library')) for (const h of s.heroes) if (!where(h.id) && h.lv < cap(h)) learn(h, need(h.lv) * dt * up('library') / 144000); // дома читают: уровень за сорок часов на первом уровне Библиотеки
    for (const k in s.rt || {}) s.rt[k] = Math.max(0, s.rt[k] - dt); for (const h of s.heroes) if (h.petd) for (const k in h.petd) { h.petd[k] = h.petd[k].map(t => Math.min(t, tameTime(h)) - dt).filter(t => t > 0); if (!h.petd[k].length) delete h.petd[k]; } s.ordT = Math.max(0, s.ordT - dt);
    market(dt); friends(); openQuests();
    if (!s.lock) { s.tavT += dt; const T = tavTime(); while (s.tavT >= T) { s.tavT -= T; const rare = (s.cls || []).filter(e => D.jobs[e]), h = newHero(rare.length && R() < .3 ? (R() < .5 ? rare[rare.length - 1] : pick(rare)) : pick(BASE)); h.lv = 1 + up('rooms') + up('mentor') * 2; s.tavern.push(h); crowd(); say('guest', {}); } }
    tickJobs(dt); tickBuilds(dt);
  }
  const awayCap = () => (12 + up('beam') * 2 + up('watch')) * 3600;
  function offline(sec) {
    sec = Math.min(sec, awayCap()); quiet = true;
    const b = { waves: s.tot.waves, crafts: s.tot.crafts, lv: s.heroes.reduce((a, h) => a + h.lv, 0), w: Object.fromEntries(Object.keys(s.zones).map(z => [z, s.zones[z].wipes || 0])) }, zn = Object.keys(s.zones).length;
    for (let t = 0; t < sec; t += 30) tick(Math.min(30, sec - t), 1 + up('clock') * .25);
    quiet = false;
    return { sec, waves: s.tot.waves - b.waves, crafts: s.tot.crafts - b.crafts, lv: s.heroes.reduce((a, h) => a + h.lv, 0) - b.lv, fell: Object.keys(s.zones).filter(z => (s.zones[z].wipes || 0) > (b.w[z] || 0)).map(z => [z, s.zones[z].wipes - (b.w[z] || 0)]), zone: Object.keys(s.zones).length > zn };
  }
  // долгая отлучка считается частями, чтобы экран не замирал
  function offlineBy(sec, ms) { let left = Math.min(sec, awayCap()); const r = { sec: left, waves: 0, crafts: 0, lv: 0, fell: [], zone: false }, tot = left; return () => { const t0 = Date.now(); while (left > 0 && Date.now() - t0 < ms) { const q = offline(Math.min(120, left)); left -= q.sec; r.waves += q.waves; r.crafts += q.crafts; r.lv += q.lv; r.zone = r.zone || q.zone; for (const [z, n] of q.fell) { const f = r.fell.find(x => x[0] === z); if (f) f[1] += n; else r.fell.push([z, n]); } } return { done: left <= 0, part: 1 - left / tot, r }; }; }
  function save() { // бой не сохраняется, волна начнётся заново
    return JSON.stringify({ ...s, t: Date.now(), parties: Object.fromEntries(Object.entries(s.parties).map(([z, p]) => [z, { z, ids: p.ids, wave: done(p), chest: p.chest, coin: p.coin, rep: p.rep, repT: p.repT, buf: p.buf, omen: p.omen, next: p.next, tries: p.tries, home: p.home }])) });
  }
  function load(txt) {
    const o = JSON.parse(txt); if (!o || o.v !== 1 || !Array.isArray(o.heroes) || !o.up) throw new Error('bad save');
    if (o.g !== 2 || o.heroes.some(h => !D.jobs[h.cls])) throw new Error('old save'); // сохранения до классов не переносятся, но и текущую игру не стирают
    const old = s, base = JSON.parse(JSON.stringify(fresh()));
    try {
      s = { ...base, ...o, wel: o.wel ?? FRIENDS.length, opt: { ...base.opt, ...o.opt }, up: { ...base.up, ...o.up }, tot: { ...base.tot, ...o.tot } };
      { const ok = i => !!D.items[D.baseId ? D.baseId(i) : i] || !!D.items[i]; for (const i in s.inv) if (!ok(i)) delete s.inv[i]; for (const q of Object.values(s.parties || {})) for (const i in q.chest || {}) if (!ok(i)) delete q.chest[i]; if (s.shop && s.shop.l) s.shop.l = s.shop.l.filter(x => x.k !== 'item' || ok(x.it)); for (const z in s.bags || {}) s.bags[z] = (s.bags[z] || []).map(x => x && !ok(x.it) ? null : x); } // вещей, которых в игре больше нет, в сохранении не остаётся
      if (o.up.squad === undefined) s.up.squad = Math.min(7, Math.max(0, ...Object.values(s.parties || {}).map(q => (q.ids || []).length - (D.zones[q.z] && D.zones[q.z].raid ? 2 : 1)))); // сохранение до плаца: мест столько, сколько уже ходит вместе
      const fix = h => {
        if (!D.chars[h.ch]) h.ch = Object.keys(D.chars)[h.id * 5 % 9]; h.tr = h.tr.filter(t => D.traits[t]); h.ok = h.ok || {}; h.eq = slotFix(h.eq, h.tr.includes('magpie')); for (const k in h.eq) h.ok[D.baseId(h.eq[k])] = 1; };
      const slotFix = (eq, two) => Object.fromEntries(Object.entries(eq || {}).filter(([, i]) => D.items[i] && !(two && D.items[i].slot === 'h')).map(([k, i]) => [two && k === 'h' && D.items[i].slot === 'n' ? 'h' : D.items[i].slot, i])); // раньше всё, кроме оружия и брони, лежало в одном слоте
      for (const k in s.sets) s.sets[k] = s.sets[k].map(([id, eq]) => [id, slotFix(eq)]);
      const steps = h => { h.laws = (h.laws || []).filter(x => D.nodes[x]); if (h.laws.length === 3 && /\.c\d$/.test(h.laws[2])) h.laws.pop(); }; // прежняя вершина стояла на 15 уровне, теперь она на сотом: выбор вернётся позже
      s.heroes.forEach(steps); s.tavern.forEach(steps); s.heroes.forEach(fix); s.tavern.forEach(fix); s.heroes.forEach(h => know(h.cls));
      if (!o.qs) { s.qs = {}; for (const q of D.quests) if (!q.pay && !s.qd[q.id] && (!q.zone || s.zones[q.zone]) && q.val(s) >= q.need) s.qs[q.id] = 0; } // выполненное раньше не пропадает
      if (s.tot.waves >= 12 && !s.fl.g_map) { for (const k in GATES) s.fl['g_' + k] = 1; if (Object.keys(s.auto).length || s.tot.waves > 60) s.up.clerk = 1; } // кто уже играл, ничего не теряет
      rqMake(); openQuests();
      for (const k of ['el', 'ess', 'dust', 'brews', 'tries', 'cl5']) delete s[k]; // следы прежнего стола элементов
      if (s.cl) { s.up.recruit = Math.max(s.up.recruit || 0, ...Object.keys(s.cl).map(c => D.jobChain.indexOf(c) + 1)); delete s.cl; } // классы, открытые заданиями, остаются
      for (const z in s.parties || {}) for (const u of s.parties[z].units || []) u.mob = (u.mob || []).filter(m => m.hpm); for (const h of s.heroes || []) { const z = hsize(h); for (const k of 'hab') { const it = h.eq && h.eq[k]; if (it && D.items[it] && 'hab'.includes(D.items[it].slot) && D.sizeOf(it) !== z && D.resized(it, z)) h.eq[k] = D.resized(it, z); } } // надетое подгоняется под размер героя
      if (!s.up.relic && [...Object.keys(s.inv || {}), ...(s.heroes || []).flatMap(h => Object.values(h.eq || {}))].some(k => /^lg_/.test(k))) s.up.relic = 1; // у кого лучшая вещь уже есть, тому Реликварий засчитан
      if (!o.cls) s.cls = D.jobChain.slice(0, s.up.recruit || 0); s.cls = s.cls.filter(c => D.jobChain.includes(c)); // раньше Вербовщик приводил классы по порядку
      if (!o.combos) { s.combos = {}; s.heroes.forEach(h => links(h).on.forEach(l => { s.combos[l.name] = 1; })); } s.keep = s.keep || {}; s.evs = s.evs || {}; s.fl = s.fl || {}; s.diary = s.diary || [];
      for (const z in s.parties) { if (!D.zones[z]) { delete s.parties[z]; continue; } const p = s.parties[z]; p.ids = p.ids.filter(hero); Object.assign(p, { log: [], units: [], foes: [], q: [], phase: 'walk', t: 0, dl: WALK }); muster(p); }
    } catch (e) { s = old; throw e; }
    return s;
  }
  const unit = u => { for (const z in s.parties) { const p = s.parties[z], x = p && [...(p.units || []), ...(p.foes || [])].find(q => q.u === u); if (x) return x; } return null; };
  return { posOf, queues, leaveCost, upgTime, buildTime, building, setSworn, petKind, bond, hsize, resize, jobTime, stackN, bagCap, bagOf, bagPut, bagTake, bagTargets, useBag, unsell, mktCap, mktTime, mktFree, nodeCost, canNode, nodeReady, learnNode, pickClass, callClass, surrender, gate, title, hireCost, cursed, stuck, scrapOf, scrap, aucWait, auction, swapSet, forecast, mute, uncurse, shopBuy, lackMat, buyMats, charge, story, choices, choose, go, tell, owner, get s() { return s; }, bus, unit, fresh, load, save, tick, offline, offlineBy, stats, power, cls, line, cap, need, promoCost, send, recall, where, canUpg, improve, mood, spark, mates, bestTeam, skillOf, claim, claimable, questOpen, questVal, openQuests, trickOf, trickNeed, trickCost, canTrick, learnTrick, rank, laws, links, traitsOf, cap4: CAPS, soft, SLOTS, gain, suits, whim, loves, persuade, bribe, temper, hero, party, dark, alive, refresh, upCost, upgrade, upOpen, worth, awayCap, slots, tavCap, tavTime, invCap, benches, craftSpeed, recruit, join, friends, dismiss, has, used, take, add, psize, kitDiff, kitLoad, resetCost, buyReset, useReset, fits, kind, at, spot, equip, unequip, equipBest, saveSet, loadSet, sell, autosell, collect, canCraft, craft, cancel, orderPay, deliver, swapOrder, chestCap: () => CHEST + up('carts') * 200, setWatch: z => watch = z, setQuiet: q => quiet = q };
})();
if (typeof module !== 'undefined') module.exports = Game;

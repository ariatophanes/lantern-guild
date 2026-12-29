// Интерфейс: экраны, окна, сохранение и главный цикл.
{
const $ = id => document.getElementById(id), KEY = 'lantern-guild-v1', BAK = KEY + '-backup';
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ui = { owner: {}, tab: 'field', zone: 'forest', guild: 'map', heroes: 'mine', market: 'stash', node: 'lantern', book: '', ess: 'steel', hero: 0, sel: '', bag: 'all', slot: 'all', fz: 'M', fm: 'make', qn: 1, ht: 'main', whim: null, say: null, done: [], ed: { id: 0, i: 0, e: '' }, sale: {}, brew: { a: '', b: '', r: null }, stash: { f: 'all', many: 0, pick: {}, cur: '' }, stack: [], arm: null, picks: [], stored: true };
const wide = matchMedia('(min-width:900px)');
const S = () => Game.s, pct = v => Math.round(v * 100) + '%', num = v => Math.round(v).toLocaleString('ru-RU');
const time = t => t >= 3600 ? `${Math.floor(t / 3600)} ч ${Math.floor(t % 3600 / 60)} мин` : t >= 60 ? `${Math.floor(t / 60)} мин ${Math.floor(t % 60)} с` : `${Math.ceil(t)} с`;
const plural = (n, a, b, c) => { const d = n % 10, h = n % 100; return d === 1 && h !== 11 ? a : d > 1 && d < 5 && (h < 12 || h > 14) ? b : c; };
function money(c) {
  c = Math.round(c); const g = Math.floor(c / 10000), s = Math.floor(c / 100) % 100, m = c % 100, out = [];
  if (g) out.push([g, '#ffcf5c', 'золота']); if (s) out.push([s, '#dfe9f2', 'серебра']); if (!g && (m || !out.length)) out.push([m, '#d98a5a', 'меди']);
  return `<span class="c" role="img" aria-label="${out.map(x => x[0] + ' ' + x[2]).join(', ')}">${out.map(x => `${x[0]}<i style="background:${x[1]}"></i>`).join('')}</span>`;
}
// Кнопка. ask: текст подтверждения, тогда действие идёт со второго нажатия
function btn(a, v, label, o = {}) {
  const id = a + ':' + v, on = o.ask && ui.arm === id;
  return `<button data-a="${a}" data-v="${v}" class="${on ? 'arm' : o.cls || ''}" ${o.ask ? 'data-ask' : ''} ${o.dis ? 'disabled' : ''} ${o.on !== undefined ? `aria-pressed="${!!o.on}"` : ''}>${on ? o.ask : label}</button>`;
}
const seg = (a, list, cur) => `<div class="seg">${list.map(([v, t]) => btn(a, v, t, { on: v === cur })).join('')}</div>`;
const bar = (v, c = '') => `<div class="bar ${c}"><b style="width:${Math.max(0, Math.min(100, v * 100))}%"></b></div>`;

// ---------- описания ----------
const PCT = ['crit', 'dodge', 'heal', 'regen', 'leech'];
const SC = { power: ['#ffcf5c', '#ffcf5c'], hp: ['#8a2338', '#ff6a7a'], atk: ['#a9582f', '#ffd9a8'], def: ['#91705b', '#e1cdb9'], mdef: ['#6a4fa8', '#c9b2ff'], con: ['#a8553a', '#ffa27a'], dex: ['#4f8f3a', '#a8e07a'], int: ['#3a62b0', '#9ac4ff'], crit: ['#ff8a3a', '#ffcf5c'], dodge: ['#a68768', '#ead6c1'], mana: ['#2f62c0', '#8fc8ff'], light: ['#a8792a', '#ffcf5c'], dark: ['#8a7fc0', '#8a7fc0'], heal: ['#2f8f5b', '#8ff5b0'], regen: ['#2f8f5b', '#8ff5b0'], leech: ['#a83248', '#ff8a9a'], first: ['#c9a030', '#ffe08a'], fly: ['#c6a687', '#dff2fa'] };
const ic = k => SC[k] ? Art.icon(k, SC[k][0], SC[k][1], 'ic') : '';
const val = (k, v) => k === 'first' ? '' : PCT.includes(k) ? pct(v) : num(v);
// Характеристики вещи значками. С героем показывает разницу с тем, что надето
const sts = (d, cur) => { const o = cur && D.items[cur] ? D.items[cur].st : {}, ks = [...new Set([...Object.keys(d.st), ...Object.keys(o)])]; return `<span class="sts">${d.mod ? `<span class="mod lk" data-a="open" data-v="kind|${d.mod}" title="Умение владельца получает это свойство">${Art.node(d.mod, 'ic')}${D.ess[d.mod].name}</span>` : ''}${ks.map(k => { const v = (d.st[k] || 0) - (cur ? o[k] || 0 : 0); return Math.abs(v) < .001 ? '' : `<span title="${D.terms[k][0]}" data-a="term" data-v="${k}" class="lk ${cur !== undefined ? v < 0 ? 'bad' : 'good' : ''}">${ic(k)}${v < 0 ? '−' : cur !== undefined ? '+' : ''}${val(k, Math.abs(v))}</span>`; }).join('')}</span>`; };
const cmp = (d, n) => Object.keys(n.st).map(k => { const a = d.st[k] || 0, b = n.st[k], q = b - a; return k === 'first' ? '' : `<tr><td>${ic(k)}${D.terms[k][0]}</td><td>${val(k, a)}</td><td>${val(k, b)}</td><td>${Math.abs(q) < .001 ? '' : `<b class="pm good">+${PCT.includes(k) ? +(q * 100).toFixed(1) + '%' : num(q)}</b>`}</td></tr>`; }).join('');
const grew = (d, n) => `<span class="sts">${Object.keys(n.st).filter(k => Math.abs(n.st[k] - d.st[k]) > .001).map(k => `<span title="${D.terms[k][0]}">${ic(k)}${val(k, d.st[k])} <i class="good">→ ${val(k, n.st[k])}</i></span>`).join('')}</span>`;
const WEAR = { sword: 'боец', heavy: 'боец', bow: 'лучник', staff: 'маг', robe: 'маг', dagger: 'ловкач', light: 'лучник или ловкач', '': 'любой герой' };
const wearer = d => d.size === 'L' ? 'великан' : d.size === 'S' ? 'коротышка' : WEAR[d.need];
const rc = id => `r${D.rar(id)}`, nm = id => `<span class="rn ${rc(id)}">${D.items[id].name}</span>`, rword = id => `<span class="rn ${rc(id)}">${D.rarity[D.rar(id)][0]}</span>`;
const lk = (a, v, html) => `<span class="lk" data-a="${a}" data-v="${v}" role="button" tabindex="0">${html}</span>`, il = (it, big) => lk('item', it, Art.item(it, big ? '' : 'sm')), nml = it => lk('item', it, nm(it)), zl = z => S().zones[z] ? lk('zone', z, D.zones[z].name) : 'неизвестная земля', inst = it => lk('tostash', it, `На складе ${num(Game.has(it))}`);
const KIND = { h: 'Голова', w: 'Оружие', a: 'Броня', n: 'Шея', o: 'Рука', b: 'Ноги' };
const plus = v => `<b class="pm ${v > 0 ? 'good' : v < 0 ? 'bad' : ''}">${v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(v))}</b>`;
const zoneOf = k => D.zoneOrder.filter(z => { const Z = D.zones[z]; return Z.boss === k || (Z.rare && Z.rare[0] === k) || (Z.pool || []).some(x => x[0] === k) || (Z.extra || []).includes(k) || (Z.stages || []).flat().includes(k); });
const sources = it => Object.entries(D.enemies).flatMap(([k, e]) => e.drops.filter(d => d[0] === it).map(d => [k, d[1]])).sort((a, b) => b[1] - a[1]);
const usedIn = it => Object.values(D.items).filter(d => d.rec && d.rec[it]);
const shownTier = () => D.maxTier(S()), raidCd = z => (S().rt || {})[z] || 0;
const need = rec => `<div class="need">${Object.entries(rec).map(([m, n]) => `<button data-a="item" data-v="${m}" title="${D.items[m].name}" aria-label="${D.items[m].name}: ${Game.has(m)} из ${n}">${Art.item(m, 'sm')}<b class="${Game.has(m) >= n ? 'yes' : 'no'}">${num(Game.has(m))}/${n}</b></button>`).join('')}</div>`;
const perk = d => d.fxText ? `<span class="perk">${d.fxText}</span>` : '';
const mk = h => h.tr.includes('giant') ? ' big1' : h.tr.includes('dwarf') ? ' small1' : '';
const chips = h => `<span class="chips"><button class="tr ch" data-a="trait" data-v="ch:${h.ch}">${Game.temper(h).name}</button>${h.eq ? Object.entries(Game.stats(h).neg).filter(x => x[1]).map(([k]) => `<button class="tr neg" data-a="trait" data-v="neg:${k}">${D.neg[k].name}</button>`).join('') : ''}${h.tr.map(t => `<button class="tr ${D.traits[t].kind}" data-a="trait" data-v="${t}">${D.traits[t].name}</button>`).join('')}${Game.spark(h) ? `<button class="tr good" data-a="trait" data-v="spark">Закалка +${pct(Game.spark(h))}</button>` : ''}</span>`;
const moodIc = v => `<b class="moodv ${v > 0 ? 'good' : v < 0 ? 'bad' : ''}">${Art.icon(v < 0 ? 'sad' : 'glad', v < 0 ? '#a8402c' : '#4f8f5a', v < 0 ? '#ff9a7a' : '#a8f0b8', 'ic')}${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}</b>`;
const tell = list => `<div class="tell">${list.map(([e, t]) => `<span>${Art.node(e, 'ic')}${t}</span>`).join('')}</div>`;

// ---------- подсказка, что делать дальше ----------
const loot = p => p ? Object.values(p.chest).reduce((a, b) => a + b, 0) : 0;
// вещи из рюкзака, которые сделают героя сильнее и от которых он не откажется
const spare = (h, k) => Object.keys(S().inv).filter(i => D.items[i].slot === Game.kind(h, k) && Game.fits(h, i) && !Game.cursed(i) && !Game.whim(h, i)).sort((a, b) => Game.gain(h, b) - Game.gain(h, a));
const better = h => Object.keys(S().inv).filter(i => Game.fits(h, i) && !Game.whim(h, i) && Game.gain(h, i) > 0);
function advice() {
  const s = S(), busy = z => s.parties[z] && s.parties[z].ids.length;
  const q = Game.claimable().find(q => q.pay || q.foe || Game.gate('quests')); if (q) return ['go', q.pay || q.foe ? 'stash|orders' : 'guild|quests', `Задание выполнено: ${q.name}`];
  const up = s.heroes.find(Game.nodeReady); if (up) return ['hero', up.id, `${up.name}: пора выбрать ${STEP4[(up.laws || []).length]}`];
  if (Object.values(s.parties).some(p => loot(p) >= 25)) return ['collect', '', 'Забери добычу отряда'];
  { const t = s.heroes.length < Game.slots() && s.tavern.find(h => Game.hireCost(h) <= s.coin); if (t) return ['go', 'heroes|tavern', `${esc(t.name)} просится в отряд за ${money(Game.hireCost(t))}`, 1]; }
  if (s.heroes.length >= Game.slots() && s.tavern.length && Game.gate('map') && S().up.barracks < D.up.barracks.max && !Game.building('barracks') && S().coin >= Game.upCost('barracks')) return ['node', 'barracks', 'В таверне ждут, а в гильдии нет места. Улучши казармы'];
  if (s.heroes.some(h => !Game.where(h.id)) && !Object.keys(s.zones).some(busy)) return ['team', ui.zone, 'Отправь отряд в поход'];
  const b = s.heroes.find(h => better(h).length); if (b) return ['hero', b.id, `${b.name}: в рюкзаке есть вещь получше`];
  if (!s.jobs.length) { const g = Object.values(D.items).find(d => d.rec && Game.canCraft(d.id) && s.heroes.some(h => Game.fits(h, d.id) && !h.eq[Game.spot(h, d.id)] && !Game.whim(h, d.id))); if (g) return ['tab', 'forge', `Можно сделать: ${g.name}`]; }
  const z = D.zoneOrder.find(x => s.zones[x] && !busy(x) && !(D.zones[x].raid && raidCd(x) > 0) && !s.zones[x].best); if (z && z !== 'forest') return ['team', z, `Открыта новая земля: ${D.zones[z].name}`];
  if (s.up.clerk && junk().filter(x => !s.keep[x[0]]).length > 5) return ['sale', '', 'На складе накопилось лишнее, можно продать'];
  const u = Game.gate('map') && Object.keys(D.up).find(k => Game.upOpen(k) && !Game.building(k) && (s.up[k] || 0) < D.up[k].max && Game.upCost(k) * 2 <= s.coin); if (u) return ['node', u, `Хватает на улучшение: ${D.up[u].name}`];
  return null;
}
const hint = () => { const a = advice(); return a ? `<button class="hint" data-a="${a[0]}" data-v="${a[1]}"><small>Что дальше</small>${a[3] ? a[2] : esc(a[2])}</button>` : ''; };

// ---------- поход ----------
const zonesBar = () => `<button data-a="open" data-v="zones" class="grow"><b>${D.zones[ui.zone].name}</b> <small>сменить</small></button><button data-a="speed" data-v="" aria-label="Скорость боя">×${S().speed}</button>`;
const taleText = (t, h) => D.sayTale(esc(Game.mute(h) ? D.scramble(t) : t), `<b>${esc(h.name)}</b>`, h.f);
const GOT = { // что случилось, короткими плашками
  coin: v => [v > 0 ? 'y' : 'r', (v > 0 ? '+' : '−') + money(Math.abs(v))], dust: v => ['y', '+' + money(v * 8)], item: (it, n) => ['y', lk('item', it, `${Art.item(it, 'sm')}${D.items[it].name}${n > 1 ? ' ×' + n : ''}`)], lost: n => ['r', n ? `Потеряно материалов: ${n}` : 'Терять было нечего'],
  heal: n => ['g', `Отряд вылечен на ${n}%`], hurt: n => ['r', `Отряд ранен на ${n}%`], me: (n, _, h) => ['r', `${esc(h.name)}: −${n}% здоровья`], xp: () => ['g', 'Опыт всему отряду'], mana: () => ['g', 'Мана полная'],
  buf: (k, n) => [k === 'curse' ? 'r' : 'g', `${BUF[k]}, ${n} ${plural(n, 'волна', 'волны', 'волн')}`], way: n => [n > 0 ? 'g' : 'r', n > 0 ? `Вперёд на ${n} ${plural(n, 'волну', 'волны', 'волн')}` : `Назад на ${-n} ${plural(-n, 'волну', 'волны', 'волн')}`],
  up: (k, _, h) => ['y', `${esc(h.name)}: ${D.taleStat[k]} навсегда выше`], amb: () => ['r', 'Впереди засада'], boss: b => ['r', `Дорога ведёт сюда: ${D.places[b].name}`], wipe: () => ['r', 'Отряд пал'],
};
const BUF = { brave: 'Урон +25%', tough: 'Урон по отряду −25%', swift: 'Отряд ходит раньше', curse: 'Урон −20%', hurt: 'Ранены: урон −20%, получают +15%', lucky: 'Удача в историях', hardy: 'Сила в историях', nimble: 'Ловкость в историях', wise: 'Ум в историях' };
function taleInfo(p) {
  const t = p.tale, o = Game.story(t.id), h = Game.hero(t.h), r = t.res; if (!o || !h) return '';
  const head = `<div class="line"><h2 class="grow">${o.name}</h2>${o.need ? '<span class="tag">Продолжение</span>' : ''}</div>`;
  if (r) return `<div class="tale">${head}<p>${taleText(r.text, h)}</p>${r.got.length ? `<div class="got">${r.got.map(([k, a, b]) => { const [c, x] = GOT[k](a, b, h); return `<span class="tag ${c}">${x}</span>`; }).join('')}</div>` : ''}${btn('talego', '', r.got.some(x => x[0] === 'boss') ? 'Войти' : 'Дальше', { cls: 'hot' })}</div>`;
  const HS = Game.stats(h);
  const row = x => { const sure = x.stat === 'sure', el = x.stat === 'el', pay = x.stat === 'pay', risk = x.deadly ? 'Может погубить весь отряд' : x.harsh ? 'Опасно' : '', c = Math.round(x.odds * 100);
    return `<button class="pickb" data-a="tale" data-v="${x.i}" ${x.off ? 'disabled' : ''}><span class="grow">${taleText(x.label, h)}<small>${el ? `Умеет ${esc(x.who.name)}` : pay ? (x.off ? 'Не хватает монет' : 'Наверняка') : sure ? 'Без риска' : `Проверка: <b>${D.taleStat[x.stat]}</b>, у героя ${x.stat === 'luck' ? Math.round(HS.crit * 100) + '%' : Math.round(HS[x.stat] || 0)}`}${risk ? `<b class="risk">${risk}</b>` : ''}</small></span>${pay ? money(x.cost) : el ? Art.node(x.v, 'sm') : sure ? '' : `<b class="odds ${c >= 65 ? 'ok' : c >= 40 ? 'so' : 'no'}">${c}%</b>`}</button>`; };
  return `<div class="tale">${head}<p>${taleText(o.text, h)}</p><div class="bar" title="Время на выбор"><b id="talebar"></b></div>${Game.choices(p).map(row).join('')}<div class="who1">${Art.face(h, 'sm')}<small>${Game.mute(h) ? `Решает ${esc(h.name)}, а читать не умеет: вместо слов каракули. Выбирай по шансам.` : `Решает ${esc(h.name)}, шанс зависит от характеристики под каждым вариантом.`} Не выберешь, отряд просто пойдёт дальше.</small></div></div>`;
}
function fieldInfo() {
  { const p = S().parties[ui.zone]; if (p && p.phase === 'event' && p.tale) return taleInfo(p); }
  const s = S(), z = ui.zone, Z = D.zones[z], p = s.parties[z], st = s.zones[z] || { best: 0 }, on = p && p.ids.length, n = loot(p), cd = Z.raid && raidCd(z) > 0, last = (s.teams[z] || []).filter(Game.hero), left = Z.goal - st.best, ids = on ? p.ids : [];
  const line = on ? p.place ? D.places[p.place].name : p.phase === 'rest' ? 'Привал' : Z.raid ? `Этаж ${Math.max(1, p.wave)} из ${Z.goal}` : `Волна ${Math.max(1, p.wave)}` : cd ? 'Рейд пройден' : 'Отряда здесь нет';
  const bufs = on ? Object.entries(p.buf || {}).map(([k, n]) => `<span class="tag ${k === 'curse' ? 'r' : 'g'}">${BUF[k]}, ещё ${n}</span>`).join('') : '';
  return hint() + `<div class="line"><h2>${line}</h2><div class="grow">${bar(st.best / Z.goal, 'xp')}<small>${cd && !on ? `Снова можно через ${time(raidCd(z))}` : left > 0 ? Z.raid ? 'Наверху ждёт босс' : `До новой земли ${left} ${plural(left, 'волна', 'волны', 'волн')}` : `Рекорд ${st.best}`}</small></div>${on && p.sky && p.phase !== 'rest' ? `<button data-a="term" data-v="${p.sky}" class="mini" title="${D.sky[p.sky].line}">${Art.icon('s_' + D.sky[p.sky].status, D.sky[p.sky].col, '#fff', 'ic')}${D.sky[p.sky].name}</button>` : ''}${on && p ? Game.forecast(p.z).map(k => `<span class="mini sky2" title="${k ? D.sky[k].name : 'Ясно'}">${k ? Art.icon('s_' + D.sky[k].status, D.sky[k].col, '#fff', 'ic') : '·'}</span>`).join('') : ''}${Z.dark ? `<button data-a="term" data-v="dark" class="mini" title="Тьма">${ic('dark')}${on ? Game.dark(p) : Z.dark}</button>` : ''}</div>
  ${bufs ? `<div class="got">${bufs}</div>` : ''}<div class="squad">${ids.map(id => { const h = Game.hero(id); return `<button class="${Game.nodeReady(h) ? 'mixy' : ''}" data-a="open" data-v="hero|${id}" aria-label="${esc(h.name)}: открыть">${Art.face(h)}<small>${h.lv} ур.</small>${on && p ? petBadge(h, p.units.find(u => u.id === id)) : ''}</button>`; }).join('')}${Array.from({ length: Math.max(0, Game.psize(z) - ids.length) }, () => `<button class="add" data-a="team" data-v="${z}" ${cd ? 'disabled' : ''} aria-label="Добавить героя"><b>+</b></button>`).join('')}${btn('team', z, 'Состав', { dis: cd })}</div>
  ${on ? bagRow(z, p) : ''}${n || (p && p.coin) ? btn('collect', z, n ? `Забрать добычу: ${num(n)}` : 'Забрать монеты', { cls: n ? 'hot' : '' }) : ''}${!on && last.length && !cd ? btn('again', z, 'Отправить прежний отряд', { cls: 'hot' }) + (Game.kitDiff(z) ? btn('againkit', z, 'Прежний отряд в прежних вещах') : '') : ''}
  <div class="links">${on && p.phase === 'fight' ? btn('giveup', z, 'Сдаться', { ask: 'Точно отступить?' }) : ''}${on ? btn('open', 'report', 'Кто сколько бьёт') : ''}${btn('open', 'foes', 'Кто здесь водится')}${on || p ? btn('open', 'log', 'Журнал') : ''}</div>`;
}
// сумка отряда: ячейки с расходниками. Нажал на ячейку, потом на цель в бою
const BAGDO = { hero: 'Нажми на героя', foe: 'Нажми на врага', party: 'Нажми на любого героя, подействует на весь отряд', foes: 'Нажми на любого врага, подействует на всех', fallen: 'Нажми на упавшего', any: 'Нажми на любого героя, подействует на весь отряд' };
function bagRow(z, p) {
  const cap = Game.bagCap(); if (!cap) return ''; const b = Game.bagOf(z), a = ui.use && ui.use.z === z ? ui.use.i : -1, x = a >= 0 && b[a], d = x && D.items[x.it];
  const cells = b.slice(0, cap).map((q, i) => q ? `<button class="cell ${i === a ? 'on' : ''} ${q.n ? '' : 'out'}" data-a="bagsel" data-v="${i}" aria-pressed="${i === a}" title="${D.items[q.it].name}" aria-label="${D.items[q.it].name}, ${q.n}">${Art.item(q.it)}<span>${q.n}</span></button>` : `<button class="cell add" data-a="open" data-v="bag|${i}" aria-label="Положить расходник"><b>+</b></button>`).join('');
  const on = d && d.use.on, can = d && Game.bagTargets(z, a).length > 0;
  const tip = d ? `<div class="card"><b>${d.name}</b><span>${d.text}</span><small>${!x.n ? 'Кончилось. Ячейка доберёт своё со склада между боями' : !can ? on === 'fallen' && p.phase === 'fight' ? 'Все на ногах' : 'Сработает в бою' : BAGDO[on]}</small><div class="links">${btn('open', 'bag|' + a, 'Заменить')}${btn('bagout', a, 'Вынуть')}</div></div>` : '';
  return `<div class="bagrow"><small>Сумка</small>${cells}</div>${tip}`;
}
const useRow = d => { const s = S(), full = s.jobs.length >= Game.benches(), can = Game.canCraft(d.id), have = Game.has(d.id); return `<div class="card rec"><button class="link" data-a="item" data-v="${d.id}" aria-label="${d.name}">${Art.item(d.id)}</button><div class="grow"><b>${d.name}</b>${have ? ` <small>есть ${have}</small>` : ''}<br><small>${d.text}</small>${need(d.rec)}</div><div class="for"><small>${time(Game.jobTime(d.id) / Game.craftSpeed())}</small></div>${btn('craft', d.id, 'Сделать', { cls: can && !full ? 'hot' : '', dis: full || !can })}</div>`; };
const useList = () => { const s = S(), T = shownTier(), l = Object.values(D.items).filter(d => d.kind === 'use' && d.rec && d.tier <= T && Object.keys(d.rec).every(m => s.seen[m])), G = [['heal', 'Зелья здоровья'], ['mana', 'Зелья маны'], ['scroll', 'Свитки'], ['bomb', 'Бомбы']]; return l.length ? G.map(([g, t]) => { const q = l.filter(d => d.group === g).sort((a, b) => a.tier - b.tier); return q.length ? `<h3>${t}</h3><div class="two">${q.map(useRow).join('')}</div>` : ''; }).join('') : '<p class="dim">Пока не из чего варить.</p>'; };
const swornRow = h => { if (!D.canSworn(h)) return ''; const s = S(), z = Game.where(h.id) || ui.zone, Z = D.zones[z], l = [...new Set([...(Z.pool || []).map(x => x[0]), ...(Z.stages || []).flat(), Z.boss])].filter(k => s.kills[k] && !D.enemies[k].inv); return `<h3>Заклятый враг</h3><small>${l.length ? `Бьёт его первым и на 10% сильнее. ${Z.name}:` : 'Сначала встреть кого-нибудь в этой земле.'}</small><div class="need">${l.map(k => `<button data-a="sworn" data-v="${h.id}|${k}" aria-pressed="${h.foe === k}" class="${h.foe === k ? 'on' : ''}" title="${D.enemies[k].name}">${Art.foe(k, 'sm')}<span>${D.enemies[k].name}</span></button>`).join('')}</div>`; };
const foeRules = e => (e.rule ? `<div class="card combo"><b>Правило боя: ${D.bossRule[e.rule][0]}</b><span>${D.bossRule[e.rule][1]}</span></div>` : '') + (e.anti || '').split(' ').filter(Boolean).map(a => `<div class="card combo"><b>${D.anti[a][0]}</b><span>${D.anti[a][1]}</span></div>`).join('');
const PETLIFE = { beast: 'Идёт с отрядом из боя в бой и набирается сил: каждые десять пережитых волн дают +2% к здоровью и удару, до +40%. Если погибнет, новый зверь придёт не сразу и без привязанности.', mech: 'Стоит, пока не сломают. Сломанную чинят несколько волн.', dead: 'Держится до конца боя или пока не разобьют.', illusion: 'Исчезает от попаданий.' };
// спутники героя: кто жив и привязан, кого ещё приручают
const pals = h => { const ks = [...new Set([...Object.keys(h.pets || {}), ...Object.keys(h.petd || {})])]; return ks.length ? `<div class="card"><b>Спутники</b>${ks.map(k => { const K = Game.petKind(k), w = (h.pets || {})[k], d = (h.petd || {})[k] || []; return (w ? `<div class="line"><span class="grow">${K.name}</span><small>привязанность +${Math.round(Game.bond(h.id, k) * 100)}%</small></div>` : '') + d.map(t => `<div class="line"><span class="grow">${K.name}</span><small>новый придёт через ${t >= 3600 ? time(t) : Math.ceil(t / 60) + ' мин'}</small></div>`).join(''); }).join('')}</div>` : ''; };
// сведения о земле: только факты. Чем брать врагов, игрок выясняет сам, по карточкам существ
const landInfo = z => { const s = S(), Z = D.zones[z], st = s.zones[z] || { best: 0 }, won = (s.rw || {})[z] || 0, ks = [...new Set([...(Z.pool || []).map(x => x[0]), ...(Z.extra || []), ...(Z.stages || []).flat(), ...(Z.rare ? [Z.rare[0]] : []), Z.boss])];
  const row = (a, b) => `<div class="line"><span class="grow">${a}</span><b>${b}</b></div>`;
  return top('', Z.name, Z.raid ? 'Рейд' : 'Земля') + `<div class="card">${row('Отряд', `до ${Game.psize(z)} ${plural(Game.psize(z), 'героя', 'героев', 'героев')}`)}${Z.raid ? row('Этажей', Z.goal) + row('Наверху', 'босс') + row('После победы', Z.cd === 3600 ? 'ждать час' : `ждать ${time(Z.cd)}`) + row('Пройден', won ? `${won} ${plural(won, 'раз', 'раза', 'раз')}` : 'ни разу') : row('Волны', 'без конца') + row('Новая земля', `за волной ${Z.goal}`) + row('Рекорд', st.best ? `волна ${st.best}` : 'нет')}${Z.dark ? `<div class="line"><span class="grow">Тьма</span><button data-a="term" data-v="dark" class="mini" title="Тьма">${ic('dark')}${Z.dark}</button></div>` : ''}</div><h3>Кто здесь водится</h3>` + ks.map(foeCard).join(''); };
const foeCard = k => { const e = D.enemies[k], n = S().kills[k] || 0; return `<button class="card" data-a="foe" data-v="${k}"><span class="line">${Art.foe(k, '', !n)}<span class="grow"><b>${n ? e.name : 'Ещё не встречен'}</b><br><small>${n ? `Побеждено: ${num(n)}` : e.boss ? 'Босс' : 'Кто-то прячется'}</small></span></span></button>`; };
const head = (t, sub, right = '') => `<div class="line"><div class="grow"><h2>${t}</h2>${sub ? `<small>${sub}</small>` : ''}</div>${right}</div>`;

// ---------- герои и рюкзак ----------
const curHero = () => { const h = Game.hero(ui.hero) || S().heroes[0]; ui.hero = h.id; return h; };
function cell(it, n, h) {
  const d = D.items[it], g = d.kind === 'gear', fit = g && h && Game.fits(h, it), no = fit && Game.whim(h, it), up = fit && Game.gain(h, it) > 0;
  return `<button class="cell ${rc(it)} ${g && h && !fit ? 'off' : ''}" data-a="sel" data-v="${it}" ${g ? 'draggable="true"' : ''} aria-pressed="${ui.sel === it}" title="${d.name}" aria-label="${d.name}, ${n}${up ? ', лучше того, что надето' : ''}">${Art.item(it)}${n > 1 ? `<span>${num(n)}</span>` : ''}${no ? `<i class="mk">${Art.icon('nope', '#ff9a8a', '#ff9a8a', 'ic')}</i>` : up ? '<i class="mk up"></i>' : fit && Game.loves(h, it) ? `<i class="mk">${Art.icon('love', '#ff9ac0', '#ff9ac0', 'ic')}</i>` : ''}${it in S().auto ? '<i class="mk au"></i>' : ''}${d.lvl ? `<i class="lvl">${['', '', 'II', 'III', 'IV', 'V'][d.lvl]}</i>` : ''}</button>`;
}
function whoWears(it, cur, max = 5, pos) { // кому подойдёт вещь: лица и прирост силы, нажатие надевает
  const l = Game.suits(it).filter(x => (!cur || x.h !== cur) && (!pos || x.v > 0)); if (!l.length) return cur ? '' : `<small>В гильдии пока никому: нужен ${wearer(D.items[it])}</small>`;
  return `<div class="who">${l.slice(0, max).map(({ h, v, no }) => `<button data-a="wear" data-v="${h.id}|${it}" ${Game.has(it) ? '' : 'disabled'} title="${no ? 'Будет упираться' : 'Надеть'}">${Art.face(h, 'sm')}<span>${esc(h.name)}<br>${plus(v)}${no ? Art.icon('nope', '#ff9a8a', '#ff9a8a', 'ic') : ''}</span></button>`).join('')}</div>`;
}
function picked(h) { // выбранная вещь: что это, лучше ли она и кому подойдёт
  const it = ui.sel, d = D.items[it]; if (!d) return ''; const n = Game.has(it), s = S();
  let o = `<div class="line">${il(it, 1)}<div class="grow"><h3>${nml(it)}</h3>${d.kind === 'gear' ? sts(d) + perk(d) : `<small>${d.quest ? 'Только за задание' : 'Материал'}, ${num(n)} шт.</small>`}</div><button class="mini" data-a="sel" data-v="" aria-label="Закрыть">×</button></div>`;
  if (d.kind === 'gear') {
    const fit = Game.fits(h, it), v = fit && Game.gain(h, it, ui.bag), old = fit && h.eq[Game.spot(h, it, ui.bag)];
    o += fit ? `${btn('wear', h.id + '|' + it, `Надеть: ${esc(h.name)} ${plus(v)}`, { cls: 'hot' })}${old ? `<small class="line">Вместо «${nml(old)}» ${sts(d, old)}</small>` : ''}` : `<small>${esc(h.name)} такое не носит, нужен ${wearer(d)}</small>`;
    const w = whoWears(it, h, 3, fit); if (w) o += w;
  } else { const u = usedIn(it).filter(x => x.tier <= shownTier() || x.rare); if (u.length) o += `<div class="need">${u.slice(0, 6).map(x => `<button data-a="item" data-v="${x.id}" title="${x.name}" aria-label="${x.name}">${Art.item(x.id, 'sm')}</button>`).join('')}</div>`; }
  return `<div class="pick">${o}<div class="btns">${btn('item', it, 'Подробнее')}${d.kind === 'gear' && D.upg(it) ? btn('open', 'upg||' + it, 'Улучшить') : ''}${d.quest || d.rare ? '' : btn('sell', it + '|1', `Продать за ${money(Game.worth(it, 1))}`)}</div></div>`;
}
// Таверна живёт во вкладке «Герои»: свои и новые герои в одном месте
const letGo = h => S().heroes.length > 1 ? btn('dismiss', h.id, `Отпустить, в дорогу ${money(Game.leaveCost(h))}`, { ask: `${h.name} уйдёт навсегда, вещи вернутся на склад. Точно?`, dis: S().coin < Game.leaveCost(h) }) : '';
const heroSeg = () => seg('heroes', [['mine', `Мои герои ${S().heroes.length}/${Game.slots()}`], ['tavern', `Таверна${S().tavern.length ? ' (' + S().tavern.length + ')' : ''}`]], ui.heroes);
function tavernView() { const s = S(), full = s.heroes.length >= Game.slots(); return `<div class="col">${heroSeg()}<div class="line"><small class="grow">${s.lock ? 'Гости не меняются' : `Новый гость через ${time(Game.tavTime() - s.tavT)}`}</small>${btn('lock', '', s.lock ? 'Пускать новых' : 'Задержать гостей')}</div>${full ? `<div class="line"><small class="grow">В гильдии нет места: ${s.heroes.length} из ${Game.slots()}${Game.building('barracks') ? '. Уже строится ещё одно место' : ''}</small>${Game.gate('map') && !Game.building('barracks') && s.up.barracks < D.up.barracks.max ? btn('node', 'barracks', 'Улучшить казармы') : ''}</div>` : ''}<div class="two">${s.tavern.map((h, i) => `<div class="card"><span class="line">${Art.face(h)}<span class="grow"><b>${esc(h.name)}</b><br><small>${Game.title(h)}, ${h.lv} ур.</small></span>${btn('hire', i, `Нанять за ${money(Game.hireCost(h))}`, { cls: 'hot', dis: full || s.coin < Game.hireCost(h) })}</span><button class="link sk" data-a="open" data-v="skill|${h.cls}">${ic('mana')}${Game.cls(h).skill.name}</button>${chips(h)}</div>`).join('')}</div>${s.tavern.length ? '' : '<p class="dim">За столами пусто. Кто-нибудь скоро придёт на свет.</p>'}</div>`; }
function heroesView() {
  if (ui.heroes === 'tavern') return tavernView();
  const s = S(), h = curHero(), c = Game.cls(h), a = Game.stats(h), cap = Game.cap(h), T = Game.temper(h), w = ui.whim && ui.whim.id === h.id ? ui.whim : null, its = Object.keys(s.inv), pz = Game.where(h.id);
  if (ui.sel && !s.inv[ui.sel]) ui.sel = '';
  const sel = ui.sel && D.items[ui.sel].kind === 'gear' && Game.fits(h, ui.sel) ? D.items[ui.sel] : null;
  const sl = k => { const it = h.eq[k], K = Game.kind(h, k), up = its.some(i => D.items[i].slot === K && Game.fits(h, i) && !Game.whim(h, i) && Game.spot(h, i, k) === k && Game.gain(h, i, k) > 0); return `<button class="gear ${it ? rc(it) : ''} ${sel && sel.slot === K ? 'aim' : ''}" data-a="slot" data-v="${k}" data-drop="${h.id}" data-slot="${K}" data-to="${k}" aria-pressed="${ui.bag === k}" title="${it ? D.items[it].name : KIND[K]}" aria-label="${KIND[K]}: ${it ? D.items[it].name : 'пусто'}">${it ? Art.item(it) : Art.icon(K, '#583e2d', '#583e2d')}<small>${it && D.items[it].lvl ? 'Уровень ' + D.items[it].lvl : KIND[K]}</small>${up ? '<i class="mk up"></i>' : ''}</button>`; };
  const pre = k => { if (!sel) return ''; const e = h.eq; h.eq = { ...e, [Game.spot(h, sel.id, ui.bag)]: sel.id }; const v = k === 'power' ? Game.power(h) : Game.stats(h)[k]; h.eq = e; const d = Math.round(v - (k === 'power' ? Game.power(h) : a[k])); return d ? plus(d) : ''; };
  const say = w ? w.line : ui.say && ui.say.id === h.id && ui.say.t > Date.now() ? ui.say.line : '';
  const order = ['all', 'h', 'w', 'a', 'n', 'o', 'b', 'mat'], tierOf = i => D.items[i].kind === 'gear' ? D.items[i].tier : 0;
  const list = its.filter(i => ui.bag === 'all' || (ui.bag === 'mat' ? D.items[i].kind === 'mat' : D.items[i].slot === Game.kind(h, ui.bag))).sort((x, y) => { const f = i => D.items[i].kind === 'mat' ? 9e5 + D.items[i].price * -1 : Game.fits(h, i) ? -Game.gain(h, i, ui.bag) : 8e5 - tierOf(i); return f(x) - f(y); });
  const worn = ui.bag.length === 1 && h.eq[ui.bag];
  return `${heroSeg()}<div class="faces">${s.heroes.map(x => `<button data-a="hero" data-v="${x.id}" data-drop="${x.id}" class="${Game.nodeReady(x) ? 'mixy' : better(x).length ? 'dot' : ''}" aria-pressed="${x === h}" aria-label="${esc(x.name)}">${Art.face(x)}<span>${esc(x.name)}</span></button>`).join('')}${s.heroes.length < Game.slots() ? `<button data-a="go" data-v="heroes|tavern" aria-label="Нанять героя"><b>+</b><span>Нанять</span></button>` : ''}</div>
  <div class="rpg"><div class="col">
    <div class="doll"><div>${['h', 'a', 'b'].map(sl).join('')}</div>
      <div class="fig" data-drop="${h.id}">${say ? `<p class="say">${esc(say)}</p>` : ''}<button class="link" data-a="poke" data-v="${h.id}" aria-label="Поговорить">${Art.face(h, 'huge' + mk(h))}</button><h2>${esc(h.name)}</h2><small>${Game.title(h)}, ${h.lv} ур.</small>${pz ? moodIc(Game.mood(h, Game.mates(h, s.parties[pz].ids)).v) : ''}${bar(h.lv >= cap ? 1 : h.xp / Game.need(h.lv), 'xp')}</div>
      <div>${['w', 'o', 'n'].map(sl).join('')}</div></div>
    <div class="btns">${btn('best', h.id, 'Надеть лучшее', { cls: better(h).length ? 'hot' : '' })}${S().up.wardrobe ? btn('swapset', h.id, 'Сменить набор') : ''}</div>
    ${w ? `<div class="card why"><span><b>${esc(h.name)} не хочет: ${nml(w.it)}.</b> ${T.name}: ${T.text.charAt(0).toLowerCase() + T.text.slice(1)}</span></div><div class="btns">${btn('persuade', '', 'Уговорить')}${btn('persuade', '1', `Дать ${money(Game.bribe(w.it))}`, { cls: 'hot', dis: s.coin < Game.bribe(w.it) })}${btn('nope', '', 'Ладно, не надо')}</div>` : ''}
    ${tree(h)}<div class="card"><button class="link line" data-a="open" data-v="skill|${h.id}">${ic('mana')}<b class="grow">${c.skill.name}</b><i class="q">?</i></button>${kit(h, 0, 1)}</div>${pals(h)}${chips(h)}<div class="four">${['power', 'hp', 'atk', 'def'].map(k => `<button data-a="term" data-v="${k}" title="${D.terms[k][0]}" aria-label="${D.terms[k][0]}">${ic(k)}<b>${num(k === 'power' ? Game.power(h) : a[k])}</b>${pre(k)}</button>`).join('')}</div>
    ${combos(h)}${Game.gate('dreams') ? dreams(h) : ''}<div class="btns">${btn('open', 'hero|' + h.id, 'О герое')}</div><div class="btns">${letGo(h)}</div>
  </div><div class="col">
    <div class="bags">${order.map(k => `<button data-a="bag" data-v="${k}" aria-pressed="${ui.bag === k}" title="${k === 'all' ? 'Всё' : KIND[k] || 'Материалы'}" aria-label="${k === 'all' ? 'Всё' : KIND[k] || 'Материалы'}">${Art.icon(k, ui.bag === k ? '#2f1d11' : '#c5b3a1', ui.bag === k ? '#2f1d11' : '#c5b3a1', 'ic2')}</button>`).join('')}</div>
    ${worn ? `<div class="line"><span class="line grow">${il(worn, 1)}<span><b>${nml(worn)}</b>${sts(D.items[worn])}${perk(D.items[worn])}</span></span></div><div class="btns">${D.upg(worn) ? btn('open', 'upg|' + h.id + '|' + worn, 'Улучшить', { cls: Game.canUpg(worn) ? 'hot' : '' }) : ''}${btn('off', h.id + '|' + ui.bag, 'Снять')}</div>` : ''}
    <div class="grid" data-bag="1">${list.map(i => cell(i, s.inv[i], h)).join('')}${Array.from({ length: Math.max(0, 12 - list.length) }, () => '<div class="cell void"></div>').join('')}</div>
    <div class="line"><small class="grow">Рюкзак ${its.length}/${Game.invCap()}</small></div>${picked(h)}
  </div></div>`;
}

// ---------- кузня ----------
function forgeView() {
  const s = S(), T = shownTier(), full = s.jobs.length >= Game.benches(), zs = new Set(s.heroes.map(Game.hsize)), fz = zs.has(ui.fz) || ui.fz === 'M' ? ui.fz : 'M', all = [...Object.values(D.items), ...D.sized].filter(d => d.kind === 'gear' && d.rec && (!'hab'.includes(d.slot) || (d.size || 'M') === fz) && (d.rare ? s.seen[d.id] || Object.keys(d.rec).some(m => D.items[m].quest && (s.seen[m] || D.quests.some(q => q.give.item && q.give.item[0] === m && Game.questOpen(q)))) : d.odd ? d.tier <= T && Object.keys(d.rec).every(m => s.seen[m]) : d.tier <= T) && (ui.slot === 'all' || d.slot === ui.slot)).map(d => { const w = Game.suits(d.id), top = w.find(x => !x.no) || w[0]; return { d, w, v: top ? top.v : -1e6, can: Game.canCraft(d.id), have: Object.keys(s.inv).filter(i => D.baseId(i) === d.id).reduce((a, i) => a + s.inv[i], 0) + s.jobs.filter(j => j.it === d.id).length }; });
  const good = x => x.v > 0 && !x.have, ord = l => l.sort((a, b) => b.can - a.can || b.v - a.v), F = ui.fall || ui.slot !== 'all', cut = (l, n) => F ? l : l.slice(0, n), use = ord(all.filter(x => !x.d.rare && !x.d.odd && good(x))), odds = ord(all.filter(x => x.d.odd)), rest = ord(all.filter(x => !x.d.rare && !x.d.odd && !good(x))), rare = ord(all.filter(x => x.d.rare));
  const row = ({ d, w, can, have }) => { const m = d.rare && Object.keys(d.rec).find(i => D.items[i].quest), q = m && !Game.has(m) && D.quests.find(x => x.give.item && x.give.item[0] === m && !s.qd[x.id] && Game.questOpen(x));
    return `<div class="card rec edge ${rc(d.id)}"><button class="link" data-a="item" data-v="${d.id}" aria-label="${d.name}">${Art.item(d.id)}</button><div class="grow"><b>${nm(d.id)}</b>${have ? ` <small>есть ${have}</small>` : ''}${sts(d)}${perk(d)}${need(d.rec)}</div><div class="for">${w.length ? w.some(x => x.v > 0) ? w.filter(x => x.v > 0).slice(0, 2).map(x => `<span title="${esc(x.h.name)}">${Art.face(x.h, 'sm')}${plus(x.v)}</span>`).join('') : '<small>у всех лучше</small>' : `<small>нужен ${wearer(d)}</small>`}</div>${q ? btn('go', q.pay ? 'stash|orders' : 'guild|quests', 'К заданию') : (!can && !full && buyMats(d.rec, 'buycraft', d.id, ' и сделать')) || btn('craft', d.id, 'Сделать', { cls: can && !full ? 'hot' : '', dis: full || !can })}</div>`; };
  const upRow = ([it, h]) => { const d = D.items[it], u = D.upg(it), n = D.items[u.to], can = Game.canUpg(it); return `<div class="card rec edge ${rc(it)}">${il(it, 1)}<div class="grow"><b>${nml(it)}</b> <small>${h ? esc(h.name) : 'в рюкзаке'}</small>${grew(d, n)}${n.fxText !== d.fxText ? perk(n) : ''}</div><div class="for">${h ? Art.face(h, 'sm') : ''}</div>${btn('open', `upg|${h ? h.id : ''}|${it}`, 'Улучшить', { cls: can ? 'hot' : '' })}</div>`; };
  const ups = ui.fm === 'up' ? [...s.heroes.flatMap(h => Object.values(h.eq).map(i => [i, h])), ...Object.keys(s.inv).filter(i => D.items[i].kind === 'gear').map(i => [i, 0])].filter(([i]) => D.upg(i) && (ui.slot === 'all' || D.items[i].slot === ui.slot)).sort((a, b) => Game.canUpg(b[0]) - Game.canUpg(a[0]) || !!b[1] - !!a[1] || D.items[b[0]].tier - D.items[a[0]].tier) : [];
  if (ui.fm === 'use') { ui.fm = 'make'; ui.slot = 'use'; } if (ui.fm === 'up' && ui.slot === 'use') ui.slot = 'all';
  const qs = Game.queues(); if (!qs.includes(ui.qn)) ui.qn = 1;
  const fseg = seg('fm', [['make', 'Сделать'], ['up', 'Улучшить']], ui.fm), qseg = ui.fm === 'make' && qs.length > 1 ? `<div class="line qn"><small>Сколько подряд</small>${seg('qn', qs.map(n => [n, n ? '×' + n : '∞']), ui.qn)}</div>` : '', jobsH = `${s.jobs.map((j, i) => `<div class="card job"><span class="line">${il(j.it, 1)}<span class="grow"><b>${nml(j.it)}</b>${bar(j.wait ? 0 : 1 - j.left / (j.tot || D.items[j.it].time))}<small>${j.up ? 'Улучшение, ' : ''}${j.wait ? 'Ждёт материалы' : time(j.left / Game.craftSpeed())}${j.auto ? ', по кругу' : j.n > 1 ? `, ещё ${j.n - 1}` : ''}</small></span>${btn('cancel', i, 'Снять', { ask: 'Точно?' })}</span></div>`).join('')}`;
  return `<div class="col">${fseg}
  ${jobsH}
  <div class="bags">${['all', 'h', 'w', 'a', 'n', 'o', 'b', ...(ui.fm === 'make' ? ['use'] : [])].map(k => `<button data-a="fslot" data-v="${k}" aria-pressed="${ui.slot === k}" title="${k === 'use' ? 'Зелья и свитки' : KIND[k] || 'Всё'}" aria-label="${k === 'use' ? 'Зелья и свитки' : KIND[k] || 'Всё'}">${k === 'use' ? Art.item('hp1', 'ic2') : Art.icon(k, ui.slot === k ? '#2f1d11' : '#c5b3a1', ui.slot === k ? '#2f1d11' : '#c5b3a1', 'ic2')}</button>`).join('')}</div>
  ${ui.fm === 'make' && ['all', 'h', 'a', 'b'].includes(ui.slot) && (zs.has('S') || zs.has('L')) ? `<div class="line qn"><small>Размер одежды</small>${seg('fz', ['S', 'M', 'L'].filter(z => z === 'M' || zs.has(z)).map(z => [z, { S: 'Малый', M: 'Обычный', L: 'Большой' }[z]]), fz)}</div>` : ''}
  ${qseg}
  ${ui.fm === 'up' ? `<div class="two">${ups.map(upRow).join('') || '<p>Пока нечего улучшать.</p>'}</div>` : ui.slot === 'use' ? useList() : `${use.length ? `<h3>Сделает сильнее</h3><div class="two">${cut(use, 4).map(row).join('')}</div>` : F ? '' : '<p class="dim">Герои уже носят лучшее из того, что можно сделать.</p>'}${F && odds.length ? `<h3>Странные вещи</h3><div class="two">${odds.map(row).join('')}</div>` : ''}${rare.length ? `<h3>Особые вещи</h3><div class="two">${rare.map(row).join('')}</div>` : ''}${F && rest.length ? `<h3>Остальное</h3><div class="two">${rest.map(row).join('')}</div>` : ''}${ui.slot !== 'all' ? '' : F ? btn('fall', '', 'Показать только нужное') : (x => x ? btn('fall', '', `Показать всё: ещё ${x}`) : '')(Math.max(0, use.length - 4) + odds.length + rest.length)}`}</div>`;
}

// ---------- задания и заказы ----------
const gift = g => g.item ? `<button class="gift" data-a="item" data-v="${g.item[0]}">${Art.item(g.item[0])}<small>${D.items[g.item[0]].name}</small>${g.coin ? money(g.coin) : ''}</button>` : `<span class="gift">${money(g.coin || 0)}<small>монеты</small></span>`;
const said = (who, t) => `<p class="said"><small>${who}</small>${t}</p>`, talkQ = q => q.tale ? said(q.who, q.tale) : '';
function questsView() {
  const s = S(), l = D.quests.filter(q => !s.qd[q.id]), open = l.filter(Game.questOpen), frac = q => Math.min(1, Game.questVal(q) / q.need), done = D.quests.length - l.length;
  const card = q => { const f = frac(q); return `<div class="card quest ${f >= 1 ? 'won' : ''} ${q.boss ? 'boss' : ''}"><span class="line"><span class="grow"><b>${q.name}</b><br><span>${q.text}</span></span>${gift(q.give)}</span>${talkQ(q)}${q.pay ? need(q.pay) : ''}${f >= 1 ? btn('claim', q.id, q.pay ? 'Отдать и забрать награду' : 'Забрать награду', { cls: 'hot' }) : q.pay ? '' : `<span class="line"><span class="grow">${bar(f, 'xp')}</span><small>${num(Math.min(q.need, Game.questVal(q)))}/${q.need}</small></span>`}</div>`; };
  const part = (t, x) => x.length ? `<h3>${t}</h3><div class="two">${x.sort((a, b) => frac(b) - frac(a)).map(card).join('')}</div>` : '';
  return part('Задания', open.filter(q => !q.pay && !q.foe)) + `<small>Выполнено заданий: ${done}.${l.length > open.length ? ' Новые появятся, когда закончишь эти или откроешь новую землю.' : ''}</small>`;
}
const readyOrders = () => S().orders.filter(o => Game.has(o.it) >= o.n).length + Game.claimable().filter(q => q.pay || q.foe).length;
const shopView = () => { const s = S(), sh = s.shop; sh.seen = 1;
  const row = (x, i) => { const d = x.it && D.items[x.it], cur = x.k === 'item' && D.items[x.it].cursed, name = x.k === 'item' ? d.name + (x.n > 1 ? ' ×' + x.n : '') : 'Учебник тактики', text = x.k === 'item' ? d.kind === 'gear' ? cur ? d.text : (d.fxText || d.text || 'Вещь без очереди в кузне') : d.text : 'Каждый герой получает половину уровня опыта', pic = x.k === 'item' ? Art.item(x.it) : Art.icon('scroll', '#ffd27a', '#fff2cc', 'ic2'), can = s.coin >= x.c;
    return `<div class="card ${cur ? 'cur' : ''} ${x.sold ? 'sold' : ''}">${d ? `<button class="link line" data-a="item" data-v="${x.it}">` : '<span class="line">'}${pic}<span class="grow"><b>${name}</b>${cur ? ' <span class="tr bad">проклято</span>' : ''}<br><small>${text || 'Материал для кузни'}</small></span>${d ? '</button>' : '</span>'}${x.sold ? '<small class="dim">Продано</small>' : btn('shopbuy', i, `Купить за ${money(x.c)}`, { cls: can ? 'hot' : '', dis: !can })}</div>`; };
  return `<div class="line"><small class="grow">«${D.shopText[sh.n % D.shopText.length]}»</small><small>Новый товар через ${time(Math.max(0, sh.t - s.tot.time))}</small></div><div class="two">${sh.l.map(row).join('')}</div>`; };
const ordersView = () => { const s = S(), all = D.quests.filter(q => (q.pay || q.foe) && !s.qd[q.id] && Game.questOpen(q)), sp = all.filter(q => !q.foe), let2 = all.filter(q => q.foe), qc = q => { const v = Game.questVal(q), ok = Game.claimable().includes(q); return `<div class="card quest ${ok ? 'won' : ''}"><span class="line">${q.foe ? Art.foe(q.foe) : ''}<span class="grow"><b>${q.name}</b><br><span>${q.text}</span></span>${gift(q.give)}</span>${talkQ(q)}${q.pay ? need(q.pay) : `<span class="line"><span class="grow">${bar(v / q.need, 'xp')}</span><small>${num(Math.min(q.need, v))}/${q.need}</small></span>`}${ok || q.pay ? btn('claim', q.id, q.pay ? 'Отдать и забрать награду' : 'Забрать награду', { cls: 'hot', dis: !ok }) : ''}</div>`; }; return `<div class="two">${s.orders.map((o, i) => `<div class="card"><button class="link line" data-a="item" data-v="${o.it}">${Art.item(o.it)}<span class="grow"><b>${D.items[o.it].name}</b><br><small>${num(Game.has(o.it))}/${o.n}</small></span>${money(Game.orderPay(o))}</button>${said(...D.orderTale(o))}<div class="btns">${btn('deliver', i, 'Сдать', { cls: 'hot', dis: Game.has(o.it) < o.n })}${btn('swap', i, s.ordT > 0 ? time(s.ordT) : 'Другой', { dis: s.ordT > 0 })}</div></div>`).join('')}</div>${s.orders.length ? '' : '<p class="dim">Пока никто ничего не просит. Новый заказ скоро появится.</p>'}${let2.length ? `<h3>Странные письма</h3><small>Кто-то с той стороны тоже умеет писать.</small><div class="two">${let2.map(qc).join('')}</div>` : ''}${sp.length ? `<h3>Особые заказы</h3><div class="two">${sp.map(qc).join('')}</div>` : ''}`; };

// ---------- мелочи для кузни ----------
const slot = (pic, name) => `<div class="slot">${pic}<span>${name}</span></div>`;
// кнопка «докупить и сразу сделать»
const buyMats = (rec, act, v, done, coin = 0) => { const q = Game.lackMat(rec); return q && q.l.length ? btn(act, v, `Докупить в лавке за ${money(q.c)}${done}`, { cls: S().coin >= q.c + coin ? 'hot' : '', dis: S().coin < q.c + coin }) : ''; };

// ---------- склад гильдии: всё вместе, без захода к героям ----------
// Автопродажа: предлагает лишнее, игрок решает, что оставить. Эпическое, легендарное, улучшенное и особое не предлагает
const asked = m => S().orders.reduce((a, o) => a + (o.it === m ? o.n : 0), 0) + D.quests.reduce((a, q) => a + (q.pay && q.pay[m] && !S().qd[q.id] && Game.questOpen(q) ? q.pay[m] : 0), 0); // ждут в заказах
const matNeed = m => asked(m) + Math.max(30, ...Object.values(D.items).filter(d => d.rec && d.rec[m] && (d.tier <= shownTier() || S().seen[d.id])).map(d => d.rec[m] * 2));
const junk = () => { const s = S(), out = []; for (const i of Object.keys(s.inv)) { const d = D.items[i]; if (d.quest || D.rar(i) > 2 || d.lvl) continue; if (d.kind === 'mat') { const k = matNeed(i), n = s.inv[i] - k; if (n > 0) out.push([i, n, `сверх ${k}, хватит с запасом`]); continue; } if (d.odd || d.rare) continue;
  const w = Game.suits(i), k = w.filter(x => x.v > 0).length + asked(i), n = s.inv[i] - k; if (n > 0) out.push([i, n, k ? 'лишние копии' : w.length ? 'у всех есть лучше' : 'некому носить']); } return out; };
const stall = () => { const s = S(), l = s.mkt || []; return `<div class="card"><div class="line"><b class="grow">Прилавок: ${l.length} из ${Game.mktCap()}</b><small>${l.length ? `Покупатель через ${time(Game.mktTime() - (s.mktT || 0))}` : 'Пусто'}</small></div>${l.length ? `<div class="need">${l.map((x, i) => `<button data-a="unsell" data-v="${i}" title="Забрать: ${D.items[x.it].name}" aria-label="Забрать: ${D.items[x.it].name}">${Art.item(x.it, 'sm')}<span>${x.n > 1 ? '×' + x.n + ' ' : ''}${money(Game.worth(x.it, x.n))}</span></button>`).join('')}</div>` : ''}</div>`; };
function stashView() {
  const s = S(), t = ui.stash, F = ['all', 'w', 'h', 'a', 'o', 'n', 'b', 'mat'], its = Object.keys(s.inv), val = i => D.items[i].price; for (const i in t.pick) if (!s.inv[i] || D.items[i].quest) delete t.pick[i]; if (t.cur && !s.inv[t.cur]) t.cur = '';
  const list = its.filter(i => t.f === 'all' || (t.f === 'mat' ? D.items[i].kind === 'mat' : D.items[i].slot === t.f)).sort((a, b) => (D.items[a].kind === 'mat') - (D.items[b].kind === 'mat') || D.rar(b) - D.rar(a) || val(b) - val(a)), J = junk().filter(x => !s.keep[x[0]]), ks = Object.keys(t.pick), sum = ks.reduce((a, i) => a + Game.worth(i, Math.min(t.pick[i], s.inv[i])), 0), cnt = ks.reduce((a, i) => a + Math.min(t.pick[i], s.inv[i]), 0);
  const tile = i => { const d = D.items[i], n = s.inv[i], on = i in t.pick, best = d.kind === 'gear' && Game.suits(i)[0]; return `<button class="cell ${rc(i)} ${on ? 'on' : ''}" data-a="stash" data-v="${i}" aria-pressed="${on || t.cur === i}" title="${d.name}" aria-label="${d.name}, ${n}">${Art.item(i)}${n > 1 ? `<span>${on && t.pick[i] < n ? num(t.pick[i]) + '/' : ''}${num(n)}</span>` : ''}${best && best.v > 0 ? '<i class="mk up"></i>' : ''}${i in s.auto ? '<i class="mk au"></i>' : ''}${d.lvl ? `<i class="lvl">${['', '', 'II', 'III', 'IV', 'V'][d.lvl]}</i>` : ''}</button>`; };
  const c = t.cur && D.items[t.cur], n = c && s.inv[t.cur];
  const card = !t.many && c ? `<div class="pick"><div class="line">${il(t.cur, 1)}<div class="grow"><h3>${nml(t.cur)}</h3>${c.kind === 'gear' ? sts(c) + perk(c) : `<small>${c.quest ? 'Только за задание' : c.kind === 'use' ? c.text : 'Материал'}</small>`}</div><button class="mini" data-a="stash" data-v="${t.cur}" aria-label="Закрыть">×</button></div>${c.kind === 'gear' ? whoWears(t.cur, null, 4) : ''}<div class="btns">${c.quest ? '' : `${btn('sell', t.cur + '|1', `Продать 1 за ${money(Game.worth(t.cur, 1))}`)}${n > 10 ? btn('sell', t.cur + '|' + (n >> 1), 'Половину') : ''}${n > 1 ? btn('sell', t.cur + '|' + n, `Все ${num(n)} за ${money(Game.worth(t.cur, n))}`, { ask: 'Продать все?' }) : ''}`}${btn('item', t.cur, 'Подробнее')}</div></div>` : '';
  const foot = t.many ? `<div class="pick"><div class="line"><span class="grow">${cnt ? `Выбрано: <b>${num(cnt)}</b>` : 'Нажимай на вещи, чтобы отметить'}</span>${cnt ? money(sum) : ''}</div><div class="btns">${btn('sellpick', '', `Продать${cnt ? ' за ' + money(sum) : ''}`, { cls: cnt ? 'hot' : '', dis: !cnt })}${btn('many', '', 'Отмена')}</div></div>` : '';
  return `<div class="col">${head('Склад', `Занято ${its.length} из ${Game.invCap()}`, t.many ? '' : btn('many', '1', 'Выбрать несколько'))}
  ${t.many || !s.up.clerk ? '' : btn('sale', '', J.length ? `Автопродажа: ${money(J.reduce((a, x) => a + Game.worth(x[0], x[1]), 0))}` : 'Автопродажа', { cls: J.length ? 'hot' : '' })}
  ${stall()}<div class="bags">${F.map(k => `<button data-a="sf" data-v="${k}" aria-pressed="${t.f === k}" title="${k === 'all' ? 'Всё' : KIND[k] || 'Материалы'}" aria-label="${k === 'all' ? 'Всё' : KIND[k] || 'Материалы'}">${Art.icon(k, t.f === k ? '#2f1d11' : '#c5b3a1', t.f === k ? '#2f1d11' : '#c5b3a1', 'ic2')}</button>`).join('')}</div>
  <div class="grid">${list.map(tile).join('')}</div>${list.length ? '' : '<p class="dim">Здесь пусто.</p>'}${card}${foot}</div>`;
}

// ---------- экраны ----------
function mapView() {
  const s = S(), lv = k => s.up[k] || 0, U = D.up, k = ui.node, u = U[k], open = Game.upOpen(k), max = lv(k) >= u.max, c = Game.upCost(k);
  const bl = Game.building(k), st = q => Game.building(q) ? 'bld' : lv(q) >= U[q].max ? 'max' : !Game.upOpen(q) ? 'shut' : s.coin >= Game.upCost(q) ? 'can' : lv(q) ? 'has' : 'poor';
  const lines = Object.entries(U).filter(([, x]) => x.from && !x.sec).map(([q, x]) => { const a = U[x.from[0]].at, b = x.at; return `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" class="${Game.upOpen(q) ? 'on' : ''}"/>`; }).join('');
  return `<div class="map" style="background-image:url(${ART.bg.map})"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>${Object.entries(U).map(([q, x]) => `<button class="node ${st(q)}" style="left:${x.at[0]}%;top:${x.at[1]}%" data-a="node" data-v="${q}" aria-pressed="${q === k}">${Art.node(q)}<span>${x.name}</span><b>${Game.building(q) ? time(Game.building(q).left) : q === 'recruit' && D.jobPicks(s) ? 'выбор' : `${lv(q)}/${x.max}`}</b></button>`).join('')}</div>
  <div class="card stick"><span class="line">${Art.node(k)}<span class="grow"><h3>${u.name}</h3><small>${u.text}</small></span></span>${lv(k) || k === 'bench' ? `<small>Уровень ${lv(k)} из ${u.max}</small>` : ''}${k === 'barracks' ? `<small>Сейчас нанято: ${s.heroes.length} из ${Game.slots()}</small>` : k === 'squad' ? `<small>Сейчас в отряде мест: ${Game.psize(D.zoneOrder[0])}</small>` : ''}<span class="line"><span class="grow">${max ? 'Построено полностью' : open ? `${bl ? 'Строится' : 'Следующий уровень'}: <b>${u.eff}</b>${bl ? '' : `<br><small>Строить ${time(Game.buildTime(k))}</small>`}` : `Сначала улучши «${U[u.from[0]].name}» до ${u.from[1]} уровня`}</span>${max || !open || bl ? '' : btn('up', k, money(c), { cls: s.coin >= c ? 'hot' : '', dis: s.coin < c, ask: 'Построить?' })}</span>${bl ? `${bar(1 - bl.left / bl.tot)}<small>Ещё ${time(bl.left)}</small>` : ''}</div>${k === 'recruit' && lv(k) ? (rc => `<div class="card"><span class="line">${Art.item('reset')}<span class="grow"><b>${D.items.reset.name}</b><br><small>${D.items.reset.text}</small>${Game.has('reset') ? `<br><small>На складе ${Game.has('reset')}</small>` : ''}</span>${btn('buyreset', '', money(rc), { cls: s.coin >= rc ? 'hot' : '', dis: s.coin < rc, ask: 'Купить?' })}</span></div>`)(Game.resetCost()) : ''}${k === 'recruit' && D.jobPicks(s) ? `<h3>Кого позвать</h3><div class="two">${D.jobChain.filter(j => !D.jobOpen(j, s)).map(j => { const d = D.jobs[j]; return `<div class="card"><span class="line">${Art.face({ cls: j, ln: d.line, f: 0, laws: [] })}<span class="grow"><b>${d.name}</b><br><small>${d.about}</small><br><small class="dim">${d.specs.map(x => x.name).join(', ')}</small></span></span>${btn('pickcls', j, 'Позвать', { cls: 'hot', ask: `${d.name}: позвать?` })}</div>`; }).join('')}</div>` : ''}`;
}
const BOOK = { cls: ['Классы', 'hero'], foe: ['Существа', 'tent'], item: ['Предметы', 'bag'], term: ['Справочник', 'book'], let: ['Письма', 'house'], tale: ['Дневник', 'scroll'] };
const V = {
  heroes: heroesView, forge: forgeView,
  stash() { // рынок: всё, что продают и покупают
    const s = S(), no = readyOrders(), secs = [['stash', 'Склад', 1], ['orders', `Заказы${no ? ' (' + no + ')' : ''}`, 1], ['shop', 'Лавка', Game.gate('shop') && s.shop]].filter(x => x[2]); if (!secs.some(x => x[0] === ui.market)) ui.market = 'stash';
    return `<div class="col">${seg('market', secs, ui.market)}${({ stash: stashView, orders: ordersView, shop: shopView }[ui.market])()}</div>`;
  },
  guild() {
    const s = S(), nq = Game.claimable().filter(q => !q.pay && !q.foe).length;
    const secs = [['map', 'Карта', Game.gate('map')], ['quests', `Задания${nq ? ' (' + nq + ')' : ''}`, Game.gate('quests')]].filter(x => x[2]); if (secs.length && !secs.some(x => x[0] === ui.guild)) ui.guild = secs[0][0];
    return `<div class="col">${secs.length ? seg('guild', secs, ui.guild) + ({ map: mapView, quests: questsView }[ui.guild])() : ''}${!Game.gate('map') || !Game.gate('quests') ? '<small class="dim">Гильдия только открылась.</small>' : ''}</div>`;
  },
  book() {
    const s = S(), k = ui.book; if (!k) return `<div class="col">${head('Книга', 'Всё, что гильдия уже узнала')}<div class="tiles">${Object.entries(BOOK).map(([q, [t, i]]) => `<button class="card" data-a="book" data-v="${q}">${Art.icon(i, '#775d4c', '#ffc48f')}<b>${t}</b></button>`).join('')}</div></div>`;
    let b = '';
    if (k === 'tale') { const n = D.stories.filter(o => s.evs[o.id]).length, won = Object.keys(D.places).filter(q => s.fl['won_' + q]);
      b = `${bar(n / D.stories.length, 'xp')}<small>Рассказано историй: ${n} из ${D.stories.length}. Тайных мест найдено: ${won.length} из ${Object.keys(D.places).length}</small>${won.length ? `<div class="two">${won.map(q => `<button class="card" data-a="item" data-v="${D.places[q].loot}"><span class="line">${Art.foe(D.places[q].boss)}<span class="grow"><b>${D.places[q].name}</b><br><small>${D.items[D.places[q].loot].name}</small></span></span></button>`).join('')}</div>` : ''}${s.diary.map(q => `<div class="card diary"><div class="line"><b class="grow">${q.n}</b>${q.sure ? '' : `<span class="tag ${q.ok ? 'g' : 'r'}">${q.ok ? 'Получилось' : 'Не вышло'}</span>`}</div><small>${taleText(q.c, { name: q.h, f: q.f })}</small><span>${taleText(q.t, { name: q.h, f: q.f })}</span></div>`).join('') || '<p class="dim">Пока пусто.</p>'}`; }
    if (k === 'cls') b = `<div class="two">${Object.keys(D.jobs).map(j => { const o = D.jobOpen(j, s), d = D.jobs[j]; return o ? `<button class="card" data-a="open" data-v="node|0|${j}"><span class="line">${Art.face({ cls: j, ln: d.line, f: 0, laws: [] })}<span class="grow"><b>${d.name}</b><br><small>${d.specs.map(x => x.name).join(', ')}</small></span></span></button>` : `<div class="card"><span class="line"><span class="grow"><b class="dim">Ещё не открыт</b><br><small>Вербовщик на карте гильдии</small></span></span></div>`; }).join('')}</div>`;
    if (k === 'foe') b = (l => l.length ? `<h3>Тайные места</h3><div class="two">${l.map(foeCard).join('')}</div>` : '')(Object.values(D.places).map(q => q.boss).filter(q => s.kills[q])) + D.zoneOrder.map(z => { const ks = Object.keys(D.enemies).filter(q => zoneOf(q)[0] === z); return `<h3>${s.zones[z] ? D.zones[z].name : 'Неизвестная земля'}</h3><div class="two">${ks.map(foeCard).join('')}</div>`; }).join('');
    if (k === 'item') b = `<small>Найдено ${Object.keys(s.seen).length} из ${Object.keys(D.items).length}. У каждой вещи есть своя история.</small><div class="grid">${Object.keys(D.items).map(i => `<button class="cell ${s.seen[i] ? rc(i) : ''}" data-a="item" data-v="${i}" aria-label="${s.seen[i] ? D.items[i].name : 'Не найдено'}" ${s.seen[i] ? '' : 'style="filter:brightness(.35) saturate(.3)"'}>${Art.item(i)}</button>`).join('')}</div>`;
    if (k === 'term') b = `<h3>Характеристики</h3>${Object.entries(D.terms).map(([q, t]) => `<div class="card"><b class="line">${ic(q)}${t[0]}</b><span>${t[1]}</span></div>`).join('')}<h3>Реакции</h3>${Object.values(D.react).map(q => `<div class="card"><b style="color:${q.col}">${q.name}</b><span>${q.text[0].toUpperCase() + q.text.slice(1)}.</span></div>`).join('')}<h3>Характеры</h3>${Object.values(D.chars).map(q => `<div class="card"><b>${q.name}</b><span>${q.text}</span></div>`).join('')}<h3>Состояния</h3>${Object.entries(D.status).map(([q, t]) => `<div class="card"><b style="color:${t.col}">${t.name}</b><span>${t.text}</span><i class="dim">${D.statusLore[q]}</i></div>`).join('')}<h3>Черты</h3>${Object.values(D.traits).map(t => `<div class="card"><b class="${t.kind === 'bad' ? 'bad' : t.kind === 'good' ? 'good' : ''}">${t.name}</b><span>${t.text}</span></div>`).join('')}`;
    if (k === 'let') b = letters().map(([t, x]) => `<div class="card"><h3>${t}</h3><p>${x}</p></div>`).join('');
    return `<div class="col">${head(BOOK[k][0], '', btn('book', '', 'К разделам'))}${b}</div>`;
  },
};
const letters = () => { const l = S().letters.map(z => [D.zones[z].name, D.zones[z].letter]); if ((S().rw || {}).tower) l.push(['Письмо Агнии', D.epilogue]); return l.reverse(); };
const traits = h => h.tr.map(t => `<span><span class="tr ${D.traits[t].kind}">${D.traits[t].name}</span> <small>${D.traits[t].text}</small></span>`).join('') + (Game.spark(h) ? `<span><span class="tr good">Закалка</span> <small>Трудный характер закалил героя: +${pct(Game.spark(h))} к урону и здоровью</small></span>` : '') || '<small>Без особых черт</small>';

// ---------- окна ----------
const top = (pic, t, sub) => `<div class="top">${pic}<div class="grow"><h2>${t}</h2><small>${sub || ''}</small></div></div>`;
// Умение: название и суть одной строкой, нажатие открывает полное описание. v: номер героя или класс
const skillCard = (v, k) => `<button class="card skill" data-a="open" data-v="skill|${v}"><span class="line">${ic('mana')}<b class="grow">${k.name}</b><i>?</i></span>${tell(k.tell)}</button>`;
const skillTell = h => D.tell(Game.skillOf(h).c, Game.stats(h));
// Умение врага теми же строками, что у героев. atk: чья атака, без неё доли
const foeTell = (q, atk) => { const o = [], f = q.fx || 'steel', dmg = v => atk ? `${num(atk * v)} урона` : `${pct(v)} обычной атаки`, st = (x, who) => { const d = D.status[x[0]], ch = x[2] ? x[1] : 1, t = x[2] || x[1]; o.push([f, `${who} «${d.name}»${ch < 1 ? ` с шансом ${pct(ch)}` : ''} на ${t} ${plural(t, 'ход', 'хода', 'ходов')}`, d.text]); };
  if (q.mul) o.push([f, `${q.n > 5 ? 'бьёт всех' : q.n > 1 ? `бьёт ${q.n} целей` : 'бьёт одну цель'}: ${dmg(q.mul)}`, '']); if (q.st) st(q.st, 'накладывает'); if (q.buff) st(q.buff, q.all ? 'все свои получают' : 'получает'); if (q.ward) o.push(['stone', `щит на ${pct(q.ward)} здоровья`, D.status.ward.text]); if (q.heal) o.push(['light', `лечит ${q.all ? 'всех своих' : 'себя'} на ${pct(q.heal)} здоровья`, '']); if (q.call) o.push(['beast', `зовёт подмогу: ${D.enemies[q.call].name}`, 'Герою на помощь придут два зверя.']); return o; };
const foeSkill = (k, i, atk) => { const q = D.enemies[k].skills[i]; return `<button class="card skill" data-a="open" data-v="skill|f:${k}:${i}"><span class="line">${ic('mana')}<b class="grow">${q.name}</b><i>?</i></span>${q.sky ? `<small>Только когда ${q.sky === 'rain' ? 'дождь' : 'жара'}</small>` : ''}${tell(foeTell(q, atk))}</button>`; };
const affin = k => { const f = Game.soft(k), row = (l, t, c) => `<div class="affin ${c}"><small>${t}</small><span class="row">${l.map(([e, on]) => on ? `<span class="chip lk" data-a="open" data-v="kind|${e}" style="--c:${D.ess[e].col}">${Art.node(e, 'sm')}${D.ess[e].name}</span>` : '<span class="chip">?</span>').join('')}</span></div>`; return row(f.weak, 'Слабое место, +40% урона', 'weak') + row(f.hard, 'Не берёт, −25% урона', 'hard'); };
// Элементы героя: какие есть, какой можно добавить сейчас и какой откроется позже
const STEP = ['Специализация', 'Талант', 'Приём', 'Закалка', 'Мастерство', 'Вершина', 'Знак эволюции'], STEP4 = ['специализацию', 'талант', 'приём', 'закалку', 'мастерство', 'вершину'], stepLv = i => Game.cap4[i + 1];
// Дерево класса: шесть ступеней, на каждой выбор. Взятое видно сразу, следующее можно рассмотреть заранее
const branch = (sp, j, l = []) => { const card = n => `<div class="card combo"><b>${n.name}${l.includes(n.id) ? ' <small class="good">взято</small>' : ''}</b><span>${n.way ? 'Второй путь класса. ' : ''}${n.text}</span></div>`, row = (i, ns, note) => `<h3>${STEP[i]}: ${stepLv(i)} уровень</h3><small>${note}</small><div class="two">${ns.filter(Boolean).map(card).join('')}</div>`;
  return row(1, sp.t, 'Один из двух') + [0, 1, 2].map(q => row(q + 2, [sp.s[q], j.k && j.k[q]], 'Узел специализации или второй путь класса')).join('') + row(5, sp.c, 'Одна из двух') + (sp.z ? `<h3>Знак эволюции</h3><small>Приходит вместе с вершиной</small>${card(sp.z)}` : ''); };
const tree = h => { const j = D.jobs[h.cls], l = h.laws || [], next = D.nextNodes(h), can = Game.canNode(h), cost = Game.nodeCost(h);
  const one = (n, got) => `<button class="card nd ${got ? 'got' : can ? 'hot' : ''}" style="--c:${j.col}" data-a="open" data-v="node|${h.id}|${n.id}"><b>${n.name}</b><small>${n.role ? n.role + '. ' : n.way ? 'Второй путь класса. ' : ''}${n.text}</small></button>`;
  return `<div class="card tree"><div class="line">${Art.node(h.cls, 'sm')}<span class="grow"><b>${j.name}</b><br><small>${j.about}</small></span></div>${[0, 1, 2, 3, 4, 5].map(i => { const lv = stepLv(i);
    if (l[i]) return `<h3>${STEP[i]}</h3>${one(D.nodes[l[i]], 1)}`;
    if (i > l.length) return `<h3 class="dim">${STEP[i]}: ${lv} уровень</h3>`;
    return `<h3>${STEP[i]}${can ? ': выбери' : `: откроется на ${lv} уровне`}</h3>${cost ? `<small>Стоит ресурс класса: ${D.items[cost[0]].name} ×${cost[1]}, на складе ${Game.has(cost[0])}.</small>` : ''}<div class="two">${next.map(n => one(n, 0)).join('')}</div>`; }).join('')}${l.length > 5 && D.nodes[l[0] + '.z'] ? `<h3>Знак эволюции</h3>${one(D.nodes[l[0] + '.z'], 1)}` : ''}${l[0] && l.length < 6 ? btn('open', `node|${h.id}|${l[0]}`, 'Вся ветка до 100 уровня') : ''}${l[0] && Game.has('reset') ? btn('usereset', h.id, 'Прочитать свиток сброса', { ask: 'Снять специализацию и все ступени?' }) : ''}</div>`; };
// Откуда что берётся: строки умения разложены по элементам и вещам, которые их дали
const low = t => t[0].toLowerCase() + t.slice(1), upc = t => t[0].toUpperCase() + t.slice(1);
const things = h => Object.values(h.eq).map(i => D.items[i]).filter(Boolean);
function skillBy(es, items, list) {
  const src = []; for (const e of es) { const q = src.find(x => x.e === e); if (q) q.n++; else src.push({ e, n: 1, l: [] }); } for (const d of items) if (d.mod) src.push({ e: d.mod, d, n: 1, l: [] });
  const base = []; for (const x of list) { const q = src.find(q => x[3] !== 'shot' && D.parts[q.e][x[3]]) || x[3] !== 'shot' && src.find(q => q.e === x[0]); (q ? q.l : base).push(x); } return { base, src };
}
const line1 = (x, long) => long ? `<span><b>${upc(x[1])}</b>${x[2] ? `<br><small>${x[2]}</small>` : ''}</span>` : `<span>${upc(x[1])}</span>`;
const srcRow = (pic, name, act, body, col, sub = '') => `<div class="src" style="--c:${col}"><button data-a="${act[0]}" data-v="${act[1]}" aria-label="${name}">${pic}</button><div><small>${name}${sub ? `, ${sub}` : ''}</small>${body}</div></div>`;
// v: герой или номер класса
function kit(h, long, skillOnly) {
  const hero = typeof h === 'object', c = hero ? Game.cls(h) : D.cls(h), k = hero ? Game.skillOf(h) : c.skill, it = hero ? things(h) : [], { base, src } = skillBy(hero ? [h.cls, ...h.laws] : c.parts.es, it, D.tell(k.c, hero ? Game.stats(h) : undefined));
  const pas = e => skillOnly ? [] : Object.entries(D.ess[e].pas).filter(([k]) => D.passives[k]).map(([k, v]) => D.passives[k](v));
  let o = `<div class="srcs">${base.length ? srcRow(ic('atk'), 'Удар', ['term', 'atk'], base.map(x => line1(x, long)).join(''), '#ffd9a8') : ''}`;
  o += src.map(q => { const nd = !q.d && D.nodes[q.e], p = q.d ? [] : nd && nd.lvl ? (skillOnly || !(nd.L || nd.M || nd.S || nd.ally || nd.fx) || q.l.length ? [] : [nd.text]) : pas(q.e), b = q.l.map(x => line1(x, long)).join('') + p.map(t => `<span class="pas">${t}</span>`).join('') + (q.d && !skillOnly && q.d.fxText ? `<span class="pas">${q.d.fxText}</span>` : ''); return srcRow(q.d ? Art.item(q.d.id, 'sm') : Art.node(q.e, 'sm'), q.d ? q.d.name : D.ess[q.e].name + (q.n > 1 ? ' ×' + q.n : ''), q.d ? ['item', q.d.id] : ['open', `node|${hero ? h.id : 0}|${q.e}`], b || '<span class="dim">Делает умение сильнее</span>', D.ess[q.e].col, q.d ? 'вещь' : ''); }).join('');
  if (hero && !skillOnly) { o += it.filter(d => !d.mod && d.fxText).map(d => srcRow(Art.item(d.id, 'sm'), d.name, ['item', d.id], `<span>${d.fxText}</span>`, D.rarity[D.rar(d.id)][1], 'вещь')).join(''); if (h.trick) { const t = Game.trickOf(h.trick); o += srcRow(Art.foe(h.trick.split(':')[0], 'sm'), `Чужой приём «${t.name}»`, ['open', 'skill|f:' + h.trick], `<span>${t.text}, после каждого второго умения</span>`, '#ffc48f'); } }
  return o + '</div>';
}
// Сложилось: только то, что игрок уже собрал. Подсказка на будущее: мечты героя
const combos = h => { const l = Game.links(h).on; return l.length ? `<h3>Складывается</h3>${l.map(x => `<div class="card combo"><b>${x.name}</b><span>${x.text}</span></div>`).join('')}` : ''; };
const thingsWith = k => Object.values(D.items).filter(d => (d.law && k in d.law || d.lawAll && k in d.lawAll) && (S().seen[d.id] || d.tier <= shownTier() && Object.keys(d.rec || { x: 1 }).every(m => S().seen[m]))).map(d => ['item', d.id]);
function dreams(h) { // одна мечта с намёком и одна просто так. Меняются раз в полчаса игры
  const turn = Math.floor(S().tot.time / (1800 / (1 + (S().up.sonnik || 0) * .25))), n = h.id * 7 + turn, near = h.lv < 5 ? [] : [...new Set(Game.links(h).near.map(x => x.miss))].map(k => [k, thingsWith(k)]).filter(x => x[1].length && D.dreams[x[0]]);
  const out = [], pic = ([a, v]) => a === 'item' ? Art.item(v, 'sm') : Art.node(v, 'sm'), silly = D.sillyDreams[(n * 5 + h.id) % D.sillyDreams.length];
  if (near.length) { const [k, src] = near[n % near.length], t = D.dreams[k]; out.push([t[(n >> 1) % t.length], src[n % src.length]]); } out.push([silly, null]); if (n % 3 === 1) out.reverse();
  return `<div class="dream"><small>${esc(h.name)} мечтает</small>${out.map(([t, x]) => x ? `<button data-a="${x[0]}" data-v="${x[1]}">${pic(x)}<span>${t}</span></button>` : `<div>${Art.icon('glad', '#8f7a9a', '#d9c3cf', 'sm')}<span>${t}</span></div>`).join('')}</div>`;
}
const passives = (c, label = 'Особенности класса: действуют всегда') => Object.keys(c.pas).some(k => D.passives[k]) ? `<div class="card"><small>${label}</small>${Object.entries(c.pas).filter(([k]) => D.passives[k]).map(([k, v]) => `<span>${D.passives[k](v)}</span>`).join('')}</div>` : '';
const stat = (k, v) => `<button data-a="term" data-v="${k}"><span>${ic(k)}${D.terms[k][0]}</span><b>${v}</b></button>`;
const why = (h, ids) => { const m = Game.mood(h, Game.mates(h, ids)); return `<div class="card"><span class="line"><b class="grow">Настроение в отряде</b>${moodIc(m.v)}</span>${m.why.map(x => `<span>${plus(x.n)} ${esc(x.text)}${x.line ? `<br><small>«${esc(x.line)}»</small>` : ''}</span>`).join('') || '<small>Всё спокойно</small>'}<small>Каждая единица меняет урон и здоровье на 4%.</small></div>`; };
// Что сейчас действует на бойца: полный список с объяснением и остатком срока
const states = (u, keep) => {
  if (!u || u.hp <= 0) return keep && u ? '<h3>Сейчас действует</h3><div class="strow"><small class="dim">Упал до конца боя</small></div>' : ''; const cell = (pic, n, v, col, bad, tip) => `<button class="stc" style="--c:${col}" data-a="open" data-v="state|${v}" title="${tip}" aria-label="${tip}">${pic}${n === '' ? '' : `<em class="${bad ? 'bad' : ''}">${n}</em>`}</button>`;
  const l = Object.entries(u.st).map(([k, q]) => cell(Art.icon('s_' + k, D.status[k].col, '#fff', 'big'), q.ever ? '∞' : q.t, k, D.status[k].col, !D.status[k].good, D.status[k].name)); if (u.ward > 0) l.push(cell(Art.icon('s_ward', D.status.ward.col, '#fff', 'big'), '', 'ward', D.status.ward.col, 0, D.status.ward.name));
  const p = !u.side && Object.values(S().parties).find(q => q.units.includes(u)), hs = (u.mob || []).filter(m => m.big), ws = (u.mob || []).filter(m => !m.big), bf = p ? Object.keys(p.buf || {}).filter(b => BUF[b]) : [];
  if (hs.length) l.push(cell(Art.node('pact', 'big'), hs.length > 1 ? '×' + hs.length : hs[0].t, 'm:' + hs[0].k.slice(2), '#dab590', 0, D.helpers[hs[0].k.slice(2)])); if (ws.length) l.push(cell(Art.node('beast', 'big'), '×' + ws.length, 'w:', '#c98a5a', 0, 'Звери'));
  for (const b of bf) l.push(cell(Art.icon('scroll', '#ffd27a', '#fff2cc', 'big'), p.buf[b], 'b:' + b, '#ffcf5c', b === 'curse' || b === 'hurt', BUF[b]));
  return `<h3>Сейчас действует</h3><div class="strow">${l.join('') || '<small class="dim">Никаких эффектов</small>'}</div>`;
};
const M = {
  node(v) { const [id, k] = v.split('|'), h = Game.hero(+id), n = D.nodes[k], j = D.jobs[n.job || k], got = h && (h.laws || []).includes(k), mine = h && D.nextNodes(h).some(x => x.id === k), can = mine && Game.canNode(h), cost = mine && Game.nodeCost(h), lack = cost && Game.has(cost[0]) < cost[1];
    const cards = l => l.map(t => `<div class="card combo"><b>${t.name}</b><span>${t.text}</span></div>`).join(''), all = !n.lvl && n.k ? `<h3>Второй путь класса</h3><small>На 30, 50 и 75 уровне вместо узла специализации можно взять узел класса</small>${cards(n.k)}` : n.lvl === 1 ? `${branch(n, j, h && got ? h.laws : [])}${n.price ? `<p><b>Цена ветки:</b> ${low(n.price)}.</p>` : ''}` : '';
    return top(Art.node(n.job || k, 'big'), n.name, n.lvl ? `${STEP[n.lvl - 1]}, ${j.name}` : 'Класс') + `<div class="card combo">${n.sk && n.lvl ? `<b>Умение «${n.sk}»</b>` : ''}<span>${n.lvl ? n.text : n.about}</span></div>${all}${cost ? `<p class="line wrap">Стоит: ${il(cost[0])} ${nml(cost[0])} ×${cost[1]}. ${inst(cost[0])}</p>` : ''}${got ? '<p class="dim">Уже взято.</p>' : mine ? `<div class="foot">${btn('picknode', v, can ? lack ? 'Не хватает ресурса' : 'Выбрать' : `Нужен ${stepLv((h.laws || []).length)} уровень`, { cls: 'hot', dis: !can || lack, ask: 'Это навсегда. Выбрать?' })}</div><small>Выбор окончательный.</small>` : ''}`; },
  hero(id) {
    const h = Game.hero(+id); if (!h) return null; const c = Game.cls(h), a = Game.stats(h), s = S(), T = Game.temper(h), w = Game.where(h.id);
    let o = top(Art.face(h, 'big'), esc(h.name), `${Game.title(h)}, ${h.lv} уровень${w ? '. ' + D.zones[w].name : ''}`) + seg('ht', [['main', 'Сборка'], ['more', 'Числа'], ['self', 'Характер']], ui.ht);
    const live = w && S().parties[w].units.find(u => u.id === h.id); if (live) o += `<div class="line"><span class="grow">Здоровье в походе</span><b>${num(Math.max(0, live.hp))}/${num(live.hpm)}</b></div>${bar(Math.max(0, live.hp) / live.hpm)}${states(live, 1)}`; // блок всегда одной высоты, чтобы окно не прыгало
    o += `<div class="btns">${ui.tab === 'heroes' && ui.hero === h.id && ui.stack.length < 2 ? '' : btn('hero', id, 'Вещи и рюкзак')}</div>`;

    if (ui.ht === 'main') o += `${tree(h)}<div class="card"><button class="link line" data-a="open" data-v="skill|${h.id}">${ic('mana')}<b class="grow">Умение «${c.skill.name}» и свойства</b><i class="q">?</i></button>${kit(h)}</div>${combos(h)}${swornRow(h)}${dreams(h)}<p class="lore">${c.lore}</p>`;
    if (ui.ht === 'more') o += `<div class="stats">${stat('power', num(Game.power(h)))}${stat('hp', num(a.hp))}${stat('atk', num(a.atk))}${stat('def', num(a.def))}${stat('mdef', num(a.mdef))}${stat('con', num(a.con))}${stat('dex', num(a.dex))}${stat('int', num(a.int))}${stat('crit', pct(a.crit))}${stat('mana', +a.mana.toFixed(1))}${a.dodge ? stat('dodge', pct(a.dodge)) : ''}${a.light ? stat('light', a.light) : ''}${a.heal > 1 ? stat('heal', '+' + pct(a.heal - 1)) : ''}${a.regen ? stat('regen', pct(a.regen)) : ''}${a.leech ? stat('leech', pct(a.leech)) : ''}</div>
      <h3>Кого бить первым</h3>${seg('aim', [['any', 'Любого'], ['weak', 'Слабого'], ['strong', 'Опасного'], ['fly', 'Летающих']].map(x => [id + '|' + x[0], x[1]]), id + '|' + h.aim)}`;
    if (ui.ht === 'self') o += `<div class="card"><b>${T.name}</b><span>${T.text}</span></div><h3>Черты</h3>${traits(h)}${w ? why(h, S().parties[w].ids) : ''}<div class="btns">${btn('open', 'rename|' + id, 'Переименовать')}</div>`;
    return o + `<div class="btns">${letGo(h)}</div>`;
  },
  zones() { const s = S(); return top('', 'Куда идти', '') + D.zoneOrder.filter((z, i, l) => { const Z = D.zones[z]; if (s.zones[z]) return 1; if (Z.raid) return !!s.zones[Z.from]; const prev = l.slice(0, i).filter(q => !D.zones[q].raid).pop(); return !prev || !!s.zones[prev]; }).map(z => { const Z = D.zones[z], o = s.zones[z], p = s.parties[z]; return `<div class="zrow"><button class="zone" ${o ? '' : 'disabled'} data-a="zone" data-v="${z}" style="background-image:linear-gradient(#21150c55,#21150cdd),${Z.bgTint ? `linear-gradient(${Z.bgTint[1]},${Z.bgTint[1]}),linear-gradient(${Z.bgTint[0]},${Z.bgTint[0]}),` : ''}url(${ART.bg[D.zones[z].bg || z]})${Z.bgTint ? ';background-blend-mode:normal,normal,color,normal' : ''}" aria-pressed="${z === ui.zone}"><b>${o ? Z.name : 'Неизвестная земля'}</b><small>${!o ? Z.raid ? `${D.zones[Z.from].name}: дойди до волны ${Z.at}` : 'Пройди предыдущую землю' : p && p.ids.length ? `Там твой отряд, добычи ${num(loot(p))}` : Z.raid && raidCd(z) > 0 ? `Снова можно через ${time(raidCd(z))}` : Z.raid ? `Рейд на ${Game.psize(z)} ${plural(Game.psize(z), 'героя', 'героя', 'героев')}` : o.best ? `Рекорд: волна ${o.best}` : 'Здесь ещё никто не был'}</small></button>${o ? `<button class="q" data-a="open" data-v="land|${z}" aria-label="О земле: ${Z.name}" title="О земле">i</button>` : ''}</div>`; }).join(''); },
  report() {
    const p = S().parties[ui.zone]; if (!p || !p.ids.length) return null; const best = Math.max(1, ...p.ids.map(id => (p.rep[id] || { d: 0 }).d)), sec = Math.max(1, p.repT);
    return top('', 'Кто сколько бьёт', `За ${time(p.repT)} похода`) + p.units.map(u => { const r = p.rep[u.id] || { d: 0, h: 0, t: 0 }; return `<button class="card" data-a="hero" data-v="${u.id}"><span class="line">${Art.face(u)}<span class="grow"><b>${esc(u.name)}</b><br><small>${num(r.d / sec * 60)} урона в минуту</small></span></span>${bar(r.d / best)}<small>Лечение ${num(r.h)}, получено урона ${num(r.t)}</small></button>`; }).join('');
  },
  log() { const p = S().parties[ui.zone]; return top('', 'Журнал боя') + `<div class="log">${p && p.log.length ? p.log.slice(0, 40).map(l => `<div class="${l[0]}">${esc(l[1])}</div>`).join('') : '<p class="dim">Пока тихо.</p>'}</div>`; },
  bag(i) { const s = S(), l = Object.keys(s.inv).filter(k => D.items[k].kind === 'use').sort((a, b) => D.items[a].group.localeCompare(D.items[b].group) || D.items[a].tier - D.items[b].tier); return top('', 'Что положить в сумку', `В ячейку входит ${Game.stackN()} шт. Между боями она сама добирает своё со склада`) + (l.length ? l.map(k => { const d = D.items[k]; return `<button class="card" data-a="bagput" data-v="${i}|${k}"><span class="line">${Art.item(k)}<span class="grow"><b>${d.name}</b> <small>×${s.inv[k]}</small><br><small>${d.text}</small></span></span></button>`; }).join('') : '<p>Расходников на складе нет. Их делают в кузне.</p>') + btn('go2', 'forge|use', 'В кузню'); },
  pet(v) { const [id, i] = v.split(':').map(Number), p = Game.party(ui.zone), u = p && p.units.find(x => x.id === id), m = u && u.mob && u.mob[i]; if (!m) return null; const K = Game.petKind(m.k), b = Game.bond(id, m.k), row = (a, c) => `<div class="line"><span class="grow">${a}</span><b>${c}</b></div>`;
    return top('', K.name, `Спутник: ${esc(u.name)}`) + `<div class="card">${m.k === 'm_twin' ? row('Выдержит ударов', m.hp) : row('Здоровье', `${num(Math.max(0, m.hp))} из ${num(m.hpm)}`)}${row('Удар', `${Math.round((m.v || .22) * 100)}% удара хозяина`)}${K.life === 'beast' ? row('Привязанность', `+${Math.round(b * 100)}%`) : ''}</div><p>${PETLIFE[K.life]}</p>` + btn('open', 'hero|' + id, esc(u.name)); },
  foes() { return landInfo(ui.zone); }, land(z) { return landInfo(z); },
  state(v) { const [t, k] = v.includes(':') ? v.split(':') : ['', v]; if (t === 'm') return top(Art.node('pact', 'big'), D.helpers[k], 'Помощник') + '<p>Бьёт вместе с героем и несёт состояния его умения. Цифра на значке: сколько ходов осталось или сколько их.</p>'; if (t === 'w') return top(Art.node('beast', 'big'), 'Звери', 'Помощники') + '<p>Кусают врагов после каждой атаки героя.</p>'; if (t === 'b') return top('', BUF[k], 'Действует на весь отряд') + '<p>Цифра на значке: сколько волн осталось.</p>';
    const d = D.status[k]; return top(Art.icon('s_' + k, d.col, '#fff', 'big'), d.name, d.good ? 'Помогает' : 'Мешает') + `<p>${d.text}</p><p class="lore">${D.statusLore[k] || ''}</p>${k === 'ward' ? '' : '<small class="dim">Цифра на значке: сколько ходов осталось.</small>'}`; },
  rename(id) { const h = Game.hero(+id); return h && top(Art.face(h), 'Новое имя') + `<input type="text" id="name" maxlength="16" value="${esc(h.name)}" aria-label="Имя героя">${btn('rename', id, 'Сохранить', { cls: 'hot' })}`; },
  item(it) {
    const d = D.items[it], s = S(), n = Game.has(it), src = sources(it), use = usedIn(it), forage = D.zoneOrder.filter(z => D.zones[z].forage.includes(it) && s.zones[z]);
    if (!s.seen[it] && d.kind === 'mat' && !src.some(x => s.kills[x[0]]) && !(s.shop && s.shop.l.some(x => x.it === it))) return top('', 'Не найдено', 'Находка с дальних земель') + `<p>${src.length ? `Встречается здесь: ${[...new Set(src.flatMap(x => zoneOf(x[0])))].map(z => s.zones[z] ? D.zones[z].name : 'неизвестная земля').filter((x, i, a) => a.indexOf(x) === i).join(', ')}.` : ''}</p>`;
    const g = d.kind === 'gear', q = D.quests.find(q => q.give.item && q.give.item[0] === it && !s.qd[q.id] && Game.questOpen(q)) || D.quests.find(q => q.give.item && q.give.item[0] === it && !s.qd[q.id]);
    let o = top(Art.item(it, 'big'), nm(it), rword(it) + '. ' + (g ? `${KIND[d.slot]}. Носит ${wearer(d)}` : d.quest ? 'Только за задание' : d.kind === 'use' ? 'Расходник. ' + D.useOn[d.use.on] : it.startsWith('junk') ? 'Безделушка из лавки, в дело не идёт' : 'Материал для кузни')) + (g ? sts(d) + perk(d) : '') + (d.kind === 'use' ? `<p>${d.text}</p>` : '') + (D.lore[it] ? `<p class="lore">${D.lore[it]}</p>` : '');
    if (d.kind === 'use') { if (d.rec && Object.keys(d.rec).every(m => s.seen[m])) o += `<h3>Из чего делают</h3>${need(d.rec)}<div class="btns">${btn('craft', it, `Сделать за ${time(Game.jobTime(d.id) / Game.craftSpeed())}`, { cls: 'hot', dis: !Game.canCraft(it) || s.jobs.length >= Game.benches() })}</div>`; const pz = Game.bagCap() && Object.keys(s.parties).find(z => Game.party(z) && Game.party(z).ids.length); return o + `<div class="line"><span class="grow">На складе: <b>${num(n)}</b></span><span>${money(Game.worth(it, 1))} за штуку</span></div><div class="card"><span>${Game.bagCap() ? 'Применяют из сумки отряда, в походе. Сумка лежит под боем.' : 'Применяют из сумки отряда. Сумку собирает Аптекарь на карте гильдии.'}</span>${Game.bagCap() ? (pz ? `<div class="btns">${btn('tobag', pz, 'К сумке отряда')}</div>` : '') : `<div class="btns">${btn('go', 'guild|map', 'На карту гильдии')}</div>`}</div>`; }
    if (q && !s.qd[q.id]) o += `<div class="card"><b>${q.name}</b><span>${Game.questOpen(q) ? q.text : 'Задание на эту вещь ещё не появилось'}</span></div>`;
    if (g) { o += `<h3>Кому подойдёт</h3>${whoWears(it, null, 8)}`; if (d.rec && (d.rare || d.tier <= shownTier())) o += `<h3>Из чего делают</h3>${need(d.rec)}<div class="btns">${!Game.canCraft(it) && s.jobs.length < Game.benches() ? buyMats(d.rec, 'buycraft', it, ' и сделать') : ''}${btn('craft', it, `Сделать за ${time(Game.jobTime(d.id) / Game.craftSpeed())}`, { cls: 'hot', dis: !Game.canCraft(it) || s.jobs.length >= Game.benches() })}</div>${s.jobs.length >= Game.benches() ? `<div class="card why"><span><b>Все верстаки заняты: ${s.jobs.length} из ${Game.benches()}.</b> Работа «по кругу» держит верстак, пока её не снимешь.</span>${btn('tab', 'forge', 'Открыть кузню и снять работу')}</div>` : ''}`; }
    else if (d.quest) o += `<h3>На что идёт</h3><div class="need">${use.map(u => `<button data-a="item" data-v="${u.id}">${Art.item(u.id, 'sm')}<span>${u.name}</span></button>`).join('')}</div>`;
    else if (!it.startsWith('junk')) o += `<h3>Где взять</h3><div class="need">${forage.map(z => `<span class="tag lk" data-a="zone" data-v="${z}">${D.zones[z].name}, по дороге</span>`).join('')}${src.map(([k, c]) => `<button data-a="foe" data-v="${k}">${Art.foe(k, 'sm', !s.kills[k])}<span>${s.kills[k] ? D.enemies[k].name : 'Не встречен'} <b>${+(c * 100).toFixed(1)}%</b></span></button>`).join('')}</div><h3>На что идёт</h3><div class="need">${use.map(u => u.tier <= shownTier() ? `<button data-a="item" data-v="${u.id}">${Art.item(u.id, 'sm')}<span>${u.name}</span></button>` : '').join('') || '<small>Рецепты откроются позже</small>'}</div>`;
    o += `<div class="line"><span class="grow">На складе: <b>${num(n)}</b></span><span>${money(Game.worth(it, 1))} за штуку</span></div>`;
    if (d.quest || d.rare) return o;
    if (n) o += `<div class="btns">${btn('sell', it + '|1', 'Продать 1')}${n > 10 ? btn('sell', it + '|10', 'Продать 10') : ''}${btn('sell', it + '|' + n, `Всё за ${money(Game.worth(it, n))}`, { ask: 'Продать всё?' })}${btn('trash', it, 'Выбросить', { ask: 'Выбросить всё?' })}</div>`;
    if (g && n) { const sc = Game.scrapOf(it), w = Game.aucWait(); if (sc) o += `<div class="btns">${btn('scrap', it, 'Разобрать: ' + Object.entries(sc).map(([m, k]) => `${D.items[m].name} ${k}`).join(', '))}</div>`; if (s.up.auction) o += `<div class="btns">${btn('auction', it, w > 0 ? `Аукцион через ${time(w / 1000)}` : `На аукцион за ${money(Game.worth(it, 1) * 3)}`, { dis: w > 0 })}</div>`; }
    if (g && 'hab'.includes(d.slot) && n > 0) { const zs = [...new Set(['M', ...s.heroes.map(Game.hsize)])].filter(z => z !== D.sizeOf(it) && D.resized(it, z)), c = Math.round(d.price * .5); if (zs.length) o += `<h3>Перешить</h3><div class="btns">${zs.map(z => btn('resize', it + '|' + z, `${D.SIZES[z][1][0].toUpperCase() + D.SIZES[z][1].slice(1)} за ${money(c)}`, { dis: s.coin < c })).join('')}</div>`; }
    if (!S().up.clerk) return o + '';
    return o + `<h3>Продавать само</h3>${seg('auto', [['off', 'Нет'], ['0', 'Всё'], ['20', 'Сверх 20'], ['100', 'Сверх 100']].map(x => [it + '|' + x[0], x[1]]), it + '|' + (it in s.auto ? s.auto[it] : 'off'))}`;
  },
  foe(v) {
    const [k, u] = v.split(':'), now = u ? Game.unit(+u) : null, live = u ? now && now.hp > 0 ? `<div class="line"><span class="grow">Здоровье</span><b>${num(now.hp)}/${num(now.hpm)}</b></div>${bar(now.hp / now.hpm)}${now.a.mana ? `<div class="line"><span class="grow">Мана: копит на умение</span><b>${Math.round(now.mp)}/50</b></div>${bar(now.mp / 50, 'xp')}` : ''}${states(now)}` : '<p class="dim">Этот уже побеждён.</p>' : '';
    const e = D.enemies[k], n = S().kills[k] || 0, zs = zoneOf(k).map(zl).join(', ') || 'Тайное место';
    if (!n && !u) return top(Art.foe(k, 'big', 1), 'Ещё не встречен', zs) + '<p>Победи его, и здесь появится всё, что о нём известно.</p>';
    if (!n) return top(Art.foe(k, 'big', 1), 'Ещё не встречен', zs) + live + foeRules(e) + `<h3>Умения</h3>${D.enemies[k].skills.map((_, i) => foeSkill(k, i, now ? now.a.atk : 0)).join('')}<p>Победи его, и здесь появятся слабости, добыча и шансы.</p>`;
    return top(Art.foe(k, 'big'), e.name, `${zs}. Побеждено: ${num(n)}`) + live + `<p class="lore">${D.foeLore[k]}</p><p>${e.text}</p>${e.place ? '' : `<div class="stats">${stat('hp', num(e.hp))}${stat('atk', e.atk)}${stat('def', e.def)}${stat('mdef', e.mdef)}${stat('dex', e.dex)}${e.leech ? stat('leech', pct(e.leech)) : ''}${e.fly ? stat('fly', 'да') : ''}</div>`}${foeRules(e)}<h3>Умения</h3>${e.skills.map((_, i) => foeSkill(k, i, now ? now.a.atk : e.place ? 0 : e.atk)).join('')}<h3>Слабости</h3>${affin(k)}<h3>Добыча</h3><div class="need">${e.drops.map(d => `<button data-a="item" data-v="${d[0]}">${Art.item(d[0], 'sm')}<span>${D.items[d[0]].name} <b>${+(d[1] * 100).toFixed(1)}%</b>, ${d[2] === d[3] ? d[2] : d[2] + '–' + d[3]} шт.</span></button>`).join('')}</div>`;
  },
  skill(v) { // что делает умение, когда срабатывает и из чего сложилось
    if (v.startsWith('f:')) { const [, k, i] = v.split(':'), e = D.enemies[k], q = e.skills[+i], t = k + ':' + i, c = Game.trickCost(k), n = Game.trickNeed(k), kn = (S().kills[k] || 0) >= n;
      return top(Art.foe(k, 'big'), q.name, `Умение врага: ${e.name}`) + `<p>${q.text}. ${e.boss ? 'Босс копит ману, как герой, и бьёт умением, когда она полна.' : 'Применяет время от времени.'}</p><div class="card tell long">${foeTell(q, e.place ? 0 : e.atk).map(([x, a, w]) => `<span>${Art.node(x, 'sm')}<span><b>${a[0].toUpperCase() + a.slice(1)}</b>${w ? `<br><small>${w}</small>` : ''}</span></span>`).join('')}</div>
      <h3>Перенять</h3>${kn ? `<p>Герой выучит этот приём и будет применять его после каждого второго своего умения. У героя одно место под чужой приём.</p><div class="line"><span class="grow">Цена</span><b>${money(c.c)}</b></div><div class="who">${S().heroes.map(h => `<button data-a="trick" data-v="${h.id}|${t}" ${h.trick === t || !Game.canTrick(t) ? 'disabled' : ''}>${Art.face(h, 'sm')}<span>${esc(h.name)}<br><small>${h.trick === t ? 'уже умеет' : h.trick ? 'вместо «' + Game.trickOf(h.trick).name + '»' : 'научить'}</small></span></button>`).join('')}</div>` : `<p>Чтобы разобраться в приёме, победи этого врага ещё ${n - (S().kills[k] || 0)} ${plural(n - (S().kills[k] || 0), 'раз', 'раза', 'раз')}.</p>${bar((S().kills[k] || 0) / n, 'xp')}`}`; }
    const h = +v ? Game.hero(+v) : 0, id = h ? h.cls : v, c = D.cls(id); if (!c || +v && !h) return null; const k = h ? Game.skillOf(h) : c.skill, a = h && Game.stats(h), turns = a && Math.max(1, Math.ceil(((k.c.cost || 50) - Math.min(25, k.c.charge || 0)) / a.mana));
    return top(h ? Art.face(h, 'big') : Art.face(id, 'big'), c.skill.name, h ? `Умение героя ${esc(h.name)}` : `Умение класса «${c.name}»`) + `<p>Умение стоит <b>${k.c.cost || 50} маны</b>. Герой копит ману каждый ход${a ? `, по ${+a.mana.toFixed(1)}` : ''}. Когда синяя полоска заполнится, вместо обычной атаки сработает умение.${a ? ` Выходит примерно раз в ${turns} ${plural(turns, 'ход', 'хода', 'ходов')}.` : ''}</p>
    <div class="card">${kit(h || id, 1, 1)}</div>${a ? '<small>Урон указан без учёта брони врага.</small>' : ''}${h ? tree(h) : ''}`;
  },
  sale() { // список перед автопродажей: нажатие оставляет вещь, выбор запоминается
    const s = S(), l = junk(), on = l.filter(x => !s.keep[x[0]]), c = on.reduce((a, x) => a + Game.worth(x[0], x[1]), 0), n = on.reduce((a, x) => a + x[1], 0); if (!l.length) return top('', 'Автопродажа', 'Продавать нечего: всё, что лежит на складе, ещё пригодится');
    const row = ([i, k, why]) => { const sell = !s.keep[i]; return `<button class="card saler edge ${rc(i)} ${sell ? '' : 'keep'}" data-a="keepit" data-v="${i}" aria-pressed="${sell}">${Art.item(i)}<span class="grow"><b>${nm(i)}</b> ${k > 1 ? '×' + num(k) : ''}<br><small>${why}</small></span><span class="for">${sell ? money(Game.worth(i, k)) : ''}<small class="${sell ? 'bad' : 'good'}">${sell ? 'продать' : 'оставить'}</small></span></button>`; };
    return top('', 'Автопродажа', 'Нажми на вещь, чтобы оставить её. Я запомню и больше не предложу продать') + `<div class="btns">${btn('keepall', '', 'Продать всё')}${btn('keepall', '1', 'Оставить всё')}</div>${[['Вещи', 'gear'], ['Материалы', 'mat']].map(([t, k]) => { const q = l.filter(x => D.items[x[0]].kind === k); return q.length ? `<h3>${t}</h3>${q.map(row).join('')}` : ''; }).join('')}<small>Эпические, легендарные, улучшенные и особые вещи сюда не попадают.</small><div class="foot">${btn('sellall', '', n ? `Продать ${num(n)} шт. за ${money(c)}` : 'Ничего не выбрано', { cls: n ? 'hot' : '', dis: !n })}</div>`;
  },
  thanks(id) { const q = D.quests.find(x => x.id === id), g = q.give; return top(g.item ? Art.item(g.item[0], 'big glow') : '', q.name, 'Задание выполнено') + `${q.thanks ? said(q.who, q.thanks) : ''}<h3>Награда</h3><div class="line">${gift(g)}</div>`; },
  curse(v) { const [id, it, k] = v.split('|'), h = Game.hero(+id), on = k ? h.eq[k] : it, d = D.items[on], n = Game.has('uncurse');
    if (k) return top(Art.item(on, 'big'), d.name, 'Проклято: снять нельзя') + `<p>${d.text}</p><p>Снять проклятие может только свиток снятия проклятия. После него вещь можно снимать и надевать как обычную.</p>${n ? btn('uncurse', id + '|' + k, `Прочитать свиток, есть ${n}`, { cls: 'hot' }) : '<p class="dim">Свитка нет.</p>'}`;
    return top(Art.item(it, 'big'), d.name, 'Проклятая вещь') + sts(d) + `<p><b>${d.text}</b></p><p>Надев её, ${esc(h.name)} уже не снимет: место «${KIND[d.slot]}» будет занято навсегда, пока не найдёшь свиток снятия проклятия.</p>${btn('wearc', id + '|' + it, 'Надеть навсегда', { cls: 'hot' })}`; },
  trait(t) { if (t.startsWith('neg:')) { const q = D.neg[t.slice(4)]; return top('', q.name, 'Характеристика ниже нуля') + `<p>${q.text}</p>`; } if (t.startsWith('ch:')) { const T = D.chars[t.slice(3)]; return top('', T.name, 'Характер: решает, какие вещи герой наденет') + `<p>${T.text}</p><p class="dim">Отказ можно уговорить или оплатить. Любимые вещи герой берёт с радостью.</p><p class="lore">«${T.refuse[0]}»</p>`; } const q = D.traits[t]; return q ? top('', q.name, { good: 'Хорошая черта', bad: 'Плохая черта', mixed: 'Черта с двумя сторонами' }[q.kind]) + `<p>${q.text}.</p>${q.say ? `<p class="lore">«${q.say[0]}»</p>` : ''}` : top('', 'Закалка') + '<p>Герой с плохими чертами получает взамен урон и здоровье. Один он силён, а вот соседей ему надо подбирать.</p>'; },
  spare(v) { // вещь ушла в кузню: что надеть на это время
    const [id, k, to] = v.split('|'), h = Game.hero(+id), l = h ? spare(h, k) : [];
    return top(Art.item(to), 'Что надеть пока', `${D.items[to].name} в кузне`) + `<div class="who">${l.slice(0, 6).map(i => `<button data-a="spare" data-v="${id}|${i}|${k}">${Art.item(i, 'sm')}<span>${D.items[i].name}<br>${plus(Game.gain(h, i, k))}</span></button>`).join('')}</div>`;
  },
  upg(v) { // улучшение вещи: что было, что станет, цена
    const [id, it] = v.split('|'), h = id && Game.hero(+id), d = D.items[it], u = D.upg(it); if (!d || !(h ? Game.at(h, it) : Game.has(it))) return null; if (!u) return top(Art.item(it, 'big'), d.name, 'Лучше уже не сделать') + sts(d) + perk(d);
    const n = D.items[u.to], pw = x => { const e = h.eq; h.eq = { ...e, [Game.at(h, it)]: x }; const v = Game.power(h); h.eq = e; return v; };
    return top(Art.item(it, 'big'), nm(u.to), h ? `Носит ${esc(h.name)}` : 'Лежит в рюкзаке') + `<table class="cmp"><tr><th></th><th>Было</th><th>Станет</th><th></th></tr>${cmp(d, n)}${h ? `<tr class="sum"><td>${ic('power')}Сила героя</td><td>${num(pw(it))}</td><td>${num(pw(u.to))}</td><td>${plus(pw(u.to) - pw(it))}</td></tr>` : ''}</table>${n.fxText ? n.fxText === d.fxText ? `<div class="card"><span class="perk">${n.fxText}</span><small>Не меняется на этом уровне</small></div>` : `<div class="card"><small>Свойство сейчас</small><span class="dim">${d.fxText}</span><small>Станет</small><span class="perk">${n.fxText}</span></div>` : ''}${need(u.mats)}${buyMats(u.mats, 'buyupg', v, ' и улучшить', u.coin)}${S().jobs.length >= Game.benches() ? '<small class="dim">Все верстаки заняты.</small>' : ''}${btn('improve', v, `Улучшить за ${money(u.coin)}, ${time(Game.upgTime(it) / Game.craftSpeed())}`, { cls: 'hot', dis: !Game.canUpg(it) })}${h ? '<small class="dim">Пока идёт работа, вещь в кузне. Потом вернётся владельцу.</small>' : ''}`;
  },
  kind(e) { // вид урона: кто из своих им бьёт, кому из встреченных он страшен
    const q = D.ess[e], s = S(), mine = s.heroes.filter(h => (Game.skillOf(h).els || []).includes(e)), met = Object.keys(D.enemies).filter(k => s.kills[k]), has = (k, w) => Game.soft(k)[w].some(([x, on]) => x === e && on), foes = w => met.filter(k => has(k, w)).map(k => `<button data-a="foe" data-v="${k}">${Art.foe(k, 'sm')}<span>${D.enemies[k].name}</span></button>`).join('');
    return top(Art.node(e, 'big'), q.name, 'Вид урона') + (q.lore ? `<p class="lore">${q.lore}</p>` : '') + `<h3>Кто из твоих им бьёт</h3><div class="who">${mine.map(h => `<button data-a="hero" data-v="${h.id}">${Art.face(h, 'sm')}<span>${esc(h.name)}</span></button>`).join('') || '<small>Пока никто</small>'}</div>${foes('weak') ? `<h3>Слабое место</h3><div class="need">${foes('weak')}</div>` : ''}${foes('hard') ? `<h3>Не берёт</h3><div class="need">${foes('hard')}</div>` : ''}`;
  },
  term(k) { const w = D.sky[k]; if (w) { const n = w.status, on = S().heroes.filter(h => { const c = Game.skillOf(h).c; return k === 'rain' ? c.chain >= .4 || c.shock >= .4 : c.burn >= .4 || c.mend || c.chill; }), rs = Object.values(D.react).filter(q => q.tag === D.status[n].tag); return top(Art.icon('s_' + n, w.col, '#fff', 'big'), w.name, 'Погода') + `<p>${D.terms[k][1]}</p><div class="card state" style="--c:${w.col}"><span><b>${D.status[n].name}</b><br>${D.status[n].text}</span></div>${rs.map(q => `<div class="card"><b style="color:${q.col}">${q.name}</b><span>${upc(q.text)}.</span></div>`).join('')}<h3>${k === 'rain' ? 'Кому дождь на руку' : 'Кто пригодится в жару'}</h3>${on.length ? `<div class="who">${on.map(h => `<button data-a="open" data-v="hero|${h.id}">${Art.face(h, 'sm')}<span>${esc(h.name)}<br><small>${Game.title(h)}</small></span></button>`).join('')}</div>` : `<p class="dim">Пока никому. ${k === 'rain' ? 'Нужен герой с Грозой.' : 'Нужны Огонь, Свет или Лёд.'}</p>`}`; } return top('', D.terms[k][0]) + `<p>${D.terms[k][1]}</p>`; },
  team(z) { // один экран: наверху места в отряде, внизу все герои, нажатие переносит туда и обратно
    const Z = D.zones[z], n = ui.picks.length, on = S().parties[z] && S().parties[z].ids.length, hs = ui.picks.map(Game.hero), md = h => Game.mood(h, Game.mates(h, ui.picks)), pow = hs.reduce((a, h) => a + Game.power(h) * (1 + md(h).v * .04), 0), talkers = Object.values(hs.flatMap(h => md(h).why.map(x => [h, x])).reduce((a, [h, x]) => { const g = a[x.text + x.n] ||= { hs: [], x, sum: 0 }; g.hs.push(h); g.sum += x.n; return a; }, {})).sort((a, b) => a.sum - b.sum);
    const f = (h, a) => { const w = Game.where(h.id), away = w && w !== z; return `<div class="fc"><button class="who2" data-a="open" data-v="hero|${h.id}" aria-label="${esc(h.name)}: открыть">${Art.face(h)}<b>${esc(h.name)}</b><small>${Game.title(h)}</small><span class="pw">${ic('power')}${num(Game.power(h))}</span>${a ? moodIc(Game.mood(h, Game.mates(h, ui.picks)).v) : ''}${h.tr.filter(t => D.traits[t].mood || D.traits[t].self || D.traits[t].ally || D.traits[t].size).map(t => `<small class="tr ${D.traits[t].kind}">${D.traits[t].name}</small>`).join('')}${away && !a ? `<small class="aw">${D.zones[w].name}</small>` : ''}</button><button class="b ${a ? '' : 'hot'}" data-a="pick" data-v="${h.id}" aria-label="${a ? 'Убрать' : 'Взять'}: ${esc(h.name)}">${a ? 'Убрать' : 'Взять'}</button></div>`; };
    const FK = [...new Set([...(Z.pool || []).map(x => x[0]), ...(Z.stages || []).flat(), Z.boss])].filter(k => k && S().kills[k]), hEl = h => Game.skillOf(h).els;
    const soft = FK.map(k => [k, Game.soft(k).weak.filter(x => x[1]).map(x => x[0])]).filter(x => x[1].length), softV = soft.length ? `<div class="card"><small>Слабости здешних врагов, которые ты уже нашёл</small>${soft.map(([k, l]) => `<span class="line">${Art.foe(k, 'sm')}<span class="row grow">${l.map(e => Art.node(e, 'sm')).join('')}</span><span class="faces">${hs.filter(h => hEl(h).some(e => l.includes(e))).map(h => Art.face(h, 'sm')).join('') || '<small>некому ударить</small>'}</span></span>`).join('')}</div>` : '';
    const cs = hs.map(h => [h, Game.skillOf(h).c, Game.laws(h)]), tagOf = c => Object.keys(D.carry).filter(k => c[k]).map(k => D.status[D.carry[k][0]].tag).concat(c.link ? ['bound'] : []), bonds = Object.values(D.react).map(q => { const a = cs.filter(x => tagOf(x[1]).includes(q.tag)).map(x => x[0]), b = cs.filter(x => q.by.some(k => (x[1][k] || 0) >= .4)).map(x => x[0]); return a.length && b.length ? [q.name, q.text, [...new Set([a[0], b.find(x => x !== a[0]) || b[0]])], q.col] : 0; }).filter(Boolean);
    { const eat = cs.filter(x => x[2].dotleech).map(x => x[0]), dots = cs.filter(x => x[1].burn || x[1].poison || x[1].bleed).map(x => x[0]); if (eat.length && dots.length) bonds.unshift(['Общий ужин', 'раны, яд и огонь от одного лечат другого', [...new Set([dots[0], eat.find(x => x !== dots[0]) || eat[0]])], '#ff5a70']); const g = cs.find(x => x[2].guard), hl = cs.find(x => x[1].mend && x !== g); if (g && hl) bonds.unshift(['Живой щит', 'один забирает чужие удары, другой его лечит', [g[0], hl[0]], '#ffe08a']); const mh = cs.find(x => x[2].healhit), md = cs.find(x => x[1].mend); if (mh && md) bonds.unshift(['Больная забота', 'лечение бьёт врагов', [...new Set([mh[0], md[0]])], '#cfe6ff']); }
    const pairs = bonds.filter(x => x[2].length > 1).slice(0, 5), bondV = pairs.length ? `<div class="card"><small>Связки отряда</small>${pairs.map(([n, t, l, c]) => `<span class="line"><span class="faces">${l.map(h => Art.face(h, 'sm')).join('')}</span><span class="grow"><b style="color:${c}">${n}.</b> ${t[0].toUpperCase() + t.slice(1)}</span></span>`).join('')}</div>` : '';
    const rest = S().heroes.filter(h => !ui.picks.includes(h.id)).sort((a, b) => Game.power(b) - Game.power(a));
    return top('', `Отряд: ${Z.name}`, '') + `<div class="team">${ui.picks.map(id => f(Game.hero(id), 1)).join('')}${Array.from({ length: Math.max(0, Game.psize(z) - n) }, () => '<div class="fc void">+</div>').join('')}</div>
    <div class="line"><span class="grow line">${ic('power')}<b>${num(pow)}</b></span>${btn('auto5', z, 'Подобрать лучших')}</div>${bondV}${softV}${talkers.length ? `<div class="card">${talkers.slice(0, 6).map(({ hs, x }) => `<span class="line"><span class="faces">${hs.map(h => Art.face(h, 'sm')).join('')}</span><span class="grow">${esc(x.text)}${x.line ? `<br><small>«${esc(x.line)}»</small>` : ''}</span>${plus(x.n)}</span>`).join('')}</div>` : ''}${rest.length ? `<h3>В замке и в других землях</h3>${n >= Game.psize(z) ? '<small>Отряд полон. Чтобы взять другого, сначала убери кого-нибудь.</small>' : ''}<div class="team">${rest.map(h => f(h, 0)).join('')}</div>` : ''}
    <div class="line"><small class="grow">${S().heroes.length >= Game.slots() ? 'В гильдии нет места' : `В таверне ждут: ${S().tavern.length}`}</small>${btn('go', 'heroes|tavern', 'В таверну')}</div>
    <div class="foot">${n || !on ? btn('send', z, on ? 'Готово' : 'В поход', { cls: 'hot', dis: !n }) : btn('recall', z, 'Вернуть отряд домой', { cls: 'hot' })}</div>`;
  },
  letter(z) { return top('', z === 'end' ? 'Письмо Агнии' : 'Письмо смотрителя', z === 'end' ? '' : D.zones[z].name) + `<p class="lore" style="font-style:normal;font-size:18px;color:#fbeef4">${z === 'end' ? D.epilogue : D.zones[z].letter}</p>${ui.first ? '<p>Герои дерутся сами. Ты забираешь добычу, одеваешь их и решаешь, кем им стать. Нажми на героя, чтобы увидеть его класс и умение. Скоро подойдут и другие. Полоса «Что дальше» подскажет следующий шаг.</p>' : ''}${btn('back', '', ui.first ? 'Зажечь фонарь' : 'Сложить письмо', { cls: 'hot' })}`; },
  away() { const r = ui.away; return top('', 'Пока тебя не было', time(r.sec)) + `<p>Пройдено волн: <b>${num(r.waves)}</b></p><p>Новых уровней: <b>${r.lv}</b></p><p>Сделано вещей: <b>${r.crafts}</b></p>${r.zone ? '<p>Открыта новая земля. Письмо ждёт в книге.</p>' : ''}<small>Гильдия работает без тебя до ${Game.awayCap() / 3600} часов подряд.</small>${btn('collectaway', '', 'Забрать добычу', { cls: 'hot' })}`; },
  place(v) { const [id, own] = v.split('|'), q = D.places[id], d = D.items[q.loot]; return top(Art.foe(q.boss, 'big'), q.name, 'Тайное место пройдено') + `<p>${q.win}</p>${+own ? `<p>Вещь отсюда у тебя уже есть, поэтому ${money(480)}</p>` : `<button class="card ${rc(q.loot)}" data-a="item" data-v="${q.loot}"><span class="line">${Art.item(q.loot, 'big')}<span class="grow"><b>${nm(q.loot)}</b><br><small>Ждёт в добыче отряда. Больше нигде не найти.</small></span></span></button>`}`; },
  settings() {
    const s = S(); return top('', 'Меню') + `<label>Музыка<input type="range" id="v-music" min="0" max="1" step=".05" value="${s.opt.music}"></label><label>Звуки<input type="range" id="v-sfx" min="0" max="1" step=".05" value="${s.opt.sfx}"></label>
    <h3>Истории в пути</h3>${seg('tales', [['1', 'Показывать'], ['0', 'Не надо']], String(s.opt.tales ?? 1))}
    <h3>Сохранение</h3><small>${ui.stored ? 'Игра сохраняется сама в этом браузере, рядом лежит запасная копия. Чтобы перейти на другое устройство, скопируй код.' : 'Браузер не даёт сохранять. Скопируй код, чтобы не потерять игру.'}</small><textarea id="code" aria-label="Код сохранения" spellcheck="false"></textarea><div class="btns">${btn('export', '', 'Скопировать код')}<button data-a="import" data-v="">Загрузить из кода</button>${btn('bak', '', 'Запасная копия')}</div><div class="btns"><button data-a="reset" data-v="">Начать заново</button></div><small id="note" role="status"></small><small>Графика: авторы Dungeon Crawl Stone Soup и ansimuz, лицензия CC0.</small>`;
  },
};
const STILL = ['settings', 'rename', 'letter', 'away', 'newcls', 'thanks']; // эти окна не перерисовываются сами

// ---------- вывод ----------
const cache = {}, skels = {};
// Таймеры и полоски идут каждую секунду: правим их на месте, а не собираем заново всю страницу с картинками.
const TM = /\d+ ч \d+ мин|\d+ мин \d+ с|\d+ с(?![а-яёa-z0-9])/g, BW = /<b style="width:([\d.e-]+)%"><\/b>/g;
const skel = h => h.replace(BW, '<b></b>').replace(/>[^<]+/g, m => m.replace(TM, '\u0002'));
function live(e, html) {
  const ws = [...html.matchAll(BW)].map(m => m[1]), bs = e.querySelectorAll('.bar > b'), ts = []; html.replace(/>[^<]+/g, m => { const x = m.match(TM); if (x) ts.push(...x); return m; });
  const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), ns = []; let n = 0; while (w.nextNode()) { const c = w.currentNode.data.match(TM); if (c) { ns.push(w.currentNode); n += c.length; } }
  if (bs.length !== ws.length || n !== ts.length) return false;
  bs.forEach((b, i) => { const v = ws[i] + '%'; if (b.style.width !== v) b.style.width = v; });
  let i = 0; for (const t of ns) { const v = t.data.replace(TM, () => ts[i++]); if (v !== t.data) t.data = v; }
  return true;
}

// слова в описаниях, которые ведут к своему объяснению
const GL = [['оглуш[а-яё]*', 'open', 'state|stun'], ['безмолви[а-яё]*|немот[а-яё]*', 'open', 'state|silence'], ['провокаци[а-яё]*|провоцир[а-яё]*', 'open', 'state|taunt'], ['яд(?:а|у|ом|е|ы|ов|ами)?|ядовит[а-яё]*|трав(?:ит|ят|ить)|отравл[а-яё]*', 'open', 'state|poison'], ['горени[а-яё]*|поджига[а-яё]*|гор(?:ит|ят)', 'open', 'state|burn'], ['кровотечени[а-яё]*|ран(?:а|ы|у|ой|ам|ами|ах|ит|ят)', 'open', 'state|bleed'], ['холод[а-яё]*|заморажива[а-яё]*|заморож[а-яё]*', 'open', 'state|chill'], ['заряд[а-яё]*|заряжа[а-яё]*', 'open', 'state|shock'], ['притяжени[а-яё]*|стягива[а-яё]*|стянут[а-яё]*', 'open', 'state|held'], ['сковыва[а-яё]*|скован[а-яё]*|оков[а-яё]*', 'open', 'state|link'], ['невидим[а-яё]*', 'open', 'state|veil'], ['отсрочк[а-яё]*', 'open', 'state|late'], ['слепот[а-яё]*|слеп(?:ит|ят)', 'open', 'state|fog'], ['щит(?:а|у|ом|е|ы|ов|ами|ах)?(?! не носит)', 'open', 'state|ward'], ['метк[а-яё]*|мет(?:ит|ят)|мечен[а-яё]*', 'open', 'state|mark'], ['слабост[а-яё]*|ослабля[а-яё]*|ослаблен[а-яё]*', 'open', 'state|weak'], ['уз(?:ы|ами|ах)|оплета[а-яё]*', 'open', 'state|root'], ['морок[а-яё]*|мороч[а-яё]*|замороч[а-яё]*', 'open', 'state|charm'], ['мокр[а-яё]*', 'open', 'state|wet'], ['увядани[а-яё]*', 'open', 'state|wither'], ['засух[а-яё]*', 'open', 'state|dry'],
  ['крит(?:а|у|ом|ы|ов)?|критическ[а-яё]*', 'term', 'crit'], ['уклон[а-яё]*', 'term', 'dodge'], ['ман(?:а|ы|у|ой|е)', 'term', 'mana'], ['здоровь[а-яё]*', 'term', 'hp'], ['брон(?:я|и|ю|ей|е)', 'term', 'def'], ['стойкост[а-яё]*', 'term', 'mdef'], ['ловкост[а-яё]*', 'term', 'dex'], ['интеллект[а-яё]*', 'term', 'int'], ['телосложени[а-яё]*', 'term', 'con'], ['тьм[а-яё]*', 'term', 'dark'], ['лечени[а-яё]*|леч(?:ит|ат|ится|атся)', 'term', 'heal'], ['восстановлени[а-яё]*', 'term', 'regen'], ['урон(?:а|у|ом|е)?', 'term', 'atk'], ['лета(?:ет|ют|ющ[а-яё]*)', 'term', 'fly'], ['дожд[а-яё]*', 'term', 'rain'], ['жар(?:а|ы|у|е|ой)', 'term', 'heat'],
  ['огон[ьяю]|огн(?:я|ю|ём|е)', 'open', 'kind|fire'], ['молни[а-яё]*', 'open', 'kind|storm'], ['лёд|льд[а-яё]*', 'open', 'kind|ice']];
const GLR = new RegExp('(?<![а-яёА-ЯЁ])(?:' + GL.map(g => '(' + g[0] + ')').join('|') + ')(?![а-яёА-ЯЁ])', 'giu');
function gloss(root) {
  const top = ui.stack[ui.stack.length - 1], self = top ? top.join('|') : '';
  root.querySelectorAll('p, .perk, .pas, .tell span, .card span, .card small').forEach(el => {
    if (el.closest('button, [data-a], .said, .lore, .tale')) return; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), ns = [], seen = new Set(); while (w.nextNode()) ns.push(w.currentNode);
    for (const n of ns) {
      if (n.parentElement.closest('button, [data-a], b, h2, h3, .rn')) continue; const t = n.nodeValue; let m, last = 0, f = null; GLR.lastIndex = 0;
      while ((m = GLR.exec(t))) { const g = GL[m.findIndex((x, j) => j && x != null) - 1], key = g[1] + '|' + g[2]; if (seen.has(key) || key === 'open|' + self || key === self) continue; seen.add(key); f = f || document.createDocumentFragment(); f.append(t.slice(last, m.index)); const sp = document.createElement('span'); sp.className = 'lk gl'; sp.dataset.a = g[1]; sp.dataset.v = g[2]; sp.tabIndex = 0; sp.setAttribute('role', 'button'); sp.textContent = m[0]; f.append(sp); last = m.index + m[0].length; }
      if (f) { f.append(t.slice(last)); n.replaceWith(f); }
    }
  });
}
function put(id, html, force) {
  if (cache[id] === html && !force) return; const e = $(id), sk = skel(html); if (!force && skels[id] === sk && live(e, html)) { cache[id] = html; return; } skels[id] = sk; const f = document.activeElement, key = f && e.contains(f) && f.dataset.a ? [f.dataset.a, f.dataset.v] : null, scr = [...e.querySelectorAll('.seg,.strip')].map(x => x.scrollLeft);
  cache[id] = html; e.innerHTML = html; if (id === 'box' || id === 'panel') gloss(e); e.querySelectorAll('.seg,.strip').forEach((x, i) => x.scrollLeft = scr[i] || 0);
  if (key) { const b = [...e.querySelectorAll('button')].find(b => b.dataset.a === key[0] && b.dataset.v === key[1]); if (b) b.focus({ preventScroll: true }); }
}
const TABS = [['field', 'Поход', 'tent'], ['heroes', 'Герои', 'hero'], ['forge', 'Кузня', 'anvil'], ['stash', 'Рынок', 'bag'], ['guild', 'Гильдия', 'map']];
function draw() {
  const s = S(); if (wide.matches && ui.tab === 'field') ui.tab = 'heroes';
  const un = letters().length > (s.readL || 0), dots = { field: ui.tab !== 'field' && Object.values(s.parties).some(p => p.phase === 'event' && !p.tale.res), heroes: s.heroes.some(h => better(h).length), stash: Game.used() >= Game.invCap() || Game.claimable().some(q => q.pay || q.foe) || readyOrders() || s.shop && !s.shop.seen && Game.gate('shop'), guild: Game.gate('quests') && Game.claimable().some(q => !q.pay && !q.foe) };
  document.querySelector('main').dataset.t = ui.tab; { const p = s.parties[ui.zone]; document.querySelector('main').dataset.ev = p && p.phase === 'event' && p.tale ? 'on' : ''; }
  put('coin', money(s.coin)); $('book').className = un ? 'dot' : ''; put('zones', zonesBar());
  put('tabs', TABS.map(([k, t, i]) => `<button data-a="tab" data-v="${k}" class="${dots[k] ? 'dot' : ''}" ${ui.tab === k ? 'aria-current="page"' : ''}>${Art.icon(i, ui.tab === k ? '#a8501c' : '#775d4c', ui.tab === k ? '#ffc48f' : '#c5b3a1')}${t}</button>`).join(''));
  if (wide.matches || ui.tab === 'field') put('info', fieldInfo());
  { const p = s.parties[ui.zone], b = $('talebar'); if (b && p && p.tale) b.style.width = Math.max(0, p.tale.end / 75 * 100) + '%'; }
  if (ui.tab !== 'field') put('panel', V[ui.tab]());
  doneCard();
  Sound.setMood(ui.tab === 'field' || (wide.matches && ui.tab === 'heroes') ? ui.zone : 'hall');
}
function doneCard() { // готовая вещь: сразу видно, кому её отдать
  while (ui.done.length && !Game.has(ui.done[0])) ui.done.shift(); const it = ui.done[0];
  const o = it && ui.owner[it] && Game.hero(ui.owner[it]);
  $('done').hidden = !it; if (it) put('done', `<div class="line">${il(it, 1)}<div class="grow"><small>${o ? 'Улучшение готово' : 'Готово'}</small><br><b>${nml(it)}</b> <small>${D.rarity[D.rar(it)][0].toLowerCase()}</small></div>${btn('later', '', 'В рюкзак')}</div>${o && Game.fits(o, it) ? `<div class="who"><button data-a="wear" data-v="${o.id}|${it}">${Art.face(o, 'sm')}<span>${esc(o.name)}<br>Надеть обратно</span></button></div>` : whoWears(it, null, 3, 1)}`);
}
function modal(force) {
  const t = ui.stack[ui.stack.length - 1], d = $('dlg'); if (!t) { if (d.open) d.close(); return; }
  if (!force && STILL.includes(t[0])) return;
  const h = M[t[0]](t[1]); if (!h) { ui.stack.pop(); return modal(true); }
  put('box', h + (t[0] === 'letter' || t[0] === 'away' ? '' : btn('back', '', ui.stack.length > 1 ? 'Назад' : 'Закрыть')), force);
  d.className = t[0] === 'slotel' ? 'broad' : ''; if (!d.open) d.showModal();
}
function open(k, v) { const t = ui.stack[ui.stack.length - 1]; if (t && t[0] === k && t[1] === v) return; ui.stack.push([k, v]); ui.arm = null; modal(true); $('dlg').scrollTop = 0; }
function back() { const t = ui.stack.pop(); if (t && t[0] === 'letter') { ui.first = false; S().readL = letters().length; } modal(true); $('dlg').scrollTop = 0; }
let armT;
function note(T) { const e = document.createElement('div'); e.className = 'news'; e.innerHTML = `<button class="link" data-a="${T[2]}" data-v="${T[3]}"><b>${T[0]}</b><small>${T[1]}</small></button>`; $('toasts').querySelectorAll('.news').forEach(x => x.remove()); $('toasts').prepend(e); setTimeout(() => e.remove(), 9000); Sound.fx('unlock'); }
function toast(html, sound) { const e = document.createElement('div'); e.innerHTML = html; $('toasts').append(e); while ($('toasts').querySelectorAll('div:not(.news)').length > 3) $('toasts').querySelector('div:not(.news)').remove(); setTimeout(() => e.remove(), 2600); if (sound) Sound.fx(sound); }

// ---------- действия ----------
// кто из существ сейчас при герое: значок на его портрете под полем
function petBadge(h, u) { const l = u && u.hp > 0 ? (u.mob || []).filter(m => m.hpm) : []; if (!l.length) return ''; const c = {}; for (const m of l) c[m.k] = (c[m.k] || 0) + 1; return `<i class="pets">${Object.keys(c).slice(0, 2).map(k => (k === 'm_twin' ? Art.face(h, 'pt tw') : Art.tale('e' + (D.mobPic[k] || k), 'pt')) + (c[k] > 1 ? c[k] : '')).join('')}</i>`; }
function goZone(z) { ui.zone = z; Scene.show(z); }
function sendTeam(z, ids) { Game.send(z, ids); S().teams[z] = ids.slice(); goZone(z); if (!wide.matches) ui.tab = 'field'; }
function collected(r) { const n = Object.values(r.got).reduce((a, b) => a + b, 0); if (n || r.coin) toast(`Забрано вещей: ${num(n)}, деньги: ${money(r.coin)}`, 'coin'); if (r.left) toast('Склад полон, часть добычи осталась в сундуке', 'no'); }
const one = (l, not) => { const q = l.filter(x => x !== not); return q[Math.floor(Math.random() * q.length)] || l[0]; };
const talk = (id, line) => { const h = Game.hero(id); ui.say = { id, line: h && Game.mute(h) ? D.grunt(line.length + id) : line, t: Date.now() + 5000 }; };
const toHero = h => { ui.stack = []; ui.hero = h.id; if (ui.tab !== 'heroes') A.tab('heroes'); };
function refuse(h, it) { toHero(h); ui.whim = { id: h.id, it, line: Game.mute(h) ? D.grunt(h.id + it.length) : one(Game.temper(h).refuse) }; ui.sel = it; Sound.fx('no'); $('panel').scrollTop = 0; }
function wear(id, it, to) {
  const h = Game.hero(id), d = D.items[it]; if (!h || !Game.has(it)) return; to = to || (ui.hero === id && ui.bag.length === 1 ? ui.bag : '');
  if (!Game.fits(h, it)) { talk(id, d.slot === 'h' && h.tr.includes('magpie') ? one(D.traits.magpie.say) : one(D.wrong[d.slot] || D.wrong.a)); toHero(h); return Sound.fx('no'); }
  if (Game.whim(h, it)) return refuse(h, it);
  { const k = Game.spot(h, it, to); if (Game.stuck(h, k)) { toast(`${D.items[h.eq[k]].name}: проклятую вещь не снять`, 'no'); return; } }
  if (Game.cursed(it) && ui.okCurse !== id + '|' + it) return open('curse', id + '|' + it); ui.okCurse = '';
  Game.equip(h, it, 0, to); ui.whim = null; ui.sel = ''; if (ui.done[0] === it) ui.done.shift(); Sound.fx('craft');
  if (Game.loves(h, it)) talk(id, one(Game.temper(h).glad)); if (ui.tab !== 'heroes') toast(`${Art.face(h, 'sm')}${esc(h.name)}: ${D.items[it].name}`); else ui.hero = id;
}
const A = {
  pickcls(v) { if (!Game.pickClass(v)) return Sound.fx('no'); Sound.fx('unlock'); toast(`${Art.face({ cls: v, ln: D.jobs[v].line, f: 0, laws: [] }, 'sm')}${D.jobs[v].name} ждёт в таверне`, 'unlock'); },
  picknode(v) { const [id, k] = v.split('|'); if (!Game.learnNode(+id, k)) return Sound.fx('no'); Sound.fx('unlock'); ui.stack = []; Scene.show(ui.zone); toast(`${Art.node(k, 'sm')}${esc(Game.hero(+id).name)}: ${D.nodes[k].name}`); draw(); },
  go2(v) { const [t, m] = v.split('|'); ui.stack = []; ui.tab = t; ui.fm = m; }, qn(v) { ui.qn = +v; }, fz(v) { ui.fz = v; },
  bagsel(v) { const i = +v; ui.use = ui.use && ui.use.z === ui.zone && ui.use.i === i ? null : { z: ui.zone, i }; if (ui.use) $('scene').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },
  tobag(z) { goZone(z); A.tab('field'); },
  resize(v) { const [it, z] = v.split('|'); if (Game.resize(it, z)) { Sound.fx('craft'); ui.stack.pop(); open('item', D.resized(it, z)); } else Sound.fx('no'); },
  bagout(v) { Game.bagTake(ui.zone, +v); ui.use = null; },
  bagput(v) { const [i, it] = v.split('|'); Game.bagPut(ui.zone, +i, it); ui.use = null; back(); },
  sworn(v) { const [id, k] = v.split('|'); Game.setSworn(+id, k); },
  giveup(v) { if (Game.surrender(v)) { Scene.show(ui.zone); draw(); } },
  tab(v) { ui.stack = []; ui.tab = v; if (v === 'book') { ui.book = letters().length > (S().readL || 0) ? 'let' : ''; S().readL = letters().length; } draw(); $(v === 'field' ? 'field' : 'panel').scrollTop = 0; },
  go(v) { const [t, q] = v.split('|'); ui[t === 'stash' ? 'market' : t] = q; A.tab(t); }, market(v) { ui.market = v; }, zone(v) { ui.stack = []; goZone(v); }, book(v) { ui.stack = []; ui.tab = 'book'; ui.book = v; draw(); $('panel').scrollTop = 0; }, fslot(v) { ui.slot = v; }, slot(v) { const h = curHero(), d = ui.sel && D.items[ui.sel]; if (d && d.slot === Game.kind(h, v) && Game.fits(h, d.id)) return wear(h.id, d.id, v); ui.bag = ui.bag === v ? 'all' : v; ui.sel = ''; }, bag(v) { ui.bag = v; ui.sel = ''; }, sel(v) { ui.sel = ui.sel === v ? '' : v; }, guild(v) { ui.guild = v; }, fall() { ui.fall = !ui.fall; }, ht(v) { ui.ht = v; }, speed() { S().speed = { 1: 2, 2: 4, 4: 1 }[S().speed]; },
  node(v) { ui.node = v; if (ui.tab !== 'guild' || ui.guild !== 'map') { ui.guild = 'map'; A.tab('guild'); } }, poke(v) { const h = Game.hero(+v), z = Game.where(h.id), l = z ? Game.mood(h, Game.mates(h, S().parties[z].ids)).why.map(x => x.line).filter(Boolean) : []; talk(h.id, one([...Game.temper(h).idle, ...l])); },
  persuade(v) { const w = ui.whim, h = w && Game.hero(w.id); if (!h) return; if (Game.persuade(h, w.it, +v)) { ui.whim = null; if (Game.equip(h, w.it)) { Sound.fx(v ? 'coin' : 'craft'); talk(h.id, v ? 'Ну, за такие деньги…' : 'Ладно. Но только ради тебя.'); } } else { w.line = Game.mute(h) ? D.grunt(h.id + Date.now() % 9) : one(Game.temper(h).refuse, w.line); Sound.fx('no'); } }, nope() { ui.whim = null; },
  later() { ui.done.shift(); }, tostash(v) { ui.stack = []; ui.market = 'stash'; ui.stash.many = 0; ui.stash.pick = {}; ui.stash.f = 'all'; ui.stash.cur = v; A.tab('stash'); }, claim(v) { const q = Game.claim(v); if (!q) return; Sound.fx('unlock'); open('thanks', q.id); },
  auto5(v) { ui.picks = Game.bestTeam(v); }, fm(v) { ui.fm = v; }, trait: v => open('trait', v),
  improve(v) { const [id, it] = v.split('|'), h = id && Game.hero(+id), sl = h ? Game.at(h, it) : '', to = Game.improve(it, h); if (!to) return Sound.fx('no'); Sound.fx('craft'); if (ui.sel === it) ui.sel = ''; toast(`${Art.item(to, 'sm')}${D.items[to].name}: работа началась`, 'craft'); back(); if (h && spare(h, sl).length) open('spare', h.id + '|' + sl + '|' + to); },
  spare(v) { const [id, it, k] = v.split('|'); ui.stack = ui.stack.filter(t => t[0] !== 'spare'); modal(true); wear(+id, it, k); },
  
  buycraft(v) { if (Game.buyMats(D.items[v].rec)) A.craft(v); else Sound.fx('no'); }, buyupg(v) { const it = v.split('|')[1], u = D.upg(it); if (u && Game.buyMats(u.mats, u.coin)) A.improve(v); else Sound.fx('no'); },

  trick(v) { const [id, ...t] = v.split('|'); if (Game.learnTrick(+id, t[0])) { Sound.fx('promo'); toast(`${esc(Game.hero(+id).name)} теперь умеет «${Game.trickOf(t[0]).name}»`); } else Sound.fx('no'); },
  sf(v) { ui.stash.f = v; }, many(v) { ui.stash.many = +v; ui.stash.pick = {}; ui.stash.cur = ''; }, stash(v) { const t = ui.stash; if (!t.many) { t.cur = t.cur === v ? '' : v; return; } if (D.items[v].quest) return toast('Такое не продают', 'no'); if (v in t.pick) delete t.pick[v]; else t.pick[v] = S().inv[v]; },
  sale() { open('sale'); }, keepit(v) { const k = S().keep; if (k[v]) delete k[v]; else k[v] = 1; }, keepall(v) { for (const [i] of junk()) if (v) S().keep[i] = 1; else delete S().keep[i]; },
  sellall() { let c = 0, n = 0; for (const [i, k] of junk()) if (!S().keep[i]) { c += Game.sell(i, k); n += k; } back(); toast(c ? `На прилавок: ${money(c)}` : 'Прилавок занят', c ? 'coin' : ''); },
  sellpick() { const t = ui.stash; let c = 0, n = 0; for (const i in t.pick) { const k = Math.min(t.pick[i], Game.has(i)); n += k; c += Game.sell(i, k); } t.many = 0; t.pick = {}; toast(c ? `На прилавок: ${money(c)}` : 'Прилавок занят', c ? 'coin' : ''); },
  open(v) { const i = v.indexOf('|'); if (v.startsWith('hero|')) ui.ht = 'main'; i < 0 ? open(v) : open(v.slice(0, i), v.slice(i + 1)); }, back,
  heroes(v) { ui.heroes = v; }, hero(v) { ui.stack = []; ui.heroes = 'mine'; ui.hero = +v; ui.whim = null; ui.sel = ui.tab === 'heroes' ? ui.sel : ''; if (ui.tab !== 'heroes') { ui.bag = 'all'; A.tab('heroes'); } }, item: v => open('item', v), foe: v => open('foe', v), cls: v => open('cls', v), term: v => open('term', v),
  tale(v) { const r = Game.choose(ui.zone, +v); if (r) { Sound.fx(r.ok ? r.got.some(x => ['item', 'el', 'up'].includes(x[0])) ? 'unlock' : r.got.some(x => x[0] === 'heal') ? 'heal' : 'coin' : 'lose'); draw(); $('info').scrollTop = 0; } }, showoff(v) { const z = Game.where(+v); if (!z) return; ui.stack = []; goZone(z); A.tab(wide.matches ? 'heroes' : 'field'); Game.charge(+v); }, talego() { Game.go(ui.zone); draw(); },
  tales(v) { S().opt.tales = +v; draw(); }, collect(v) { collected(Game.collect(v || undefined)); }, collectaway() { back(); collected(Game.collect()); },
  team(v) { ui.picks = (S().parties[v] ? S().parties[v].ids : []).slice(); if (!ui.picks.length) ui.picks = S().heroes.filter(h => !Game.where(h.id)).slice(0, Game.psize(v)).map(h => h.id); open('team', v); },
  pick(v) { const i = ui.picks.indexOf(+v), z = ui.stack[ui.stack.length - 1][1]; if (i >= 0) ui.picks.splice(i, 1); else if (ui.picks.length < Game.psize(z)) ui.picks.push(+v); else toast('Отряд полон, сначала убери кого-нибудь', 'no'); },
  send(v) { ui.stack = []; sendTeam(v, ui.picks); }, again(v) { sendTeam(v, S().teams[v].filter(Game.hero)); }, againkit(v) { const n = Game.kitLoad(v); sendTeam(v, S().teams[v].filter(Game.hero)); if (n) toast(`Вещей надето: ${n}`, 'craft'); }, recall(v) { ui.stack = []; Game.recall(v); Scene.show(ui.zone); },
  lock() { S().lock = !S().lock; }, hire(v) { const h = Game.recruit(+v); if (!h) return Sound.fx('no'); Sound.fx('coin'); const z = Game.join(h.id); if (z) Scene.show(ui.zone); toast(z ? `${esc(h.name)} уже в отряде: ${D.zones[z].name}` : `${esc(h.name)} теперь в гильдии`, 'level'); }, up(v) { if (Game.upgrade(v)) toast(`${D.up[v].name}: стройка началась, ${time(Game.building(v).left)}`, 'craft'); else Sound.fx('no'); },
  craft(v) { const n = Game.queues().includes(ui.qn) ? ui.qn : 1; if (Game.craft(v, n)) toast(`${D.items[v].name}: ${n === 1 ? 'работа началась' : n ? `делаем ${n} подряд` : 'делаем, пока есть материалы'}`, 'craft'); }, cancel(v) { Game.cancel(+v); },
  sell(v) { const [i, n] = v.split('|'), c = Game.sell(i, +n); toast(c ? `На прилавок: ${money(c)}` : 'Прилавок занят', c ? 'coin' : ''); }, unsell(v) { Game.unsell(+v); }, trash(v) { Game.take(v, Game.has(v)); }, scrap(v) { const d = D.items[v]; if (Game.scrap(v)) toast(`Разобрано: ${d.name}`, 'craft'); }, auction(v) { const c = Game.auction(v); if (c) toast(`С аукциона: ${money(c)}`, 'coin'); }, swapset(v) { if (Game.swapSet(Game.hero(+v))) Sound.fx('click'); else toast('Проклятая вещь не даёт переодеться', 'no'); },
  auto(v) { const [i, n] = v.split('|'); if (n === 'off') delete S().auto[i]; else { S().auto[i] = +n; Game.autosell(); } },
  deliver(v) { const who = D.orderTale(S().orders[+v])[0], c = Game.deliver(+v); if (c) toast(`<span>${who}: «${one(D.sayThanks)}» ${money(c)}</span>`, 'coin'); }, swap(v) { Game.swapOrder(+v); },
  best(v) { const h = Game.hero(+v), r = Game.equipBest(h); if (r.no.length) refuse(h, r.no[0]); if (r.n) toast(`Сменили вещей: ${r.n}`, 'craft'); else if (!r.no.length) toast('Лучше в рюкзаке ничего нет', 'no'); },
  wear(v) { const [id, it] = v.split('|'); wear(+id, it); }, off(v) { const [id, k] = v.split('|'), h = Game.hero(+id); if (Game.stuck(h, k)) return open('curse', id + '||' + k); Game.unequip(h, k); Sound.fx('click'); },
  wearc(v) { const [id, it] = v.split('|'); ui.okCurse = v; modal(false); ui.stack = []; wear(+id, it); }, uncurse(v) { const [id, k] = v.split('|'); if (Game.uncurse(Game.hero(+id), k)) { Sound.fx('unlock'); toast('Проклятие снято навсегда', 'unlock'); back(); } else Sound.fx('no'); },
  buyreset() { if (Game.buyReset()) { Sound.fx('coin'); toast(`${Art.item('reset', 'sm')}${D.items.reset.name}: на складе`, 'unlock'); } else Sound.fx('no'); },
  usereset(v) { const h = Game.hero(+v); if (Game.useReset(+v)) { Sound.fx('unlock'); Scene.show(ui.zone); toast(`${esc(h.name)}: ступени выбираются заново`, 'unlock'); } else Sound.fx('no'); },
  shopbuy(v) { if (Game.shopBuy(+v)) Sound.fx('coin'); else { Sound.fx('no'); toast(Game.used() >= Game.invCap() ? 'Склад полон' : 'Не хватает'); } },
  aim(v) { const [id, k] = v.split('|'), h = Game.hero(+id); h.aim = k; Game.refresh(h); },
  dismiss(v) { if (!Game.dismiss(+v)) return Sound.fx('no'); Sound.fx('coin'); ui.stack = []; modal(); Scene.show(ui.zone); },
  rename(v) { const n = $('name').value.trim().slice(0, 16); if (n) { const h = Game.hero(+v); h.name = n; Game.refresh(h); } back(); },
  async export() { const c = $('code'); c.value = btoa(unescape(encodeURIComponent(Game.save()))); c.select(); try { await navigator.clipboard.writeText(c.value); $('note').textContent = 'Код скопирован.'; } catch (e) { $('note').textContent = 'Код в поле выше, скопируй его вручную.'; } },
  import() { const t = $('code').value.trim(); if (!t) { $('note').textContent = 'Сначала вставь код в поле.'; return; } if (!twice('import', 'Текущая игра заменится. Нажми ещё раз.')) return; try { store(BAK, Game.save()); restore(decodeURIComponent(escape(atob(t)))); $('note').textContent = 'Игра загружена. Прежняя лежит в запасной копии.'; } catch (e) { $('note').textContent = 'Код не читается. Текущая игра цела.'; } },
  bak() { let t; try { t = localStorage.getItem(BAK); } catch (e) {} if (!t) { $('note').textContent = 'Запасной копии пока нет.'; return; } if (!twice('bak', 'Игра вернётся к запасной копии. Нажми ещё раз.')) return; try { restore(t); $('note').textContent = 'Запасная копия загружена.'; } catch (e) { $('note').textContent = 'Копия повреждена. Текущая игра цела.'; } },
  reset() { if (!twice('reset', 'Весь прогресс уйдёт в запасную копию. Нажми ещё раз.')) return; store(BAK, Game.save()); newGame(); },
};
let once = null;
function twice(k, t) { if (once === k) { once = null; return true; } once = k; $('note').textContent = t; setTimeout(() => { if (once === k) once = null; }, 5000); return false; }
function restore(txt) { Game.load(txt); ui.zone = S().zones[ui.zone] ? ui.zone : 'forest'; Scene.show(ui.zone); Sound.levels(); save(); }

document.addEventListener('click', e => {
  Sound.start(); const b = e.target.closest('[data-a]') || e.target.closest('button'); if (e.target === $('dlg')) { ui.stack.length > 1 ? back() : (ui.stack.length = 1, back()); return draw(); }
  if (!b || b.disabled || !b.dataset.a) return; const id = b.dataset.a + ':' + b.dataset.v;
  if ('ask' in b.dataset && ui.arm !== id) { ui.arm = id; clearTimeout(armT); armT = setTimeout(() => { ui.arm = null; refresh(); }, 3000); Sound.fx('click'); return refresh(); }
  ui.arm = null; Sound.fx('click'); A[b.dataset.a](b.dataset.v); if (Game.s) refresh();
});
// расходник выбран: подсвеченный персонаж по клику его получает. Клик мимо ничего не открывает и выбор не сбивает
const aiming = () => ui.use && ui.use.z === ui.zone && !ui.stack.length;
Scene.setAim(() => Game.s && aiming() ? Game.bagTargets(ui.zone, ui.use.i) : []);
$('scene').addEventListener('click', e => {
  if (aiming() && Scene.aiming) { const v = Scene.target(e.clientX, e.clientY), ok = v && Game.useBag(ui.zone, ui.use.i, v.side ? { foe: v.u } : { hero: v.id }); Sound.fx(ok ? 'unlock' : 'no'); if (ok) ui.use = null; refresh(); return; }
  const t = Scene.hit(e.clientX, e.clientY); if (!t) return; Sound.fx('click'); A.open(t.pet ? 'pet|' + t.pet : t.hero ? 'hero|' + t.hero : t.skill ? 'skill|' + t.skill : 'foe|' + t.foe); refresh(); });
$('scene').addEventListener('pointermove', e => { $('scene').style.cursor = (Scene.aiming ? Scene.target(e.clientX, e.clientY) : Scene.hit(e.clientX, e.clientY)) ? 'pointer' : ''; });
document.addEventListener('input', e => { if (e.target.id.startsWith('v-')) { S().opt[e.target.id.slice(2)] = +e.target.value; Sound.levels(); } });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'name') document.querySelector('[data-a=rename]').click(); });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('lk')) { e.preventDefault(); e.target.click(); } });
$('dlg').addEventListener('cancel', e => { e.preventDefault(); back(); draw(); });
let held = false; addEventListener('pointerdown', () => held = true, true); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => setTimeout(() => held = false, 60), true);
// перетаскивание вещей мышью: на место, на героя или обратно в рюкзак
let drag = null; const target = e => e.target.closest && e.target.closest('[data-drop]');
document.addEventListener('dragstart', e => { const b = e.target.closest('.cell[draggable]'); if (!b) return; drag = b.dataset.v; e.dataTransfer.setData('text/plain', drag); e.dataTransfer.effectAllowed = 'move'; const d = D.items[drag]; document.querySelectorAll(`[data-slot="${d.slot}"]`).forEach(x => x.classList.add('aim')); });
document.addEventListener('dragover', e => { if (drag && target(e)) e.preventDefault(); });
document.addEventListener('drop', e => { const t = target(e); if (!drag || !t) return; e.preventDefault(); const it = drag; drag = null; wear(+t.dataset.drop, it, t.dataset.to); refresh(); });
document.addEventListener('dragend', () => { drag = null; held = false; refresh(); });
document.addEventListener('dblclick', e => { const b = e.target.closest('.cell[draggable]'); if (b && Game.has(b.dataset.v)) { wear(curHero().id, b.dataset.v); refresh(); } });
const refresh = () => { draw(); modal(); };

// ---------- сохранение и цикл ----------
function store(k, v) { try { localStorage.setItem(k, v); ui.stored = true; } catch (e) { ui.stored = false; } }
let saves = 0;
function save() { const t = Game.save(); if (++saves % 60 === 0) { try { const old = localStorage.getItem(KEY); if (old) store(BAK, old); } catch (e) {} } store(KEY, t); }
function newGame() { Game.fresh(); ui.stack = []; ui.zone = 'forest'; ui.tab = 'field'; ui.first = true; Game.send('forest', S().heroes.map(h => h.id)); S().teams.forest = S().heroes.map(h => h.id); Scene.show('forest'); save(); draw(); open('letter', 'forest'); }
let last = 0, slow = 0, saveT = 0;
function events() {
  let n = 0;
  for (const m of Game.bus.splice(0)) {
    if (m.k === 'fx') { Scene.feed(m); continue; } if (++n > 6) continue; const h = m.h && Game.hero(m.h);
    if (m.k === 'quest' && !ui.first) { const q = D.quests.find(x => x.id === m.id); toast(q.foe ? `${Art.foe(q.foe, 'sm')}Странное письмо: ${q.name}` : `Новое задание: ${q.name}`); }
    if (m.k === 'wipe' && m.z !== D.zoneOrder[0] && !S().zones[m.z].best && !S().fl['hard_' + m.z]) { S().fl['hard_' + m.z] = 1; note([`${D.zones[m.z].name}: отряд разбит`, 'Здесь враги заметно сильнее. Сделай в кузне вещи получше, улучши старые и подними уровень в прежней земле.', 'tab', 'forge']); continue; }
    if (m.k === 'wipe' && (m.lost || m.coin)) toast(`${D.zones[m.z].name}: отряд разбит. Потеряно вещей: ${num(m.lost)}${m.coin ? ', денег: ' + money(m.coin) : ''}. Герои ранены, волн: ${Math.max(1, 5 - (S().up.bath || 0))}`, 'no');
    if (m.k === 'revive') { toast(`${D.zones[m.z].name}: свиток возрождения поднял отряд`, 'unlock'); continue; }
    if (m.k === 'gate') { const T = { shop: ['На рынке открылась лавка редкостей', 'Товар случайный и меняется раз в пять минут. Бывают проклятые вещи: сильный плюс и сильный минус.', 'go', 'stash|shop'], quests: ['В гильдии появились задания', 'За них дают монеты, редкие вещи и новые классы.', 'go', 'guild|quests'], map: ['Открылась карта гильдии', 'Здесь улучшают фонарь, казармы, склад и всё остальное.', 'go', 'guild|map'], dreams: ['Герои начали мечтать', 'В их мечтах спрятаны подсказки, что с чем сочетается.', 'tab', 'heroes'] }[m.g]; if (T && !ui.first) note(T); continue; }
    if (m.k === 'combo' && h) toast(`${Art.face(h, 'sm')}Складывается: ${m.name}. Мечта сбылась, +${money(240)}`, 'unlock');
    if (m.k === 'soft') toast(`${Art.foe(m.key, 'sm')}${Art.node(m.el, 'sm')}Слабое место найдено`, 'rare');
    if (m.k === 'tale') { Sound.fx('tale'); if (!wide.matches && ui.tab !== 'field' && h) toast(`${Art.face(h, 'sm')}${m.name}. Загляни в «Поход»`); }
    if (m.k === 'place') { if (m.win) { Sound.fx('unlock'); if (!ui.stack.length) open('place', m.id + '|' + m.own); else toast(D.places[m.id].win); } else toast('Отряд отступил. Дорога сюда ещё найдётся'); }
    if (m.k === 'sky') toast(`${Art.icon('s_' + D.sky[m.sky].status, D.sky[m.sky].col, '#fff', 'sm')}${D.sky[m.sky].name}. ${D.sky[m.sky].line}`);
    if (m.k === 'built') { if (m.up === 'recruit') toast('Вербовщик ждёт: выбери, кого позвать', 'unlock'); else toast(`${D.up[m.up].name}: уровень ${S().up[m.up]}`, 'unlock'); }
    if (m.k === 'friend') toast(`${esc(m.name)} ждёт в таверне`, 'level');
    if (m.k === 'rare') toast(`${Art.item(m.it, 'sm')}${D.items[m.it].name}`, 'rare');
    if (m.k === 'level' && h && (h.lv === Game.cap(h) || h.lv % 5 === 0)) toast(`${esc(h.name)}: ${h.lv} уровень${Game.nodeReady(h) ? ', пора выбрать ' + STEP4[(h.laws || []).length] : ''}`, 'level');
    if (m.k === 'upg') { const h = m.hero && Game.hero(m.hero); if (m.on) toast(`${Art.face(h, 'sm')}${esc(h.name)}: ${D.items[m.it].name}, улучшение готово`, 'craft'); else { if (h) ui.owner[m.it] = h.id; if (!ui.done.includes(m.it)) ui.done.push(m.it); Sound.fx('craft'); } }
    if (m.k === 'craft') { if (!S().jobs.some(j => j.it === m.it && j.auto) && Game.suits(m.it).some(x => x.v > 0)) { if (!ui.done.includes(m.it)) ui.done.push(m.it); Sound.fx('craft'); } else toast(`${Art.item(m.it, 'sm')}Готово: ${D.items[m.it].name}`, 'craft'); }
    if (m.k === 'unlock') { Sound.fx('unlock'); if (!ui.stack.length) open('letter', m.z); }
    if (m.k === 'pet') { const h = Game.hero(m.id); toast(`${Game.petKind(m.k2 || 'wolf').name} погиб${h ? ': ' + h.name : ''}`, 'no'); continue; }
    if (m.k === 'raid') { Sound.fx('unlock'); if (m.z === 'tower' && m.first && !ui.stack.length) open('letter', 'end'); else toast(`${D.zones[m.z].name}: рейд пройден`); }
  }
}
let won = null; // сообщает о выполненных заданиях
function quests() { const l = Game.claimable(); if (won) for (const q of l) if (!won.includes(q.id)) toast(`Задание выполнено: ${q.name}`, 'rare'); won = l.map(q => q.id); }
function catchUp(sec) { const r = Game.offline(sec); Game.bus.length = 0; Scene.show(ui.zone); if (sec > 300 && !ui.stack.length) { ui.away = r; open('away'); } save(); }
function frame() {
  const now = Date.now(), dt = (now - last) / 1000; last = now; if (dt <= 0) return;
  if (document.hidden && dt < 30) { last = now - dt * 1000; return; }
  if (dt > 5) catchUp(dt); else Game.tick(dt, S().speed);
  events(); slow += dt; saveT += dt;
  if (saveT > 10) { saveT = 0; save(); }
  if (slow > .5 && !held && !drag && !document.hidden) { slow = 0; quests(); refresh(); }
}
async function start(d) {
  await Art.ready;
  let txt = d && d.save, loaded = false; const tries = [];
  try { tries.push(localStorage.getItem(KEY), localStorage.getItem(BAK)); } catch (e) { ui.stored = false; }
  if (txt) tries.unshift(txt);
  for (const t of tries) if (t && !loaded) try { Game.load(t); loaded = true; if (t === tries[tries.length - 2]) store(BAK, t); } catch (e) {}
  if (d && d.ui && (V[d.ui.tab] || d.ui.tab === 'field')) for (const k of ['tab', 'zone', 'hero', 'guild', 'book']) if (k in d.ui) ui[k] = d.ui[k];
  if (ui.book && !BOOK[ui.book]) ui.book = '';
  if (!loaded) newGame(); else { if (!S().zones[ui.zone]) ui.zone = 'forest'; const away = Math.max(0, (Date.now() - S().t) / 1000); Scene.show(ui.zone); if (away > 5) catchUp(away); }
  last = Date.now(); draw(); Scene.init($('scene')); setInterval(frame, 100);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); }); addEventListener('pagehide', save); wide.addEventListener('change', () => { if (!wide.matches) return refresh(); refresh(); });
}
window.claude?.hot?.snapshot(() => ({ save: Game.s && Game.save(), ui: { tab: ui.tab, zone: ui.zone, hero: ui.hero, guild: ui.guild, book: ui.book } }));
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
window.__ui = ui;
}

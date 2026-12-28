// Стол алхимика. Всё начинается с четырёх первоэлементов, остальное собирается из того, что уже есть.
// Рецепт один на элемент и читается по здравому смыслу: камень в огне даёт сталь, свет за камнем даёт тень.
{
D.prime = ['fire', 'water', 'earth', 'air'];
const open0 = D.essOpen; D.essOpen = (e, s) => D.prime.includes(e) || open0(e, s);
// ряд, элемент, из чего, подсказка для тех, кто ещё не нашёл
const ROWS = [
  ['Первоэлементы', []],
  ['Из первоэлементов', [
    ['stone', 'earth', 'earth', 'Земля слежалась так, что не раскопать.'], ['steam', 'water', 'fire', 'Вода, которую рассердили.'], ['light', 'fire', 'air', 'Огонь, которому дали подышать.'],
    ['plant', 'earth', 'water', 'Полей землю и подожди.'], ['ice', 'water', 'air', 'Вода на зимнем ветру.']]],
  ['Третий ряд', [
    ['steel', 'stone', 'fire', 'Камень прошёл через огонь и стал умнее.'], ['shadow', 'light', 'stone', 'Свет упёрся в камень. За камнем осталась она.'], ['cloud', 'steam', 'air', 'Пар поднялся и не захотел спускаться.'],
    ['life', 'water', 'light', 'Вода постояла на свету и зацвела.'], ['sand', 'stone', 'water', 'Вода точит камень. Вот что остаётся.'], ['grav', 'stone', 'air', 'Подбрось камень. Дальше он сам.']]],
  ['Четвёртый ряд', [
    ['aim', 'steel', 'air', 'Железо, которое научили летать.'], ['chains', 'steel', 'steel', 'Железо держится за железо.'], ['arcane', 'light', 'shadow', 'То, что живёт между светом и тенью.'],
    ['beast', 'life', 'earth', 'Жизнь встала на землю четырьмя лапами.'], ['song', 'life', 'air', 'Живое дыхание, которому не всё равно.'], ['venom', 'plant', 'shadow', 'Трава, что выросла в тени.'],
    ['storm', 'cloud', 'cloud', 'Две тучи не поделили небо.'], ['glass', 'sand', 'fire', 'Песок, который побывал в огне.'], ['gold', 'steel', 'light', 'Металл, который светится сам.']]],
  ['Пятый ряд', [
    ['blood', 'beast', 'steel', 'Зверь встретил клинок.'], ['many', 'beast', 'beast', 'Был один зверь. Потом пришёл второй.'], ['death', 'life', 'venom', 'Жизнь попробовала яд.'],
    ['mirror', 'glass', 'steel', 'Стекло, за которое спрятали железо.'], ['time', 'sand', 'glass', 'Песок сыплется внутри стекла.'], ['pact', 'arcane', 'life', 'Волшебное слово, сказанное живому.']]],
];
D.brew = {}; D.riddle = {}; const tier = {}; for (const e of D.prime) tier[e] = 1;
ROWS.forEach(([, l], i) => l.forEach(([r, a, b, hint]) => { D.brew[D.brewKey(a, b)] = r; D.riddle[r] = hint; tier[r] = i + 1; }));
D.tier = e => tier[e] || 1;
D.weight = e => { const f = D.brewFrom(e); return f ? D.weight(f[0]) + D.weight(f[1]) : 1; }; // сколько первоэлементов уходит всего
// цена растёт с рядом. Растворить всегда дешевле, чем купить половины, поэтому эссенцию из воздуха не сделать
D.dustCost = e => [0, 10, 25, 50, 90, 150][D.tier(e)];
D.dustBack = e => [0, 3, 6, 10, 16, 24][D.tier(e)];
D.ranks = ROWS.map(([name, l], i) => ({ name, l: i ? l.map(x => x[0]) : D.prime }));
D.allEls = D.ranks.flatMap(q => q.l);
// Первоэлементы падают со всех: в бору земля и вода, в пустоши огонь и воздух, в склепах вода и земля
const LAND = { forest: ['earth', 'water'], salt: ['fire', 'air'], crypt: ['water', 'earth'] }, done = new Set();
for (const z of D.zoneOrder) { const Z = D.zones[z], l = LAND[z] || ['air', 'fire']; [...(Z.pool || []).map(x => x[0]), ...(Z.stages || []).flat(), Z.boss].filter(Boolean).forEach((k, i) => { const e = D.enemies[k]; if (!e || !e.el || done.has(k)) return; done.add(k); e.el.push([l[i % 2], e.boss ? 1 : .035], [l[(i + 1) % 2], e.boss ? .6 : .012]); }); }
}

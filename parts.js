// Элементы как компоненты. Умение героя не прописано вручную: это сумма свойств всех его элементов
// и вещей, а системы боя (engine.js, shoot и release) обрабатывают каждое свойство отдельно.
// Поэтому любые элементы сочетаются сами: рой + огонь = много поджигающих снарядов.
{
// Что вносит каждый элемент
D.parts = {
  steel: { power: .45, bleed: .4 },     // сильнее удар, рана
  aim: { pierce: 1, crit: .2 },         // пробивает насквозь
  arcane: { charge: 10, power: .15 },   // возвращает ману
  shadow: { reap: 1, blink: 1, veil: 1 }, // возникает за спиной, убил и ударил снова, исчез
  fire: { burn: .7, splash: .4 },       // горит и задевает соседей
  light: { mend: .5 },                  // часть силы лечит отряд
  beast: { pet: 1 },                    // призывает зверя
  venom: { poison: .8, linger: 1 },     // яд и облако на земле
  song: { echo: 1, mana: 5 },           // умение повторяется
  stone: { mass: 1, ward: .5, taunt: 1 }, // тяжёлый удар, щит отряду, враги бьют только его
  storm: { chain: 2, shock: .5 },       // скачет между врагами
  death: { raise: 1, power: .25 },       // пьёт жизнь, поднимает павших
  many: { count: 2 },                   // больше снарядов
  grav: { pull: 1, sky: 1 },            // стягивает врагов, снаряды падают сверху
  ice: { chill: .7, frail: .12 },       // замораживает
  blood: { rage: 1, drain: .25 }, // платит своим здоровьем за силу
  chains: { link: 1, power: .1 },       // сковывает врагов, урон и состояния бегут по цепи
  time: { late: .9 },        // часть урона возвращается взрывом через два хода
  mirror: { twin: 1 },        // каждое состояние получает ещё один враг
  gold: { luck: .3, power: .1 },
  pact: { summon: 1 },                  // зовёт помощника: какого, решает второй элемент        // монетка: двойной урон или обычный
};
// Кто приходит на зов. Вид помощника берётся у второго элемента героя или у вещи с элементом
D.helpers = { steel: 'Железный страж', aim: 'Летучее копьё', arcane: 'Боевая сфера', shadow: 'Ручная тень', fire: 'Огненный элементаль', light: 'Херувим', beast: 'Медведь', venom: 'Скорпион', song: 'Гарпия', stone: 'Земляной элементаль', storm: 'Воздушный элементаль',
  death: 'Призрачный воин', many: 'Осы', grav: 'Вихрь', ice: 'Ледяной зверь', blood: 'Кровавый бес', chains: 'Кандальный бес', time: 'Призма времени', mirror: 'Хрустальный двойник', gold: 'Золотой дракончик', pact: 'Блуждающий дух' };
D.helperOf = els => els.find(e => e !== 'pact' && e !== 'many') || (els.includes('many') ? 'many' : 'pact');
D.helperN = c => Math.min(6, (c.summon || 0) + (c.count || 0));
D.helperHit = c => +(.7 / Math.sqrt(D.helperN(c)) * c.help).toFixed(2);
// Состояния, которые несёт снаряд: [состояние, ходов]
D.carry = { bleed: ['bleed', 3], burn: ['burn', 2], poison: ['poison', 3], shock: ['shock', 2], chill: ['chill', 2], late: ['late', 2], soak: ['wet', 2] };
Object.assign(D.status, {
  chill: { name: 'Холод', text: 'Через раз пропускает ход. Тяжёлый удар раскалывает лёд.', col: '#8fdcff' },
  shock: { name: 'Заряд', text: 'Получает на 20% больше урона.', col: '#7fb8ff' },
  held: { name: 'Притяжение', text: 'Не летает и не уклоняется.', col: '#b48cff' },
  link: { name: 'Скован', text: 'Не уклоняется, не летает и с шансом 30% пропускает ход.', col: '#d8c39a' },
  veil: { name: 'Невидимость', text: 'Враги его не видят до следующего хода. Удар из невидимости чаще даёт крит.', col: '#9a8cff' },
  late: { name: 'Отсрочка', text: 'Копит треть полученного урона и отдаёт всё разом, когда выйдет срок.', col: '#7fe0c0' },
  fog: { name: 'Слепота', text: 'Плохо видит: шанс попасть ниже на 30%.', col: '#dfe9ee' },
  ward: { name: 'Щит', text: 'Принимает урон на себя, пока не кончится.', col: '#c9e2f2' },
});
Object.assign(D.statusLore, { late: 'Всё, что было, ещё будет.', chill: 'Холод не злится. Он просто остаётся.', shock: 'Волосы дыбом, и не от страха.', held: 'Земля вспомнила, что ты ей должен.', fog: 'Пыль, пар или туман, а врага всё равно не видно.', ward: 'Чужая забота, застывшая в воздухе.', link: 'Теперь у них общая беда. Говорят, она сближает.', veil: 'Его нет. Только пыль ложится как-то странно.' });
// Реакции: состояние с меткой tag встречает снаряд со свойством by. Кто что наложил, неважно, работает на весь отряд
const TAG = { poison: 'fuel', chill: 'brittle', bleed: 'wet', burn: 'hot', link: 'bound' };
for (const k of ['regen', 'veil', 'ward']) D.status[k].good = 1;
for (const k in TAG) D.status[k].tag = TAG[k];
D.react = {
  boom: { name: 'Взрыв', tag: 'fuel', by: ['burn'], col: '#ffb347', text: 'огонь поджигает яд: весь оставшийся урон яда бьёт по всем врагам сразу' },
  shatter: { name: 'Раскол', tag: 'brittle', by: ['mass', 'power', 'sky'], col: '#c9f2ff', text: 'тяжёлый удар по замёрзшему наносит на 60% больше урона' },
  feast: { name: 'Кровавый пир', tag: 'wet', by: ['rage'], col: '#ff5a70', text: 'удар кровью по раненому возвращает герою 8% здоровья' },
  snap: { name: 'Рывок', tag: 'bound', by: ['mass', 'sky'], col: '#f0dcae', text: 'тяжёлый удар по скованному дёргает цепь, и все на ней пропускают ход' },
  steam: { name: 'Пар', tag: 'hot', by: ['chill'], col: '#eef6f8', text: 'холод гасит огонь: все враги чаще промахиваются, а сам враг становится мокрым' },
};
D.sum = list => { const c = {}; for (const q of list) for (const k in q) c[k] = +((c[k] || 0) + q[k]).toFixed(3); return c; };

// Бюджет силы: чем больше целей и эффектов, тем слабее каждый снаряд
D.ability = (list, tier, bonus = 1) => {
  const c = D.sum(list), g = k => c[k] || 0; c.count = Math.min(12, g('count')); c.echo = Math.min(5, g('echo')); c.pierce = Math.min(6, g('pierce')); c.chain = Math.min(10, g('chain')); c.crit = Math.min(1, g('crit')); c.drain = Math.min(1, g('drain')); c.reap = Math.min(6, g('reap')); c.pet = Math.min(5, g('pet')); c.linger = Math.min(6, g('linger')); c.splash = Math.min(1.5, g('splash')); c.blink = Math.min(3, g('blink')); c.veil = Math.min(1, g('veil')); c.rage = Math.min(4, g('rage')); c.link = Math.min(5, g('link')); c.twin = Math.min(4, g('twin')); c.luck = Math.min(.9, g('luck')); c.late = Math.min(2, g('late')); c.summon = Math.min(4, g('summon')); // потолки высокие нарочно: безумные сборки разрешены, их сдерживает цена силы ниже и враги с защитой
  if (c.burn && c.chill) { c.soak = Math.min(1, Math.max(c.burn, c.chill) + .2); c.splash = Math.min(1, g('splash') + .4); c.power = g('power') + .25; delete c.burn; delete c.chill; delete c.frail; } // огонь со льдом дают пар: он обжигает всех рядом и мочит
  const T = ([0, .85, 1, 1.22, 1.3, 1.38, 1.46, 1.6][tier] || 1.6) * bonus, shots = 1 + c.count;
  const hits = Math.pow(shots, .8) * (1 + c.echo * .4) * (1 + c.splash * .45 + c.pierce * .22 + Math.min(.7, c.chain * .13)) * (1 + g('mend') * .35 + g('ward') * .12 + g('mana') * .02 + c.pet * .12 + c.summon * .3 + g('taunt') * .06 + c.linger * .12 + g('mass') * .05 + c.blink * .1 + c.veil * .06 + c.link * .16 + c.rage * .2 + c.late * .22 + c.twin * .12 + c.luck * .8 + g('mark') * .15 + g('weak') * .12 + g('root') * .3 + g('stun') * .3 + g('hush') * .1 + g('charm') * .3 + g('sunder') * .12 + g('fury') * .1 + g('blind') * .1 + g('cleanse') * .1);
  c.shot = Math.round(2.35 * T * (1 + g('power') * .7) / hits * 100) / 100; c.help = T; return c;
};
const pc = v => Math.round(v * 100) + '%', cnt = (n, a, b, c) => { const d = n % 10, h = n % 100; return n + ' ' + (d === 1 && h !== 11 ? a : d > 1 && d < 5 && (h < 12 || h > 14) ? b : c); };
// Описание умения, по строке на свойство: [элемент для значка, что делает, пояснение]
// С героем a (его характеристики) пишет числа, без него доли от обычной атаки
D.tell = (c, a) => {
  // последнее поле строки: свойство, по нему интерфейс находит, какой элемент или вещь его дали
  let cur = ''; const o = [], g = k => { cur = k; return c[k] || 0; }, add = (e, t, why = '', k = cur) => o.push([e, t, why, o.length ? k : 'shot']), n = 1 + g('count'), dmg = v => a ? `${Math.round(a.atk * v)} урона` : `${pc(v)} обычной атаки`;
  const st = (k, e, t) => { if (!g(k)) return; const [id, turns] = D.carry[k]; add(e, t + (g(k) < 1 ? ` с шансом ${pc(g(k))}` : ''), `Враг ${D.status[id].text[0].toLowerCase() + D.status[id].text.slice(1)} Длится ${cnt(turns, 'ход', 'хода', 'ходов')}.`); };
  if (n > 1) add('many', `${cnt(n, 'удар', 'удара', 'ударов')} по ${dmg(c.shot)}`, 'Удары расходятся по разным врагам.'); else add('steel', a ? `бьёт врага на ${dmg(c.shot)}` : `бьёт врага: ${dmg(c.shot)}`, a ? `Это ${pc(c.shot)} обычной атаки.` : '');
  if (g('blink')) add('shadow', 'возникает за спиной у врага', `Удар в спину не промахивается и бьёт на ${pc(g('blink') * .2)} сильнее.`);
  if (g('rage')) add('blood', `платит кровью: ${pc(g('rage') * .05)} своего здоровья`, 'Чем меньше здоровья у героя, тем сильнее удар.');
  if (g('link')) { add('chains', `сковывает цепью до ${g('link') + 2} врагов`, 'Скованные не уклоняются, не летают и с шансом 30% пропускают ход. Одиночку цепь может обездвижить.'); if (g('rage')) add('blood', `цепь кровавая: удар по одному отдаёт остальным ${pc(.15 + g('link') * .1)} урона`, 'Кровь связывает скованных: больно одному, больно всем.', 'rage'); if (['burn', 'poison', 'chill', 'bleed', 'shock', 'soak'].some(k => c[k])) add('chains', 'состояния умения получают все скованные', 'Поджёг одного, горят все на цепи.', 'link'); }
  if (g('sky')) add('grav', 'стягивает врагов в кучу, удар падает с неба', 'Два хода они стоят вплотную: взрывы задевают всех сразу, летающие падают на землю, никто не уклоняется.');
  if (g('mass')) g('sky') ? add('stone', `тяжёлый: при падении +${pc(g('mass') * .35)} урона`) : add('stone', `оглушает с шансом ${pc(Math.min(1, g('mass') * .25))}`, D.status.stun.text);
  if (g('soak')) add('fire', `обдаёт паром: враг мокрый${g('soak') < 1 ? ' с шансом ' + pc(g('soak')) : ''}`, 'Огонь со льдом дают пар. Мокрый получает больше урона от молний, и его не поджечь.', 'soak'); st('burn', 'fire', 'поджигает'); if (g('splash')) add('fire', `задевает соседей на ${pc(g('splash'))}`, 'Враги рядом с целью получают эту долю урона.'); st('poison', 'venom', 'отравляет'); if (g('linger')) add('venom', `оставляет облако на ${cnt(g('linger') + 1, 'ход', 'хода', 'ходов')}`, 'Облако вредит врагам каждый ход.'); st('chill', 'ice', 'замораживает'); st('bleed', 'steel', 'ранит'); st('shock', 'storm', 'заряжает'); st('late', 'time', 'откладывает удар'); st('mark', 'aim', 'метит'); st('weak', 'death', 'ослабляет'); st('root', 'beast', 'оплетает'); st('stun', 'stone', 'оглушает'); st('hush', 'song', 'лишает голоса'); st('charm', 'mirror', 'морочит'); st('blind', 'shadow', 'слепит');
  if (g('sunder')) add('steel', 'бьёт мимо брони', 'Защита врага не считается.'); if (g('fury')) add('beast', 'принимает облик зверя на 3 хода', 'В облике бьёт на 30% сильнее.'); if (g('cleanse')) add('light', 'снимает с отряда вредные состояния');
  if (g('twin')) add('mirror', `каждое состояние отражается ещё на ${cnt(g('twin'), 'врага', 'врагов', 'врагов')}`, 'Отравил одного, а плохо двоим.'); if (g('luck')) add('gold', `бросает монетку: шанс ${pc(g('luck'))} ударить вдвое сильнее`, 'За каждую удачу отряд получает монеты.');
  if (g('pierce')) add('aim', `пробивает ещё ${cnt(g('pierce'), 'врага', 'врагов', 'врагов')}`, 'Удар летит дальше сквозь цель.'); if (g('chain')) add('storm', `перескакивает ${cnt(g('chain'), 'раз', 'раза', 'раз')}`, 'После попадания удар прыгает на другого врага.'); if (g('crit')) add('aim', `шанс крита +${pc(g('crit'))}`, 'Крит бьёт намного сильнее обычного.'); if (g('reap')) add('shadow', 'убив, бьёт ещё раз');
  if (g('echo')) add('song', `повторяется ${cnt(g('echo'), 'раз', 'раза', 'раз')} вполсилы`); if (g('pet')) add('beast', `призывает ${g('count') ? 'стаю' : g('pet') > 1 ? 'двух зверей' : 'зверя'}`, 'Звери дерутся рядом с героем.', 'pet'); if (g('summon')) { const n = D.helperN(c), h = c.helper && D.helpers[c.helper]; add('pact', h ? `призывает: ${h}${n > 1 ? ' ×' + n : ''}` : 'призывает помощника', `${n > 1 ? 'Помощники бьют' : 'Помощник бьёт'} вместе с героем, пока целы: каждый удар на ${dmg(D.helperHit(c))}, и ${n > 1 ? 'несут' : 'несёт'} состояния умения.`, 'summon'); }
  if (g('raise')) add('death', 'павшие враги встают на твою сторону'); if (g('drain')) add('blood', `возвращает здоровьем ${pc(g('drain'))} урона`);
  if (g('veil')) add('shadow', 'становится невидимым', D.status.veil.text);
  if (g('mend')) add('light', a ? `лечит каждого в отряде на ${Math.round(a.atk * g('mend') * c.help * a.heal)}` : `лечит каждого в отряде на ${pc(g('mend') * c.help)} силы атаки`); if (g('ward')) add('stone', a ? `закрывает отряд щитом на ${Math.round(a.hp * .07 * g('ward') * c.help)}` : 'закрывает отряд щитом', 'Щит принимает урон вместо здоровья. Считается от здоровья героя.', 'ward'); if (g('taunt')) add('stone', 'провоцирует всех врагов на 2 хода', `Они бьют только его. Себе берёт ещё один щит${a ? ` на ${Math.round(a.hp * .1 * g('taunt') * c.help)}` : ''}: чем больше здоровья у героя, тем крепче.`, 'taunt'); if (g('mana')) add('song', `даёт отряду ${Math.round(g('mana'))} маны`, 'Умения соседей сработают раньше.'); if (g('charge')) add('arcane', `возвращает ${Math.round(Math.min(25, g('charge')))} маны`, 'Следующее умение сработает раньше.');
  return o;
};

D.gen = { steel: 'стали', aim: 'меткости', arcane: 'магии', shadow: 'тени', fire: 'огня', light: 'света', beast: 'зверя', venom: 'яда', song: 'песни', stone: 'камня', storm: 'грозы', death: 'смерти', many: 'роя', grav: 'гравитации', ice: 'льда', blood: 'крови', chains: 'цепей', time: 'времени', mirror: 'зеркала', gold: 'золота', pact: 'призыва' };
}

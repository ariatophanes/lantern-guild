// Виды урона и свойств, из которых складываются умения классов: огонь, лёд, яд, гроза и прочие.
// Сами классы и их деревья описаны в jobs.js, умения собираются в parts.js.
{
const E = D.ess = {
  steel: { name: 'Сталь', adj: 'Железный', line: 'F', cls: 'Рекрут', col: '#c3d0d8', pas: { tough: .06, threat: 2, critbleed: .1 }, lore: 'Помнит форму руки, которая её держала.', sk: 'Мощный удар' },
  aim: { name: 'Меткость', adj: 'Меткий', line: 'A', cls: 'Следопыт', col: '#a8cf5a', pas: { crit: .06 }, lore: 'Вдох, и мир становится одной точкой.', sk: 'Двойной выстрел' },
  arcane: { name: 'Магия', adj: 'Чародейный', line: 'M', cls: 'Послушник', col: '#b58cff', pas: { mana: 1.2, manast: .5 }, lore: 'Слово, сказанное раньше голоса.', sk: 'Искра' },
  shadow: { name: 'Тень', adj: 'Сумрачный', line: 'R', cls: 'Ловкач', col: '#8a90b8', pas: { crit: .05, night: 1, traps: 1 }, lore: 'Остаётся, когда свет уходит.', sk: 'Удар в спину' },
  fire: { name: 'Огонь', adj: 'Огненный', line: 'M', cls: 'Поджигатель', col: '#ff8a3d', pas: { spread: .5 }, lore: 'Не разбирает, кто его зажёг.', sk: 'Жаркая вспышка' },
  light: { name: 'Свет', adj: 'Сияющий', line: 'M', cls: 'Лекарь', col: '#ffe08a', pas: { mend: .7, light: 10, over: .2 }, lore: 'Первый долг фонаря.', sk: 'Тёплая ладонь' },
  beast: { name: 'Зверь', adj: 'Дикий', line: 'A', cls: 'Зверолов', col: '#c98a5a', pas: { pet: .35 }, lore: 'Идёт рядом, пока ты не боишься.', sk: 'Травля' },
  venom: { name: 'Яд', adj: 'Ядовитый', line: 'R', cls: 'Травник', col: '#a5e04a', pas: { stack: 1 }, lore: 'Лекарство, которое не знает меры.', sk: 'Горький настой' },
  song: { name: 'Песня', adj: 'Певучий', line: 'R', cls: 'Музыкант', col: '#ff9ac0', pas: { aura: 1, share: .1 }, lore: 'Дорога короче, если её напевать.', sk: 'Бодрый мотив' },
  stone: { name: 'Камень', adj: 'Каменный', line: 'F', cls: 'Каменотёс', col: '#a9a08e', pas: { tough: .11, threat: 2, defatk: .15 }, lore: 'Терпит. Это не то же самое, что прощает.', sk: 'Валун' },
  storm: { name: 'Гроза', adj: 'Грозовой', line: 'M', cls: 'Громоотвод', col: '#7fd8ff', pas: { mana: .5, repeat: .06 }, lore: 'Бьёт туда, где ждут.', sk: 'Разряд' },
  death: { name: 'Смерть', adj: 'Могильный', line: 'M', cls: 'Могильщик', col: '#7df0c5', pas: { leech: .06, night: 1, each: .04 }, lore: 'Последняя дверь, и она не заперта.', sk: 'Холодное касание' },
  many: { name: 'Рой', adj: 'Несметный', line: 'R', cls: 'Пасечник', col: '#ffd23f', pas: { flurry: .2 }, lore: 'Один укус никто не заметит. Их никогда не бывает один.', sk: 'Растревоженный улей' },
  grav: { name: 'Гравитация', adj: 'Неподъёмный', line: 'F', cls: 'Грузчик', col: '#b48cff', pas: { threat: 2, tough: .04, hpatk: .012 }, lore: 'Всё, что поднялось, однажды передумает.', sk: 'Упавший шкаф' },
  ice: { name: 'Лёд', adj: 'Ледяной', line: 'A', cls: 'Зимовщик', col: '#8fdcff', pas: { crit: .03, frost: .1 }, lore: 'Вода, которая решила остаться.', sk: 'Первый снег' },
  blood: { name: 'Кровь', adj: 'Кровавый', line: 'F', cls: 'Мясник', col: '#ff5a70', pas: { leech: .05, dotleech: .12 }, lore: 'Помнит дорогу домой, даже если пролита далеко.', sk: 'Красная плата' },
  chains: { name: 'Цепи', adj: 'Скованный', line: 'F', cls: 'Тюремщик', col: '#d8c39a', pas: { tough: .04, threat: 2, guard: .1 }, lore: 'Звено не спрашивает, кого держит.', sk: 'Перекличка' },
  time: { name: 'Время', adj: 'Вечный', line: 'M', cls: 'Часовщик', col: '#7fe0c0', pas: { dur: 1 }, lore: 'Лечит всё. Калечит тоже, просто дольше.', sk: 'Тик-так' },
  mirror: { name: 'Зеркало', adj: 'Зеркальный', line: 'R', cls: 'Стекольщик', col: '#cfe6ff', pas: { reflect: .1, bounce: 1 }, lore: 'Говорит правду, но наоборот.', sk: 'Кривая улыбка' },
  gold: { name: 'Золото', adj: 'Золотой', line: 'A', cls: 'Меняла', col: '#ffc93c', pas: { golden: .02 }, lore: 'Тяжёлое, пока чужое.', sk: 'Орёл или решка' },
  pact: { name: 'Призыв', adj: 'Призывающий', line: 'M', cls: 'Заклинатель', col: '#8fe6d8', pas: { kin: .2 }, lore: 'Кто-нибудь всегда слушает. Вопрос только, кто.', sk: 'Есть тут кто' },
};
const ORD = Object.keys(E);
D.cls = id => D.jobs[id] ? D.jobOf(id) : null;
// Умение: свойства класса, свойства вещей (extra) и ранг героя, он растёт с каждым законом
D.skill = (c, extra, rank = c.tier) => { const els = [...c.parts.es, ...extra], a = D.ability(els.map(e => D.parts[e]), rank, c.legend ? 1.25 : 1); if (a.summon) a.helper = D.helperOf(els); if (c.job) { const hp = els.map(e => D.nodes[e] && D.nodes[e].helper).filter(Boolean).pop(); if (a.summon) a.helper = hp || 'pact'; } { const n = new Set(els).size; a.cost = c.job ? c.job.cost : [40, 40, 50, 60, 70][Math.min(4, n)]; const f = Math.pow(a.cost / 50, .8); a.shot = Math.round(a.shot * f * 100) / 100; a.help = +(a.help * f).toFixed(3); } if (c.job) { const d = [...new Set(Object.keys(D.elOf).filter(k => a[k]).map(k => D.elOf[k]))]; return { name: c.sk, c: a, els: d.length ? d : [c.job.ic], tell: D.tell(a) }; } return { name: c.sk, c: a, els, tell: D.tell(a) }; };
D.essList = ORD;
Object.assign(D.passives, { flurry: v => `Обычная атака с шансом ${Math.round(v * 100)}% бьёт ещё раз`, leech: v => `Возвращает здоровьем ${Math.round(v * 100)}% нанесённого урона`, tough: v => `Получает на ${Math.round(v * 100)}% меньше урона`, pet: v => `Зверь добавляет удар на ${Math.round(v * 100)}% урона`, mend: v => `Обычной атакой лечит раненого союзника на ${Math.round(v * 100)}% урона` });
}

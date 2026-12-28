// Алхимия, уязвимости и умения врагов.
{
// Стол элементов: пара слева превращается в элемент справа. Обе половины тратятся
D.brew = {};
D.riddle = {
  steel: 'Лежит в лавке у любого кузнеца.', aim: 'Прищурь один глаз.', arcane: 'Слово, сказанное раньше голоса.', shadow: 'Ходит за тобой и ни разу не споткнулась.',
  fire: 'Ударь клинком по волшебству, полетят искры.', stone: 'Железо, которое сложили на железо и забыли.', beast: 'Кто-то целится в темноте. Глаза светятся.', light: 'Волшебство, которое удвоили и не спрятали.',
  venom: 'Зверь, который ждёт в тени и шипит.', chains: 'Возьми валун. Прикуй к нему железо.', many: 'Был один зверь. Потом пришёл второй.', song: 'Луч попал точно в струну.',
  storm: 'Огонь поднялся так высоко, что стал светом. И загремел.', blood: 'Зверя укусили. Яд ещё внутри.', ice: 'Гроза ударила в камень и застыла.', death: 'Кровь остыла, и тень отделилась.', grav: 'Небо гремит, а земля держит его на привязи.',
  mirror: 'Свет и его тень посмотрели друг на друга.', gold: 'Камень, в который попал солнечный луч.', time: 'Песня замёрзла на одной ноте и длится до сих пор.', pact: 'Слово, которое услышал зверь. И пришёл.',
};
const recipe = (r, a, b) => { D.brew[[a, b].sort().join('+')] = r; };
recipe('fire', 'steel', 'arcane'); recipe('stone', 'steel', 'steel'); recipe('beast', 'aim', 'shadow'); recipe('light', 'arcane', 'arcane');
recipe('venom', 'beast', 'shadow'); recipe('chains', 'stone', 'steel'); recipe('many', 'beast', 'beast'); recipe('song', 'aim', 'light');
recipe('storm', 'fire', 'light'); recipe('blood', 'beast', 'venom'); recipe('ice', 'storm', 'stone'); recipe('death', 'blood', 'shadow'); recipe('grav', 'chains', 'storm');
recipe('mirror', 'light', 'shadow'); recipe('gold', 'light', 'stone'); recipe('time', 'ice', 'song'); recipe('pact', 'arcane', 'beast');
// Другие пути к тем же элементам. Половины весят не меньше результата, поэтому выгоды на эссенции нет.
// Первым всегда идёт основной рецепт: по нему считаются вес и цена
for (const [r, a, b] of [['blood', 'beast', 'many'], ['blood', 'many', 'steel'], ['many', 'beast', 'song'], ['many', 'light', 'mirror'], ['many', 'arcane', 'mirror'], ['death', 'many', 'venom'], ['light', 'arcane', 'fire'], ['chains', 'fire', 'steel'], ['chains', 'gold', 'steel'], ['gold', 'fire', 'stone'],
  ['mirror', 'light', 'steel'], ['mirror', 'ice', 'light'], ['mirror', 'steel', 'steel'], ['storm', 'fire', 'ice'], ['storm', 'arcane', 'song'], ['song', 'aim', 'chains'], ['song', 'steel', 'light'], ['venom', 'shadow', 'stone'], ['venom', 'aim', 'beast'], ['fire', 'aim', 'light'], ['grav', 'death', 'shadow'], ['time', 'grav', 'light'], ['ice', 'mirror', 'storm'], ['stone', 'fire', 'fire'], ['pact', 'light', 'song'], ['pact', 'death', 'song']])
  if (!D.brew[[a, b].sort().join('+')]) recipe(r, a, b);
D.brewKey = (a, b) => [a, b].sort().join('+');
D.brewFrom = e => { const k = Object.keys(D.brew).find(q => D.brew[q] === e); return k ? k.split('+') : null; };
// вес: сколько простых элементов уходит на один такой. От него зависит цена в эссенции
D.weight = e => { const f = D.brewFrom(e); return f ? D.weight(f[0]) + D.weight(f[1]) : 1; };
D.dustCost = e => 10 * D.weight(e) ** 2;
D.dustBack = e => 4 * D.weight(e);
D.ranks = [['Простые', 1, 1], ['Смеси', 2, 2], ['Редкие', 3, 4], ['Высшие', 5, 99]].map(([name, a, b]) => ({ name, l: D.essList.filter(e => D.weight(e) >= a && D.weight(e) <= b).sort((x, y) => D.weight(x) - D.weight(y)) }));

// Враг: что роняет (элемент, шанс), сколько эссенции, чего боится, что держит
// Шансы ниже записаны «на глаз», а LUCK и DUST сводят их к нужному темпу: элемента всегда чуть не хватает
const LUCK = [0, .2, .14, .1, .1, .1, .1, .1, .1, .1], DUST = .13;
const foe = (k, el, dust, weak, hard) => Object.assign(D.enemies[k], { el: el.map(([e, c]) => [e, c * LUCK[D.weight(e)]]), dust: dust * DUST, weak: weak.split(' '), hard: hard.split(' ') });
foe('wolf', [['shadow', .1], ['beast', .015]], .35, 'fire steel', 'beast');
foe('boar', [['steel', .1]], .35, 'venom chains gold', 'stone');
foe('treant', [['aim', .1], ['stone', .015]], .35, 'fire steel', 'stone');
foe('moth', [['arcane', .14], ['light', .015], ['mirror', .01]], .35, 'aim fire', 'shadow');
foe('mole', [['steel', .1], ['fire', .015]], .35, 'light aim', 'stone');
foe('hare', [['light', .5], ['arcane', 1]], 6, 'aim chains', 'shadow');
foe('oak', [['stone', .5], ['aim', 1], ['arcane', 1]], 12, 'fire death', 'stone beast');
foe('crab', [['stone', .06], ['steel', .08]], 1, 'arcane storm', 'steel');
foe('beetle', [['beast', .06], ['venom', .02]], 1, 'ice stone mirror', 'venom');
foe('vult', [['aim', .12], ['storm', .012]], 1, 'aim storm', 'shadow');
foe('raider', [['steel', .08], ['shadow', .1], ['chains', .015], ['gold', .02]], 1, 'venom chains', 'shadow');
foe('witch', [['arcane', .12], ['blood', .015]], 1.2, 'blood steel mirror', 'arcane');
foe('ghostd', [['light', 1], ['song', .3], ['mirror', .6]], 14, 'light many', 'aim');
foe('worm', [['grav', .2], ['venom', .6], ['many', .4]], 40, 'ice grav time', 'stone venom');
foe('skel', [['steel', .1], ['shadow', .1], ['death', .01]], 2.2, 'light stone time', 'venom death');
foe('bat', [['shadow', .1], ['blood', .03]], 2.2, 'song aim', 'shadow');
foe('wisp', [['fire', .08], ['ice', .015]], 2.4, 'ice arcane', 'fire');
foe('mourn', [['song', .05], ['arcane', .12]], 2.4, 'song light', 'death');
foe('mimic', [['gold', 1.5], ['chains', .5], ['many', .5]], 24, 'fire blood gold', 'chains');
foe('warden', [['death', .5], ['ice', .3], ['chains', 1], ['time', .3]], 110, 'storm stone', 'ice death');
foe('acol', [['song', .15], ['light', .15]], 5, 'shadow beast gold', 'song');
foe('gong', [['chains', .2], ['stone', .3]], 7, 'storm song', 'steel');
foe('bell', [['grav', 1], ['death', 1], ['song', 2], ['time', 1]], 500, 'song grav time', 'death shadow');

// Умения врагов складываются из простых действий: mul удар, n по скольким, st состояние, ward щит, heal лечение, buff усиление, all всем своим, call подмога
D.status.fury = { name: 'Ярость', text: 'Бьёт на 30% сильнее.', col: '#ff6a4a', good: 1 };
D.statusLore.fury = 'Думать потом, бить сейчас.';
const sk = (k, ...l) => { D.enemies[k].skills = l.map(([name, text, o]) => ({ name, text, n: 1, ...o })); delete D.enemies[k].skill; };
sk('hare', ['Лунный блик', 'Слепит глаза и готовится удрать', { mul: .5, st: ['fog', .7, 2], fx: 'light' }]);
sk('wolf', ['Вой', 'Вся стая бьёт сильнее', { buff: ['fury', 2], all: 1, fx: 'beast' }]);
sk('boar', ['Разбег', 'Сильный удар, может оглушить', { mul: 1.4, st: ['stun', .3, 1], fx: 'stone' }]);
sk('treant', ['Толстая кора', 'Прячется за щит', { ward: .3 }]);
sk('moth', ['Пыльца', 'Двое героев чаще мажут', { mul: .3, n: 2, st: ['fog', 1, 2], fx: 'light' }]);
sk('mole', ['Горсть земли', 'Кидает землю в глаза', { mul: .8, st: ['fog', 1, 2], fx: 'stone' }]);
sk('oak', ['Топот корней', 'Бьёт всех, может оглушить', { mul: .8, n: 99, st: ['stun', .35, 1], fx: 'stone' }], ['Молодая поросль', 'Зовёт пенька', { call: 'treant' }]);
sk('crab', ['Глухая оборона', 'Прячется за щит', { ward: .35 }]);
sk('beetle', ['Прыжок', 'Очень сильный укус', { mul: 1.7, fx: 'beast' }]);
sk('vult', ['Пике', 'Ранит когтями', { mul: 1.3, st: ['bleed', 1, 2], fx: 'beast' }]);
sk('raider', ['Подлый удар', 'Глубокая рана', { mul: 1.3, st: ['bleed', 1, 3], fx: 'steel' }]);
sk('witch', ['Сухие губы', 'Лишает речи', { mul: 1.3, st: ['silence', 1, 2], fx: 'arcane' }]);
sk('ghostd', ['Дрожащий воздух', 'Становится невидимым', { buff: ['veil', 2], fx: 'shadow' }]);
sk('worm', ['Обвал песка', 'Бьёт всех', { mul: 1, n: 99, fx: 'stone' }], ['Выводок', 'Зовёт жука', { call: 'beetle' }], ['Едкая слизь', 'Травит всех', { mul: .4, n: 99, st: ['poison', .8, 2], fx: 'venom' }]);
sk('skel', ['Встать!', 'Собирает себя обратно', { heal: .3 }]);
sk('bat', ['Писк', 'Глушит умения двоих', { mul: .4, n: 2, st: ['silence', .7, 1], fx: 'song' }]);
sk('wisp', ['Вспышка', 'Поджигает всех', { mul: .4, n: 99, st: ['burn', .6, 2], fx: 'fire' }]);
sk('mourn', ['Плач', 'Бьёт всех и лишает речи', { mul: .7, n: 99, st: ['silence', .5, 1], fx: 'song' }]);
sk('mimic', ['Щёлк!', 'Кусает со всей силы', { mul: 2, fx: 'beast' }]);
sk('warden', ['Каменный кулак', 'Огромный урон, оглушает', { mul: 1.8, st: ['stun', .8, 1], fx: 'stone' }], ['Стылый зов', 'Поднимает утопленника', { call: 'skel' }], ['Дыхание склепа', 'Холод для всех', { mul: .5, n: 99, st: ['chill', .5, 2], fx: 'ice' }]);
sk('acol', ['Молитва', 'Лечит всех своих', { heal: .12, all: 1 }]);
sk('gong', ['Гул', 'Бьёт всех, может оглушить', { mul: .6, n: 99, st: ['stun', .15, 1], fx: 'song' }]);
sk('bell', ['Немой удар', 'Бьёт всех и лишает речи', { mul: 1, n: 99, st: ['silence', .6, 1], fx: 'song' }], ['Набат', 'Впадает в ярость и закрывается щитом', { buff: ['fury', 3], ward: .05 }], ['Последний звон', 'Огромный урон одному', { mul: 2, st: ['bleed', 1, 3], fx: 'steel' }]);

for (const [k, c] of [['witch', .02], ['moth', .012], ['acol', .03], ['mourn', .02]]) D.enemies[k].el.push(['pact', c * LUCK[3]]);
// Награды: сколько элементов и эссенции
const N = { beast: 2, stone: 2 };
for (const q of D.quests) { if (q.give.ess) q.give.n = N[q.give.ess] || 1; q.give.dust = { forest: 20, salt: 60, crypt: 160, tower: 600 }[q.zone] || 25; }
D.quests.find(q => q.id === 'crab').need = 20; D.quests.find(q => q.id === 'crab').text = 'Победи 20 соляных крабов';
Object.assign(D.quests.find(q => q.id === 'book'), { need: 10, text: 'Открой 10 классов из двух элементов' });
Object.assign(D.quests.find(q => q.id === 'triple'), { text: 'Научи героя первому закону' });
Object.assign(D.up.lab, { text: 'Здесь смешивают элементы и классы.', eff: '+8% шанс не потратить элемент' });
}

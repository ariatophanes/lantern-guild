// Уязвимости и умения врагов.
{
// Враг: чего боится (+40% урона) и что держит (−25%). Виды урона те же, что в умениях героев
const foe = (k, weak, hard) => Object.assign(D.enemies[k], { weak: weak.split(' '), hard: hard.split(' ') });
foe('wolf', 'fire steel', 'beast');
foe('boar', 'venom chains gold', 'stone');
foe('pup', 'fire storm', 'beast');
foe('tusk', 'arcane venom', 'steel stone');
foe('treant', 'fire steel', 'stone');
foe('moth', 'aim fire', 'shadow');
foe('mole', 'light aim', 'stone');
foe('hare', 'aim chains', 'shadow');
foe('oak', 'fire death', 'stone beast');
foe('crab', 'arcane storm', 'steel');
foe('beetle', 'ice stone mirror', 'venom');
foe('vult', 'aim storm', 'shadow');
foe('raider', 'venom chains', 'shadow');
foe('witch', 'blood steel mirror', 'arcane');
foe('ghostd', 'light many', 'aim');
foe('worm', 'ice grav time', 'stone venom');
foe('skel', 'light stone time', 'venom death');
foe('bat', 'song aim', 'shadow');
foe('wisp', 'ice arcane', 'fire');
foe('mourn', 'song light', 'death');
foe('mimic', 'fire blood gold', 'chains');
foe('warden', 'storm stone', 'ice death');
foe('acol', 'shadow beast gold', 'song');
foe('gong', 'storm song', 'steel');
foe('bell', 'song grav time', 'death shadow');

// Умения врагов складываются из простых действий: mul удар, n по скольким, st состояние, ward щит, heal лечение, buff усиление, all всем своим, call подмога
D.status.fury = { name: 'Ярость', text: 'Бьёт на 30% сильнее.', col: '#ff6a4a', good: 1 };
D.statusLore.fury = 'Думать потом, бить сейчас.';
const sk = (k, ...l) => { D.enemies[k].skills = l.map(([name, text, o]) => ({ name, text, n: 1, ...o })); delete D.enemies[k].skill; };
sk('hare', ['Лунный блик', 'Слепит глаза и готовится удрать', { mul: .5, st: ['fog', .7, 2], fx: 'light' }]);
sk('wolf', ['Вой', 'Вся стая бьёт сильнее', { buff: ['fury', 2], all: 1, fx: 'beast' }]);
sk('boar', ['Разбег', 'Сильный удар, может оглушить', { mul: 1.4, st: ['stun', .3, 1], fx: 'stone' }]);
sk('pup', ['Хватка', 'Вцепляется и не отпускает: рана кровоточит', { mul: 1.1, st: ['bleed', .5, 2], fx: 'beast' }]);
sk('tusk', ['Разбег', 'Сильный удар, может оглушить', { mul: 1.5, st: ['stun', .35, 1], fx: 'stone' }]);
sk('treant', ['Толстая кора', 'Прячется за щит', { ward: .3 }]);
sk('moth', ['Пыльца', 'Двое героев чаще мажут', { mul: .3, n: 2, st: ['fog', 1, 2], fx: 'light' }]);
sk('mole', ['Горсть земли', 'Кидает землю в глаза: герой хуже попадает', { mul: .8, st: ['fog', 1, 2], fx: 'stone' }]);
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

// Награды заданий: монеты растут с землёй
for (const q of D.quests) q.give.coin = (q.give.coin || 0) + 8 * ({ forest: 20, salt: 60, crypt: 160, tower: 600 }[q.zone] || 25);
D.quests.find(q => q.id === 'crab').need = 20; D.quests.find(q => q.id === 'crab').text = 'Победи 20 соляных крабов';
}

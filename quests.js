// Задания: дают монеты, особые материалы и вещи, которых нет больше нигде.
// val: сколько сделано, need: сколько нужно, run: считать с момента, когда задание появилось.
// after: после каких заданий появится, zone: в какой земле, boss: задание на босса.
// foe: письмо от врага. pay: особый заказ, просит материалы. give: ess монеты (раньше был элемент), item [вещь, штук], coin монеты.
{
const k = id => s => s.kills[id] || 0, c = id => s => (s.cnt || {})[id] || 0;
D.quests = [
  // Шепчущий бор
  { id: 'wolf', name: 'Чужая стая', text: 'Победи 6 серых волков', need: 6, run: 1, val: k('wolf'), give: { coin: 320 }, zone: 'forest' },
  { id: 'craft', name: 'Первая ковка', text: 'Сделай в кузне 2 вещи', need: 2, run: 1, val: s => s.tot.crafts, give: { item: ['spoon', 1] } },
  { id: 'oak', name: 'Хозяин бора', text: 'Победи Старого Шепчуна, он ждёт на 10-й волне', need: 1, val: k('oak'), give: { coin: 320 }, zone: 'forest', boss: 1, after: ['wolf'] },
  { id: 'order', name: 'Слово держим', text: 'Сдай обычный заказ', need: 1, run: 1, val: c('orders'), give: { item: ['innr', 1] }, after: ['craft'] },
  { id: 'moth', name: 'Мотыльки на огонь', text: 'Победи 8 лунных молей', need: 8, run: 1, val: k('moth'), give: { coin: 320 }, zone: 'forest', after: ['wolf'] },
  { id: 'plank', name: 'Мост через овраг', text: 'Старосте нужны доски и верёвки', pay: { wood: 40, fiber: 20 }, give: { item: ['door', 1] }, after: ['order'] },
  { id: 'care', name: 'Все дома', text: 'Пройди 8 волн подряд, чтобы никто не упал', need: 8, val: c('safe'), give: { coin: 320 }, zone: 'forest', after: ['moth'] },
  { id: 'triple', name: 'Закон джунглей', text: 'Выбери герою специализацию: она открывается на 5 уровне', need: 1, val: c('node'), give: { item: ['flask', 1] }, after: ['moth'] },
  { id: 'twice', name: 'Семь раз отмерь', text: 'Сделай второй выбор в дереве любого героя', need: 2, val: c('node'), give: { item: ['reset', 1] }, after: ['triple'] },
  { id: 'stump', name: 'Горькие корни', text: 'Победи 12 пеньков', need: 12, run: 1, val: k('treant'), give: { coin: 320 }, zone: 'forest', after: ['oak'] },
  { id: 'boar', name: 'Сорвался с цепи', text: 'Победи 12 кабанов', need: 12, run: 1, val: k('boar'), give: { coin: 320 }, zone: 'forest', after: ['oak'] },
  { id: 'hare', name: 'За двумя зайцами', text: 'Победи лунного зайца, он попадается редко', need: 1, run: 1, val: k('hare'), give: { item: ['hop', 1] }, zone: 'forest', after: ['care'] },
  { id: 'fame', name: 'Песня о гильдии', text: 'Сдай ещё 2 заказа', need: 2, run: 1, val: c('orders'), give: { coin: 320 }, after: ['plank'] },
  { id: 'talk', name: 'Дипломат', text: 'Уговори героев надеть 3 вещи, которые им не нравятся', need: 3, val: c('talk'), give: { item: ['rattle', 1] }, after: ['order'] },
  { id: 'crowd', name: 'Одним махом', text: 'Победи двух врагов одним умением, и так 5 раз', need: 5, val: c('multi'), give: { coin: 320 }, after: ['stump'] },
  { id: 'honey', name: 'Медовый пир', text: 'Пасечник просит янтарь и травы, а взамен отдаст самое ценное', pay: { amber: 3, fiber: 40 }, give: { item: ['queen', 1] }, after: ['crowd'] },
  { id: 'boom', name: 'Юный химик', text: 'Устрой 10 взрывов: отрави врага и подожги', need: 10, val: c('boom'), give: { item: ['wick', 1] }, after: ['stump', 'moth'] },
  // Белая пустошь
  { id: 'crab', name: 'Белый иней', text: 'Победи 10 соляных крабов', need: 10, run: 1, val: k('crab'), give: { coin: 320 }, zone: 'salt' },
  { id: 'raid', name: 'Награда за атамана', text: 'Победи 12 налётчиков', need: 12, run: 1, val: k('raider'), give: { item: ['ataman', 1] }, zone: 'salt' },
  { id: 'vult', name: 'Перед грозой', text: 'Победи 10 падальщиков', need: 10, run: 1, val: k('vult'), give: { coin: 320 }, zone: 'salt', after: ['crab'] },
  { id: 'worm', name: 'То, что тянет вниз', text: 'Победи Мать Червей, она ждёт на 10-й волне', need: 1, val: k('worm'), give: { coin: 320 }, zone: 'salt', boss: 1, after: ['crab'] },
  { id: 'witch', name: 'Договор на крови', text: 'Победи 8 соляных ведьм', need: 8, run: 1, val: k('witch'), give: { coin: 320 }, zone: 'salt' },
  { id: 'map', name: 'Карта без севера', text: 'Картограф застрял в пустоши без припасов', pay: { salt: 40, feather: 20, iron: 20 }, give: { item: ['compass', 1] }, zone: 'salt', after: ['raid'] },
  { id: 'anvil', name: 'Золотые руки', text: 'Улучши вещи в кузне 8 раз', need: 8, val: c('upg'), give: { item: ['everice', 1] }, zone: 'salt', after: ['craft'] },
  { id: 'crack', name: 'Стеклодув наоборот', text: 'Расколи 10 замёрзших врагов тяжёлым ударом', need: 10, val: c('shatter'), give: { item: ['everice', 1] }, after: ['crab'] },
  { id: 'arc', name: 'Поймать молнию', text: 'Устрой 15 замыканий: ударь умением с молнией по мокрому врагу. Мокнут под дождём', need: 15, val: c('arc'), give: { item: ['bolt', 1] }, after: ['vult'] },
  { id: 'solo', name: 'Один в поле', text: 'Победи босса отрядом из одного героя', need: 1, run: 1, val: c('solo'), give: { item: ['star', 1] }, after: ['worm'] },
  { id: 'book', name: 'Большая перемена', text: 'Выбери героям 12 узлов дерева', need: 12, val: c('node'), give: { item: ['queen', 1] }, after: ['triple'], zone: 'salt' },
  // Утонувшие склепы и звонница
  { id: 'skel', name: 'Лежать!', text: 'Победи 15 утопленников', need: 15, run: 1, val: k('skel'), give: { item: ['skull', 1] }, zone: 'crypt' },
  { id: 'warden', name: 'Ключ от последней двери', text: 'Победи Смотрителя склепа, он ждёт на 10-й волне', need: 1, val: k('warden'), give: { coin: 320 }, zone: 'crypt', boss: 1 },
  { id: 'grave', name: 'Имена на камне', text: 'Плакальщицы просят кость и серебро, чтобы вырезать имена заново', pay: { bone: 40, silver: 20 }, give: { item: ['star', 1] }, zone: 'crypt', after: ['skel'] },
  { id: 'myth', name: 'Живая легенда', text: 'Доведи героя до третьей ступени дерева: она открывается на 30 уровне', need: 1, val: s => s.heroes.filter(h => (h.laws || []).length >= 3).length, give: { item: ['wick', 1] }, zone: 'crypt', after: ['triple'] },
  { id: 'bell', name: 'Тишина закончилась', text: 'Победи Безголосого Звонаря', need: 1, val: k('bell'), give: { item: ['voice', 1] }, zone: 'tower', boss: 1 },
  // Письма от врагов и боссов. foe: кто пишет. Показываются в заказах
  { id: 'l_oak', foe: 'oak', name: 'До встречи, дровосеки', text: 'Старый Шепчун просит плед', pay: { pelt: 14, fiber: 14 }, give: { coin: 320 }, zone: 'forest' },
  { id: 'l_moth', foe: 'moth', name: 'Моль против моли', text: 'Победи 14 лунных молей', need: 14, run: 1, val: k('moth'), give: { coin: 320 }, zone: 'forest', after: ['craft'] },
  { id: 'l_tree', foe: 'treant', name: 'Верните дядю', text: 'Пенёк просит древесину. Он знает, чья она', pay: { wood: 50 }, give: { coin: 320 }, zone: 'forest', after: ['order'] },
  { id: 'l_wolf', foe: 'wolf', name: 'Стайное дело', text: 'Победи 15 кабанов', need: 15, run: 1, val: k('boar'), give: { coin: 320 }, zone: 'forest', after: ['oak'] },
  { id: 'l_boar', foe: 'boar', name: 'Ответный иск', text: 'Победи 15 серых волков', need: 15, run: 1, val: k('wolf'), give: { coin: 320 }, zone: 'forest', after: ['l_wolf'] },
  { id: 'l_hare', foe: 'hare', name: 'Это был не я', text: 'Победи ещё одного лунного зайца', need: 1, run: 1, val: k('hare'), give: { coin: 320 }, zone: 'forest', after: ['hare'] },
  { id: 'l_worm', foe: 'worm', name: 'Мама волнуется', text: 'Мать Червей просит шкуры на носки', pay: { pelt: 60, fiber: 40 }, give: { coin: 320 }, zone: 'salt' },
  { id: 'l_crab', foe: 'crab', name: 'Ходят неправильно', text: 'Победи 15 песчаных жуков', need: 15, run: 1, val: k('beetle'), give: { coin: 320 }, zone: 'salt', after: ['crab'] },
  { id: 'l_witch', foe: 'witch', name: 'Метла и предательство', text: 'Победи 15 налётчиков', need: 15, run: 1, val: k('raider'), give: { coin: 320 }, zone: 'salt', after: ['witch'] },
  { id: 'l_raid', foe: 'raider', name: 'Мы больше не дружим', text: 'Победи 15 соляных ведьм', need: 15, run: 1, val: k('witch'), give: { coin: 320 }, zone: 'salt', after: ['l_witch'] },
  { id: 'l_warden', foe: 'warden', name: 'Гости за триста лет', text: 'Смотритель склепа накрывает на стол', pay: { shroud: 25, silver: 15 }, give: { coin: 320 }, zone: 'crypt' },
  { id: 'l_skel', foe: 'skel', name: 'Щекотно', text: 'Победи 18 летучих мышей', need: 18, run: 1, val: k('bat'), give: { coin: 320 }, zone: 'crypt', after: ['skel'] },
  { id: 'l_mimic', foe: 'mimic', name: 'Просто сундук', text: 'Сундук просит положить внутрь серебро и янтарь', pay: { silver: 30, amber: 5 }, give: { coin: 320 }, zone: 'crypt', after: ['skel'] },
  { id: 'l_bell', foe: 'bell', name: 'Пустой конверт', text: 'Кто-то просит серебро и кость, но не говорит кто', pay: { silver: 40, bone: 40 }, give: { coin: 320 }, zone: 'crypt', after: ['warden'] },
];
D.quests.forEach(q => { if (q.pay) q.need = Object.values(q.pay).reduce((a, b) => a + b, 0); });
const mat = (id, name, col, text) => D.items[id] = { id, name, price: 500, icon: 'gem', col, text, kind: 'mat', quest: 1 };
mat('wick', 'Живой фитиль', ['#ff8a3d', '#ffe08a'], 'Горит без масла.');
mat('everice', 'Вечный лёд', ['#8fdcff', '#ffffff'], 'Не тает даже в кузне.');
mat('bolt', 'Пойманная молния', ['#7fb8ff', '#ffffff'], 'Гудит и просится наружу.');
mat('queen', 'Матка роя', ['#ffd23f', '#7a5a1f'], 'Жужжит во сне.');
mat('star', 'Осколок звезды', ['#b48cff', '#ffffff'], 'Весит больше, чем должен.');
// Особые вещи: mod добавляет свойство прямо в умение владельца
const rare = (id, name, slot, need, tier, st, mod, rec, text) => D.items[id] = { id, name, slot, need, tier, st, mod, rec, price: 1500, icon: 'gem', col: ['#ffcf5c', '#fff'], text, kind: 'gear', time: 120, rare: 1 };
rare('xhive', 'Осиное гнездо', 'w', 'bow', 3, { atk: 24, dex: 5 }, 'many', { queen: 1, wood: 30, feather: 10 }, 'Стрелы летят роем.');
rare('xstar', 'Упавшая звезда', 'w', 'sword', 3, { atk: 28, con: 5 }, 'grav', { star: 1, iron: 24, silver: 6 }, 'Стягивает врагов и бьёт сверху.');
rare('xwick', 'Посох первого фонаря', 'w', 'staff', 3, { atk: 24, int: 5, light: 6 }, 'fire', { wick: 1, amber: 3, wood: 30 }, 'Поджигает и рассеивает тьму на 6.');
rare('xice', 'Сосулька с крыши', 'w', 'dagger', 3, { atk: 25, dex: 5 }, 'ice', { everice: 1, salt: 24, iron: 10 }, 'Замораживает тех, кого не проткнула.');
rare('xbolt', 'Сердце грозы', 'n', '', 3, { int: 4, dex: 4, atk: 6 }, 'storm', { bolt: 1, iron: 14, amber: 2 }, 'Удары скачут между врагами.');
rare('rattle', 'Погремушка шута', 'o', '', 2, { crit: .04, dodge: .03 }, 'song', null, 'Умение повторяется.');
rare('voice', 'Голос колокола', 'n', '', 4, { atk: 16, hp: 90, light: 8 }, 'song', null, 'Умение повторяется, тьма слабее на 8.');
rare('spoon', 'Счастливая ложка', 'o', '', 1, { hp: 12, crit: .03 }, '', null, 'Награда за первую ковку.');
rare('innr', 'Амулет трактирщика', 'n', '', 1, { hp: 14, dex: 1 }, '', null, 'Награда за первый заказ.');
rare('door', 'Дверь от сторожки', 'o', '', 2, { hp: 34, def: 13 }, 'stone', null, 'Удар оглушает, отряд получает щит.');
rare('hop', 'Заячьи сапожки', 'b', '', 2, { dex: 5, dodge: .05, first: 1 }, '', null, 'Владелец начинает бой первым.');
rare('ataman', 'Шлем атамана', 'h', '', 2, { dex: 3, crit: .05 }, 'shadow', null, 'Убив врага, умение бьёт ещё раз.');
rare('compass', 'Компас не туда', 'n', '', 2, { dex: 4, atk: 5 }, 'aim', null, 'Умение пробивает врагов насквозь.');
rare('flask', 'Тройная колба', 'o', '', 2, { int: 4, atk: 4 }, 'arcane', null, 'Умение возвращает ману.');
rare('skull', 'Череп-советник', 'o', '', 3, { int: 6, atk: 10 }, 'death', null, 'Павшие враги встают на твою сторону.');
Object.assign(D.lore, {
  spoon: 'Кузнец ел ею сорок лет и ни разу не обжёгся. Теперь она твоя, а он перешёл на вилку.', innr: 'На обороте выбито: «Наливать до краёв». С кем договаривались, стёрлось.', door: 'Сторож ушёл и запер её за собой. Дверь пошла следом.', hop: 'Заяц отдал их сам. Сказал, что бегать больше не от кого.', ataman: 'Под ним всегда улыбались. Даже когда проигрывали.', compass: 'Показывает не на север, а туда, где тебя не ждут.', flask: 'Третье горлышко приделали позже. Стекло до сих пор спорит, куда лить.', skull: 'Даёт советы. Половина хороших, но он не говорит какая.',
  wick: 'Его вынули из фонаря в последнюю ночь, чтобы сберечь. Он так и не узнал, что фонарь погас.', everice: 'Кусок зимы, которую забыли выпустить. Внутри застыло чьё-то «подожди».', bolt: 'Молния зашла погреться и осталась.', queen: 'Рой без неё не знает, зачем он рой. Она тоже не знает, но жужжит уверенно.', star: 'Загадай желание. Только быстро, она тяжёлая.',
  xhive: 'Тетиву натягивают осторожно и бегут.', xstar: 'Кузнец ковал её лёжа: стоя рядом не получалось.', xwick: 'Смотритель опирался на него, когда поднимался зажигать. Ступеньки помнят стук.', xice: 'Висела над входом в таверну сто зим. Не упала ни на кого. Обидно.', xbolt: 'Бьётся чаще, если рядом кто-то врёт.', rattle: 'Шут гремел ею в тишине после удара. Ему казалось, что так будет честнее.', voice: 'То, что Звонарь искал девять лет, лежало у него в горле.',
});
for (const [i, t] of [['spoon', 'odd'], ['innr', 'shiny'], ['door', 'heavy'], ['door', 'odd'], ['hop', 'fur'], ['ataman', 'grim'], ['compass', 'shiny'], ['flask', 'odd'], ['skull', 'grim'], ['rattle', 'odd'], ['xhive', 'odd'], ['xice', 'grim'], ['xstar', 'heavy'], ['xstar', 'shiny'], ['xbolt', 'shiny'], ['voice', 'shiny'], ['xwick', 'shiny']]) (D.tags[i] = D.tags[i] || []).push(t);
}

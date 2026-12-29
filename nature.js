// Чудные вещи из простых материалов.
{
const thing = (id, name, slot, tier, st, law, rec, price, lore) => {
  D.items[id] = { id, name, slot, need: '', tier, st, law, rec, price, icon: 'gem', col: ['#8a7fc0', '#ffcf5c'], kind: 'gear', odd: 1, time: [0, 30, 90, 260, 500][tier] }; D.lore[id] = lore; D.tags[id] = ['odd'];
};
thing('wreath', 'Венок из крапивы', 'h', 1, { hp: 12, dex: 2 }, { reflect: .08 }, { fiber: 14 }, 60, 'Носить неприятно. Бить по нему ещё неприятнее.');
thing('kettle', 'Походный чайник', 'o', 1, { hp: 18 }, { over: .3 }, { copper: 10 }, 70, 'Свистит, когда враг близко. И когда далеко тоже.');
thing('sandbag', 'Мешочек песка', 'n', 2, { dex: 4 }, { dodge: .05 }, { pelt: 10, fiber: 10 }, 240, 'В глаза. Нечестно. Работает.');
thing('lens', 'Увеличительное стекло', 'o', 2, { crit: .05, int: 3 }, { critover: 1.5 }, { copper: 14, wood: 6 }, 280, 'Через него видно слабое место. И муравьёв.');
thing('cloudjar', 'Туча в банке', 'o', 3, { int: 6, atk: 8 }, { repeat: .08 }, { iron: 14, copper: 20 }, 820, 'Гремит по ночам. Соседи думают на тебя.');
}

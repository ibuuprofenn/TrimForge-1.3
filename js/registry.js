export const VERSION = '26.3';
export const slots = {
  helmet: 'Шлем',
  chestplate: 'Нагрудник',
  leggings: 'Поножи',
  boots: 'Ботинки'
};
export const armor = {
  netherite: {
    name: 'Незерит',
    color: '#54505f'
  },
  diamond: {
    name: 'Алмаз',
    color: '#43c8c4'
  },
  iron: {
    name: 'Железо',
    color: '#c6cbd1'
  },
  gold: {
    name: 'Золото',
    color: '#f3bd4e',
    item: 'golden'
  },
  copper: {
    name: 'Медь',
    color: '#cd805e'
  },
  chainmail: {
    name: 'Кольчуга',
    color: '#9ba3aa'
  },
  leather: {
    name: 'Кожа',
    color: '#a46d49'
  },
  turtle: {
    name: 'Черепаший панцирь',
    color: '#6c9f61',
    slots: ['helmet'],
    itemId: 'turtle_helmet'
  },
  none: {
    name: 'Без брони',
    color: '#393b40'
  }
};
export const ores = {
  gold: ['Золото', '#ffc846'],
  quartz: ['Кварц', '#eee6da'],
  iron: ['Железо', '#bcc2ce'],
  netherite: ['Незерит', '#736779'],
  redstone: ['Редстоун', '#d44749'],
  copper: ['Медь', '#dc8a63'],
  emerald: ['Изумруд', '#48c580'],
  diamond: ['Алмаз', '#52d6d7'],
  lapis: ['Лазурит', '#4974c8'],
  amethyst: ['Аметист', '#ad86dc'],
  resin: ['Смола', '#f98a35']
};
export const patterns = {
  spire: ['Шпиль'],
  sentry: ['Страж'],
  dune: ['Дюна'],
  coast: ['Берег'],
  wild: ['Дебри'],
  ward: ['Хранитель'],
  eye: ['Око'],
  vex: ['Вредина'],
  tide: ['Прилив'],
  snout: ['Рыло'],
  rib: ['Ребро'],
  silence: ['Тишина'],
  wayfinder: ['Искатель'],
  shaper: ['Скульптор'],
  raiser: ['Собиратель'],
  host: ['Вождь'],
  flow: ['Поток'],
  bolt: ['Ось'],
  none: ['Без отделки']
};
export const poses = {
  stand: 'Стойка',
  walk: 'Ходьба',
  run: 'Бег',
  sneak: 'Присед',
  combat: 'Боевая стойка',
  tpose: 'T-pose'
};
export const validArmor = (slot, id) => Object.hasOwn(armor, id) && (!armor[id].slots || armor[id].slots.includes(
  slot));
export function defaultBuild() {
  return Object.fromEntries(Object.keys(slots).map(slot => [slot, {
    base: 'netherite',
    pattern: 'spire',
    ore: 'gold',
    dye: '#a4714f'
  }]));
}
export const trimColors = {
  amethyst: ["#c98ff3", "#9a5cc6", "#6c49aa", "#523687", "#422776", "#361c6a", "#240c53", "#17063b"],
  base: ["#e0e0e0", "#c0c0c0", "#a0a0a0", "#808080", "#606060", "#404040", "#202020", "#000000"],
  copper: ["#e3826c", "#b4684d", "#9a472c", "#793c28", "#6d3420", "#5f2b18", "#4c2010", "#3d180b"],
  copper_darker: ["#7b4135", "#6b3628", "#592a19", "#4c2416", "#401e11", "#36190f", "#29140c", "#1b0e08"],
  diamond: ["#cbfff5", "#6eecd2", "#2cbaa8", "#1d969a", "#0c788d", "#076578", "#04515f", "#013c47"],
  diamond_darker: ["#15b3a1", "#0a9ca1", "#048185", "#027472", "#065d5b", "#095148", "#034642", "#04403e"],
  emerald: ["#82f6ad", "#0ec754", "#11a036", "#107b24", "#0e7222", "#09631b", "#035013", "#023d0e"],
  gold: ["#fffd90", "#ecd93f", "#deb12d", "#b16712", "#a0450a", "#803503", "#712d00", "#572300"],
  gold_darker: ["#c29c2a", "#ba8327", "#a35f14", "#89470c", "#803503", "#712d00", "#572300", "#3e1b03"],
  iron: ["#c5d2d4", "#bfc9c8", "#9daaaa", "#7b8989", "#717d7d", "#657070", "#576363", "#465151"],
  iron_darker: ["#a2b0b3", "#8a9291", "#6f7676", "#576363", "#3d4949", "#313b3b", "#2b3434", "#1d2828"],
  lapis: ["#416e97", "#1c4d9c", "#21497b", "#123365", "#112e63", "#0c285a", "#091e45", "#051636"],
  netherite: ["#5a575a", "#443a3b", "#312e31", "#2f2727", "#231e1e", "#1a1616", "#100c0c", "#090707"],
  netherite_darker: ["#2e2829", "#282425", "#281d1d", "#241a1a", "#1f1717", "#1d1313", "#140f0f", "#0b0909"],
  quartz: ["#f2efed", "#f6eadf", "#e3dbc4", "#b6ad96", "#908e80", "#656156", "#45433c", "#2a2822"],
  redstone: ["#e62008", "#bd2008", "#971607", "#781101", "#650b01", "#520d06", "#360803", "#1d0502"],
  resin: ["#ffc354", "#f69f3b", "#f0852a", "#ec7214", "#db5f10", "#c7490a", "#a53b11", "#802a1a"],
};
export function palette(id, base) {
  return trimColors[id === base ? id + "_darker" : id] ?? trimColors[id];
}

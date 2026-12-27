import type { Group, Item, Level } from './Ocean';

export function group(key: Group['key'], members: Item[], examples = 0, hidden = examples === 2): Group {
    return { key, members, examples, hidden };
}

type Stage = Pick<Level, 'id' | 'name' | 'targetSeconds' | 'groups' | 'shells' | 'reserve'> & {
    merges: Item[];
    doubleShells?: Item[];
    tutorial?: string;
};

// One painting per page, with two levels at each stop.
export const itinerary = [
    { name: 'Лазурная лагуна', art: 'sea01', shade: '#00548b', light: '#92fcff', visitor: 'dolphin',
      stops: ['Белый пляж', 'У причала', 'Мелководье', 'Скала звёзд', 'Ракушки'] },
    { name: 'Коралловый риф', art: 'sea02', shade: '#104a85', light: '#ffbd96', visitor: 'fish',
      stops: ['Олений рог', 'Алые чаши', 'Сад актиний', 'Красная арка', 'Розовый риф'] },
    { name: 'Подводный лес', art: 'sea03', shade: '#014f51', light: '#c4ff87', visitor: 'ray',
      stops: ['Светлая опушка', 'Лес коньков', 'Зелёный свод', 'Тихая чаща', 'Мшистые камни'] },
    { name: 'Черепашья бухта', art: 'sea04', shade: '#105887', light: '#a2f9ef', visitor: 'turtle',
      stops: ['Утёс черепах', 'Меловая арка', 'Морской луг', 'Пляж ракушек', 'Ясли черепашат'] },
    { name: 'Затонувший корабль', art: 'sea05', shade: '#173e63', light: '#ffda7c', visitor: 'shark',
      stops: ['Якорная цепь', 'Нос галеона', 'У штурвала', 'Старые бочки', 'Клад капитана'] },
    { name: 'Сад медуз', art: 'sea06', shade: '#482779', light: '#ffb1eb', visitor: 'jelly',
      stops: ['Шёлковый купол', 'Сиреневый свет', 'Розовая стая', 'Лунные ленты', 'Ночной сад'] },
    { name: 'Атлантида', art: 'sea07', shade: '#064c72', light: '#83fff3', visitor: 'ray',
      stops: ['Золотая арка', 'Аллея колонн', 'Храм приливов', 'Ступени дворца', 'Кристаллы'] },
    { name: 'Долина китов', art: 'sea08', shade: '#112e73', light: '#91ceff', visitor: 'whale',
      stops: ['Песня кита', 'Синий каньон', 'Путь гигантов', 'Зал эха', 'Дно долины'] },
    { name: 'Подводный вулкан', art: 'sea09', shade: '#402849', light: '#ff995d', visitor: 'shark',
      stops: ['Чёрные скалы', 'Раскол', 'Жерло вулкана', 'Гейзеры', 'Огненный поток'] },
    { name: 'Жемчужная бездна', art: 'sea10', shade: '#35206a', light: '#cda3ff', visitor: 'whale',
      stops: ['Сумеречный грот', 'Морские огни', 'Лунный цветок', 'Тайный сад', 'Сердце Океана'] },
] as const;
export type Place = typeof itinerary[number];

// Members before the example count are already in the goal. The reserve lists
// raw bubbles in arrival order. Only the final positions are shuffled in play.
// 'shells' unlock after the first group, 'doubleShells' after the second.
export const stages: Stage[] = [

    // 11–20 · Коралловый риф
    {
        id: 11, name: 'Пикник у воды', targetSeconds: 79,
        tutorial: 'Соедините рожок и шарик мороженого',
        groups: [
            group('sand', ['spade', 'mold', 'bucket', 'rake'], 2),
            group('treats', ['pineapple', 'drink', 'watermelon', 'iceCream'], 1),
            group('birds', ['pelican', 'gull', 'puffin', 'penguin']),
        ],
        merges: ['bucket', 'iceCream'],
        shells: ['gull', 'penguin'],
        reserve: ['pail', 'drink', 'puffin'],
    },
    {
        id: 12, name: 'Солнечные зайчики', targetSeconds: 78,
        groups: [
            group('sun', ['sunscreen', 'umbrella', 'hat', 'glasses']),
            group('sea', ['jellyfish', 'starfish', 'turtle', 'dolphin'], 2),
            group('treats', ['iceCream', 'pineapple', 'drink', 'watermelon'], 1),
        ],
        merges: ['glasses', 'drink'],
        shells: ['sunscreen', 'straw'],
        reserve: ['hat', 'umbrella', 'pineapple'],
    },
    {
        id: 13, name: 'Парус на горизонте', targetSeconds: 77,
        groups: [
            group('boats', ['boat', 'sailboat', 'liner', 'submarine'], 1),
            group('fishing', ['float', 'net', 'rod', 'hook']),
            group('ship', ['sail', 'anchor', 'wheel'], 1),
        ],
        merges: ['sailboat', 'rod'],
        shells: ['submarine', 'pole'],
        reserve: ['liner', 'net', 'hook'],
    },
    {
        id: 14, name: 'Вахта на пристани', targetSeconds: 76,
        groups: [
            group('cargo', ['container', 'crate', 'sack', 'barrel'], 2),
            group('boats', ['liner', 'sailboat', 'submarine', 'boat']),
            group('rescue', ['whistle', 'flare', 'vest', 'lifebuoy'], 1),
        ],
        merges: ['lifebuoy', 'barrel'],
        shells: ['flare', 'ringFloat'],
        reserve: ['vest', 'submarine', 'liner'],
    },
    {
        id: 15, name: 'Охота за кадром', targetSeconds: 76,
        groups: [
            group('photo', ['flash', 'film', 'tripod', 'camera']),
            group('fish', ['clownfish', 'butterfly', 'ray', 'seahorse'], 2),
            group('scuba', ['snorkel', 'tank', 'fins', 'mask'], 1),
        ],
        merges: ['camera', 'mask'],
        shells: ['fins', 'cameraBody'],
        reserve: ['seahorse', 'flash', 'film'],
    },
    {
        id: 16, name: 'В крабьей норе', targetSeconds: 75,
        groups: [
            group('crustaceans', ['hermit', 'shrimp', 'crab', 'lobster'], 1),
            group('fishing', ['hook', 'net', 'float', 'rod'], 2),
            group('boats', ['submarine', 'sailboat', 'liner', 'boat']),
        ],
        merges: ['rod', 'submarine'],
        shells: ['pole', 'shrimp'],
        reserve: ['float', 'crab', 'lobster'],
    },
    {
        id: 17, name: 'Забытый багаж', targetSeconds: 74,
        groups: [
            group('gold', ['cup', 'crown', 'jewel', 'treasure'], 2),
            group('ship', ['sail', 'wheel', 'anchor'], 1),
            group('cargo', ['sack', 'crate', 'barrel', 'container']),
        ],
        merges: ['treasure', 'jewel', 'barrel'],
        shells: ['hoops', 'anchor'],
        reserve: ['wheel', 'trunk', 'key'],
    },
    {
        id: 18, name: 'Потерянный курс', targetSeconds: 73,
        groups: [
            group('nav', ['chart', 'compass', 'scope']),
            group('birds', ['puffin', 'pelican', 'penguin', 'gull'], 1),
            group('rescue', ['vest', 'flare', 'whistle', 'lifebuoy'], 2),
        ],
        merges: ['compass', 'chart', 'lifebuoy'],
        shells: ['dial', 'whistle'],
        reserve: ['rope', 'ringFloat', 'scope'],
    },
    {
        id: 19, name: 'Съёмка у склона', targetSeconds: 79,
        groups: [
            group('mammals', ['dolphin', 'whale', 'seal', 'walrus']),
            group('scuba', ['snorkel', 'fins', 'mask', 'tank'], 2),
            group('photo', ['flash', 'film', 'camera', 'tripod']),
        ],
        merges: ['mask', 'camera'],
        shells: ['seal', 'lens'],
        reserve: ['flash', 'tripod', 'whale', 'film'],
    },
    {
        id: 20, name: 'Хрустальный грот', targetSeconds: 78,
        groups: [
            group('mollusks', ['snail', 'squid', 'octopus', 'nautilus'], 1),
            group('gold', ['ruby', 'diadem', 'cup', 'jewel']),
            group('boats', ['boat', 'sailboat', 'liner', 'submarine'], 2),
        ],
        merges: ['jewel', 'diadem', 'submarine'],
        shells: ['ruby', 'periscope'],
        reserve: ['sapphire', 'setting', 'liner', 'cup'],
    },

    // 21–30 · Подводный лес
    {
        id: 21, name: 'Ветер для сёрфа', targetSeconds: 78,
        tutorial: 'Чтобы надуть мяч, найдите насос',
        groups: [
            group('sport', ['ball', 'paddles', 'disc', 'surfboard']),
            group('sun', ['umbrella', 'hat', 'glasses', 'sunscreen'], 2),
            group('birds', ['gull', 'penguin', 'pelican', 'puffin'], 1),
        ],
        merges: ['surfboard', 'ball', 'glasses'],
        shells: ['disc', 'frame'],
        reserve: ['paddles', 'skeg', 'deck', 'sunscreen'],
    },
    {
        id: 22, name: 'Соревнования на песке', targetSeconds: 77,
        groups: [
            group('sand', ['spade', 'mold', 'rake', 'bucket'], 2),
            group('sport', ['ball', 'surfboard', 'paddles', 'disc']),
            group('rescue', ['vest', 'lifebuoy', 'whistle', 'flare'], 1),
        ],
        merges: ['bucket', 'ball', 'lifebuoy'],
        shells: ['surfboard', 'flatBall'],
        reserve: ['disc', 'whistle', 'paddles', 'flare'],
    },
    {
        id: 23, name: 'Снимок на память', targetSeconds: 77,
        groups: [
            group('boats', ['liner', 'sailboat', 'boat', 'submarine']),
            group('photo', ['film', 'tripod', 'flash', 'camera'], 2),
            group('cargo', ['sack', 'container', 'barrel', 'crate'], 1),
        ],
        merges: ['camera', 'barrel', 'sailboat'],
        shells: ['submarine', 'staves'],
        reserve: ['boat', 'crate', 'liner', 'container'],
    },
    {
        id: 24, name: 'Остров на карте', targetSeconds: 76,
        groups: [
            group('nav', ['scope', 'compass', 'chart'], 1),
            group('fishing', ['rod', 'hook', 'float', 'net']),
            group('sea', ['crab', 'octopus', 'turtle', 'jellyfish'], 1),
        ],
        merges: ['chart', 'compass', 'rod'],
        shells: ['dial', 'net'],
        reserve: ['chartB', 'jellyfish', 'hook', 'chartA'],
    },
    {
        id: 25, name: 'Узор на раковине', targetSeconds: 76,
        groups: [
            group('mollusks', ['octopus', 'squid', 'snail', 'nautilus'], 2),
            group('photo', ['film', 'flash', 'camera', 'tripod']),
            group('treats', ['pineapple', 'drink', 'iceCream', 'watermelon'], 1),
        ],
        merges: ['camera', 'drink', 'iceCream'],
        shells: ['scoop', 'film'],
        reserve: ['tripod', 'snail', 'nautilus', 'watermelon'],
    },
    {
        id: 26, name: 'Скаты на отмели', targetSeconds: 75,
        groups: [
            group('fish', ['clownfish', 'puffer', 'shark', 'ray']),
            group('boats', ['boat', 'liner', 'submarine', 'sailboat'], 2),
            group('rescue', ['whistle', 'lifebuoy', 'flare', 'vest'], 1),
        ],
        merges: ['submarine', 'sailboat', 'lifebuoy'],
        shells: ['ray', 'ringFloat'],
        reserve: ['shark', 'puffer', 'clownfish', 'flare'],
    },
    {
        id: 27, name: 'Вскрыть сундук', targetSeconds: 75,
        groups: [
            group('gold', ['ruby', 'cup', 'diadem', 'treasure']),
            group('scuba', ['snorkel', 'mask', 'tank', 'fins'], 1),
            group('ship', ['sail', 'wheel', 'anchor'], 1),
        ],
        merges: ['treasure', 'diadem', 'mask'],
        shells: ['ruby', 'trunk'],
        reserve: ['setting', 'tank', 'anchor', 'key'],
    },
    {
        id: 28, name: 'Клад контрабандиста', targetSeconds: 74,
        groups: [
            group('cargo', ['container', 'crate', 'barrel', 'sack'], 2),
            group('gold', ['crown', 'cup', 'coins', 'jewel'], 1),
            group('fishing', ['float', 'rod', 'net', 'hook']),
        ],
        merges: ['barrel', 'rod', 'jewel'],
        shells: ['velvet', 'float'],
        reserve: ['coins', 'sack', 'hook', 'net'],
    },
    {
        id: 29, name: 'Ночные огни', targetSeconds: 74,
        groups: [
            group('nav', ['scope', 'chart', 'compass']),
            group('photo', ['film', 'tripod', 'camera', 'flash'], 2),
            group('crustaceans', ['lobster', 'hermit', 'shrimp', 'crab']),
        ],
        merges: ['camera', 'compass', 'chart'],
        shells: ['needle', 'hermit'],
        reserve: ['lobster', 'scope', 'shrimp', 'crab'],
    },
    {
        id: 30, name: 'Стражи пролива', targetSeconds: 73,
        groups: [
            group('rescue', ['vest', 'flare', 'lifebuoy', 'whistle'], 2),
            group('mammals', ['dolphin', 'seal', 'whale', 'walrus'], 1),
            group('boats', ['boat', 'liner', 'submarine', 'sailboat']),
        ],
        merges: ['lifebuoy', 'submarine', 'sailboat'],
        shells: ['seal', 'ringFloat'],
        reserve: ['hull', 'boat', 'periscope', 'whale'],
    },

    // 31–40 · Черепашья бухта
    {
        id: 31, name: 'Кокосовая роща', targetSeconds: 79,
        tutorial: 'Шарики всплывут ещё два раза',
        groups: [
            group('treats', ['watermelon', 'pineapple', 'drink', 'iceCream']),
            group('sand', ['mold', 'rake', 'spade', 'bucket'], 1),
            group('sun', ['sunscreen', 'hat', 'umbrella', 'glasses'], 1),
        ],
        merges: ['bucket', 'drink', 'glasses'],
        shells: ['frame', 'iceCream'],
        reserve: ['straw', 'umbrella', 'pineapple', 'hat', 'watermelon'],
    },
    {
        id: 32, name: 'Мяч за бортом', targetSeconds: 78,
        groups: [
            group('rescue', ['lifebuoy', 'vest', 'whistle', 'flare']),
            group('sport', ['paddles', 'disc', 'surfboard', 'ball'], 2),
            group('boats', ['submarine', 'boat', 'liner', 'sailboat'], 1),
        ],
        merges: ['lifebuoy', 'ball', 'surfboard', 'sailboat'],
        shells: ['flatBall', 'pump', 'flare'],
        reserve: ['keel', 'mast', 'whistle', 'vest', 'boat'],
    },
    {
        id: 33, name: 'Время отплытия', targetSeconds: 78,
        groups: [
            group('cargo', ['crate', 'sack', 'barrel', 'container'], 1),
            group('fishing', ['float', 'rod', 'net', 'hook']),
            group('boats', ['liner', 'boat', 'submarine', 'sailboat'], 1),
        ],
        merges: ['barrel', 'rod', 'sailboat'],
        shells: ['net', 'mast'],
        reserve: ['float', 'submarine', 'sack', 'boat', 'hook'],
    },
    {
        id: 34, name: 'Старый маяк', targetSeconds: 77,
        groups: [
            group('birds', ['penguin', 'puffin', 'gull', 'pelican'], 1),
            group('nav', ['scope', 'chart', 'compass']),
            group('boats', ['liner', 'boat', 'sailboat', 'submarine'], 1),
        ],
        merges: ['chart', 'compass', 'sailboat', 'submarine'],
        shells: ['keel', 'chartB', 'chartA'],
        reserve: ['dial', 'needle', 'boat', 'mast', 'gull'],
    },
    {
        id: 35, name: 'Съёмка на мелководье', targetSeconds: 77,
        groups: [
            group('sea', ['jellyfish', 'turtle', 'seahorse', 'starfish']),
            group('boats', ['liner', 'submarine', 'boat', 'sailboat'], 1),
            group('photo', ['film', 'camera', 'flash', 'tripod'], 1),
        ],
        merges: ['sailboat', 'submarine', 'camera'],
        shells: ['jellyfish', 'keel'],
        reserve: ['flash', 'turtle', 'boat', 'tripod', 'starfish'],
    },
    {
        id: 36, name: 'Косяк у буйка', targetSeconds: 77,
        groups: [
            group('fish', ['butterfly', 'puffer', 'ray', 'seahorse'], 2),
            group('scuba', ['tank', 'mask', 'fins', 'snorkel']),
            group('treats', ['pineapple', 'watermelon', 'iceCream', 'drink']),
        ],
        merges: ['mask', 'iceCream', 'drink'],
        shells: ['tank', 'cone', 'watermelon'],
        reserve: ['snorkel', 'fins', 'pineapple', 'seahorse', 'scoop'],
    },
    {
        id: 37, name: 'Под замком', targetSeconds: 76,
        groups: [
            group('nav', ['scope', 'compass', 'chart'], 1),
            group('cargo', ['sack', 'barrel', 'crate', 'container']),
            group('gold', ['coins', 'crown', 'treasure', 'cup'], 1),
        ],
        merges: ['chart', 'compass', 'barrel', 'treasure'],
        shells: ['dial', 'container'],
        reserve: ['hoops', 'sack', 'crate', 'chartA', 'chartB'],
    },
    {
        id: 38, name: 'Каюта фотографа', targetSeconds: 76,
        groups: [
            group('photo', ['flash', 'camera', 'film', 'tripod']),
            group('gold', ['ruby', 'cup', 'jewel', 'treasure'], 1),
            group('ship', ['sail', 'anchor', 'wheel']),
        ],
        merges: ['camera', 'jewel', 'treasure'],
        shells: ['sail', 'velvet', 'pearlLoose'],
        reserve: ['flash', 'tripod', 'film', 'cup', 'wheel'],
    },
    {
        id: 39, name: 'След осьминога', targetSeconds: 75,
        groups: [
            group('mollusks', ['octopus', 'nautilus', 'squid', 'snail'], 1),
            group('nav', ['scope', 'chart', 'compass']),
            group('scuba', ['mask', 'snorkel', 'tank', 'fins']),
        ],
        merges: ['mask', 'chart', 'compass'],
        shells: ['tank', 'snorkel', 'scope'],
        reserve: ['rim', 'chartB', 'nautilus', 'chartA', 'lens'],
    },
    {
        id: 40, name: 'Корона приливов', targetSeconds: 75,
        groups: [
            group('gold', ['treasure', 'ruby', 'diadem', 'coins']),
            group('crustaceans', ['crab', 'lobster', 'shrimp', 'hermit'], 2),
            group('boats', ['boat', 'sailboat', 'submarine', 'liner'], 1),
        ],
        merges: ['diadem', 'treasure', 'sailboat', 'submarine'],
        shells: ['periscope', 'ruby', 'trunk'],
        reserve: ['mast', 'coins', 'keel', 'key', 'liner'],
    },

    // 41–50 · Затонувший корабль
    {
        id: 41, name: 'Двойной замок', targetSeconds: 69,
        tutorial: 'Раковина с двумя замками\nоткроется после второй группы',
        groups: [
            group('sand', ['rake', 'spade', 'bucket', 'mold'], 2),
            group('sport', ['paddles', 'surfboard', 'disc', 'ball']),
            group('sun', ['hat', 'umbrella', 'sunscreen', 'glasses'], 1),
        ],
        merges: ['bucket', 'ball', 'glasses'],
        shells: ['surfboard', 'frame'], doubleShells: ['sunscreen'],
        reserve: ['flatBall', 'disc', 'paddles', 'shades'],
    },
    {
        id: 42, name: 'Полдень в лагуне', targetSeconds: 74,
        groups: [
            group('treats', ['pineapple', 'drink', 'iceCream', 'watermelon'], 1),
            group('sport', ['paddles', 'disc', 'ball', 'surfboard'], 2),
            group('photo', ['tripod', 'camera', 'flash', 'film']),
        ],
        merges: ['drink', 'iceCream', 'surfboard', 'camera'],
        shells: ['straw'], doubleShells: ['film'],
        reserve: ['ball', 'watermelon', 'coconut', 'flash', 'objective'],
    },
    {
        id: 43, name: 'Рыбацкая гонка', targetSeconds: 79,
        groups: [
            group('fishing', ['hook', 'float', 'net', 'rod'], 2),
            group('rescue', ['whistle', 'lifebuoy', 'vest', 'flare']),
            group('boats', ['liner', 'boat', 'sailboat', 'submarine']),
        ],
        merges: ['rod', 'lifebuoy', 'sailboat', 'submarine'],
        shells: ['reel', 'whistle'],
        reserve: ['vest', 'liner', 'flare', 'pole', 'boat', 'ringFloat'],
    },
    {
        id: 44, name: 'Сигнал с маяка', targetSeconds: 79,
        groups: [
            group('rescue', ['flare', 'whistle', 'vest', 'lifebuoy'], 1),
            group('nav', ['scope', 'compass', 'chart']),
            group('cargo', ['container', 'barrel', 'crate', 'sack']),
        ],
        merges: ['lifebuoy', 'chart', 'compass', 'barrel'],
        shells: ['needle', 'sack'], doubleShells: ['container'],
        reserve: ['scope', 'chartA', 'dial', 'crate', 'chartB', 'hoops'],
    },
    {
        id: 45, name: 'Морская прогулка', targetSeconds: 73,
        groups: [
            group('boats', ['liner', 'boat', 'submarine', 'sailboat'], 2),
            group('sea', ['jellyfish', 'octopus', 'whale', 'dolphin']),
            group('treats', ['pineapple', 'watermelon', 'iceCream', 'drink'], 1),
        ],
        merges: ['sailboat', 'submarine', 'drink', 'iceCream'],
        shells: ['cone', 'mast', 'keel'],
        reserve: ['jellyfish', 'octopus', 'whale', 'scoop', 'watermelon'],
    },
    {
        id: 46, name: 'Погоня за коньком', targetSeconds: 72,
        groups: [
            group('fish', ['butterfly', 'shark', 'puffer', 'seahorse']),
            group('photo', ['camera', 'film', 'tripod', 'flash']),
            group('nav', ['scope', 'compass', 'chart'], 1),
        ],
        merges: ['camera', 'chart', 'compass'],
        shells: ['seahorse', 'film'], doubleShells: ['cameraBody'],
        reserve: ['shark', 'tripod', 'objective', 'puffer', 'flash'],
    },
    {
        id: 47, name: 'Бортовой журнал', targetSeconds: 72,
        groups: [
            group('nav', ['scope', 'chart', 'compass']),
            group('gold', ['cup', 'jewel', 'treasure', 'ruby'], 1),
            group('ship', ['anchor', 'wheel', 'sail']),
        ],
        merges: ['chart', 'compass', 'treasure', 'jewel'],
        shells: ['anchor', 'trunk'],
        reserve: ['chartA', 'chartB', 'velvet', 'key', 'ruby'],
    },
    {
        id: 48, name: 'На дне трюма', targetSeconds: 77,
        groups: [
            group('scuba', ['snorkel', 'mask', 'fins', 'tank'], 1),
            group('cargo', ['crate', 'container', 'barrel', 'sack']),
            group('boats', ['liner', 'submarine', 'sailboat', 'boat'], 1),
        ],
        merges: ['mask', 'barrel', 'sailboat', 'submarine'],
        shells: ['tank', 'fins'], doubleShells: ['keel'],
        reserve: ['sack', 'boat', 'container', 'hoops', 'staves', 'mast'],
    },
    {
        id: 49, name: 'Наутилус', targetSeconds: 71,
        groups: [
            group('boats', ['sailboat', 'submarine', 'boat', 'liner']),
            group('mollusks', ['squid', 'snail', 'nautilus', 'octopus'], 1),
            group('photo', ['tripod', 'camera', 'flash', 'film'], 1),
        ],
        merges: ['submarine', 'sailboat', 'camera'],
        shells: ['snail', 'liner'], doubleShells: ['periscope'],
        reserve: ['octopus', 'flash', 'boat', 'hull', 'film'],
    },
    {
        id: 50, name: 'Печать капитана', targetSeconds: 76,
        groups: [
            group('gold', ['cup', 'diadem', 'jewel', 'treasure']),
            group('rescue', ['vest', 'flare', 'whistle', 'lifebuoy'], 2),
            group('scuba', ['fins', 'tank', 'snorkel', 'mask']),
        ],
        merges: ['diadem', 'treasure', 'jewel', 'lifebuoy'],
        shells: ['mask', 'cup'], doubleShells: ['trunk'],
        reserve: ['fins', 'tank', 'pearlLoose', 'setting', 'key', 'velvet'],
    },

    // 51–60 · Сад медуз
    {
        id: 51, name: 'Кубок побережья', targetSeconds: 76,
        groups: [
            group('gold', ['cup', 'coins', 'diadem', 'jewel'], 2),
            group('sport', ['paddles', 'surfboard', 'disc', 'ball']),
            group('birds', ['gull', 'puffin', 'penguin', 'pelican']),
        ],
        merges: ['ball', 'surfboard', 'diadem', 'jewel'],
        shells: ['gull', 'sapphire', 'setting'],
        reserve: ['pump', 'disc', 'flatBall', 'skeg', 'deck', 'pelican'],
    },
    {
        id: 52, name: 'Пляжное кафе', targetSeconds: 75,
        groups: [
            group('photo', ['flash', 'tripod', 'camera', 'film']),
            group('sun', ['sunscreen', 'umbrella', 'glasses', 'hat'], 1),
            group('treats', ['watermelon', 'drink', 'iceCream', 'pineapple'], 1),
        ],
        merges: ['glasses', 'drink', 'iceCream', 'camera'],
        shells: ['frame', 'tripod'], doubleShells: ['flash'],
        reserve: ['pineapple', 'hat', 'shades', 'cameraBody', 'umbrella', 'objective'],
    },
    {
        id: 53, name: 'Гонка за ветром', targetSeconds: 74,
        groups: [
            group('sport', ['paddles', 'ball', 'surfboard', 'disc'], 1),
            group('boats', ['liner', 'boat', 'sailboat', 'submarine']),
            group('ship', ['wheel', 'anchor', 'sail']),
        ],
        merges: ['ball', 'surfboard', 'submarine', 'sailboat'],
        shells: ['skeg', 'deck'], doubleShells: ['boat'],
        reserve: ['periscope', 'hull', 'anchor', 'sail', 'disc', 'liner'],
    },
    {
        id: 54, name: 'Курс на юг', targetSeconds: 74,
        groups: [
            group('cargo', ['sack', 'container', 'barrel', 'crate']),
            group('nav', ['chart', 'compass', 'scope']),
            group('treats', ['pineapple', 'watermelon', 'iceCream', 'drink'], 1),
        ],
        merges: ['barrel', 'compass', 'chart', 'drink'],
        shells: ['hoops', 'sack', 'chartB'],
        reserve: ['coconut', 'straw', 'watermelon', 'chartA', 'staves', 'scope'],
    },
    {
        id: 55, name: 'Коралловые ворота', targetSeconds: 73,
        groups: [
            group('boats', ['boat', 'submarine', 'liner', 'sailboat'], 1),
            group('scuba', ['tank', 'mask', 'fins', 'snorkel']),
            group('fish', ['butterfly', 'shark', 'ray', 'clownfish']),
        ],
        merges: ['sailboat', 'submarine', 'mask'],
        shells: ['mast', 'fins'], doubleShells: ['snorkel'],
        reserve: ['liner', 'tank', 'shark', 'ray', 'butterfly', 'keel'],
    },
    {
        id: 56, name: 'Ловцы жемчуга', targetSeconds: 73,
        groups: [
            group('fishing', ['net', 'float', 'rod', 'hook'], 1),
            group('gold', ['jewel', 'treasure', 'ruby', 'diadem']),
            group('mollusks', ['nautilus', 'snail', 'squid', 'octopus'], 1),
        ],
        merges: ['rod', 'jewel', 'treasure', 'diadem'],
        shells: ['snail', 'ruby'], doubleShells: ['key'],
        reserve: ['squid', 'hook', 'float', 'sapphire', 'trunk', 'setting'],
    },
    {
        id: 57, name: 'Вторая палуба', targetSeconds: 72,
        groups: [
            group('cargo', ['sack', 'crate', 'barrel', 'container'], 2),
            group('gold', ['cup', 'coins', 'treasure', 'diadem']),
            group('boats', ['boat', 'sailboat', 'liner', 'submarine'], 1),
        ],
        merges: ['barrel', 'treasure', 'diadem', 'sailboat', 'submarine'],
        shells: ['key', 'hull', 'liner'],
        reserve: ['trunk', 'cup', 'keel', 'coins', 'sapphire', 'mast'],
    },
    {
        id: 58, name: 'Что скрыл туман', targetSeconds: 72,
        groups: [
            group('nav', ['chart', 'scope', 'compass']),
            group('rescue', ['whistle', 'flare', 'vest', 'lifebuoy'], 1),
            group('photo', ['flash', 'tripod', 'camera', 'film']),
        ],
        merges: ['chart', 'compass', 'lifebuoy', 'camera'],
        shells: ['chartA', 'flare'], doubleShells: ['rope'],
        reserve: ['film', 'tripod', 'scope', 'ringFloat', 'chartB', 'flash'],
    },
    {
        id: 59, name: 'В поисках кита', targetSeconds: 71,
        groups: [
            group('mammals', ['dolphin', 'whale', 'seal', 'walrus']),
            group('nav', ['scope', 'compass', 'chart'], 1),
            group('boats', ['boat', 'liner', 'sailboat', 'submarine']),
        ],
        merges: ['chart', 'compass', 'sailboat', 'submarine'],
        shells: ['whale', 'liner'], doubleShells: ['boat'],
        reserve: ['dolphin', 'chartB', 'chartA', 'periscope', 'walrus', 'hull'],
    },
    {
        id: 60, name: 'Сердце вулкана', targetSeconds: 71,
        groups: [
            group('crustaceans', ['shrimp', 'hermit', 'crab', 'lobster'], 1),
            group('gold', ['diadem', 'treasure', 'coins', 'jewel']),
            group('nav', ['scope', 'compass', 'chart'], 1),
        ],
        merges: ['diadem', 'jewel', 'treasure', 'chart', 'compass'],
        shells: ['chartB', 'coins'], doubleShells: ['setting'],
        reserve: ['dial', 'needle', 'chartA', 'trunk', 'key', 'sapphire'],
    },

    // 61–70 · Атлантида
    {
        id: 61, name: 'На гребне волны', targetSeconds: 70,
        tutorial: 'Угадайте скрытую тему\nпо одному примеру',
        groups: [
            group('sport', ['paddles', 'surfboard', 'ball', 'disc'], 1, true),
            group('sand', ['spade', 'mold', 'bucket', 'rake'], 1),
            group('treats', ['watermelon', 'drink', 'iceCream', 'pineapple']),
        ],
        merges: ['surfboard', 'bucket', 'iceCream', 'drink'],
        shells: ['pineapple', 'skeg'], doubleShells: ['disc'],
        reserve: ['coconut', 'straw', 'watermelon', 'cone', 'deck', 'ball'],
    },
    {
        id: 62, name: 'Фоторепортаж', targetSeconds: 70,
        groups: [
            group('sun', ['sunscreen', 'glasses', 'umbrella', 'hat'], 1, true),
            group('photo', ['camera', 'flash', 'tripod', 'film']),
            group('sport', ['disc', 'paddles', 'ball', 'surfboard'], 1),
        ],
        merges: ['ball', 'surfboard', 'glasses', 'camera'],
        shells: ['tripod', 'hat'], doubleShells: ['shades'],
        reserve: ['deck', 'skeg', 'frame', 'film', 'cameraBody', 'objective'],
    },
    {
        id: 63, name: 'Дальняя регата', targetSeconds: 70,
        groups: [
            group('boats', ['boat', 'liner', 'sailboat', 'submarine']),
            group('sun', ['hat', 'sunscreen', 'umbrella', 'glasses'], 1, true),
            group('nav', ['scope', 'chart', 'compass']),
        ],
        merges: ['submarine', 'sailboat', 'glasses', 'compass'],
        shells: ['needle', 'keel', 'hull'],
        reserve: ['boat', 'umbrella', 'periscope', 'dial', 'chart', 'mast'],
    },
    {
        id: 64, name: 'Погрузка на рассвете', targetSeconds: 69,
        groups: [
            group('cargo', ['crate', 'barrel', 'container', 'sack'], 1, true),
            group('rescue', ['vest', 'whistle', 'lifebuoy', 'flare'], 1),
            group('treats', ['watermelon', 'pineapple', 'drink', 'iceCream']),
        ],
        merges: ['barrel', 'drink', 'iceCream', 'lifebuoy'],
        shells: ['hoops', 'pineapple'], doubleShells: ['straw'],
        reserve: ['whistle', 'cone', 'staves', 'coconut', 'sack', 'scoop'],
    },
    {
        id: 65, name: 'Зал морских звёзд', targetSeconds: 74,
        groups: [
            group('gold', ['treasure', 'jewel', 'cup', 'diadem']),
            group('sea', ['jellyfish', 'starfish', 'turtle', 'crab'], 1),
            group('photo', ['tripod', 'film', 'flash', 'camera']),
        ],
        merges: ['treasure', 'jewel', 'diadem', 'camera'],
        shells: ['cup', 'velvet'], doubleShells: ['crab'],
        reserve: ['key', 'tripod', 'film', 'flash', 'pearlLoose', 'starfish', 'trunk'],
    },
    {
        id: 66, name: 'Риф-лабиринт', targetSeconds: 68,
        groups: [
            group('scuba', ['fins', 'mask', 'snorkel', 'tank'], 1, true),
            group('nav', ['scope', 'compass', 'chart']),
            group('boats', ['liner', 'boat', 'submarine', 'sailboat'], 1),
        ],
        merges: ['chart', 'compass', 'mask', 'sailboat', 'submarine'],
        shells: ['chartA', 'chartB'], doubleShells: ['hull'],
        reserve: ['needle', 'tank', 'dial', 'boat', 'periscope', 'snorkel'],
    },
    {
        id: 67, name: 'Затонувшая почта', targetSeconds: 68,
        groups: [
            group('nav', ['compass', 'scope', 'chart']),
            group('fishing', ['net', 'float', 'hook', 'rod'], 1),
            group('gold', ['crown', 'treasure', 'jewel', 'cup'], 1, true),
        ],
        merges: ['rod', 'compass', 'chart', 'jewel', 'treasure'],
        shells: ['chartB', 'dial'], doubleShells: ['pearlLoose'],
        reserve: ['velvet', 'key', 'trunk', 'needle', 'scope', 'cup'],
    },
    {
        id: 68, name: 'Пропавший груз', targetSeconds: 72,
        groups: [
            group('cargo', ['sack', 'crate', 'barrel', 'container']),
            group('sport', ['paddles', 'ball', 'disc', 'surfboard'], 1),
            group('gold', ['cup', 'jewel', 'treasure', 'crown'], 1, true),
        ],
        merges: ['barrel', 'ball', 'surfboard', 'treasure', 'jewel'],
        shells: ['sack', 'container'], doubleShells: ['disc', 'flatBall'],
        reserve: ['flatBall', 'staves', 'pump', 'crate', 'deck', 'skeg'],
    },
    {
        id: 69, name: 'За стаей дельфинов', targetSeconds: 62,
        groups: [
            group('photo', ['film', 'camera', 'tripod', 'flash'], 1, true),
            group('boats', ['boat', 'submarine', 'sailboat', 'liner'], 1, true),
            group('mammals', ['seal', 'whale', 'walrus', 'dolphin']),
        ],
        merges: ['camera', 'sailboat', 'submarine'],
        shells: ['hull', 'tripod'], doubleShells: ['flash'],
        reserve: ['walrus', 'dolphin', 'liner', 'seal', 'periscope'],
    },
    {
        id: 70, name: 'Сияние бездны', targetSeconds: 67,
        groups: [
            group('gold', ['diadem', 'coins', 'jewel', 'cup']),
            group('scuba', ['snorkel', 'tank', 'mask', 'fins'], 1, true),
            group('nav', ['scope', 'compass', 'chart'], 1),
        ],
        merges: ['jewel', 'diadem', 'mask', 'chart', 'compass'],
        shells: ['chartA', 'dial'], doubleShells: ['coins'],
        reserve: ['sapphire', 'pearlLoose', 'needle', 'setting', 'velvet', 'cup'],
    },

    // 71–80 · Долина китов
    {
        id: 71, name: 'Парусная школа', targetSeconds: 71,
        groups: [
            group('boats', ['liner', 'boat', 'sailboat', 'submarine'], 1, true),
            group('sport', ['ball', 'surfboard', 'paddles', 'disc']),
            group('sand', ['rake', 'bucket', 'mold', 'spade'], 1, true),
        ],
        merges: ['bucket', 'ball', 'surfboard', 'sailboat', 'submarine'],
        shells: ['deck', 'keel'], doubleShells: ['hull'],
        reserve: ['flatBall', 'paddles', 'boat', 'skeg', 'disc', 'periscope', 'pump'],
    },
    {
        id: 72, name: 'Приз за меткость', targetSeconds: 70,
        groups: [
            group('sport', ['paddles', 'ball', 'disc', 'surfboard'], 1, true),
            group('gold', ['ruby', 'jewel', 'diadem', 'cup'], 1),
            group('sun', ['sunscreen', 'glasses', 'hat', 'umbrella']),
        ],
        merges: ['ball', 'surfboard', 'glasses', 'jewel', 'diadem'],
        shells: ['deck', 'pump', 'hat'], doubleShells: ['umbrella'],
        reserve: ['umbrella', 'flatBall', 'skeg', 'disc', 'shades', 'sunscreen'],
    },
    {
        id: 73, name: 'Грузовой рейс', targetSeconds: 70,
        groups: [
            group('cargo', ['crate', 'barrel', 'sack', 'container']),
            group('boats', ['boat', 'submarine', 'sailboat', 'liner'], 1, true),
            group('nav', ['scope', 'compass', 'chart']),
        ],
        merges: ['barrel', 'chart', 'compass', 'sailboat', 'submarine'],
        shells: ['needle', 'scope'], doubleShells: ['sack'],
        reserve: ['staves', 'hull', 'liner', 'periscope', 'hoops', 'crate', 'dial'],
    },
    {
        id: 74, name: 'Дары издалека', targetSeconds: 70,
        groups: [
            group('treats', ['pineapple', 'drink', 'watermelon', 'iceCream'], 1, true),
            group('boats', ['liner', 'submarine', 'sailboat', 'boat']),
            group('fishing', ['float', 'net', 'hook', 'rod'], 1),
        ],
        merges: ['iceCream', 'drink', 'submarine', 'sailboat', 'rod'],
        shells: ['scoop', 'hull'], doubleShells: ['mast', 'liner'],
        reserve: ['coconut', 'boat', 'liner', 'cone', 'keel', 'straw', 'watermelon'],
    },
    {
        id: 75, name: 'В гости к черепахе', targetSeconds: 64,
        groups: [
            group('sea', ['seahorse', 'octopus', 'dolphin', 'turtle']),
            group('nav', ['scope', 'chart', 'compass']),
            group('boats', ['boat', 'sailboat', 'liner', 'submarine'], 1, true),
        ],
        merges: ['compass', 'chart', 'sailboat', 'submarine'],
        shells: ['seahorse', 'liner'], doubleShells: ['hull'],
        reserve: ['chartA', 'scope', 'chartB', 'periscope', 'turtle'],
    },
    {
        id: 76, name: 'Снимок на течении', targetSeconds: 64,
        groups: [
            group('nav', ['compass', 'scope', 'chart']),
            group('sport', ['paddles', 'disc', 'ball', 'surfboard'], 1, true),
            group('photo', ['film', 'tripod', 'flash', 'camera'], 1, true),
        ],
        merges: ['chart', 'compass', 'ball', 'surfboard', 'camera'],
        shells: ['chartB', 'pump'], doubleShells: ['disc', 'deck'],
        reserve: ['flatBall', 'skeg', 'deck', 'scope', 'dial', 'needle'],
    },
    {
        id: 77, name: 'Капитанский обед', targetSeconds: 68,
        groups: [
            group('gold', ['jewel', 'treasure', 'diadem', 'coins']),
            group('treats', ['watermelon', 'drink', 'iceCream', 'pineapple'], 1, true),
            group('ship', ['wheel', 'sail', 'anchor']),
        ],
        merges: ['jewel', 'treasure', 'diadem', 'drink', 'iceCream'],
        shells: ['setting', 'trunk'], doubleShells: ['wheel'],
        reserve: ['coconut', 'straw', 'velvet', 'pearlLoose', 'key', 'sapphire', 'pineapple'],
    },
    {
        id: 78, name: 'Золотой свисток', targetSeconds: 68,
        groups: [
            group('gold', ['coins', 'diadem', 'jewel', 'treasure'], 1, true),
            group('fishing', ['float', 'hook', 'rod', 'net']),
            group('rescue', ['vest', 'lifebuoy', 'whistle', 'flare'], 1),
        ],
        merges: ['lifebuoy', 'rod', 'treasure', 'jewel', 'diadem'],
        shells: ['net', 'trunk', 'sapphire'], doubleShells: ['pearlLoose'],
        reserve: ['pole', 'pearlLoose', 'reel', 'float', 'velvet', 'setting'],
    },
    {
        id: 79, name: 'Переливы чешуи', targetSeconds: 63,
        groups: [
            group('fish', ['clownfish', 'shark', 'puffer', 'butterfly'], 1, true),
            group('nav', ['compass', 'scope', 'chart']),
            group('gold', ['coins', 'treasure', 'diadem', 'jewel'], 1, true),
        ],
        merges: ['chart', 'compass', 'jewel', 'diadem', 'treasure'],
        shells: ['key'], doubleShells: ['dial', 'scope'],
        reserve: ['sapphire', 'shark', 'setting', 'puffer', 'trunk', 'needle'],
    },
    {
        id: 80, name: 'Течение сокровищ', targetSeconds: 71,
        groups: [
            group('scuba', ['fins', 'mask', 'snorkel', 'tank'], 1, true),
            group('boats', ['liner', 'boat', 'submarine', 'sailboat'], 1),
            group('gold', ['diadem', 'jewel', 'treasure', 'ruby']),
        ],
        merges: ['mask', 'submarine', 'sailboat', 'jewel', 'diadem', 'treasure'],
        shells: ['keel', 'hull'], doubleShells: ['trunk', 'pearlLoose'],
        reserve: ['pearlLoose', 'velvet', 'mast', 'setting', 'sapphire', 'ruby', 'key', 'boat'],
    },

    // 81–90 · Подводный вулкан
    {
        id: 81, name: 'Сокровища песков', targetSeconds: 66,
        groups: [
            group('gold', ['treasure', 'diadem', 'ruby', 'cup']),
            group('sand', ['rake', 'bucket', 'mold', 'spade'], 1, true),
            group('treats', ['pineapple', 'iceCream', 'watermelon', 'drink'], 1, true),
        ],
        merges: ['bucket', 'treasure', 'diadem', 'drink', 'iceCream'],
        shells: ['straw', 'trunk'], doubleShells: ['ruby', 'setting'],
        reserve: ['cup', 'setting', 'scoop', 'sapphire', 'watermelon', 'coconut'],
    },
    {
        id: 82, name: 'Полоса прибоя', targetSeconds: 65,
        groups: [
            group('sun', ['sunscreen', 'hat', 'umbrella', 'glasses'], 1, true),
            group('sport', ['surfboard', 'disc', 'ball', 'paddles']),
            group('treats', ['watermelon', 'iceCream', 'drink', 'pineapple'], 1, true),
        ],
        merges: ['glasses', 'ball', 'surfboard', 'drink', 'iceCream'],
        shells: ['deck', 'flatBall'], doubleShells: ['straw'],
        reserve: ['disc', 'paddles', 'coconut', 'skeg', 'pineapple', 'scoop', 'cone'],
    },
    {
        id: 83, name: 'Большая пересадка', targetSeconds: 65,
        groups: [
            group('boats', ['boat', 'sailboat', 'submarine', 'liner'], 1, true),
            group('photo', ['flash', 'camera', 'film', 'tripod']),
            group('nav', ['chart', 'compass', 'scope']),
        ],
        merges: ['camera', 'compass', 'chart', 'submarine', 'sailboat'],
        shells: ['periscope', 'cameraBody'], doubleShells: ['tripod', 'film'],
        reserve: ['mast', 'film', 'keel', 'flash', 'hull', 'liner'],
    },
    {
        id: 84, name: 'Встречный ветер', targetSeconds: 64,
        groups: [
            group('sport', ['paddles', 'surfboard', 'ball', 'disc']),
            group('nav', ['chart', 'scope', 'compass']),
            group('rescue', ['vest', 'lifebuoy', 'flare', 'whistle'], 1, true),
        ],
        merges: ['surfboard', 'ball', 'chart', 'compass', 'lifebuoy'],
        shells: ['chartA', 'dial'], doubleShells: ['paddles'],
        reserve: ['flatBall', 'chartB', 'scope', 'skeg', 'pump', 'deck'],
    },
    {
        id: 85, name: 'Прогулка с аквалангом', targetSeconds: 64,
        groups: [
            group('scuba', ['tank', 'snorkel', 'mask', 'fins'], 1, true),
            group('boats', ['liner', 'sailboat', 'boat', 'submarine']),
            group('treats', ['watermelon', 'pineapple', 'drink', 'iceCream'], 1, true),
        ],
        merges: ['mask', 'sailboat', 'submarine', 'iceCream', 'drink'],
        shells: ['pineapple', 'coconut'], doubleShells: ['liner', 'keel'],
        reserve: ['keel', 'boat', 'hull', 'periscope', 'mast', 'cone', 'scoop'],
    },
    {
        id: 86, name: 'У коралловых арок', targetSeconds: 63,
        groups: [
            group('nav', ['chart', 'compass', 'scope']),
            group('gold', ['ruby', 'treasure', 'jewel', 'diadem'], 1, true),
            group('mollusks', ['octopus', 'nautilus', 'snail', 'squid']),
        ],
        merges: ['chart', 'compass', 'diadem', 'treasure', 'jewel'],
        shells: ['snail', 'sapphire'], doubleShells: ['velvet', 'key'],
        reserve: ['pearlLoose', 'key', 'octopus', 'squid', 'trunk', 'nautilus'],
    },
    {
        id: 87, name: 'Реликвии адмирала', targetSeconds: 62,
        groups: [
            group('gold', ['coins', 'jewel', 'diadem', 'treasure']),
            group('nav', ['scope', 'chart', 'compass'], 1, true),
            group('photo', ['film', 'camera', 'tripod', 'flash'], 1, true),
        ],
        merges: ['camera', 'jewel', 'treasure', 'diadem', 'compass', 'chart'],
        shells: ['chartB', 'velvet'], doubleShells: ['key'],
        reserve: ['trunk', 'coins', 'needle', 'sapphire', 'setting', 'dial'],
    },
    {
        id: 88, name: 'Рейс за наградой', targetSeconds: 66,
        groups: [
            group('boats', ['liner', 'sailboat', 'boat', 'submarine'], 1, true),
            group('gold', ['treasure', 'cup', 'diadem', 'jewel']),
            group('rescue', ['vest', 'whistle', 'lifebuoy', 'flare'], 1, true),
        ],
        merges: ['submarine', 'sailboat', 'treasure', 'jewel', 'diadem', 'lifebuoy'],
        shells: ['key', 'sapphire'], doubleShells: ['boat', 'mast'],
        reserve: ['mast', 'velvet', 'pearlLoose', 'hull', 'trunk', 'cup', 'keel', 'periscope'],
    },
    {
        id: 89, name: 'В царстве медуз', targetSeconds: 61,
        groups: [
            group('sea', ['squid', 'ray', 'jellyfish', 'starfish']),
            group('gold', ['treasure', 'jewel', 'diadem', 'coins']),
            group('nav', ['scope', 'chart', 'compass'], 1, true),
        ],
        merges: ['diadem', 'treasure', 'jewel', 'chart', 'compass'],
        shells: ['setting', 'key'], doubleShells: ['jellyfish', 'squid'],
        reserve: ['squid', 'sapphire', 'pearlLoose', 'coins', 'velvet', 'ray'],
    },
    {
        id: 90, name: 'Дворец морского царя', targetSeconds: 64,
        groups: [
            group('gold', ['coins', 'treasure', 'diadem', 'jewel']),
            group('treats', ['watermelon', 'pineapple', 'iceCream', 'drink'], 1, true),
            group('boats', ['sailboat', 'liner', 'submarine', 'boat'], 1, true),
        ],
        merges: ['diadem', 'treasure', 'jewel', 'drink', 'iceCream', 'submarine'],
        shells: ['scoop', 'pineapple'], doubleShells: ['velvet', 'setting'],
        reserve: ['setting', 'coconut', 'straw', 'key', 'trunk', 'coins', 'pearlLoose'],
    },

    // 91–100 · Жемчужная бездна
    {
        id: 91, name: 'Фестиваль на пляже', targetSeconds: 60,
        groups: [
            group('sport', ['paddles', 'surfboard', 'ball', 'disc'], 1, true),
            group('treats', ['pineapple', 'watermelon', 'iceCream', 'drink'], 1, true),
            group('boats', ['boat', 'submarine', 'sailboat', 'liner'], 1, true),
        ],
        merges: ['ball', 'surfboard', 'drink', 'iceCream', 'sailboat', 'submarine'],
        shells: ['disc', 'keel'], doubleShells: ['liner', 'periscope'],
        reserve: ['mast', 'deck', 'periscope', 'pump', 'hull', 'flatBall'],
    },
    {
        id: 92, name: 'Золотой песок', targetSeconds: 63,
        groups: [
            group('sun', ['hat', 'umbrella', 'sunscreen', 'glasses'], 1, true),
            group('gold', ['ruby', 'treasure', 'jewel', 'diadem']),
            group('treats', ['watermelon', 'drink', 'pineapple', 'iceCream'], 1, true),
        ],
        merges: ['glasses', 'jewel', 'diadem', 'treasure', 'drink', 'iceCream'],
        shells: ['key', 'sapphire'], doubleShells: ['scoop', 'pineapple'],
        reserve: ['pineapple', 'trunk', 'ruby', 'pearlLoose', 'straw', 'coconut', 'velvet', 'cone'],
    },
    {
        id: 93, name: 'Последний караван', targetSeconds: 62,
        groups: [
            group('cargo', ['crate', 'barrel', 'sack', 'container'], 1, true),
            group('treats', ['pineapple', 'watermelon', 'drink', 'iceCream']),
            group('boats', ['liner', 'boat', 'submarine', 'sailboat']),
        ],
        merges: ['barrel', 'drink', 'iceCream', 'submarine', 'sailboat'],
        shells: ['keel', 'coconut'], doubleShells: ['watermelon', 'scoop'],
        reserve: ['liner', 'periscope', 'scoop', 'mast', 'boat', 'cone', 'pineapple'],
    },
    {
        id: 94, name: 'Перед штормом', targetSeconds: 58,
        groups: [
            group('boats', ['boat', 'liner', 'sailboat', 'submarine']),
            group('nav', ['compass', 'chart', 'scope']),
            group('rescue', ['vest', 'flare', 'lifebuoy', 'whistle'], 1, true),
        ],
        merges: ['submarine', 'sailboat', 'chart', 'compass', 'lifebuoy'],
        shells: ['chartA', 'scope'], doubleShells: ['mast', 'liner'],
        reserve: ['liner', 'chartB', 'periscope', 'dial', 'keel', 'boat', 'needle'],
    },
    {
        id: 95, name: 'Над морской аркой', targetSeconds: 61,
        groups: [
            group('sport', ['paddles', 'ball', 'surfboard', 'disc'], 1, true),
            group('scuba', ['tank', 'fins', 'snorkel', 'mask'], 1, true),
            group('gold', ['diadem', 'treasure', 'ruby', 'jewel']),
        ],
        merges: ['ball', 'surfboard', 'mask', 'jewel', 'treasure', 'diadem'],
        shells: ['skeg', 'disc', 'setting'], doubleShells: ['velvet'],
        reserve: ['velvet', 'key', 'sapphire', 'pearlLoose', 'deck', 'ruby', 'flatBall', 'pump'],
    },
    {
        id: 96, name: 'Обратное течение', targetSeconds: 56,
        groups: [
            group('nav', ['chart', 'scope', 'compass']),
            group('treats', ['pineapple', 'drink', 'iceCream', 'watermelon'], 1, true),
            group('sport', ['paddles', 'surfboard', 'disc', 'ball'], 1, true),
        ],
        merges: ['compass', 'chart', 'iceCream', 'drink', 'ball', 'surfboard'],
        shells: ['pump', 'coconut'], doubleShells: ['watermelon', 'scoop'],
        reserve: ['deck', 'scoop', 'skeg', 'disc', 'flatBall', 'cone'],
    },
    {
        id: 97, name: 'Снимок капитана', targetSeconds: 59,
        groups: [
            group('gold', ['jewel', 'diadem', 'treasure', 'ruby']),
            group('boats', ['boat', 'submarine', 'liner', 'sailboat'], 1, true),
            group('photo', ['film', 'tripod', 'flash', 'camera'], 1, true),
        ],
        merges: ['treasure', 'diadem', 'jewel', 'submarine', 'sailboat', 'camera'],
        shells: ['periscope', 'key'], doubleShells: ['setting', 'ruby'],
        reserve: ['keel', 'mast', 'ruby', 'pearlLoose', 'liner', 'velvet', 'trunk', 'sapphire'],
    },
    {
        id: 98, name: 'Кубок семи морей', targetSeconds: 58,
        groups: [
            group('gold', ['cup', 'jewel', 'diadem', 'treasure'], 1, true),
            group('sport', ['paddles', 'ball', 'surfboard', 'disc'], 1, true),
            group('boats', ['liner', 'submarine', 'boat', 'sailboat'], 1, true),
        ],
        merges: ['diadem', 'jewel', 'treasure', 'ball', 'surfboard', 'submarine', 'sailboat'],
        shells: ['velvet', 'disc'], doubleShells: ['deck', 'flatBall'],
        reserve: ['setting', 'skeg', 'flatBall', 'pearlLoose', 'key', 'pump', 'trunk'],
    },
    {
        id: 99, name: 'Пир на фрегате', targetSeconds: 58,
        groups: [
            group('treats', ['watermelon', 'iceCream', 'drink', 'pineapple'], 1, true),
            group('nav', ['chart', 'compass', 'scope']),
            group('gold', ['coins', 'diadem', 'jewel', 'treasure'], 1, true),
        ],
        merges: ['drink', 'iceCream', 'compass', 'chart', 'treasure', 'jewel', 'diadem'],
        shells: ['chartA', 'trunk'], doubleShells: ['pearlLoose', 'sapphire'],
        reserve: ['key', 'scope', 'sapphire', 'needle', 'setting', 'dial', 'velvet'],
    },
    {
        id: 100, name: 'Сокровище Океана', targetSeconds: 60,
        groups: [
            group('nav', ['compass', 'chart', 'scope']),
            group('gold', ['coins', 'jewel', 'treasure', 'diadem'], 1, true),
            group('boats', ['liner', 'boat', 'submarine', 'sailboat']),
        ],
        merges: ['compass', 'chart', 'jewel', 'diadem', 'treasure', 'sailboat', 'submarine'],
        shells: ['boat', 'periscope'], doubleShells: ['pearlLoose', 'key'],
        reserve: ['key', 'keel', 'hull', 'liner', 'setting', 'sapphire', 'trunk', 'velvet'],
    },
];

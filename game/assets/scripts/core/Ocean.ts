import { group, itinerary, Place, stages } from './Voyages';

/** Stable IDs are stored on disk and correspond to the sprite names in the atlases. */
export const items = {
    cone: 'Рожок', scoop: 'Шарик мороженого', iceCream: 'Мороженое', coconut: 'Кокос', straw: 'Трубочка с зонтиком',
    drink: 'Кокосовый коктейль', watermelon: 'Арбуз', pineapple: 'Ананас', sunscreen: 'Солнцезащитный крем',
    ringFloat: 'Круг без каната', rope: 'Канат', lifebuoy: 'Спасательный круг', vest: 'Спасательный жилет',
    whistle: 'Свисток', flare: 'Сигнальный факел', staves: 'Бочка без обручей', hoops: 'Обручи', barrel: 'Бочка',
    cameraBody: 'Корпус фотоаппарата', objective: 'Объектив', camera: 'Фотоаппарат', tripod: 'Штатив',
    flash: 'Вспышка', film: 'Фотоплёнка', crate: 'Ящик', sack: 'Мешок', container: 'Контейнер',
    pole: 'Удилище', reel: 'Катушка', keel: 'Корпус парусника', mast: 'Мачта с парусами', pail: 'Ведёрко без ручки',
    handle: 'Ручка ведёрка', frame: 'Оправа очков', shades: 'Тёмные линзы', tank: 'Баллон с воздухом',
    shrimp: 'Креветка', lobster: 'Омар', hermit: 'Рак-отшельник', squid: 'Кальмар', nautilus: 'Наутилус',
    snail: 'Морская улитка', jellyfish: 'Медуза', seahorse: 'Морской конёк', ray: 'Скат',
    flatBall: 'Сдутый мяч', pump: 'Насос', ball: 'Пляжный мяч', deck: 'Доска без плавника',
    skeg: 'Плавник для доски', surfboard: 'Доска для сёрфинга', disc: 'Летающий диск', paddles: 'Ракетки', rake: 'Грабельки',
    rim:'Оправа', lens:'Стекло', trunk:'Сундук', key:'Золотой ключ', treasure:'Сундук с золотом',
    chartA:'Часть карты', chartB:'Часть карты', dial:'Корпус компаса', needle:'Стрелка',
    setting:'Корона без камня', sapphire:'Сапфир', diadem:'Украшенная корона',
    hull:'Корпус подлодки', periscope:'Перископ', pearlLoose:'Жемчужина', velvet:'Футляр', jewel:'Жемчужина в футляре',
    crab: 'Краб', dolphin: 'Дельфин', octopus: 'Осьминог', boat: 'Катер', sailboat: 'Парусник',
    liner: 'Лайнер', snorkel: 'Трубка', fins: 'Ласты', mask: 'Маска', bucket: 'Ведёрко',
    spade: 'Лопатка', mold: 'Формочка', umbrella: 'Зонт', hat: 'Панама', glasses: 'Тёмные очки',
    turtle: 'Черепаха', gull: 'Чайка', pelican: 'Пеликан', penguin: 'Пингвин', puffin: 'Тупик',
    rod: 'Удочка', hook: 'Крючок', float: 'Поплавок', net: 'Рыболовная сеть', anchor: 'Якорь',
    wheel: 'Штурвал', sail: 'Парус', clownfish: 'Рыба-клоун', butterfly: 'Рыба-бабочка',
    puffer: 'Рыба-ёж', coins: 'Монеты', crown: 'Корона', ruby: 'Рубин', starfish: 'Морская звезда',
    cup: 'Золотой кубок', compass: 'Компас', chart: 'Морская карта', scope: 'Подзорная труба',
    shark: 'Акула', whale: 'Кит', seal: 'Тюлень', walrus: 'Морж', submarine: 'Подлодка', pearl: 'Жемчужина',
};
export type Item = keyof typeof items;

export const categories = {
    sand: 'Песочные игры', sun: 'От солнца', sea: 'Обитатели', boats: 'Суда',
    diving: 'Снаряжение', birds: 'Птицы', fishing: 'Рыбалка', ship: 'Части судна',
    fish: 'Рыбы', gold: 'Сокровища', nav: 'Навигация', mammals: 'Млекопитающие',
    treats: 'Угощения', rescue: 'Спасение', photo: 'Фотосъёмка', cargo: 'Грузы',
    crustaceans: 'Ракообразные', mollusks: 'Моллюски', sport: 'Спорт', scuba: 'Дайвинг',
};
export type Group = {
    key: keyof typeof categories;
    members: Item[];
    examples: number;
    hidden: boolean;
};
export type Level = {
    id: number;
    name: string;
    targetSeconds: number;
    place: Place;
    groups: [Group, Group, Group];
    shells: Item[];
    doubleShells: Item[];
    tutorial: string;
    bonus: number;
    recipes: Recipe[];
    openingSize: number;
    reserve: Item[];
    threshold: number;
};
export const CONTENT = 3;
export const PAGE_SIZE = itinerary[0].stops.length * 2;
function level(id: number, targetSeconds: number, name: string, groups: Level['groups'], shells: Item[] = [],
               tutorial = '', bonus = 0, reserve: Item[] = [], doubleShells: Item[] = []): Level {
    const place = itinerary[Math.floor((id - 1) / PAGE_SIZE)];
    const recipes = book.filter(r => r.levels.includes(id));
    const openingSize = groups.reduce((count, g) => count + g.members.length - g.examples, 0)
        + recipes.length - reserve.length;
    return { id, targetSeconds, name, place, groups, shells: shells.concat(doubleShells), doubleShells,
        tutorial, bonus, recipes, openingSize, reserve, threshold: Math.max(2, Math.min(5, id - 5)) };
}

export interface Recipe { parts:[Item,Item]; result:Item; levels:number[] }
function recipe(result:Item, a:Item, b:Item, intro:number[] = []): Recipe {
    const levels = intro.concat(stages.filter(s => s.merges.includes(result)).map(s => s.id));
    return { parts: [a,b], result, levels };
}
export const book:Recipe[] = [
    recipe('mask', 'rim', 'lens', [6]),
    recipe('treasure', 'trunk', 'key', [7,9]),
    recipe('chart', 'chartA', 'chartB', [8]),
    recipe('compass', 'dial', 'needle', [8]),
    recipe('diadem', 'setting', 'sapphire', [9,10]),
    recipe('submarine', 'hull', 'periscope', [10]),
    recipe('jewel', 'pearlLoose', 'velvet', [10]),
    recipe('bucket', 'pail', 'handle'),
    recipe('glasses', 'frame', 'shades'),
    recipe('iceCream', 'cone', 'scoop'),
    recipe('drink', 'coconut', 'straw'),
    recipe('lifebuoy', 'ringFloat', 'rope'),
    recipe('barrel', 'staves', 'hoops'),
    recipe('camera', 'cameraBody', 'objective'),
    recipe('rod', 'pole', 'reel'),
    recipe('sailboat', 'keel', 'mast'),
    recipe('ball', 'flatBall', 'pump'),
    recipe('surfboard', 'deck', 'skeg'),
];
export function ingredient(l:Level,id:Item) {
    return l.recipes.find(r=>r.parts.includes(id));
}
export function rawItems(l:Level):Item[] {
    return moves(l).reduce<Item[]>((out,key)=>out.concat(l.recipes.find(r=>r.result===key)?.parts || [key]),[]);
}
export const ocean: readonly Level[] = [
    level(1, 45, 'Первый прилив', [
        group('sand', ['bucket', 'spade', 'mold']),
        group('sun', ['umbrella', 'hat', 'glasses']),
        group('sea', ['crab', 'dolphin', 'turtle']),
    ], [], 'Перетащите ведёрко в «Песочные игры»'),
    level(2, 30, 'На пляже', [
        group('sea', ['dolphin', 'crab', 'octopus'], 1),
        group('boats', ['boat', 'sailboat', 'liner'], 1),
        group('diving', ['snorkel', 'fins', 'mask'], 1),
    ]),
    level(3, 35, 'У причала', [
        group('boats', ['boat', 'sailboat', 'liner'], 2),
        group('birds', ['gull', 'pelican', 'penguin']),
        group('fishing', ['rod', 'hook', 'float']),
    ], [], 'Что подходит к этим картинкам?', 1),
    level(4, 40, 'Рыбацкая бухта', [
        group('fishing', ['rod', 'hook', 'float', 'net'], 2),
        group('ship', ['anchor', 'wheel', 'sail']),
        group('birds', ['pelican', 'gull', 'puffin']),
    ]),
    level(5, 50, 'Тайна раковины', [
        group('sea', ['crab', 'dolphin', 'octopus']),
        group('boats', ['boat', 'liner', 'sailboat']),
        group('diving', ['mask', 'fins', 'snorkel']),
    ], ['snorkel'], 'Заполните любой пузырь, чтобы открыть раковину'),
    level(6, 55, 'Коралловый сад', [
        group('fish', ['clownfish', 'butterfly', 'puffer']),
        group('birds', ['puffin', 'gull', 'pelican']),
        group('diving', ['fins', 'snorkel', 'mask']),
    ], ['puffer'], '', 1),
    level(7, 60, 'Трюм с сокровищами', [
        group('gold', ['coins', 'treasure', 'ruby']),
        group('ship', ['wheel', 'anchor', 'sail']),
        group('sea', ['octopus', 'crab', 'starfish']),
    ], ['anchor', 'starfish'], 'Одна волна откроет обе раковины'),
    level(8, 65, 'Каюта капитана', [
        group('gold', ['coins', 'crown', 'ruby', 'cup'], 2),
        group('nav', ['compass', 'chart', 'scope']),
        group('diving', ['mask', 'snorkel', 'fins']),
    ], ['ruby', 'cup']),
    level(9, 75, 'Встреча в глубине', [
        group('fish', ['clownfish', 'butterfly', 'puffer', 'shark'], 2),
        group('mammals', ['dolphin', 'whale', 'seal', 'walrus']),
        group('gold', ['treasure', 'diadem', 'coins', 'cup']),
    ], ['shark', 'key'], '', 1, ['coins','cup','setting','sapphire']),
    level(10, 80, 'Последняя жемчужина', [
        group('boats', ['boat', 'sailboat', 'liner', 'submarine'], 2),
        group('gold', ['coins', 'ruby', 'diadem', 'jewel'], 2),
        group('sea', ['whale', 'octopus', 'starfish', 'walrus']),
    ], ['periscope', 'pearlLoose'], '', 0, ['hull','velvet','liner']),
    ...stages.map(s => level(s.id, s.targetSeconds, s.name,
        s.groups, s.shells, s.tutorial, Number(s.id % 3 === 0), s.reserve, s.doubleShells)),
];
export const MAX_STARS = 3 * ocean.length;

export function moves(l: Level): Item[] {
    return l.groups.reduce((a, g) => a.concat(g.members.slice(g.examples)), [] as Item[]);
}
export function owner(l: Level, item: Item) {
    return l.groups.findIndex(g => g.members.indexOf(item) !== -1);
}
export function filled(g: Group, caught: Item[]): Item[] {
    return g.members.slice(0, g.examples).concat(caught.filter(i => g.members.indexOf(i) !== -1));
}
export function done(g: Group, caught: Item[]) {
    return g.members.slice(g.examples).every(i => caught.indexOf(i) !== -1);
}
export function hasWave(l: Level, caught: Item[]) {
    return l.groups.some(g => done(g, caught));
}
export function isLocked(l: Level, caught: Item[], item: Item) {
    if (!l.shells.includes(item)) return false;
    if (!hasWave(l, caught)) return true;
    return l.doubleShells.includes(item) && l.groups.filter(g => done(g,caught)).length < 2;
}
export function canPick(l: Level, caught: Item[], item: Item) {
    return caught.indexOf(item) === -1 && moves(l).indexOf(item) !== -1 && !isLocked(l, caught, item);
}
export function label(g: Group, caught: Item[]) {
    return g.hidden && !caught.some(i => g.members.indexOf(i) !== -1) ? '?' : categories[g.key];
}

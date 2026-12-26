/** Stable IDs are stored on disk and correspond to the sprite names in the atlas. */
export const items = {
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
};
export const places = {
    shore: 'Берег', port: 'Порт', reef: 'Риф', wreck: 'Затонувший корабль', deep: 'Глубины',
};
export type Place = keyof typeof places;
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
    tutorial: string;
    bonus: number;
    recipes: Recipe[];
    reserve: Item[];
    threshold: number;
};
export const CONTENT = 2;
function group(key: Group['key'], members: Item[], examples = 0): Group {
    return { key, members, examples, hidden: examples === 2 };
}
function level(id: number, targetSeconds: number, name: string, place: Place, groups: Level['groups'], shells: Item[] = [],
               tutorial = '', bonus = 0): Level {
    const recipes = book.filter(r => r.levels.includes(id));
    const reserve:Item[] = id===9 ? ['coins','cup','setting','sapphire'] :
        id===10 ? ['hull','velvet','liner'] : [];
    return { id, targetSeconds, name, place, groups, shells, tutorial, bonus, recipes, reserve, threshold:Math.max(2,id-5) };
}

export interface Recipe { parts:[Item,Item]; result:Item; levels:number[] }
export const book:Recipe[]=[
    {parts:['rim','lens'],result:'mask',levels:[6]},
    {parts:['trunk','key'],result:'treasure',levels:[7,9]},
    {parts:['chartA','chartB'],result:'chart',levels:[8]},
    {parts:['dial','needle'],result:'compass',levels:[8]},
    {parts:['setting','sapphire'],result:'diadem',levels:[9,10]},
    {parts:['hull','periscope'],result:'submarine',levels:[10]},
    {parts:['pearlLoose','velvet'],result:'jewel',levels:[10]},
];
export function ingredient(l:Level,id:Item) {
    return l.recipes.find(r=>r.parts.includes(id));
}
export function rawItems(l:Level):Item[] {
    return moves(l).reduce<Item[]>((out,key)=>out.concat(l.recipes.find(r=>r.result===key)?.parts || [key]),[]);
}
export const ocean: readonly Level[] = [
    level(1, 45, 'Первый прилив', 'shore', [
        group('sand', ['bucket', 'spade', 'mold']),
        group('sun', ['umbrella', 'hat', 'glasses']),
        group('sea', ['crab', 'dolphin', 'turtle']),
    ], [], 'Перетащите ведёрко в «Песочные игры»'),
    level(2, 30, 'На пляже', 'shore', [
        group('sea', ['dolphin', 'crab', 'octopus'], 1),
        group('boats', ['boat', 'sailboat', 'liner'], 1),
        group('diving', ['snorkel', 'fins', 'mask'], 1),
    ]),
    level(3, 35, 'У причала', 'port', [
        group('boats', ['boat', 'sailboat', 'liner'], 2),
        group('birds', ['gull', 'pelican', 'penguin']),
        group('fishing', ['rod', 'hook', 'float']),
    ], [], 'Что подходит к этим картинкам?', 1),
    level(4, 40, 'Рыбацкая бухта', 'port', [
        group('fishing', ['rod', 'hook', 'float', 'net'], 2),
        group('ship', ['anchor', 'wheel', 'sail']),
        group('birds', ['pelican', 'gull', 'puffin']),
    ]),
    level(5, 50, 'Тайна раковины', 'reef', [
        group('sea', ['crab', 'dolphin', 'octopus']),
        group('boats', ['boat', 'liner', 'sailboat']),
        group('diving', ['mask', 'fins', 'snorkel']),
    ], ['snorkel'], 'Заполните любой пузырь, чтобы открыть раковину'),
    level(6, 55, 'Коралловый сад', 'reef', [
        group('fish', ['clownfish', 'butterfly', 'puffer']),
        group('birds', ['puffin', 'gull', 'pelican']),
        group('diving', ['fins', 'snorkel', 'mask']),
    ], ['puffer'], '', 1),
    level(7, 60, 'Трюм с сокровищами', 'wreck', [
        group('gold', ['coins', 'treasure', 'ruby']),
        group('ship', ['wheel', 'anchor', 'sail']),
        group('sea', ['octopus', 'crab', 'starfish']),
    ], ['anchor', 'starfish'], 'Одна волна откроет обе раковины'),
    level(8, 65, 'Каюта капитана', 'wreck', [
        group('gold', ['coins', 'crown', 'ruby', 'cup'], 2),
        group('nav', ['compass', 'chart', 'scope']),
        group('diving', ['mask', 'snorkel', 'fins']),
    ], ['ruby', 'cup']),
    level(9, 75, 'Встреча в глубине', 'deep', [
        group('fish', ['clownfish', 'butterfly', 'puffer', 'shark'], 2),
        group('mammals', ['dolphin', 'whale', 'seal', 'walrus']),
        group('gold', ['treasure', 'diadem', 'coins', 'cup']),
    ], ['shark', 'key'], '', 1),
    level(10, 80, 'Последняя жемчужина', 'deep', [
        group('boats', ['boat', 'sailboat', 'liner', 'submarine'], 2),
        group('gold', ['coins', 'ruby', 'diadem', 'jewel'], 2),
        group('sea', ['whale', 'octopus', 'starfish', 'walrus']),
    ], ['periscope', 'pearlLoose']),
];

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
    return l.shells.indexOf(item) !== -1 && !hasWave(l, caught);
}
export function canPick(l: Level, caught: Item[], item: Item) {
    return caught.indexOf(item) === -1 && moves(l).indexOf(item) !== -1 && !isLocked(l, caught, item);
}
export function label(g: Group, caught: Item[]) {
    return g.hidden && !caught.some(i => g.members.indexOf(i) !== -1) ? '?' : categories[g.key];
}

import { canPick, CONTENT, done, filled, hasWave, Item, Level, moves, ocean, owner } from './Ocean';

export type Point = { x: number; y: number };
export type Positions = Partial<Record<Item, Point>>;
export type Pair = { item: Item; to: number };
export interface Attempt {
    id: number;
    level: number;
    errors: number;
    caught: Item[];
    hint: Pair | null;
    positions: Positions;
}
export interface Result {
    id: number;
    level: number;
    errors: number;
    stars: number;
    bonus: number;
    first: boolean;
}
export interface State {
    format: 1;
    content: number;
    rev: number;
    sound: boolean;
    vibration: boolean;
    hints: number;
    best: number[];
    rewards: number[];
    open: number;
    attempt: Attempt | null;
    result: Result | null;
}
export type Action =
    | { type: 'start'; level: number }
    | { type: 'toggle'; key: 'sound' | 'vibration' }
    | { type: 'dismiss' }
    | { type: 'checkpoint'; positions: Positions }
    | { type: 'hint'; visible: Item[]; prefer?: Item; positions: Positions }
    | { type: 'match'; pair: Pair; positions: Positions };
export interface Effect {
    kind: 'start' | 'hint' | 'error' | 'correct' | 'pop' | 'save' | 'setting' | 'dismiss';
    pair?: Pair;
    released?: Item[];
    revealed?: boolean;
    firstPop?: boolean;
}
export interface Step { state: State; effect: Effect }

export function newProfile(): State {
    return { format: 1, content: CONTENT, rev: 0, sound: true, vibration: true, hints: 5,
        best: ocean.map(() => 0), rewards: [], open: 1, attempt: null, result: null };
}
export function score(errors: number) {
    return errors === 0 ? 3 : errors <= 2 ? 2 : 1;
}
export function total(s: State) {
    return s.best.reduce((sum, n) => sum + n, 0);
}
export function nextReward(s: State) {
    return ocean.find(l => l.bonus && s.rewards.indexOf(l.id) < 0);
}
export function goal(l: Level, a: Attempt, index: number) {
    return filled(l.groups[index], a.caught);
}
export function proposedHint(l: Level, a: Attempt, visible: Item[], prefer?: Item): Pair | null {
    if (a.hint) return a.hint;
    // Prefer a selected item, then the group closest to bursting, so a wave is easy to discover.
    const options = moves(l).filter(i => canPick(l, a.caught, i) && visible.indexOf(i) !== -1);
    const cost = (i: Item) => {
        const to = owner(l, i);
        return (i === prefer ? -10 : 0) + l.groups[to].members.length - goal(l, a, to).length;
    };
    if (!options.length) return null;
    const item = options.reduce((x, y) => cost(y) < cost(x) ? y : x);
    return { item, to: owner(l, item) };
}
function victory(s: State, l: Level, a: Attempt, rev: number): State {
    const stars = score(a.errors);
    const first = s.best[l.id - 1] === 0;
    const best = s.best.slice();
    best[l.id - 1] = Math.max(best[l.id - 1], stars);
    const bonus = first && s.rewards.indexOf(l.id) < 0 ? l.bonus : 0;
    const result = { id: a.id, level: l.id, errors: a.errors, stars, bonus, first };
    return { ...s, rev, best, open: Math.min(ocean.length, Math.max(l.id + 1, s.open)),
        rewards: bonus ? [...s.rewards, l.id] : s.rewards, hints: s.hints + bonus,
        attempt: null, result };
}

/**
 * The reducer is deliberately independent of the renderer, clock and I/O.
 * One accepted action yields exactly one complete snapshot, even for the final wave.
 * A handler may submit the revision it observed at pointer down to reject stale input.
 */
export function reduce(s: State, action: Action, expectedRev = s.rev): Step | null {
    if (expectedRev !== s.rev) return null;
    const rev = s.rev + 1;
    if (action.type === 'toggle') {
        return { state: { ...s, rev, [action.key]: !s[action.key] }, effect: { kind: 'setting' } };
    }
    if (action.type === 'dismiss') {
        return s.result ? { state: { ...s, rev, result: null }, effect: { kind: 'dismiss' } } : null;
    }
    if (action.type === 'start') {
        if (!Number.isInteger(action.level) || action.level < 1 || action.level > s.open) return null;
        const attempt: Attempt = { id: rev, level: action.level, errors: 0, caught: [], hint: null, positions: {} };
        return { state: { ...s, rev, attempt, result: null }, effect: { kind: 'start' } };
    }
    if (!s.attempt) return null;
    const a = { ...s.attempt, positions: { ...action.positions } };
    const l = ocean[a.level - 1];
    if (action.type === 'checkpoint') {
        return { state: { ...s, rev, attempt: a }, effect: { kind: 'save' } };
    }
    if (action.type === 'hint') {
        if (a.hint || !s.hints) return null;
        const pair = proposedHint(l, a, action.visible, action.prefer);
        if (!pair) return null;
        a.hint = pair;
        return { state: { ...s, rev, attempt: a, hints: s.hints - 1 }, effect: { kind: 'hint', pair } };
    }

    const { item, to } = action.pair;
    const g = l.groups[to];
    if (!g || done(g, a.caught) || !canPick(l, a.caught, item)) return null;
    a.hint = null;
    if (owner(l, item) !== to) {
        a.errors += 1;
        return { state: { ...s, rev, attempt: a }, effect: { kind: 'error', pair: action.pair } };
    }
    const beforeWave = hasWave(l, a.caught);
    const revealed = g.hidden && filled(g, a.caught).length === g.examples;
    a.caught = a.caught.concat(item);
    delete a.positions[item];
    const pop = done(g, a.caught);
    const released = pop && !beforeWave ? l.shells.slice() : [];
    const effect: Effect = { kind: pop ? 'pop' : 'correct', pair: action.pair, released, revealed,
        firstPop: pop && !beforeWave };
    const state = a.caught.length === moves(l).length
        ? victory(s, l, a, rev) : { ...s, rev, attempt: a };
    return { state, effect };
}

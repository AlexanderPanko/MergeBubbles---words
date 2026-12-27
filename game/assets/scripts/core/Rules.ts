import { ingredient, rawItems, isLocked, CONTENT, done, filled, hasWave, Item, items, label, Level, moves, ocean, owner } from './Ocean';

export type Point = { x: number; y: number };
export type Positions = Partial<Record<Item, Point>>;
export type Pair = { item: Item; to: number; other?:Item };
export interface Attempt {
    rewarded?: boolean;
    elapsedMs: number;
    id: number;
    level: number;
    errors: number;
    caught: Item[];
    made: Item[];
    misses: Partial<Record<Item,number>>;
    threshold: number;
    teaching: boolean;
    hint: Pair | null;
    positions: Positions;
}
export interface Result {
    rewarded?: boolean;
    elapsedMs?: number;
    id: number;
    level: number;
    errors: number;
    stars: number;
    bonus: number;
    first: boolean;
}
export interface State {
    wins?:number;
    lastReward?:string;
    trained:boolean;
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
    | { type: 'reset' }
    | { type: 'start'; level: number; threshold?: number }
    | { type: 'toggle'; key: 'sound' | 'vibration' }
    | { type: 'dismiss' }
    | { type: 'creditHint'; receipt:string }
    | ({ positions: Positions; elapsedMs?: number } & (
        | { type: 'checkpoint' }
        | { type: 'hint'; visible: Item[]; prefer?: Item }
        | { type: 'match'; pair: Pair }
    ));
export interface Effect {
    kind: 'merge' | 'bounce' | 'start' | 'hint' | 'error' | 'correct' | 'pop' | 'save' | 'setting' | 'dismiss' | 'reset';
    pair?: Pair;
    resultItem?: Item;
    refill?: Item[];
    auto?: Pair;
    released?: Item[];
    revealed?: boolean;
    firstPop?: boolean;
}
export interface Step { state: State; effect: Effect }

export function newProfile(): State {
    return { trained:false, format: 1, content: CONTENT, rev: 0, sound: true, vibration: true, hints: 5,
        best: ocean.map(() => 0), rewards: [], open: 1, attempt: null, result: null };
}
export function score(errors: number) {
    return errors === 0 ? 3 : errors <= 2 ? 2 : 1;
}
export function overTime(level:Level, ms:number) {
    return ms > level.targetSeconds * 1000;
}
export function rating(level:Level, errors:number, ms:number) {
    return Math.max(1,score(errors)-Number(overTime(level,ms)));
}
export function clockText(seconds:number) {
    return Math.floor(seconds/60)+':'+('0'+seconds%60).slice(-2);
}
export function elapsedText(level:Level,ms:number) {
    // Keep the displayed time above the target as soon as the penalty applies.
    return clockText(Math.max(Math.floor(ms/1000),overTime(level,ms)?level.targetSeconds+1:0));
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
// Each placement or merge frees one slot. Deal the reserve in balanced batches
// of up to four so the field never exceeds nine items, even at threshold five.
// Recompute the cursor from accepted actions to resume mid-wave without extra save data.
export function reserveLeft(l:Level,a:Attempt) {
    let remaining = l.reserve.length;
    let onBoard = l.openingSize - a.caught.length - a.made.length;
    while (remaining && onBoard <= a.threshold) {
        const limit = l.reserve.length >= 8 ? 3 : 4;
        const batch = Math.ceil(remaining / Math.ceil(remaining / limit));
        onBoard += batch;
        remaining -= batch;
    }
    return remaining;
}
export function stocked(l:Level,a:Attempt) {
    return reserveLeft(l,a) > 0;
}
function refill(l:Level,a:Attempt,before:number) {
    const after = reserveLeft(l,a);
    if (before > after) return l.reserve.slice(l.reserve.length-before, l.reserve.length-after);
    return undefined;
}
export function boardKeys(l:Level,a:Attempt):Item[] {
    const dealt = l.reserve.length - reserveLeft(l,a);
    return rawItems(l).filter(id=>{
        const r=ingredient(l,id);
        return l.reserve.indexOf(id) < dealt && !(r && a.made.includes(r.result));
    }).concat(a.made).filter(id=>!a.caught.includes(id));
}
export function playable(l:Level,a:Attempt,id:Item) {
    return (!a.teaching || id==='rim'||id==='lens') && !isLocked(l,a.caught,id) && boardKeys(l,a).includes(id);
}
export function partner(l:Level,a:Attempt,id:Item) {
    const other=ingredient(l,id)?.parts.find(i=>i!==id);
    return other && playable(l,a,other) && playable(l,a,id) ? other : undefined;
}
export function hintText(level:Level,a:Attempt) {
    if(!a.hint)return '';
    const {item,other,to}=a.hint;
    if(other)return items[item]+' + '+items[other];
    const title=label(level.groups[to],a.caught);
    return items[item]+' → '+(title==='?' ? ['группа слева','группа по центру','группа справа'][to] : title);
}
export function proposedHint(l: Level, a: Attempt, visible: Item[], prefer?: Item): Pair | null {
    if (a.hint) return a.hint;
    // Prefer a selected item, then the group closest to bursting, so a wave is easy to discover.
    const options = boardKeys(l,a).filter(i => playable(l,a,i) && visible.includes(i));
    const recipes = options.filter(i=>{const mate=partner(l,a,i);return mate && visible.includes(mate);});
    const ready = options.filter(i=>owner(l,i)>=0);
    if(recipes.length && (!ready.length || (prefer && recipes.includes(prefer)))) {
        const item=prefer && recipes.includes(prefer)?prefer:recipes[0];
        return {item,other:partner(l,a,item),to:-1};
    }
    const cost = (i: Item) => {
        const to = owner(l, i);
        return (i === prefer ? -10 : 0) + l.groups[to].members.length - goal(l, a, to).length;
    };
    if (!ready.length) return null;
    const item = ready.reduce((x, y) => cost(y) < cost(x) ? y : x);
    return { item, to: owner(l, item) };
}
export function betweenLevels(s:State) {
    return !s.attempt && !!s.wins && s.wins%2===0 && s.result?.level!==ocean.length;
}
function victory(s: State, l: Level, a: Attempt, rev: number): State {
    const stars = rating(l,a.errors,a.elapsedMs);
    const first = s.best[l.id - 1] === 0;
    const best = s.best.slice();
    best[l.id - 1] = Math.max(best[l.id - 1], stars);
    const bonus = first && s.rewards.indexOf(l.id) < 0 ? l.bonus : 0;
    const result = { id: a.id, level: l.id, elapsedMs:a.elapsedMs, errors: a.errors, stars, bonus, first, ...(a.rewarded ? {rewarded:true} : {}) };
    return { ...s, rev, best, wins:(s.wins??s.best.filter(Boolean).length)+1, open: Math.min(ocean.length, Math.max(l.id + 1, s.open)),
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
    if (action.type === 'reset') {
        return {state:{...newProfile(), rev, sound:s.sound, vibration:s.vibration}, effect:{kind:'reset'}};
    }
    if (action.type === 'toggle') {
        return { state: { ...s, rev, [action.key]: !s[action.key] }, effect: { kind: 'setting' } };
    }
    if (action.type === 'dismiss') {
        return s.result ? { state: { ...s, rev, result: null }, effect: { kind: 'dismiss' } } : null;
    }
    if (action.type === 'start') {
        if (!Number.isInteger(action.level) || action.level < 1 || action.level > s.open) return null;
        const attempt: Attempt = { elapsedMs:0, made:[], misses:{}, threshold:action.threshold??4,
            teaching:action.level===6 && !s.trained, id: rev, level: action.level, errors: 0, caught: [], hint: null, positions: {} };
        return { state: { ...s, rev, attempt, result: null }, effect: { kind: 'start' } };
    }
    if(action.type==='creditHint'){
        if(!action.receipt || action.receipt===s.lastReward || s.hints!==0 ||
           !s.attempt || s.attempt.hint || s.attempt.teaching)return null;
        return {state:{...s,rev,hints:1,lastReward:action.receipt,attempt:{...s.attempt,rewarded:true}},effect:{kind:'save'}};
    }
    if (!s.attempt) return null;
    const a = { ...s.attempt, positions: { ...action.positions } };
    if(action.elapsedMs!==undefined){
        if(!Number.isSafeInteger(action.elapsedMs) || action.elapsedMs<a.elapsedMs)return null;
        a.elapsedMs=action.elapsedMs;
    }
    const l = ocean[a.level - 1];
    if (action.type === 'checkpoint') {
        return { state: { ...s, rev, attempt: a }, effect: { kind: 'save' } };
    }
    if (action.type === 'hint') {
        if (a.teaching || a.hint || !s.hints) return null;
        const pair = proposedHint(l, a, action.visible, action.prefer);
        if (!pair) return null;
        a.hint = pair;
        return { state: { ...s, rev, attempt: a, hints:s.hints-1 }, effect: { kind: 'hint', pair } };
    }

    const { item, to, other } = action.pair;
    if(!playable(l,a,item))return null;
    const pending=reserveLeft(l,a);
    const recipe=ingredient(l,item);
    if(other!==undefined && (item===other || !playable(l,a,other)))return null;
    if(other && recipe && recipe.parts.includes(other)){
        if(a.hint && (a.hint.item===item || a.hint.item===other))a.hint=null;
        a.made=a.made.concat(recipe.result);
        const pos=a.positions[other];
        if(pos)a.positions[recipe.result]=pos;
        delete a.positions[item];delete a.positions[other];
        a.teaching=false;
        return {state:{...s,rev,attempt:a,trained:s.trained||s.attempt.teaching},
            effect:{kind:'merge',pair:action.pair,resultItem:recipe.result,refill:refill(l,a,pending)}};
    }
    if(a.teaching)return null;
    if(recipe || other){
        if(!other && (!l.groups[to] || done(l.groups[to],a.caught)))return null;
        const mate=partner(l,a,item);
        const effect:Effect={kind:'bounce',pair:action.pair};
        if(recipe && mate){
            const n=(a.misses[recipe.result]||0)+1;
            a.misses={...a.misses,[recipe.result]:n%l.threshold};
            if(n>=l.threshold)effect.auto={item,to:-1,other:mate};
        }
        return {state:{...s,rev,attempt:a},effect};
    }
    const g = l.groups[to];
    if (!g || done(g, a.caught)) return null;
    if (owner(l, item) !== to) {
        a.errors += 1;
        return { state: { ...s, rev, attempt: a }, effect: { kind: 'error', pair: action.pair } };
    }
    if(a.hint?.item===item)a.hint=null;
    const beforeWave = hasWave(l, a.caught);
    const revealed = g.hidden && filled(g, a.caught).length === g.examples;
    a.caught = a.caught.concat(item);
    delete a.positions[item];
    const pop = done(g, a.caught);
    const released = pop ? l.shells.filter(i => isLocked(l,s.attempt!.caught,i) && !isLocked(l,a.caught,i)) : [];
    const effect: Effect = { kind: pop ? 'pop' : 'correct', pair: action.pair, released, revealed,
        refill:refill(l,a,pending), firstPop: pop && !beforeWave };
    const state = a.caught.length === moves(l).length
        ? victory(s, l, a, rev) : { ...s, rev, attempt: a };
    return { state, effect };
}

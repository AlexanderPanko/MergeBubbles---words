import { canPick, CONTENT, Item, moves, ocean, owner } from './Ocean';
import { Action, boardKeys, partner, playable, newProfile, reduce, rating, State, Step } from './Rules';

export interface KV {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
}
const slot = (idx: number) => 'finds.save.' + idx;
const integer = (x: number, min: number, max: number) => Number.isSafeInteger(x) && x >= min && x <= max;
const position = (x: number) => Number.isFinite(x) && x >= 0 && x <= 1;
const idLimit = Number.MAX_SAFE_INTEGER;
function validProfile(s: State, length = ocean.length): boolean {
    if (!s || s.format !== 1 || !integer(s.rev, 0, idLimit) ||
        typeof s.sound !== 'boolean' || typeof s.vibration !== 'boolean' ||
        !Array.isArray(s.best) || s.best.length !== length || !s.best.every(n => integer(n, 0, 3)) ||
        !integer(s.open, 1, length) || !Array.isArray(s.rewards)) return false;
    const completed = s.best.filter(Boolean).length;
    const earned = ocean.filter(l => s.best[l.id - 1] && l.bonus);
    return s.open === Math.min(completed + 1, length) &&
        s.best.slice(0, completed).every(n => n > 0) &&
        earned.length === s.rewards.length && earned.every(l => s.rewards.indexOf(l.id) !== -1) &&
        integer(s.hints, 0, 5 + earned.reduce((n, l) => n + l.bonus, 0));
}
export function valid(s: State): boolean {
    if (!validProfile(s) || s.content !== CONTENT) return false;
    if(s.wins!==undefined && !integer(s.wins,0,idLimit))return false;
    if(s.lastReward!==undefined && typeof s.lastReward!=='string')return false;
    const a = s.attempt;
    const r = s.result;
    if (r !== null && (!r || a !== null || !integer(r.level, 1, s.open) ||
        !integer(r.id, 1, s.rev) || !integer(r.errors, 0, idLimit) ||
        (r.elapsedMs!==undefined && !integer(r.elapsedMs,0,idLimit)) ||
        r.stars !== rating(ocean[r.level-1],r.errors,r.elapsedMs??0) ||
        r.stars > s.best[r.level - 1] || typeof r.first !== 'boolean' ||
        r.bonus !== (r.first ? ocean[r.level - 1].bonus : 0))) return false;
    if (a === null) return true;
    if (!a || !integer(a.elapsedMs,0,idLimit) || !integer(a.id, 1, s.rev) || !integer(a.level, 1, s.open) ||
        !integer(a.errors, 0, idLimit) || !Array.isArray(a.caught) ||
        !a.positions || typeof a.positions !== 'object' || Array.isArray(a.positions)) return false;
    const l = ocean[a.level - 1];
    if(!Array.isArray(a.made) || !a.misses || !integer(a.threshold,3,5) ||
        typeof s.trained!=='boolean'||typeof a.teaching!=='boolean'||new Set(a.made).size!==a.made.length ||
        a.made.some(id=>!l.recipes.some(r=>r.result===id)) ||
        l.recipes.some(r=>a.caught.includes(r.result)&&!a.made.includes(r.result)) ||
        Object.values(a.misses).some(n=>!integer(n as number,0,l.threshold-1)))return false;
    const legal = moves(l);
    if (a.caught.length >= legal.length || !a.caught.every((item, k) =>
        canPick(l, a.caught.slice(0, k), item))) return false;
    if(a.hint!==null && (!a.hint || !playable(l,a,a.hint.item) ||
        (a.hint.other ? partner(l,a,a.hint.item)!==a.hint.other : owner(l,a.hint.item)!==a.hint.to)))return false;
    const live=boardKeys(l,a);
    return (Object.keys(a.positions) as Item[]).every(i => {
        const p = a.positions[i];
        return live.includes(i) && a.caught.indexOf(i) < 0 && p && position(p.x) && position(p.y);
    });
}

// A small accidental-corruption check over UTF-16 code units. No secret or user identity.
function checksum(text: string): number {
    let a = 1, b = 0;
    for (let i = 0; i < text.length; i++) {
        a = (a + text.charCodeAt(i)) % 65521;
        b = (b + a) % 65521;
    }
    return b * 65536 + a;
}
function encode(state: State) {
    const data = JSON.stringify(state);
    return JSON.stringify({ data, sum: checksum(data) });
}
type Read = { state: State; migrated?: 'extended' | 'restart' };
const LEGACY_LEVELS = 10;
function decode(raw: string): Read | null {
    try {
        const { data, sum } = JSON.parse(raw);
        if (typeof data !== 'string' || checksum(data) !== sum) return null;
        const s: State = JSON.parse(data);
        if(s.attempt && s.attempt.elapsedMs===undefined)s.attempt.elapsedMs=0;
        if (valid(s)) return { state: s };
        if (!validProfile(s,LEGACY_LEVELS)) return null;
        // The first ten boards and their timers, rewards and item IDs are unchanged.
        // Validate the old cap before extending it, including a replay or a pending result.
        if (s.content === 2) {
            if ((s.attempt && s.attempt.level > s.open) || (s.result && s.result.level > s.open)) return null;
            const state = { ...s, content: CONTENT, best: s.best.concat(Array(ocean.length-LEGACY_LEVELS).fill(0)),
                open: s.best[LEGACY_LEVELS-1] ? LEGACY_LEVELS+1 : s.open };
            return valid(state) ? { state, migrated: 'extended' } : null;
        }
        // The original 0.1 campaign used different boards. Keep its preferences only.
        if (integer(s.content, 0, 1)) {
            return { state: { ...newProfile(), rev:s.rev, sound:s.sound, vibration:s.vibration }, migrated:'restart' };
        }
    } catch { /* The other slot may still be readable. */ }
    return null;
}
export class SaveGame {
    state = newProfile();
    warning = '';
    private next = 0;

    constructor(private readonly kv: KV) { this.load(); }

    private load() {
        let best: Read | null = null;
        let damaged = false;
        for (let i = 0; i < 2; i++) {
            try {
                const raw = this.kv.getItem(slot(i));
                if (raw === null || raw === undefined) continue;
                const read = decode(raw);
                if (!read) { damaged = true; continue; }
                if (!best || read.state.rev > best.state.rev) {
                    best = read;
                    this.next = 1 - i;
                }
            } catch { damaged = true; }
        }
        if (best) this.state = best.state;
        if(best?.migrated){
            try {this.commit({state:{...this.state,rev:this.state.rev+1},effect:{kind:'save'}});}
            catch {damaged=true;}
        }
        if (damaged) this.warning = best ? 'Восстановлено предыдущее сохранение' : 'Не удалось прочитать сохранение';
        else if (best?.migrated==='restart') this.warning = 'Новая версия · начинаем с первого уровня';
    }

    /** Throws on failure. The UI can retry the identical step without spending a second hint. */
    commit(step: Step) {
        if (step.state.rev !== this.state.rev + 1 || !valid(step.state)) throw Error('Invalid save step');
        const key = slot(this.next);
        const value = encode(step.state);
        this.kv.setItem(key, value);
        if (this.kv.getItem(key) !== value) throw Error('Save read-back failed');
        this.next = 1 - this.next;
        this.state = step.state;
        if (step.effect.kind === 'reset') {
            // A damaged primary save should not restore the previous campaign.
            try { this.kv.setItem(slot(this.next), value); }
            catch { /* The new revision is already verified in the primary slot. */ }
        }
    }
    apply(action: Action, rev = this.state.rev) {
        const step = reduce(this.state, action, rev);
        if (step) this.commit(step);
        return step;
    }
}

export type EventName = 'start' | 'firstMove' | 'firstWave' | 'miss' | 'error' | 'hint' | 'openShell' | 'finish' | 'next';
/** A separate bounded, on-device playtest log. Failure never invalidates a save. */
export class Journal {
    constructor(private readonly kv: KV) {}
    record(event: EventName, level: number, id: number, extra = 0) {
        try {
            const key = 'finds.local.events';
            const list = JSON.parse(this.kv.getItem(key) || '[]');
            const time=Date.now();
            list.push([time, event, level, id, extra]);
            this.kv.setItem(key, JSON.stringify(list.slice(-300)));
            // Count each local profile only once, even after the oldest events expire.
            if(event==='start' && (level===1 || level===5)){
                const marker='finds.local.first.'+level;
                if(!this.kv.getItem(marker))this.kv.setItem(marker,String(time));
            }
        } catch { /* Playtest history is optional. */ }
    }
}

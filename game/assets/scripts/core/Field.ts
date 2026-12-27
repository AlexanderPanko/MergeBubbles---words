import { done, Item, Level, moves } from './Ocean';
import { boardKeys, playable, partner, Attempt, Pair, Point, Positions } from './Rules';

export const WIDTH = 390;
export const clamp = (v: number, from: number, to: number) => Math.min(to, Math.max(from, v));
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export type Circle = Point & { r: number };
export type Body = Circle & {
    key: Item; vx: number; vy: number; home: Point; phase: number; squash: number;
};
export type Layout = {
    h: number; goals: Circle[]; textY: number; top: number; bottom: number; hintY: number; radius: number;
};
const rowsFor = (count: number) => {
    switch (count) {
        case 1: case 2: case 3: return [count];
        case 4: return [2,2];
        case 5: return [2,3];
        case 6: return [3, 3];
        case 7: return [2, 3, 2];
        case 8: return [3, 2, 3];
        case 10: return [3, 4, 3];
        default: return [3, 3, 3];
    }
};
/** Logical points, origin at the top left of the safe rectangle. */
export function layout(h: number, count: number): Layout {
    const extra = clamp(h - 625, 0, 330);
    const y = 126 + extra * 0.235;
    const goalR = 52 + Math.min(extra / 45, 4);
    const goals = [66, 195, 324].map(x => ({ x, y, r: goalR }));
    const textY = y + 93 + extra * .048;
    const top = textY + 27 + extra * .035;
    const bottom = h - 88 - extra * .1;
    const rows = rowsFor(count);
    const radius = Math.min(51, (WIDTH - 26) / (Math.max(...rows) * 2) - 3,
        (bottom - top) / (2 * rows.length) - 2);
    return { h, goals, textY, top, bottom, hintY: h - 48 - extra * .062, radius };
}
function shuffle(l: Level, a: Attempt): Item[] {
    const id=a.id;
    const arr=l.recipes.length?boardKeys(l,a):moves(l);
    let seed = (l.id * 1237 + id * 31 + 79) >>> 0;
    for (let k = arr.length - 1; k > 0; k--) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const j = seed % (k + 1);
        [arr[k], arr[j]] = [arr[j], arr[k]];
    }
    // A clear first gesture. Never force the player to follow it.
    if (l.id === 1) {
        const from = arr.indexOf('bucket');
        [arr[from], arr[4]] = [arr[4], arr[from]];
    }
    if(a.teaching){
        for(const [key,pos] of [['lens',3],['rim',5]] as const){
            const from=arr.indexOf(key);
            [arr[from],arr[pos]]=[arr[pos],arr[from]];
        }
    }
    return arr;
}
function makeBodies(l: Level, a: Attempt, box: Layout): Body[] {
    const order = shuffle(l, a);
    const rows = rowsFor(order.length);
    const list: Body[] = [];
    const radius = box.radius;
    const height = box.bottom - box.top;
    const rowGap = Math.min(147, height / rows.length);
    let n=0;
    for (let j=0; j<rows.length; j++) {
        const count = rows[j];
        const gap = Math.min(count === 2 ? 145 : 119, (WIDTH - 14) / count);
        for (let i=0; i<count; i++, n++) {
            const key = order[n];
            if (a.caught.indexOf(key) >= 0) continue;
            const phase = n * 2.45 + l.id * 1.7;
            const x = WIDTH / 2 + gap * (i - (count - 1) / 2)
                + Math.sin(j * 3.7 + 1) * (count === 4 ? 0 : 7) + Math.cos(phase) * 5;
            const y = (box.top + box.bottom) / 2 + rowGap * (j - (rows.length - 1) / 2)
                + Math.cos(phase + .3) * Math.min(12, Math.max(2, rowGap / 2 - radius - 3));
            const p = a.positions[key];
            list.push({ key, x: p ? p.x * WIDTH : x, y: p ? box.top + p.y * height : y,
                home: { x, y }, r: radius, vx: 0, vy: 0, squash: 0, phase });
        }
    }
    return list;
}

/** Circle separation and mass-weighted impulse adapted from MYC-5 BubbleMatch.contact. */
function contact(a: Body, b: Body) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const radius = a.r + b.r + 1;
    const squared = dx * dx + dy * dy;
    if (squared >= radius * radius) return;
    const d = Math.sqrt(squared);
    const nx = d > .001 ? dx / d : 1, ny = d > .001 ? dy / d : 0;
    const ma = 1 / (a.r * a.r), mb = 1 / (b.r * b.r);
    const share = ma / (ma + mb), rest = 1 - share;
    const depth = radius - d;
    a.x -= nx * depth * share;
    a.y -= ny * depth * share;
    b.x += nx * depth * rest;
    b.y += ny * depth * rest;
    const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (v >= 0) return;
    const impulse = v * 1.32;
    a.vx += impulse * nx * share; a.vy += impulse * ny * share;
    b.vx -= impulse * nx * rest; b.vy -= impulse * ny * rest;
    a.squash = b.squash = Math.max(a.squash, b.squash, Math.min(.09, -v / 720));
}
function confine(b: Body, box: Layout) {
    const x = clamp(b.x, b.r + 6, WIDTH - b.r - 6);
    const y = clamp(b.y, box.top + b.r, box.bottom - b.r);
    if (x !== b.x) { b.vx *= -.34; b.x = x; }
    if (y !== b.y) { b.vy *= -.34; b.y = y; }
}
export class Field {
    readonly box: Layout;
    readonly bodies: Body[];
    age = 0;
    private accumulator = 0;
    constructor(readonly level: Level, a: Attempt, height: number) {
        this.box = layout(height, level.openingSize);
        this.bodies = [];
        this.sync(a);
    }
    sync(a:Attempt) {
        const updated=makeBodies(this.level,a,this.box);
        this.bodies.splice(0,this.bodies.length,...updated);
        const placed=updated.filter(b=>a.positions[b.key]);
        const incoming=updated.filter(b=>!a.positions[b.key]);
        if(placed.length && incoming.length) {
            // Put a refill into free spaces before resolving contact. A merge result
            // already has the destination bubble's position in the saved attempt.
            const {top,bottom}=this.box;
            const spots:Point[]=[];
            for(let row=0; row<3; row++)for(let col=0; col<3; col++)
                spots.push({x:WIDTH*(col+.5)/3, y:top+(bottom-top)*(row+.5)/3});
            for(const b of incoming){
                const clearance=(spot:Point)=>Math.min(...placed.map(o=>distance(spot,o)));
                const best=spots.reduce((x,y)=>clearance(x)>=clearance(y)?x:y);
                b.x=best.x; b.y=best.y;
                placed.push(b);
            }
        }
        this.separate(30);
        // Fall back to the original non-overlapping layout on extreme aspect changes.
        if (this.bodies.some((b,i) => this.bodies.some((o,k) => i !== k && distance(b,o) < b.r+o.r-.1))) {
            for (const b of this.bodies) { b.x = b.home.x; b.y = b.home.y; }
            this.separate(20);
        }
        // The shuffled homes only seed a fresh deal. Never pull surviving bubbles
        // across the board into a different shuffle after each merge or reload.
        for(const b of this.bodies)b.home={x:b.x,y:b.y};
    }
    private separate(passes: number) {
        const bodies = this.bodies;
        for (let p = 0; p < passes; p++) {
            for (let i=0; i<bodies.length; i++) {
                for (let j=i+1; j<bodies.length; j++) contact(bodies[i], bodies[j]);
                confine(bodies[i], this.box);
            }
        }
    }
    advance(dt: number, selected: Item | null) {
        this.accumulator += Math.min(dt, .067);
        const step = 1/60;
        while (this.accumulator >= step) {
            this.accumulator -= step;
            this.simulate(step, selected);
        }
    }
    private simulate(dt: number, selected: Item | null) {
        this.age += dt;
        for (const b of this.bodies) {
            if (selected === b.key) continue;
            const dx = b.home.x + Math.sin(this.age * .74 + b.phase) * 7 - b.x;
            const dy = b.home.y + Math.cos(this.age * 1.09 + b.phase) * 8 - b.y;
            b.vx += (dx * 6.7 - b.vx * 3.5) * dt;
            b.vy += (dy * 6.7 - b.vy * 3.5) * dt;
            b.x += b.vx * dt; b.y += b.vy * dt;
            b.squash *= .88;
        }
        this.separate(5);
    }
    shock(origin: Point) {
        for (const b of this.bodies) {
            const d = Math.max(1, distance(origin,b));
            const kick = Math.max(45, 152 - d * .18);
            b.vx += (b.x-origin.x) / d * kick; b.vy += (b.y-origin.y) / d * kick;
            b.squash = .075;
        }
    }
    positions(): Positions {
        const result: Positions = {};
        for (const b of this.bodies) {
            result[b.key] = { x: b.x / WIDTH, y: (b.y-this.box.top) / (this.box.bottom-this.box.top) };
        }
        return result;
    }
    itemAt(p: Point) {
        return this.bodies.find(b => distance(b,p) <= b.r + 2);
    }
    target(p: Point, a: Attempt, drag = false) {
        let best = -1, closest = Infinity;
        for (let i=0; i<3; i++) {
            const g = this.box.goals[i];
            if (done(this.level.groups[i],a.caught)) continue;
            const d = distance(p,g);
            if ((d <= g.r + (drag ? .32 * this.box.radius : 5) ||
                (Math.abs(p.x - g.x) < 60 && p.y>g.y+27 && p.y<g.y+65)) && d < closest) {
                best = i;
                closest = d;
            }
        }
        return best;
    }
}

type Touch = { id: number; item: Item | null; origin: Point; point: Point; target: number; dragging: boolean };
export type Gesture = { kind: 'miss' | 'tap' | 'cancel' | 'shell' } | { kind: 'pair'; pair: Pair; from: Point };
/** A touch and a mouse follow exactly the same state machine. Only one pointer can own it. */
export class Input {
    selected: Item | null = null;
    active: Touch | null = null;
    hover = -1;
    constructor(public field: Field) {}
    reset() { this.active = null; this.selected = null; this.hover = -1; }
    grab(id: number, p: Point, a: Attempt): 'grab' | 'shell' | 'other' | 'busy' {
        if (this.active) return 'busy';
        const body = this.field.itemAt(p);
        if (body && !playable(this.field.level,a,body.key)) return 'shell';
        const target = this.field.target(p,a);
        this.active = {id, item: body ? body.key : null, origin: p, point: p, target, dragging: false};
        return body ? 'grab' : 'other';
    }
    move(id: number, p: Point, a: Attempt) {
        const drag = this.active;
        if (!drag || drag.id !== id) return;
        drag.point = p;
        drag.dragging = drag.dragging || distance(drag.origin,p) > 9;
        if (drag.item && drag.dragging) this.hover = this.field.target(p,a,true);
    }
    release(id: number, p: Point, a: Attempt, cancel = false): Gesture {
        const d = this.active;
        if (!d || d.id !== id) return { kind: 'cancel' };
        if (cancel) { this.reset(); return { kind: 'cancel' }; }
        this.move(id,p,a);
        const selected = this.selected;
        const to = this.hover;
        this.active=null; this.hover=-1;
        if (d.item && !d.dragging) {
            if(selected && partner(this.field.level,a,selected)===d.item){
                this.selected=null;
                return {kind:'pair',pair:{item:selected,to:-1,other:d.item},from:d.origin};
            }
            this.selected = selected === d.item ? null : d.item;
            return { kind: 'tap' };
        }
        this.selected=null;
        if (d.item && d.dragging && to >= 0) return { kind: 'pair', pair: { item:d.item, to }, from: p };
        if(d.item && d.dragging){
            const target=this.field.itemAt(p);
            if(target && target.key!==d.item && playable(this.field.level,a,target.key))
                return {kind:'pair',pair:{item:d.item,to:-1,other:target.key},from:p};
        }
        if (selected && !d.item && !d.dragging && d.target >= 0 && this.field.target(p,a) === d.target) {
            const body = this.field.bodies.find(b=>b.key === selected);
            if (body) return { kind:'pair', pair: { item:selected, to:d.target }, from:{ x:body.x,y:body.y } };
        }
        return { kind: 'miss' };
    }
}

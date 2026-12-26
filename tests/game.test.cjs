const test = require('node:test');
const assert = require('node:assert/strict');
const { rawItems, ocean, items, canPick, owner, done, moves, filled, label, hasWave } = require('../.work/test/core/Ocean');
const { boardKeys, playable, partner, newProfile, reduce, total, score, proposedHint, nextReward } = require('../.work/test/core/Rules');
const { SaveGame, valid, Journal } = require('../.work/test/core/Storage');

class Memory {
    entries = new Map();
    getItem(k) { return this.entries.get(k) ?? null; }
    setItem(k, v) { this.entries.set(k, v); }
}
const act = pair=>({type:'match',pair,positions:{}});
const start = level => ({ type: 'start', level });
test('reset preserves preferences and clears progress in both save slots',()=>{
    const kv=new Memory(), save=new SaveGame(kv);
    save.apply({type:'toggle',key:'sound'});
    save.apply({type:'toggle',key:'vibration'});
    playAll(save,1);
    save.apply(start(2));
    const rev=save.state.rev;
    save.apply({type:'reset'});
    const expected={...newProfile(),rev:rev+1,sound:false,vibration:false};
    assert.deepEqual(save.state,expected);
    assert.equal(save.apply(start(1),rev),null);
    for(const [key,value] of kv.entries){
        const single=new Memory();
        single.setItem(key,value);
        assert.deepEqual(new SaveGame(single).state,expected);
    }
});
const match = (item, to, positions = {}) => ({ type: 'match', pair: { item, to }, positions });
const hint = (visible, prefer) => ({ type: 'hint', visible, prefer, positions: {} });
function position(level) {
    const s = newProfile();
    for (let i=1;i<level;i++) {
        s.best[i-1]=3;
        if(ocean[i-1].bonus) s.rewards.push(i);
    }
    s.open=level;
    return reduce(s, start(level)).state;
}
function playAll(save, level, errors = 0) {
    const l = ocean[level-1];
    save.apply(start(level));
    if(save.state.attempt.teaching)save.apply(act({item:'rim',other:'lens',to:-1}));
    const available=boardKeys(l,save.state.attempt).find(i=>owner(l,i)>=0&&playable(l,save.state.attempt,i));
    for (let i=0;i<errors;i++)
        assert.equal(save.apply(match(available,(owner(l,available)+1)%3)).effect.kind,'error');
    while (save.state.attempt) {
        const a = save.state.attempt;
        const pair = proposedHint(l, a, boardKeys(l,a));
        assert.ok(pair);
        save.apply(act(pair));
    }
}
test('10 levels, 61 images, 98 memberships, 15 examples, 83 moves, all groups unambiguous', () => {
    const art = new Set();
    let examples = 0;
    assert.deepEqual(ocean.map(l=>l.id), [1,2,3,4,5,6,7,8,9,10]);
    assert.deepEqual(ocean.map(l=>moves(l).length), [9,6,7,8,9,9,9,8,10,8]);
    assert.deepEqual(ocean.map(l=>l.groups.filter(g=>g.members.every(i=>!l.shells.includes(i)&&!l.recipes.some(r=>r.result===i&&r.parts.some(k=>l.shells.includes(k))))).length),[3,3,3,3,2,2,1,2,1,1]);
    for(const l of ocean) {
        const all = l.groups.flatMap(g=>g.members);
        assert.equal(l.groups.length, 3);
        assert.equal(new Set(all).size, all.length);
        for(const i of l.shells) assert.ok(rawItems(l).includes(i));
        for(const i of rawItems(l))art.add(i);
        for(const g of l.groups) {
            assert.equal(g.hidden,g.examples===2);
            examples+=g.examples;
            assert.equal(filled(g,[]).length,g.examples);
            if(g.hidden) {
                assert.equal(label(g,[]),'?');
                assert.notEqual(label(g,[g.members[2]]),'?');
            }
            for(const i of g.members) {
                assert.ok(items[i]);
                art.add(i);
            }
        }
    }
    assert.equal(examples,15);
    assert.equal(ocean.flatMap(moves).length + examples,98);
    art.add("pearl");assert.equal(art.size,61);
    assert.deepEqual(art,new Set(Object.keys(items)));
});
test('all reachable subsets accept a move, no early shell, duplicate or wrong target acceptance', t => {
    let count = 0, edges = 0;
    for(const level of ocean) for(const threshold of (level.reserve.length?[3,4,5]:[4])) {
        const visited = new Set(), all = moves(level);
        function visit(s) {
            const a = s.attempt;
            if(!a) {assert.equal(s.result.stars,3); return;}
            const key = a.caught.slice().sort().join(',')+'|'+a.made.slice().sort().join(',');
            if(visited.has(key)) return;
            visited.add(key);
            assert.ok(valid(s));
            count++;
            let ways=0;
            const candidate=proposedHint(level, a, boardKeys(level,a));
            assert.ok(candidate && playable(level,a,candidate.item));
            for(const r of level.recipes){
                const [item,other]=r.parts;
                const step=reduce(s,act({item,other,to:-1}));
                if(!partner(level,a,item)){assert.equal(step,null);continue;}
                assert.equal(step.effect.kind,'merge');
                assert.ok(boardKeys(level,step.state.attempt).includes(r.result));
                ways++; edges++;visit(step.state);
            }
            for (const i of all) {
                const dest=owner(level,i);
                const step=reduce(s,match(i,dest));
                const locked = !hasWave(level,a.caught) && level.shells.includes(i);
                if (locked || !playable(level,a,i)) { assert.equal(step,null);continue; }
                assert.ok(step);
                assert.equal(step.state.rev,s.rev+1);
                assert.equal(step.state.attempt?.caught.length ?? all.length,a.caught.length+1);
                assert.equal(step.effect.firstPop, !hasWave(level,a.caught) && done(level.groups[dest],[...a.caught,i]));
                assert.deepEqual(step.effect.released,step.effect.firstPop ? level.shells : []);
                assert.equal(reduce(step.state,match(i,dest),s.rev),null);
                ways++; edges++;
                visit(step.state);
            }
            assert.ok(ways>0);
        }
        const initial=position(level.id);initial.attempt.threshold=threshold;visit(initial);
    }
    t.diagnostic(count+' nonterminal boards, '+edges+' valid transitions');
});
test('round trip after every move and wave, one-time rewards, unlocked levels and final score', () => {
    const kv=new Memory();let store=new SaveGame(kv);
    assert.equal(store.apply(start(2)),null);
    for(const l of ocean) {
        assert.equal(store.state.open,l.id);
        store.apply(start(l.id));
        while(store.state.attempt) {
            const a=store.state.attempt;
            const p=proposedHint(l,a,boardKeys(l,a));
            const rev=store.state.rev;
            const action=act(p);
            store.apply(action);
            const other=new SaveGame(kv);
            assert.deepEqual(other.state,store.state);
            assert.equal(other.apply(action,rev),null);
            assert.ok(valid(other.state));
            store=other;
        }
        assert.equal(store.state.hints,5+Math.floor(l.id/3));
        assert.equal(store.state.result.bonus,l.bonus);
        playAll(store,l.id,4);
        assert.equal(store.state.result.bonus,0);
        assert.equal(store.state.result.stars,1);
        assert.equal(store.state.best[l.id-1],3);
        assert.equal(store.state.hints,5+Math.floor(l.id/3));
    }
    assert.equal(total(store.state),30);
    assert.equal(store.state.open,10);
    assert.equal(store.apply(start(11)),null);
    assert.equal(nextReward(store.state),undefined);
    assert.deepEqual(store.state.rewards,[3,6,9]);
    store.apply({type:'dismiss'});
    assert.equal(new SaveGame(kv).state.result,null);
});
test('individual time targets, single star penalty, persistence and retry',()=>{
    const {rating,elapsedText}=require('../.work/test/core/Rules');
    assert.equal(new Set(ocean.map(l=>l.targetSeconds)).size,ocean.length);
    for(const l of ocean){
        const limit=l.targetSeconds*1000;
        assert.ok(limit>0);
        assert.equal(rating(l,0,limit),3);
        assert.equal(rating(l,0,limit+1),2);
        assert.equal(rating(l,0,limit*10),2);
        assert.equal(rating(l,1,limit+1),1);
        assert.equal(rating(l,3,limit+1),1);
    }
    const kv=new Memory(), store=new SaveGame(kv);
    store.apply(start(1));
    const ms=61000;
    store.apply({type:'checkpoint',positions:{},elapsedMs:ms});
    const resumed=new SaveGame(kv);
    assert.equal(resumed.state.attempt.elapsedMs,ms);
    assert.equal(elapsedText(ocean[0],ms),'1:01');
    assert.equal(resumed.apply({...match('bucket',0),elapsedMs:1}),null);
    for(const key of moves(ocean[0]))resumed.apply(match(key,owner(ocean[0],key)));
    const won=new SaveGame(kv);
    assert.equal(won.state.result.elapsedMs,ms);
    assert.equal(won.state.result.stars,2);
    assert.equal(won.state.open,2);
    won.apply(start(1));
    assert.equal(won.state.attempt.elapsedMs,0);
    assert.equal(won.state.best[0],2);
});
test('ratings and replays 2 > 1 > 3, hint exhaustion and hints do not change score', () => {
    assert.deepEqual([0,1,2,3,100].map(score),[3,2,2,1,1]);
    const kv=new Memory(); const store=new SaveGame(kv);
    playAll(store,1,1); assert.equal(total(store.state),2);
    playAll(store,1,3); assert.equal(total(store.state),2);
    store.apply(start(1));
    const visible=moves(ocean[0]);
    assert.equal(store.apply(hint([])),null);
    for(let i=0;i<5;i++) {
        const h=store.apply(hint(visible));
        const p=h.effect.pair;
        assert.equal(store.state.hints,4-i);
        assert.equal(store.apply(hint(visible)),null);
        const resumed=new SaveGame(kv);
        assert.deepEqual(resumed.state.attempt.hint,p);
        assert.equal(resumed.apply(hint(visible)),null);
        store.apply(match(p.item,p.to));
    }
    assert.equal(store.apply(hint(visible)),null);
    while(store.state.attempt) {
        const p=proposedHint(ocean[0],store.state.attempt,visible);
        store.apply(match(p.item,p.to));
    }
    assert.equal(total(store.state),3);
    assert.equal(store.state.hints,0);
});
test('closed shells, examples, finished groups and stale callbacks cannot consume moves', () => {
    let s=position(8);
    assert.equal(reduce(s,match('coins',0)),null);
    assert.equal(reduce(s,match('ruby',0)),null);
    assert.equal(reduce(s,hint(['ruby','cup'])),null);
    for(const [item,other] of [['needle','dial'],['chartA','chartB']])s=reduce(s,act({item,other,to:-1})).state;
    for(const i of ['compass','chart','scope']) s=reduce(s,match(i,1)).state;
    assert.equal(reduce(s,match('mask',1)),null);
    const step=reduce(s,hint(['ruby','cup'],'cup'));
    assert.equal(step.effect.pair.item,'cup');
    const correct=reduce(step.state,match('cup',0));
    assert.equal(correct.effect.revealed,true);
    assert.equal(correct.effect.kind,'correct');
    assert.equal(reduce(correct.state,match('ruby',0),step.state.rev),null);
});
test('read-back failure, quota error, restart after wrong move, corrupt latest, malformed inputs', () => {
    const kv=new Memory();const store=new SaveGame(kv);
    store.apply(start(1));
    const a=store.state;
    const h=reduce(a,hint(moves(ocean[0])));
    const original=kv.setItem;
    kv.setItem=()=>{throw Error('quota');};
    assert.throws(()=>store.commit(h));
    assert.equal(store.state,a);
    kv.setItem=()=>{};
    assert.throws(()=>store.commit(h));
    kv.setItem=original;
    store.commit(h);
    assert.throws(()=>store.commit(h));
    assert.equal(store.state.hints,4);
    const checkpoint=store.state;
    store.apply(match('bucket',2,{bucket:{x:0.6,y:0.5}}));
    const restored=new SaveGame(kv);
    assert.equal(restored.state.attempt.errors,1);
    assert.deepEqual(restored.state.attempt.positions.bucket,{x:0.6,y:0.5});
    kv.setItem('finds.save.0','truncated');
    const fallback=new SaveGame(kv);
    assert.deepEqual(fallback.state,checkpoint);
    assert.ok(fallback.warning);
    fallback.apply({type:'toggle',key:'sound'});
    assert.equal(new SaveGame(kv).state.sound,false);
    for (const change of [{errors:-1},{caught:['anchor']},{positions:{bucket:{x:0,y:2}}},{caught:['crab','crab']}])
        assert.equal(valid({...a,attempt:{...a.attempt,...change}}),false);
    assert.equal(valid({...a,hints:6}),false);
    assert.equal(valid({...a,open:11}),false);
    assert.equal(valid({...a,best:[3]}),false);
    assert.equal(valid({...a,rewards:[3]}),false);
    assert.equal(valid({...position(5),attempt:{...position(5).attempt,caught:['snorkel']}}),false);
});
test('playtest log bounded, failure non-blocking', () => {
    const kv = new Memory(); const events = new Journal(kv);
    events.record('start',1,1);
    const first = kv.getItem('finds.local.first.1');
    assert.ok(first);
    assert.equal(kv.getItem('finds.local.first.5'),null);
    events.record('start',5,9);
    for(let i=0;i<310;i++) events.record('start',1,i);
    assert.equal(JSON.parse(kv.getItem('finds.local.events')).length,300);
    assert.equal(kv.getItem('finds.local.first.1'),first);
    assert.ok(kv.getItem('finds.local.first.5'));
    kv.setItem=()=>{throw Error('full');};
    assert.doesNotThrow(()=>events.record('miss',1,5));
});

test('old campaign resets once, keeping settings',()=>{
    const kv=new Memory();
    const data=JSON.stringify({...position(9),content:1,sound:false,hints:0,rev:20});
    let x=1,y=0;
    for(const c of data){x=(x+c.charCodeAt(0))%65521;y=(y+x)%65521;}
    kv.setItem('finds.save.0',JSON.stringify({data,sum:y*65536+x}));
    const store=new SaveGame(kv);
    assert.deepEqual(store.state,{...newProfile(),sound:false,rev:store.state.rev});
    store.apply(start(1));
    store.apply(match('bucket',0));
    assert.deepEqual(new SaveGame(kv).state,store.state);
});
test('tutorial must finish, result stays playable, wrong pairs are free and hints respect shells',()=>{
    let s=position(6);
    assert.ok(s.attempt.teaching);
    assert.equal(reduce(s,hint(['rim','lens'])),null);
    s=reduce(s,act({item:'lens',other:'rim',to:-1})).state;
    assert.ok(s.trained && playable(ocean[5],s.attempt,'mask'));
    assert.equal(reduce(s,start(6)).state.attempt.teaching,false);
    s=position(8);
    for(let i=1;i<=3;i++){
        const step=reduce(s,act({item:'chartA',other:'dial',to:-1}));
        assert.equal(step.effect.kind,'bounce');
        assert.equal(step.effect.auto?.other,i===3?'chartB':undefined);
        s=step.state;
        assert.equal(s.attempt.errors,0);
        assert.equal(s.hints,5);
    }
    s=position(9);
    for(let i=0;i<6;i++){
        const step=reduce(s,match('trunk',0));
        assert.equal(step.effect.auto,undefined);
        s=step.state;
    }
    assert.deepEqual(s.attempt.misses,{});
});
test('every refill threshold permits completion with exactly one refill',()=>{
    for(const level of [9,10])for(const threshold of [3,4,5]){
        const l=ocean[level-1];
        let s=reduce(position(level),{...start(level),threshold}).state, waves=0;
        while(s.attempt){
            const a=s.attempt;
            const step=reduce(s,act(proposedHint(l,a,boardKeys(l,a))));
            if(step.effect.refill)waves++;
            s=step.state;
            assert.ok(valid(s));
        }
        assert.equal(waves,1);
    }
});

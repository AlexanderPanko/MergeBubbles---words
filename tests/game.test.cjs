const test = require('node:test');
const assert = require('node:assert/strict');
const { rawItems, ocean, items, owner, done, moves, filled, label, hasWave, isLocked, book, MAX_STARS, PAGE_SIZE } = require('../.work/test/core/Ocean');
const { itinerary } = require('../.work/test/core/Voyages');
const { boardKeys, playable, partner, newProfile, reduce, total, score, proposedHint, nextReward, reserveLeft } = require('../.work/test/core/Rules');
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
test('100 consecutive boards, unchanged introduction, distinct goals and valid artwork', () => {
    const art = new Set();
    let examples = 0;
    const intro=ocean.slice(0,10);
    assert.deepEqual(ocean.map(l=>l.id), Array.from({length:100},(_,i)=>i+1));
    assert.equal(new Set(ocean.map(l=>l.name)).size,100);
    assert.equal(new Set(ocean.slice(10).map(l=>l.groups.map(g=>g.key).sort().join(','))).size,90);
    assert.equal(itinerary.length,10);
    assert.equal(PAGE_SIZE,10);
    assert.equal(new Set(itinerary.map(p=>p.art)).size,10);
    assert.ok(itinerary.every(p=>p.stops.length===5 && p.name));
    assert.deepEqual(intro.map(l=>moves(l).length), [9,6,7,8,9,9,9,8,10,8]);
    assert.deepEqual(intro.map(l=>l.groups.filter(g=>g.members.every(i=>!l.shells.includes(i)&&!l.recipes.some(r=>r.result===i&&r.parts.some(k=>l.shells.includes(k))))).length),[3,3,3,3,2,2,1,2,1,1]);
    assert.equal(book.length,18);
    for (const r of book) assert.ok(r.levels.some(id=>id>10),r.result);
    for(const l of ocean) {
        const all = l.groups.flatMap(g=>g.members);
        assert.equal(l.groups.length, 3);
        assert.equal(new Set(all).size, all.length);
        assert.equal(l.place,itinerary[Math.floor((l.id-1)/PAGE_SIZE)]);
        assert.equal(l.bonus,Number(l.id%3===0));
        const raw=rawItems(l);
        assert.equal(new Set(raw).size,raw.length);
        assert.equal(l.openingSize,raw.length-l.reserve.length);
        if(l.id>10)assert.ok([8,9].includes(l.openingSize));
        for(const keys of [l.shells,l.reserve]){
            assert.equal(new Set(keys).size,keys.length);
            assert.ok(keys.every(i=>raw.includes(i)));
        }
        for(const r of l.recipes) {
            assert.ok(moves(l).includes(r.result));
            assert.ok(r.parts.every(i=>raw.includes(i) && !all.includes(i)));
        }
        for(const i of raw)art.add(i);
        for(const g of l.groups) {
            assert.ok([3,4].includes(g.members.length));
            assert.ok([0,1,2].includes(g.examples));
            if(l.id<61)assert.equal(g.hidden,g.examples===2);
            if(g.hidden)assert.ok(g.examples>0);
            examples+=g.examples;
            assert.equal(filled(g,[]).length,g.examples);
            if(g.hidden) {
                assert.equal(label(g,[]),'?');
                assert.notEqual(label(g,[g.members[g.examples]]),'?');
            }
            for(const i of g.members) {
                assert.ok(items[i]);
                art.add(i);
            }
        }
    }
    assert.equal(examples,196);
    assert.equal(ocean.flatMap(moves).length,945);
    assert.equal(ocean.flatMap(l=>l.recipes).length,381);
    art.add("pearl");assert.equal(art.size,115);
    assert.deepEqual(art,new Set(Object.keys(items)));
});
test('each new leg adds actions and recipes, tightens the pace and never removes locks on average',t=>{
    let previous;
    for(let i=10;i<ocean.length;i+=PAGE_SIZE){
        const leg=ocean.slice(i,i+PAGE_SIZE);
        const count=fn=>leg.reduce((n,l)=>n+fn(l),0);
        const actions=count(l=>rawItems(l).length),merges=count(l=>l.recipes.length);
        const locks=count(l=>l.shells.length+l.doubleShells.length);
        const pace=count(l=>l.targetSeconds)/actions;
        if(previous){
            assert.ok(actions>previous.actions && merges>previous.merges && locks>=previous.locks);
            assert.ok(pace<previous.pace && previous.pace-pace<.6);
        }
        for(const l of leg){
            const perAction=l.targetSeconds/rawItems(l).length;
            assert.ok(perAction>=3.5 && Math.abs(perAction-pace)<.5);
            assert.ok(l.threshold<=5);
        }
        t.diagnostic(`${i+1}–${i+PAGE_SIZE}: ${actions/10} actions, ${merges/10} merges, ${locks/10} locks, ${pace.toFixed(2)} s/action`);
        previous={actions,merges,locks,pace};
    }
    assert.equal(ocean.find(l=>l.doubleShells.length).id,41);
    assert.equal(ocean.find(l=>l.groups.some(g=>g.hidden&&g.examples===1)).id,61);
});
test('pace changes smoothly from the old finale and new lessons are immediately playable',()=>{
    const seconds=l=>l.targetSeconds/rawItems(l).length;
    const species=['fish','crustaceans','mollusks','mammals'];
    const themes=new Set(ocean.slice(0,10).map(l=>l.groups.map(g=>g.key).sort().join(',')));
    let peak=rawItems(ocean[9]).length;
    for (const l of ocean.slice(10)) {
        const change=seconds(l)-seconds(ocean[l.id-2]);
        // Whole-second clocks can give two neighbouring boards almost the same pace.
        assert.ok(change>=-.1 && change<=.02,'abrupt pace change on '+l.id);
        const count=rawItems(l).length;
        assert.ok(count<=peak+1,'jump in action count on '+l.id);
        peak=Math.max(peak,count);
        const keys=l.groups.map(g=>g.key).sort();
        assert.ok(!themes.has(keys.join(',')),'repeated set of goals on '+l.id);
        themes.add(keys.join(','));
        if(keys.includes('sea'))assert.ok(!species.some(k=>keys.includes(k)),'ambiguous animal goal on '+l.id);
        if(l.id===11 || l.id===21) {
            const a=position(l.id).attempt;
            const [item,other]=l.id===11?['cone','scoop']:['flatBall','pump'];
            assert.equal(partner(l,a,item),other);
        }
    }
    assert.equal(peak,17);
    assert.equal(ocean.find(l=>l.reserve.length>4).id,31);
    assert.equal(ocean.find(l=>l.reserve.length>=8).id,80);
    assert.equal(ocean.find(l=>l.groups.every(g=>g.hidden)).id,91);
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
            const live=boardKeys(level,a);
            assert.ok(live.length>0 && live.length<=10);
            if(level.id>10)assert.ok(live.length<=9);
            assert.equal(live.length+reserveLeft(level,a)+a.caught.length+a.made.length,all.length+level.recipes.length);
            const candidate=proposedHint(level,a,live);
            assert.ok(candidate && playable(level,a,candidate.item),level.id+' at '+threshold+': '+key);
            assert.ok(candidate.other ? partner(level,a,candidate.item)===candidate.other : owner(level,candidate.item)===candidate.to && candidate.to>=0);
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
                const locked = isLocked(level,a.caught,i);
                if (locked || !playable(level,a,i)) { assert.equal(step,null);continue; }
                assert.ok(step);
                assert.equal(step.state.rev,s.rev+1);
                assert.equal(step.state.attempt?.caught.length ?? all.length,a.caught.length+1);
                assert.equal(step.effect.firstPop, !hasWave(level,a.caught) && done(level.groups[dest],[...a.caught,i]));
                const before=level.groups.filter(g=>done(g,a.caught)).length;
                const unlocked=before===0 ? level.shells.filter(i=>!level.doubleShells.includes(i)) :
                    before===1 ? level.doubleShells : [];
                assert.deepEqual(step.effect.released,step.effect.kind==='pop'?unlocked:[]);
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
    assert.equal(total(store.state),300);
    assert.equal(total(store.state),MAX_STARS);
    assert.equal(store.state.open,100);
    assert.equal(store.apply(start(101)),null);
    assert.equal(nextReward(store.state),undefined);
    assert.deepEqual(store.state.rewards,Array.from({length:33},(_,i)=>(i+1)*3));
    store.apply({type:'dismiss'});
    assert.equal(new SaveGame(kv).state.result,null);
});
test('individual time targets, single star penalty, persistence and retry',()=>{
    const {rating,elapsedText}=require('../.work/test/core/Rules');
    assert.deepEqual(ocean.slice(0,10).map(l=>l.targetSeconds),[45,30,35,40,50,55,60,65,75,80]);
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

function legacy(s,content=2) {
    const data=JSON.stringify({...s,best:s.best.slice(0,10),open:Math.min(10,s.open),content});
    let x=1,y=0;
    for(const c of data){x=(x+c.charCodeAt(0))%65521;y=(y+x)%65521;}
    return JSON.stringify({data,sum:y*65536+x});
}
test('0.2 upgrades once, preserving partial attempts, rewards, settings and the old final result',()=>{
    const kv=new Memory(),store=new SaveGame(kv);
    store.apply({type:'toggle',key:'sound'});
    function check(){
        const disk=new Memory();
        disk.setItem('finds.save.0',legacy(store.state));
        const upgraded=new SaveGame(disk);
        assert.equal(upgraded.warning,'');
        assert.deepEqual(upgraded.state,{...store.state,rev:store.state.rev+1});
        assert.deepEqual(new SaveGame(disk).state,upgraded.state);
        return upgraded;
    }
    for(let i=1;i<=9;i++)playAll(store,i,i%2);
    store.apply(start(10));
    store.apply({...hint(boardKeys(ocean[9],store.state.attempt)),elapsedMs:5123});
    assert.equal(check().state.open,10);
    playAll(store,10,2);
    const won=check();
    assert.ok(won.apply(start(11)));
    store.apply({type:'dismiss'});
    assert.equal(check().state.open,11);
    store.apply(start(8));
    store.apply(act({item:'chartA',other:'chartB',to:-1}));
    assert.deepEqual(check().state.attempt.made,['chart']);
    const broken=new Memory();
    broken.setItem('finds.save.0',legacy({...store.state,open:2}));
    assert.ok(new SaveGame(broken).warning);
});
test('old campaign resets once, keeping settings',()=>{
    const kv=new Memory();
    kv.setItem('finds.save.0',legacy({...position(9),sound:false,hints:0,rev:20},1));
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
test('at all thresholds each refill supplies the next batch exactly once, with zero paid hints',()=>{
    for(const l of ocean.filter(l=>l.reserve.length))for(const threshold of [3,4,5]){
        let s=reduce({...position(l.id),hints:0},{...start(l.id),threshold}).state;
        const arrivals=[];
        let waves=0;
        while(s.attempt){
            const a=s.attempt;
            const step=reduce(s,act(proposedHint(l,a,boardKeys(l,a))));
            if(step.effect.refill){
                waves++;
                const batch=step.effect.refill;
                arrivals.push(...batch);
                assert.ok(batch.length>=2 && batch.length<=4);
                assert.equal(boardKeys(l,a).length,threshold+1);
                assert.ok(batch.every(i=>boardKeys(l,step.state.attempt).includes(i)));
            }
            s=step.state;
            assert.ok(valid(s));
        }
        assert.deepEqual(arrivals,l.reserve);
        assert.equal(waves,l.reserve.length>=8?3:l.reserve.length>4?2:1);
    }
});
test('every two wins, including repeats, map and reload, but not mid-level restarts',()=>{
    const {betweenLevels}=require('../.work/test/core/Rules');
    const kv=new Memory(), store=new SaveGame(kv);
    assert.equal(betweenLevels(store.state),false);
    for(let i=1;i<=6;i++){
        playAll(store,i%2===1?1:2);
        assert.equal(betweenLevels(store.state),i%2===0);
        store.apply({type:'dismiss'});
        assert.equal(betweenLevels(new SaveGame(kv).state),i%2===0);
        store.apply(start(1));
        assert.equal(betweenLevels(store.state),false);
    }
});
test('ad adds exactly one saved hint, consumed only on a later tap',()=>{
    const kv=new Memory(),store=new SaveGame(kv);
    store.apply(start(1));
    const credit={type:'creditHint',receipt:'first'};
    assert.equal(store.apply(credit),null);
    store.state.hints=0;
    assert.equal(store.apply({...credit,receipt:''}),null);
    assert.ok(store.apply(credit));
    const saved=new SaveGame(kv);
    assert.equal(saved.state.hints,1);
    assert.equal(saved.state.attempt.hint,null);
    assert.equal(saved.apply(credit),null);
    const a=saved.state.attempt;
    saved.apply({type:'hint',positions:{},visible:boardKeys(ocean[0],a)});
    assert.equal(saved.state.hints,0);
    assert.ok(saved.state.attempt.hint);
    saved.apply(act(saved.state.attempt.hint));
    assert.equal(saved.apply(credit),null);
    assert.ok(saved.apply({...credit,receipt:'second'}));
    assert.equal(new SaveGame(kv).state.hints,1);
});
test('hint remains usable after a mistake or unrelated move, and clears on the indicated move',()=>{
    let s=position(1);
    const l=ocean[0], visible=boardKeys(l,s.attempt);
    s=reduce(s,hint(visible,'bucket')).state;
    const pair=s.attempt.hint;
    assert.equal(pair.item,'bucket');
    s=reduce(s,match(pair.item,(pair.to+1)%3)).state;
    assert.deepEqual(s.attempt.hint,pair);
    const other=visible.find(i=>i!==pair.item);
    s=reduce(s,match(other,owner(l,other))).state;
    assert.deepEqual(s.attempt.hint,pair);
    assert.equal(reduce(s,hint(visible)),null);
    s=reduce(s,act(pair)).state;
    assert.equal(s.attempt.hint,null);
    assert.equal(s.hints,4);
});
test('hint labels, visible pairs and saved credits on all 100 boards, thresholds 3, 4 and 5',t=>{
    const {hintText}=require('../.work/test/core/Rules');
    const counts={placement:0,merge:0,hidden:0,ad:0};
    for(const l of ocean)for(const threshold of [3,4,5]){
        let s=reduce(position(l.id),{...start(l.id),threshold}).state;
        if(s.attempt.teaching)s=reduce(s,act({item:'rim',other:'lens',to:-1})).state;
        while(s.attempt){
            if(!s.hints){
                s=reduce(s,{type:'creditHint',receipt:'test-'+s.rev}).state;
                counts.ad++;
            }
            const visible=boardKeys(l,s.attempt);
            const balance=s.hints;
            const step=reduce(s,hint(visible));
            assert.ok(step,'level '+l.id);
            s=step.state;
            const a=s.attempt, p=a.hint;
            assert.equal(s.hints,balance-1);
            assert.ok(valid(s));
            assert.equal(reduce(s,hint(visible)),null);
            assert.ok(visible.includes(p.item)&&playable(l,a,p.item));
            const text=hintText(l,a);
            assert.ok(text.includes(items[p.item])&&!/undefined|\?/.test(text),text);
            if(p.other){
                counts.merge++;
                assert.ok(visible.includes(p.other)&&playable(l,a,p.other));
                assert.equal(partner(l,a,p.item),p.other);
                assert.ok(text.includes(items[p.other]));
            }else{
                counts.placement++;
                assert.equal(p.to,owner(l,p.item));
                const title=label(l.groups[p.to],a.caught);
                if(title==='?')counts.hidden++;
                assert.ok(text.includes(title==='?'?['слева','по центру','справа'][p.to]:title));
            }
            const next=reduce(s,act(p.other?{item:p.other,other:p.item,to:-1}:p));
            assert.ok(['merge','correct','pop'].includes(next.effect.kind));
            s=next.state;
            assert.ok(!s.attempt?.hint && valid(s));
        }
    }
    t.diagnostic(JSON.stringify(counts));
    assert.ok(Object.values(counts).every(n=>n>0));
});

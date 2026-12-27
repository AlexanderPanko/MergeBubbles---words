const test = require('node:test');
const assert = require('node:assert/strict');
const { Field, Input, WIDTH, distance } = require('../.work/test/core/Field');
const { ocean, moves, canPick, owner, done } = require('../.work/test/core/Ocean');
const {newProfile, reduce, boardKeys, proposedHint} = require('../.work/test/core/Rules');
function attempt(l, id=1) { return {made:[],misses:{},threshold:4,id, level:l.id, errors:0, caught:[], positions:{}, hint:null}; }
function check(field,a) {
    for(const b of field.bodies) {
        assert.ok(b.r>=24);
        assert.ok(b.x>=b.r && b.x<=WIDTH-b.r && b.y>=field.box.top+b.r-.01 && b.y<=field.box.bottom-b.r+.01);
        assert.equal(field.itemAt(b).key,b.key);
        for(const o of field.bodies) if(b!==o) assert.ok(distance(b,o)>=b.r+o.r-1,'Overlapping '+b.key+' '+o.key);
    }
    field.box.goals.forEach((g,i)=>assert.equal(field.target(g,a),done(field.level.groups[i],a.caught)?-1:i));
}
test('goal labels stay aligned below the toolbar while bubbles float', ()=>{
    for(const h of [625,844,955]){
        const f=new Field(ocean[0],attempt(ocean[0]),h);
        const {goals,textY}=f.box;
        const y=goals[0].y;
        for(let i=0;i<60;i++) f.advance(1/60,null);
        for(const g of goals){
            assert.equal(g.y,y);
            assert.ok(y-g.r-4>=65);
            assert.ok(y+g.r+12<textY-22);
        }
    }
});
test('all boards stay tappable after waves, dense saves, resize, 60 and 15 Hz simulation', t=>{
    let sampled=0;
    for(const l of ocean) for(const h of [625,660,693,732,792,854,918,955]) {
        const a=attempt(l,77);
        let f=new Field(l,a,h);
        check(f,a);
        for(let i=0;i<360;i++) {
            if(i%85===0) f.shock(f.box.goals[(i/85)%3]);
            f.advance(i<280 ? 1/60 : 1/15,null);
            check(f,a); sampled++;
        }
        a.positions=f.positions();
        f=new Field(l,a,h===625?955:625);
        check(f,a);
        for(const i of moves(l)) a.positions[i]={x:0,y:1};
        check(new Field(l,a,h),a);
    }
    t.diagnostic(sampled+' simulated frames');
});
test('all placements and merges work with both gestures, including a release at the edge',()=>{
    for(const drag of [true,false]) for(const l of ocean) {
        const a=attempt(l,3);
        while(a.caught.length<moves(l).length) {
            const field=new Field(l,a,658), input=new Input(field);
            const {partner}=require('../.work/test/core/Rules');
            const part=field.bodies.find(b=>partner(l,a,b.key));
            if(part){
                const other=field.bodies.find(b=>b.key===partner(l,a,part.key));
                input.grab(1,part,a);
                if(!drag){input.release(1,part,a);input.grab(1,other,a);}
                const res=input.release(1,other,a);
                assert.deepEqual(res.pair,{item:part.key,other:other.key,to:-1});
                a.made.push(l.recipes.find(r=>r.parts.includes(part.key)).result);
                continue;
            }
            const b=field.bodies.find(b=>canPick(l,a.caught,b.key));
            const to=owner(l,b.key);
            const target=field.box.goals[to];
            const edge={x:target.x,y:target.y-target.r};
            assert.equal(input.grab(1,b,a),'grab');
            const fixed=field.box.goals.map(g=>g.y);
            field.advance(.06,b.key);
            assert.deepEqual(field.box.goals.map(g=>g.y),fixed);
            if(!drag) {
                assert.equal(input.release(1,b,a).kind,'tap');
                assert.equal(input.selected,b.key);
                input.grab(1,edge,a);
            }
            const result=input.release(1,edge,a);
            assert.equal(result.kind,'pair');
            assert.deepEqual(result.pair,{item:b.key,to});
            assert.equal(input.release(1,edge,a).kind,'cancel');
            a.caught.push(b.key);
        }
    }
});
test('merges preserve neighboring positions and all batches fit after sync and reload',t=>{
    let refills=0, merges=0;
    for(const threshold of [3,4,5]) for(const height of [625,955]) {
        let state=newProfile();
        for(const level of ocean){
            state=reduce(state,{type:'start',level:level.id,threshold}).state;
            const field=new Field(level,state.attempt,height);
            while(state.attempt){
                const a=state.attempt;
                const live=boardKeys(level,a);
                assert.deepEqual(new Set(field.bodies.map(b=>b.key)),new Set(live));
                const pair=proposedHint(level,a,live);
                const old=new Map(field.bodies.map(b=>[b.key,{x:b.x,y:b.y}]));
                const step=reduce(state,{type:'match',pair,positions:field.positions()});
                state=step.state;
                if(!state.attempt)break;
                if(step.effect.kind==='merge' || step.effect.refill){
                    field.sync(state.attempt);
                    check(field,state.attempt);
                    if(step.effect.refill) {
                        refills++;
                        check(new Field(level,state.attempt,height),state.attempt);
                    } else {
                        merges++;
                        for(const b of field.bodies) {
                            const source=b.key===step.effect.resultItem?pair.other:b.key;
                            assert.ok(distance(b.home,old.get(source))<2,'unexpected jump on '+level.id);
                        }
                    }
                }else field.bodies.splice(field.bodies.findIndex(b=>b.key===pair.item),1);
                if(step.effect.kind==='pop')field.shock(field.box.goals[pair.to]);
                for(let frame=0;frame<24;frame++)field.advance(1/60,null);
                check(field,state.attempt);
            }
        }
    }
    t.diagnostic(merges+' stable merges, '+refills+' refills and reloads');
});
test('second finger, cancellation, miss, deselection and shell cannot submit a pair',()=>{
    const l=ocean[4],a=attempt(l),f=new Field(l,a,795),input=new Input(f);
    const shell=f.bodies.find(b=>b.key==='snorkel'),b=f.bodies.find(o=>o.key==='crab'),target=f.box.goals[0];
    assert.equal(input.grab(0,shell,a),'shell');
    assert.equal(input.release(0,target,a).kind,'cancel');
    input.grab(5,b,a);input.move(5,target,a);
    assert.equal(input.grab(7,b,a),'busy');
    assert.equal(input.release(7,target,a).kind,'cancel');
    assert.equal(input.hover,0);
    assert.equal(input.release(5,target,a,true).kind,'cancel');
    assert.equal(input.hover,-1);
    input.grab(2,b,a);assert.equal(input.release(2,{x:-100,y:300},a).kind,'miss');
    input.grab(1,b,a);input.release(1,b,a);
    assert.ok(input.selected);
    input.grab(1,b,a);input.release(1,b,a);
    assert.equal(input.selected,null);
    input.grab(1,b,a);input.move(1,f.box.goals[1],a);
    assert.equal(input.hover,1,'hover should not disclose the right answer');
    input.reset();
    assert.equal(input.release(1,target,a).kind,'cancel');
});

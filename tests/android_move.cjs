// Read-only gesture planner for the emulator. No calls into a running game.
const fs = require('node:fs');
const {Field} = require('../.work/test/core/Field');
const {moves, owner, ocean, canPick, done, hasWave} = require('../.work/test/core/Ocean');
const {boardKeys,proposedHint}=require('../.work/test/core/Rules');
function next(a, height) {
    const l=ocean[a.level-1];
    const field = new Field(l,a,height);
    const {item:key,other}=proposedHint(l,a,boardKeys(l,a));
    if(other)return {key,other,to:-1,from:field.bodies.find(b=>b.key===key).home,
        goal:field.bodies.find(b=>b.key===other).home,last:false,pop:false,firstWave:false};
    const to = owner(l,key);
    const from = field.bodies.find(b=>b.key===key).home;
    const goal = field.box.goals[to];
    const after = a.caught.concat(key);
    const pop = done(l.groups[to], after);
    return {key,to,from,goal,wrong:field.box.goals[(to+1)%3],pop,
        last:after.length===moves(l).length, firstWave:pop&&!hasWave(l,a.caught)};
}
if (require.main === module) {
    const {attempt,height} = JSON.parse(fs.readFileSync(0,'utf8'));
    console.log(JSON.stringify(next(attempt,height)));
}
module.exports = next;

// An independent list of planned touches for the entirely offline, non-debuggable APK.
const next=require('./android_move.cjs');
const {newProfile, reduce}=require('../.work/test/core/Rules');
let state=newProfile();
const levels=[];
for(let level=1;level<=10;level++){
    state=reduce(state,{type:'start',level}).state;
    const steps=[];
    while(state.attempt){
        const move=next(state.attempt,390*1600/720);
        steps.push(move);
        state=reduce(state,{type:'match',pair:{item:move.key,to:move.to,other:move.other},positions:{}}).state;
    }
    levels.push(steps);
}
console.log(JSON.stringify(levels));

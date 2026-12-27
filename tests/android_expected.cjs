// An independent list of planned touches for the entirely offline, non-debuggable APK.
const next=require('./android_move.cjs');
const {newProfile, reduce, reserveLeft}=require('../.work/test/core/Rules');
const {ocean}=require('../.work/test/core/Ocean');
let state=newProfile();
const levels=[];
for(const board of ocean){
    const {id:level,openingSize}=board;
    // At 3 bubbles every batch arrives as late as possible. The same sequence
    // is legal at 4 and 5, where extra items can simply wait on the board.
    state=reduce(state,{type:'start',level,threshold:3}).state;
    const steps=[];
    while(state.attempt){
        const move=next(state.attempt,390*1600/720);
        const step=reduce(state,{type:'match',pair:{item:move.key,to:move.to,other:move.other},positions:{}});
        // The release APK rolls the threshold privately. Allow time for any
        // possible incoming batch to reach its final position before locating it.
        const remaining=(a,threshold)=>reserveLeft(board,{...a,threshold});
        const mayRefill=!!step.state.attempt && [3,4,5].some(t=>
            remaining(state.attempt,t)>remaining(step.state.attempt,t));
        steps.push({...move,openingSize,result:step.effect.resultItem,mayRefill});
        state=step.state;
    }
    levels.push(steps);
}
console.log(JSON.stringify(levels));

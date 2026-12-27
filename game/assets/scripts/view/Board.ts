import { Graphics, Label, Node, Sprite, UITransform } from 'cc';
import { Body, clamp, Field, Input } from '../core/Field';
import { ingredient, done, filled, hasWave, isLocked, Item, items, label, Level, ocean, PAGE_SIZE } from '../core/Ocean';
import { boardKeys, hintText, proposedHint, Pair, partner, stocked, reserveLeft, Action, Attempt, nextReward, Point, Positions, clockText, score, State, Step } from '../core/Rules';
import { alpha, at, circle, clear, color, group, navy, paint, pill, ring, scale, UI, white } from './UI';
import type { Viewport } from './Screens';
import { Journal } from '../core/Storage';

export interface BoardPort {
    offerHint():boolean;
    save(action: Action, after: (step:Step)=>void): void;
    pause(): void;
    finish(): void;
    sfx(clip:number, volume?:number): void;
    haptic(seconds:number): void;
    log: Journal;
}
interface ItemView {
    root:Node; glass:Node; picture:Node; selected:Node; guide:HintMark;
    marker?:Node; shell?:Node; lock?:Node; secondLock?:Node; glow?:Node;
}
interface TargetView { root:Node; face:Node; content:Node; hover:Node; guide:HintMark; bad:Node; }
interface Animation {
    view: ItemView; t: number; step: Step; key: Item; to: number; from: Point; target: Point;
    arrived: boolean; popped: boolean; released: boolean; waveAt: number; end: number;
}
const edges=['#94ffba','#ffe0ff','#ffe77c'];
const fills=['#006856','#6b349e','#914810'];
const ease=(t:number)=>1-Math.pow(1-clamp(t,0,1),3);
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
// Native Cocos can lose geometry drawn before an initially inactive node's
// first frame. Keep the Graphics component mounted and draw on demand.
class HintMark {
    private readonly g:Graphics;
    private visible=false;
    constructor(parent:Node,private r:number,y=0){
        this.g=paint(parent,0,y,'HintMark');
    }
    get active(){return this.visible;}
    get node(){return this.g.node;}
    set active(value:boolean){
        if(value===this.visible)return;
        this.visible=value;
        const {g,r}=this;
        g.clear();
        if(!value)return;
        if(!r){
            g.fillColor=color('#032d66',245);
            g.roundRect(11.5,-17.5,367,35,17);g.fill();
            g.strokeColor=color('#ffdd54');g.lineWidth=2;
            g.roundRect(11.5,-17.5,367,35,17);g.stroke();
            return;
        }
        g.strokeColor=color('#633709');g.lineWidth=6;
        g.circle(0,0,r+2);g.stroke();
        g.strokeColor=color('#ffdc35');g.lineWidth=4.5;
        g.circle(0,0,r+2);g.stroke();
        g.strokeColor=color('#fffacd');g.lineWidth=1.25;
        g.circle(0,0,r+.5);g.stroke();
    }
}

class Stopwatch {
    private root:Node;
    private face:Sprite;
    private glow:Node;
    private needle:Node;
    private remaining:Label;
    private warning=false;
    private second=-1;

    constructor(private ui:UI,parent:Node,private level:Level){
        const n=this.root=group(parent,'Stopwatch',325,35);
        this.glow=pill(n,1,0,114,37,'#ff2338',175,'#ff5a37',3);
        this.glow.active=false;
        this.face=ui.image(n,'timer',10,0,88,30).getComponent(Sprite)!;
        ui.image(n,'stopwatch',-33,-1,38);
        this.needle=group(n,'Hand',-33,.66);
        pill(this.needle,0,-4,2.4,11,'#ed283b');
        circle(this.needle,0,0,2.6,navy);
        circle(this.needle,0,0,1.3,'#ffda56');
        this.remaining=ui.text(n,clockText(level.targetSeconds),16,-1,21,white,64,navy);
    }

    update(ms:number,atRisk:boolean){
        const left=this.level.targetSeconds*1000-ms;
        const warn=atRisk && left>=0 && left<=5000;
        const second=Math.max(0,Math.ceil(left/1000));
        if(second!==this.second){
            this.second=second;
            this.remaining.string=clockText(second);
            this.remaining.color=color(second===0?'#ffb37c':white);
            this.needle.angle=-6*((this.level.targetSeconds-second)%60);
        }
        if(warn!==this.warning){
            this.warning=warn;
            this.glow.active=warn;
            this.face.spriteFrame=warn?this.ui.art.timerAlert:this.ui.art.timer;
            scale(this.root,1);
        }
        if(warn){
            const pulse=.5-.5*Math.cos(left*Math.PI/500);
            scale(this.root,1+.055*pulse);
            alpha(this.glow,.22+.78*pulse);
        }
    }
}

/** A disposable presentation of one attempt. Animation time is local to this object.
 * No tween or delayed callback can outlive a replay, a resize or an exit to the map. */
export class Board {
    readonly level: Level;
    readonly field: Field;
    readonly input: Input;
    private a: Attempt;
    private state: State;
    private items = new Map<Item,ItemView>();
    private targets:TargetView[] = [];
    private instruction: Label;
    private hintBand:HintMark;
    private clock:Stopwatch;
    private timeMs:number;
    get elapsedMs(){return Math.floor(this.timeMs);}
    private hintCount: Label;
    private reserveCount?: Label;
    private effects: Graphics;
    private demo?:{root:Node;hand:Node;ghost:Node;trail:Graphics};
    private bursts:{root:Node;age:number;large:boolean;parts:Node[]}[]=[];
    private celebrations:Animation[]=[];
    private animation: Animation | null = null;
    private age = 0;
    private guideAge = 0;
    private message = '';
    private messageTime = 0;
    private hintPulse = 0;
    private lastText = '';

    constructor(private ui:UI, private root:Node, viewport:Viewport, state: State, private port:BoardPort) {
        this.a=state.attempt!;
        this.state=state;
        this.level=ocean[this.a.level-1];
        this.field=new Field(this.level,this.a,viewport.h);
        this.input=new Input(this.field);
        const box=this.field.box;

        ui.round(root,'Pause','pause',33,35,48,()=>port.pause(),'sky',.50);
        const {id,place}=this.level;
        const finale=id%PAGE_SIZE===0;
        pill(root,161,35,185,50,place.shade,211,finale?'#ffda67':place.light,finale?2.3:1.3,20);
        ui.text(root,'Уровень '+id,161,24,20,finale?'#ffe684':white,160,navy);
        ui.text(root,place.name,161,46,15,white,169,navy,1);
        this.timeMs=this.a.elapsedMs;
        this.clock=new Stopwatch(ui,root,this.level);
        this.clock.update(this.elapsedMs,score(this.a.errors)>1);
        for(let i=0;i<3;i++) {
            const {x,y,r}=box.goals[i];
            const n=group(root,'Target-'+i,x,y);
            const face=group(n,'Face');
            const hover=ring(face,0,0,r+1,'#ffffff',4);
            const guide=new HintMark(face,r);
            const bad=ring(face,0,0,r+1,'#ff735e',5);
            hover.active=guide.active=bad.active=false;
            this.targets.push({root:n,hover,guide,bad,face,content:group(face,'Content')});
            this.drawGoal(i,done(this.level.groups[i],this.a.caught));
        }
        this.hintBand=new HintMark(root,0,box.textY);
        this.instruction=ui.text(root,'\n',195,box.textY,17,white,346,navy,1);
        this.instruction.node.getComponent(UITransform)!.setContentSize(1110,145);

        const hint=ui.button(root,'Hint','Подсказка',195,box.hintY,174,49,()=>this.hint(),'gold','bulb',16);
        const badge=group(hint,'HintCount',78,-17);
        circle(badge,0,0,14,'#ffec91');
        circle(badge,0,0,12,navy);
        this.hintCount=ui.text(badge,String(state.hints),0,0,15,white,21);
        if(this.level.id>10 && this.level.reserve.length) {
            const stock=group(root,'Reserve',54,box.hintY);
            pill(stock,0,0,79,31,place.shade,238,place.light,1.3);
            ui.image(stock,'bubble',-26,-1,22);
            this.reserveCount=ui.text(stock,'',11,0,15,white,52);
            this.updateReserve();
        }

        for(const b of this.field.bodies) this.makeBubble(b);
        this.effects=paint(root,0,0,'Water');
        if(this.a.teaching){
            this.shade=pill(root,viewport.cx,viewport.cy,viewport.width+2,viewport.height+2,'#001d43',155,'',0,0);
            for(const id of ['lens','rim'] as Item[])this.items.get(id)!.root.setSiblingIndex(root.children.length-1);
            this.instruction.node.setSiblingIndex(root.children.length-1);
        }
        this.link=paint(root,0,0,'Links');
        if(this.a.teaching)this.hand=ui.image(root,'glove',0,0,70);
        if (this.level.id===1 && !this.a.caught.length && !this.a.hint && !this.a.errors && !state.best[0]) {
            const demo=group(root,'Tutorial');
            const trail=paint(demo);
            const ghost=ui.image(demo,'bucket',0,0,62);
            const hand=ui.image(demo,'glove',0,0,72);
            const tip=group(demo,'Tip',195,box.textY);
            pill(tip,0,2,288,44,'#00275a',145);
            pill(tip,0,0,288,44,'#053e83',250,'#ffde65',2);
            ui.image(tip,'bucket',-117,0,38);
            ui.text(tip,'Перетащите ведёрко',15,-9,16,white,226);
            ui.text(tip,'в «Песочные игры»',15,9,16,'#ffec82',226);
            this.demo={root:demo,hand,ghost,trail};
        }
        this.render();
    }

    private link:Graphics;
    private hand?:Node;
    private shade?:Node;
    private rising:{t:number;keys:Item[]}|null=null;
    private auto?:Pair;
    private autoUntil=0;
    private reaction?:{t:number;pair:Pair;from:Point;step:Step;created:boolean;extra?:Node};
    private body(id:Item){return this.field.bodies.find(b=>b.key===id)!;}
    private updateReserve(){
        if(!this.reserveCount)return;
        const n=reserveLeft(this.level,this.a);
        this.reserveCount.node.parent!.active=n>0;
        this.reserveCount.string='Ещё '+n;
    }
    private refresh(refill?:Item[]){
        const {field,a}=this;
        field.sync({...a,positions:this.positions()});
        const live=new Set(field.bodies.map(b=>b.key));
        this.items.forEach((v,key)=>{
            if(!live.has(key)){v.root.destroy();this.items.delete(key);}
        });
        for(const b of field.bodies)if(!this.items.has(b.key))this.makeBubble(b);
        if(refill){
            this.updateReserve();
            this.rising={t:0,keys:refill};
            for(const id of refill)this.items.get(id)!.root.active=false;
        }
    }
    private drawGuidance(){
        const {field,a,input}=this, g=this.link;
        g.clear();
        if(stocked(this.level,a)){
            for(let i=0;i<7;i++){
                const t=(this.age*.54+i*.311)%1;
                g.fillColor=color('#a6faff',Math.round(155*Math.sin(t*Math.PI)));
                g.circle(15+(i*83)%355+Math.sin(t*7)*4,-field.box.bottom-10+t*52,1.3+(i%3));g.fill();
            }
        }
        const teach=a.teaching;
        const guide=teach?{item:'lens' as Item,other:'rim' as Item}:a.hint??(this.autoUntil>this.age?this.auto:undefined);
        if(this.hand)this.hand.active=teach&&!input.active&&!input.selected;
        if(this.shade)this.shade.active=teach;
        if(!guide?.other || this.reaction || this.animation || this.entering(guide.item) || this.entering(guide.other))return;
        const x=this.body(guide.item),y=this.body(guide.other);
        if(!x||!y)return;
        const pulse=1+.045*Math.sin(this.age*7);
        for(const b of [x,y]){
            const v=this.items.get(b.key)!;
            v.guide.active=true;
            alpha(v.guide.node,.85+.15*Math.sin(this.age*7));
            if(!input.active)scale(v.root,pulse);
        }
        if(input.active?.dragging)return;
        const length=Math.hypot(y.x-x.x,y.y-x.y);
        g.fillColor=color('#ffdc56');
        for(let d=x.r+6+(this.age*14)%9;d<length-y.r-3;d+=9){
            g.circle(mix(x.x,y.x,d/length),-mix(x.y,y.y,d/length),2.1);g.fill();
        }
        if(teach&&this.hand){
            const taps=this.guideAge%5.6>=2.8;
            const phase=this.guideAge%2.8;
            const f=clamp((phase-.48)/1.44,0,1),u=taps?Number(phase>=1.4):f*f*(3-2*f);
            const beat=taps?phase%1.4:phase;
            at(this.hand,mix(x.x,y.x,u)+18,mix(x.y,y.y,u)+18);
            alpha(this.hand,clamp(Math.min(beat,(taps?1.3:2.7)-beat)*5,0,1));
            scale(this.hand,taps?1-.19*Math.pow(Math.sin(Math.PI*beat/1.4),6):.94);
        }
    }
    private animateRefill(dt:number){
        if(!this.rising)return;
        const r=this.rising;r.t+=dt;
        r.keys.forEach((key,i)=>{
            const b=this.body(key),view=this.items.get(key)!;
            const t=clamp((r.t-i*.12)/.51,0,1);
            view.root.active=t>0;
            const shift=1-ease(t);
            at(view.root,b.x+Math.sin(t*6)*8*shift,mix(b.y,this.field.box.h+b.r,shift));
            scale(view.root,1+.07*Math.sin(t*Math.PI));
        });
        if(r.t>.51+.12*(r.keys.length-1))this.rising=null;
    }
    private animateReaction(dt:number){
        const fx=this.reaction!;
        const {item,other}=fx.pair, effect=fx.step.effect, result=effect.resultItem;
        fx.t+=dt;
        if(!result){
            const b=this.body(item),v=this.items.get(item)!;
            const f=clamp(fx.t/.38,0,1),u=ease(f);
            const recoil=Math.sin(Math.PI*f)*Math.exp(-2*f);
            at(v.root,mix(fx.from.x,b.x,u),mix(fx.from.y,b.y,u)-recoil*12);
            v.glass.setScale(1-.17*(1-u),1+.1*(1-u),1);
            if(other){
                const o=this.body(other),ov=this.items.get(other)!;
                const angle=Math.atan2(o.y-b.y,o.x-b.x);
                at(ov.root,clamp(o.x+Math.cos(angle)*recoil*37,o.r,390-o.r),
                    clamp(o.y+Math.sin(angle)*recoil*37,this.field.box.top+o.r,this.field.box.bottom-o.r));
                ov.glass.setScale(1-.15*(1-u),1+.1*(1-u),1);
            }
            if(f>=1){
                this.reaction=undefined;
                if(effect.auto){this.auto=effect.auto;this.autoUntil=this.age+3;this.messageTime=0;}
            }
            return;
        }
        if(!fx.created){
            const last=this.body(other!);
            const f=ease(fx.t/.19);
            const start=fx.from;
            const v=this.items.get(item)!;
            at(v.root,mix(start.x,last.x,f),mix(start.y,last.y,f)-Math.sin(f*Math.PI)*12);
            scale(v.root,1-.6*f);scale(this.items.get(other!)!.root,1-.3*f);
            if(fx.t<.19)return;
            fx.created=true;
            this.refresh(effect.refill);
            const b=this.body(result);
            this.burst(b,false);this.port.sfx(1,.7);this.port.haptic(.022);
            const n=this.items.get(result)!.root;
            fx.extra=this.ui.image(n,result==='compass'?'needle':result==='treasure'?'trunk':
                result==='submarine'?'spark':result==='diadem'?'aura':'spark',0,0,b.r,
                b.r,result==='diadem'?'#38daff':white);
        }
        const b=this.body(result),v=this.items.get(result)!;
        const t=clamp((fx.t-.19)/.48,0,1),z=fx.extra!;
        scale(v.root,1-.46*Math.exp(-5*t)*Math.cos(11*t));
        const flash=Math.sin(Math.PI*t);
        alpha(z,flash);
        switch(result){
            case 'glasses':case 'mask':at(z,(t-.5)*b.r,-4);scale(z,.55);break;
            case 'camera':scale(z,1.35*flash);at(z,6,2);break;
            case 'ball':case 'lifebuoy':at(z,Math.sin(t*5)*b.r*.53,Math.cos(t*5)*b.r*.53);scale(z,.58);break;
            case 'drink':case 'iceCream':at(z,b.r*.35,-t*b.r*.75);scale(z,.75);break;
            case 'treasure':
                alpha(z,1-ease(t));alpha(v.picture,ease(t));scale(z,1.45);at(z,0,-12*t);break;
            case 'chart':at(z,(t-.5)*b.r,(t-.5)*b.r);scale(z,.55);break;
            case 'compass':z.angle=360*(1-ease(t));scale(z,.82);break;
            case 'diadem':scale(z,1.3*flash);break;
            case 'submarine':at(z,b.r*.6,b.r*.13);z.angle=720*t;scale(z,.47);break;
            case 'jewel':at(z,10,-10);scale(z,1.45*flash);break;
        }
        if(t>=1){z.destroy();this.reaction=undefined;}
    }

    private tick(dt:number){
        if(this.state.result){this.clock.update(this.elapsedMs,false);return;}
        if(this.demo || this.a.teaching)return;
        this.timeMs+=dt*1000;
        this.clock.update(this.elapsedMs,score(this.a.errors)>1);
    }
    private drawGoal(i:number, popped=false) {
        const {ui,a}=this;
        const g=this.level.groups[i], n=this.targets[i].content;
        clear(n);
        const r=this.field.box.goals[i].r, list=filled(g,a.caught);
        const ready=done(g,a.caught);
        if(ready && popped) {
            circle(n,0,0,29,'#005491',155);
            ring(n,0,0,29,'#ccfffd',2,195);
            ui.image(n,'check',0,0,35,35,'#d7ffec');
            const title=label(g,a.caught);
            ui.text(n,title,0,r-4,14,white,110,navy);
            return;
        }
        // Keep painted fish and moving silhouettes out of the examples.
        circle(n,0,0,r-2,['#45d5be','#ab89ed','#edbb61'][i],235);
        const face=ui.image(n,'glass',0,0,2*r+4);
        face.getComponent(Sprite)!.color=color(['#bbffe3','#f7dcff','#fff3b7'][i]);
        ring(n,0,0,r-1,edges[i],3);
        ring(n,0,0,r-4,white,1.3,185);
        const positions = list.length<=1 ? [[0,0]] : list.length===2 ?
            [[-21,0],[21,0]] : list.length===3 ? [[-19,-12],[19,-12],[0,16]] :
            [[-18,-14],[18,-14],[-18,15],[18,15]];
        const iconSize=[0,r*1.12,r*.78,r*.67,r*.59][list.length];
        if(!list.length) {
            circle(n,0,0,23,fills[i],71);
            ring(n,0,0,23,white,1.4,177);
            ui.image(n,'plus',0,0,28);
        } else list.forEach((key,k)=>ui.image(n,key,positions[k][0],positions[k][1],iconSize));
        ui.image(n,'shine',0,0,r*2);
        pill(n,0,-r+6,53,24,fills[i],250,edges[i],2);
        ui.text(n,list.length+' / '+g.members.length,0,-r+6,15,white,49);
        const name=label(g,a.caught);
        const w=name==='?'?48:114;
        pill(n,0,r-4,w,29,fills[i],255,edges[i],1.5);
        ui.text(n,name,0,r-4,name==='?'?19:15,white,w-9);
    }

    private makeBubble(b:Body) {
        const {key,x,y,r}=b,ui=this.ui;
        const root=group(this.root,'Bubble-'+key,x,y);
        // Keep the rim and glass in the same transform during squash and stretch.
        const glass=group(root,'Air');
        const selected=ring(glass,0,0,r+.65,'#ffffff',3.3);
        const guide=new HintMark(glass,r);
        ui.image(glass,'bubble',0,0,r*2.08);
        // tools/skin.cjs draws the 400-unit glass at (200,199), outer radius 191.5.
        const unit=r/191.5;
        const core=ui.image(glass,'glass',0,unit,400*unit);
        alpha(core,.85);
        const picture=ui.image(root,key,0,1,r*1.46);
        const view:ItemView={root,glass,picture,selected,guide};
        if(isLocked(this.level,this.a.caught,key)) {
            picture.active=false;
            view.shell=ui.image(root,'shellClosed',0,1,r*1.70);
            view.lock=ui.image(root,'lock',r*.48,r*.46,r*.65);
            if(this.level.doubleShells.includes(key) && !hasWave(this.level,this.a.caught))
                view.secondLock=ui.image(root,'lock',-r*.48,r*.46,r*.65);
        }
        if(this.level.shells.indexOf(key)>=0) {
            view.glow=group(glass,'Released');
            ring(view.glow,0,0,r+.9,'#94fff5',2.4);
            ui.image(view.glow,'spark',r*.66,-r*.71,25);
            ui.image(view.glow,'spark',-r*.74,r*.55,16);
            view.glow.active=picture.active;
        }
        const light=ui.image(root,'shine',0,0,r*2);
        alpha(light,.84);
        if(ingredient(this.level,key)){
            view.marker=ui.image(root,'chain',r*.61,r*.59,r*.84);
            view.marker.active=picture.active;
        }
        this.items.set(key,view);
    }
    private notice(message:string,time=2.1) { this.message=message;this.messageTime=time; }
    private helpText() {
        if(this.a.teaching)return 'Собери маску\n'+(this.guideAge%5.6<2.8?'Перетащи стекло на оправу':'Или нажми на оба шарика по очереди');
        if(this.messageTime>0) return this.message;
        const {a,level,input}=this;
        if(a.hint)return hintText(level,a);
        if(input.selected) return items[input.selected]+(ingredient(level,input.selected)?'':' · выберите группу');
        if(input.active?.dragging) return items[input.active.item!] || '';
        if(level.id===1) {
            if(!a.caught.length && !this.state.best[0])return level.tutorial;
        }
        if(level.id===3 && label(level.groups[0],a.caught)==='?') return level.tutorial;
        if(level.id===5 && !hasWave(level,a.caught)) return 'Заполните любой пузырь,\nчтобы открыть раковину';
        if(level.id===7 && !hasWave(level,a.caught)) return level.tutorial;
        if(level.id>10 && !hasWave(level,a.caught) && !a.made.length) return level.tutorial;
        return '';
    }
    credit(state:State) {
        this.state=state;
        this.a=state.attempt!;
        this.hintCount.string=String(state.hints);
        this.notice('+1 подсказка! Нажмите «Подсказка»',3);
    }
    private hint() {
        if(this.busy || this.input.active || this.a.teaching) return;
        this.handOff();
        this.autoUntil=0;
        if(this.a.hint) {this.hintPulse=1; this.messageTime=0; this.input.reset(); return;}
        if(!this.state.hints) {
            if(this.port.offerHint())return;
            const reward=nextReward(this.state);
            this.notice(reward ? 'Новая подсказка за прохождение\nуровня '+reward.id : 'Подсказки закончились',3);
            return;
        }
        const visible=this.field.bodies.filter(b=>!this.entering(b.key)).map(b=>b.key);
        if(!proposedHint(this.level,this.a,visible,this.input.selected||undefined)){
            this.notice('Дождитесь появления предметов',1.3);
            return;
        }
        this.port.save({type:'hint',visible,prefer:this.input.selected||undefined,positions:this.positions()},step=>{
            this.state=step.state; this.a=step.state.attempt!;
            this.hintCount.string=String(this.state.hints);
            this.hintPulse=1;
            this.messageTime=0;
            this.input.reset();
        });
    }
    private handOff() {
        if(this.demo){
            this.demo.root.active=false;
            this.demo=undefined;
        }
    }
    get busy(){return !!(this.animation||this.reaction);}
    private entering(key:Item){
        return this.rising?.keys.includes(key) || !this.items.get(key)?.picture.active;
    }
    positions():Positions {
        const result=this.field.positions();
        const live=boardKeys(this.level,this.a);
        for(const key of Object.keys(result) as Item[])if(!live.includes(key))delete result[key];
        for(const key of live)if(!result[key]&&this.a.positions[key])result[key]=this.a.positions[key];
        return result;
    }
    cancel() { this.input.reset(); }
    down(id:number,p:Point) {
        if(this.busy)return;
        const body=this.field.itemAt(p);
        if(body && this.entering(body.key) && !isLocked(this.level,this.a.caught,body.key))return;
        const type=this.input.grab(id,p,this.a);
        if(type==='busy')return;
        if(type==='shell'){
            if(this.a.teaching)return;
            this.notice(body && this.level.doubleShells.includes(body.key) && !hasWave(this.level,this.a.caught)
                ? 'Два замка · соберите две группы' : 'Соберите группу целиком,\nчтобы открыть раковину');
            return;
        }
        this.messageTime=0;
        if(type==='grab') {
            if(this.auto && [this.auto.item,this.auto.other].includes(this.input.active!.item!))this.autoUntil=0;
            this.handOff();
            this.port.sfx(0,.52);
            const v=this.items.get(this.input.active!.item!)!;
            if(v.glow)v.glow.active=false;
            v.root.setSiblingIndex(this.root.children.length-1);
        }
    }
    move(id:number,p:Point) { if(!this.animation)this.input.move(id,p,this.a); }
    up(id:number,p:Point,cancel:boolean) {
        if(this.busy)return;
        const res=this.input.release(id,p,this.a,cancel);
        if(res.kind==='miss')this.port.log.record('miss',this.level.id,this.a.id);
        if(res.kind!=='pair' || (res.pair.other && this.entering(res.pair.other)))return;
        const source=this.body(res.pair.item);
        const point=res.pair.other && res.from===p?p:{x:source.x,y:source.y};
        this.port.save({type:'match',pair:res.pair,positions:this.positions()},step=>{
            const {effect,state}=step;
            const prev=this.a;
            this.state=state;
            const {to,item}=res.pair;
            this.a=state.attempt||{...prev,caught:prev.caught.concat(item),hint:null};
            if(effect.kind==='merge'||effect.kind==='bounce'){
                this.input.reset();this.autoUntil=0;this.messageTime=0;
                if(effect.kind==='bounce'&&!res.pair.other&&partner(this.level,this.a,item))
                    this.notice('Сначала соедини с другим предметом');
                this.reaction={t:0,pair:res.pair,step,from:res.pair.other?point:res.from,created:false};
                return;
            }
            const wrong=effect.kind==='error',pop=effect.kind==='pop';
            const waveAt=effect.revealed ? .9 : .49;
            const fx:Animation={view:this.items.get(item)!,step,t:0,key:item,to,from:res.from,target:{...this.field.box.goals[to]},
                arrived:false,popped:false,released:false,waveAt,end:wrong ? .44 : pop?waveAt+.74:.31};
            this.input.reset();
            // The collected item leaves hit testing immediately. Its sprite flies independently.
            if(pop && !state.result){
                this.celebrations.push(fx);
                this.items.delete(item);
                this.field.bodies.splice(this.field.bodies.indexOf(source),1);
                fx.view.selected.active=fx.view.guide.active=false;
                if(effect.refill)this.refresh(effect.refill);
            }else this.animation=fx;
            if(wrong) {
                this.port.sfx(2,.38); this.port.haptic(.055);
                this.notice('Другая группа. Попробуйте ещё раз',1.75);
            } else {
                this.messageTime=0;
            }
        });
    }

    update(dt:number) {
        this.tick(dt);
        dt=Math.min(.067,dt);
        this.age+=dt; this.guideAge+=dt;this.hintPulse-=dt;this.messageTime-=dt;
        this.field.advance(dt,this.input.active?.item || this.input.selected || this.animation?.key || null);
        this.advanceBursts(dt);
        this.render();
        this.effects.clear();
        for(const fx of this.celebrations)this.advanceEffect(dt,fx);
        if(this.celebrations.length)this.celebrations=this.celebrations.filter(fx=>fx.t<fx.end);
        if(this.animation)this.advanceEffect(dt,this.animation);
        if(this.reaction)this.animateReaction(dt);
        this.animateRefill(dt);
    }

    private render() {
        const {a,animation:fx,field,input}=this;
        const hintAlpha=this.hintPulse>0?1:.85+.15*Math.sin(this.age*4.4);
        const text=this.helpText();
        this.hintBand.active=!!a.hint && this.messageTime<=0;
        if(this.lastText!==text) {this.instruction.string=text; this.lastText=text;}
        this.instruction.node.active=!!text && !this.demo;
        field.box.goals.forEach((p,i)=>{
            const target=this.targets[i];
            at(target.root,p.x,p.y);
            scale(target.face,1);
            target.hover.active=input.hover===i;
            target.guide.active=a.hint?.to===i || (!!this.demo && i===0);
            target.bad.active=fx?.to===i && fx.step.effect.kind==='error';
            if(target.guide.active)alpha(target.guide.node,hintAlpha);
            if(target.hover.active)scale(target.face,1.048);
        });
        for(const b of field.bodies) {
            const view=this.items.get(b.key)!;
            const active=input.active?.item===b.key ? input.active : null;
            const drag=active?.dragging ? active : null;
            const selected=input.selected===b.key||!!active;
            const p=drag?drag.point:b;
            at(view.root,p.x,p.y);
            scale(view.root,selected?1.085:1);
            view.selected.active=selected;
            view.guide.active=a.hint?.item===b.key || a.hint?.other===b.key || (!!this.demo && b.key==='bucket');
            if(view.guide.active)alpha(view.guide.node,hintAlpha);
            if(view.glow?.active)alpha(view.glow,.77+.23*Math.sin(this.age*4));
            if(view.marker)view.marker.active=view.picture.active;
            const over=input.active?.dragging && input.active.item!==b.key && field.itemAt(input.active.point)===b;
            const j=(over?-.07:0)+b.squash+.012*Math.sin(this.age*2+b.phase);
            view.glass.setScale(1+j,1-j,1);
            view.picture.angle=2.4*Math.sin(this.age*1.4+b.phase);
        }
        this.drawGuidance();
        if(this.demo) {
            const bucket=field.bodies.find(b=>b.key==='bucket');
            if(!bucket){this.handOff();return;}
            const {trail,ghost,hand}=this.demo,g=field.box.goals[0];
            const phase=this.guideAge%3.6;
            const t=clamp((phase-.52)/1.85,0,1),k=t*t*(3-2*t);
            const xAt=(u:number)=>mix(bucket.x,g.x,u)-35*Math.sin(u*Math.PI);
            trail.clear();
            for(let j=0;j<16;j++){
                const u=(j+phase*3%1)/16;
                if(u<.16 || u>.83)continue;
                trail.fillColor=color('#ffeb84',220);
                trail.circle(xAt(u),-mix(bucket.y,g.y,u),3.2);trail.fill();
            }
            const x=xAt(k),y=mix(bucket.y,g.y,k);
            const fade=clamp(Math.min(phase*5,(2.98-phase)*3),0,1);
            at(hand,x+21+13*k,y+25-14*k);
            at(ghost,x,y);
            alpha(hand,fade);
            alpha(ghost,fade*.9*clamp(k*6,0,1));
            scale(hand,1-.13*Math.sin(Math.PI*clamp((phase-.25)/.54,0,1)));
        }
    }

    // Bursts outlive the short input lock and remain local to the board.
    private burst(p:Point,large:boolean) {
        const root=group(this.root,'Splash',p.x,p.y);
        const parts=[this.ui.image(root,'aura',0,0,large?180:125),
            ring(root,0,0,50,large?'#ffe881':'#bcffff',3)];
        for(let i=0;i<(large?20:11);i++){
            const size=10+i%4*3;
            parts.push(this.ui.image(root,i%3===0?'bubble':'spark',0,0,size,size,i%3===1?'#ffe164':white));
        }
        this.bursts.push({root,age:0,large,parts});
        this.positionBurst(this.bursts[this.bursts.length-1]);
    }
    private positionBurst({age,large,parts}:Board['bursts'][number]){
        const f=age/(large ? .82 : .53);
        const reach=ease(f);
        scale(parts[0],.55+reach*.75);
        alpha(parts[0],.85*(1-f)**3);
        scale(parts[1],.54+reach*(large?1.26:.78));
        alpha(parts[1],.85*(1-f)**2);
        for(let i=2;i<parts.length;i++){
            const a=i*2.4,d=25+reach*(large?58:32)+reach*(i%5)*6;
            const part=parts[i],bubble=(i-2)%3===0;
            at(part,d*Math.cos(a),d*Math.sin(a)+(bubble?-52:28)*f*f);
            part.angle=i*27+f*145;
            scale(part,Math.sin(Math.PI*Math.pow(f,.65))*(large?1.16:.91));
            alpha(part,1-f*f);
        }
    }
    private advanceBursts(dt:number){
        for(let i=this.bursts.length-1;i>=0;i--){
            const b=this.bursts[i];
            b.age+=dt;
            if(b.age>=(b.large ? .82 : .53)){
                b.root.destroy();
                this.bursts.splice(i,1);
            }else this.positionBurst(b);
        }
    }

    private advanceEffect(dt:number,fx:Animation) {
        fx.t+=dt;
        const {effect}=fx.step,t=fx.t;
        const v=fx.view;
        const body=this.field.bodies.find(b=>b.key===fx.key);
        const target=this.targets[fx.to],p=fx.target;
        if(effect.kind==='error' && body) {
            const f=ease(t/.39);
            const shake=Math.sin(t*46)*(1-clamp(t/.4,0,1));
            at(v.root,mix(fx.from.x,body.x,f)+8*shake,mix(fx.from.y,body.y,f)-17*Math.sin(f*Math.PI));
            at(target.face,5*shake,0);
            scale(v.root,1+.065*Math.sin(t*13));
        } else {
            if(!fx.arrived) {
                const f=ease(t/.235);
                const trail=this.effects;
                for(let i=1;i<=7;i++){
                    const u=ease((t-i*.012)/.235);
                    if(!u)continue;
                    trail.fillColor=color(i%2?'#fffad1':'#adffff',180-20*i);
                    trail.circle(mix(fx.from.x,p.x,u),-mix(fx.from.y,p.y,u)+Math.sin(u*Math.PI)*24,8-i*.8);
                    trail.fill();
                }
                at(v.root,mix(fx.from.x,p.x,f),mix(fx.from.y,p.y,f)-Math.sin(f*Math.PI)*24);
                scale(v.root,1.09-.98*Math.pow(f,3));
                if(t>=.235) {
                    fx.arrived=true;v.root.active=false;
                    if(body)this.field.bodies.splice(this.field.bodies.indexOf(body),1);
                    this.items.delete(fx.key);
                    v.root.destroy();
                    if(this.level.id===1 && this.a.caught.length===1 && !this.state.best[0] && this.messageTime<=0)
                        this.notice('Нажмите на предмет, затем на группу',4);
                    this.drawGoal(fx.to);this.burst(p,false);
                    this.port.sfx(1,.7);this.port.haptic(.021);
                }
            }
            if(fx.arrived&&!fx.popped) {
                const beat=Math.sin(clamp((t-.235)/(effect.kind==='pop' ? .255 : .075),0,1)*Math.PI);
                target.face.setScale(1+.11*beat,1-.06*beat,1);
            }
            if(effect.kind==='pop' && t>=fx.waveAt) {
                if(!fx.popped) {
                    fx.popped=true;this.drawGoal(fx.to,true);
                    this.field.shock(p);this.burst(p,true);
                    this.port.sfx(3,.72);this.port.haptic(.042);
                }
                const f=clamp((t-fx.waveAt)/.74,0,1);
                scale(target.face,ease(f*3.5));
                this.wave(p,f);
                if(effect.firstPop && f>.18) {
                    for(const id of this.level.doubleShells) {
                        const lock=this.items.get(id)?.secondLock;
                        if(lock)lock.active=false;
                    }
                }
                if(effect.released?.length) {
                    for(const key of effect.released) {
                        const bubble=this.items.get(key);
                        if(!bubble?.shell?.active)continue;
                        if(f>.18) {
                            bubble.shell!.getComponent(Sprite)!.spriteFrame=this.ui.art.shellOpen;
                            bubble.lock!.active=false;
                            if(bubble.secondLock)bubble.secondLock.active=false;
                            scale(bubble.shell!,1+.12*Math.sin(f*6));
                        }
                        if(f>.39 && !bubble.picture.active) {
                            bubble.picture.active=true;
                            bubble.glow!.active=true;
                            bubble.picture.setSiblingIndex(bubble.root.children.length-1);
                        }
                        if(f>.39){
                            scale(bubble.picture,ease((f-.39)*3.1));
                            alpha(bubble.shell!,1-ease((f-.39)*2.8));
                        }
                        if(f>=.82)bubble.shell!.active=false;
                    }
                    if(!fx.released && f>.39){
                        fx.released=true;
                        this.port.sfx(1,.52);
                        const more=effect.firstPop && this.level.doubleShells.length;
                        this.notice(more?'Вторая группа снимет второй замок':
                            effect.released.length>1?'Раковины открыты!':'Раковина открыта!',1.95);
                    }
                }
            }
        }
        if(t>=fx.end) {
            if(this.animation===fx)this.animation=null;
            at(target.face,0,0);scale(target.face,1);
            if(effect.refill && effect.kind!=='pop')this.refresh(effect.refill);
            if(fx.step.state.result)this.port.finish();
        }
    }

    private wave(p:Point,t:number) {
        const g=this.effects;
        for(let j=0;j<2;j++) {
            const f=clamp(t-j*.11,0,1);
            g.lineWidth=7*(1-f)+.8;
            g.strokeColor=color(j?'#bcffff':'#ffffff',Math.round(230*(1-f)));
            g.circle(p.x,-p.y,49+f*598);g.stroke();
        }
        for(let j=0;j<34;j++) {
            const a=j*2.4,d=25+ease(t)*(44+j%6*20);
            const x=p.x+Math.cos(a)*d,y=p.y+Math.sin(a)*d+t*t*74;
            const r=(2.8+j%5*1.3)*(1-t*.87);
            g.fillColor=color([white,'#8dfdff','#ffe975'][j%3],Math.round(248*(1-t*t)));
            g.circle(x,-y,r);g.fill();
        }
    }
}

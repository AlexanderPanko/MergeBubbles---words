import {
    _decorator, AudioClip, AudioSource, Component, EventKeyboard, EventMouse, EventTouch, Font, game, Game, input,
    Input as CocosInput, KeyCode, native, Node, Sprite, SpriteFrame, sys, UITransform, Vec3, view,
} from 'cc';
import { clamp, WIDTH } from './core/Field';
import { ocean } from './core/Ocean';
import { Action, Point, reduce, Step } from './core/Rules';
import { Journal, SaveGame } from './core/Storage';
import { Board, BoardPort } from './view/Board';
import { Command, Modal, Page, Screens, Viewport } from './view/Screens';
import { alpha, at, Button, clear, group, ink, pill, scale, UI, white } from './view/UI';

const { ccclass, property } = _decorator;
type Pending = { step:Step; after:(step:Step)=>void; owner:Board|null };
type NativeWindow = typeof globalThis & { oceanBack?: ()=>void };

@ccclass('BubbleMatch')
export class BubbleMatch extends Component implements BoardPort {
    @property([SpriteFrame]) frames:SpriteFrame[]=[];
    @property([Font]) fonts:Font[]=[];
    @property([AudioClip]) sounds:AudioClip[]=[];
    log!:Journal;
    private saves!:SaveGame;
    private ui!:UI;
    private page:Page='home';
    private dialogs:Modal[]=[];
    private pending:Pending|null=null;
    private requested=0;
    private display!:Node;
    private surface!:Node;
    private layer!:Node;
    private popup!:Node;
    private nav:Screens|null=null;
    private board:Board|null=null;
    private box!:Viewport;
    private canvasSize='';
    private baseButtons:Button[]=[];
    private pressed:{id:number;button:Button|null;y:number;drag:boolean;time:number;velocity:number}|null=null;
    private audio:AudioSource[]=[];
    private toast:Node|null=null;
    private toastAge=0;
    private sceneAge=0;
    private ambient:Node[]=[];
    private fish:Node[]=[];
    private hidden=false;
    private enabledAt=0;

    start() {
        this.saves=new SaveGame(sys.localStorage);
        this.log=new Journal(sys.localStorage);
        this.ui=new UI(this.frames,this.fonts);
        this.display=group(this.node,'Ocean');
        this.surface=group(this.display,'Background');
        this.layer=group(this.display,'Screen');
        this.popup=group(this.display,'Overlay');
        for(let i=0;i<5;i++){
            const src=group(this.node,'Voice').addComponent(AudioSource);
            src.playOnAwake=false;
            this.audio.push(src);
        }
        if(this.saves.state.result)this.page='result';
        this.resize();
        if(this.saves.warning)this.notify(this.saves.warning);
        input.on(CocosInput.EventType.TOUCH_START,this.onDown,this);
        input.on(CocosInput.EventType.TOUCH_MOVE,this.onMove,this);
        input.on(CocosInput.EventType.TOUCH_END,this.onUp,this);
        input.on(CocosInput.EventType.TOUCH_CANCEL,this.onCancel,this);
        input.on(CocosInput.EventType.MOUSE_WHEEL,this.onWheel,this);
        input.on(CocosInput.EventType.KEY_UP,this.onKey,this);
        // Capture before the Cocos canvas stops keyboard event propagation.
        if(sys.isBrowser)window.addEventListener('keydown',this.onBrowserReset,true);
        game.on(Game.EVENT_HIDE,this.onHide,this);
        game.on(Game.EVENT_SHOW,this.onShow,this);
        (globalThis as NativeWindow).oceanBack=()=>this.go('back');
    }
    onDestroy() {
        input.off(CocosInput.EventType.TOUCH_START,this.onDown,this);
        input.off(CocosInput.EventType.TOUCH_MOVE,this.onMove,this);
        input.off(CocosInput.EventType.TOUCH_END,this.onUp,this);
        input.off(CocosInput.EventType.TOUCH_CANCEL,this.onCancel,this);
        input.off(CocosInput.EventType.MOUSE_WHEEL,this.onWheel,this);
        input.off(CocosInput.EventType.KEY_UP,this.onKey,this);
        if(sys.isBrowser)window.removeEventListener('keydown',this.onBrowserReset,true);
        game.off(Game.EVENT_HIDE,this.onHide,this);
        game.off(Game.EVENT_SHOW,this.onShow,this);
        delete (globalThis as NativeWindow).oceanBack;
        if(this.ui)this.ui.destroy();
    }
    private resize() {
        const size=view.getVisibleSize();
        if (!size.width || !size.height)return;
        const safe=sys.getSafeAreaRect(false);
        const w=safe.width||size.width,h=safe.height||size.height;
        const k=Math.min(w/WIDTH,h/625);
        const height=clamp(h/k,625,955);
        const x=safe.x+w/2-size.width/2;
        const y=safe.y+h/2-size.height/2;
        this.display.setPosition(x-WIDTH*k/2,y+height*k/2,0);
        scale(this.display,k);
        this.canvasSize=size.width+'-'+size.height;
        this.box={h:height,width:size.width/k,height:size.height/k,cx:WIDTH/2-x/k,cy:height/2+y/k};
        if(this.board && this.saves.state.attempt && !this.pending) this.checkpoint();
        if(this.page==='play' && this.saves.state.result) {
            this.page='result';
            this.dialogs=[];
        }
        this.build();
    }
    private background() {
        clear(this.surface);
        const {box,ui,surface}=this;
        const id=this.saves.state.attempt?.level||this.saves.state.result?.level||1;
        const key=this.page==='map'?'map':this.page==='summary'?'deep':this.page==='home'?'shore':ocean[id-1].place;
        const frame=ui.art[key],r=frame.rect;
        const w=Math.min(box.width,Math.max(WIDTH*1.1,box.height*r.width/r.height));
        this.ambient=[];this.fish=[];
        if(box.width>w || this.page==='map') {
            const k=Math.max(box.width/r.width,box.height/r.height);
            ui.image(surface,key,box.cx,box.cy,r.width*k,r.height*k,'#467ca2');
        }
        if(this.page==='map')return;
        // Preserve the surface and seabed. Only the open water changes height.
        const k=w/r.width;
        frame.insetTop=Math.round(r.height*.16);
        frame.insetBottom=Math.round(r.height*.34);
        const sea=ui.image(surface,key,box.cx,box.cy,r.width,box.height/k);
        sea.getComponent(Sprite)!.type=Sprite.Type.SLICED;
        scale(sea,k);
        for(let i=0;i<22;i++) {
            const d=4+((i*37)%13);
            const n=ui.image(surface,'bubble',0,0,d);
            alpha(n,.19+(i%5)*.045);
            this.ambient.push(n);
        }
        for(let i=0;i<3;i++) {
            const n=ui.image(surface,'fish',0,0,i===0?36:24, i===0?36:24,'#209bbc');
            alpha(n,.24);
            this.fish.push(n);
        }
        this.sea();
    }
    private sea() {
        const {box,sceneAge:t}=this;
        for(let i=0;i<this.ambient.length;i++) {
            const y=box.cy+box.height/2+20-((i*151.23+t*(12+i%7*3))%(box.height+42));
            const offset=((i*43.73)%91)+8*Math.sin(t*.7+i);
            at(this.ambient[i],i%2===0 ? offset : WIDTH-offset,y);
        }
        for(let i=0;i<this.fish.length;i++) {
            const x=440-(t*15+67)%(WIDTH+200)+i*31;
            at(this.fish[i],x,box.h*.384+Math.sin(t*1.1+i)*7+(i===1?-12:i===2?10:0));
        }
    }

    private build() {
        this.dropGesture();this.hideToast();
        this.board=null;this.nav=null;
        this.ui.buttons.length=0;
        clear(this.layer);clear(this.popup);
        this.background();
        const {state:s}=this.saves;
        if(this.page==='play') {
            this.board=new Board(this.ui,this.layer,this.box,s,this);
        } else {
            this.nav=new Screens(this.ui,this.layer,this.box,s,this.go);
            this.nav[this.page]();
        }
        this.baseButtons=this.ui.buttons.slice();
        this.modal();
    }
    private navigate(page:Page) {
        this.dialogs=[]; this.page=page;
        this.build();
        this.enabledAt=this.sceneAge+.14;
    }
    private modal() {
        this.dropGesture();
        clear(this.popup);
        const top=this.dialogs[this.dialogs.length-1];
        this.ui.buttons.length=0;
        if(top){
            const screens=new Screens(this.ui,this.popup,this.box,this.saves.state,this.go);
            if(top==='confirm')screens.confirm(this.requested);
            else screens[top]();
        } else this.ui.buttons.push(...this.baseButtons);
    }
    private show(dialog:Modal) {
        this.dialogs.push(dialog);this.modal();
        this.enabledAt=this.sceneAge+.1;
    }
    private close() {
        if(this.dialogs.pop()==='saveError')this.pending=null;
        this.modal();
        this.enabledAt=this.sceneAge+.08;
    }
    private hideToast() {
        if(this.toast){
            this.toast.removeFromParent();this.toast.destroy();this.toast=null;
        }
    }
    private notify(text:string) {
        this.hideToast();
        const y=this.page==='map'?this.box.h-45:this.box.h*.5;
        this.toast=group(this.display,'Notice',195,y);
        pill(this.toast,0,0,347,55,ink,248,'#96edff',2,19);
        this.ui.text(this.toast,text,0,0,16,white,326);
        this.toastAge=2.15;
    }
    private begin(id:number) {
        const s=this.saves.state;
        if(id>s.open) { this.notify('Сначала пройдите уровень '+(id-1));return; }
        if(s.attempt) {
            if(s.attempt.level===id) {this.navigate('play');return;}
            this.requested=id;this.show('confirm');return;
        }
        this.startLevel(id);
    }
    private startLevel(id:number) {
        this.save({type:'start',level:id,threshold:3+Math.floor(Math.random()*3)},step=>{
            this.log.record('start',id,step.state.attempt!.id);
            this.navigate('play');
        });
    }

    private go=(cmd:Command,id?:number)=>{
        const s=this.saves.state;
        switch(cmd) {
            case 'home':case 'map':case 'summary':case 'play':case 'result':
                if(s.result && cmd!=='result')this.save({type:'dismiss'},()=>this.navigate(cmd));
                else this.navigate(cmd);
                break;
            case 'start':this.begin(id!);break;
            case 'next':
                if(!s.result)return;
                this.log.record('next',s.result.level,s.result.id);
                if(s.result.level>=ocean.length)this.go('summary');
                else this.startLevel(s.result.level+1);
                break;
            case 'retry':
                if(s.attempt){ this.requested=s.attempt.level; this.show('confirm'); }
                else if(s.result) this.startLevel(s.result.level);
                break;
            case 'replace':this.startLevel(this.requested);break;
            case 'retrySave':
                if(this.pending){
                    const pending=this.pending;
                    this.close();
                    this.write(pending);
                }
                break;
            case 'settings':this.show('settings');break;
            case 'sound':case 'vibration':
                this.save({type:'toggle',key:cmd},()=>{
                    if(cmd==='sound')this.saves.state.sound?this.sfx(5):this.stopSounds();
                    else this.haptic(.055);
                    this.modal();
                });
                break;
            case 'pause':this.pause();break;
            case 'back':
                if(this.dialogs.length){this.close();return;}
                if(this.page==='play')this.pause();
                else if(this.page==='home') { if(sys.isNative)game.end(); }
                else if(this.page==='map')this.go('home');
                else this.go('map');
                break;
        }
    };
    save(action:Action,after:(step:Step)=>void) {
        if(this.pending)return;
        if(this.board && 'positions' in action)action={...action,elapsedMs:this.board.elapsedMs};
        const step=reduce(this.saves.state,action);
        if(step)this.write({step,after,owner:this.board});
    }
    private write(pending:Pending) {
        const attempt=this.saves.state.attempt;
        try {this.saves.commit(pending.step);}
        catch {
            this.pending=pending;
            this.show('saveError');
            return;
        }
        const {effect,state}=pending.step;
        if(attempt && effect.pair) {
            const {level,id}=attempt;
            if(effect.kind==='hint')this.log.record('hint',level,id);
            else {
                if(!attempt.caught.length && !attempt.errors)this.log.record('firstMove',level,id);
                if(effect.kind==='error')this.log.record('error',level,id);
                if(effect.firstPop)this.log.record('firstWave',level,id);
                if(effect.released?.length)this.log.record('openShell',level,id,effect.released.length);
                if(state.result)this.log.record('finish',level,id,state.result.stars);
            }
            // A retry can outlive its board if Android resizes while the error is displayed.
            if(pending.owner!==this.board){
                this.navigate(state.result?'result':'play');
                return;
            }
        }
        pending.after(pending.step);
    }
    private checkpoint() {
        if(!this.board || !this.saves.state.attempt || this.pending)return;
        this.save({type:'checkpoint',positions:this.board.positions()},()=>{});
    }
    pause() {
        if(this.dialogs.length || !this.board)return;
        this.dropGesture();this.stopSounds();
        if(this.saves.state.result){this.finish();return;}
        this.show('pause');
        this.checkpoint();
    }
    finish() {this.navigate('result');if(!this.hidden)this.sfx(4,.73);}
    sfx(clip:number,volume=.58) {
        if(!this.saves.state.sound || this.hidden || !this.sounds[clip])return;
        const source=this.audio.find(a=>!a.playing)||this.audio[0];
        source.stop();source.clip=this.sounds[clip];source.volume=volume;source.play();
    }
    private stopSounds(){for(const src of this.audio)src.stop();}
    haptic(seconds:number) {
        if(!this.saves.state.vibration || this.hidden || !sys.isNative || sys.os!==sys.OS.ANDROID)return;
        native.reflection.callStaticMethod('com/cocos/lib/CocosHelper','vibrate','(F)V',seconds);
    }
    private onHide() {
        this.hidden=true;this.dropGesture();this.stopSounds();
        if(this.board && !this.dialogs.length)this.pause();
    }
    private onShow() {this.hidden=false;}
    private onKey(e:EventKeyboard) {
        if(e.keyCode===KeyCode.ESCAPE && !sys.isNative)this.go('back');
        if(!sys.isBrowser && e.keyCode===KeyCode.KEY_R)this.resetProgress();
    }
    private onBrowserReset=(e:KeyboardEvent)=>{
        if(e.code==='KeyR' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey)
            this.resetProgress();
    };
    private resetProgress() {
        if(this.hidden || this.pending)return;
        this.save({type:'reset'},()=>{
            this.stopSounds();
            this.navigate('home');
            this.notify('Прогресс сброшен');
        });
    }
    private pointer(e:EventTouch):Point {
        const p=e.getUILocation();
        const local=this.display.getComponent(UITransform)!.convertToNodeSpaceAR(new Vec3(p.x,p.y,0));
        return {x:local.x,y:-local.y};
    }
    private dropGesture() {
        if(this.pressed?.button && this.pressed.button.node.isValid)scale(this.pressed.button.node,1);
        this.pressed=null;this.board?.cancel();
    }
    private get canScroll(){
        return !this.hidden && !this.dialogs.length && this.nav?.scrollable;
    }
    private onWheel(e:EventMouse){
        if(this.canScroll && !this.pressed){
            this.nav!.stopScroll();
            this.nav!.scrollBy(-e.getScrollY()*.55);
        }
    }
    private onDown(e:EventTouch) {
        if(this.hidden || this.pressed || this.sceneAge<this.enabledAt)return;
        const id=e.getID() ?? 0,p=this.pointer(e),button=this.ui.find(p);
        if(this.board?.busy && !this.dialogs.length && button?.node.name!=='Pause')return;
        if(this.canScroll)this.nav!.stopScroll();
        const covered=this.canScroll && (p.y<73 || p.y>this.box.h-73) && button?.node.name.startsWith('Level-');
        this.pressed={id,button:covered?null:button,y:p.y,drag:false,time:Date.now(),velocity:0};
        if(covered)return;
        if(button)scale(button.node,.95);
        else if(!this.dialogs.length)this.board?.down(id,p);
    }
    private onMove(e:EventTouch) {
        if(!this.pressed || this.pressed.id!==(e.getID() ?? 0))return;
        const b=this.pressed.button,p=this.pointer(e);
        if(this.canScroll && (this.pressed.drag || Math.abs(p.y-this.pressed.y)>7)){
            if(b)scale(b.node,1);
            this.pressed.button=null;
            this.pressed.drag=true;
            const dy=this.pressed.y-p.y;
            if(!dy)return;
            const now=Date.now(),ms=Math.max(12,now-this.pressed.time);
            const speed=clamp(1000*dy/ms,-1800,1800);
            this.pressed.velocity=ms>90 ? speed : .4*this.pressed.velocity+.6*speed;
            this.pressed.time=now;
            this.nav!.scrollBy(dy);
            this.pressed.y=p.y;
            return;
        }
        if(b)scale(b.node,this.ui.contains(b,p) ? .95 : 1);
        else if(!this.dialogs.length)this.board?.move(this.pressed.id,p);
    }
    private onUp(e:EventTouch) {this.release(e,false);}
    private onCancel(e:EventTouch) {this.release(e,true);}
    private release(e:EventTouch,cancel:boolean) {
        if(!this.pressed || this.pressed.id!==(e.getID() ?? 0))return;
        if(!cancel && this.canScroll)this.onMove(e);
        const {id,button,drag,time,velocity}=this.pressed,p=this.pointer(e);
        if(drag && !cancel && this.canScroll && Date.now()-time<100 && Math.abs(velocity)>70){
            this.nav!.glide(velocity);
        }
        this.pressed=null;
        if(button) {
            scale(button.node,1);
            if(!cancel && this.ui.contains(button,p)){
                if(button.node.name!=='sound')this.sfx(5,.36);
                button.action();
            }
        } else if(!this.dialogs.length)this.board?.up(id,p,cancel);
    }
    update(dt:number) {
        if(!this.display || this.hidden)return;
        const size=view.getVisibleSize();
        if(size.width+'-'+size.height!==this.canvasSize)this.resize();
        this.sceneAge+=Math.min(.1,dt);
        if(!this.dialogs.length){
            this.sea();
            this.nav?.update(Math.min(.08,dt));this.board?.update(dt);
        }
        if(this.toast && (this.toastAge-=dt)<0)this.hideToast();
    }
}

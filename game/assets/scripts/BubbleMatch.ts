import {
    _decorator, AudioClip, AudioSource, Component, EventKeyboard, EventMouse, EventTouch, Font, game, Game, input,
    Input as CocosInput, KeyCode, native, Node, SpriteFrame, sys, UITransform, Vec3, view,
} from 'cc';
import { clamp, WIDTH } from './core/Field';
import { ocean } from './core/Ocean';
import { Action, betweenLevels, Point, reduce, Step } from './core/Rules';
import { Journal, SaveGame } from './core/Storage';
import { Board, BoardPort } from './view/Board';
import { Command, Modal, Page, Screens, Viewport } from './view/Screens';
import { Scenery } from './view/Scenery';
import { Button, clear, group, ink, pill, scale, UI, white } from './view/UI';

const { ccclass, property } = _decorator;
type Pending = { step:Step; after:(step:Step)=>void; owner:Board|null };
type NativeWindow = typeof globalThis & { oceanBack?: ()=>void; oceanAd?: (id:number,status:number)=>void };
const activity='com/cocos/game/AppActivity';
let requestId=0;

@ccclass('BubbleMatch')
export class BubbleMatch extends Component implements BoardPort {
    @property([SpriteFrame]) frames:SpriteFrame[]=[];
    @property([Font]) fonts:Font[]=[];
    @property([AudioClip]) sounds:AudioClip[]=[];
    log!:Journal;
    private saves!:SaveGame;
    private ui!:UI;
    private page:Page='home';
    private mapFocus=1;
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
    private pressed:{id:number;button:Button|null;x:number;y:number;drag:'x'|'y'|null;time:number;velocity:number}|null=null;
    private audio:AudioSource[]=[];
    private toast:Node|null=null;
    private toastAge=0;
    private sceneAge=0;
    private scenery?:Scenery;
    private waterTime=0;
    private hidden=false;
    private enabledAt=0;
    private adBusy=false;
    private ads=false;

    start() {
        if(sys.isNative && sys.os===sys.OS.ANDROID)
            this.ads=!!native.reflection.callStaticMethod(activity,'adsEnabled','()Z');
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
        if(this.ads)this.collectReward();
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
        delete (globalThis as NativeWindow).oceanAd;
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
        this.scenery=undefined;
        this.waterTime=0;
        const s=this.saves.state;
        const id=this.page==='map' ? this.mapFocus : this.page==='summary' ? ocean.length :
            this.page==='home' ? 1 : s.attempt?.level || s.result?.level || 1;
        const place=ocean[id-1].place;
        if(this.page==='map'){
            // Extend the current painting into the side margins on wide displays.
            if(box.width>WIDTH){
                const r=ui.art[place.art].rect;
                const k=Math.max(box.width/r.width,box.height/r.height);
                ui.image(surface,place.art,box.cx,box.cy,r.width*k,r.height*k,'#426183');
            }
            return;
        }
        this.scenery=new Scenery(ui,surface,box,place,0,this.page==='play'?id:0);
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
            if(this.ads && (s.wins??s.best.filter(Boolean).length)%2===1)
                native.reflection.callStaticMethod(activity,'prepareBreak','()V');
        } else {
            this.nav=new Screens(this.ui,this.layer,this.box,s,this.go);
            if(this.page==='map')this.nav.map(this.mapFocus);
            else this.nav[this.page]();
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
        if(this.ads && betweenLevels(this.saves.state)){
            this.showAd(false,()=>this.enterLevel(id));
        }else this.enterLevel(id);
    }
    private enterLevel(id:number){
        this.save({type:'start',level:id,threshold:3+Math.floor(Math.random()*3)},step=>{
            this.log.record('start',id,step.state.attempt!.id);
            this.navigate('play');
        });
    }

    offerHint(){
        if(!this.ads)return false;
        if(this.collectReward())return true;
        this.show('adOffer');
        return true;
    }
    private collectReward(){
        const receipt=native.reflection.callStaticMethod(activity,'pendingReward','()Ljava/lang/String;') as string;
        if(!receipt || this.pending)return false;
        const ack=()=>native.reflection.callStaticMethod(activity,'ackReward','(Ljava/lang/String;)V',receipt);
        const s=this.saves.state;
        if(s.lastReward===receipt || !s.attempt || s.hints || s.attempt.hint){ack();return false;}
        this.save({type:'creditHint',receipt},step=>{
            ack();
            if(this.board)this.board.credit(step.state);
            else this.notify('Получена подсказка за рекламу');
        });
        return true;
    }
    private showAd(reward:boolean,done:(status:number)=>void){
        if(this.adBusy)return;
        this.adBusy=true;
        this.dropGesture();this.stopSounds();
        const id=++requestId,bridge=globalThis as NativeWindow;
        bridge.oceanAd=(token,status)=>{
            if(id!==token || !this.adBusy)return;
            delete bridge.oceanAd;
            this.adBusy=false;
            this.enabledAt=this.sceneAge+.2;
            done(status);
        };
        try {native.reflection.callStaticMethod(activity,'showAd','(IZ)V',id,reward);}
        catch {bridge.oceanAd?.(id,-1);}
    }
    private go=(cmd:Command,id?:number)=>{
        if(this.adBusy)return;
        const s=this.saves.state;
        if(cmd==='map')this.mapFocus=id || s.attempt?.level || s.open;
        switch(cmd) {
            case 'home':case 'map':case 'summary':case 'play':case 'result':
                if(s.result && cmd!=='result')this.save({type:'dismiss'},()=>this.navigate(cmd));
                else this.navigate(cmd);
                break;
            case 'start':this.begin(id!);break;
            case 'hint':{
                const attempt=s.attempt;
                if(!attempt || this.dialogs[this.dialogs.length-1]!=='adOffer')return;
                this.checkpoint();
                if(this.pending)return;
                this.showAd(true,status=>{
                    this.close();
                    if(!this.collectReward())this.notify(status<0?'Реклама пока недоступна':'Просмотр не завершён');
                });
                break;
            }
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
        if(!this.adBusy && !sys.isBrowser && e.keyCode===KeyCode.KEY_R)this.resetProgress();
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
        if(this.adBusy || this.hidden || this.pressed || this.sceneAge<this.enabledAt)return;
        const id=e.getID() ?? 0,p=this.pointer(e),button=this.ui.find(p);
        if(this.board?.busy && !this.dialogs.length && button?.node.name!=='Pause')return;
        if(this.canScroll)this.nav!.stopScroll();
        const covered=this.canScroll && (p.y<73 || p.y>this.box.h-73) && button?.node.name.startsWith('Level-');
        this.pressed={id,button:covered?null:button,x:p.x,y:p.y,drag:null,time:Date.now(),velocity:0};
        if(covered)return;
        if(button)scale(button.node,.95);
        else if(!this.dialogs.length)this.board?.down(id,p);
    }
    private onMove(e:EventTouch) {
        if(!this.pressed || this.pressed.id!==(e.getID() ?? 0))return;
        const b=this.pressed.button,p=this.pointer(e);
        if(this.page==='map' && !this.dialogs.length && !this.pressed.drag){
            const dx=Math.abs(p.x-this.pressed.x),dy=Math.abs(p.y-this.pressed.y);
            if(dx>12 && dx>dy)this.pressed.drag='x';
            else if(this.canScroll && dy>7)this.pressed.drag='y';
            if(this.pressed.drag){
                if(b)scale(b.node,1);
                this.pressed.button=null;
            }
        }
        if(this.pressed.drag==='x')return;
        if(this.canScroll && this.pressed.drag==='y'){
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
        if(!cancel && this.page==='map')this.onMove(e);
        const {id,button,drag,time,velocity,x}=this.pressed,p=this.pointer(e);
        if(drag==='y' && !cancel && this.canScroll && Date.now()-time<100 && Math.abs(velocity)>70){
            this.nav!.glide(velocity);
        }
        this.pressed=null;
        if(drag==='x' && !cancel && Math.abs(p.x-x)>42){
            this.nav?.turnPage(p.x<x?1:-1);
            return;
        }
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
            this.waterTime+=Math.min(.1,dt);
            this.scenery?.render(this.waterTime);
            this.nav?.update(Math.min(.08,dt));this.board?.update(dt);
        }
        if(this.toast && (this.toastAge-=dt)<0)this.hideToast();
    }
}

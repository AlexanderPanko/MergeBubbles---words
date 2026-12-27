import { platform } from '../Platform';
import { Node } from 'cc';
import { MAX_STARS, moves, ocean, PAGE_SIZE } from '../core/Ocean';
import { Scenery } from './Scenery';
import { clockText, elapsedText, overTime, Point, score, State, total } from '../core/Rules';
import { clamp, WIDTH } from '../core/Field';
import { alpha, at, Button, group, ink, navy, pill, ring, scale, UI, white } from './UI';

export type Page = 'home'|'map'|'play'|'result'|'summary';
export type Modal = 'pause'|'settings'|'confirm'|'saveError'|'adOffer';
export type Command = Page|'settings'|'pause'|'back'|'start'|'next'|'retry'|'replace'|'sound'|'vibration'|'retrySave'|'hint';
export type Navigate = (action: Command, id?: number) => void;
export type Viewport = { h: number; width: number; height: number; cx: number; cy: number };

export class Screens {
    private age = 0;
    private readonly animate: ((t:number)=>void)[] = [];
    constructor(private ui:UI, private root:Node, readonly box:Viewport,
                private s:State, private go:Navigate) {}
    update(dt:number) {
        this.age+=dt;
        const motion=this.motion;
        if(motion){
            motion.elapsed+=dt;
            const t=Math.min(1,motion.elapsed/motion.duration);
            const k=motion.swipe ? 1-(1-t)**3 : t*t*(3-2*t);
            this.scrollBy(motion.from+(motion.to-motion.from)*k-this.offset);
            if(t===1)this.stopScroll();
        }
        for(const fn of this.animate)fn(this.age);
    }
    private get h(){return this.box.h;}
    private button(id:string,label:string,y:number,action:Command,w=254,h=61,style:'gold'|'sky'|'turquoise'='gold',
                   icon='',size=23) {
        return this.ui.button(this.root,id,label,195,y,w,h,()=>this.go(action),style,icon,size);
    }
    private scoreBadge(x:number,y:number) {
        pill(this.root,x,y,116,36,'#083d83',222,'#9bffff',1.8);
        this.ui.image(this.root,'star',x-44,y-1,39);
        this.ui.text(this.root,total(this.s)+' / '+MAX_STARS,x+13,y,17,white,82);
    }
    private gear() {
        this.ui.round(this.root,'Settings','gear',352,39,55,()=>this.go('settings'),'sky',.66);
    }

    home() {
        const {ui,root,h,s}=this;
        this.scoreBadge(77,39);
        this.gear();
        const logoY = 76 + (h-204)*.196;
        const logo=ui.fit(root,'logo',195,logoY,353,Math.min(201,h*.235));
        const mainY=h*.737;
        const heroY=(logoY+Math.min(201,h*.235)*.47+mainY-38)/2;
        const hero=ui.fit(root,'hero',195,heroY,322,(mainY-48)-(logoY+Math.min(201,h*.235)*.45));
        this.animate.push(t=>{
            at(hero,195,heroY+Math.sin(t*1.45)*4);
            at(logo,195,logoY+Math.cos(t*1.45)*1.8);
        });
        const complete = !!s.best[ocean.length-1];
        const main = s.attempt ? 'Продолжить' : complete ? 'Итоги мира' : s.open > 1 ? 'Уровень '+s.open : 'Начать';
        ui.button(root,'Start',main,195,mainY,286,73,()=>this.go(
            complete && !s.attempt ? 'summary':'start',s.attempt?.level||s.open),'gold','play',28);
        this.button('Map','Карта',mainY+77,'map',218,58,'sky','chart',22);
        if(s.attempt) {
            const l=ocean[s.attempt.level-1];
            ui.text(root,'Уровень '+l.id+' · '+l.name,195,mainY+125,17,white,356,navy);
        }
        for(const [x,f,k] of [[45,.37,.1],[321,.53,1.2],[289,.17,2.1],[107,.62,3.8],[232,.48,5.1]]) {
            const n=ui.image(root,'spark',x,h*f,17);
            this.animate.push(t=>{scale(n,.25+.75*Math.pow(Math.sin(t*1.7+k),4));n.angle=20*t+30*k;});
        }
    }

    private route?:Node;
    private first=0;
    turnPage(direction:number) {
        const index=this.first+direction*PAGE_SIZE;
        if(index<0 || index>=ocean.length)return;
        const active=this.s.attempt?.level || this.s.open;
        this.go('map',active>index && active<=index+PAGE_SIZE ? active : index+1);
    }
    private levels:Button[]=[];
    private offset=0;
    private motion?:{from:number;to:number;duration:number;elapsed:number;swipe:boolean};
    stopScroll(){this.motion=undefined;}
    glide(velocity?:number){
        const max=this.mapHeight-this.h,from=this.offset;
        const swipe=velocity!==undefined;
        const to=swipe ? clamp(from+velocity*.18,0,max) : from>=max-.5?0:max;
        const distance=Math.abs(to-from);
        if(distance<.5)return;
        // Match initial swipe speed to the derivative of cubic ease-out.
        const duration=swipe ? clamp(3*distance/Math.abs(velocity),.09,.54) : .32+.20*distance/300;
        this.motion={from,to,duration,elapsed:0,swipe};
    }
    private readonly fading:{node:Node;y:number;radius:number}[]=[];
    private mapItem(node:Node,y:number,radius:number) {
        if(this.scrollable)this.fading.push({node,y,radius});
    }
    get mapHeight(){
        // Keep five rows clear of the fixed navigation on compact screens.
        return Math.max(this.h,Math.ceil(clamp(this.box.width,WIDTH,WIDTH*1.1)*2.1));
    }
    get scrollable(){return !!this.route && this.mapHeight>this.h;}
    scrollBy(delta:number) {
        if(!this.route)return;
        this.offset=clamp(this.offset+delta,0,this.mapHeight-this.h);
        at(this.route,0,-this.offset);
        for(const b of this.levels)b.y=-b.node.position.y-this.offset;
        // Fade the route, leaving the underlying ocean uninterrupted.
        for(const item of this.fading){
            const y=item.y-this.offset;
            const distance=Math.min(y,this.h-y)-item.radius;
            item.node.active=distance>73;
            if(item.node.active)alpha(item.node,clamp((distance-73)/11,0,1));
        }
    }
    map(focusLevel:number) {
        const {ui,s}=this,h=this.mapHeight;
        const first=this.first=Math.floor((focusLevel-1)/PAGE_SIZE)*PAGE_SIZE;
        const lastId=Math.min(ocean.length,first+PAGE_SIZE);
        const root=this.route=group(this.root,'Route');
        const place=ocean[first].place;
        const scenery=new Scenery(ui,root,this.box,place,h);
        this.animate.push(t=>scenery.render(t));
        const pts:Point[]=[];
        const names=place.stops;
        const d=clamp(h*.085,52,68);
        const start=Math.max(h*.185,96+d*.5);
        const last=Math.min(h*.853,h-89-.60*d);
        const gap=(last-start)/(names.length-1);
        const bend=clamp((h-640)/34,0,6);
        const trail=group(root,'Trail');
        for(let i=0;i<names.length;i++){
            const direction=i%2===0 ? 1 : -1;
            const y=start+i*gap;
            const x=195-direction*51;
            pts.push({x:x-53*direction,y:y-bend},{x:x+53*direction,y:y+bend});
            const label=names[i];
            const w=clamp(label.length*10+26,89,166);
            const caption=group(root,'Place',x,y-d*.5-21);
            this.mapItem(caption,-caption.position.y,13);
            pill(caption,0,0,w,26,place.shade,249,place.light,1.4);
            ui.text(caption,label,0,0,16,white,w-12);
        }
        for(let i=1;i<pts.length;i++){
            const a=pts[i-1],b=pts[i];
            // End each turn above the next caption, clear of its lettering and rim.
            const turn=i%2===0;
            const dx=b.x-a.x,dy=b.y-a.y;
            const distance=Math.hypot(dx,dy);
            const start=(d/2+8)/distance;
            const end=turn ? 1-(d/2+21+23-bend)/dy : 1-start;
            const intervals=Math.max(1,Math.round(distance*(end-start)/12));
            for(let j=0;j<=intervals;j++) {
                const f=start+(end-start)*j/intervals;
                const x=a.x+dx*f+(turn?(i%4===0?-24:24)*Math.sin(f*Math.PI):0);
                const y=a.y+dy*f-(turn?0:6*Math.sin(f*Math.PI));
                const dot=group(trail,'Waypoint',x,y);
                ui.image(dot,'trailDot',0,0,8,8,place.shade);
                ui.image(dot,'trailDot',0,0,5.6,5.6,first+i<s.open?'#ffea79':white);
                this.mapItem(dot,y,3);
            }
        }
        pts.slice(0,lastId-first).forEach(({x,y},i)=>{
            const id=first+i+1, current=s.attempt?.level===id || (!s.attempt && id===s.open && !s.best[id-1]);
            const locked=id>s.open;
            if(current) {
                const glow=ring(root,x,y,d*.54,'#fff597',3);
                this.mapItem(glow,y,d/2);
            }
            const n=ui.round(root,'Level-'+id,'',x,y,d,()=>this.go('start',id),locked?'slate':current?'gold':'turquoise');
            this.mapItem(n,y,d/2);
            // Animate the artwork only. Scroll and press feedback use the outer button.
            const face=current?group(n,'Pulse'):n;
            if(current){
                n.getChildByName('orb-gold')!.setParent(face);
                const glint=ui.image(face,'glint',0,0,d*.46);
                alpha(glint,0);
                this.animate.push(t=>{
                    const phase=t%3.2;
                    const f=Math.min(1,phase/1.65);
                    scale(face,1+.055*Math.sin(Math.PI*f)**2);
                    const sweep=clamp((phase-.35)/.92,0,1);
                    at(glint,d*.56*(sweep-.5),-d*.08);
                    alpha(glint,Math.sin(Math.PI*sweep)*.83);
                });
            }
            ui.text(face,String(id),0,id>=100 ? -4 : -2,d*(id>=100 ? .35 : .44),white,49,locked?'#34547b':current?'#a95b06':'#056262');
            if(locked) ui.image(n,'lock',d*.32,d*.24,d*.42);
            else if(s.best[id-1]) ui.stars(face,0,d*.42,s.best[id-1],d*.315,3);
            else if(current) {
                const mark=ui.image(face,'play',d*.36,d*.28,d*.30);
                mark.angle=-6;
            }
        });
        this.levels=ui.buttons.slice();
        const focus=pts[focusLevel-first-1];
        this.scrollBy(focus.y-this.h/2);
        // Keep navigation and the current attempt reachable at either end.
        const fixed=this.root,margin=14,headerY=40,footerY=this.h-40;
        // The circular rim spans 94% of the sprite. The star projects past the badge.
        const backRadius=53*.47,backX=margin+backRadius;
        const badgeX=WIDTH-margin-58;
        const titleX=161;
        ui.round(fixed,'Back','back',backX,headerY,53,()=>this.go('home'));
        ui.text(fixed,'Океан  ·  '+(first+1)+'–'+lastId,titleX,headerY-12,16,white,174,navy);
        ui.text(fixed,place.name,titleX,headerY+10,20,white,180,navy);
        const pageButton=(dir:number,enabled:boolean)=>{
            const arrow=ui.round(fixed,dir<0?'PreviousPage':'NextPage','scroll',WIDTH/2+dir*165,this.h/2,48,
                ()=>this.turnPage(dir),enabled?'turquoise':'slate',.56);
            arrow.getChildByName('scroll')!.angle=dir*90;
            if(!enabled)alpha(arrow,.46);
        };
        pageButton(-1,first>0);
        pageButton(1,lastId<ocean.length);
        this.scoreBadge(badgeX,headerY);
        if(this.scrollable){
            const canGoDown=()=>this.offset<this.mapHeight-this.h;
            const arrow=ui.round(fixed,'Scroll','scroll',WIDTH-backX,footerY,53,
                ()=>this.glide(),'sky',.59);
            const icon=arrow.getChildByName('scroll')!;
            this.animate.push(t=>{
                icon.angle=canGoDown()?0:180;
                at(icon,0,-2+1.6*Math.sin(t*4));
            });
        }
        if(s.attempt) this.button('Continue','Продолжить',footerY,'play',220,53,'gold','play',19);
        else if(s.best[ocean.length-1]) this.button('Summary','Итоги мира',footerY,'summary',210,53,'gold','trophy',19);
        else if(s.open<=first || s.open>lastId) {
            ui.button(fixed,'Current','К уровню '+s.open,195,footerY,215,53,()=>this.go('map',s.open),'sky','chart',19);
        }
        else ui.text(fixed,'Выберите уровень',195,footerY,18,white,320,navy,1);
    }

    private panel(height:number,title:string,size=29) {
        const {ui,root,h}=this;
        const y=h/2-height/2;
        pill(root,this.box.cx,this.box.cy,this.box.width+10,this.box.height+10,'#001c48',146,'',0,0);
        ui.image(root,'panel',195,h/2,348,height);
        ui.text(root,title,195,y+45,size,ink,307);
        return y;
    }
    private oceanDialog(title:string,level:number,height:number){
        const {root,ui,box}=this,y=(this.h-height)/2+10;
        pill(root,box.cx,box.cy,box.width+10,box.height+10,'#00163d',173,'',0,0);
        ui.image(root,'oceanPanel',195,y+height/2,348,height);
        ui.image(root,'banner',195,y+15,368,84);
        ui.text(root,title,195,y+8,27,white,276,'#043681');
        ui.image(root,level%PAGE_SIZE===0?'pearl':'starfish',46,y+42,51).angle=16;
        ui.image(root,'shellClosed',343,y+42,49).angle=-15;
        ui.text(root,'Уровень '+level+' · '+ocean[level-1].name,195,y+73,17,white,288,navy,1);
        return y;
    }
    pause() {
        const {ui,root}=this,a=this.s.attempt!;
        const y=this.oceanDialog('Пауза',a.level,471);
        const count=a.caught.length,total=moves(ocean[a.level-1]).length;
        const place=ocean[a.level-1].place;
        pill(root,195,y+111,234,25,place.shade,244,place.light,1.5);
        if(count)pill(root,82+113*count/total,y+111,226*count/total,18,'#02cc9c');
        ui.image(root,'pearl',78,y+110,37);
        ui.text(root,'Собрано '+count+' из '+total,195,y+110,15,white,202,navy);
        this.button('Resume','Продолжить',y+173,'back',276,66,'gold','play');
        this.button('Settings','Настройки',y+246,'settings',257,58,'sky','gear',21);
        this.button('Replay','Начать заново',y+312,'retry',257,58,'sky','replay',20);
        this.button('Map','На карту',y+378,'map',257,58,'sky','chart',21);
        ui.image(root,'check',110,y+427,21,21,'#8effc3');
        ui.text(root,'Прогресс сохранён',207,y+427,15,'#cdfffa',175,'',1);
    }
    settings() {
        const y=this.panel(365,'Настройки');
        const {s,ui,root}=this;
        const option=(name:'sound'|'vibration',title:string,py:number)=>{
            pill(root,195,py,280,62,'#99d6ed',140,'#ffffff',1.5,23);
            ui.text(root,title,127,py,20,ink,120);
            const enabled=s[name];
            const mark=enabled?'check':'close';
            const toggle=ui.button(root,name,enabled?'Вкл':'Выкл',267,py,115,53,()=>this.go(name),
                enabled?'turquoise':'sky',mark,18);
            at(toggle.getChildByName(mark)!,-32,-2);
        };
        option('sound','Звук',y+(platform.hosted?155:116));
        if(!platform.hosted)option('vibration','Вибрация',y+195);
        this.button('Close','Готово',y+287,'back',223,60);
    }
    adOffer() {
        const y=this.panel(365,'Нет подсказок',26);
        this.ui.image(this.root,'bulb',195,y+95,48);
        this.ui.text(this.root,'За полный просмотр рекламы\nвы получите +1 подсказку',195,y+151,18,ink,298,'',1);
        this.button('Watch','Смотреть рекламу',y+228,'hint',267,59,'gold','',20);
        this.button('Cancel','Не сейчас',y+298,'back',225,55,'sky','',19);
    }
    confirm(id:number) {
        const a=this.s.attempt!;
        const same=a.level===id;
        const y=this.panel(357,same?'Начать заново?':'Сменить уровень?',26);
        const message = same ? 'Ходы на уровне '+id+'\nбудут потеряны.' :
            'Если начать уровень '+id+',\nходы на уровне '+a.level+'\nбудут потеряны.';
        this.ui.text(this.root,message,195,y+126,20,ink,299,'',1);
        this.button('Cancel','Отмена',y+211,'back',239,58);
        this.button('Confirm',same?'Начать заново':'Начать уровень '+id,y+281,'replace',239,58,'sky','',20);
    }
    saveError() {
        const y=this.panel(343,'Игра не сохранена',25);
        this.ui.text(this.root,'Освободите место на устройстве\nи попробуйте ещё раз.\nХод пока не засчитан.',195,y+113,18,ink,296,'',1);
        this.button('RetrySave','Повторить',y+202,'retrySave',234,58);
        this.button('Cancel','Отмена',y+270,'back',234,56,'sky');
    }
    result() {
        const {ui,root,s}=this;
        const r=s.result!;
        const y=this.oceanDialog('Уровень пройден!',r.level,500);
        const halo=ui.image(root,'aura',195,y+153,300,163);
        this.animate.push(t=>alpha(halo,.57+.12*Math.cos(3*t)));
        for(let i=0;i<12;i++){
            const light=ui.image(root,'spark',195+Math.cos(i*2.4)*126,y+153+Math.sin(i*2.4)*54,12+i%3*3);
            this.animate.push(t=>scale(light,.15+.85*Math.sin(t*2+i)**4));
        }
        const stars=ui.stars(root,195,y+160,r.stars,80,16);
        stars.forEach(star=>scale(star,0));
        this.animate.push(t=>stars.forEach((star,i)=>{
            const f=clamp((t-.12*i)/.42,0,1);
            scale(star,1+2.7*Math.pow(f-1,3)+1.7*Math.pow(f-1,2));
        }));
        // Let each earned star twinkle in sequence while the result appears.
        for(let i=0;i<r.stars;i++) {
            const x=195+(i-1)*80, sy=y+160-(i===1?16:0);
            for(let j=0;j<4;j++) {
                const spark=ui.image(root,'spark',x,sy,19+j*2);
                const a=(j+.37)*Math.PI/2+i*.4;
                scale(spark,0);
                this.animate.push(t=>{
                    const f=clamp((t-.15-.12*i-.035*j)/.69,0,1);
                    if(!spark.active || f===0)return;
                    if(f===1){spark.active=false;return;}
                    const d=14+43*(1-(1-f)**2);
                    at(spark,x+Math.cos(a)*d,sy+Math.sin(a)*d);
                    spark.angle=f*90;
                    scale(spark,Math.sin(f*Math.PI));
                });
            }
        }
        const level=ocean[r.level-1],late=r.stars<score(r.errors);
        const stats=group(root,'ResultStats',195,y+239);
        pill(stats,0,0,300,64,'#032b70',222,'#50cafa',1.3,17);
        const time=r.elapsedMs===undefined?'—':elapsedText(level,r.elapsedMs);
        const timeColor=r.elapsedMs===undefined?white:overTime(level,r.elapsedMs)?'#ffbf82':'#89ffda';
        const columns=[
            {title:'Время',value:time,tint:timeColor},
            {title:'Цель',value:clockText(level.targetSeconds),tint:white},
            {title:'Ошибки',value:String(r.errors),tint:white},
            {title:'Рекорд',value:String(s.best[r.level-1]),tint:'#ffe379'},
        ];
        columns.forEach(({title,value,tint},i)=>{
            const x=(i-1.5)*72;
            ui.text(stats,title,x,-13,14,'#b3eaff',68,'',1);
            ui.text(stats,value,x-(i===3?11:0),10,21,tint,66);
            if(i===3)ui.image(stats,'star',x+10,10,23);
        });
        if(late)ui.text(root,'−1 звезда за время',195,y+282,14,'#ffcd90',250,navy);
        if(r.bonus){
            ui.image(root,'bulb',124,y+305,36);
            ui.text(root,'+1 подсказка',214,y+305,18,'#fff797',163,navy);
        } else {
            ui.text(root,r.level===ocean.length?'Все уровни пройдены':'Далее · '+
                (r.level%PAGE_SIZE===0 ? ocean[r.level].place.name : ocean[r.level].name),
                195,y+305,16,'#c7fcff',276,'',1);
        }
        this.button('Next',r.level===ocean.length?'Итоги мира':'Далее',y+364,'next',276,69,'gold','play');
        const again=ui.button(root,'Again','Повторить',126,y+433,142,54,()=>this.go('retry'),'sky','replay',16);
        at(again.getChildByName('replay')!,-48,-2);
        at(again.getChildByName('Text')!,12,-2);
        const map=ui.button(root,'Map','Карта',269,y+433,128,54,()=>this.go('map'),'sky','chart',17);
        at(map.getChildByName('chart')!,-36,-2);
        at(map.getChildByName('Text')!,12,-2);
    }
    summary() {
        const y=this.panel(502,'Океан пройден!');
        const prize=this.ui.image(this.root,'trophy',195,y+159,152);
        this.animate.push(t=>at(prize,195,y+159+Math.sin(t*2)*4));
        this.ui.image(this.root,'star',94,y+273,46);
        this.ui.text(this.root,total(this.s)+' / '+MAX_STARS,219,y+273,35,ink,195);
        this.ui.text(this.root,total(this.s)===MAX_STARS?'Собраны все звёзды!':'Лучший результат сохранён',195,y+319,19,ink,302,'',1);
        this.button('Map','Карта',y+372,'map',253,62,'gold','chart');
        this.button('Home','В меню',y+442,'home',215,56,'sky','',21);
    }
}

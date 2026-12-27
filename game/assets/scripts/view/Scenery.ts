import { Node, Sprite } from 'cc';
import { WIDTH } from '../core/Field';
import { PAGE_SIZE } from '../core/Ocean';
import type { Place } from '../core/Voyages';
import type { Viewport } from './Screens';
import { alpha, at, color, group, scale, UI } from './UI';

/** Everything here lives behind the touch targets and is discarded with the page. */
export class Scenery {
    private readonly motions: ((t:number)=>void)[]=[];

    constructor(ui:UI, parent:Node, box:Viewport, place:Place, mapHeight=0, level=0) {
        const {art,light,shade,visitor}=place;
        const finale=level>0 && level%PAGE_SIZE===0;
        const span=mapHeight ? mapHeight-box.h : 0;
        const height=box.height+span;
        const cy=box.cy+span/2;
        const r=ui.art[art].rect;
        // Uniform scaling protects faces and architecture. Extra width on a
        // desktop is filled with a darker, enlarged copy of the same view.
        const k=Math.max(height/r.height,Math.min(box.width,mapHeight?WIDTH*1.1:WIDTH)/r.width);
        const w=r.width*k,h=r.height*k;
        if(!mapHeight && box.width>w){
            ui.image(parent,art,box.cx,box.cy,box.width,box.width*r.height/r.width,'#426183');
        }
        const depth=level ? ((level-1)%PAGE_SIZE)/(PAGE_SIZE-1) : .5;
        const crop=art==='sea01'||art==='sea04'||art==='sea08' ? .03+.17*depth : .25+.40*depth;
        ui.image(parent,art,box.cx,cy+(h-height)*(.5-crop),w,h);
        const water=group(parent,'Current',box.cx,cy-height/2);
        if(level){
            // Quiet the high-frequency details under the bubbles without
            // obscuring the scenery at the top and bottom of the field.
            const veil=ui.image(water,'mist',0,height*.51,WIDTH*1.65,height*1.02,shade);
            alpha(veil,.38+depth*.10);
        }
        const edge=Math.min(box.width,w)/2;
        for(let i=0;i<18;i++){
            const b=ui.image(water,'bubble',0,0,4+(i*7)%10);
            alpha(b,.18+.035*(i%5));
            const rise=height*(art==='sea01' ? .86 : 1);
            this.motions.push(t=>{
                const y=height+12-(i*149+t*(12+i%7*3))%(rise+24);
                at(b,(i%2?1:-1)*(edge-12-i*37%99)+7*Math.sin(t*.8+i),y);
            });
        }
        for(let i=0;i<5;i++){
            const d=13+i*7%12;
            const fish=ui.image(water,'swim-fish',0,0,d,d*.5,'#002759');
            alpha(fish,.26);
            this.motions.push(t=>{
                const x=edge+14-(t*18+level*37+83)%(edge*2+128);
                at(fish,x+i*18,height*(.36+.07*depth)+Math.sin(t*1.25+i)*4+(i%3-1)*11);
                fish.angle=Math.sin(t*1.25+i)*6;
            });
        }
        if(art==='sea03'){
            for(const dir of [-1,1]){
                const stem=group(water,'Fronds',dir*(edge-14),height+7);
                const leaf=ui.image(stem,'kelp',0,-72,84,144,'#013831');
                alpha(leaf,.63);
                this.motions.push(t=>stem.angle=dir*8+5*Math.sin(t*1.1+dir));
            }
        }
        if(finale){
            const jelly=visitor==='jelly';
            const animal=ui.fit(water,'swim-'+visitor,0,0,visitor==='whale'?165:122,96);
            animal.name='Visitor';
            animal.getComponent(Sprite)!.color=color(jelly ? light : '#001e50');
            alpha(animal,.24);
            this.motions.push(t=>{
                const x=edge+95-(t*25+162)%(edge*2+190);
                const y=height*.36+12*Math.sin(t*.74);
                at(animal,jelly?edge*.76+15*Math.sin(t):x,jelly?height+65-(t*22+height*.55)%(height+130):y);
                animal.angle=5*Math.cos(t*.74);
            });
            for(const dir of [-1,1]){
                const glow=ui.image(water,'mist',dir*(edge-37),height*.82,212,239,light);
                this.motions.push(t=>alpha(glow,.22+.1*Math.sin(t*1.5+dir)));
            }
        }
        for(let i=0;i<(finale?18:6);i++){
            const x=(i%2?1:-1)*(edge-15-i*29%119);
            const y=height*(.18+(i*.373)%.77);
            const d=i%3*3+9;
            const n=ui.image(water,'spark',x,y,d,d,light);
            this.motions.push(t=>{
                scale(n,Math.sin(t*.86+i*2.35)**6);
                at(n,x,y+8*Math.cos(t*.6+i));
            });
        }
        this.render(0);
    }

    render(t:number){
        for(const move of this.motions)move(t);
    }
}

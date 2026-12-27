import {
    Color, Font, Graphics, Label, Layers, Node, Rect, Size, Sprite, SpriteFrame, UITransform, UIOpacity,
} from 'cc';
import { controls } from '../Controls';
import { CELL, COLUMNS, sheet, voyageSheet } from '../Sprites';
import { frameNames } from '../FrameNames';
import { Point } from '../core/Rules';

export const ink = '#073d75';
export const white = '#ffffff';
export const navy = '#003566';
export const honey = '#73370d';
export const PI = Math.PI;
export const color = (hex: string, a = 255) => {
    const n = parseInt(hex.slice(1),16);
    return new Color(n >> 16, (n >> 8) & 255, n & 255, a);
};
export function at(n: Node, x: number, y: number) { n.setPosition(x, -y, 0); }
export function scale(n: Node, k: number) { n.setScale(k, k, 1); }
export function alpha(n: Node, opacity: number) {
    const o = n.getComponent(UIOpacity) || n.addComponent(UIOpacity);
    o.opacity = Math.round(Math.max(0, Math.min(1, opacity)) * 255);
}
export function clear(n: Node) {
    for (let i=n.children.length-1;i>=0;i--) {
        const child = n.children[i];
        child.removeFromParent();
        child.destroy();
    }
}
export function group(parent: Node, name: string, x=0, y=0, w=0, h=0): Node {
    const n = new Node(name);
    n.layer = Layers.Enum.UI_2D;
    n.addComponent(UITransform).setContentSize(w, h);
    n.setParent(parent);
    at(n, x, y);
    return n;
}
export function paint(parent: Node, x=0, y=0, name='Paint') {
    return group(parent,name,x,y).addComponent(Graphics);
}
export function pill(parent: Node, x:number, y:number, w:number, h:number, fill:string,
    opacity=255, border='', stroke=1.5, round=Math.min(w,h)*.5) {
    const g = paint(parent,x,y,'Pill');
    g.fillColor=color(fill,opacity);
    g.roundRect(-w/2,-h/2,w,h,round);
    g.fill();
    if (border) {
        g.lineWidth=stroke;
        g.strokeColor=color(border);
        g.roundRect(-w/2,-h/2,w,h,round); g.stroke();
    }
    return g.node;
}
export function ring(parent: Node,x:number,y:number,r:number,fill:string,width=2,opacity=255) {
    const g=paint(parent,x,y,'Ring');
    g.strokeColor=color(fill,opacity);
    g.lineWidth=width; g.circle(0,0,r);g.stroke();
    return g.node;
}
export function circle(parent:Node,x:number,y:number,r:number,fill:string,opacity=255) {
    const g=paint(parent,x,y,'Circle');
    g.fillColor=color(fill,opacity);g.circle(0,0,r);g.fill();
    return g.node;
}

type Style = 'gold' | 'sky' | 'turquoise' | 'slate' | 'violet';
export type Button = { node: Node; x: number; y: number; w: number; h: number; action: () => void };
function crop(source:SpriteFrame,x:number,y:number,w:number,h:number) {
    const frame=new SpriteFrame();
    frame.texture=source.texture;
    frame.rect=new Rect(x,y,w,h);
    frame.originalSize=new Size(w,h);
    frame.packable=false;
    return frame;
}

/** All game coordinates are in logical points. Rasterize fonts at 3x for sharp
 * Cyrillic on a high-density screen. Only the safe-area root scales with the viewport. */
export class UI {
    readonly art: Record<string,SpriteFrame> = {};
    readonly buttons: Button[] = [];
    private readonly parts: SpriteFrame[] = [];

    constructor(frames:SpriteFrame[], readonly fonts:Font[]) {
        frameNames.forEach((name, i)=>this.art[name]=frames[i]);
        const loadSheet = (atlas:SpriteFrame, names:string[]) => names.forEach((name, i)=>{
            const f=crop(atlas,(i%COLUMNS)*CELL,Math.floor(i/COLUMNS)*CELL,CELL,CELL);
            this.parts.push(f);this.art[name]=f;
        });
        loadSheet(this.art.atlas,sheet);
        loadSheet(this.art.voyages,voyageSheet);
        for (const name of Object.keys(controls)) {
            const [x,y,w,h]=controls[name];
            const f=crop(this.art.controls,x,y,w,h);
            if(name.startsWith('btn-')) f.insetLeft=f.insetRight=h/2;
            this.parts.push(f);this.art[name]=f;
        }
    }
    destroy() {
        for(const f of this.parts) if (f.isValid) f.destroy();
        this.buttons.length=0;
    }
    image(parent:Node, name:string, x:number, y:number, w:number, h=w, tint=white): Node {
        const n=group(parent,name,x,y,w,h);
        const s=n.addComponent(Sprite);
        s.sizeMode=Sprite.SizeMode.CUSTOM;
        s.spriteFrame=this.art[name];
        if (!s.spriteFrame) throw Error('Missing sprite '+name);
        if(tint!==white) s.color=color(tint);
        return n;
    }
    fit(parent:Node, name:string, x:number, y:number, w:number, h:number) {
        const r=this.art[name].rect;
        const k=Math.min(w/r.width,h/r.height);
        return this.image(parent,name,x,y,r.width*k,r.height*k);
    }
    text(parent:Node, string:string, x:number, y:number, size:number, fill=white, max=370,
         outline='', weight=0): Label {
        const n=group(parent,'Text',x,y);
        const lb=n.addComponent(Label);
        lb.useSystemFont=false;
        lb.font=this.fonts[weight];
        lb.fontSize=Math.round(size*3);
        lb.lineHeight=Math.round(size*3.48);
        lb.horizontalAlign=Label.HorizontalAlign.CENTER;
        lb.verticalAlign=Label.VerticalAlign.CENTER;
        lb.enableWrapText=false;
        lb.overflow=Label.Overflow.SHRINK;
        lb.color=color(fill);
        if(outline){
            lb.enableOutline=true;lb.outlineColor=color(outline);
            lb.outlineWidth=Math.max(2,Math.round(size*.25));
        }
        lb.string=string;
        n.getComponent(UITransform)!.setContentSize(max*3,lb.lineHeight*string.split('\n').length+18);
        scale(n,1/3);
        return lb;
    }
    button(parent:Node,id:string,label:string,x:number,y:number,w:number,h:number,
        action:()=>void,style:'gold'|'sky'|'turquoise'='gold',icon='',size=24) {
        const n=group(parent,id,x,y,w,h);
        const ratio=h/this.art['btn-'+style].rect.height;
        const face=this.image(n,'btn-'+style,0,0,w/ratio,h/ratio);
        face.getComponent(Sprite)!.type=Sprite.Type.SLICED;
        scale(face,ratio);
        const textColor=style==='gold' ? honey : white;
        const outline=style==='gold' ? '' : style==='sky' ? '#0852a6' : '#007872';
        const iw=icon ? Math.min(h*.60,w*.17) : 0;
        if(icon)this.image(n,icon,-w*.5+h*.63,-h*.048,iw,iw,icon==='play' ? textColor : white);
        this.text(n,label,iw*.34,-h*.042,size,textColor,w-h*.58-iw*1.12,outline);
        this.hit(n,x,y,w,h,action);
        return n;
    }
    round(parent:Node,id:string,icon:string,x:number,y:number,d:number,action:()=>void,
          style:Style='sky',fraction=.56) {
        const node=group(parent,id,x,y,d,d);
        this.image(node,'orb-'+style,0,0,d);
        if(icon)this.image(node,icon,0,-.038*d,d*fraction);
        this.hit(node,x,y,d,d,action);
        return node;
    }
    hit(node:Node,x:number,y:number,w:number,h:number,action:()=>void) {
        // Even a 320 dp wide phone gets at least 49 dp of touch area.
        this.buttons.push({node,x,y,w:Math.max(w,60),h:Math.max(h,60),action});
    }
    find(p:Point) {
        for(let i=this.buttons.length-1;i>=0;i--) {
            const b=this.buttons[i];
            if(b.node.activeInHierarchy && this.contains(b,p)) return b;
        }
        return null;
    }
    contains(b:Button,p:Point) {
        return Math.abs(p.x-b.x)<=b.w/2 && Math.abs(p.y-b.y)<=b.h/2;
    }
    stars(parent:Node,x:number,y:number,n:number,d:number,arc=0) {
        const result:Node[]=[];
        for (let i=0;i<3;i++) {
            const star=this.image(parent,'star',x+(i-1)*d,y-(i===1?arc:0),d*(i===1 && arc ? 1.12:1));
            if (i>=n) {
                star.getComponent(Sprite)!.grayscale=true;
                alpha(star,.46);
            }
            star.angle=(1-i)*11;
            result.push(star);
        }
        return result;
    }
}

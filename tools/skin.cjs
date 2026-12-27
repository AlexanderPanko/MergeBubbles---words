const sharp = require('sharp');
const fs = require('node:fs');
const path = require('node:path');
const root=path.resolve(__dirname,'..');
const glass = {
    gold: ['#943d0a','#e97004','#fffc92','#ffca26','#ffa106','#ffd337','#fff4a8'],
    sky: ['#052668','#0851af','#65faff','#20c6ff','#0665dc','#0e8bff','#bbfaff'],
    turquoise: ['#034263','#027c84','#77ffed','#20e1bc','#01aaa4','#02caba','#e6fff6'],
    slate: ['#102d60','#1e4880','#93c7ea','#6b9fce','#4877a6','#699bc4','#c9e6ef'],
    violet: ['#43218c','#5b38ad','#e3c2ff','#ba83ff','#8f43ed','#9d5cec','#f2dfff'],
};
function rect(w,h,x,y,r,fill,opacity=1){
    return '<rect width="'+w+'" height="'+h+'" x="'+x+'" y="'+y+'" rx="'+r+'" fill="'+fill+'" opacity="'+opacity+'"/>';
}
function grad(id,colors) {
    return '<linearGradient id="'+id+'" x1="0" x2="0" y1="0" y2="1">'+colors.map((c,i)=>
        '<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>').join('')+'</linearGradient>';
}
function capsule(w,h,palette) {
    const [rim,base,light,hi,mid,lo,line]=glass[palette];
    // Concentric rims with transparent padding for antialiasing.
    const inset=(i,fill,bottom=i)=>rect(w-2*i,h-i-bottom,i,i,(h-i-bottom)/2,fill);
    return [
        '<defs>',grad('face',[light,hi,mid,lo]),grad('edge',[line,hi,lo]),'</defs>',
        rect(w-12,h-12,6,10,(h-12)/2,'#002759',.34),
        inset(5,rim,10),
        inset(14,'url(#edge)',19),
        inset(20,base,25),
        inset(20,'url(#face)',36),
        rect(w-68,h*.29,34,25,h*.145,'#fff',.15),
        '<path d="M '+w*.16+' '+h*.134+' L '+w*.82+' '+h*.134+'" stroke="#fff" stroke-width="'+h*.018+'" opacity=".65" stroke-linecap="round"/>',
        '<ellipse cx="'+h*.255+'" cy="'+h*.225+'" rx="'+h*.089+'" ry="'+h*.036+'" transform="rotate(-32 '+h*.255+' '+h*.225+')" fill="white" opacity=".8"/>',
        '<circle cx="'+h*.161+'" cy="'+h*.325+'" r="'+h*.026+'" fill="#fff" opacity=".6"/>',
    ].join('');
}
function orb(w,pal) {
    const [rim,base,light,hi,mid,lo,line]=glass[pal], r=w/2;
    const c=(k,y,f)=>'<circle cx="'+r+'" cy="'+y*r+'" r="'+k*r+'" fill="'+f+'"/>';
    return '<defs>'+grad('f',[light,hi,mid,lo])+grad('b',[line,hi,lo])+'</defs>'+
        c(.955,1.04,'#00356aaa')+c(.94,.98,rim)+c(.89,.97,'url(#b)')+c(.835,.984,base)+c(.795,.932,'url(#f)')+
        '<ellipse cx="'+r+'" cy="'+.58*r+'" rx="'+.62*r+'" ry="'+.38*r+'" fill="white" opacity=".15"/>'+
        '<ellipse cx=".66" cy=".47" rx=".23" ry=".088" fill="white" opacity=".78" transform="scale('+r+') rotate(-27 .66 .47)"/>';
}
function panel(w,h) {
    return '<defs>'+grad('p',['#7fffff','#1779d9','#2256bc'])+grad('c',['#edffff','#c8f6ff','#abdffc'])+'</defs>'+
        rect(w-8,h-12,4,10,110,'#001c52',.52)+rect(w-14,h-30,7,5,106,'#062b72')+
        rect(w-28,h-42,14,10,100,'url(#p)')+rect(w-52,h-78,26,19,88,'#fff')+
        rect(w-66,h-90,33,26,84,'url(#c)')+
        '<path d="M 75 84 Q 125 46 250 53" stroke="white" stroke-width="16" stroke-linecap="round" fill="none" opacity=".86"/>';
}
function bubble(w,kind) {
    const gradient = '<defs><radialGradient id="t" cx=".49" cy=".46" r=".55">'+
        '<stop offset="0" stop-color="#f8ffff" stop-opacity=".85"/><stop offset=".62" stop-color="#c1fcff" stop-opacity=".7"/>'+
        '<stop offset=".81" stop-color="#7edfff" stop-opacity=".66"/><stop offset=".90" stop-color="#2ab8ff" stop-opacity=".76"/>'+
        '<stop offset=".96" stop-color="#dfffff" stop-opacity=".88"/><stop offset="1" stop-color="#55b5ff" stop-opacity=".6"/></radialGradient></defs>';
    const parts = kind==='glass' ? gradient+'<circle cx="200" cy="206" r="189" fill="#003270" opacity=".35"/><circle cx="200" cy="199" r="188" fill="url(#t)" stroke="#efffff" stroke-width="7"/>':
        '<path d="M54 145 A157 157 0 0 1 152 51" stroke="#fff" stroke-linecap="round" stroke-width="12" opacity=".42" fill="none"/>'+
        '<ellipse rx="39" ry="15" cx="106" cy="79" fill="white" opacity=".92" transform="rotate(-36 106 79)"/>'+
        '<circle cx="62" cy="127" r="8" fill="white" opacity=".9"/>'+
        '<path d="M250 353 Q304 340 333 291" stroke="#e5fffc" stroke-linecap="round" opacity=".88" stroke-width="8" fill="none"/>';
    return '<g transform="scale('+w/400+')">'+parts+'</g>';
}
async function main(){
    const atlas={}, layers=[];
    let x=0,y=0,maxY=0;
    async function add(name,w,h,body){
        if(x+w>2048){y=maxY+6;x=0;}
        const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'">'+body+'</svg>';
        const input=await sharp(Buffer.from(svg)).png().toBuffer();
        layers.push({input,top:y,left:x});
        atlas[name]=[x,y,w,h];
        x+=w+6;maxY=Math.max(maxY,y+h);
    }
    await add('panel',924,1050,panel(924,1050));
    // Pack the remaining controls in a second column and then below it.
    maxY=0;
    for(const style of ['gold','sky','turquoise']) {
        await add('btn-'+style,980,240,capsule(980,240,style));
        y+=246;x=930;
    }
    x=930; y=738;
    for(const style of ['gold','sky','turquoise','slate','violet'])await add('orb-'+style,200,200,orb(200,style));
    x=0;y=1060;maxY=1060;
    await add('glass',420,420,bubble(420,'glass'));
    await add('shine',420,420,bubble(420,'shine'));
    const spark='<path d="M64 0 C73 52 76 56 128 64 C76 72 73 76 64 128 C55 76 52 72 0 64 C52 56 55 52 64 0" fill="#fff"/>';
    await add('spark',128,128,spark);
    const icons={
        play:'<path d="M42 25 Q32 20 32 35 V93 Q32 108 44 102 L104 72 Q116 64 104 56 Z" fill="#fff"/>',
        pause:'<rect x="28" y="21" width="27" height="86" rx="8" fill="#fff"/><rect x="74" y="21" width="27" height="86" rx="8" fill="#fff"/>',
        back:'<path d="M58 25 L18 64 L58 103 M23 64 H108" fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round" stroke-width="19"/>',
        close:'<path d="M30 30 L98 98 M30 98 L98 30" fill="none" stroke="#fff" stroke-linecap="round" stroke-width="19"/>',
        check:'<path d="M19 61 L52 94 L108 33" fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round" stroke-width="20"/>',
        plus:'<path d="M64 23 V105 M23 64 H105" fill="none" stroke="#fff" stroke-linecap="round" stroke-width="18"/>',
    };
    for(const [name,svg] of Object.entries(icons)) await add(name,128,128,svg);
    await add('glint',180,180,
        '<defs><linearGradient id="ray" x1="0" x2="1" y1="0" y2=".35">'+
        '<stop offset=".25" stop-color="white" stop-opacity="0"/><stop offset=".48" stop-color="white" stop-opacity=".58"/>'+
        '<stop offset=".64" stop-color="white" stop-opacity="0"/></linearGradient></defs>'+
        rect(180,180,0,0,0,'url(#ray)'));
    x=852; y=1250;
    const chevrons='M21 25 L64 56 L107 25 M21 73 L64 104 L107 73';
    await add('scroll',128,128,
        '<g stroke-linecap="round" stroke-linejoin="round" fill="none">'+
        '<path d="'+chevrons+'" transform="translate(0 5)" stroke="#00549c" stroke-width="25"/>'+
        '<path d="'+chevrons+'" stroke="white" stroke-width="20"/></g>');
    await add('trailDot',32,32,'<circle cx="16" cy="16" r="15" fill="white"/>');
    // Ocean dialogs share a beveled porthole frame and a folded satin banner.
    x=0;y=1488;
    const gold=grad('gold',['#fffec0','#ffb416','#fff096','#dd7208','#ffce46']);
    const bubbles=Array.from({length:26},(_,i)=>{
        const cx=i%2?34+i*17%58:350-i*17%58,cy=53+i*73%432,r=3+i*7%11;
        return '<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="#78eeff" fill-opacity=".08" stroke="#adfaff" stroke-opacity=".27"/>'+
            '<circle cx="'+(cx-r*.35)+'" cy="'+(cy-r*.45)+'" r="'+r*.21+'" fill="white" opacity=".42"/>';
    }).join('');
    await add('oceanPanel',384,548,
        '<defs>'+gold+grad('sea',['#11bde5','#0878c5','#07479b','#042565'])+
        grad('rim',['#99ffff','#05b8ff','#1255bd'])+'</defs>'+
        rect(376,543,4,4,49,'#001440',.65)+rect(376,535,4,3,49,'#001f56')+
        rect(370,527,7,6,46,'url(#rim)')+rect(356,512,14,11,40,'#042777')+
        rect(352,508,16,13,38,'url(#gold)')+rect(344,500,20,17,34,'url(#sea)')+
        '<path fill="#42faff" opacity=".13" d="M56 18 H112 L23 306 V124 Z M147 18 H172 L30 411 Z M219 18 H303 L64 397 Z"/>'+
        '<path fill="#1b9cdf" opacity=".22" d="M20 423 Q110 376 213 441 T364 411 V480 Q364 517 326 517 H58 Q20 517 20 480Z"/>'+bubbles);
    const ribbon='M102 24 Q480 -7 858 24 Q883 27 883 52 L883 153 Q883 182 858 179 Q480 147 102 179 Q77 182 77 153 L77 52 Q77 27 102 24Z';
    await add('banner',960,220,
        '<defs>'+gold+grad('satin',['#57f6ff','#088de6','#0458c7','#092e91'])+'</defs>'+
        '<path d="M11 69 L116 60 L149 213 L9 203 L47 138 Z M949 69 L844 60 L811 213 L951 203 L913 138 Z" fill="#0748aa" stroke="#ffb01c" stroke-width="8"/>'+
        '<path d="M78 168 L149 213 L139 150 M882 168 L811 213 L821 150" fill="#041e72"/>'+
        '<path d="'+ribbon+'" fill="url(#satin)" stroke="#032463" stroke-width="21"/>'+
        '<path d="'+ribbon+'" fill="none" stroke="url(#gold)" stroke-width="11"/>'+
        '<path d="M116 39 Q480 11 844 39" stroke="white" opacity=".66" stroke-width="5" fill="none"/>');
    await add('replay',128,128,'<path d="M31 38 A42 42 0 1 1 27 86" stroke="white" stroke-width="18" stroke-linecap="round" fill="none"/><path d="M10 15 Q10 8 18 14 L61 52 Q66 59 58 59 H16 Q10 59 10 54Z" fill="white"/>');
    await add('aura',384,384,'<defs><radialGradient id="light"><stop stop-color="white"/><stop offset=".42" stop-color="#fff5ac" stop-opacity=".55"/><stop offset="1" stop-color="#fff7ac" stop-opacity="0"/></radialGradient></defs>'+rect(384,384,0,0,0,'url(#light)'));
    // Two 4x stopwatch frames fit below the result banner.
    for(const alert of [false,true]){
        x=390;y=alert?1840:1714;
        const rim=alert?['#fff2bb','#ff774c','#ff273d','#ffa16c']:['#ecffff','#46faff','#139cea','#67ddff'];
        const face=alert?['#ff4a42','#d60d2b','#930028','#d61427']:['#1689cd','#005399','#032765','#075296'];
        await add(alert?'timerAlert':'timer',528,120,
            '<defs>'+grad('rim',rim)+grad('face',face)+'</defs>'+
            rect(520,110,4,9,55,'#001c4a',.55)+rect(522,112,3,2,56,alert?'#83122a':'#003269')+
            rect(514,104,7,6,52,'url(#rim)')+rect(500,90,14,13,45,'url(#face)')+
            rect(459,31,34,16,16,'white',.09)+rect(400,4,64,10,2,'white',.62)+
            '<path d="M473 19Q496 24 502 45" fill="none" stroke="white" stroke-linecap="round" stroke-width="6" opacity=".58"/>');
    }
    x=930;y=1714;
    const ticks=Array.from({length:12},(_,i)=>
        '<path d="M80 39V'+(i%3?44:49)+'" transform="rotate('+i*30+' 80 87)" stroke="#0a548c" stroke-width="'+(i%3?4:6)+'" stroke-linecap="round"/>').join('');
    await add('stopwatch',160,160,
        '<defs>'+gold+grad('dial',['#ffffff','#dcffff','#76dfff'])+'</defs>'+
        '<g fill="url(#gold)" stroke="#693110" stroke-width="4">'+
        '<rect x="69" y="12" width="22" height="22" rx="4"/><rect x="56" y="3" width="48" height="16" rx="5"/>'+
        '<rect x="120" y="25" width="26" height="19" rx="5" transform="rotate(43 133 35)"/>'+
        '<circle cx="80" cy="87" r="69"/></g>'+
        '<circle cx="80" cy="87" r="56" fill="url(#dial)" stroke="#9e480e" stroke-width="5"/>'+ticks+
        '<path d="M27 58 Q38 34 60 30" fill="none" stroke="white" stroke-width="6" stroke-linecap="round"/>'+
        '<path d="M80 87L59 70" stroke="#034277" stroke-width="12" stroke-linecap="round"/>');
    // Distant marine life, deliberately distinct from collectible item icons.
    // Two free rows above the banner, all profiles face left.
    x=1030;y=1250;
    const swimmer=(name,d)=>add('swim-'+name,224,112,d.split(' M').map((part,i)=>
        '<path fill="white" d="'+(i?'M':'')+part+'"/>').join(''));
    await swimmer('fish','M5 56Q24 32 52 27L79 7Q114 9 137 30L172 48Q194 29 217 23Q201 55 217 90Q194 84 172 64L137 82Q121 104 96 102L86 87Q32 86 5 56Z');
    await swimmer('whale','M4 54C13 34 47 24 96 35Q122 41 140 38L148 31L149 39Q178 46 197 26Q173 21 171 6Q192 7 200 17Q208 6 221 5Q219 23 203 29Q176 66 117 71L86 77Q35 86 13 69Z M67 64Q82 91 131 103Q106 76 89 60Z');
    await swimmer('dolphin','M4 59Q4 54 28 51Q40 31 79 31Q92 14 112 13Q102 27 106 34Q146 42 188 76Q205 65 220 70L197 81Q206 95 201 104Q190 98 184 82Q143 59 99 59Q86 61 74 66Q47 75 28 61Q7 64 4 59Z M61 57Q68 82 96 88L80 57Z');
    await swimmer('shark','M4 56Q23 39 79 37Q87 18 105 5L110 38L157 49L166 42L168 50L185 53L217 12L201 60L211 93L185 61L116 69L128 100L84 71L38 68Z');
    x=1030;y=1368;
    await swimmer('turtle','M8 53Q8 31 39 39L57 47C92 6 154 12 183 57L210 72L175 70L197 88Q172 89 153 72Q117 81 70 68L46 58Q18 67 8 53Z M83 57Q77 90 40 104Q39 81 61 60Z M69 54Q31 14 55 9L90 41Z');
    await swimmer('ray','M5 54L26 49Q41 35 65 39Q100 36 127 6Q127 32 107 49L218 60L218 62L107 56Q111 86 79 107Q83 81 41 65L27 57L11 62L19 55Z');
    x=1100;y=1714;
    await add('swim-jelly',108,148,'<path d="M5 57C0 -10 107 -10 103 57Q88 73 70 60Q55 74 38 60Q20 73 5 57Z" fill="white"/>'+
        '<path d="M19 54C40 86 1 98 25 123M41 54C58 92 20 97 48 143M63 54C89 84 42 96 68 131M85 54C109 79 70 94 93 114" fill="none" stroke="white" stroke-width="5" stroke-linecap="round"/>');
    await add('kelp',96,176,'<path fill="white" d="M43 176C53 102 6 75 31 3C34 72 69 83 52 176Z M48 176Q50 132 18 121Q2 112 4 84Q10 96 29 101Q54 104 48 176Z M51 163Q50 106 70 90Q94 64 82 37Q83 56 60 73Q38 96 51 163Z M49 176Q55 128 90 120L71 146L56 176Z"/>');
    await add('mist',160,160,'<defs><radialGradient id="veil"><stop stop-color="white"/><stop offset=".62" stop-color="white" stop-opacity=".85"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient></defs>'+rect(160,160,0,0,0,'url(#veil)'));
    if(maxY>2048)throw Error('Control sheet overflow');
    const dest=path.join(root,'game','assets');
    await sharp({create:{width:2048,height:maxY,channels:4,background:'#00000000'}})
        .composite(layers).png({compressionLevel:9}).toFile(path.join(dest,'sprites','controls.png'));
    fs.writeFileSync(path.join(dest,'scripts','Controls.ts'),
        '// Generated by tools/skin.cjs\nexport const controls: Record<string, number[]> = '+JSON.stringify(atlas,null,2)+';\n');
}
main().catch(e=>{console.error(e);process.exitCode=1;});

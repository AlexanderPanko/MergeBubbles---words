// After npm test and tests/web_scenery.py, build an entirely offline art review.
const fs = require('node:fs');
const path = require('node:path');
const {itinerary} = require('../.work/test/core/Voyages');
const root = path.join(__dirname,'..');
const shots = path.join(root,'.work',process.env.OCEAN_SHOTS || 'shots');
const data = file => 'data:image/'+(file.endsWith('.jpg')?'jpeg':'png')+';base64,'+fs.readFileSync(file,'base64');
const pages = itinerary.map(({name,art},i)=>({
    name, range:(i*10+1)+'–'+(i*10+10),
    images:[
        data(path.join(root,'game/assets/sprites',art+'.jpg')),
        data(path.join(shots,'map-'+art.slice(-2)+'.png')),
        data(path.join(shots,'play-'+String(i*10+5).padStart(3,'0')+'.png')),
        data(path.join(shots,'play-'+String(i*10+10).padStart(3,'0')+'.png'))
    ]
}));
const gallery = `<!doctype html>
<html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Море находок · Океан</title>
<style>
*{box-sizing:border-box}
body{margin:0 auto;padding:24px clamp(14px,4vw,60px);max-width:1450px;background:#06182c;color:white;font:16px/1.35 "Segoe UI",sans-serif}
header,nav,footer{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
h1{font-size:clamp(23px,3vw,36px);margin:0;letter-spacing:-.03em}
small{font-size:13px;font-weight:700;color:#7feee3}
nav{gap:4px;padding:4px;border-radius:26px;background:#102f4d}
button{cursor:pointer;border:none;background:none;color:inherit;font:inherit;padding:0}
nav button,footer button{border-radius:24px;padding:9px 16px;font-weight:600}
button[aria-pressed=true],footer button{background:#8af1e3;color:#002447}
button:focus-visible{outline:3px solid #ffc144;outline-offset:3px}
main{display:grid;grid-template-columns:repeat(5,1fr);gap:25px 16px;margin:26px 0}
main button{min-width:0;text-align:left;align-self:start;font-weight:600}
main img{width:100%;display:block;border-radius:15px;margin-bottom:8px;outline:1px solid #ffffff24}
main button:hover img{outline:2px solid #8af1e3}
main small{display:block;margin-bottom:2px}
dialog{background:#06182c;border:1px solid #426881;color:white;border-radius:18px;padding:12px;max-width:96vw}
dialog::backdrop{background:#000c}
dialog img{max-height:76vh;max-width:85vw;display:block;margin:auto;border-radius:10px}
footer{margin-top:10px;justify-content:center;gap:10px}
footer button{padding:7px 12px}
@media(max-width:950px){main{grid-template-columns:repeat(3,1fr)}}
@media(max-width:600px){main{grid-template-columns:repeat(2,1fr);gap:18px 10px}body{font-size:14px}nav button{padding:8px 10px}}
</style>
<header><div><small>МОРЕ НАХОДОК</small><h1>Океан</h1></div>
<nav aria-label="Режим просмотра"><button>Фоны</button><button>Карта</button><button>В игре</button><button>Финалы</button></nav></header>
<main></main>
<dialog aria-label="Увеличенное изображение"><img alt=""><footer><button aria-label="Назад">←</button><b></b><button aria-label="Вперёд">→</button><button>Закрыть</button></footer></dialog>
<script>
const pages=${JSON.stringify(pages)};
const tabs=document.querySelectorAll('nav button'),grid=document.querySelector('main'),dialog=document.querySelector('dialog');
let mode=0,index=0;
const caption=i=>pages[i].name+' · '+(mode<2?pages[i].range:i*10+(mode===2?5:10));
function openPage(i){
    index=(i+pages.length)%pages.length;
    const img=dialog.querySelector('img');
    img.src=pages[index].images[mode];
    img.alt=dialog.querySelector('b').textContent=caption(index);
    if(!dialog.open)dialog.showModal();
}
function show(m){
    mode=m;
    tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(m===i)));
    grid.replaceChildren(...pages.map(({name,range,images},i)=>{
        const button=document.createElement('button'),img=new Image(),label=document.createElement('small');
        img.src=images[m];img.alt='';
        label.textContent=m<2?'Уровни '+range:'Уровень '+(i*10+(m===2?5:10));
        button.append(img,label,name);
        button.onclick=()=>openPage(i);
        return button;
    }));
}
tabs.forEach((b,i)=>b.onclick=()=>show(i));
const [prev,next,closeButton]=dialog.querySelectorAll('button');
prev.onclick=()=>openPage(index-1);
next.onclick=()=>openPage(index+1);
closeButton.onclick=()=>dialog.close();
dialog.onkeydown=e=>{
    if(e.key==='ArrowRight')next.click();
    if(e.key==='ArrowLeft')prev.click();
};
show(0);
</script></html>`;
fs.writeFileSync(path.join(root,'dist','OceanGallery.html'),gallery);

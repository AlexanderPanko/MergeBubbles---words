// Optional, offline visual recognition test. Independent of game saves or the APK.
const fs=require('node:fs');
const path=require('node:path');
const sharp=require('sharp');
const {items}=require('../.work/test/core/Ocean');
const root=path.join(__dirname,'..');
const order=['crab','snorkel','liner','mask','sailboat','octopus','boat','fins','dolphin'];
for(const name of Object.keys(items))if(!order.includes(name))order.push(name);
async function run(){
    const cards=[];
    for(const id of order) {
        const image=await sharp(path.join(root,'art/items',id+'.png')).resize(245,245,{fit:'contain',background:'#00000000'}).png().toBuffer();
        cards.push([items[id],image.toString('base64')]);
    }
    const font=fs.readFileSync(path.join(root,'game/assets/fonts/Nunito800.ttf')).toString('base64');
    const page=fs.readFileSync(path.join(root,'tools/cards-template.html'),'utf8');
    const license=fs.readFileSync(path.join(root,'licenses/Nunito-OFL.txt'),'utf8').replaceAll('&','&amp;').replaceAll('<','&lt;');
    const output=page.replace('%%CARDS%%',()=>JSON.stringify(cards)).replace('%%FONT%%',font).replace('%%OFL%%',()=>license);
    fs.writeFileSync(path.join(root,'docs/cards.html'),output);
    console.log(cards.length,'cards,',Buffer.byteLength(output),'bytes');
}
run().catch(e=>{console.error(e);process.exitCode=1;});

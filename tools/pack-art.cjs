// Deterministic asset import. Preserve alpha and pad each region so linear filtering
// in the native renderer cannot sample a neighbouring object.
const sharp = require('sharp');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const src = path.join(root,'art','source');
const individual = path.join(root,'art','items');
const extract = process.argv.includes('--extract');
const decoration = new Set(['shellClosed','shellOpen','trophy','fish','star','bulb','gear','lock','chest','wave']);
const dst = path.join(root,'game','assets','sprites');
const cells = {
    a: 'crab dolphin octopus boat sailboat liner snorkel fins mask',
    b: 'bucket spade mold umbrella hat glasses turtle shellClosed shellOpen',
    c: 'gull pelican penguin puffin rod hook float net anchor',
    d: 'wheel sail clownfish butterfly puffer coins crown ruby starfish',
    e: 'cup scope submarine shark whale seal walrus trophy fish',
    ui: 'pearl star bulb chart gear lock compass chest wave',
};
const extra='rim lens trunk key treasure dial needle setting sapphire diadem hull periscope velvet jewel pearlLoose chain chartA chartB';
const sheet = [...Object.values(cells),extra].join(' ').split(' ');
// Keep both textures below 2048 px without resampling the original collectibles.
const voyages = {
    treats: 'cone scoop iceCream coconut straw drink watermelon pineapple sunscreen',
    rescue: 'ringFloat rope lifebuoy vest whistle flare staves hoops barrel',
    photo: 'cameraBody objective camera tripod flash film crate sack container',
    workshop: 'pole reel keel mast pail handle frame shades tank',
    wildlife: 'shrimp lobster hermit squid nautilus snail jellyfish seahorse ray',
    games: 'flatBall pump ball deck skeg surfboard disc paddles rake',
};
const voyageSheet = Object.values(voyages).join(' ').split(' ');
const environments = Array.from({length:10},(_,i)=>'sea'+String(i+1).padStart(2,'0'));
async function backdrops(){
    for(const name of environments) {
        await sharp(path.join(src,name+'.png')).resize({width:900,height:1900,fit:'inside',withoutEnlargement:true})
            .jpeg({quality:90,mozjpeg:true}).toFile(path.join(dst,name+'.jpg'));
    }
}
const size = 224, cols = 8, rows = Math.ceil(sheet.length/cols);
function between(start,end,at) { return Math.min(end,Math.max(start,at)); }
function cut(counts, scale) {
    // Look for gutters within a short distance of each nominal third.
    const positions = [0];
    for (let n=1;n<3;n++) {
        const center = Math.round(counts.length*n/3);
        let best=Infinity, x=center;
        for(let i=center-scale;i<=center+scale;i++) {
            const cost = counts[i-1]+counts[i]+counts[i+1]+Math.abs(i-center)*0.0001;
            if(cost<best) { best=cost; x=i; }
        }
        positions.push(x);
    }
    return [...positions,counts.length];
}
async function split(name,ids,parts,layout=sheet) {
    const {data,info} = await sharp(path.join(src,name+'.png')).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const {width:w,height:h}=info;
    const alpha = (x,y) => data[(y*w+x)*4+3];
    const yCounts=Array(h).fill(0);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++) if(alpha(x,y)>120) yCounts[y]++;
    const ys=cut(yCounts,Math.floor(h/24));
    for(let j=0;j<3;j++) {
        const xCounts=Array(w).fill(0);
        for(let y=ys[j];y<ys[j+1];y++) for(let x=0;x<w;x++) if(alpha(x,y)>120) xCounts[x]++;
        const xs=cut(xCounts,Math.floor(w/24));
        for(let i=0;i<3;i++) {
            const key=ids[3*j+i];
            let l=w,r=0,t=h,b=0;
            for(let y=ys[j];y<ys[j+1];y++)for(let x=xs[i];x<xs[i+1];x++) if(alpha(x,y)>125) {
                l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
            }
            if(r-l<60 || b-t<60) throw Error('Missing sprite '+key);
            const left=between(xs[i],xs[i+1],l-3),top=between(ys[j],ys[j+1],t-3);
            const width=Math.min(xs[i+1],r+4)-left,height=Math.min(ys[j+1],b+4)-top;
            const crop=sharp(data,{raw: {width:w,height:h,channels:4}}).extract({left,top,width,height});
            const file=path.join(individual,key+'.png');
            if(extract && !decoration.has(key) && !fs.existsSync(file))await crop.clone().png().toFile(file);
            // Edited single-item art takes precedence over the original contact sheet.
            const source=!decoration.has(key) && fs.existsSync(file) ? sharp(file) : crop;
            const input=await source.resize(size-12,size-12,{fit:'contain',background:'#00000000'}).png().toBuffer();
            const p=layout.indexOf(key);
            parts.push({input,top:Math.floor(p/cols)*size+6,left:p%cols*size+6});
            if(key==='crab') await icon(input);
        }
    }
}
async function icon(crab) {
    const base=Buffer.from(`<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg"><defs>
    <linearGradient id="o" x1="0" x2="0.35" y1="0" y2="1"><stop stop-color="#0affec"/><stop offset="0.5" stop-color="#0098ef"/><stop offset="1" stop-color="#0744b0"/></linearGradient>
    </defs><rect x="4" y="4" width="504" height="504" rx="118" fill="url(#o)" stroke="#b6ffff" stroke-width="8"/></svg>`);
    const bubble=await sharp(path.join(dst,'myc5-bubble.png')).resize(506).png().toBuffer();
    const hero=await sharp(crab).resize(434).png().toBuffer();
    const icon=await sharp(base).composite([{input:bubble,top:3,left:3},{input:hero,top:48,left:39}]).png().toBuffer();
    fs.writeFileSync(path.join(root,'art','icon.png'),icon);
    for(const [suffix,px] of Object.entries({mdpi:48,hdpi:72,xhdpi:96,xxhdpi:144,xxxhdpi:192})) {
        const dir=path.join(root,'android','res','mipmap-'+suffix);
        fs.mkdirSync(dir,{recursive:true});
        await sharp(icon).resize(px).toFile(path.join(dir,'ic_launcher.png'));
    }
}
async function main() {
    fs.mkdirSync(dst,{recursive:true});
    fs.mkdirSync(individual,{recursive:true});
    fs.mkdirSync(path.join(root,'.work'),{recursive:true});
    const all=[...sheet,...voyageSheet];
    if(new Set(all).size!==all.length) throw Error('Duplicate sprite');
    const additions=[];
    for (const [name,names] of Object.entries(voyages)) {
        await split(name,names.split(' '),additions,voyageSheet);
    }
    const voyageAtlas=path.join(dst,'voyages.png');
    await sharp({create:{width:cols*size,height:Math.ceil(voyageSheet.length/cols)*size,channels:4,background:'#00000000'}})
        .composite(additions).png({compressionLevel:9}).toFile(voyageAtlas);
    await sharp(voyageAtlas).resize(1024).flatten({background:'#0277c0'}).toFile(path.join(root,'.work','voyages-check.png'));
    const list=rows=>rows.map(s=>'    '+JSON.stringify(s).replaceAll('"',"'")+',').join('\n');
    fs.writeFileSync(path.join(root,'game','assets','scripts','Sprites.ts'),
        '// Generated by tools/pack-art.cjs\nexport const sheet = [\n'+list([...Object.values(cells),extra])+
        "\n].join(' ').split(' ');\nexport const voyageSheet = [\n"+list(Object.values(voyages))+
        "\n].join(' ').split(' ');\nexport const CELL = "+size+";\nexport const COLUMNS = "+cols+";\n");
    if(process.argv.includes('--voyages-only'))return;
    const parts=[];
    for(const [name,names] of Object.entries(cells)) {
        await split(name,names.split(' '),parts);
    }
    const namesExtra=extra.split(' ');
    const source=path.join(src,'merge.png');
    const xs=[0,316,625,943,1254],ys=[0,312,636,923,1254];
    for(const [i,name] of namesExtra.entries()){
        const col=i%4,row=Math.floor(i/4);
        const file=path.join(individual,name+'.png');
        if(name==='chain'){
            const pos=sheet.indexOf(name);
            parts.push({input:path.join(root,'art','chain.svg'),top:Math.floor(pos/cols)*size+6,left:pos%cols*size+6});
            continue;
        }
        if(i<16){
            const crop=sharp(source).extract({left:xs[col],top:ys[row],width:xs[col+1]-xs[col],height:ys[row+1]-ys[row]});
            const data=await crop.raw().toBuffer({resolveWithObject:true});
            const {width,height}=data.info;
            for(let k=3;k<data.data.length;k+=4) if(data.data[k]<35)data.data[k]=0;
            const png=await sharp(data.data,{raw:{width,height,channels:4}}).png().toBuffer();
            await sharp(png).trim({threshold:15}).toFile(file);
        }else{
            const map=path.join(individual,'chart.png');
            const {width:w,height:h}=await sharp(map).metadata();
            const side=i===16?0:100;
            const mask=Buffer.from(`<svg width="${w}" height="${h}" viewBox="0 0 100 100" preserveAspectRatio="none"><path fill="white" d="M37 0L42 18 38 29 54 42 48 53 65 65 61 74 75 100 H${side} V0Z"/></svg>`);
            const cut=await sharp(map).composite([{input:mask,blend:'dest-in'}]).png().toBuffer();
            await sharp(cut).trim({threshold:15}).toFile(file);
        }
        const pos=sheet.indexOf(name);
        parts.push({input:await sharp(file).resize(size-12,size-12,{fit:'contain',background:'#00000000'}).png().toBuffer(),top:Math.floor(pos/cols)*size+6,left:pos%cols*size+6});
    }
    const atlas=path.join(dst,'ocean-atlas.png');
    await sharp({create:{width:cols*size,height:rows*size,channels:4,background:'#00000000'}})
        .composite(parts).png({compressionLevel:9}).toFile(atlas);
    await sharp(atlas).resize(1024).flatten({background:'#0277c0'}).toFile(path.join(root,'.work','atlas-check.png'));
    if(process.argv.includes('--atlas-only')) return;
    await backdrops();
    for (const [name,px] of [['hero',860],['logo',1024]]) {
        const file=path.join(src,name+'.png');
        if(fs.existsSync(file)) await sharp(file).trim({threshold:15}).resize({width:px,withoutEnlargement:true})
            .png({compressionLevel:9}).toFile(path.join(dst,name+'.png'));
    }
    console.log(parts.length,'sprites, atlas',cols*size,'x',rows*size);
}
(process.argv.includes('--backdrops-only') ? backdrops() : main()).catch(e=>{console.error(e);process.exitCode=1;});

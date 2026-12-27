const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const sharp=require('sharp');
const {items,ocean}=require('../.work/test/core/Ocean');
const {sheet,voyageSheet,CELL,COLUMNS}=require('../.work/test/Sprites');
const {frameNames}=require('../.work/test/FrameNames');
const {controls}=require('../.work/test/Controls');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const json=f=>JSON.parse(read(f));
const asset=f=>path.join(root,'game/assets',f);
const meta=f=>json('game/assets/'+f+'.meta');
test('the only playable scene has a complete set of referenced sprites, fonts and sounds',()=>{
    const scene='scene.scene';
    assert.deepEqual(fs.readdirSync(asset('')).filter(name=>name.endsWith('.scene')),[scene]);
    for(const target of ['android','web']) {
        const exportJob=json('tools/build-'+target+'.json');
        assert.equal(exportJob.startScene,meta(scene).uuid);
        assert.deepEqual(exportJob.scenes,[{url:'db://assets/scene.scene',uuid:meta(scene).uuid}]);
    }
    const comp=json('game/assets/'+scene).find(t=>t.__type__==='34797OAtcdI0asDsGHR/nuL');
    assert.ok(comp);
    assert.equal(frameNames.length,17);
    const names={bubble:'myc5-bubble',glove:'myc5-glove',atlas:'ocean-atlas'};
    const backgrounds=new Set(ocean.map(l=>l.place.art));
    assert.deepEqual(frameNames.filter(key=>backgrounds.has(key)),[...backgrounds]);
    const frames=frameNames.map(key=>'sprites/'+(names[key]||key)+(backgrounds.has(key)?'.jpg':'.png'));
    for (const [refs,files,sub] of [
        [comp.frames,frames,'f9941'],[comp.fonts,['fonts/Nunito1000.ttf','fonts/Nunito800.ttf']],
        [comp.sounds,['bubbleGrab','bubble','fail','success','win','CLICK'].map(id=>'audio/'+id+'.mp3')]
    ]) {
        assert.equal(refs.length,files.length);
        for (const [i,file] of files.entries()) {
            assert.ok(fs.statSync(asset(file)).size>500,file);
            assert.equal(refs[i].__uuid__,sub?meta(file).subMetas[sub].uuid:meta(file).uuid,file);
        }
    }
});
test('all ten portraits are unique and have matching Cocos dimensions',async()=>{
    const images=new Set();
    for(const place of new Set(ocean.map(l=>l.place))){
        const file='sprites/'+place.art+'.jpg';
        const {width,height}=await sharp(asset(file)).metadata();
        const sprite=meta(file).subMetas.f9941.userData;
        assert.deepEqual([width,height],[sprite.width,sprite.height]);
        assert.ok(width>=720 && height<=2048 && height/width>=1.8,file);
        images.add(fs.readFileSync(asset(file),'base64'));
        assert.ok(controls['swim-'+place.visitor]);
    }
    assert.equal(images.size,10);
});
test('each of the transparent originals has an occupied atlas cell, icons fit the buttons sheet',async()=>{
    const all=sheet.concat(voyageSheet);
    assert.equal(new Set(all).size,all.length);
    const ids=Object.keys(items);
    const originals=path.join(root,'art/items');
    assert.deepEqual(fs.readdirSync(originals).sort(),ids.map(n=>n+'.png').sort());
    for(const name of ids) {
        const original=await sharp(path.join(originals,name+'.png')).metadata();
        assert.ok(original.hasAlpha && original.width>=60 && original.height>=60,name);
        assert.ok(all.includes(name),name);
    }
    for (const [file,names] of [['ocean-atlas',sheet],['voyages',voyageSheet]]) {
        const {info,data}=await sharp(asset('sprites/'+file+'.png')).raw().toBuffer({resolveWithObject:true});
        assert.equal(info.width,COLUMNS*CELL);
        assert.equal(info.height,Math.ceil(names.length/COLUMNS)*CELL);
        assert.ok(Math.max(info.width,info.height)<=2048);
        assert.equal(info.channels,4);
        for(const [i,name] of names.entries()){
            const l=(i%COLUMNS)*CELL,t=Math.floor(i/COLUMNS)*CELL;
            let opaque=0;
            for(let y=t;y<t+CELL;y++)for(let x=l;x<l+CELL;x++) {
                const alpha=data[(y*info.width+x)*4+3];
                if(alpha>127)opaque++;
                if(y===t||x===l||x===l+CELL-1||y===t+CELL-1)assert.equal(alpha,0,name);
            }
            assert.ok(opaque>CELL*CELL*.06,name);
        }
    }
    const skin=await sharp(asset('sprites/controls.png')).metadata();
    for(const [key,[x,y,w,h]] of Object.entries(controls)){
        assert.ok(x>=0 && y>=0 && w>0 && h>0 && x+w<=skin.width && y+h<=skin.height,key);
        for(const [other,[u,v,a,b]] of Object.entries(controls)){
            if(key<other)assert.ok(x+w<=u || u+a<=x || y+h<=v || v+b<=y,key+' overlaps '+other);
        }
    }
});
test('the test app has a single portrait activity and no network, store or ad entry points in game code',()=>{
    const manifest=read('android/AndroidManifest.xml');
    assert.match(manifest,/android:screenOrientation="portrait"/);
    assert.equal((manifest.match(/<activity\b/g)||[]).length,1);
    assert.deepEqual([...manifest.matchAll(/uses-permission android:name="([^"]+)"/g)].map(m=>m[1]),
        ['android.permission.VIBRATE']);
    const scripts=fs.readdirSync(asset('scripts'),{recursive:true}).filter(p=>p.endsWith('.ts'));
    for (const file of scripts)
        assert.doesNotMatch(read('game/assets/scripts/'+file),/superHtml|Play Now|openURL|window\.open|https?:\/\/|XMLHttpRequest|navigator\.sendBeacon/i);
});

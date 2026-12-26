const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const sharp=require('sharp');
const {items,ocean}=require('../.work/test/core/Ocean');
const {sheet,CELL,COLUMNS}=require('../.work/test/Sprites');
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
    assert.equal(frameNames.length,12);
    const names={bubble:'myc5-bubble',glove:'myc5-glove',atlas:'ocean-atlas'};
    const backgrounds=new Set([...ocean.map(l=>l.place),'map']);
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
test('each of the 44 transparent originals has an occupied atlas cell, icons fit the buttons sheet',async()=>{
    assert.equal(new Set(sheet).size,sheet.length);
    const ids=Object.keys(items);
    const originals=path.join(root,'art/items');
    assert.deepEqual(fs.readdirSync(originals).sort(),ids.map(n=>n+'.png').sort());
    const atlas=await sharp(asset('sprites/ocean-atlas.png')).raw().toBuffer({resolveWithObject:true});
    const {info,data}=atlas;
    assert.equal(info.width,COLUMNS*CELL);
    assert.equal(info.height,Math.ceil(sheet.length/COLUMNS)*CELL);
    assert.equal(info.channels,4);
    for(const name of ids) {
        const original=await sharp(path.join(originals,name+'.png')).metadata();
        assert.ok(original.hasAlpha && original.width>=60 && original.height>=60,name);
        assert.ok(sheet.includes(name),name);
    }
    for(const [i,name] of sheet.entries()){
        const l=(i%COLUMNS)*CELL,t=Math.floor(i/COLUMNS)*CELL;
        let opaque=0;
        for(let y=t;y<t+CELL;y++)for(let x=l;x<l+CELL;x++) {
            const alpha=data[(y*info.width+x)*4+3];
            if(alpha>127)opaque++;
            if(y===t||x===l||x===l+CELL-1||y===t+CELL-1)assert.equal(alpha,0,name);
        }
        assert.ok(opaque>CELL*CELL*.06,name);
    }
    const skin=await sharp(asset('sprites/controls.png')).metadata();
    for(const [key,[x,y,w,h]] of Object.entries(controls))
        assert.ok(x>=0 && y>=0 && w>0 && h>0 && x+w<=skin.width && y+h<=skin.height,key);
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

// Make a portable Cocos preview from our own web-mobile export. No server, ad runtime or CDN.
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const web=path.join(root,'game/build/web-mobile');
const output=path.resolve(process.argv[2] || path.join(root,'.work/OceanFinds.html'));
const read = file=>fs.readFileSync(path.join(web,file),'utf8');
const inline = source=>source.replace(/<\/script/gi,'<\\/script');
const types={png:'image/png',jpg:'image/jpeg',js:'text/javascript',json:'application/json',mp3:'audio/mpeg',
    ttf:'font/ttf',bin:'application/octet-stream'};
const skip=['index.html','style.css','src/polyfills.bundle.js','src/import-map.json','src/system.bundle.js'];
const files={};
function visit(dir) {
    for(const entry of fs.readdirSync(dir,{withFileTypes:true})) {
        const name = path.join(dir,entry.name);
        if(entry.isDirectory()) {visit(name);continue;}
        const key=path.relative(web,name).replaceAll('\\','/');
        if(skip.includes(key))continue;
        if(!entry.isFile() || !types[key.split('.').pop()])throw Error('Unknown preview file: '+key);
        let content=fs.readFileSync(name);
        if(key==='cocos-js/cc.js'){
            // Chromium emits non-cancelable touchcancel events. The 3.8.8 web
            // adapter still calls preventDefault. Keep the listener and guard its call.
            const js=content.toString('utf8').replace(
                /(\w+)\.target===(\w+\._ccprivate\$_canvas)&&\1\.preventDefault\(\)/g,
                '$1.target===$2&&$1.cancelable&&$1.preventDefault()');
            content=Buffer.from(js);
        }
        files[key]=content.toString('base64');
    }
}
visit(web);
function localFiles(encoded, types) {
    const prefix=new URL('.',document.baseURI).href;
    const cache=new Map();
    function local(uri) {
        if(typeof uri!=='string' || /^(blob:|data:)/.test(uri))return uri;
        const url=new URL(uri,document.baseURI).href;
        if(!url.startsWith(prefix))return uri;
        const key=decodeURIComponent(url.slice(prefix.length).split(/[?#]/)[0]);
        if(cache.has(key))return cache.get(key);
        if(!Object.hasOwn(encoded,key))return uri;
        const bytes=Uint8Array.from(atob(encoded[key]),c=>c.charCodeAt(0));
        const address=URL.createObjectURL(new Blob([bytes],{type:types[key.split('.').pop()]}));
        cache.set(key,address);
        delete encoded[key];
        return address;
    }
    const open=XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open=function(method,url,...args) {
        return open.call(this,method,local(url),...args);
    };
    const download=window.fetch;
    window.fetch=function(url,options) {return download.call(this,local(url),options);};
    for (const ctor of [HTMLImageElement,HTMLScriptElement,HTMLMediaElement]) {
        const prop=Object.getOwnPropertyDescriptor(ctor.prototype,'src');
        Object.defineProperty(ctor.prototype,'src',{...prop,set(src){prop.set.call(this,local(src));}});
    }
    // Cocos 3.8 registers TTF assets by setting the text of a new style element.
    const text=Object.getOwnPropertyDescriptor(Node.prototype,'textContent');
    Object.defineProperty(HTMLStyleElement.prototype,'textContent',{...text,set(css) {
        if(typeof css==='string' && css.includes('@font-face'))
            css=css.replace(/url\((["']?)(.*?)\1\)/gi,(_,q,url)=>'url("'+local(url)+'")');
        text.set.call(this,css);
    }});
}
const imports = JSON.parse(read('src/import-map.json'));
for (const name in imports.imports) imports.imports[name]='./'+path.posix.normalize('src/'+imports.imports[name]);
const head='<!doctype html><html lang="ru"><head><meta charset="utf-8">'+
    '<title>Море находок · Океан</title>'+
    '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src \x27none\x27; script-src \x27unsafe-inline\x27 \x27unsafe-eval\x27 blob:; style-src \x27unsafe-inline\x27; img-src blob: data:; media-src blob:; font-src blob: data:; connect-src blob: data:; worker-src blob:">'+
    '<style>'+read('style.css')+'\nbody{background:#06385e;overflow:hidden;touch-action:none}'+
    '#notice{position:fixed;inset:0;display:grid;place-items:center;pointer-events:none;color:white;font:700 20px system-ui}'+
    '</style></head>';
const body=read('index.html').split('<body>')[1].split('<!-- Polyfills bundle. -->')[0];
if(!body.includes('GameCanvas'))throw Error('Unexpected web template');
const boot='('+localFiles.toString()+')('+JSON.stringify(files)+','+JSON.stringify(types)+');';
const notices=fs.readdirSync(path.join(root,'licenses')).filter(n=>n.endsWith('.txt'))
    .map(name=>fs.readFileSync(path.join(root,'licenses',name),'utf8')).join('\n\n')
    .replaceAll('&','&amp;').replaceAll('<','&lt;');
const doc=[head,'<body>',body,'<div id="notice">Загрузка…</div>',
    '<pre hidden>'+notices+'</pre>',
    '<script>'+inline(boot)+'</script>',
    ...[skip[2],skip[4]].map(name=>'<script>'+inline(read(name))+'</script>'),
    '<script type="systemjs-importmap">'+JSON.stringify(imports)+'</script>',
    '<script>const notice=document.querySelector("#notice");',
    'const ready=setInterval(()=>{if(window.cc?.director?.getScene()?.getChildByName("Canvas")?.getComponent("BubbleMatch")?.ui){clearInterval(ready);notice.remove()}},80);',
    'setTimeout(()=>{if(notice.isConnected)notice.textContent="Не удалось загрузить игру. Откройте файл в Chrome или Edge с WebGL."},35000);',
    'System.import("./index.js").catch(console.error);</script></body></html>'].join('\n');
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,doc);
console.log(output,Buffer.byteLength(doc),'bytes',Object.keys(files).length,'local files');

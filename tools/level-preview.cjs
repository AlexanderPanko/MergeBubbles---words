// Optional tester for the standalone HTML. Real campaign saves are never used.
const fs = require('node:fs');
const path = require('node:path');
const { ocean, items, moves } = require('../.work/test/core/Ocean');
const { boardKeys, proposedHint } = require('../.work/test/core/Rules');
const { SaveGame } = require('../.work/test/core/Storage');
const root = path.join(__dirname, '..');
const slots = {};
const save = new SaveGame({
    getItem: key => slots[key] ?? null,
    setItem: (key, value) => { slots[key] = value; }
});

// Each button gets its own, valid snapshot at the start of the selected level.
const levels = ocean.map(l => {
    const snapshot = { ...slots };
    save.apply({ type:'start', level:l.id });
    while (save.state.attempt) {
        const a = save.state.attempt;
        const pair = proposedHint(l, a, boardKeys(l, a));
        if (!pair || !save.apply({ type:'match', pair, positions:{} })) throw Error('Stuck on '+l.id);
    }
    save.apply({ type:'dismiss' });
    return {
        name: l.name, seconds: l.targetSeconds, actions: moves(l).length + l.recipes.length,
        hidden: l.groups.filter(g=>g.hidden).length, reserve: l.reserve.length,
        shells: l.shells.length, doubles: l.doubleShells.length,
        recipes: l.recipes.map(r => [items[r.parts[0]], items[r.parts[1]], items[r.result]]),
        snapshot
    };
});

const read = file => fs.readFileSync(path.join(root,file),'utf8');
const encode = data => JSON.stringify(data).replaceAll('<','\\u003c');
const font = fs.readFileSync(path.join(root,'game/assets/fonts/Nunito800.ttf')).toString('base64');
const icon = fs.readFileSync(path.join(root,'art/items/starfish.png')).toString('base64');
const latest=fs.globSync('dist/*/Offline/b*/*.html',{cwd:root})
    .sort((a,b)=>Number(path.basename(path.dirname(b)).slice(1))-Number(path.basename(path.dirname(a)).slice(1)))[0];
const html = read('tools/level-preview.html')
    .replace('%%FONT%%', () => font)
    .replace('%%ICON%%', () => icon)
    .replace('%%LEVELS%%', () => encode(levels))
    .replace('%%GAME%%', () => encode(read(latest || 'dist/OceanFinds.html')));
const out = path.join(root,'.work/OceanLevels.html');
fs.writeFileSync(out,html);
console.log(levels.length,'boards in',out,Buffer.byteLength(html),'bytes');

const ts = require('typescript');
const path = require('node:path');
const fs = require('node:fs');
const root=path.resolve(__dirname,'..');
const base=path.join(root,'game');
const engine=process.env.COCOS_ENGINE || 'C:/ProgramData/cocos/editors/Creator/3.8.8/resources/resources/3d/engine';
const editor=path.join(base,'temp/declarations');
const declarations=fs.existsSync(path.join(editor,'cc.d.ts')) ? [path.join(editor,'cc.d.ts'),path.join(editor,'cc.env.d.ts')] :
    [path.join(engine,'bin/.declarations/cc.d.ts')];
const list=ts.sys.readDirectory(path.join(base,'assets/scripts'),['.ts']);
const options={strict:true,target:ts.ScriptTarget.ES2017,module:ts.ModuleKind.ES2015,moduleResolution:ts.ModuleResolutionKind.Node10,
 experimentalDecorators:true,isolatedModules:true,skipLibCheck:true,noEmit:true,types:[]};
const program=ts.createProgram([...list,...declarations],options);
const errors=ts.getPreEmitDiagnostics(program);
if(errors.length) {
    console.error(ts.formatDiagnosticsWithColorAndContext(errors,{getCurrentDirectory:()=>root,getCanonicalFileName:f=>f,getNewLine:()=>'\n'}));
    process.exitCode=1;
} else console.log('TypeScript checked '+list.length+' Cocos scripts');

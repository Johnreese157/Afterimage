'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
// Only these immutable historical artifacts predate the explicit bundle contract.
// Never fall back to source-spelling inference for a current or unknown release.
const legacyHashes=new Set([
  '9ed5ef9dfcb38756ce9a2aadaedd8b5b5e09237e82db641e361f0752df4248be',
  '456fc9963ce29ab1ebd21c917fdf267c8e91947adb63d6d97afff0c77e82e176'
]);
function bundleParts(html){
  const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
  const manifests=scripts.filter(m=>[...m[1].matchAll(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)].some(a=>a[1]==='id'&&(a[2]??a[3]??a[4])==='lab-module-manifest'));
  if(!manifests.length){
    if(!legacyHashes.has(crypto.createHash('sha256').update(html).digest('hex')))throw Error('Missing authoritative bundle manifest');
    const candidates=scripts.map(m=>m[2]).filter(s=>/\bLAB\.engine\s*=/.test(s));
    if(candidates.length!==1)throw Error('Invalid pinned historical bundle');
    const script=candidates[0],index=script.indexOf('(function () {');
    if(index<0)throw Error('Invalid pinned historical app boundary');
    return {legacy:true,script,core:script.slice(0,index),app:script.slice(index)};
  }
  if(manifests.length!==1)throw Error('Duplicate bundle manifest');
  const manifest=JSON.parse(manifests[0][2]);
  if(manifest.schema!==1||!Array.isArray(manifest.modules)||!manifest.modules.length)throw Error('Invalid bundle manifest');
  const candidates=scripts.filter(m=>!m[1].includes('application/json')).map(m=>m[2]).filter(s=>s.includes('// #region AUDIT:BUNDLE-'));
  if(candidates.length!==1)throw Error('Expected one authoritative device bundle');
  const script=candidates[0],markers=[...script.matchAll(/^\/\/ #(region|endregion) AUDIT:BUNDLE-([A-Z0-9-]+)(?: source\/src\/([a-z0-9-]+)\.js)?\r?$/gm)];
  if(markers.length!==manifest.modules.length*2)throw Error('Bundle boundary count mismatch');
  const names=new Set(manifest.modules.map(m=>m.name)),seen=new Set(),exports=new Set(),modules=[];
  if(names.size!==manifest.modules.length||!names.has('app'))throw Error('Duplicate or missing bundle module');
  for(const [i,m] of manifest.modules.entries()){
    if(!/^[a-z][a-z0-9-]*$/.test(m.name)||!['exports','initialize','calls'].every(k=>Array.isArray(m[k])))throw Error('Invalid module contract');
    for(const key of ['exports','initialize','calls'])if(new Set(m[key]).size!==m[key].length)throw Error('Duplicate contract entry: '+key);
    for(const d of [...m.initialize,...m.calls])if(!names.has(d)||d===m.name)throw Error('Unknown or self module dependency: '+d);
    for(const d of m.initialize){
      if(!m.calls.includes(d))throw Error('Undeclared initialization dependency: '+d);
      if(!seen.has(d))throw Error('Module initialization order: '+m.name+' requires '+d);
    }
    for(const e of m.exports){if(e==='identity'||exports.has(e))throw Error('Duplicate or reserved module export: '+e);exports.add(e);}
    const start=markers[i*2],end=markers[i*2+1];
    if(start[1]!=='region'||end[1]!=='endregion'||start[2]!==m.name.toUpperCase()||end[2]!==start[2]||start[3]!==m.name)throw Error('Module boundary/order mismatch: '+m.name);
    if(i>0&&script.slice(markers[i*2-1].index+markers[i*2-1][0].length,start.index).trim())throw Error('Unmarked code between modules');
    modules.push({...m,source:script.slice(start.index+start[0].length,end.index)});seen.add(m.name);
  }
  const last=markers.at(-1);
  if(script.slice(last.index+last[0].length).trim())throw Error('Unmarked code after modules');
  const preamble=script.slice(0,markers[0].index),appIndex=modules.findIndex(m=>m.name==='app');
  return {legacy:false,script,preamble,modules,core:preamble+modules.slice(0,appIndex).map(m=>m.source).join('\n'),app:modules.slice(appIndex).map(m=>m.source).join('\n')};
}
function appScript(html){return bundleParts(html).script;}
function deviceScript(html){
  const parts=bundleParts(html);
  if(parts.legacy)throw Error('Device harness requires a current explicit bundle contract');
  // The DOM stub cannot implement native dialogs/relocation or locale layout.
  // These presentation adapters require native DOM/asset APIs. Their real
  // implementations are covered by browser gates; device logic stays isolated.
  const views={workspace:'LAB.workspace={create:()=>null};','garden-view':'LAB.gardenView={create:()=>({route(){},load(){},snapshot(){}})};',
    'frame-view':'LAB.frameView={mount:()=>({update(){}})};'};
  return parts.preamble+parts.modules.filter(m=>!['app-shell','credits','locale-ui'].includes(m.name)).map(m=>views[m.name]||m.source).join('\n');
}
function load(file=path.join(root,'release','FE-100-LAB-v1.0.0.html')){
  const html=fs.readFileSync(file,'utf8'),parts=bundleParts(html);
  const context=vm.createContext({console,TextEncoder,TextDecoder,structuredClone});
  vm.runInContext(parts.core,context,{filename:file});
  if(!parts.legacy)for(const m of parts.modules.slice(0,parts.modules.findIndex(m=>m.name==='app')))for(const name of m.exports){
    if(context.LAB[name]===undefined)throw Error('Missing declared module export: '+name);
  }
  // Host test inputs must enter the module's realm; its JSON guards correctly
  // reject foreign prototypes. The browser itself has only one realm here.
  const into=vm.runInContext('(json)=>JSON.parse(json)',context);
  const sessionDispatch=context.LAB.session.dispatch;
  context.LAB.session.dispatch=(c,e)=>sessionDispatch(c,into(JSON.stringify(e)));
  const createWorkorder=context.LAB.workorders.create;
  context.LAB.workorders.create=spec=>createWorkorder(into(JSON.stringify(spec)));
  const createCustom=context.LAB.session.createCustom;
  context.LAB.session.createCustom=(spec,mode,deviceType)=>createCustom(into(JSON.stringify(spec)),mode,deviceType);
  return {LAB:context.LAB,context,html,app:parts.app,root};
}
function render(lab,state){
  const {LAB}=lab,E=LAB.engine;
  const view=LAB.lcdView.create({readState:()=>state,readModel:()=>E.machiningPreview(state),readFixture:()=>E.fixtureCheck(state),engine:E});
  return {html:view.render(E.geometry(state.snapshot||state)),...view};
}
module.exports={load,render,root,appScript,bundleParts,deviceScript};

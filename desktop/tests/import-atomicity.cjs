'use strict';
// Real device/controller, archive decoder, Garden preparation and shell entry
// points. DOM rendering and the user's confirmation are boundary doubles.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),{createHarness}=require('../../source/tests/dom-harness.cjs');
const shell=fs.readFileSync(path.join(root,'source/src/app-shell.js'),'utf8'),view=fs.readFileSync(path.join(root,'source/src/garden-view.js'),'utf8');
function slice(source,start,end){const a=source.indexOf(start),b=source.indexOf(end,a);assert.ok(a>=0&&b>a);return source.slice(a,b);}
function fixture(){
 const ctx=createHarness().ctx;Object.assign(ctx,{crypto:crypto.webcrypto,structuredClone,TextEncoder,setTimeout});
 vm.runInContext(`
  let data=LAB.garden.opening(),story=LAB.garden.create(data),chapters={},noticeKey='',drawer='',active=false;
  story.enter();chapters[data.storyId]=story.snapshot();
  const currentKey=()=>data.storyId,closeDrawer=()=>{},render=()=>{},openDrawer=()=>{};
  ${slice(view,'    function prepare(checkpoint){','    const modal=')}
  const garden={prepare,snapshot:()=>({saveVersion:2,chapters:structuredClone(chapters)})};
  const api={...LAB.application,garden},manager={...LAB.saves.create({}),read:async()=>incoming};
  let incoming,request=0,context=7,currentSlot={slotId:'original'},progress={original:true},progressDirty=true,playerMutating=false,playerKey='key',playerOpened='opened',playerNotice='notice',draftUserNamed=true,draftName='original',admitted=false,gardenSaved='original',operatorId='owner',loadingRequest=0;
  let guards=0,cancel=false,stale=false,errors=[];
  const pt=k=>k,candidate=async payload=>api.prepare(payload),guard=async fn=>{guards++;if(cancel)return false;if(stale)api.invalidate();await fn();return true;},updateContext=()=>{},message=()=>{},refresh=async()=>{},playerError=String,reportError=e=>errors.push(String(e));
  ${slice(shell,'  function restoreGarden(value','\n')}
  ${slice(shell,'  async function load(slotId','  function download(')}
  ${slice(shell,'  async function importFile(file){','  let pendingTasks=0;')}
  globalThis.check=()=>JSON.stringify({payload:api.capture().payload,garden:garden.snapshot(),context,currentSlot,progress,progressDirty,playerKey,playerOpened,playerNotice,draftUserNamed,draftName,gardenSaved,admitted,dirty:api.status().dirty});
  globalThis.before=check();globalThis.runImport=text=>importFile({size:new TextEncoder().encode(text).length,text:async()=>text});
  globalThis.runLoad=slot=>{incoming=slot;return load(slot.slotId);};
  globalThis.nextPayload=LAB.session.export(LAB.session.create('asymmetric-pd','guided'));
  globalThis.control=options=>{cancel=!!options.cancel;stale=!!options.stale;};globalThis.result=()=>({guards,errors,progressDirty,currentSlot,payload:api.capture().payload,garden:garden.snapshot()});
 `,ctx);
 return ctx;
}
function envelope(f,garden){return {format:'AFTERIMAGE-SAVE',schemaVersion:1,slotId:'slot-'+crypto.randomUUID(),operatorId:'operator-'+crypto.randomUUID(),storageRevision:'revision-'+crypto.randomUUID(),displayName:'Synthetic archive',mode:'training',createdAt:'2026-11-19T00:00:00.000Z',updatedAt:'2026-11-19T00:00:00.000Z',payload:f.nextPayload,garden};}
let tests=0;
async function test(name,fn){await fn();tests++;console.log('PASS '+name);}
(async()=>{
 for(const route of ['import','load']){
  await test(route+': deeply nested retired checkpoint rejected before any state commit or confirmation',async()=>{
   const f=fixture(),base=envelope(f);delete base.garden;
   const text=JSON.stringify(base).slice(0,-1)+',"garden":{"saveVersion":2,"chapters":{"le9000_garden":'+'{"x":'.repeat(10000)+'0'+'}'.repeat(10000)+'}}}';
   if(route==='import')await assert.rejects(f.runImport(text),/stack|recursion/i);else{await f.runLoad(JSON.parse(text));assert.match(f.result().errors.join(),/stack|recursion/i);}
   assert.equal(f.check(),f.before);assert.equal(f.result().guards,0);
  });
  await test(route+': valid legacy chapter preserved and device/progress committed together',async()=>{
   const f=fixture(),old=JSON.parse(fs.readFileSync(path.join(root,'source/tests/fixtures/retired-garden-save.json'),'utf8')),slot=envelope(f,{saveVersion:2,chapters:{le9000_garden:old}});
   if(route==='import')await f.runImport(JSON.stringify(slot));else await f.runLoad(slot);
   assert.equal(f.result().errors.length,0);assert.equal(f.result().guards,1);assert.equal(f.result().payload,f.nextPayload);assert.equal(JSON.stringify(f.result().garden.chapters.le9000_garden),JSON.stringify(old));assert.equal(f.result().progressDirty,true);
  });
  for(const control of [{cancel:true},{stale:true}])await test(route+': '+Object.keys(control)[0]+' leaves all existing state intact',async()=>{
   const f=fixture();f.control(control);const slot=envelope(f,null);
   try{if(route==='import')await f.runImport(JSON.stringify(slot));else await f.runLoad(slot);}catch(e){assert.equal(control.stale,true);}
   assert.equal(f.check(),f.before);
  });
 }
 console.log(JSON.stringify({passed:true,tests}));
})().catch(e=>{console.error(e);process.exitCode=1;});

'use strict';
module.exports=async({evaluate,ready,wait,assert})=>{
 const arm=async()=>{
  await evaluate('delete globalThis.repairReject;void 0');
  await evaluate(`(()=>{const O=OpticsLab,d=O.debug;globalThis.repairPrepare=O.scene.prepare;O.scene.prepare=()=>new Promise((resolve,reject)=>{globalThis.repairReject=reject;});const scene=O.scene.builtin(d.scene.id==='astigmatism'?'office':'astigmatism'),snap={state:d.store.state,scene,projection:scene.projection,sceneHash:'controlled-failure'};globalThis.repairOld=d.compare({a:snap,b:snap});})()`);
  await wait('typeof repairReject==="function"');
  await evaluate('OpticsLab.scene.prepare=repairPrepare;void 0');
 };
 const state=()=>evaluate(`(()=>{const d=OpticsLab.debug;return {error:document.getElementById('status').classList.contains('error'),status:document.getElementById('status').dataset.key,lastError:d.lastError||null,sceneReady:d.displayContext().sceneReady,revision:d.store.revision,result:d.result.revision};})()`);
 try{
  await arm();await evaluate('OpticsLab.debug.update({eyeSphereD:-1});void 0');await ready();const before=await state();
  await evaluate('repairReject(new Error("stale completed failure"));repairOld');assert.deepEqual(await state(),before);
  await arm();
  await evaluate(`(()=>{const r=OpticsLab.debug.renderer;globalThis.repairDraw=r.drawAsync;r.drawAsync=function(...args){return new Promise(resolve=>{globalThis.repairRelease=()=>resolve(repairDraw.apply(this,args));});};OpticsLab.debug.update({eyeSphereD:-1.25});})()`);
  await wait('typeof repairRelease==="function"');const pending=await state();assert.equal(pending.status,'compute');
  await evaluate('repairReject(new Error("stale pending failure"));repairOld');assert.deepEqual(await state(),pending);
  await evaluate('OpticsLab.debug.renderer.drawAsync=repairDraw;repairRelease();void 0');await ready();assert.equal((await state()).error,false);
  await arm();await evaluate('repairReject(new Error("current comparison failure"));repairOld');const current=await state();assert.equal(current.error,true);assert.equal(current.lastError,'current comparison failure');assert.equal(current.status,'comparisonSceneFailed');
  for(const language of ['zh','en','ja']){
   const message=await evaluate(`(()=>{const e=document.getElementById('language');e.value='${language}';e.dispatchEvent(new Event('change',{bubbles:true}));return {actual:document.getElementById('status').textContent,expected:OpticsLab.locale.t('comparisonSceneFailed')};})()`);
   assert.equal(message.actual,message.expected);assert.ok(message.actual.length>20);
  }
  await evaluate('OpticsLab.debug.update({eyeSphereD:-1.5});void 0');await ready();assert.equal((await state()).error,false);
  // Fail the comparison draw once. A permanently failing replacement also
  // poisons ResizeObserver redraws after the status text changes, masking the
  // comparison diagnostic with an unrelated layout-render error.
  await evaluate(`(()=>{const O=OpticsLab,d=O.debug,r=d.renderer;globalThis.repairDraw=r.drawAsync;globalThis.repairRenderFailures=0;r.drawAsync=async()=>{r.drawAsync=repairDraw;repairRenderFailures++;throw new Error('current render failure');};const scene=d.scene,snap={state:d.store.state,scene,projection:scene.projection};globalThis.repairOld=d.compare({a:snap,b:snap});})()`);
  await evaluate('repairOld');const renderFailure=await state();assert.equal(renderFailure.error,true);assert.equal(renderFailure.status,'comparisonFailed');assert.equal(renderFailure.lastError,'current render failure');
  assert.equal(await evaluate('repairRenderFailures'),1);
  await evaluate('OpticsLab.debug.renderer.drawAsync=repairDraw;OpticsLab.debug.update({eyeSphereD:-1.75});void 0');await ready();assert.equal((await state()).error,false);
 }finally{
  await evaluate('if(globalThis.repairPrepare)OpticsLab.scene.prepare=repairPrepare;if(globalThis.repairDraw)OpticsLab.debug.renderer.drawAsync=repairDraw;delete globalThis.repairReject;delete globalThis.repairRelease;void 0');
 }
};

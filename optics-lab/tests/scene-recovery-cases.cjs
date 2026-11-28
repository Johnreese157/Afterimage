'use strict';
module.exports=async({baseline,check,assert,evaluate,ready,input,click,wait,shot,sleep})=>{
 const patch=async p=>{await evaluate(`OpticsLab.debug.update(${JSON.stringify(p)})`);await ready();};
 const scene=async id=>{await input('scene-kind',id);await ready();};
 const image=()=>evaluate('document.getElementById("scene-canvas").toDataURL()');
 await patch({corrected:true,eyeSphereD:-8,sphereD:-8,cylinderD:0,axisRad:76*Math.PI/180});
 if(baseline){
  await check('reproduce-invalid-lens-poisons-scene-switch',async()=>{
   const old=await image();await evaluate('OpticsLab.debug.update({sphereD:-9,cylinderD:-4.75})');await wait('document.getElementById("status").classList.contains("error")');
   await evaluate('document.getElementById("scene-kind").value="astigmatism";document.getElementById("scene-kind").dispatchEvent(new Event("change",{bubbles:true}))');
   await wait('OpticsLab.debug.scene.id==="astigmatism"&&document.getElementById("status").classList.contains("error")');
   const result=await evaluate('({scene:OpticsLab.debug.scene.id,sphere:OpticsLab.debug.store.state.sphereD,cylinder:OpticsLab.debug.store.state.cylinderD,error:OpticsLab.debug.lastError})');
   result.oldPixelsRetained=(await image())===old;assert.equal(result.oldPixelsRetained,true);assert.equal(result.error,'geometry:domain');await shot('before-error');return result;
  });return;
 }
 await check('invalid-combination-does-not-enter-state',async()=>{
  const before=await evaluate('JSON.stringify(OpticsLab.debug.store.state)');
  assert.equal(await evaluate('OpticsLab.debug.update({sphereD:-9,cylinderD:-4.75})'),false);
  assert.equal(await evaluate('JSON.stringify(OpticsLab.debug.store.state)'),before);
  assert.ok(await evaluate('document.getElementById("status").textContent.includes("组合")'));
 });
 await check('change-scene-after-rejected-lens',async()=>{
  const old=await image();await scene('astigmatism');assert.notEqual(await image(),old);
  assert.equal(await evaluate('OpticsLab.debug.renderer.resource.scene.id'),'astigmatism');
  assert.equal(await evaluate('getComputedStyle(document.getElementById("scene-canvas")).visibility'),'visible');await shot('chart-after-error');
 });
 await check('failed-render-hides-stale-scene-and-recovers',async()=>{
  await evaluate('globalThis.savedTrace=OpticsLab.optics.solve;OpticsLab.optics.solve=()=>{throw Error("forced-scene-failure")};OpticsLab.debug.update({sphereD:-7.75})');
  await wait('document.getElementById("status").classList.contains("error")');
  await evaluate('document.getElementById("scene-kind").value="office";document.getElementById("scene-kind").dispatchEvent(new Event("change",{bubbles:true}))');
  await wait('OpticsLab.debug.scene.id==="office"&&document.getElementById("status").classList.contains("error")');
  assert.equal(await evaluate('getComputedStyle(document.getElementById("scene-canvas")).visibility'),'hidden');
  assert.ok(await evaluate('!document.getElementById("scene-progress").hidden'));await shot('visible-failure');
  await evaluate('OpticsLab.optics.solve=savedTrace');await patch({sphereD:-7.5});
  assert.equal(await evaluate('getComputedStyle(document.getElementById("scene-canvas")).visibility'),'visible');
 });
 await check('failed-scene-load-restores-selector',async()=>{
  await evaluate('globalThis.savedPrepare=OpticsLab.scene.prepare;OpticsLab.scene.prepare=async()=>{throw Error("forced-load-failure")};document.getElementById("scene-kind").value="nightRoad";document.getElementById("scene-kind").dispatchEvent(new Event("change",{bubbles:true}))');
  await wait('document.getElementById("status").classList.contains("error")');
  assert.equal(await evaluate('document.getElementById("scene-kind").value'),'office');
  assert.equal(await evaluate('OpticsLab.debug.scene.id'),'office');
  await evaluate('OpticsLab.scene.prepare=savedPrepare');await scene('astigmatism');
 });
 await check('fixed-accommodation-vs-automatic-distance',async()=>{
  await patch({eyeSphereD:0,sphereD:0,cylinderD:0,axisRad:0,responseMode:'relaxed',distanceM:.3,infinity:false});await scene('office');
  const before=await image(),rms=await evaluate('OpticsLab.debug.result.rmsM');
  await input('distance',5);assert.equal(await image(),before);assert.notEqual(await evaluate('OpticsLab.debug.result.rmsM'),rms);
  assert.ok(await evaluate('document.getElementById("distance-behaviour").textContent.includes("不变")'));
  await patch({responseMode:'auto',distanceM:.3});const near=await image(),response=await evaluate('OpticsLab.debug.result.responseD');
  await input('distance',5);assert.notEqual(await image(),near);assert.ok(response>await evaluate('OpticsLab.debug.result.responseD')+1);
  return {nearResponseD:response,farResponseD:await evaluate('OpticsLab.debug.result.responseD')};
 });
 await check('three-language-distance-guidance-and-precision',async()=>{
  await patch({responseMode:'relaxed',distanceM:3.1077003724310934});
  for(const language of ['zh','en','ja']){await input('language',language);assert.ok(await evaluate('document.getElementById("distance-behaviour").textContent.length>35'));assert.equal(await evaluate('document.getElementById("current-fixation").textContent.includes("3.107700")'),false);await shot('distance-'+language);}
  await click('[data-action=edit-response]');assert.equal(await evaluate('document.activeElement.id'),'f-responseMode');await input('language','zh');
 });
 await check('same-value-retry-completes-interrupted-scene',async()=>{
  await evaluate('OpticsLab.debug.update({sphereD:-1.25});document.getElementById("distance").value="";document.getElementById("distance").dispatchEvent(new Event("input",{bubbles:true}))');
  await input('distance',3.1077003724310934);await ready();
  assert.equal(await evaluate('OpticsLab.debug.renderer.last[0].sphereD'),-1.25);
 });
 await check('closing-editor-keeps-scene-refinement-alive',async()=>{
  await evaluate('OpticsLab.debug.openEyeEditor("correction");OpticsLab.debug.update({sphereD:-1.5})');
  await wait('document.getElementById("scene-stage").dataset.quality==="preview"');
  await evaluate('OpticsLab.debug.closeEyeEditor()');await ready();
  assert.equal(await evaluate('!!OpticsLab.debug.renderer.last[2].preview'),false);
  assert.equal(await evaluate('OpticsLab.debug.renderer.last[0].sphereD'),-1.5);
 });
 await check('snapshot-keeps-scene-refinement-alive',async()=>{
  await evaluate('OpticsLab.debug.update({sphereD:-1.75})');await wait('document.getElementById("scene-stage").dataset.quality==="preview"');
  await evaluate('OpticsLab.debug.capture("A")');await ready();
  assert.equal(await evaluate('!!OpticsLab.debug.renderer.last[2].preview'),false);
  assert.equal(await evaluate('OpticsLab.debug.store.snapshots.A.state.sphereD'),-1.75);
 });
 await evaluate('OpticsLab.debug.factory()');await ready();
};

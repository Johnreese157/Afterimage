'use strict';
module.exports=async({baseline,check,assert,evaluate,ready,input,wait,shot,sleep})=>{
 const settled=()=>wait('OpticsLab.debug.result?.revision===OpticsLab.debug.store.revision&&document.getElementById("status").dataset.key==="ready"');
 await evaluate('OpticsLab.debug.update({corrected:true,sphereD:-2,eyeSphereD:-2})');await settled();
 await evaluate(`(()=>{const O=OpticsLab;globalThis.costs={};for(const [object,name] of [[O.optics,'solve'],[O.render,'lutAsync']]){const old=object[name];object[name]=(...args)=>{const start=performance.now(),value=old(...args);if(value?.then)return value.then(v=>{costs[name]=(costs[name]||0)+performance.now()-start;return v;});costs[name]=(costs[name]||0)+performance.now()-start;return value;};}})()`);
 for(const mode of ['2d','3d'])await check('response-'+mode,async()=>{
  await evaluate(`OpticsLab.debug.selectEyeMode('${mode}');OpticsLab.debug.openEyeEditor('correction');document.querySelector('[data-range="sphereD"]').focus()`);await settled();
  const values=[];for(const value of (mode==='2d'?[-2.25,-2.5,-2.75]:[-3.25,-3.5,-3.75]))values.push(await evaluate(`(async()=>{costs={};const start=performance.now(),el=document.querySelector('[data-range="sphereD"]');el.value=${value};el.dispatchEvent(new Event('input',{bubbles:true}));const revision=OpticsLab.debug.store.revision;while(OpticsLab.debug.result?.revision!==revision)await new Promise(r=>requestAnimationFrame(r));await new Promise(r=>requestAnimationFrame(r));await new Promise(r=>setTimeout(r,0));const eyeMs=performance.now()-start;while(document.getElementById('status').dataset.key==='compute')await new Promise(r=>setTimeout(r,10));return {eyeMs,totalMs:performance.now()-start,costs:{...costs},sphere:OpticsLab.debug.result.input.sphereD,status:document.getElementById('status').dataset.key};})()`));
  if(!baseline){assert.ok(values.every(x=>x.eyeMs<300),JSON.stringify(values));assert.ok(values.every(x=>x.status==='ready'));assert.equal(await evaluate('+document.getElementById("f-sphereD").value'),values.at(-1).sphere);}await shot(mode);return values;
 });
 await check('automatic-accommodation-response',async()=>{await evaluate('OpticsLab.debug.update({responseMode:"auto",distanceM:.5,infinity:false,sphereD:-2,eyeSphereD:-2});OpticsLab.debug.selectEyeMode("2d")');await settled();const data=await evaluate(`(async()=>{costs={};const start=performance.now();OpticsLab.debug.update({sphereD:-1.75});const revision=OpticsLab.debug.store.revision;while(OpticsLab.debug.result.revision!==revision)await new Promise(r=>requestAnimationFrame(r));await new Promise(r=>requestAnimationFrame(r));const eyeMs=performance.now()-start;while(document.getElementById('status').dataset.key==='compute')await new Promise(r=>setTimeout(r,10));return {eyeMs,totalMs:performance.now()-start,costs:{...costs}};})()`);if(!baseline)assert.ok(data.eyeMs<400,JSON.stringify(data));return data;});
 if(baseline)return;
 await check('preview-is-labelled-and-final-quality-is-restored',async()=>{
  await evaluate('OpticsLab.debug.selectEyeMode("2d");OpticsLab.debug.update({responseMode:"relaxed",sphereD:-4.25})');
  await wait('document.getElementById("scene-stage").dataset.quality==="preview"');
  assert.ok(await evaluate('!document.getElementById("scene-progress").hidden&&document.getElementById("scene-progress").textContent.includes("预览")'));
  assert.equal(await evaluate('OpticsLab.debug.renderer.last[2].samples'),33);
  assert.equal(await evaluate('JSON.stringify(OpticsLab.debug.result.points)===JSON.stringify(OpticsLab.optics.solve(OpticsLab.debug.store.state).points)'),true);
  await shot('preview');await settled();
  const result=await evaluate('({bins:OpticsLab.debug.renderer.last[2].bins,samples:OpticsLab.debug.renderer.last[2].samples,preview:!!OpticsLab.debug.renderer.last[2].preview,hidden:document.getElementById("scene-progress").hidden})');
  assert.equal(result.bins,41);assert.equal(result.samples,129);assert.equal(result.preview,false);assert.equal(result.hidden,true);return result;
 });
 await check('continuous-input-keeps-latest-eye-and-scene',async()=>{
  const result=await evaluate(`(async()=>{const revisions=[],start=performance.now(),el=document.querySelector('[data-range="sphereD"]');el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));for(let i=0;i<10;i++){el.value=-5-i*.25;el.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,35));revisions.push(OpticsLab.debug.result.revision);}el.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));while(document.getElementById('status').dataset.key==='compute')await new Promise(r=>setTimeout(r,10));return {published:new Set(revisions).size,last:OpticsLab.debug.result.input.sphereD,scene:OpticsLab.debug.renderer.last[0].sphereD,preview:!!OpticsLab.debug.renderer.last[2].preview,ms:performance.now()-start};})()`);
  assert.ok(result.published>=6,JSON.stringify(result));assert.equal(result.last,-7.25);assert.equal(result.scene,-7.25);assert.equal(result.preview,false);return result;
 });
 await check('invalid-input-cancels-refinement-and-recovers',async()=>{
  await evaluate('OpticsLab.debug.update({sphereD:-5.75})');await wait('document.getElementById("scene-stage").dataset.quality==="preview"');
  await evaluate(`(()=>{const el=document.getElementById('f-sphereD');el.value='99';el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await sleep(250);assert.equal(await evaluate('document.getElementById("status").classList.contains("error")'),true);assert.equal(await evaluate('OpticsLab.debug.store.state.sphereD'),-5.75);
  await input('f-sphereD',-5.5);await settled();assert.equal(await evaluate('OpticsLab.debug.renderer.last[0].sphereD'),-5.5);
 });
 await check('source-image-does-not-build-an-unused-scene-kernel',async()=>{
  const result=await evaluate(`(async()=>{costs={};const start=performance.now(),el=document.getElementById('original');el.checked=true;el.dispatchEvent(new Event('change',{bubbles:true}));while(document.getElementById('status').dataset.key==='compute')await new Promise(r=>setTimeout(r,10));return {ms:performance.now()-start,original:OpticsLab.debug.renderer.last[2].original,lutMs:costs.lutAsync||0};})()`);
  assert.equal(result.original,true);assert.equal(result.lutMs,0);assert.ok(result.ms<300,JSON.stringify(result));
  await evaluate('document.getElementById("original").checked=false;document.getElementById("original").dispatchEvent(new Event("change",{bubbles:true}))');await settled();
  await evaluate('OpticsLab.debug.factory()');await settled();return result;
 });
};

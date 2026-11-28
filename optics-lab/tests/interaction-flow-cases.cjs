'use strict';
module.exports=async({baseline,check,assert,evaluate,ready,input,click,call,wait,shot,sleep})=>{
 const settle=()=>evaluate('(async()=>{await new Promise(r=>requestAnimationFrame(r));await new Promise(r=>requestAnimationFrame(r));})()');
 if(process.argv.includes('--layout-probe')){
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await input('language','en');await settle();
  await check('narrow-page-overflow',async()=>await evaluate(`({width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('#app *')].filter(e=>e.getBoundingClientRect().right>document.documentElement.clientWidth&&e.getClientRects().length).slice(0,15).map(e=>({tag:e.tagName,id:e.id,classes:e.className,text:e.textContent.slice(0,60),right:e.getBoundingClientRect().right}))})`));return;
 }
 await check('language-renderer-and-reading-position',async()=>{
  await click('[data-action=edit-correction]');await click('[data-action=lens-guide]');await ready();
  await call('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});await sleep(100);
  await evaluate(`(()=>{document.querySelector('.observation-details').open=true;document.querySelector('.editor-body').scrollTop=360;document.getElementById('lab-settings').open=true;document.getElementById('language').focus({preventScroll:true});globalThis.probe={renderer:OpticsLab.debug.renderer,scroll:document.querySelector('.editor-body').scrollTop,state:JSON.stringify(OpticsLab.debug.store.state)};})()`);
  const result=await evaluate(`(async()=>{const start=performance.now(),e=document.getElementById('language');e.value='en';e.dispatchEvent(new Event('change',{bubbles:true}));const sync=performance.now()-start;await new Promise(r=>requestAnimationFrame(r));await new Promise(r=>requestAnimationFrame(r));return {syncMs:sync,paintMs:performance.now()-start,rendererRetained:probe.renderer===OpticsLab.debug.renderer,guideOpen:document.getElementById('lens-learning').open,detailsOpen:document.querySelector('.observation-details').open,scrollBefore:probe.scroll,scrollAfter:document.querySelector('.editor-body').scrollTop,focus:document.activeElement.id,stateUnchanged:probe.state===JSON.stringify(OpticsLab.debug.store.state)};})()`);
  if(!baseline){assert.equal(result.rendererRetained,true);assert.equal(result.guideOpen,true);assert.equal(result.detailsOpen,true);assert.equal(result.stateUnchanged,true);assert.equal(result.focus,'language');assert.ok(Math.abs(result.scrollBefore-result.scrollAfter)<2);}
  await ready();await shot(baseline?'before-language':'after-language');return result;
 });
 await check('language-3d-context',async()=>{
  await evaluate('OpticsLab.debug.closeEyeEditor();OpticsLab.debug.selectEyeMode("3d")');await ready();await settle();
  await evaluate('globalThis.probe3d=OpticsLab.debug.eye3d;globalThis.cameraBefore=JSON.stringify(probe3d.inspect().camera)');
  await input('language','ja');await settle();
  const result=await evaluate('({retained:probe3d===OpticsLab.debug.eye3d,cameraUnchanged:cameraBefore===JSON.stringify(OpticsLab.debug.eye3d.inspect().camera),stats:OpticsLab.debug.eye3d.inspect()})');
  if(!baseline){assert.equal(result.retained,true);assert.equal(result.cameraUnchanged,true);}return result;
 });
 await check('view-only-actions-do-not-resolve-or-upload',async()=>{
  await evaluate(`(()=>{OpticsLab.debug.selectEyeMode('2d');const r=OpticsLab.debug.renderer;globalThis.workCounts={upload:0,solve:0};const upload=r.upload.bind(r),solve=OpticsLab.optics.solve;r.upload=(...args)=>{workCounts.upload++;return upload(...args);};OpticsLab.optics.solve=(...args)=>{workCounts.solve++;return solve(...args);};globalThis.timingBefore=OpticsLab.debug.timings.length;})()`);
  for(let i=0;i<3;i++){await click('[data-action=edit-eye]');await ready();await click('[data-action=close-eye]');await ready();}
  const result=await evaluate('({...workCounts,computations:OpticsLab.debug.timings.length-timingBefore})');
  if(!baseline){assert.equal(result.upload,0);assert.equal(result.solve,0);assert.equal(result.computations,0);}return result;
 });
 await check('comparison-language-and-theme',async()=>{
  await evaluate('OpticsLab.debug.update({eyeSphereD:-2,sphereD:-2,corrected:false})');await ready();await evaluate('OpticsLab.debug.compareCorrection()');await wait('!!OpticsLab.debug.comparison');await click('[data-eye-side=B]');
  await evaluate('globalThis.pairBefore=JSON.stringify(OpticsLab.debug.comparison);globalThis.canvasB=document.getElementById("compare-canvas");globalThis.mainRenderer=OpticsLab.debug.renderer');
  await input('theme','graphite');await input('language','zh');await wait('!!OpticsLab.debug.comparison');await settle();
  const result=await evaluate('({pairUnchanged:pairBefore===JSON.stringify(OpticsLab.debug.comparison),rendererRetained:mainRenderer===OpticsLab.debug.renderer,canvasRetained:canvasB===document.getElementById("compare-canvas"),side:OpticsLab.debug.view.eye3d.side,metrics:document.getElementById("metrics").innerText,error:OpticsLab.debug.lastError})');
  if(!baseline){assert.equal(result.pairUnchanged,true);assert.equal(result.rendererRetained,true);assert.equal(result.canvasRetained,true);assert.equal(result.side,'B');assert.ok(result.metrics.includes('A ')&&result.metrics.includes('B '));assert.equal(result.error,null);}return result;
 });
 if(!baseline){
 await check('pending-comparison-survives-language-and-layout',async()=>{
  await click('[data-action=close-compare]');await ready();
  await evaluate(`(()=>{const renderer=OpticsLab.debug.renderer,draw=renderer.drawAsync.bind(renderer);globalThis.prepareWaiting=false;const gate=new Promise(r=>globalThis.releasePrepare=r);renderer.drawAsync=async(...args)=>{renderer.drawAsync=draw;prepareWaiting=true;await gate;return draw(...args);};globalThis.pendingPair=OpticsLab.debug.compareCorrection();})()`);
  await wait('prepareWaiting');await evaluate("document.getElementById('language').value='en';document.getElementById('language').dispatchEvent(new Event('change',{bubbles:true}))");await click('[data-action=edit-correction]');
  assert.equal(await evaluate('document.getElementById("status").dataset.key'),'compute');
  await evaluate('releasePrepare();pendingPair');await wait('!!OpticsLab.debug.comparison');
  assert.equal(await evaluate('OpticsLab.debug.comparison.kind'),'correction');await click('[data-action=close-eye]');await click('[data-action=close-compare]');await ready();
 });
 await check('pending-edit-and-invalid-draft-survive-language',async()=>{
  await click('[data-action=edit-correction]');
  await evaluate(`(()=>{OpticsLab.debug.update({sphereD:-2.25});const e=document.getElementById('language');e.value='ja';e.dispatchEvent(new Event('change',{bubbles:true}));})()`);await ready();
  assert.equal(await evaluate('OpticsLab.debug.result.input.sphereD'),-2.25);
  await evaluate(`(()=>{const e=document.getElementById('f-sphereD');e.value='99';e.dispatchEvent(new Event('change',{bubbles:true}));const lang=document.getElementById('language');lang.value='en';lang.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  assert.equal(await evaluate('document.getElementById("f-sphereD").value'),'99');
  assert.equal(await evaluate('document.getElementById("f-sphereD").getAttribute("aria-invalid")'),'true');
  assert.equal(await evaluate('document.getElementById("status").classList.contains("error")'),true);
  assert.equal(await evaluate('OpticsLab.debug.store.state.sphereD'),-2.25);
  await input('f-sphereD',-2);await click('[data-action=close-eye]');await ready();
 });
 await check('resizing-reuses-results-and-refreshes-canvas-size',async()=>{
  for(const [width,height] of [[1024,768],[390,844],[1440,900]]){
   const before=await evaluate('OpticsLab.debug.timings.length');
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await sleep(120);await settle();
   assert.equal(await evaluate('OpticsLab.debug.timings.length'),before);
   assert.equal(await evaluate('(()=>{const r=OpticsLab.debug.renderer,[w,h]=r.outputSize();return r.canvas.width===w&&r.canvas.height===h;})()'),true);
   const state=await evaluate('JSON.stringify(OpticsLab.debug.store.state)');await click('[data-action=edit-correction]');await ready();await click('[data-action=close-eye]');await ready();
   assert.equal(await evaluate('JSON.stringify(OpticsLab.debug.store.state)'),state);
   if(width===390){
    for(const lang of ['zh','ja','en']){await input('language',lang);await settle();assert.equal(await evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth'),true);}
    await shot('interaction-mobile');
   }
  }
 });
 }
 // Leave a normal view for optional menu regression cases.
 await evaluate('OpticsLab.debug.factory()');await ready();await input('language','zh');await evaluate('document.getElementById("lab-settings").open=false');
};

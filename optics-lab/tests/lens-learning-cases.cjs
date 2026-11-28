'use strict';
module.exports=async({check,assert,evaluate,ready,input,click,call,wait,shot,sleep})=>{
 const state=()=>evaluate('OpticsLab.debug.store.state');
 const eyes=()=>evaluate('Object.fromEntries(OpticsLab.domain.eyeKeys.map(k=>[k,OpticsLab.debug.store.state[k]]))');
 const patch=async p=>{assert.equal(await evaluate(`OpticsLab.debug.update(${JSON.stringify(p)})`),true);await ready();};
 // Original assertions describe the equivalent teaching model, not finite-surface optics.
 const factory=async()=>{await evaluate('OpticsLab.debug.closeEyeEditor(false);OpticsLab.debug.factory()');await ready();await patch({traceModel:'equivalent'});};
 const guide=async()=>{await evaluate('OpticsLab.debug.openEyeEditor("correction")');await click('[data-action=lens-guide]');};
 const current=()=>evaluate('({state:OpticsLab.debug.store.state,scene:OpticsLab.debug.scene,snapshots:OpticsLab.debug.store.snapshots,preset:OpticsLab.debug.view.preset})');
 await check('learning-01-disabled-and-effective-powers',async()=>{
  await factory();await patch({sphereD:-3,cylinderD:-1,axisRad:Math.PI/4,addD:2,design:'single'});await guide();const eye=await eyes();
  assert.equal(await evaluate('document.getElementById("lens-effective").textContent.includes(OpticsLab.locale.t("llDisabled"))'),true);
  await click('#f-corrected');await ready();assert.deepEqual(await eyes(),eye);
  assert.equal(await evaluate('document.getElementById("lens-effective").textContent.includes("-1.00 / -2.00 D")'),true);
  await patch({cylinderD:0});assert.equal(await evaluate('document.getElementById("lens-effective").textContent.includes(OpticsLab.locale.t("llNoAxis"))'),true);
 });
 await check('learning-02-distance-reference-preserves-near-design',async()=>{
  await factory();await guide();await patch({corrected:true,eyeSphereD:-3,eyeCylinderD:-1,addD:2.25,design:'progressive',gazeYM:-.015,vertexM:.015});const before=await state(),eye=await eyes();
  await click('[data-action=match-eye]');await ready();const after=await state();
  for(const k of ['addD','design','gazeYM','vertexM'])assert.equal(after[k],before[k]);assert.deepEqual(await eyes(),eye);
  assert.equal(await evaluate('document.getElementById("lens-match-notice").hidden'),false);
  assert.equal(await evaluate('document.querySelector("[data-action=match-eye]").textContent===OpticsLab.locale.t("matchEye")'),true);
 });
 await check('learning-03-diagram-drives-existing-calculation',async()=>{
  await factory();await patch({design:'bifocal',addD:2.5,cylinderD:-1,corrected:true,gazeYM:.008});await guide();const before=await state();
  const pos=await evaluate('(()=>{const e=document.getElementById("lens-map");e.scrollIntoView({block:"center"});const p=new DOMPoint(110,158).matrixTransform(e.getScreenCTM());return {x:p.x,y:p.y};})()');
  for(const type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,...pos,button:'left',clickCount:1});await ready();const after=await state();
  // Native pointer coordinates are rounded to a CSS pixel: 1 px = 0.3125 mm here.
  assert.ok(Math.abs(after.gazeYM+.015)<=1/3200,JSON.stringify(after.gazeYM));assert.deepEqual(Object.keys(before).filter(k=>before[k]!==after[k]),['gazeYM']);
  assert.ok(await evaluate('OpticsLab.debug.result.revision===OpticsLab.debug.store.revision'));
  await click('[data-lens-gaze="0.008"]');await ready();assert.equal((await state()).gazeYM,.008);
  await patch({gazeYM:-.003});assert.equal(await evaluate('document.getElementById("lens-effective").textContent.includes(OpticsLab.locale.t("llMixed"))'),true);
  await shot('zones-zh');
 });
 await check('learning-04-fixed-eye-schemes-use-shared-snapshots',async()=>{
  await factory();await guide();await patch({eyeSphereD:-2,sphereD:-2,corrected:true,responseMode:'auto'});await click('[data-lens-save=A]');await wait('!!OpticsLab.debug.store.snapshots.A');
  await patch({eyeSphereD:-4,pupilM:.004,sphereD:-4,distanceM:2,infinity:false,uv:.6,exposureS:80,polarInput:'unpolarised'});await click('[data-lens-save=B]');await wait('!!OpticsLab.debug.store.snapshots.B');const before=await current();
  await click('[data-action=lens-schemes]');await wait('OpticsLab.debug.comparison?.kind==="lens"');
  const pair=await evaluate('OpticsLab.debug.comparison');for(const k of Object.keys(before.state).filter(k=>!['sphereD','responseMode','responseD'].includes(k)))assert.equal(pair.a.state[k],pair.b.state[k],k);
  assert.equal(pair.a.state.eyeSphereD,-4);assert.equal(pair.a.state.sphereD,-2);assert.equal(pair.b.state.sphereD,-4);
  assert.equal(pair.a.state.responseMode,'manual');assert.equal(pair.a.state.responseD,pair.b.state.responseD);assert.equal(pair.a.sceneHash,pair.b.sceneHash);assert.deepEqual(await current(),before);
  for(const k of ['uv','exposureS','polarInput'])assert.equal(pair.a.state[k],before.state[k]);
  await evaluate('OpticsLab.debug.closeEyeEditor(false)');await shot('schemes-environment');await click('[data-action=close-compare]');await ready();
 });
 await check('learning-05-material-comparison-and-explanations',async()=>{
  await factory();await guide();await patch({sphereD:-4,corrected:true});const rms=await evaluate('OpticsLab.debug.result.rmsM');await patch({material:'mr174'});
  assert.equal(await evaluate('OpticsLab.debug.result.rmsM'),rms);
  assert.equal(await evaluate('document.getElementById("lens-causes").textContent.includes(OpticsLab.locale.t("llMaterialRx"))'),true);
  await click('[data-action=lens-materials]');await ready();assert.equal(await evaluate('document.getElementById("lens-results").hidden'),false);
  assert.equal(await evaluate('document.querySelectorAll("#material-table tbody tr").length'),6);
 });
 await check('learning-06-all-exercises-and-origin-restoration',async()=>{
  await factory();await patch({eyeSphereD:-1.25,addD:1,material:'pc'});await evaluate('OpticsLab.debug.capture("A")');const original=await current();
  for(const [id,count] of [['axis',3],['addition',5],['vertex',3]]){
   await guide();await click(`[data-lens-exercise=${id}]`);await wait(`OpticsLab.debug.lensLesson?.id==="${id}"`);await ready();
   const rms=[];for(let i=0;i<count;i++){assert.equal((await evaluate('OpticsLab.debug.lensLesson')).step,i);assert.equal(await evaluate('OpticsLab.debug.scene.observation.distanceM===OpticsLab.debug.store.state.distanceM && OpticsLab.debug.scene.targets.every(t=>t.distanceM===OpticsLab.debug.store.state.distanceM) && !OpticsLab.debug.store.state.infinity'),true);rms.push(await evaluate('OpticsLab.debug.result.rmsM'));if(i<count-1){await click('[data-lesson-step="1"]');await wait(`OpticsLab.debug.lensLesson?.step===${i+1}`);await ready();}}
   assert.ok(rms.every(Number.isFinite));if(id==='axis'||id==='vertex')assert.ok(rms[1]>rms[0]*2);else assert.ok(rms[1]<rms[0]/5);
   if(id==='addition')await shot('exercise-zh');
   await click('#lens-lesson [data-action=lens-lesson-end]');await ready();assert.equal(await evaluate('OpticsLab.debug.lensLesson'),null);assert.deepEqual(await current(),original);
  }
 });
 await check('learning-07-undo-replay-language-preserve-exercise-origin',async()=>{
  await factory();await patch({sphereD:-1,eyeSphereD:-2});const original=await current();await evaluate('OpticsLab.debug.lessonStep("axis",0)');await ready();await patch({axisRad:.6});
  await click('#eye-editor [data-action=undo]');await ready();assert.equal((await evaluate('OpticsLab.debug.lensLesson')).id,'axis');
  await input('language','en');assert.equal((await evaluate('OpticsLab.debug.lensLesson')).id,'axis');await click('[data-action=lens-guide]');await click('[data-action=lens-lesson-replay]');await ready();
  await evaluate('OpticsLab.debug.finishLensLesson()');await ready();assert.deepEqual(await current(),original);
 });
 await check('learning-08-stale-start-cannot-overwrite-edit',async()=>{
  await factory();const result=await evaluate('(async()=>{const pending=OpticsLab.debug.lessonStep("axis",0);OpticsLab.debug.update({eyeSphereD:-1.5});return await pending;})()');await ready();assert.equal(result,false);assert.equal((await state()).eyeSphereD,-1.5);assert.equal(await evaluate('OpticsLab.debug.lensLesson'),null);
 });
 await check('learning-09-three-languages-responsive-and-theme',async()=>{
  for(const [locale,theme,width,height] of [['zh','warm',1440,900],['en','black',1440,900],['ja','graphite',390,844]]){
   await factory();await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await input('language',locale);await input('theme',theme);await guide();await patch({corrected:true,sphereD:-2,addD:2,design:'progressive',gazeYM:-.005});
   await evaluate('document.getElementById("lens-learning").scrollIntoView({block:"start"})');await sleep(100);
   assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true);
   assert.equal(await evaluate('/\\bll[A-Z-]/.test(document.getElementById("lens-learning").textContent)'),false);
   assert.ok(await evaluate('document.getElementById("lens-map").getBoundingClientRect().width>100'));
   await shot('learning-'+locale+'-'+width);
  }
  await evaluate('OpticsLab.debug.closeEyeEditor(false)');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await input('language','zh');await input('theme','black');
 });
 await check('learning-10-export-keeps-existing-schema-and-no-guide-state',async()=>{
  await factory();await guide();await patch({sphereD:-2,corrected:true});await evaluate('OpticsLab.debug.capture("A")');
  const json=await evaluate('OpticsLab.files.pack({presetId:"",model:OpticsLab.data.models.id,version:OpticsLab.data.models.version,state:OpticsLab.debug.store.state,scene:OpticsLab.debug.scene,snapshots:OpticsLab.debug.store.snapshots})');
  assert.ok(!json.includes('lensLesson'));const before=await current();await evaluate(`OpticsLab.debug.importJSON(new Blob([${JSON.stringify(json)}]),'experiment')`);await ready();assert.deepEqual((await current()).state,before.state);assert.deepEqual((await current()).snapshots,before.snapshots);
 });
};

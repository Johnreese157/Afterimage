'use strict';
module.exports=async({evaluate,call,click,wait,ready,sleep,viewport,shot,check,assert})=>{
 const state=()=>evaluate('JSON.stringify({state:OpticsLab.debug.store.state,revision:OpticsLab.debug.store.revision,result:OpticsLab.debug.result,snapshots:OpticsLab.debug.store.snapshots})');
 await check('offline-3d-and-camera-isolation',async()=>{
  const before=await state();await click('[data-eye-mode="3d"]');
  await wait('!!OpticsLab.debug.eye3d');await sleep(200);
  await evaluate('globalThis.eye3dSolveCalls=0;globalThis.eye3dOriginalSolve=OpticsLab.optics.solve;OpticsLab.optics.solve=(...args)=>{eye3dSolveCalls++;return eye3dOriginalSolve(...args)}');
  assert.equal(await evaluate('OpticsLab.Three.REVISION'),'180');
  assert.equal(await evaluate('getComputedStyle(document.getElementById("eye-view")).display'),'none');
  for(const name of ['front','side','oblique','reset'])await click('[data-eye-camera="'+name+'"]');
  const initialCamera=await evaluate('JSON.stringify(OpticsLab.debug.eye3d.inspect().camera)');
  const p=await evaluate('(()=>{const r=document.querySelector("#eye3d-host canvas").getBoundingClientRect();return {x:r.x+r.width*.6,y:r.y+r.height*.65};})()');
  await call('Input.dispatchMouseEvent',{type:'mousePressed',...p,button:'left',clickCount:1});
  for(let i=1;i<=15;i++){await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:p.x+i*3,y:p.y+i,button:'left',buttons:1});await sleep(17);}
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x+45,y:p.y+15,button:'left',clickCount:1});
  await call('Input.dispatchMouseEvent',{type:'mouseWheel',...p,deltaX:0,deltaY:-100});await sleep(80);
  assert.equal(await state(),before);assert.equal(await evaluate('OpticsLab.debug.view.layer'),'allLayers');
  assert.notEqual(await evaluate('JSON.stringify(OpticsLab.debug.eye3d.inspect().camera)'),initialCamera);
  assert.equal(await evaluate('eye3dSolveCalls'),0);await evaluate('OpticsLab.optics.solve=eye3dOriginalSolve;delete globalThis.eye3dOriginalSolve;delete globalThis.eye3dSolveCalls');
  await shot('first-3d');return await evaluate('OpticsLab.debug.eye3d.inspect()');
 });
 if(process.argv.includes('--smoke'))return;
 await check('nine-presets-live-and-rapid-input',async()=>{
  for(const id of await evaluate('OpticsLab.domain.presets.map(p=>p.id)')){await evaluate(`OpticsLab.debug.update(OpticsLab.domain.preset(${JSON.stringify(id)}),${JSON.stringify(id)})`);await ready();assert.equal(await evaluate('OpticsLab.debug.eye3d.result.key===OpticsLab.debug.result.key'),true);}
  await evaluate('for(let i=0;i<8;i++)OpticsLab.debug.update({eyeAxisRad:i*.17,eyeCylinderD:-2,eyeSphereD:-3-i*.25})');await ready();assert.equal(await evaluate('OpticsLab.debug.eye3d.result.key===OpticsLab.debug.result.key'),true);assert.equal(await evaluate('OpticsLab.debug.eye3d.result.input.eyeSphereD'),-4.75);
 });
 await check('cut-selection-keyboard-and-touch',async()=>{
  const before=await state();await click('#eye3d-cut');await evaluate('document.getElementById("eye3d-angle").value=45;document.getElementById("eye3d-angle").dispatchEvent(new Event("input",{bubbles:true}))');
  await evaluate('document.querySelector("#eye3d-host canvas").focus()');
  for(const key of ['ArrowLeft','ArrowUp','+','Home']){await call('Input.dispatchKeyEvent',{type:'keyDown',key});await call('Input.dispatchKeyEvent',{type:'keyUp',key});}
  await click('#eye3d-cut');await evaluate('document.getElementById("eye3d-angle").value=0;document.getElementById("eye3d-angle").dispatchEvent(new Event("input",{bubbles:true}))');
  await click('.eye3d-labels button');assert.notEqual(await evaluate('OpticsLab.debug.view.layer'),'allLayers');
  await evaluate('const layer=document.getElementById("layer");layer.value="allLayers";layer.dispatchEvent(new Event("change",{bubbles:true}))');
  const p=await evaluate('(()=>{const c=document.querySelector("#eye3d-host canvas");c.scrollIntoView({block:"center"});const r=c.getBoundingClientRect();return {x:r.x+r.width*.65,y:r.y+r.height*.6};})()');
  await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...p,id:1}]});await call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:p.x+24,y:p.y+10,id:1}]});await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.equal(await state(),before);
 });
 await check('bare-eye-correction-and-near-target',async()=>{
  await evaluate('OpticsLab.debug.update({...OpticsLab.domain.preset("highMyopicAstigmatism"),targetMode:"nearTarget",nearDistanceM:.1})');await ready();const before=await evaluate('JSON.stringify(OpticsLab.debug.result.rays)');
  await evaluate('OpticsLab.debug.update({addD:3,sphereD:5,cylinderD:-2})');await ready();assert.equal(await evaluate('JSON.stringify(OpticsLab.debug.result.rays)'),before);
  await evaluate('OpticsLab.debug.update(OpticsLab.optics.correctionFromEye(OpticsLab.debug.store.state));OpticsLab.debug.update({corrected:true})');await ready();assert.notEqual(await evaluate('JSON.stringify(OpticsLab.debug.result.rays)'),before);
  assert.equal(await evaluate('OpticsLab.debug.eye3d.data.result.input.corrected'),true);await evaluate('OpticsLab.debug.update({corrected:false})');await ready();assert.equal(await evaluate('JSON.stringify(OpticsLab.debug.result.rays)'),before);
 });
 await check('AB-uses-selected-result-with-fixed-camera',async()=>{
  await evaluate('OpticsLab.debug.update(OpticsLab.domain.preset("moderateMyopia"))');await ready();await evaluate('OpticsLab.debug.compareCorrection()');await wait('!!OpticsLab.debug.comparison');
  const camera=await evaluate('JSON.stringify(OpticsLab.debug.view.eye3d.camera)'),before=await state();
  await click('[data-eye-side="B"]');assert.equal(await evaluate('OpticsLab.debug.eye3d.result.input.corrected'),true);
  assert.equal(await evaluate('JSON.stringify(OpticsLab.debug.view.eye3d.camera)'),camera);
  await click('[data-eye-side="A"]');assert.equal(await evaluate('OpticsLab.debug.eye3d.result.input.corrected'),false);assert.equal(await state(),before);await shot('AB-side-A');
  await click('[data-action="close-compare"]');await ready();assert.equal(await evaluate('OpticsLab.debug.eye3d.result.key===OpticsLab.debug.result.key'),true);
 });
 await check('three-languages-themes-and-layouts',async()=>{
  // Browser DPR emulation is a renderer regression, not Windows DPI acceptance.
  await viewport(1440,900);const before=await state();
  await evaluate('globalThis.dprViewer=OpticsLab.debug.eye3d;globalThis.dprCamera=JSON.stringify(dprViewer.inspect().camera)');
  try{
   for(const ratio of [1.25,1.5,2,3,1]){
    await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:ratio,mobile:false});
    // CDP can change DPR without emitting a real monitor/viewport notification.
    await evaluate(`dispatchEvent(new Event('${ratio===1.5?'afterimage-display-change':'resize'}'))`);
    await wait(`OpticsLab.debug.eye3d.renderer.getPixelRatio()===${Math.min(ratio,2)}`);
    const buffer=await evaluate('(()=>{const v=OpticsLab.debug.eye3d,b=v.canvas.getBoundingClientRect();return {pixels:[v.canvas.width,v.canvas.height],css:[b.width,b.height],same:v===dprViewer,camera:JSON.stringify(v.inspect().camera)===dprCamera};})()');
    assert.equal(buffer.same,true);assert.equal(buffer.camera,true);
    for(let i=0;i<2;i++)assert.ok(Math.abs(buffer.pixels[i]-buffer.css[i]*Math.min(ratio,2))<=1.1,'Existing 3D buffer follows DPR without a CSS resize');
    assert.equal(await state(),before);
   }
  }finally{await viewport(1440,900);await evaluate('delete globalThis.dprViewer;delete globalThis.dprCamera');}
  for(const [width,height,theme,lang] of [[1440,900,'black','zh'],[1920,1080,'warm','en'],[768,900,'graphite','ja'],[390,844,'warm','zh'],[844,390,'black','en']]){
   await viewport(width,height);await evaluate(`for(const [id,v] of [['theme','${theme}'],['language','${lang}']]){const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));}`);await ready();
   await wait('!!OpticsLab.debug.eye3d');assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true);await shot('layout-'+width+'-'+lang);
   await click('[data-action="expand-eye"]');await sleep(100);assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true);await shot('expanded-'+width+'-'+lang);await click('[data-action="expand-eye"]');
  }
  await viewport(1440,900);
 });
 await check('twenty-mode-and-shell-lifecycles',async()=>{
  const baseline=await evaluate('OpticsLab.debug.eye3d.inspect().memory');
  for(let i=0;i<20;i++){await evaluate('OpticsLab.debug.selectEyeMode("2d")');assert.equal(await evaluate('OpticsLab.eye3dStats.live'),0);await evaluate('OpticsLab.debug.selectEyeMode("3d")');await sleep(20);}
  const camera=await evaluate('JSON.stringify(OpticsLab.debug.view.eye3d.camera)');
  for(let i=0;i<20;i++){await evaluate(`document.getElementById('language').value='${i%2?'en':'ja'}';document.getElementById('language').dispatchEvent(new Event('change',{bubbles:true}))`);await ready();assert.equal(await evaluate('OpticsLab.eye3dStats.live'),1);}
  for(let i=0;i<20;i++){await evaluate(`document.getElementById('theme').value='${i%2?'warm':'black'}';document.getElementById('theme').dispatchEvent(new Event('change',{bubbles:true}))`);await sleep(20);assert.equal(await evaluate('OpticsLab.eye3dStats.live'),1);}
  assert.equal(await evaluate('JSON.stringify(OpticsLab.debug.view.eye3d.camera)'),camera);
  const after=await evaluate('OpticsLab.debug.eye3d.inspect()');assert.ok(after.memory.geometries<=baseline.geometries+2);const frames=after.frames;await sleep(300);assert.equal(await evaluate('OpticsLab.eye3dStats.frames'),frames,'Idle submits no repeated frames');return after;
 });
 await check('camera-frame-cost',async()=>{
  const result=await evaluate(`new Promise(resolve=>{const v=OpticsLab.debug.eye3d,times=[];let n=0;const step=()=>{const start=performance.now();v.camera.position.applyAxisAngle(new OpticsLab.Three.Vector3(0,1,0),.002);v.camera.lookAt(v.controls.target);v.renderer.render(v.scene,v.camera);v.renderer.getContext().finish();v.drawLabels();times.push(performance.now()-start);if(++n<60)requestAnimationFrame(step);else{times.sort((a,b)=>a-b);resolve({p95:times[Math.ceil(times.length*.95)-1],max:times.at(-1),samples:times.length});}};requestAnimationFrame(step);})`);
  assert.ok(result.p95<=33.3,JSON.stringify(result));
  result.inputFeedbackP95=await evaluate(`(async()=>{const v=OpticsLab.debug.eye3d,times=[];v.canvas.focus();for(let i=0;i<12;i++){const start=performance.now();v.canvas.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true,cancelable:true}));await new Promise(requestAnimationFrame);v.renderer.getContext().finish();times.push(performance.now()-start);}return times.sort((a,b)=>a-b)[Math.ceil(times.length*.95)-1];})()`);
  assert.ok(result.inputFeedbackP95<=100,JSON.stringify(result));return result;
 });
 await check('context-loss-fallback-and-retry',async()=>{
  const before=await state();await evaluate('OpticsLab.debug.eye3d.renderer.getContext().getExtension("WEBGL_lose_context").loseContext()');await wait('OpticsLab.debug.view.eyeMode==="2d"');assert.equal(await state(),before);assert.equal(await evaluate('OpticsLab.eye3dStats.live'),0);assert.equal(await evaluate('document.getElementById("eye3d-failure").hidden'),false);
  await click('[data-eye-mode="3d"]');await wait('!!OpticsLab.debug.eye3d');assert.equal(await state(),before);
 });
 await require('./eye-3d-edge-cases.cjs')({evaluate,call,click,wait,ready,sleep,viewport,shot,check,assert,state});
 await check('module-mode-changes-do-not-leak',async()=>{
  for(const n of [2,3,4,5,1]){await evaluate('OpticsLab.debug.setExperiment('+n+')');await ready();assert.equal(await evaluate('OpticsLab.eye3dStats.live'),1);}
  await evaluate('OpticsLab.debug.closeEyeEditor();OpticsLab.debug.selectEyeMode("2d")');assert.equal(await evaluate('OpticsLab.eye3dStats.live'),0);
 });
};

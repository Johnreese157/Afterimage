'use strict';
module.exports=async({evaluate,click,wait,ready,sleep,viewport,shot,check,assert,state})=>{
 await check('all-27-theme-language-layout-combinations',async()=>{
  for(const width of [390,768,1440])for(const lang of ['zh','en','ja'])for(const theme of ['black','warm','graphite']){
   await viewport(width,900);await evaluate(`document.getElementById('language').value='${lang}';document.getElementById('language').dispatchEvent(new Event('change',{bubbles:true}));document.getElementById('theme').value='${theme}';document.getElementById('theme').dispatchEvent(new Event('change',{bubbles:true}));`);await ready();
   assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true);
   assert.equal(await evaluate('OpticsLab.eye3dStats.live'),1);
   assert.equal(await evaluate('(()=>{const h=document.getElementById("eye3d-host").getBoundingClientRect(),c=document.querySelector("#eye3d-host canvas").getBoundingClientRect();return Math.abs(h.width-c.width)<1&&Math.abs(h.height-c.height)<1;})()'),true);
  }
  await viewport(1440,900);
 });
 await check('3d-display-controls-and-native-context-menu',async()=>{
  const before=await state();
  // Four optical-surface labels must be present in an exposed section.
  // Intact front views deliberately suppress labels hidden by other tissue.
  await click('[data-eye-camera="side"]');await evaluate('{const e=document.getElementById("eye3d-cut");e.checked=true;e.dispatchEvent(new Event("change",{bubbles:true}));document.getElementById("eye3d-angle").value=0;document.getElementById("eye3d-angle").dispatchEvent(new Event("input",{bubbles:true}));}');
  for(const key of ['rays','surfaces','labels','allRays','surfaceLabels','opticalMarkers']){
   await evaluate(`document.querySelector('[data-view="${key}"]').checked=false;document.querySelector('[data-view="${key}"]').dispatchEvent(new Event('change',{bubbles:true}));`);await sleep(30);
   await evaluate(`document.querySelector('[data-view="${key}"]').checked=true;document.querySelector('[data-view="${key}"]').dispatchEvent(new Event('change',{bubbles:true}));`);await sleep(30);
  }
  assert.equal(await evaluate('OpticsLab.debug.eye3d.group.children.filter(o=>o.userData.kind==="rays").every(o=>o.visible)'),true);
  assert.equal(await evaluate('document.querySelectorAll(".eye3d-labels button:not([hidden])").length'),4);
  assert.equal(await evaluate('OpticsLab.debug.eye3d.group.children.filter(o=>o.userData.kind==="markers").every(o=>o.visible)'),true);
  assert.equal(await evaluate('(()=>{const e=new MouseEvent("contextmenu",{bubbles:true,cancelable:true,button:2});document.querySelector("#eye3d-host canvas").dispatchEvent(e);return e.defaultPrevented;})()'),false);
  assert.equal(await state(),before);
  await evaluate('for(const key of ["allRays","surfaceLabels","opticalMarkers"]){const e=document.querySelector(`[data-view="${key}"]`);e.checked=false;e.dispatchEvent(new Event("change",{bubbles:true}));}');
 });
 await check('webgl-initialisation-failure-is-safe',async()=>{
  const before=await state();await evaluate('OpticsLab.debug.selectEyeMode("2d");globalThis.eye3dGetContext=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(name,...args){return /webgl/.test(name)?null:eye3dGetContext.call(this,name,...args)};try{OpticsLab.debug.selectEyeMode("3d")}finally{HTMLCanvasElement.prototype.getContext=eye3dGetContext;delete globalThis.eye3dGetContext;}');
  assert.equal(await evaluate('OpticsLab.debug.view.eyeMode'),'2d');assert.equal(await evaluate('OpticsLab.eye3dStats.live'),0);assert.equal(await state(),before);
  await click('[data-eye-mode="3d"]');await wait('!!OpticsLab.debug.eye3d');assert.equal(await state(),before);
  await evaluate('OpticsLab.debug.lastError=null');
 });
 await check('night-2d-versus-3d-update-cost',async()=>{
  await evaluate('OpticsLab.debug.loadScene(OpticsLab.scene.builtin("nightRoad"))');await ready();await sleep(150);
  const result=await evaluate(`(async()=>{const d=OpticsLab.debug,rows={'2d':[],'3d':[]};for(let round=0;round<3;round++)for(const mode of round%2?['3d','2d']:['2d','3d']){d.selectEyeMode(mode);for(let i=0;i<5;i++){const start=performance.now();d.update({eyeCylinderD:-1-(i%4)*.25,eyeAxisRad:(round*10+i)*.017,responseMode:'relaxed'});const revision=d.store.revision;while(d.result.revision!==revision)await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);d.renderer.gl?.finish();d.eye3d?.renderer.getContext().finish();if(i)rows[mode].push(performance.now()-start);}}const summary=Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,{samples:v.length,p95:v.slice().sort((a,b)=>a-b)[Math.ceil(v.length*.95)-1],max:Math.max(...v)}]));return summary;})()`);
  result.limit=result['2d'].p95+Math.max(20,result['2d'].p95*.15);result.targetMet=result['3d'].p95<=result.limit;
  assert.equal(result.targetMet,true,JSON.stringify(result));return result;
 });
 await check('three-dimensional-views-preserve-file-format',async()=>{
  const pack=()=>evaluate('(()=>{const O=OpticsLab,d=O.debug;return O.files.pack({model:O.data.models.id,version:O.data.models.version,state:d.store.state,scene:d.scene,snapshots:d.store.snapshots});})()');
  const before=await pack();await click('[data-eye-camera="front"]');await click('#eye3d-cut');await evaluate('OpticsLab.debug.selectEyeMode("2d")');assert.equal(await pack(),before);await evaluate('OpticsLab.debug.selectEyeMode("3d")');
  await shot('final-front');
 });
};

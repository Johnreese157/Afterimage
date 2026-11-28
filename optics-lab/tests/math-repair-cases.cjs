'use strict';
module.exports=async({check,assert,evaluate,input,click,viewport,shot,ready,call,sleep})=>{
 const reset=async()=>{await evaluate('OpticsLab.debug.factory()');await ready();};
 const update=async patch=>{await evaluate('OpticsLab.debug.update('+JSON.stringify(patch)+')');await ready();};
 await check('converted-controls-three-languages-and-legacy-boundary',async()=>{
  const records=[];
  for(const lang of ['zh','en','ja']){
   await reset();await input('language',lang);await update({eyeSphereD:4});await click('[data-action=edit-eye]');
   const bounds=await evaluate(`(()=>{const e=document.getElementById('f-eyeCylinderD'),r=document.querySelector('[data-range=eyeCylinderD]');return {min:+e.min,max:+e.max,rangeMin:+r.min,step:+e.step,note:document.body.textContent.includes(OpticsLab.locale.t('rxBoundsNote'))};})()`);
   assert.equal(bounds.min,-5.75);assert.equal(bounds.rangeMin,bounds.min);assert.equal(bounds.step,.25);assert.ok(bounds.note);
   await input('f-eyeCylinderD',-5.75);assert.notEqual(await evaluate('document.getElementById("f-eyeCylinderD").getAttribute("aria-invalid")'),'true');
   const accepted=await evaluate('OpticsLab.debug.store.state.eyeCylinderD');await input('f-eyeCylinderD',-6);assert.equal(await evaluate('OpticsLab.debug.store.state.eyeCylinderD'),accepted);assert.equal(await evaluate('document.getElementById("f-eyeCylinderD").getAttribute("aria-invalid")'),'true');
   await update({eyeSphereD:-10,eyeCylinderD:-6});
   await click('[data-action=close-eye]');await click('[data-action=edit-eye]');
   const legacy=await evaluate(`(()=>{const O=OpticsLab,e=document.getElementById('f-eyeCylinderD'),r=document.querySelector('[data-range=eyeCylinderD]'),sp=document.getElementById('f-eyeSphereD');return {expected:O.optics.eyePrescription(O.debug.store.state).cylinderD,number:+e.value,range:+r.value,min:+r.min,sphereMax:+sp.max,valid:e.checkValidity()};})()`);
   assert.ok(Math.abs(legacy.expected+8.186565)<1e-6);assert.ok(Math.abs(legacy.range-legacy.expected)<1e-10);assert.equal(legacy.number,legacy.expected);assert.ok(legacy.valid);assert.ok(legacy.sphereMax<=-10+1e-9);assert.equal(await evaluate('document.getElementById("f-eyeSphereD").value'),'-10');
   records.push({lang,bounds,legacy});await shot('converted-bounds-'+lang);await click('[data-action=close-eye]');
  }return records;
 });
 await check('weighted-webgl-and-cpu-render-agreement',async()=>{
  await reset();
  const record=await evaluate(`(()=>{const O=OpticsLab,w=96,h=64,pixels=new ImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;pixels.data.set([x%7<3?230:30,y%9<4?190:40,(x+y)%11<5?200:20,255],i);}const scene=O.scene.builtin(),resource={width:w,height:h,pixels,depth:new Float32Array(w*h).fill(.3),scene},canvas=document.createElement('canvas'),gpu=new O.render.Renderer(canvas),cpu=Object.create(O.render.Renderer.prototype);cpu.canvas=document.createElement('canvas');cpu.mode='cpu';cpu.upload(resource);gpu.upload(resource);const reports=[];try{if(gpu.mode!=='webgl2')throw Error('Actual WebGL2 unavailable: '+gpu.error);for(const patch of [{design:'single',sphereD:-7,cylinderD:-2,axisRad:.73},{design:'bifocal',sphereD:0,addD:4,gazeYM:-.003,pupilM:.005},{design:'bifocal',sphereD:0,addD:4,gazeYM:-.0006,pupilM:.005}]){const s=O.domain.make({corrected:true,responseMode:'relaxed',...patch}),t=O.render.lut(s,0),r=O.optics.solve(s);gpu.draw(s,r,t);cpu.draw(s,r,t);const gl=gpu.gl,actual=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,actual);const expected=cpu.canvas.getContext('2d').getImageData(0,0,w,h).data;let max=0,sum=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let c=0;c<3;c++){const delta=Math.abs(actual[((h-1-y)*w+x)*4+c]-expected[(y*w+x)*4+c]);max=Math.max(max,delta);sum+=delta;}reports.push({design:s.design,gazeYM:s.gazeYM,samples:t.samples,energy:Array.from(t.weights).reduce((a,b)=>a+b,0),maxByteError:max,meanByteError:sum/(w*h*3),glError:gl.getError()});}return reports;}finally{gpu.dispose();}})()`);
  for(const r of record){assert.equal(r.glError,0);assert.ok(Math.abs(r.energy-1)<1e-7);assert.ok(r.maxByteError<=2,JSON.stringify(r));assert.ok(r.meanByteError<.2,JSON.stringify(r));assert.equal(r.samples,r.design==='single'?33:65);}return record;
 });
 await check('bifocal-live-cache-ab-and-dormant-lens',async()=>{
  await reset();await update({corrected:true,design:'bifocal',addD:4,gazeYM:-.003,pupilM:.005,responseMode:'relaxed'});
  await evaluate('window.mathImage=document.getElementById("scene-canvas").toDataURL();window.mathPoints=JSON.stringify(OpticsLab.debug.result.points)');
  assert.equal(await evaluate('OpticsLab.debug.renderer.last[2].samples'),65);
  const dots=await evaluate(`(()=>{const c=document.getElementById('spot'),g=c.getContext('2d'),fill=g.fill.bind(g),clear=g.clearRect.bind(g),frames=[];g.clearRect=(...a)=>{frames.push([]);return clear(...a);};g.fill=(...a)=>{frames.at(-1).push(g.globalAlpha);return fill(...a);};try{window.dispatchEvent(new Event('resize'));}finally{g.fill=fill;g.clearRect=clear;}const points=OpticsLab.debug.result.points.filter(p=>p.weight>0),max=Math.max(...points.map(p=>p.weight));return {frames,expected:points.map(p=>p.weight/max),restored:g.globalAlpha};})()`);
  assert.ok(dots.frames.length>0);for(const frame of dots.frames){assert.equal(frame.length,dots.expected.length);frame.forEach((a,i)=>assert.ok(Math.abs(a-dots.expected[i])<1e-6));}assert.ok(new Set(dots.expected.map(a=>a.toFixed(4))).size>2);assert.equal(dots.restored,1);
  await update({design:'single'});assert.equal(await evaluate('OpticsLab.debug.renderer.last[2].samples'),33);assert.notEqual(await evaluate('document.getElementById("scene-canvas").toDataURL()'),await evaluate('mathImage'));
  await update({design:'bifocal'});assert.ok(await evaluate('mathImage===document.getElementById("scene-canvas").toDataURL()&&mathPoints===JSON.stringify(OpticsLab.debug.result.points)'));
  await evaluate('OpticsLab.debug.compareCorrection()');assert.ok(await evaluate('!!OpticsLab.debug.comparison'));await shot('bifocal-ab');await click('[data-action=close-compare]');
  await update({corrected:false});const naked=await evaluate('JSON.stringify(OpticsLab.debug.result.points)');await update({addD:1,gazeYM:-.01,sphereD:-8,cylinderD:-3,axisRad:.9});assert.equal(await evaluate('JSON.stringify(OpticsLab.debug.result.points)'),naked);assert.equal(await evaluate('OpticsLab.debug.renderer.last[2].samples'),33);
 });
 await check('geometry-solution-reaches-results-and-correction',async()=>{
  await reset();await evaluate('OpticsLab.debug.setExperiment(4)');await ready();
  await update({corrected:true,lensAuthority:'prescription',sphereD:1,cylinderD:0,addD:0,frameShape:'round',frameWidthM:.08,frameHeightM:.038,frontRadiusM:.045,edgeM:.0015,material:'cr39',responseMode:'relaxed'});
  const record=await evaluate(`(()=>{const O=OpticsLab,r=O.lens.solve(O.debug.store.state);return {centre:r.centreM,min:r.minM,text:document.getElementById('lens-results').textContent,error:O.debug.lastError};})()`);
  assert.ok(Math.abs(record.centre-.0042330242482465)<1e-9);assert.ok(record.min>=.0015-1e-9);assert.equal(record.error,null);assert.ok(record.text.includes('4.23'));
  await shot('valid-lens-result');return {centreM:record.centre,minM:record.min};
 });
 await check('three-language-scale-explanation-and-no-layout-overflow',async()=>{
  await reset();for(const lang of ['zh','en','ja']){await input('language',lang);assert.ok(await evaluate('document.getElementById("explain").textContent.includes(OpticsLab.locale.t("sceneScaleNote"))'));for(const width of [390,1440]){await viewport(width);assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth+1'),false);}}await viewport(1440);await input('language','zh');
 });
};

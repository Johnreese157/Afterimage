'use strict';
module.exports=async({evaluate,click,ready,sleep,viewport,shot,check,assert})=>{
 const setCut=async value=>{await evaluate(`{const e=document.getElementById('eye3d-cut');e.checked=${value};e.dispatchEvent(new Event('change',{bubbles:true}));}`);await sleep(50);};
 const layer=async value=>{await evaluate(`{const e=document.getElementById('layer');e.value='${value}';e.dispatchEvent(new Event('change',{bubbles:true}));}`);await sleep(50);};
 await click('[data-eye-mode="3d"]');
 await check('tissue-sections-and-ray-hierarchy',async()=>{
  const result=await evaluate(`(()=>{const v=OpticsLab.debug.eye3d,parts=v.group.children.filter(o=>o.userData.anatomical),sclera=parts.find(o=>o.userData.part==='sclera'),caps=sclera.children[0].children.filter(o=>o.isMesh),g=v.data.geometry;let count=0,maxError=0;for(const cap of caps){const p=cap.geometry.attributes.position,idx=cap.geometry.index;for(let i=0;i<idx.count;i+=3){let x=0,y=0;for(let j=0;j<3;j++){x+=p.getX(idx.array[i+j])/3000;y+=p.getY(idx.array[i+j])/3000;}const outer=((x-g.outer.centre)/g.outer.a)**2+(y/g.outer.b)**2,inner=((x-g.inner.centre)/g.inner.a)**2+(y/g.inner.b)**2;if(outer>1.002||inner<.998)throw Error('Cap fills cavity or escapes tissue');count++;}}for(const angle of [-180,-75,0,65,180]){v.state.cutAngle=angle;v.update(v.result,v.options);v.scene.updateMatrixWorld(true);for(const cap of caps){const p=cap.geometry.attributes.position;for(let i=0;i<p.count;i++){const point=new OpticsLab.Three.Vector3().fromBufferAttribute(p,i).applyMatrix4(cap.matrixWorld);maxError=Math.max(maxError,Math.abs(v.plane.distanceToPoint(point)));}}}v.state.cutAngle=0;v.update(v.result,v.options);return {triangles:count,planeErrorMM:maxError,rays:v.group.children.filter(o=>o.userData.kind==='rays'&&o.visible).length,allRays:v.data.rays.length,caps:parts.filter(o=>o.children[0].children.some(c=>c.isMesh)).map(o=>o.userData.part),materials:parts.map(o=>[o.userData.part,o.material.type,o.material.opacity])};})()`);
  assert.ok(result.triangles>50);assert.ok(result.planeErrorMM<1e-5);assert.ok(result.rays>1&&result.rays<=9);assert.ok(result.allRays>result.rays);assert.deepEqual(result.caps,['sclera','cornea','crystalline','iris','ciliary']);return result;
 });
 await check('three-theme-side-oblique-and-intact-front',async()=>{
  for(const theme of ['black','warm','graphite']){
   await evaluate(`{const e=document.getElementById('theme');e.value='${theme}';e.dispatchEvent(new Event('change',{bubbles:true}));}`);await ready();await setCut(true);
   for(const view of ['side','oblique']){await click(`[data-eye-camera="${view}"]`);await shot(theme+'-'+view);}
   await setCut(false);await click('[data-eye-camera="front"]');await shot(theme+'-front');
   const labels=await evaluate('[...document.querySelectorAll(".eye3d-labels button:not([hidden])")].map(b=>b.dataset.part)');assert.ok(labels.includes('cornea'));assert.ok(!labels.includes('retina'));assert.ok(!labels.includes('crystalline'));
  }
  await setCut(true);await click('[data-eye-camera="oblique"]');
 });
 await check('labels-visible-selection-and-no-hidden-picking',async()=>{
  await layer('allLayers');await click('[data-eye-camera="side"]');
  const boxes=await evaluate('[...document.querySelectorAll(".eye3d-labels button:not([hidden])")].map(b=>{const r=b.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,part:b.dataset.part};})');assert.ok(boxes.length>=2);
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j];assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y);}
  await click('.eye3d-labels button:not([hidden])');assert.notEqual(await evaluate('OpticsLab.debug.view.layer'),'allLayers');
  await layer('retina');const hits=await evaluate(`(()=>{const v=OpticsLab.debug.eye3d,T=OpticsLab.Three,ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(0,0),v.camera);return v.visibleHits(ray).filter(h=>h.object.userData.part).map(h=>h.object.userData.part);})()`);assert.ok(hits.every(p=>p==='retina'));
  await layer('allLayers');return {labels:boxes.map(b=>b.part),visibleHits:hits};
 });
 await check('responsive-toolbar-and-expanded-layout',async()=>{
  for(const [width,height,lang,theme] of [[1920,1080,'en','warm'],[768,900,'ja','graphite'],[390,844,'zh','black']]){
   await viewport(width,height);await evaluate(`for(const [id,value] of [['language','${lang}'],['theme','${theme}']]){const e=document.getElementById(id);e.value=value;e.dispatchEvent(new Event('change',{bubbles:true}));}`);await ready();await click('[data-eye-camera="oblique"]');
   for(const expanded of [false,true]){if(expanded)await click('[data-action="expand-eye"]');await shot('layout-'+width+'-'+lang+(expanded?'-expanded':''));assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true);assert.equal(await evaluate('(()=>{const p=document.querySelector(".eye-panel").getBoundingClientRect();return [...document.querySelectorAll("[data-eye-camera],#eye3d-controls label")].every(e=>{const b=e.getBoundingClientRect();return b.left>=p.left&&b.right<=p.right;});})()'),true);}await click('[data-action="expand-eye"]');
  }await viewport(1440,900);
 });
 await check('display-only-cuts-release-and-idle',async()=>{
  const before=await evaluate('JSON.stringify(OpticsLab.debug.store.state)'),memory=await evaluate('OpticsLab.debug.eye3d.inspect().memory');
  for(let i=0;i<12;i++){await evaluate(`{OpticsLab.debug.view.eye3d.cutAngle=${i*30-180};const v=OpticsLab.debug.eye3d;v.update(v.result,v.options);}`);await sleep(20);}
  assert.equal(await evaluate('JSON.stringify(OpticsLab.debug.store.state)'),before);assert.deepEqual(await evaluate('OpticsLab.debug.eye3d.inspect().memory'),memory);const frames=await evaluate('OpticsLab.eye3dStats.frames');await sleep(200);assert.equal(await evaluate('OpticsLab.eye3dStats.frames'),frames);
  await evaluate('OpticsLab.debug.selectEyeMode("2d")');assert.equal(await evaluate('OpticsLab.eye3dStats.live'),0);
 });
};

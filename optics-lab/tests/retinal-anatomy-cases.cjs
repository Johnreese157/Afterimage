'use strict';
module.exports=async({evaluate,click,ready,sleep,viewport,shot,check,assert})=>{
 const layer=async value=>{await evaluate(`{const e=document.getElementById('layer');e.value='${value}';e.dispatchEvent(new Event('change',{bubbles:true}));}`);await sleep(60);};
 const cut=async (enabled,angle=0)=>{await evaluate(`{const c=document.getElementById('eye3d-cut'),a=document.getElementById('eye3d-angle');c.checked=${enabled};c.dispatchEvent(new Event('change',{bubbles:true}));a.value=${angle};a.dispatchEvent(new Event('input',{bubbles:true}));}`);await sleep(60);};
 await click('[data-eye-mode="3d"]');await layer('retina');
 await check('retina-is-a-sheet-with-exact-margin-and-context',async()=>{
  const r=await evaluate(`(()=>{const v=OpticsLab.debug.eye3d,m=v.group.children.find(o=>o.userData.part==='retina'),g=v.data.geometry;return {opacity:m.material.opacity,depthWrite:m.material.depthWrite,capMeshes:m.children[0].children.filter(o=>o.isMesh).length,context:v.group.children.filter(o=>o.userData.kind==='context'&&o.visible).length,margin:v.group.children.filter(o=>o.userData.kind==='retinal-margin'&&o.visible).length,anatomy:v.group.children.filter(o=>o.userData.anatomical&&o.visible).map(o=>o.userData.part),front:v.data.retinalProfile[0],expected:g.ora};})()`);
  assert.ok(r.opacity>.2&&r.opacity<.7);assert.equal(r.capMeshes,0);assert.equal(r.depthWrite,false);assert.ok(r.context>=4);assert.equal(r.margin,1);assert.deepEqual(r.anatomy,['retina']);assert.deepEqual(r.front,r.expected);return r;
 });
 await check('three-themes-retina-cutaway-and-intact',async()=>{
  for(const theme of ['black','warm','graphite']){await evaluate(`{const e=document.getElementById('theme');e.value='${theme}';e.dispatchEvent(new Event('change',{bubbles:true}));}`);await ready();await layer('retina');await cut(true);await click('[data-eye-camera="oblique"]');await shot(theme+'-retina');await cut(false);await click('[data-eye-camera="front"]');await shot(theme+'-retina-front');}
  await cut(true);await click('[data-eye-camera="side"]');await click('[data-action="expand-eye"]');await shot('retina-expanded-side');await click('[data-eye-camera="oblique"]');await shot('retina-expanded-oblique');await click('[data-action="expand-eye"]');await click('[data-eye-camera="side"]');
 });
 await check('all-structures-context-does-not-capture-picks',async()=>{
  for(const name of ['cornea','aqueous','iris','crystalline','ciliary','vitreous','retina','sclera']){await layer(name);const hits=await evaluate(`(()=>{const v=OpticsLab.debug.eye3d,T=OpticsLab.Three,ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(0,0),v.camera);return v.visibleHits(ray).filter(h=>h.object.userData.part).map(h=>h.object.userData.part);})()`);assert.ok(hits.every(p=>p===name),name);await shot('structure-'+name);}
  await layer('allLayers');assert.equal(await evaluate('OpticsLab.debug.eye3d.group.children.filter(o=>o.visible&&["context","retinal-margin","retinal-contour"].includes(o.userData.kind)).length'),0);
 });
 await check('margin-labels-clipping-and-three-language-layout',async()=>{
  await layer('retina');await viewport(1440,900);await click('[data-eye-camera="side"]');
  for(const lang of ['zh','en','ja']){await evaluate(`{const e=document.getElementById('language');e.value='${lang}';e.dispatchEvent(new Event('change',{bubbles:true}));}`);await ready();await cut(true);
   const labels=await evaluate('[...document.querySelectorAll(".eye3d-labels button:not([hidden])")].map(b=>b.textContent)');assert.ok(labels.includes(await evaluate('OpticsLab.locale.t("retinalMargin")')));assert.ok(labels.includes(await evaluate('OpticsLab.locale.t("retinalSheet")')));
   for(const angle of [-90,0,90]){await cut(true,angle);assert.equal(await evaluate('OpticsLab.debug.eye3d.group.children.filter(o=>o.userData.kind==="retinal-margin"||o.userData.kind==="retinal-contour").every(o=>o.material.clippingPlanes[0]===OpticsLab.debug.eye3d.plane)'),true);}
   await cut(true);await viewport(390,844);await shot('mobile-'+lang);assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true);assert.equal(await evaluate('[...document.querySelectorAll(".eye3d-labels button:not([hidden])")].every(b=>b.scrollWidth<=b.clientWidth+1)'),true);await viewport(1440,900);
  }
 });
 await check('inspection-does-not-change-optics-or-leak-resources',async()=>{
  // WebGL uploads a geometry only on first visibility. Warm both inspected
  // structures before checking repeated-switch resource stability.
  await layer('vitreous');await layer('retina');
  const before=await evaluate('JSON.stringify(OpticsLab.debug.store.state)+JSON.stringify(OpticsLab.debug.result.points)'),memory=await evaluate('OpticsLab.debug.eye3d.inspect().memory');
  for(let i=0;i<12;i++){await layer(i%2?'retina':'vitreous');await cut(true,i*30-180);}
  assert.equal(await evaluate('JSON.stringify(OpticsLab.debug.store.state)+JSON.stringify(OpticsLab.debug.result.points)'),before);assert.deepEqual(await evaluate('OpticsLab.debug.eye3d.inspect().memory'),memory);
  await layer('retina');await cut(true);await click('[data-eye-camera="oblique"]');await shot('final-retina');const frames=await evaluate('OpticsLab.eye3dStats.frames');await sleep(200);assert.equal(await evaluate('OpticsLab.eye3dStats.frames'),frames);
  await evaluate('OpticsLab.debug.selectEyeMode("2d")');assert.equal(await evaluate('OpticsLab.eye3dStats.live'),0);
 });
};

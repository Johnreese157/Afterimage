'use strict';
module.exports=async api=>{
 const {evaluate,click,ready,sleep,shot,check,assert}=api;
 const set=async(id,value)=>{await evaluate(`{const e=document.getElementById(${JSON.stringify(id)});if(e.type==='checkbox')e.checked=${JSON.stringify(value)};else e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('change',{bubbles:true}));}`);await sleep(80);};
 await click('[data-eye-mode="3d"]');
 await check('blue-iris-closeups-and-open-pupil',async()=>{
  await click('[data-action="expand-eye"]');await set('eye3d-cut',false);await click('[data-eye-camera="front"]');
  await evaluate('{const v=OpticsLab.debug.eye3d;v.camera.zoom=2.3;v.camera.updateProjectionMatrix();v.request();}');await shot('iris-front');
  await set('layer','iris');await shot('iris-isolated-front');
  const appearance=await evaluate(`(()=>{const v=OpticsLab.debug.eye3d,m=v.group.children.find(o=>o.userData.part==='iris'&&o.isMesh),T=OpticsLab.Three,ray=new T.Raycaster(new T.Vector3(-20,0,0),new T.Vector3(1,0,0)),im=m.material.map.image,ctx=im.getContext('2d'),pixels=ctx.getImageData(0,0,im.width,im.height).data;let blue=0,count=0;for(let y=30;y<200;y+=5)for(let x=0;x<im.width;x+=7){const i=(y*im.width+x)*4;blue+=pixels[i+2]>pixels[i];count++;}return {pupilHits:ray.intersectObject(m,false).length,map:[im.width,im.height],blueFraction:blue/count,uv:m.geometry.attributes.uv.count,vertices:m.geometry.attributes.position.count,caps:m.children[0].children.filter(o=>o.isMesh).length};})()`);
  assert.equal(appearance.pupilHits,0);assert.equal(appearance.uv,appearance.vertices);assert.equal(appearance.caps,2);assert.ok(appearance.blueFraction>.95);
  await set('eye3d-cut',true);await evaluate('{const v=OpticsLab.debug.eye3d;v.controls.target.set(3,0,0);v.camera.position.set(-22,8,35);v.camera.lookAt(v.controls.target);v.controls.update();v.request();}');await shot('iris-cutaway');
  await set('eye3d-cut',false);await evaluate('{const v=OpticsLab.debug.eye3d;v.camera.position.set(35,8,20);v.camera.lookAt(v.controls.target);v.controls.update();v.request();}');await shot('iris-back');
  await set('layer','allLayers');await click('[data-eye-camera="oblique"]');await click('[data-action="expand-eye"]');return appearance;
 });
 await check('pupil-clearance-structural-sections-and-immutable-result',async()=>{
  const rows=[];
  for(const structural of [false,true])for(const diameter of [.002,.003,.005]){
   await evaluate(`OpticsLab.debug.update({...OpticsLab.domain.preset('emmetropia'),eyeModel:'${structural?'structural-v2':'reference-v1'}',structCorneaBackXM:.0064,structCorneaBackYM:.0067,pupilM:${diameter}})`);await ready();
   const row=await evaluate(`(()=>{const v=OpticsLab.debug.eye3d,before=JSON.stringify(v.result),m=v.group.children.find(o=>o.userData.part==='iris'&&o.isMesh),p=m.geometry.attributes.position,uv=m.geometry.attributes.uv,expected=v.data.geometry.irisTop[0][1]*1000;let min=Infinity;for(let i=0;i<p.count;i++){if(![p.getX(i),p.getY(i),p.getZ(i),uv.getX(i),uv.getY(i)].every(Number.isFinite))throw Error('Non-finite iris');min=Math.min(min,Math.hypot(p.getY(i),p.getZ(i)));}for(const angle of [-90,0,70,180]){v.state.cutAngle=angle;v.update(v.result,v.options);v.scene.updateMatrixWorld(true);for(const c of m.children[0].children.filter(o=>o.isMesh)){const a=c.geometry.attributes.position;for(let i=0;i<a.count;i++){const point=new OpticsLab.Three.Vector3().fromBufferAttribute(a,i).applyMatrix4(c.matrixWorld);if(Math.abs(v.plane.distanceToPoint(point))>1e-5)throw Error('Section off cut plane');}}}v.state.cutAngle=0;v.update(v.result,v.options);return {min,expected,unchanged:before===JSON.stringify(v.result),structural:m.userData.structural,memory:v.inspect().memory};})()`);
   assert.ok(Math.abs(row.min-row.expected)<1e-5);assert.equal(row.unchanged,true);assert.equal(row.structural,structural);assert.equal(row.memory.textures,2);rows.push({diameter,structural,...row});
  }
  await shot('iris-structural-5mm');await evaluate("OpticsLab.debug.update(OpticsLab.domain.preset('emmetropia'))");await ready();return rows;
 });
 await check('iris-maps-reused-and-released',async()=>{
  await evaluate('globalThis.irisMapsBefore=OpticsLab.debug.eye3d.irisMaps;globalThis.irisDisposals=0;for(const t of Object.values(irisMapsBefore))t.addEventListener("dispose",()=>irisDisposals++);');
  for(let i=0;i<10;i++){await evaluate(`OpticsLab.debug.update({pupilM:${.002+(i%4)*.001}})`);await ready();}
  assert.equal(await evaluate('OpticsLab.debug.eye3d.irisMaps===irisMapsBefore'),true);assert.equal(await evaluate('OpticsLab.debug.eye3d.inspect().memory.textures'),2);
  await evaluate('OpticsLab.debug.selectEyeMode("2d")');assert.equal(await evaluate('irisDisposals'),2);assert.equal(await evaluate('OpticsLab.eye3dStats.live'),0);
  await evaluate('delete globalThis.irisMapsBefore;delete globalThis.irisDisposals;OpticsLab.debug.update(OpticsLab.domain.preset("emmetropia"))');await ready();
 });
 await require('./eye-art-cases.cjs')(api);
};

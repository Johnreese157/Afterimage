'use strict';
module.exports=async({check,evaluate,input,ready,sleep,viewport})=>{
 await check('night-cost-breakdown',async()=>{
   await evaluate('OpticsLab.debug.loadScene(OpticsLab.scene.builtin("nightRoad"))');await sleep(200);await ready();
   return evaluate(`(async()=>{const O=OpticsLab,d=O.debug,rows=[];for(let i=0;i<6;i++){const s=O.domain.make({eyeSphereD:0,eyeCylinderD:-1-i*.25,eyeAxisRad:i*.09,responseMode:'relaxed'});let t=performance.now();const r=O.optics.solve(s),solve=performance.now()-t;t=performance.now();const table=O.render.lut(s,r.responseD,41,129),lut=performance.now()-t;t=performance.now();const lights=O.light.render(d.resource,s,r),light=performance.now()-t;t=performance.now();await d.renderer.drawAsync(s,r,table);const draw=performance.now()-t;t=performance.now();d.renderer.gl.finish();const gpu=performance.now()-t;rows.push({solve,lut,light,draw,gpu,size:[d.renderer.canvas.width,d.renderer.canvas.height]});}return rows;})()`);
 });

 await check('night-update-actual-latency',async()=>{
   await viewport(1440,1000);await sleep(200);await ready();
   return evaluate(`(async()=>{const O=OpticsLab,d=O.debug,rows=[];for(let i=0;i<12;i++){const start=performance.now();d.update({eyeCylinderD:-1-(i%4)*.25,eyeAxisRad:i*.09,responseMode:'relaxed'});const revision=d.store.revision;while(d.result.revision!==revision)await new Promise(requestAnimationFrame);d.renderer.gl?.finish();await new Promise(requestAnimationFrame);rows.push({wall:performance.now()-start,compute:d.timings.at(-1)});}return rows;})()`);
 });
};

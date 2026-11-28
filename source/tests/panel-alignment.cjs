// Observation has its own column. Enlargement preserves uniform scale and controls.
const assert=require('node:assert/strict');
module.exports=async args=>{
 const h=require('./workspace-layout-helpers.cjs')(args),{evaluate,click}=h;
 await h.call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 const guideState=()=>evaluate(`(()=>{const c=document.getElementById('geometry-guides');return {checked:c.checked,grid:!!document.querySelector('#lab-stage rect[fill="url(#geometry-grid)"]'),cup:[...document.querySelectorAll('#lab-stage [data-geometry-point]')].some(e=>e.dataset.geometryPoint.split('/').includes('C')),legend:document.querySelectorAll('.geometry-legend.with-guides span[data-locale-key]').length};})()`);
 const expectGuides=async checked=>assert.deepEqual(await guideState(),{checked,grid:checked,cup:checked,legend:checked?5:0});
 await expectGuides(false);
 const original=await h.capture();
 // Restoring native form values does not fire change. Both page-show paths
 // must reconcile the restored checkbox without changing the exercise.
 for(const persisted of [false,true])for(const checked of [true,false]){
  await evaluate(`document.getElementById('geometry-guides').checked=${checked};window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:${persisted}}))`);
  await expectGuides(checked);assert.equal(await h.capture(),original);
 }
 // A real file:// reload with a pre-pageshow restored form value. Inject only
 // the browser's silent checkbox restoration; leave app code/events intact.
 const restoration=await h.call('Page.addScriptToEvaluateOnNewDocument',{source:`document.addEventListener('DOMContentLoaded',()=>{document.getElementById('geometry-guides').checked=true;},{once:true});`});
 const previous=await evaluate('performance.timeOrigin');
 try{
  await h.call('Page.reload');
  for(let i=0;i<240;i++){
   if(await evaluate(`performance.timeOrigin!==${previous}&&document.readyState==='complete'&&!!globalThis.LAB?.shell?.status().ready`))break;
   await h.sleep(25);
  }
  assert.notEqual(await evaluate('performance.timeOrigin'),previous);
  await expectGuides(true);
 }finally{await h.call('Page.removeScriptToEvaluateOnNewDocument',{identifier:restoration.identifier});}
 for(let i=0;i<200&&await evaluate('LAB.application.status().page==="boot-page"');i++)await h.sleep(25);
 assert.notEqual(await evaluate('LAB.application.status().page'),'boot-page');
 await require('./onboarding-browser.cjs')(h);
 await expectGuides(true);
 await h.show('#lab-stage');await h.shot('geometry-guides-restored.png');
 await click('#geometry-guides');await expectGuides(false);
 const guideLifecycle='fresh, restored, pageshow, persisted pageshow, file reload, workbench entry, toggle';
 await click('[data-action="trace"][data-side="BOTH"]');await click('[data-action="load"]');
 for(const width of [320,430,600,760,1000,1100,1240,1440,1550,1920,2560]){
  await h.viewport(width,1200);await h.show('.original-keyboard');const instrument=await h.box('.lcd-bezel');await h.show('#lab-stage');
  for(const expanded of [false,true]){
   if(expanded)await h.open('preview');
   const m=await evaluate(`(()=>{const s=document.querySelector('#lab-stage>svg'),r=s.getBoundingClientRect(),m=s.getScreenCTM();return {scale:[m.a,m.d],width:r.width,height:r.height,outside:[...s.querySelectorAll('#blank-surface,:scope > path')].filter(e=>{const b=e.getBoundingClientRect();return b.width>0&&(b.left<r.left-1||b.right>r.right+1||b.top<r.top-1||b.bottom>r.bottom+1)}).map(e=>e.id||e.tagName),overflow:document.documentElement.scrollWidth-innerWidth}})()`);
   assert.ok(m.width>0&&m.height>100&&Math.abs(m.scale[0]-m.scale[1])<.0001);assert.deepEqual(m.outside,[]);assert.ok(m.overflow<=1);
   if(width>=1180)assert.deepEqual(await h.box('.lcd-bezel'),instrument,'Enlargement does not move physical panel');
   await click('#geometry-guides');assert.equal(await evaluate('document.querySelectorAll(".geometry-legend.with-guides span[data-locale-key]").length'),5);
   await click('#geometry-guides');if(expanded)await h.close();
   if(width<1180){await h.show('.original-keyboard');assert.deepEqual(await h.box('.lcd-bezel'),instrument,'Returning from narrow preview preserves the actual instrument boundary');await h.show('#lab-stage');}
   h.checks.push({width,expanded,...m});console.log('PASS observation geometry',width,expanded);
  }
  await h.show('#handling-display');
  const transforms=await evaluate('[...document.querySelectorAll(".handling-viewport svg")].filter(s=>s.checkVisibility()).map(s=>{const m=s.getScreenCTM();return [Math.hypot(m.a,m.b),Math.hypot(m.c,m.d)]})');
  assert.ok(transforms.length&&transforms.every(([x,y])=>x>0&&Math.abs(x-y)<.0001));await h.show('#lab-stage');
 }
 const cases=await evaluate('[...document.querySelector("#case-select").options].map(o=>o.value)');
 for(const id of cases){await h.select('case-select',id);await h.close();await h.show('#lab-stage');assert.equal(await evaluate('!!document.querySelector("#lab-stage>svg")'),true);}
 for(const width of [320,430,760,1440,1920]){
  await h.viewport(width,1200);await h.select('practice-mode','independent');await h.close();await h.show('#lab-stage');
  assert.ok(await evaluate(`(()=>{const p=document.querySelector('.process-window').getBoundingClientRect();return [...document.querySelectorAll('.independent-stage>*')].every(e=>{const r=e.getBoundingClientRect();return r.left>=p.left-1&&r.right<=p.right+1})})()`));
  assert.equal(await evaluate('!!document.querySelector("#lab-stage>svg")'),false);await h.select('practice-mode','guided');await h.close();
 }
 h.report('panel-alignment',{previewCasesChecked:cases.length,baselineCompared:false,guideLifecycle});
};

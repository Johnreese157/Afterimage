const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,select,version,errors,requests}){
 const checks=[],action=a=>click('[data-action="'+a+'"]'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
 await evaluate(`window.bevelAudit={};const original=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>(bevelAudit.last=original(c,e));`);
 const state=()=>evaluate('JSON.parse(JSON.stringify(bevelAudit.last.state))');
 await action('screen');for(let i=0;i<3;i++)await action('down');await action('form');assert.equal((await state()).screen,'BEVEL_ADJUST');
 const info=await evaluate(`(()=>{const r=document.querySelector('#lcd [aria-selected="true"]'),b=r.querySelector('rect').getBBox();return {id:r.dataset.menuItem,inside:[...r.querySelectorAll('text')].every(t=>{const x=t.getBBox();return x.x>=b.x&&x.x+x.width<=b.x+b.width+.1;}),font:getComputedStyle(r.querySelector('text')).fontFamily===getComputedStyle(document.querySelector('#lcd')).fontFamily};})()`);
 assert.equal(info.id,'BEVEL_CONSTANT');assert.ok(info.inside&&info.font);checks.push('maintenance entry uses one selected Bevel constant row with original font and aligned value');
 await action('minus');assert.equal((await state()).bevelAdjustment.value,-.05);assert.match(await evaluate('document.querySelector("#lcd").textContent'),/←/);
 await action('bevel-cancel');assert.equal((await state()).bevelAdjustment.value,0);await action('form');await action('plus');assert.match(await evaluate('document.querySelector("#lcd").textContent'),/→/);await action('form');await action('screen');await action('screen');assert.equal((await state()).settings.machining.pnt,0);checks.push('minus and plus show front rear arrows; cancel and SELECT save keep PNT independent');
 await click('#bevel-study [data-demo-id="bevel-adjustment"]');await action('demo-pause');
 await evaluate('document.documentElement.style.scrollbarGutter="stable";document.querySelector("#bevel-study").open=true');await shot('#bevel-study','bevel-adjustment-study.png');
 for(let i=1;i<8;i++)await action('demo-next');
 let s=await state();assert.equal(s.bevelMeasurements.length,2);assert.equal(s.bevelMeasurements[0].error,.3);assert.ok(Math.abs(s.bevelMeasurements[1].error)<.02);assert.match(await evaluate('document.querySelector("#bevel-comparison").textContent'),/run-2/);
 await action('demo-exit');await action('down');assert.equal((await state()).bevelAdjustment.value,.05);assert.equal((await state()).runs.length,0);checks.push('complete two-trial demonstration restores the original workorder and calibration on exit');
 await select('topic-select','gui');await click('#help-content [data-action="demo-start-practice"][data-demo-id="bevel-adjustment"]');
 assert.equal((await state()).screen,'BEVEL_ADJUST');for(let i=0;i<6;i++)await action('minus');await action('form');await action('screen');await action('screen');
 for(const a of ['new-blank','block','mount','clamp','cover','start','finish','cover','clamp','mount'])await action(a);
 assert.equal(await evaluate('document.querySelector("[data-action=bevel-measure]").disabled'),false);
 await evaluate('document.querySelector("#bevel-measured").value=""');await action('bevel-measure');assert.equal((await state()).bevelMeasurements.length,1);assert.match(await evaluate('document.querySelector("#bevel-measure-hint").textContent'),/有效距离/);
 await action('bevel-read');assert.equal(+await evaluate('document.querySelector("#bevel-measured").value'),1.48);await action('bevel-measure');await action('demo-check');assert.equal(await evaluate('LAB.demos.find("bevel-adjustment").check(bevelAudit.last.state).every(x=>x.met)'),true);checks.push('takeover uses physical controls and latest trial; empty measurements reject and valid readings compare');
 const saved=await evaluate(`(()=>{const t=LAB.session.export(bevelAudit.last),r=LAB.session.import(t);return {same:JSON.stringify(r.state)===JSON.stringify(bevelAudit.last.state),version:JSON.parse(t).replayVersion,count:r.state.bevelMeasurements.length};})()`);assert.deepEqual(saved,{same:true,version:23,count:2});checks.push('current replay rule restores both frozen measurement records');
 async function shot(selector,name){await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'start',behavior:'instant'});window.scrollBy(0,-(document.querySelector('#demo-controls').getBoundingClientRect().bottom+12))`);await sleep(80);const clip=await evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:1};})()`);const img=await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});fs.writeFileSync(path.join(root,'test-results',name),Buffer.from(img.data,'base64'));}
 await evaluate('document.documentElement.style.scrollbarGutter="stable";document.querySelector("#bevel-study").open=true');await shot('#bevel-study','bevel-adjustment-comparison.png');
 await action('demo-exit');await action('screen');await action('form');
 for(const width of [320,430,760,1440,1920]){
  await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await sleep(80);
  const m=await evaluate(`(()=>{const p=document.querySelector('#bevel-study'),b=p.getBoundingClientRect();return {overflow:document.documentElement.scrollWidth-innerWidth,inside:[...p.querySelectorAll('input,select,button,svg')].every(e=>{const r=e.getBoundingClientRect();return r.left>=b.left-.5&&r.right<=b.right+.5;}),finite:!(/NaN|Infinity|undefined/.test(p.innerHTML))};})()`);assert.ok(m.overflow<=1&&m.inside&&m.finite,JSON.stringify({width,...m}));
 }
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await sleep(100);await shot('#lcd','bevel-adjustment-lcd.png');checks.push('LCD and study fit five widths without overflow or invalid coordinates');
 assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(x=>/^https?:/.test(x)),[]);checks.push('offline browser has no exceptions or network dependencies');
 fs.writeFileSync(path.join(root,'test-results/bevel-adjustment-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,passed:checks.length,total:7,checks,errors},null,2));checks.forEach(c=>console.log('PASS',c));
};

const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,select,version,errors,requests}){
 const checks=[];const test=async(n,f)=>{await f();checks.push(n);console.log('PASS',n);};
 const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
 async function shot(name,selector){await evaluate(`LAB.application.reveal(${JSON.stringify(selector)});document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'start',behavior:'instant'})`);await settle();const clip=await evaluate(`(()=>{const b=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:b.x+scrollX,y:b.y+scrollY,width:b.width,height:b.height,scale:1}})()`);const r=await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});fs.writeFileSync(path.join(root,'test-results',name),Buffer.from(r.data,'base64'));}
 await evaluate(`window.polController=null;const originalPolDispatch=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>(window.polController=originalPolDispatch(c,e));`);
 await test('offline UI defaults to PLB-2R and physical POL key changes LCD',async()=>{assert.match(await evaluate('document.getElementById("device-model-label").textContent'),/FE-100/);await click('[data-action="trace"][data-side="BOTH"]');await click('[data-action="load"]');await click('[data-action="pol"]');assert.equal(await evaluate('polController.state.settings.polish'),true);assert.match(await evaluate('document.querySelector("[data-lcd-conditions]").textContent'),/(?:^|\s)POL(?:\s|$)/);});
 await test('all 14 rows reachable with stable LCD proportions, guarded read-only differential',async()=>{
  await evaluate('document.getElementById("polishing-study").open=true');const ids=await evaluate('LAB.polishing.items.map(x=>x.id)');
  for(const id of ids){await select('pol-item',id);await click('[data-action="pol-open"]');assert.equal(await evaluate('polController.state.screen'),await evaluate(`LAB.polishing.items.find(x=>x.id===${JSON.stringify(id)}).screen`));assert.match(await evaluate('document.getElementById("lcd").innerHTML'),/viewBox="0 0 640 360"/);assert.ok(!/NaN|undefined/.test(await evaluate('document.getElementById("handling-display").textContent+document.getElementById("lcd").textContent')));if(id==='POL_DIFFERENTIAL_PC')assert.equal(await evaluate('document.querySelector("[data-action=pol-plus]").disabled'),true);else{await click('[data-action="pol-plus"]');assert.equal(await evaluate(`LAB.polishing.value(polController.state,${JSON.stringify(id)})`),.05);}await click('[data-action="pol-cancel"]');}
 });
 await test('physical POL calibration controls and desktop screen are legible',async()=>{await select('pol-item','POL_AXIS_bevel');await click('[data-action="pol-open"]');await shot('polishing-axis-desktop.png','#handling-display');await shot('polishing-study-desktop.png','#polishing-study');await click('[data-action="pol-cancel"]');});
 await test('legacy PC restore retains POL guard while new practices only offer PLB-2R',async()=>{
  await require('./legacy-pc-browser.cjs')({evaluate});
  assert.match(await evaluate('document.getElementById("device-model-label").textContent'),/PC/);
  const before=await evaluate('document.getElementById("lcd").innerHTML');await click('[data-action="pol"]');assert.equal(await evaluate('document.getElementById("lcd").innerHTML'),before);assert.equal(await evaluate('document.getElementById("polishing-study").hidden'),true);
  await click('[data-action="settings"]');
  for(const language of ['zh-CN','en','ja']){
   await evaluate('LAB.locale.set('+JSON.stringify(language)+')');
   assert.equal(await evaluate('document.querySelector("#device-model")'),null,'Single offered model needs no selector');
   assert.equal(await evaluate('document.querySelector("#new-device")'),null,'New practice has no redundant model choice');
   assert.equal(await evaluate('document.querySelector("[data-action=model-new]")'),null,'No duplicate new-practice action in settings');
   assert.equal(await evaluate('LAB.session.import(LAB.application.capture().payload).state.deviceType||"PC"'),'PC');
   await shot('model-options-'+language+'.png','#settings-dialog');
  }
  await evaluate('LAB.locale.set("zh-CN");document.getElementById("settings-dialog").close();LAB.application.navigate("new-page")');await click('[data-shell="new-start"]');if(await evaluate('document.getElementById("shell-dialog").open'))await click('#shell-discard');
  for(let i=0;i<160&&!await evaluate('LAB.session.import(LAB.application.capture().payload).state.deviceType==="PLB-2R"');i++)await new Promise(r=>setTimeout(r,25));
  assert.match(await evaluate('document.getElementById("device-model-label").textContent'),/FE-100/);
 });
 await test('standard fixture buttons create real custom workorders and completed POL animation',async()=>{
  await click('[data-action="pol-square"]');await click('[data-action="trace"][data-side="BOTH"]');await click('[data-action="load"]');assert.equal(await evaluate('polController.state.caseData.custom'),true);await click('[data-action="pol"]');await select('speed-select','2');for(const a of ['block','mount','clamp','cover','start'])await click(`[data-action="${a}"]`);
  await evaluate(`new Promise((resolve,reject)=>{const deadline=performance.now()+10000;const poll=()=>{if(document.getElementById('handling-display').dataset.stage==='POLISH')return resolve(true);if(performance.now()>deadline)return reject(Error('POLISH animation never reached'));setTimeout(poll,25);};poll();})`);
  await click('[data-action="stop"]');assert.equal(await evaluate('polController.state.phase'),'stopped');assert.equal(await evaluate('document.querySelector("[data-handling-part=polish-tool]").style.opacity'),'1');
  await shot('polishing-active-wheel.png','#handling-display');await click('[data-action="start"]');await click('[data-action="finish"]');assert.equal(await evaluate('polController.state.phase'),'complete');assert.equal(await evaluate('polController.state.service.counts.POL'),1);assert.equal(await evaluate('polController.state.runs[0].result.polishing.physicalQualityPredicted'),false);
  await shot('polishing-completed.png','#polishing-study');
 });
 await test('real dressing controls require soak and retain inertia lock after STOP',async()=>{
  for(const a of ['cover','clamp','mount'])await click(`[data-action="${a}"]`);
  await click('[data-action="screen"]');for(let i=0;await evaluate('polController.state.menuCursor')!=='DRESSING'&&i<10;i++)await click('[data-action="down"]');await click('[data-action="form"]');
  await select('dress-wheel','POLISH');await select('dress-tool','WA4000');await click('[data-action="dress-select"]');await click('[data-action="start"]');assert.equal(await evaluate('polController.state.maintenance.dressing.running'),false);
  await click('[data-action="dress-soak"]');await click('[data-action="start"]');assert.equal(await evaluate('polController.state.maintenance.dressing.running'),true);await click('[data-action="power-cycle"]');assert.equal(await evaluate('polController.state.screen'), 'DRESSING');assert.equal(await evaluate('polController.state.maintenance.dressing.running'),true);await shot('polishing-dressing.png','#handling-display');await click('[data-action="stop"]');await click('[data-action="form"]');assert.equal(await evaluate('polController.state.screen'),'DRESSING');
  await evaluate(`new Promise((resolve,reject)=>{const deadline=performance.now()+5000;const poll=()=>{if(polController.state.maintenance.dressing.coasting===0)return resolve(true);if(performance.now()>deadline)return reject(Error('inertia never ended'));setTimeout(poll,25);};poll();})`);await click('[data-action="form"]');assert.equal(await evaluate('polController.state.screen'),'MENU');
 });
 await test('mobile retains screen aspect, no page overflow or stretched SVG',async()=>{await call('Emulation.setDeviceMetricsOverride',{width:430,height:1000,deviceScaleFactor:1,mobile:false});await settle();assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true);assert.equal(await evaluate('document.querySelector("#handling-display svg").getAttribute("viewBox")'),'0 0 480 224');await shot('polishing-study-mobile.png','#polishing-study');});
 await test('browser has no uncaught errors or network dependencies',async()=>{assert.deepEqual(errors,[]);assert.ok(!requests.some(u=>/^https?:/.test(u)));});
 fs.writeFileSync(path.join(root,'test-results/polishing-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,passed:checks.length,total:8,checks,errors},null,2));
};

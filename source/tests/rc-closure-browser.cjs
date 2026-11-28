const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,select,version,errors,requests}){
 const checks=[],sleep=ms=>new Promise(r=>setTimeout(r,ms)),action=a=>click('[data-action="'+a+'"]');
 const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
 await evaluate(`window.rcAudit={};const original=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>(rcAudit.last=original(c,e));`);
 const state=()=>evaluate('JSON.parse(JSON.stringify(rcAudit.last.state))');
 const tc=async()=> (await state()).tracerCalibration;
 // Use the real button without the old suites' ordinary-frame installation helper.
 const trace=side=>evaluate(`document.querySelector('[data-action=trace][data-side=${side}]').click()`);
 async function check(name,fn){await fn();checks.push(name);console.log('PASS',name);}
 async function shot(name){await evaluate('LAB.application.reveal("#handling-display");document.querySelector("#handling-display").scrollIntoView({block:"center"})');const clip=await evaluate('(()=>{const b=document.querySelector("#handling-display").getBoundingClientRect();return {x:b.x+scrollX,y:b.y+scrollY,width:b.width,height:b.height,scale:1}})()');const image=await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});fs.writeFileSync(path.join(root,'test-results',name),Buffer.from(image.data,'base64'));}
 await check('standard-frame controls run real timed calibration without premature transfer',async()=>{
  await action('reset');await evaluate('document.querySelector("#tracer-calibration").open=true');
  await action('tc-setup');await action('tc-install');await action('tc-enter');
  assert.equal((await tc()).status,'armed');await trace('BOTH');assert.equal((await tc()).status,'running');
  await action('load');assert.equal((await tc()).loaded,false);
  const before=await evaluate('document.querySelector("[data-tc=probe]").getAttribute("cx")');
  await sleep(400);assert.notEqual(await evaluate('document.querySelector("[data-tc=probe]").getAttribute("cx")'),before);
  await shot('rc-calibration-active.png');
  for(let i=0;i<120&&(await tc()).status==='running';i++)await sleep(100);
  assert.equal((await tc()).status,'calibrated');assert.ok((await tc()).factor.FRAME<1);
  await action('load');assert.equal((await tc()).loaded,false);
 });
 await check('separate remeasurement and DATA MENU display documented standard lengths',async()=>{
  await action('tc-verify');assert.equal((await tc()).status,'verifying');await action('tc-finish');
  assert.equal((await tc()).readings.passed,true);await action('load');await action('screen');
  assert.equal((await state()).screen,'MENU');assert.match(await evaluate('document.querySelector("#lcd").textContent'),/162\.83/);
  assert.equal((await state()).loaded,false);await shot('rc-calibration-verified.png');
  await action('tc-remove');assert.equal(await evaluate('document.querySelector(".tracer-calibration-scene").hidden'),true);
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".handling-viewport > svg")).display'),'block');
 });
 await check('combination-key entry and deviation cancellation preserve compensation',async()=>{
  await action('reset');await evaluate('document.querySelector("#tc-drift").value="1.5"');await action('tc-setup');await action('tc-install');
  await evaluate(`document.querySelector('[data-action=trace][data-side=L]').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerId:1}));document.querySelector('[data-action=trace][data-side=R]').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerId:2}));document.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:2}));`);
  assert.equal((await tc()).status,'armed');await trace('BOTH');assert.equal((await tc()).status,'confirm');
  // The first click belongs to the earlier held pointer and is intentionally suppressed.
  await trace('L');await trace('L');assert.equal((await tc()).status,'ready');assert.equal((await tc()).factor.FRAME,1);await action('tc-remove');
 });
 await check('standard-pattern verification uses one eye and an independent calibration bank',async()=>{
  await select('tc-fixture','PATTERN');await action('tc-install');await action('tc-enter');await trace('BOTH');await action('tc-finish');await action('tc-verify');await action('tc-finish');
  const d=await tc();assert.equal(d.readings.L,null);assert.equal(d.readings.tolerance,.1);
  assert.equal(await evaluate('document.querySelector("[data-tc=left]").style.display'),'none');await shot('rc-calibration-pattern.png');
 });
 await check('calibration scene scales uniformly inside flexible observation areas across viewport widths',async()=>{
  await evaluate('document.querySelector("#daily-care").open=true;document.querySelector("#fault-reference").open=true');
  for(const width of [320,430,760,1440,1920]){
   await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
   // Narrow workspaces display one pane at a time. Measure each real surface
   // while visible, instead of dividing the hidden instrument's zero bounds.
   await evaluate('LAB.application.reveal("#lcd")');await settle();
   const lcd=await evaluate('(()=>{const e=document.querySelector("#lcd .lcd-screen"),r=e.getBoundingClientRect();return {visible:e.checkVisibility(),size:[r.width,r.height]};})()');
   assert.ok(lcd.visible&&lcd.size.every(n=>n>0),'Calibration LCD is actually displayed before measuring its ratio');
   await evaluate('LAB.application.reveal(".tracer-calibration-scene")');await settle();
   assert.equal(await evaluate('document.querySelector(".tracer-calibration-scene").checkVisibility()'),true,'Calibration is actually displayed before measuring its transformed bounds');
   const dims=await evaluate(`(()=>{const s=document.querySelector(".tracer-calibration-scene svg"),b=s.getBoundingClientRect(),v=document.querySelector(".handling-viewport").getBoundingClientRect(),box=s.viewBox.baseVal,m=s.getScreenCTM(),host=s.closest('.workspace-viewport')||s.closest('.workspace-layer-body'),h=host.getBoundingClientRect(),points=[[box.x,box.y],[box.x+box.width,box.y],[box.x,box.y+box.height],[box.x+box.width,box.y+box.height]].map(([x,y])=>new DOMPoint(x,y).matrixTransform(m)),paint={left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),top:Math.min(...points.map(p=>p.y)),bottom:Math.max(...points.map(p=>p.y))};return {b:[b.width,b.height],v:[v.width,v.height],viewBox:[box.x,box.y,box.width,box.height],matrix:[m.a,m.b,m.c,m.d],aspect:s.preserveAspectRatio.baseVal.align,paint,inside:paint.left>=h.left-1&&paint.right<=h.right+1&&paint.top>=h.top-1&&paint.bottom<=h.bottom+1&&paint.left>=b.left-1&&paint.right<=b.right+1&&paint.top>=b.top-1&&paint.bottom<=b.bottom+1,page:document.documentElement.scrollWidth,w:innerWidth}})()`);
   dims.lcd=lcd.size;
   assert.deepEqual(dims.viewBox,[0,0,480,224],'Calibration retains native scene coordinates');
   assert.ok(dims.matrix[0]>0&&Math.abs(dims.matrix[0]-dims.matrix[3])<.001&&Math.abs(dims.matrix[1])<.001&&Math.abs(dims.matrix[2])<.001&&dims.aspect!==1,'Calibration scene scales uniformly without stretching or rotation: '+JSON.stringify(dims));
   assert.ok(dims.inside,'Complete transformed calibration scene fits observation: '+JSON.stringify(dims));assert.ok(Math.abs(dims.lcd[0]/dims.lcd[1]-640/360)<.02,JSON.stringify(dims));
   assert.ok(dims.page<=dims.w+1,JSON.stringify(dims));assert.ok(dims.b.every((n,i)=>Math.abs(n-dims.v[i])<1));
  }
  await shot('rc-calibration-wide.png');await action('tc-remove');
 });
 await check('measurement warning stays inside LCD and stops without creating a finished lens',async()=>{
  await action('reset');await select('case-select','blank-too-small');await click('[data-action=trace][data-side=BOTH]');
  for(const a of ['load','block','mount','clamp','cover','start','finish'])await action(a);
  assert.equal((await state()).workflow.step,'SIZE_WARNING');assert.equal((await state()).runs.length,0);
  assert.ok(await evaluate('document.querySelector("[data-lcd-mark=insufficient-outline]")!==null'));
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".measurement-warning")).animationName'),'none');
  await action('start');assert.equal((await state()).workflow.step,'SIZE_WARNING');await action('stop');assert.equal((await state()).phase,'clamped');assert.equal((await state()).runs.length,0);
  assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);
 });
 fs.writeFileSync(path.join(root,'test-results/rc-closure-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,passed:checks.length,total:6,checks,errors},null,2));
};

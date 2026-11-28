const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,select,version,errors,requests}){
 const checks=[],sleep=ms=>new Promise(r=>setTimeout(r,ms)),action=a=>click('[data-action="'+a+'"]');
 // Drive the real app RAF with deterministic engine increments, without an independent renderer clock.
 await evaluate(`window.processAudit={advance:0};const dispatch=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>{if(e.type==='TICK'){e={...e,delta:processAudit.advance};processAudit.advance=0;}processAudit.last=dispatch(c,e);return processAudit.last;};`);
 const advance=async delta=>{await evaluate('processAudit.advance='+delta);await sleep(100);assert.equal(await evaluate('processAudit.advance'),0);};
 const read=()=>evaluate(`(()=>{const r=document.querySelector('#handling-display'),q=n=>r.querySelector('[data-handling-part="'+n+'"]');return {stage:r.dataset.stage,contact:r.dataset.contact,probe:+r.dataset.probe,rig:q('rig').style.transform,front:q('front-probe').getAttribute('d'),rear:q('rear-probe').getAttribute('d'),spin:q('spin').getAttribute('d'),wheel:q('wheel-spin').getAttribute('d'),face:q('face').getAttribute('d'),cover:r.dataset.cover,note:r.querySelector('.handling-message').textContent,invalid:/NaN|Infinity|undefined/.test(r.innerHTML)};})()`);
 const shot=async name=>{
  await evaluate(`LAB.application.reveal("#handling-display")`);await sleep(80);
  // Capture beyond the viewport can remove the scrollbar; reserve its gutter to avoid a 15px crop shift.
  await evaluate("document.documentElement.style.scrollbarGutter='stable'");await sleep(50);
  const clip=await evaluate(`(()=>{const r=document.querySelector('#handling-display').getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:2};})()`);
  const s=await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});
  fs.writeFileSync(path.join(root,'test-results/handling-'+name+'.png'),Buffer.from(s.data,'base64'));
  await evaluate("document.documentElement.style.removeProperty('scrollbar-gutter')");await sleep(50);
 };
 async function prepare(gui=false){await action('reset');await click('[data-action="trace"][data-side="BOTH"]');await action('load');if(gui)await action('mode');await action('block');await action('mount');await action('clamp');await action('cover');await action('start');await sleep(680);}
 await prepare();let m=await read();assert.equal(m.stage,'MEASURE');assert.equal(m.contact,'false');assert.equal(m.cover,'closed');assert.match(m.rig,/-28/);
 await advance(.065);const first=await read();assert.equal(first.probe,1);await advance(.06);m=await read();assert.notEqual(m.front,first.front);assert.notEqual(m.rear,first.rear);assert.notEqual(m.spin,first.spin);assert.equal(m.wheel,first.wheel,'Measurement does not spin grinding wheel');await shot('measure');
 await advance(.065);assert.ok((await read()).probe<.4);checks.push('START raises cutaway and two feelers extend track and withdraw before roughing');
 await advance(.12);m=await read();assert.equal(m.stage,'ROUGH');assert.equal(m.contact,'true');assert.equal(m.probe,0);await shot('rough');
 await advance(.13);const moving=await read();assert.notEqual(moving.spin,m.spin);assert.notEqual(moving.wheel,m.wheel);assert.notEqual(moving.face,m.face);checks.push('roughing moves lens and wheel and reveals actual case outline');
 await action('stop');const stopped=await read();await sleep(350);assert.deepEqual(await read(),stopped);assert.equal(await evaluate('processAudit.last.state.phase'),'stopped');await action('start');await advance(.08);assert.notEqual((await read()).wheel,stopped.wheel);checks.push('STOP freezes exact mechanism and START continues');
 await action('stop');await action('cover');await sleep(850);
 assert.equal((await read()).cover,'open');assert.ok(await evaluate(`(()=>{const r=document.querySelector('#handling-display'),s=r.querySelector('svg').getBoundingClientRect(),c=r.querySelector('[data-handling-part="cover"]').getBoundingClientRect();return c.top>=s.top-1&&c.right<=s.right+1;})()`),'Raised open cover remains in viewport');
 await action('cover');await action('start');
 await advance(.29);m=await read();assert.equal(m.stage,'FINISH');assert.equal(m.contact,'true');await action('finish');await sleep(850);m=await read();assert.equal(m.stage,'complete');assert.equal(m.contact,'false');assert.match(m.rig,/0px, ?0px/);checks.push('stopped cover controls remain usable; finishing and completion retract mechanism');
 await prepare(true);await advance(.3);m=await read();assert.equal(m.stage,'WAIT');assert.equal(m.contact,'false');assert.equal(m.probe,0);const wait=m;await action('finish');await sleep(200);assert.deepEqual(await read(),wait);await action('plus');await sleep(250);assert.deepEqual(await read(),wait);await shot('wait');await action('form');await action('start');await advance(.1);assert.equal((await read()).stage,'ROUGH');checks.push('GUI confirmation and LCD-only section scan never grind or rotate physical lens');
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await sleep(100);const reduced=await read();await advance(.12);assert.equal((await read()).wheel,reduced.wheel);assert.equal(await evaluate("document.querySelector('#handling-display').getAnimations({subtree:true}).length"),0);await action('reset');checks.push('reduced motion shows stages without spinning and reset cancels processing view');
 // Read-only projections across every verified demo also exercise GROOVE/SFB/RETOUCH/REMEASURE.
 const projection=await evaluate(`(()=>{const E=LAB.engine,H=LAB.handlingView,P=LAB.demoPlayer,seen=new Set(),bad=[];for(const d of LAB.demos.definitions){const demo=P.create(d.id);for(let i=0;i<d.steps.length;i++){if(i)P.next(demo);const s=demo.controller.state,before=JSON.stringify(s);for(let p=0;p<1;p+=.031){if(!s.snapshot)continue;const sample={...s,phase:'running',progress:p};const v=H.project(sample);if(v.stage)seen.add(v.stage);if(!Number.isFinite(v.local)||!Number.isFinite(v.turn)||v.grinding&&v.measuring)bad.push(d.id);}if(before!==JSON.stringify(s))bad.push('mutated');}}return {seen:[...seen],bad};})()`);
 assert.deepEqual(projection.bad,[]);for(const stage of ['MEASURE','ROUGH','FINISH','GROOVE','SFB','RETOUCH'])assert.ok(projection.seen.includes(stage),stage);
 checks.push('all configured demo plans yield finite read-only projections including groove SFB and retouch');
 // Render secondary stages and remeasurement at narrow and wide widths, checking SVG extents.
 for(const width of [320,1440]){
  await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
  const result=await evaluate(`(()=>{const r=document.querySelector('#handling-display'),v=LAB.handlingView.create(r),E=LAB.engine;const bad=[];for(const stage of ['MEASURE','REMEASURE','GROOVE','SFB','RETOUCH']){const s={...E.initial(),phase:'running',mounted:true,clamped:true,coverClosed:true,progress:stage==='MEASURE'?.1:stage==='RETOUCH'?.4:.87,workflow:{plan:stage==='MEASURE'?['MEASURE','ROUGH','FINISH']:stage==='RETOUCH'?['RETOUCH','FINISH']:['MEASURE','ROUGH',stage]},snapshot:{operation:stage==='RETOUCH'?'RETOUCH':null,settings:{material:'PLA'},parameters:{}}};v.update(s,{epoch:1,reducedMotion:true});if(/NaN|Infinity|undefined/.test(r.innerHTML))bad.push(stage);const svg=r.querySelector('svg'),box=svg.getBoundingClientRect();if(box.width<150||box.height<65)bad.push('size');for(const n of r.querySelectorAll('[data-handling-part="front-probe"],[data-handling-part="rear-probe"],[data-handling-part="wheel"],[data-handling-part="face"]')){const b=n.getBBox();if(![b.x,b.y,b.width,b.height].every(Number.isFinite))bad.push('bounds');}}v.destroy();return {bad,overflow:document.documentElement.scrollWidth-innerWidth};})()`);
  assert.deepEqual(result.bad,[]);assert.ok(result.overflow<=1);
  await shot('secondary-'+width);
 }
 checks.push('secondary tools and remeasurement render finitely at desktop and narrow widths');
 assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);
 fs.writeFileSync(path.join(root,'test-results/handling-process-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,passed:checks.length,total:8,checks,errors},null,2));checks.forEach(c=>console.log('PASS',c));
};

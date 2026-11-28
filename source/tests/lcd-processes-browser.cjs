'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,select,version,errors,requests}){
 const checks=[],action=a=>click('[data-action="'+a+'"]'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
 await evaluate(`(()=>{window.processAudit={};const dispatch=LAB.session.dispatch,create=LAB.demoPlayer.create;LAB.session.dispatch=(c,e)=>{processAudit.previous=c;processAudit.last=dispatch(c,e);return processAudit.last;};LAB.demoPlayer.create=id=>(processAudit.run=create(id));})()`);
 await action('trace');await action('load');await evaluate('processAudit.original=processAudit.last');
 async function begin(id,topic){await select('topic-select',topic);await click('[data-action="demo-start"][data-demo-id="'+id+'"]');await action('demo-pause');}
 const state=()=>evaluate('processAudit.run.controller.state');
 async function until(expression){for(let i=0;i<100;i++){if(await evaluate(expression))return;await sleep(100);}throw Error('process timeout: '+expression);}
 async function geometry(){
  // A demonstration may show reference content on narrow screens. Measure the
  // instrument only after explicitly returning to its existing operation pane.
  await evaluate('LAB.application.reveal("#lcd")');
  await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const b=await evaluate(`(()=>{const svg=document.querySelector('#lcd .lcd-screen'),r=svg.getBoundingClientRect();return {overflow:document.documentElement.scrollWidth-innerWidth,ratio:r.width/r.height,bad:/NaN|undefined|Infinity/.test(svg.innerHTML),texts:[...svg.querySelectorAll(':scope > g[data-lcd-field] > text,:scope > text')].map(e=>{const b=e.getBBox();return [b.x,b.y,b.x+b.width,b.y+b.height];})};})()`);
  assert.ok(b.overflow<=1);assert.ok(Math.abs(b.ratio-640/360)<.01);assert.equal(b.bad,false);assert.ok(b.texts.every(([x,y,r,b])=>x>=0&&y>=0&&r<=640&&b<=360));
 }
 async function exit(){await action('demo-exit');await action('down');assert.equal(await evaluate('processAudit.previous===processAudit.original'),true);await evaluate('processAudit.original=processAudit.last');}
 async function shot(name){await evaluate('document.querySelector("#lcd").scrollIntoView({block:"center",behavior:"instant"})');const clip=await evaluate(`(()=>{const r=document.querySelector('#lcd').getBoundingClientRect();return {x:r.left+scrollX,y:r.top+scrollY,width:r.width,height:r.height,scale:1};})()`);const shot=await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});fs.writeFileSync(path.join(root,'test-results',name),Buffer.from(shot.data,'base64'));}
 for(const [id,topic] of [['ex-rear','ex'],['sfb-cycle','sfb']]){
  for(const width of [320,1000,1440]){
   await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await begin(id,topic);
   const count=await evaluate('processAudit.run.definition.steps.length');
   for(let i=0;i<count;i++){if(i)await action('demo-next');await geometry();assert.equal(await evaluate('!!document.querySelector(".demo-highlight")'),true,id+' target '+i);}
   assert.equal(await evaluate('processAudit.run.status'),'complete');assert.equal(await evaluate('processAudit.run.definition.check(processAudit.run.controller.state).every(x=>x.met)'),true);await exit();
  }
  await select('topic-select',topic);await click('[data-action="demo-start-practice"][data-demo-id="'+id+'"]');
  if(id==='ex-rear'){await action('plus');await sleep(250);await action('form');}
  await action('start');await action('finish');await action('demo-check');
  assert.equal(await evaluate('document.querySelector("#demo-check-result").textContent.includes("○")'),false,id+' actual practice');
  await exit();
  checks.push(id+': every step finite at three widths; actual controls complete practice; original restored');
 }
 await begin('ex-rear','ex');await action('demo-next');await action('demo-next');assert.equal((await state()).phase,'awaiting');
 await action('demo-play');await until('processAudit.run.transition?.elapsed>150');
 const line=()=>evaluate('document.querySelector("[data-lcd-mark=section-line]").getAttribute("d")');
 const before=await line();await sleep(300);await action('demo-pause');assert.notEqual(await line(),before);
 const frozen=await evaluate('JSON.stringify(processAudit.run.controller)'),lcd=await evaluate('document.querySelector("#lcd").innerHTML');
 await sleep(400);assert.equal(await evaluate('JSON.stringify(processAudit.run.controller)'),frozen);assert.equal(await evaluate('document.querySelector("#lcd").innerHTML'),lcd);
 await shot('lcd-ex.png');checks.push('EX autoplay rotates shared LCD; pause freezes exact engine and SVG');
 await action('demo-play');await until('!processAudit.run.transition');await action('demo-pause');assert.equal(await evaluate('processAudit.run.index'),3);assert.equal((await state()).phase,'awaiting');
 await action('demo-next');await action('demo-next');assert.equal((await state()).phase,'complete');await exit();checks.push('resume completes the same step and requires the scripted START confirmation');
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await begin('sfb-cycle','sfb');await action('demo-next');await action('demo-play');await until('processAudit.run.transition?.elapsed>500');await action('demo-pause');
 const partial=(await state()).progress;assert.ok(partial>0&&partial<.3);await action('demo-next');assert.equal((await state()).progress,.3);
 await action('demo-next');assert.match(await evaluate('document.querySelector("#stage-label").textContent'),/精磨/);
 await action('demo-next');assert.match(await evaluate('document.querySelector("#stage-label").textContent'),/安全倒角/);
 await action('demo-next');await shot('lcd-sfb.png');await exit();checks.push('reduced motion retains timed progress, FINISH/SFB labels and manual-next endpoint');
 await begin('groove-walls','groove');for(let i=0;i<7;i++)await action('demo-next');await geometry();await shot('lcd-groove.png');assert.match(await evaluate('document.querySelector("#lcd-model-note").textContent'),/实际前壁/);await exit();checks.push('GROOVE includes original fields, stable section and external wall margins');
 // Exit during a live transition, then wait past both clocks; neither may overwrite the original.
 await begin('sfb-cycle','sfb');await action('demo-next');await action('demo-play');await until('processAudit.run.transition?.elapsed>150');await exit();
 const restored=await evaluate('JSON.stringify(processAudit.last)');await sleep(2900);assert.equal(await evaluate('JSON.stringify(processAudit.last)'),restored);checks.push('exit mid-animation cancels both clocks and restores the untouched original');
 assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);checks.push('actual offline release has no runtime exceptions or external requests');
 fs.writeFileSync(path.join(root,'test-results/lcd-processes-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version.product,passed:checks.length,total:8,checks,errors},null,2));
 console.log('PASS LCD processes browser',checks.length,'groups');
};

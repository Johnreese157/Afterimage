'use strict';
const assert=require('node:assert/strict');
module.exports=async args=>{
 const {evaluate,select,checks}=args;
 const H=require('./workspace-layout-helpers.cjs')(args),{pointer,settle,sleep,show,viewport,shot}=H;
 const wait=async expression=>{for(let i=0;i<100;i++){if(await evaluate(expression))return;await sleep(20);}throw Error('Demo modal timeout: '+expression);};
 const action=name=>pointer('#demo-controls [data-action="demo-'+name+'"]');
 const progress=()=>evaluate('document.getElementById("demo-progress").textContent');
 const check=async(name,run)=>{await run();checks.push(name);console.log('PASS',name);};
 await viewport(1366,900);
 await evaluate('window.modalDemoAudit={bar:document.getElementById("demo-controls")}');
 const original=()=>evaluate('({payload:LAB.application.capture().payload,dirty:LAB.application.status().dirty})');
 async function begin(id){
  const topic=await evaluate(`LAB.demos.find(${JSON.stringify(id)}).topics[0]`);
  await show('#topic-select');await select('topic-select',topic);await settle();
  await pointer('#help-content [data-action="demo-start"][data-demo-id="'+id+'"]');await settle();
  await action('pause');await settle();
 }
 async function panel(key,selector){
  // Reveal the existing read-only tool through the application's public UI
  // projection; the demonstration controller and machinery are untouched.
  await show(selector);
  await wait('document.getElementById("workspace-layer").open&&document.getElementById("workspace-layer").dataset.panel==='+JSON.stringify(key));
  assert.equal(await evaluate('document.getElementById("demo-controls").parentElement.id'),'workspace-layer');
  assert.equal(await evaluate('document.querySelectorAll("#demo-controls").length===1&&document.getElementById("demo-controls")===modalDemoAudit.bar'),true);
 }
 let before;
 await check('Maintenance modal retains the single live demo bar for pointer pause, play, next and restart',async()=>{
  before=await original();await begin('calibrate-wheelheight');await panel('maintenance','#maintenance-study');
  const paused=await progress();await sleep(2750);assert.equal(await progress(),paused);
  await action('next');assert.notEqual(await progress(),paused);assert.equal(await evaluate('document.getElementById("workspace-layer").dataset.panel'),'maintenance');
  const beforePlay=await progress();await action('play');
  await wait('document.getElementById("demo-progress").textContent!=='+JSON.stringify(beforePlay));
  await wait('document.querySelector("[data-action=demo-play]").disabled===false');
  const reading=await progress();await sleep(2800);assert.equal(await progress(),reading,'Explanation waits for the reader');
  await action('restart');await action('pause');assert.match(await progress(),/1 \/ 7/);
  await shot('demo-modal-maintenance.png');
  await H.close();assert.equal(await evaluate('LAB.application.status().demo'),true,'Closing a tool must not exit its demonstration');
  assert.notEqual(await evaluate('document.getElementById("demo-controls").parentElement.id'),'workspace-layer');
  await panel('maintenance','#maintenance-study');
 });
 await check('Modal practice, check and exit restore the original history and usable focus without a leftover timer',async()=>{
  await action('practice');await panel('maintenance','#maintenance-study');await action('check');
  assert.equal(await evaluate('document.getElementById("demo-check-result").hidden'),false);
  // Exit directly from the top layer, with autoplay scheduled, so cancellation
  // is checked after the old callback's normal deadline.
  await action('restart');await panel('maintenance','#maintenance-study');await action('exit');await settle();
  assert.deepEqual(await original(),before);assert.equal(await evaluate('LAB.application.status().demo'),false);
  assert.equal(await evaluate('document.querySelectorAll(".demo-highlight").length'),0);
  assert.equal(await evaluate('(()=>{const e=document.activeElement,d=document.getElementById("workspace-layer");return e!==document.body&&e.getClientRects().length>0&&(!d.open||d.contains(e));})()'),true);
  await sleep(2750);assert.deepEqual(await original(),before);assert.equal(await evaluate('document.getElementById("demo-controls").hidden'),true);
 });
 for(const [key,selector] of [['section','#section-panel'],['assessment','#assessment-panel']]){
  await check('Completed demonstration exits directly from '+key+' modal and restores original practice',async()=>{
   const saved=await original();await begin('size-retouch');
   const count=await evaluate('LAB.demos.find("size-retouch").steps.length');for(let i=1;i<count;i++)await action('next');
   assert.equal(await evaluate('document.querySelector("[data-action=demo-next]").disabled'),true);
   await panel(key,selector);assert.equal(await evaluate(`document.querySelector(${JSON.stringify(selector)}).hidden`),false);
   await action('exit');await settle();assert.deepEqual(await original(),saved);assert.equal(await evaluate('LAB.application.status().demo'),false);
  });
 }
 await check('Chinese, English and Japanese modal demo controls remain directly reachable at 360 pixels',async()=>{
  for(const language of ['zh-CN','en','ja']){
   await evaluate(`LAB.locale.set(${JSON.stringify(language)})`);await viewport(360,800);await begin('calibrate-wheelheight');await panel('maintenance','#maintenance-study');
   const geometry=await evaluate('(()=>{const d=document.getElementById("workspace-layer"),b=document.getElementById("demo-controls"),r=b.getBoundingClientRect(),body=d.querySelector(".workspace-layer-body").getBoundingClientRect();return {overflow:d.scrollWidth-d.clientWidth,bodyHeight:body.height,barHeight:r.height,buttons:[...b.querySelectorAll("button")].map(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right};})};})()');
   assert.ok(geometry.overflow<=1,language+' modal overflow');assert.ok(geometry.bodyHeight>=140,language+' leaves tool content visible');assert.ok(geometry.buttons.every(r=>r.left>=0&&r.right<=360),language+' demo buttons fit');
   await action('next');await action('restart');await action('pause');
   if(language==='ja')await shot('demo-modal-japanese-360.png');
   await action('exit');await settle();assert.equal(await evaluate('LAB.application.status().demo'),false);
  }
  await evaluate('LAB.locale.set("zh-CN")');await viewport(1440,1000);
 });
};

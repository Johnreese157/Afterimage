// Topic selection preserves reading bookmarks; explicit heading and follow-up
// navigation must remain reachable through real pointer interaction.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async function({root,file,call,evaluate,select,version,errors,requests}){
 const checks=[];
 async function physicalClick(selector){
  await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({behavior:'instant',block:'nearest'});new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`);
  const point=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw Error('Missing '+${JSON.stringify(selector)});e.scrollIntoView({behavior:'instant',block:'center'});const b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;return {x,y,hit:e.contains(document.elementFromPoint(x,y))};})()`);
  if(!point.hit){
   console.log('POINTER MISS',selector,JSON.stringify(point),await evaluate(`(()=>{const h=document.elementFromPoint(${point.x},${point.y});return {hit:h?.outerHTML.slice(0,300),scrollY,viewport:[innerWidth,innerHeight],panel:document.querySelector('#learning-panel').getBoundingClientRect().toJSON()};})()`));
   const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(root,'test-results/learning-miss.png'),Buffer.from(shot.data,'base64'));
  }
  assert.equal(point.hit,true,'Pointer target must not be covered');
  await call('Input.dispatchMouseEvent',{type:'mousePressed',x:point.x,y:point.y,button:'left',clickCount:1});
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:point.x,y:point.y,button:'left',clickCount:1});
  await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
 }
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 for(const width of [1440,1000,430]){
  const machineBefore=await evaluate("document.querySelector('#lcd').innerHTML+document.querySelector('#history-list').innerHTML");
  await call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
  await physicalClick('.top-nav [data-action="settings"]');
  assert.equal(await evaluate("document.querySelector('#settings-dialog').open"),true,'Settings opens by pointer');
  await physicalClick('#settings-dialog .dialog-close');
  assert.equal(await evaluate('document.activeElement.dataset.action'),'settings','Settings restores focus to navigation');
  if(width<1180)await physicalClick('[data-workspace-action="mobile-pane"][data-value="reference"]');
  await physicalClick('.workspace-reader-tabs [data-workspace-action="page"][data-value="guide"]');
  await physicalClick('[data-workspace-action="page"][data-value="manual"]');
  assert.equal(await evaluate("document.querySelector('#learning-panel').checkVisibility()"),true,'Library opens in the shared reference window');
  assert.equal(await evaluate('document.getElementById("workspace-layer").open'),false,'Ordinary reading is nonmodal');
  await physicalClick('#topic-select');
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'End',code:'End',windowsVirtualKeyCode:35});
  await call('Input.dispatchKeyEvent',{type:'keyUp',key:'End',code:'End',windowsVirtualKeyCode:35});
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
  await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
  assert.equal(await evaluate("document.querySelector('#topic-select').value"),await evaluate("document.querySelector('#topic-select').options[document.querySelector('#topic-select').options.length-1].value"),'Native dropdown commits the last topic selected by End');
  // Close any platform-native popup before the programmatic all-topic sweep.
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  const topics=await evaluate("Array.from(document.querySelector('#topic-select').options,o=>({id:o.value,title:o.textContent}))");
  for(const topic of topics){
   const beforeReading=await evaluate('JSON.stringify(LAB.application.capture().payload)');
   await select('topic-select',topic.id);
   await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
   assert.equal(await evaluate('document.querySelector("#help-topic-title").textContent'),topic.title);
   assert.equal(await evaluate('document.querySelector("#learning-panel").checkVisibility()'),true,'Selected lesson remains in the visible manual pane: '+topic.id);
   // A revisited chapter may correctly reopen below its title. The workspace
   // suite checks bookmark restoration; here retain the heading-access check
   // through an explicit scroll and trusted pointer, without resetting readers.
   await physicalClick('#help-topic-title');
   const shown=await evaluate("(()=>{const h=document.querySelector('#help-topic-title'),r=h.getBoundingClientRect(),p=h.closest('.workspace-left-page').getBoundingClientRect();return {title:h.textContent,visible:r.top>=0&&r.bottom<=innerHeight&&r.top>=p.top-1&&r.bottom<=p.bottom+1};})()");
   assert.equal(shown.title,topic.title);assert.equal(shown.visible,true,'Selected lesson heading remains reachable inside the reader: '+topic.id);
   assert.equal(await evaluate('JSON.stringify(LAB.application.capture().payload)'),beforeReading,'Chapter selection and reader scrolling do not operate the device');
  }
  console.log('PASS all topics',width,topics.length);
  await select('topic-select','workflow');
  await physicalClick('#help-content .followups [data-help="workOrder"]');
  const lesson=await evaluate(`(()=>{const h=document.querySelector('#help-content h3'),b=h.getBoundingClientRect(),p=h.closest('.workspace-left-page').getBoundingClientRect();return {topic:document.querySelector('#topic-select').value,title:h.textContent,headingVisible:b.top>=0&&b.bottom<=innerHeight&&b.top>=p.top-1&&b.bottom<=p.bottom+1,headingTop:b.top,focus:document.activeElement.tagName,focusId:document.activeElement.id};})()`);
  assert.equal(lesson.topic,'workOrder');
  assert.equal(lesson.headingVisible,true,'Follow-up exposes the new lesson');
  assert.equal(lesson.focusId,'help-topic-title','Follow-up moves focus off the removed button');
  await physicalClick('#help-content details summary');
  const wasOpen=await evaluate("document.querySelector('#help-content details').open");
  await physicalClick('#help-content details summary');
  assert.notEqual(await evaluate("document.querySelector('#help-content details').open"),wasOpen);
  assert.equal(await evaluate("document.querySelector('#lcd').innerHTML+document.querySelector('#history-list').innerHTML"),machineBefore,'Reading must not execute machine actions');
  checks.push({width,...lesson,accordion:true,topicsChecked:topics.length,nativeDropdown:true,learningNavigation:true});
  await physicalClick('.workspace-reader-tabs [data-workspace-action="page"][data-value="observation"]');
  if(await evaluate('innerWidth<1180'))await physicalClick('[data-workspace-action="mobile-pane"][data-value="operation"]');
  assert.equal(await evaluate('document.getElementById("workspace-layer").open'),false);
 }
 const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(root,'test-results/learning.png'),Buffer.from(shot.data,'base64'));
 assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);
 fs.writeFileSync(path.join(root,'test-results/learning.json'),JSON.stringify({releaseSha256:require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,checks,errors},null,2));
 console.log(JSON.stringify(checks));
};

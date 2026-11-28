const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,select,version,errors,requests}){
 const closeWorkspace=require('./workspace-layout-helpers.cjs')({call,evaluate}).close;
 const checks=[],sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const action=a=>click('[data-action="'+a+'"]');
 const snap=()=>evaluate(`(()=>{const r=document.querySelector('#handling-display');return {cover:r.dataset.cover,mounted:r.dataset.mounted,clamped:r.dataset.clamped,note:r.querySelector('.handling-message').textContent,active:r.getAnimations({subtree:true}).filter(a=>a.playState==='running').length};})()`);
 await evaluate(`window.handlingAudit={};const originalDispatch=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>{handlingAudit.last=originalDispatch(c,e);return handlingAudit.last;};`);
 assert.equal((await snap()).active,0);
 await action('cover');assert.equal((await snap()).cover,'closed');assert.ok((await snap()).active>0);
 await sleep(120);await action('cover');assert.equal((await snap()).cover,'open');
 await sleep(850);assert.equal((await snap()).active,0);checks.push('cover animation and rapid reversal settle at actual state');
 await action('mount');assert.equal((await snap()).mounted,'false');assert.equal((await snap()).active,0);assert.match((await snap()).note,/状态未改变/);checks.push('rejected insertion leaves mechanism stationary and explains cause');
 await click('[data-action="trace"][data-side="BOTH"]');await action('load');await action('block');await action('mount');
 assert.equal((await snap()).mounted,'true');assert.ok((await snap()).active>0);await sleep(680);
 await action('clamp');assert.equal((await snap()).clamped,'true');assert.ok((await snap()).active>=2);await sleep(1300);
 await action('mount');assert.equal((await snap()).mounted,'true');assert.equal((await snap()).active,0);assert.match((await snap()).note,/状态未改变/);
 await action('clamp');await sleep(1300);await action('mount');assert.equal((await snap()).mounted,'false');await sleep(680);
 checks.push('insertion clamp release removal and rejected removal follow engine');
 await action('cover');await action('reset');assert.equal((await snap()).active,0);assert.equal((await snap()).cover,'open');await sleep(850);assert.equal((await snap()).cover,'open');checks.push('reset cancels in-flight motion without late callbacks');
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await sleep(50);
 await action('cover');assert.equal((await snap()).active,0);assert.equal((await snap()).cover,'closed');await action('cover');checks.push('reduced motion updates state instantly');
 const definitions=await evaluate('LAB.demos.definitions.map(d=>({id:d.id,topic:d.topics[0],steps:d.steps.length}))');
 for(const d of definitions){
  await select('topic-select',d.topic);await click('[data-action="demo-start"][data-demo-id="'+d.id+'"]');await action('demo-pause');
  for(let i=0;i<d.steps;i++){
   if(i)await action('demo-next');
   const matches=await evaluate(`(()=>{const s=handlingAudit.last?.state,r=document.querySelector('#handling-display');return !s||(r.dataset.cover===(s.coverClosed?'closed':'open')&&r.dataset.mounted===String(!!s.mounted)&&r.dataset.clamped===String(!!s.clamped));})()`);
   assert.ok(matches,d.id+' step '+i);
  }
  await action('demo-exit');assert.equal((await snap()).cover,'open');assert.equal((await snap()).mounted,'false');assert.equal((await snap()).active,0);
 }
 checks.push('all '+definitions.length+' demos keep display synchronized and restore practice');
 // A separate view checks pause/resume and context invalidation with real browser animations.
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
 const lifecycle=await evaluate(`(async()=>{const r=document.querySelector('#handling-display').cloneNode(true);r.removeAttribute('id');document.body.append(r);const v=LAB.handlingView.create(r),s=LAB.engine.initial();v.update(s,{epoch:0});s.coverClosed=true;v.update(s,{epoch:0});v.update(s,{epoch:0,paused:true});const paused=r.getAnimations({subtree:true}).every(a=>a.playState==='paused');v.update(s,{epoch:0});const resumed=r.getAnimations({subtree:true}).some(a=>a.playState==='running');v.update(s,{epoch:0,hidden:true});const hidden=r.getAnimations({subtree:true}).length===0;s.coverClosed=false;v.update(s,{epoch:0});v.update(s,{epoch:1});const reset=r.getAnimations({subtree:true}).length===0;v.destroy();r.remove();return {paused,resumed,hidden,reset};})()`);
 assert.deepEqual(lifecycle,{paused:true,resumed:true,hidden:true,reset:true});checks.push('pause resume hidden-tab and context replacement cancel or suspend animations');
 for(const width of [320,430,760,1100,1440,1920,2560]){
  await call('Emulation.setDeviceMetricsOverride',{width,height:1200,deviceScaleFactor:1,mobile:false});
  for(const collapsed of [false,true]){
   const beforeLayout=await evaluate('JSON.stringify(LAB.application.capture().payload)');
   await evaluate('LAB.application.reveal(".original-keyboard");LAB.application.reveal("#handling-display")');
   if(collapsed)await click('[data-workspace-action="open"][data-value="preview"]');await sleep(120);
   const m=await evaluate(`(()=>{const b=s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};const s=[...document.querySelectorAll('.handling-viewport svg')].find(e=>e.checkVisibility()),v=s.viewBox.baseVal,t=s.getScreenCTM(),host=s.closest('.workspace-viewport')||s.closest('.workspace-layer-body'),h=host.getBoundingClientRect(),r=s.getBoundingClientRect(),points=[[v.x,v.y],[v.x+v.width,v.y],[v.x,v.y+v.height],[v.x+v.width,v.y+v.height]].map(([x,y])=>new DOMPoint(x,y).matrixTransform(t)),paint={left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),top:Math.min(...points.map(p=>p.y)),bottom:Math.max(...points.map(p=>p.y))};return {screen:b('#handling-display'),manual:b('.manual-handling-controls'),lcd:b('.lcd-bezel'),lcdSvg:b('#lcd .lcd-screen'),svg:b('.handling-viewport'),scene:{viewBox:[v.x,v.y,v.width,v.height],matrix:[t.a,t.b,t.c,t.d],aspect:s.preserveAspectRatio.baseVal.align,paint,inside:paint.left>=h.left-1&&paint.right<=h.right+1&&paint.top>=h.top-1&&paint.bottom<=h.bottom+1&&paint.left>=r.left-1&&paint.right<=r.right+1&&paint.top>=r.top-1&&paint.bottom<=r.bottom+1},stack:getComputedStyle(document.querySelector('#handling-display')).position!=='absolute',overflow:document.documentElement.scrollWidth-innerWidth};})()`);
   assert.ok(m.overflow<=1,'overflow '+width);assert.ok(m.svg.height>65,'readable illustration '+width);
   assert.ok(m.screen.width>200,'Observation has a usable independent width '+width);
   assert.ok(m.screen.right<=width+1,'Observation stays inside viewport '+width);
   assert.deepEqual(m.scene.viewBox,[0,0,480,224],'Native scene coordinates remain unchanged');
   assert.ok(m.scene.matrix[0]>0&&Math.abs(m.scene.matrix[0]-m.scene.matrix[3])<.001&&Math.abs(m.scene.matrix[1])<.001&&Math.abs(m.scene.matrix[2])<.001&&m.scene.aspect!==1,'Scene scales uniformly without stretching or rotation: '+JSON.stringify(m.scene));
   assert.ok(m.scene.inside,'Entire transformed scene fits observation area: '+JSON.stringify(m.scene));
   if(width===1440&&!collapsed){const clip=await evaluate(`(()=>{const r=document.querySelector('.manual-handling').getBoundingClientRect(),l=document.querySelector('.lcd-bezel').getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:l.bottom-r.y,scale:1};})()`);const shot=await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});fs.writeFileSync(path.join(root,'test-results/handling-desktop.png'),Buffer.from(shot.data,'base64'));}
   if(collapsed){await closeWorkspace();await sleep(100);}
   // Narrow workspaces intentionally show one pane at a time. Measure each
   // preserved device surface while it is visible, never a hidden 0 x 0 box.
   await evaluate('LAB.application.reveal(".original-keyboard")');
   await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
   const operation=await evaluate(`(()=>{const b=s=>{const e=document.querySelector(s),r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height,visible:e.checkVisibility()};};return {manual:b('.manual-handling-controls'),lcd:b('.lcd-bezel'),lcdSvg:b('#lcd .lcd-screen')};})()`);
   assert.ok(operation.manual.visible&&operation.lcd.visible&&operation.lcdSvg.visible&&operation.lcdSvg.width>0&&operation.lcdSvg.height>0,'Operation pane exposes actual controls and LCD '+width);
   assert.ok(Math.abs(operation.lcdSvg.width/operation.lcdSvg.height-640/360)<.01,'Original LCD ratio remains intact');
   assert.ok(operation.manual.bottom<=operation.lcd.y||operation.manual.y>=operation.lcd.bottom||operation.manual.right<operation.lcd.x,'Manual controls do not overlap LCD');
   assert.equal(await evaluate('JSON.stringify(LAB.application.capture().payload)'),beforeLayout,'Observation, preview and operation navigation do not change the device');
  }
 }
 checks.push('14 desktop/narrow and expanded-preview layouts preserve uniform scene scaling, complete painted bounds and LCD alignment');
 assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);checks.push('offline page has no JS exceptions or remote dependencies');
 fs.writeFileSync(path.join(root,'test-results/handling-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,passed:checks.length,total:9,checks,errors},null,2));
 checks.forEach(c=>console.log('PASS',c));
};

const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async({root,file,call,evaluate,click,select,version,errors,requests})=>{
 const checks=[],sleep=ms=>new Promise(r=>setTimeout(r,ms));
 async function check(name,fn){await fn();checks.push(name);console.log('PASS',name);}
 async function settle(){await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');await sleep(60);}
 async function pointer(selector){
  await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})`);await settle();
  const p=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw Error('Missing '+${JSON.stringify(selector)});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...p});await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...p});await settle();
 }
 const action=(a,v)=>`[data-workspace-action="${a}"]${v?`[data-value="${v}"]`:''}`;
 async function open(key){
  if(['teach','coach','context','library'].includes(key)){
   await close();await pointer(action('page',key==='library'?'manual':'guide'));
   if(['coach','context'].includes(key))await pointer(action('guide-section',key));
   return;
  }
  await pointer(action('open',key));
 }
 const escape=async()=>{await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await sleep(150);};
 async function close(){for(let i=0;i<64&&await evaluate('document.getElementById("workspace-layer").open');i++)await escape();assert.equal(await evaluate('document.getElementById("workspace-layer").open'),false);}
 const capture=()=>evaluate('JSON.stringify(LAB.application.capture())');
 async function assertGuideSection(key){
  const state=await evaluate(`(()=>{const p=document.querySelector('.workspace-left-page[data-reader-page=guide]');return {visible:p.checkVisibility(),sections:[...p.querySelectorAll('[data-guide-section]')].map(e=>({key:e.dataset.guideSection,visible:e.checkVisibility()})),tabs:[...document.querySelectorAll('.workspace-guide-tabs [data-workspace-action=guide-section]')].map(e=>({key:e.dataset.value,selected:e.getAttribute('aria-pressed')})),text:p.innerText};})()`);
  assert.equal(state.visible,true,'The operating guide remains in the existing nonmodal reader');
  assert.deepEqual(state.sections.filter(e=>e.visible).map(e=>e.key),[key],'Only the requested guide content is displayed, rather than a second scroll position in the same long page');
  assert.deepEqual(state.tabs.filter(e=>e.selected==='true').map(e=>e.key),[key],'The selected guide subpage is explicit');
  return state.text;
 }
 const flow=()=>evaluate(`Array.from(document.querySelectorAll('.workspace-stations .workspace-step')).map(e=>({key:e.dataset.value,progress:e.dataset.progress,active:e.dataset.active,current:e.getAttribute('aria-current'),number:e.querySelector('.workspace-step-number').textContent,animation:getComputedStyle(e).animationName,selected:e.getAttribute('aria-pressed')}))`);
 const stream=()=>evaluate(`(()=>{const e=document.querySelector('.workspace-flow-stream'),s=getComputedStyle(e),clips=[];for(let p=e.parentElement;p&&p!==e.ownerSVGElement;p=p.parentElement){const clip=p.getAttribute('clip-path');if(clip)clips.push(clip);}return {count:Number(document.querySelector('.workspace-progress-track').dataset.activeCount),extent:Number(document.getElementById('workspace-flow-extent').getAttribute('width')),animation:s.animationName,duration:parseFloat(s.animationDuration),timing:s.animationTimingFunction,repeat:s.animationIterationCount,clips};})()`);
 async function assertFlow(current,done=[]){
  const steps=await flow();
  assert.deepEqual(steps.map(s=>s.key),['trace','block','edge','inspect'],'The navigation retains the physical workstation order');
  assert.deepEqual(steps.filter(s=>s.current==='step').map(s=>s.key),current?[current]:[],'The pending operation comes from device state, not the viewed station');
  assert.deepEqual(steps.filter(s=>s.progress==='current').map(s=>s.key),current?[current]:[]);
  for(const key of done)assert.equal(steps.find(s=>s.key===key).progress,'done',key+' has actual completion evidence');
  assert.equal(steps.filter(s=>s.selected==='true').length,1,'Viewed station remains separate from the pending operation');
  const count=current?['trace','block','edge','inspect'].indexOf(current)+1:done.includes('inspect')?4:0,track=await stream();
  assert.deepEqual(steps.map(s=>s.number),['01','02','03','04'],'Every stage retains its original number, including completed stages');
  assert.deepEqual(steps.map(s=>s.active),steps.map((_,i)=>String(i<count)),'Activation extends continuously from step 1 through the current step');
  assert.equal(track.count,count);assert.equal(track.extent,count*100,'The moving field ends at the current section boundary, leaving future sections static');
  assert.ok(track.clips.includes('url(#workspace-flow-sections)')&&track.clips.includes('url(#workspace-flow-clip)'),'One stream is clipped to both the chevron sections and their active extent');
  assert.ok(steps.every(s=>s.animation==='none'),'Step labels and numbers do not pulse or move');
 }
 const rect=s=>evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(s)}).getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};})()`);
 async function assertCompactToolbar(){
  const layout=await evaluate(`(()=>{const last=document.querySelector('.workspace-step[data-value=inspect]').getBoundingClientRect(),status=document.querySelector('.workspace-status'),text=status.querySelector(':scope > span').getBoundingClientRect(),bar=document.querySelector('.workspace-toolbar').getBoundingClientRect();return {gap:text.left-last.right,centerOffset:text.y+text.height/2-last.y-last.height/2,after:status.previousElementSibling?.classList.contains('workspace-stations'),inside:text.left>=bar.left&&text.right<=bar.right+1,overflow:document.documentElement.scrollWidth>innerWidth+1};})()`);
  assert.equal(layout.after,true,'Live status immediately follows the four-step navigation');
  assert.ok(layout.gap>=8&&layout.gap<=20,'Status keeps a small gap after step 04: '+JSON.stringify(layout));
  assert.ok(Math.abs(layout.centerOffset)<=2,'Live status is vertically centered with the arrows: '+JSON.stringify(layout));
  assert.ok(layout.inside&&!layout.overflow,'Status fits the toolbar without clipping');
 }
 async function observation(){return evaluate(`(()=>{const scene=document.querySelector('.tracing-scene');return {view:document.querySelector('.workspace-observation-bar [data-workspace-action=view][aria-pressed=true]').dataset.value,pinned:document.querySelector('[data-workspace-action=pin]').getAttribute('aria-pressed')==='true',tracer:scene.checkVisibility(),geometry:document.querySelector('.process-window').checkVisibility(),status:document.querySelector('.workspace-status > span').textContent,scan:workspaceState?.scan?.status,progress:workspaceState?.scan?.progress||0,phase:workspaceState?.phase,placeholder:document.querySelector('.independent-stage')?.textContent};})()`);}
 async function assertManualMachine(expected,part,snapshot){
  const state=await evaluate(`(()=>{const e=document.getElementById('handling-display');return {visible:e.querySelector('.handling-viewport > svg:not(.maintenance-svg)').checkVisibility(),coverClosed:workspaceState.coverClosed,mounted:workspaceState.mounted,clamped:workspaceState.clamped,chuckClosed:LAB.engine.isChuckClosed(workspaceState),drawnCover:e.dataset.cover,drawnMounted:e.dataset.mounted,drawnClamped:e.dataset.clamped,drawnChuck:e.dataset.chuckClosed};})()`);
  assert.equal((await observation()).view,'mechanism','An accepted direct mechanical action replaces the fixed layout preview');
  assert.equal(state.visible,true,'The actual edger drawing is visible, not a hidden updated scene');
  for(const [key,value] of Object.entries(expected))assert.equal(state[key],value,'Accepted '+key+' is authoritative');
  assert.equal(state.drawnCover,state.coverClosed?'closed':'open');assert.equal(state.drawnMounted,String(state.mounted));assert.equal(state.drawnClamped,String(state.clamped));assert.equal(state.drawnChuck,String(state.chuckClosed));
  if(snapshot)await shot(snapshot);
  if(part){
   const motion=await evaluate(`(async()=>{const e=document.querySelector('[data-handling-part="${part}"]'),pose=()=>getComputedStyle(e).transform,first=pose(),active=e.getAnimations().some(a=>a.playState==='running'),end=performance.now()+2200;let later=first;while(later===first&&e.getAnimations().some(a=>a.playState==='running')){if(performance.now()>end)throw Error('Manual animation never moved');await new Promise(r=>setTimeout(r,80));later=pose();}while(e.getAnimations().some(a=>a.playState==='running')){if(performance.now()>end)throw Error('Manual animation did not finish');await new Promise(r=>setTimeout(r,40));}const final=new DOMMatrixReadOnly(pose()),target=new DOMMatrixReadOnly(e.style.transform);return {active,first,later,settled:['a','b','c','d','e','f'].every(k=>Math.abs(final[k]-target[k])<.00001)};})()`);
   assert.equal(motion.active,true,'The newly visible '+part+' animates rather than jumping directly to its final pose');
   assert.notEqual(motion.first,motion.later,'The '+part+' visibly moves over time');assert.equal(motion.settled,true,'The '+part+' settles at the accepted state');
  }
 }
 async function manualFromGeometry(name,expected,part,snapshot){
  await pointer(action('view','geometry'));assert.equal((await observation()).pinned,true);
  await pointer('[data-action="'+name+'"]');await assertManualMachine(expected,part,snapshot);
 }
 async function assertLiveTrace(language){
  const current=await observation(),percent=current.status.match(/\d+(?=%)/g)||[];
  assert.equal(current.scan,'scanning');assert.equal(current.view,'mechanism');assert.equal(current.tracer,true,'Accepted manual tracing opens the live scene: '+language);
  assert.equal(percent.length,1,'A tracer-only operation has one actual progress value, not the idle edger percentage: '+current.status);
  assert.ok(Math.abs(Number(percent[0])-current.progress*100)<4,'Header and authoritative acquisition progress agree within one render interval: '+JSON.stringify(current));
  assert.ok(Number(percent[0])>0,'Live tracing cannot remain at idle 0% after advancing');
  assert.doesNotMatch(current.status,/等待描形|Waiting For Tracing|トレース待ち|Tracer Idle|描形待机|トレース待機/);
  const footer=await evaluate('document.getElementById("machine-feedback").textContent');
  const expectedFooter={'zh-CN':['加工机状态：','等待轮廓数据'],en:['Edger State:','Waiting For Outline Data'],ja:['玉摺機の状態：','形状データ待ち']}[language];
  assert.ok(expectedFooter.every(text=>footer.includes(text.trim())),'The footer identifies the edger waiting for outline data separately from the active tracer: '+language+' / '+footer);
  assert.doesNotMatch(footer,/模拟状态|Simulation State|Waiting For Tracing|等待描形/,'The footer cannot present an idle edger as the whole simulation state');
  if(language==='en')assert.equal(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(current.status),false,'Live English status has no untranslated CJK text');
 }
 async function shot(name){await settle();const r=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(root,'test-results','workspace-'+name+'.png'),Buffer.from(r.data,'base64'));}
 await shot('initial');
 await check('one controller projection, unique IDs and complete relocated controls',async()=>{
  assert.deepEqual(errors,[]);
  assert.equal(await evaluate('!!document.getElementById("archive-toolbar")||!!document.getElementById("archive-toolbar-status")'),false,'Duplicate save controls and operator badge are removed');
  assert.deepEqual(await evaluate('[...document.querySelectorAll(".workspace-toolbar>.workspace-menus [data-workspace-action]")].map(e=>e.dataset.value)'),['order'],'Tools is promoted to the top navigation without a duplicate workspace entry');
  assert.equal(await evaluate('document.querySelector(".top-nav #workspace-tools-link").nextElementSibling.dataset.action'),'settings','All tools is placed before Settings in the top navigation');
  assert.equal(await evaluate('document.getElementById("settings-archives").closest("dialog").id'),'settings-dialog','The archive entry belongs to Settings');
  await assertCompactToolbar();
  assert.equal(await evaluate('!!document.querySelector(".workspace-reader-toolbar,.workspace-reader-mode,[data-workspace-action=reading-follow],[data-workspace-action=reader-return]")'),false,'Redundant reader status and return controls are removed');
  assert.equal(await evaluate('!!document.querySelector(".external-station .station-heading")||!!document.getElementById("tracing-mount").closest("details")'),false,'Tracing preparation has no duplicated heading or disclosure gate');

  assert.deepEqual(await evaluate(`(()=>{const ids=[...document.querySelectorAll('[id]')].map(n=>n.id);return ids.filter((id,i)=>ids.indexOf(id)!==i);})()`),[]);
  for(const id of ['work-order','section-panel','assessment-panel','review-panel','polishing-study','maintenance-study','daily-care','fault-reference','size-study','bevel-study','tracer-calibration'])assert.equal(await evaluate(`document.getElementById(${JSON.stringify(id)}).closest('dialog')?.id`),'workspace-layer');
  for(const [id,page] of [['learning-panel','manual'],['practice-coach','guide'],['operation-guide','guide']]){
   assert.equal(await evaluate(`document.getElementById(${JSON.stringify(id)}).closest('.workspace-left-page')?.dataset.readerPage`),page);
   assert.equal(await evaluate(`document.getElementById(${JSON.stringify(id)}).closest('dialog')===null`),true,'Everyday reading is nonmodal');
  }
  assert.equal(await evaluate('document.querySelectorAll(".workspace-observation-foot [data-workspace-action=page][data-value=guide]").length'),0,'The duplicate bottom operating-guide entry is removed');
  assert.equal(await evaluate('!!document.querySelector("[data-value=motion],[data-panel=motion]")'),false,'The display-options overlay and entry are removed');
  assert.equal(await evaluate('document.querySelectorAll(".workspace-reader-tabs [data-value=guide]").length'),1,'The main operating guide remains available');
  assert.equal(await evaluate('document.getElementById("speed-select").closest(".workspace-observation-foot")!==null'),true,'The original speed control lives in the observation footer');
  assert.equal(await evaluate('document.querySelectorAll(".workspace-observation-foot [data-action=finish]").length'),1,'The original skip control has one inline home');
  assert.equal(await evaluate('document.querySelectorAll(".workspace-observation-foot [data-workspace-action=open][data-value=coach],.workspace-observation-foot [data-workspace-action=open][data-value=context]").length'),0,'The duplicate step and panel entry buttons are removed');
  await assertFlow('trace');
  assert.deepEqual((await flow()).map(s=>s.number),['01','02','03','04'],'New users can see the sequence without knowing the terminology');
  assert.equal(await evaluate('document.querySelectorAll(".workspace-flow-stream").length'),1,'All activated sections share one continuous arrow stream');
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".workspace-flow-stream").ownerSVGElement).pointerEvents'),'none','The visual progress layer never intercepts workstation controls');
  const geometry=await evaluate(`(()=>{
   const svg=document.querySelector('.workspace-flow-art'),outline=svg.querySelector('.workspace-flow-sections'),arrow=svg.querySelector('#workspace-flow-arrows path');
   const describe=p=>{const b=p.getBBox(),length=p.getTotalLength(),count=Math.ceil(length*4),points=Array.from({length:count+1},(_,i)=>{const q=p.getPointAtLength(length*i/count);return {x:q.x,y:q.y};}),mid=b.y+b.height/2;
    const front=y=>{let x=-Infinity;for(let i=1;i<points.length;i++){const a=points[i-1],z=points[i];if(Math.abs(z.y-a.y)>.00001&&y>=Math.min(a.y,z.y)&&y<=Math.max(a.y,z.y))x=Math.max(x,a.x+(z.x-a.x)*(y-a.y)/(z.y-a.y));}return x;};
    return {top:b.y,bottom:b.y+b.height,center:mid,symmetric:points.every(a=>points.some(z=>Math.hypot(a.x-z.x,2*mid-a.y-z.y)<.35)),shoulderRun:front(mid)-front(b.y+b.height/4)};
   };
   return {arrow:describe(arrow),sections:Array.from(outline.children,describe),outlineLast:svg.lastElementChild===outline,solidField:!!svg.querySelector('.workspace-flow-fill')};
  })()`);
  assert.equal(geometry.solidField,false,'Only the traveling chevrons carry fill; no solid activated field remains');
  assert.equal(geometry.outlineLast,true,'Section borders are painted above the moving field to preserve their silhouette');
  for(const shape of [geometry.arrow,...geometry.sections]){
   assert.equal(shape.symmetric,true,'The actual SVG outline is mirrored about its vertical center: '+JSON.stringify(shape));
   assert.equal(shape.center,16,'All section and arrow tips share the same vertical center');
   assert.equal(shape.top,geometry.arrow.top);assert.equal(shape.bottom,geometry.arrow.bottom,'The arrow fits exactly between the section top and bottom');
   assert.ok(Math.abs(shape.shoulderRun-geometry.arrow.shoulderRun)<.15,'Moving chevrons and the section end use the same slope: '+JSON.stringify(shape));
  }
  const chase=await evaluate(`(async()=>{const e=document.querySelector('.workspace-flow-stream'),samples=[];for(let i=0;i<6;i++){const transform=getComputedStyle(e).transform;samples.push({x:transform==='none'?0:new DOMMatrixReadOnly(transform).m41,time:performance.now()});await new Promise(r=>setTimeout(r,100));}return samples;})()`);
  assert.ok(new Set(chase.map(s=>s.x.toFixed(3))).size>1,'The browser actually moves the arrow stream rather than displaying a static texture');
  const advances=chase.slice(1).map((s,i)=>({distance:(s.x-chase[i].x+24)%24,elapsed:s.time-chase[i].time})).filter(s=>s.elapsed<600);
  assert.ok(advances.some(s=>s.distance>.01&&s.distance<12)&&advances.every(s=>s.distance<12),'The chevrons travel rightward, including across the seamless 24-unit loop: '+JSON.stringify(chase));
 });
 await check('desktop LCD and original keys fit together without page scrolling',async()=>{
  for(const [width,height] of [[1366,768],[1440,900],[1920,1080]]){
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await settle();
   const lcd=await rect('.lcd-bezel'),keys=await rect('.keyboard-scroll');
   await shot(width+'-zh');
   assert.ok(lcd.width>420&&lcd.bottom<=keys.y,JSON.stringify({lcd,keys}));
   assert.ok(keys.bottom<=height&&keys.right<=width,JSON.stringify({width,height,keys}));
   assert.ok(await evaluate('document.documentElement.scrollHeight<=innerHeight+1'),'workbench page fits');
   assert.ok((await rect('.workspace-viewport .lab-stage svg')).height>=209,'Next-step guidance leaves the geometry readable');
  }
 });
 await check('work-order layer does not reflow workspace or change session, restores focus',async()=>{
  const before=await capture(),box=await rect('.lcd-bezel');await open('order');
  assert.equal(await evaluate('document.querySelector("#workspace-layer").open'),true);
  assert.deepEqual(await rect('.lcd-bezel'),box);assert.equal(await capture(),before);
  await close();assert.equal(await evaluate('document.activeElement.dataset.value'),'order');assert.equal(await capture(),before);
 });
 await check('Back and Forward manage layer without reset or duplicate history',async()=>{
  const before=await capture();await open('tools');await evaluate('history.back()');await sleep(150);
  assert.equal(await evaluate('document.querySelector("#workspace-layer").open'),false);
  await evaluate('history.forward()');await sleep(150);assert.equal(await evaluate('document.querySelector("#workspace-layer").open'),true);
  await close();assert.equal(await capture(),before);
  for(const language of ['zh-CN','en','ja']){
   await evaluate(`LAB.locale.set(${JSON.stringify(language)});LAB.application.navigate('experiment-page')`);await settle();
   assert.equal(await evaluate('document.getElementById("workspace-tools-link").textContent'),{'zh-CN':'全部工具',en:'All Tools',ja:'ツール一覧'}[language]);
   await evaluate('window.scrollTo(0,240)');await settle();
   await pointer('#workspace-tools-link');const originalScroll=await evaluate('history.state.workspaceOrigin.y');
   assert.equal(await evaluate('location.hash'),'#main');
   assert.equal(await evaluate('document.getElementById("workspace-layer").dataset.panel'),'tools');
   assert.equal(await capture(),before,'Global tools navigation preserves the exercise');
   await pointer('#workspace-layer [data-panel="tools"] [data-value="maintenance"]');
   assert.deepEqual(await evaluate('Array.from(document.querySelectorAll("#workspace-layer .workspace-layer-header button"),e=>e.dataset.workspaceAction)'),['close-layer'],'Tool headers expose one close control without duplicate shortcuts');
   assert.equal(await evaluate('document.activeElement.id'),'workspace-layer-title','The page heading receives focus when a tool opens');
   await escape();assert.equal(await evaluate('document.getElementById("workspace-layer").dataset.panel'),'tools','Escape first returns to the tools list');
   assert.equal(await evaluate('document.activeElement.dataset.value'),'maintenance','The previously selected tool regains focus');
   await close();
   assert.equal(await evaluate('document.activeElement.id'),'workspace-tools-link','Closing restores focus to the global entry');
   assert.ok(Math.abs(await evaluate('scrollY')-originalScroll)<2,'Returning restores the original page scroll');
   await pointer('#workspace-tools-link');
   assert.equal(await evaluate('document.getElementById("workspace-layer").dataset.panel'),'tools','Tools remain accessible from the global entry after returning to the workspace');
   await close();
   assert.equal(await evaluate('location.hash'),'#experiment-page','The last back step returns directly to the original experiment page');
   assert.equal(await capture(),before);
  }
  await evaluate('LAB.locale.set("zh-CN");LAB.application.navigate("main")');await settle();
  await open('tools');await open('maintenance');
  await evaluate('document.querySelector("[data-panel=maintenance] > details").open=false');
  const second=await evaluate('history.state.workspaceVisit');
  await evaluate('LAB.application.reveal("#size-study")');await settle();
  assert.equal(await evaluate('history.state.workspaceDepth'),3);
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27,autoRepeat:true});
  assert.equal(await evaluate('document.getElementById("workspace-layer").dataset.panel'),'size','Held Escape cannot skip pages');
  await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await evaluate('history.back()');await settle();assert.equal(await evaluate('history.state.workspaceVisit'),second);
  await evaluate('history.forward()');await settle();assert.equal(await evaluate('document.getElementById("workspace-layer").dataset.panel'),'size');
  const box=await rect('#workspace-layer h2');
  for(const type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,x:box.x+10,y:box.y+10,button:'right',clickCount:1});
  await settle();assert.equal(await evaluate('document.getElementById("workspace-layer").dataset.panel'),'maintenance','Native right-click returns one level');
  assert.equal(await evaluate('document.querySelector("[data-panel=maintenance] > details").open'),false,'Back preserves disclosure state');
  await escape();assert.equal(await evaluate('document.getElementById("workspace-layer").dataset.panel'),'tools');
  await shot('tools-back');await escape();assert.equal(await evaluate('document.getElementById("workspace-layer").open'),false);
  assert.equal(await capture(),before,'Every back/forward path leaves the controller untouched');
 });
 await check('tool drafts and scroll survive layer changes and Escape',async()=>{
  await open('tools');await open('traceError');await evaluate('document.getElementById("trace-scale-x").value="1.013"');
  assert.equal(await evaluate('document.getElementById("trace-scale-x").dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,cancelable:true}))'),true,'Editing fields keep their native context menu');
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await sleep(150);
  assert.equal(await evaluate('document.getElementById("workspace-layer").dataset.panel'),'tools');
  await open('traceError');assert.equal(await evaluate('document.getElementById("trace-scale-x").value'),'1.013');await close();
 });
 await check('station and view changes preserve device payload and pin selection',async()=>{
  const before=await capture();for(const key of ['trace','block','edge','inspect','edge','block','trace']){
   await pointer(action('station',key));await assertFlow('trace');
   const expected={trace:'mechanism',block:'geometry',edge:'mechanism',inspect:'geometry'}[key];
   assert.equal(await evaluate('document.querySelector(".workspace-observation-bar [data-workspace-action=view][aria-pressed=true]").dataset.value'),expected,'Explicit workstation navigation selects the matching observation: '+key);
   if(expected==='mechanism')assert.equal(await evaluate('document.querySelector(".tracing-scene").checkVisibility()'),key==='trace','Trace and edging stations show their own mechanism');
   if(key==='trace')assert.equal(await evaluate('["tracing-mount","tracing-rigidity","tracing-eye"].every(id=>{const e=document.getElementById(id);return e.checkVisibility()&&!e.closest("details");})'),true,'Tracing setup fields are directly visible without expanding a duplicate preparation heading');
  }
  await pointer(action('view','mechanism'));await pointer(action('station','block'));assert.equal(await evaluate('document.querySelector(".process-window").checkVisibility()'),true,'A camera pin does not override an explicit move to blocking');
  await pointer(action('station','edge'));assert.equal(await evaluate('document.querySelector(".manual-handling").checkVisibility()&&!document.querySelector(".tracing-scene").checkVisibility()'),true,'Section 02 to 03 immediately displays the edger without a second mechanism click');
  await shot('station-2-to-3');
  await pointer(action('view','geometry'));assert.equal(await capture(),before);
 });
 await check('expanded preview reuses one live node and restores its home',async()=>{
  await open('preview');assert.equal(await evaluate('document.querySelectorAll("#lab-stage").length'),1);
  assert.equal(await evaluate('document.querySelector("#lab-stage").closest("dialog")?.id'),'workspace-layer');await shot('preview');await close();
  assert.equal(await evaluate('document.querySelector("#lab-stage").closest(".workspace-viewport")!==null'),true);
 });
 await check('Chinese English Japanese labels and original legends remain consistent',async()=>{
  for(const lang of ['zh-CN','en','ja']){
   await evaluate(`LAB.locale.set(${JSON.stringify(lang)})`);await settle();
   await assertCompactToolbar();
   await pointer(action('station','edge'));await pointer(action('page','observation'));
   assert.equal(await evaluate('document.querySelector("#handling-display h2").checkVisibility()||document.querySelector(".handling-message").checkVisibility()'),false,'Normal machine animation has no repeated heading or feedback caption in '+lang);
   await pointer(action('station','trace'));await pointer(action('page','observation'));
   assert.equal(await evaluate('document.querySelector("#handling-display h2").checkVisibility()'),true,'Tracer keeps its device-specific heading');
   assert.equal(await evaluate('document.querySelector(".handling-message").textContent'),'','Tracer cannot inherit edger cover feedback');
   assert.equal(await evaluate('document.querySelector(".handling-lens-state").textContent'),'','The preview has no generic teaching-schematic placeholder');
   assert.equal(await evaluate('document.querySelector("[data-action=material] span").textContent'),'LENS');
   assert.equal(await evaluate('document.querySelector("[data-action=screen] span").textContent'),'MENU');
   assert.equal(await evaluate('document.querySelector(".workspace-reference-heading strong").textContent'),await evaluate('LAB.locale.workorderTitle(LAB.data.cases[0].title,LAB.data.cases[0].id)'),'built-in case title updates immediately');
   if(lang==='en'){const text=await evaluate('document.querySelector(".workspace-toolbar").innerText');assert.equal(/[\p{Script=Han}]/u.test(text),false,'English toolbar contains translated status: '+text);}
   for(const theme of ['warm','graphite','black']){
    await evaluate(`document.querySelector('[data-theme-choice="${theme}"]').click()`);await settle();
    await evaluate(`(async()=>{for(let i=0;i<30;i++){const transitions=document.getAnimations().filter(a=>a instanceof CSSTransition);if(!transitions.length)return;await Promise.all(transitions.map(a=>a.finished.catch(()=>{})));await new Promise(r=>requestAnimationFrame(r));}throw Error('Theme transitions did not settle');})()`);await assertFlow('trace');
    const cue=await evaluate(`(()=>{
     const e=document.querySelector('.workspace-step[aria-current="step"]'),s=getComputedStyle(e),arrow=getComputedStyle(document.querySelector('#workspace-flow-arrows path')),opacity=Number(getComputedStyle(document.querySelector('.workspace-flow-stream')).opacity),root=getComputedStyle(document.documentElement);
     const rgb=color=>color.match(/[\\d.]+/g).slice(0,3).map(Number),background=rgb(root.backgroundColor),ink=rgb(s.color),fill=rgb(arrow.fill),over=background.map((v,i)=>v*(1-opacity)+fill[i]*opacity),light=c=>c.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0),contrast=c=>{const a=light(ink),b=light(c);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);};
     const probe=document.createElement('span');probe.style.color='var(--flow-fill)';document.body.append(probe);const accent=getComputedStyle(probe).color;probe.remove();
     return {fill:arrow.fill,accent,sectionFills:Array.from(document.querySelectorAll('.workspace-flow-sections path'),p=>getComputedStyle(p).fill),buttonFill:s.backgroundColor,opacity,ink:s.color,normalInk:root.color,contrast:Math.min(contrast(background),contrast(over)),label:e.getAttribute('aria-label')};
    })()`),motion=await stream();
    assert.notEqual(motion.animation,'none',lang+' / '+theme+' has a continuous moving arrow stream');
    assert.ok(motion.duration>=1&&motion.duration<=3,'The shared chase stays readable');assert.equal(motion.timing,'linear');assert.equal(motion.repeat,'infinite');
    assert.equal(cue.fill,cue.accent,'Theme accent is applied to the arrows themselves');
    assert.ok(cue.sectionFills.every(fill=>fill==='none'),'Section interiors remain unfilled in every theme');assert.equal(cue.buttonFill,'rgba(0, 0, 0, 0)','Buttons do not restore a background over the chevrons');
    assert.ok(cue.opacity>0&&cue.opacity<1,'The traveling chevrons remain visible without a solid color field');assert.equal(cue.ink,cue.normalInk,'Labels retain normal theme text instead of inverted field lettering');
    assert.ok(cue.contrast>=4.5,'Active labels remain readable both between and over moving arrows: '+JSON.stringify(cue));
    assert.ok(cue.label.startsWith('1. '),'Screen readers receive the step number as well as its name');
    const track=await rect('.workspace-progress-track'),image=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,clip:{x:track.x,y:track.y,width:track.width,height:track.height,scale:2}});
    fs.writeFileSync(path.join(root,'test-results','workspace-flow-'+lang+'-'+theme+'.png'),Buffer.from(image.data,'base64'));
   }
   await evaluate('document.querySelector("[data-theme-choice=warm]").click()');await settle();
   await shot('language-'+lang);
   await call('Emulation.setDeviceMetricsOverride',{width:1366,height:768,deviceScaleFactor:1,mobile:false});await settle();
   const lcd=await rect('.lcd-bezel'),keys=await rect('.keyboard-scroll');
   await assertCompactToolbar();
   assert.ok(lcd.bottom<=keys.y&&keys.bottom<=768&&keys.right<=1366,JSON.stringify({lang,lcd,keys}));
   assert.ok(await evaluate('document.documentElement.scrollHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth+1'),lang+' compact desktop');
   await shot('1366-'+lang);
   await call('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});await settle();
  }
 });
 await check('narrow and effective zoom layouts reflow without document horizontal overflow',async()=>{
  for(const [width,height] of [[1093,614],[910,512],[600,800],[360,800]]){
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await settle();
   assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),'horizontal overflow at '+width);
   const stepBoxes=await evaluate(`Array.from(document.querySelectorAll('.workspace-stations .workspace-step')).map(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,height:r.height};})`);
   assert.ok(stepBoxes.every(b=>b.width>0&&b.height>=32&&b.left>=-1&&b.right<=width+1),'Every numbered step stays reachable at '+width);
   const track=await rect('.workspace-progress-track');
   assert.ok(track.width>0&&track.x>=-1&&track.right<=width+1&&stepBoxes.every(b=>b.left>=track.x-1&&b.right<=track.right+1),'All four sections stay within the same progress track at '+width);
   await open('tools');await shot('layer-'+width);assert.ok(await evaluate('document.querySelector("#workspace-layer").getBoundingClientRect().right<=innerWidth+1'));await close();
  }
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await settle();
  await assertFlow('trace');assert.equal((await stream()).animation,'none','Reduced motion retains the active extent without moving arrows');
  await call('Emulation.setEmulatedMedia',{features:[]});await settle();
 });
 await check('tracing continues behind a layer and stop remains accessible',async()=>{
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await evaluate('LAB.locale.set("en")');
  await pointer(action('station','trace'));await pointer('[data-action="trace-install"]');await click('[data-action="trace-finish"]');
  // Use direct trusted pointer here: the legacy click helper deliberately skips animations.
  await pointer('[data-action="trace"][data-side="R"]');
  await assertFlow('trace');assert.equal(await evaluate('document.querySelector(".workspace-load-link").hidden'),true,'A scan in progress cannot advertise DATA SET readiness');
  await open('tools');const before=await capture();await sleep(500);assert.notEqual(await capture(),before,'authoritative trace ticks continue');
  assert.equal(await evaluate('document.querySelector("[data-workspace-action=trace-stop]").disabled'),false);
  await pointer('#workspace-layer '+action('trace-stop'));
  for(let i=0;i<80&&!await evaluate('document.querySelector("[data-workspace-action=trace-stop]").disabled');i++)await sleep(50);
  assert.equal(await evaluate('document.querySelector("[data-workspace-action=trace-stop]").disabled'),true);await close();
  await assertFlow('trace');
 });
 await check('nested settings remain accessible and changes preserve current layer',async()=>{
  await open('order');await click('[data-action="settings"]');assert.equal(await evaluate('document.getElementById("settings-dialog").open'),true);
  await escape();assert.equal(await evaluate('document.getElementById("settings-dialog").open'),false);assert.equal(await evaluate('document.getElementById("workspace-layer").open'),true,'Escape dismisses only the nested dialog');await close();
 });
 await check('rapid layer close and a newer open cannot traverse twice or lose the newer request',async()=>{
  const before=await capture();await open('tools');
  await evaluate('for(let i=0;i<2;i++)document.getElementById("workspace-layer-title").dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,cancelable:true}));LAB.application.reveal("#case-select")');
  await sleep(180);assert.equal(await evaluate('location.hash'),'#main');assert.equal(await evaluate('document.getElementById("workspace-layer").dataset.panel'),'order');
  assert.equal(await evaluate('document.getElementById("workspace-layer").open'),true);assert.equal(await capture(),before);await close();
 });
 const device=async name=>{await click('[data-action="'+name+'"]');await settle();};
 async function prepare(gui=false){
  await device('reset');await click('[data-action="trace"][data-side="BOTH"]');await device('load');if(gui)await device('mode');
  await device('block');await assertFlow('edge',['trace','block']);
  for(const name of ['mount','clamp','cover','start'])await device(name);
 }
 await evaluate('window.workspaceState=null;const workspaceDispatch=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>{const next=workspaceDispatch(c,e);workspaceState=next.state;return next}');
 await check('compact next step follows the authoritative guide and survives tool layers',async()=>{
  await evaluate('LAB.locale.set("en")');await device('reset');await close();
  await assertFlow('trace');await device('block');await close();await assertFlow('trace');
  const guidance=()=>evaluate('document.querySelector(".workspace-guide-brief").textContent');
  const assertGuide=async()=>{
   assert.equal(await evaluate('document.querySelector(".workspace-guide-brief").checkVisibility()'),true);
   const expected=await evaluate('LAB.locale.displayText(LAB.practice.guide(LAB.session.import(LAB.application.capture().payload).state).summary)');
   assert.ok((await guidance()).includes(expected));
  };
  await assertGuide();const initial=await guidance();
  await click('[data-action="trace"][data-side="R"]');await settle();await assertFlow('trace');
  assert.equal(await evaluate('document.querySelector(".workspace-load-link").checkVisibility()'),true,'Completed tracing still requires explicit DATA SET');
  const acquired=await capture();await pointer(action('load-panel'));
  assert.equal(await capture(),acquired,'The load-panel shortcut navigates without issuing a device action');
  assert.equal(await evaluate('document.activeElement.matches(".original-keyboard [data-action=load]")'),true,'The shortcut focuses the original DATA SET key');
  await assertFlow('trace');
  await device('load');await close();await assertGuide();await assertFlow('block',['trace']);
  assert.equal(await evaluate('document.querySelector(".workspace-block-reminder").checkVisibility()'),true,'The panel keeps a persistent route back to unfinished blocking');
  const blockingReturnState=await capture();await pointer('.workspace-block-reminder [data-value="block"]');
  assert.equal(await capture(),blockingReturnState,'Returning to blocking must not change the loaded trace or device inputs');
  assert.equal(await evaluate('document.getElementById("main").dataset.station'),'block');
  assert.equal(await evaluate('document.querySelector(".workspace-block-reminder").hidden'),true,'The reminder does not duplicate the blocking workstation');
  await pointer(action('station','edge'));
  await device('eye');await assertFlow('trace');
  assert.equal(await evaluate('document.querySelector(".workspace-block-reminder").hidden'),true,'A reminder for the loaded right eye cannot carry over to an untraced left eye');
  assert.equal(await evaluate('workspaceState.eye'),'L','A mirrored preview does not replace acquiring the other eye');
  assert.equal(await evaluate('document.querySelector(".workspace-load-link").hidden'),true,'Loading the old right-eye trace cannot prepare the left eye');
  await device('eye');await assertFlow('block',['trace']);
  await device('start');await close();await assertFlow('block',['trace']);
  assert.notEqual(await guidance(),initial,'The next step changes after loading the contour');
  const loaded=await guidance();await open('tools');await close();assert.equal(await guidance(),loaded);
  await select('practice-mode','explore');await close();assert.equal(await evaluate('document.querySelector(".workspace-guide-brief").checkVisibility()'),true);
  assert.match(await guidance(),/Work From The Order/);assert.doesNotMatch(await guidance(),/Next Step/);
  await select('practice-mode','guided');await close();await assertGuide();
  // Reader navigation is independent from the instrument. Exercise actual
  // controls so a passing DOM placement check cannot mask blocked interaction.
  await pointer(action('page','guide'));
  assert.equal(await evaluate('document.getElementById("workspace-layer").open'),false);
  await select('topic-select','pd');const reading=await capture();
  const readerScroll=()=>evaluate('document.querySelector(".workspace-left-page[data-reader-page=manual]").scrollTop');
  async function wheelReader(deltaY){
   const point=await evaluate('(()=>{const e=document.querySelector(".workspace-left-page[data-reader-page=manual]"),r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,room:e.scrollHeight-e.clientHeight}})()');
   assert.ok(point.room>150,'Use real scrollable teaching content, not a spacer');
   await call('Input.dispatchMouseEvent',{type:'mouseWheel',x:point.x,y:point.y,deltaX:0,deltaY});await sleep(150);await settle();
  }
  await wheelReader(320);const chapterPosition=await readerScroll();assert.ok(chapterPosition>100,'Trusted wheel input reaches the body of chapter A');
  await select('topic-select','height');await settle();assert.equal(await evaluate('document.getElementById("topic-select").value'),'height');
  await select('topic-select','pd');await settle();
  assert.ok(Math.abs(await readerScroll()-chapterPosition)<=3,'A → B → A restores the earlier chapter bookmark');
  await call('Emulation.setDeviceMetricsOverride',{width:430,height:900,deviceScaleFactor:1,mobile:false});await settle();
  await pointer(action('mobile-pane','reference'));await wheelReader(180);const narrowPosition=await readerScroll();assert.ok(narrowPosition>100);
  await pointer(action('mobile-pane','operation'));assert.equal(await evaluate('document.querySelector(".workspace-operation").checkVisibility()'),true);
  await pointer(action('mobile-pane','reference'));
  assert.ok(Math.abs(await readerScroll()-narrowPosition)<=3,'Temporarily hidden narrow reader does not overwrite its bookmark with zero geometry');
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await settle();
  assert.equal(await capture(),reading,'Reading and responsive navigation do not create device events');
  await open('tools');await close();
  assert.equal(await evaluate('document.querySelector(".workspace-shell").dataset.leftPage'),'manual');
  assert.equal(await evaluate('document.getElementById("topic-select").value'),'pd');
  assert.equal(await capture(),reading,'Returning from a tool preserves both session and manual chapter');
  await evaluate('document.querySelector(".workspace-left-page[data-reader-page=manual]").focus()');
  for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key:'ArrowDown',code:'ArrowDown',windowsVirtualKeyCode:40});
  assert.equal(await capture(),reading,'Arrow keys inside the reader cannot operate the device');
  await pointer('.original-keyboard [data-action="screen"]');
  assert.equal(await evaluate('workspaceState.screen'),'MENU','Machine controls remain usable beside the manual');
  assert.equal(await evaluate('document.getElementById("topic-select").value'),'pd','A real machine action cannot steal a manually selected chapter');
  assert.equal(await evaluate('document.querySelector(".workspace-shell").dataset.leftPage'),'manual');
  await pointer('.workspace-reader-tabs '+action('page','guide'));
  assert.equal(await evaluate('document.querySelector(".workspace-shell").dataset.leftPage'),'guide');
  await evaluate('document.querySelector(".control-console[data-machine-keyboard]").focus()');
  for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key:'ArrowDown',code:'ArrowDown',windowsVirtualKeyCode:40});
  await settle();
  assert.equal(await evaluate('workspaceState.menuCursor'),'DRESSING','The trusted keyboard cursor really changes the device');
  assert.equal(await evaluate('document.getElementById("topic-select").value'),await evaluate('LAB.guidance.pageTopic(workspaceState)'),'Keyboard and button paths share the same live topic projection');
  assert.equal(await evaluate('document.activeElement.matches(".control-console[data-machine-keyboard]")'),true,'Automatic guidance never steals focus from the established machine keyboard region');
  await select('topic-select','pd');const displayOnly=await capture(),originalMachineBox=await rect('.lcd-bezel');
  for(const language of ['zh-CN','en','ja']){
   await evaluate(`LAB.locale.set(${JSON.stringify(language)})`);await settle();
   const machineBox=await rect('.lcd-bezel'),viewportSize=await evaluate('({width:innerWidth,height:innerHeight})');
   assert.equal(machineBox.width,originalMachineBox.width,'Translation does not stretch the original LCD');
   assert.equal(machineBox.height,originalMachineBox.height,'Translation preserves the original LCD height');
   assert.ok(machineBox.x>=-1&&machineBox.y>=-1&&machineBox.right<=viewportSize.width+1&&machineBox.bottom<=viewportSize.height+1,'LCD stays visible when translated application labels wrap');
   for(const theme of ['warm','graphite','black']){
    await evaluate(`document.querySelector('[data-theme-choice="${theme}"]').click()`);await settle();
    assert.equal(await evaluate('document.getElementById("topic-select").value'),'pd');
    assert.equal(await evaluate('document.querySelector(".workspace-shell").dataset.leftPage'),'manual');
    assert.equal(await evaluate('document.getElementById("workspace-layer").open'),false);
    assert.deepEqual(await rect('.lcd-bezel'),machineBox,'Theme changes preserve the instrument position within this language');
    await shot('reader-'+language+'-'+theme);
    await pointer(action('page','guide'));
    const panelText=await assertGuideSection('context');
    assert.deepEqual(await rect('.lcd-bezel'),machineBox,'Opening current guidance does not reflow the instrument');
    if(theme==='warm'){
     const currentGuide=await evaluate('(()=>{const p=document.querySelector(".workspace-left-page[data-reader-page=guide]"),r=p.getBoundingClientRect(),g=document.getElementById("operation-guide"),h=g.querySelector(":scope > strong").getBoundingClientRect(),body=g.querySelector("p").getBoundingClientRect();return {headingVisible:h.top>=r.top-1&&h.bottom<=r.bottom+1,explanationVisible:body.top>=r.top-1&&body.bottom<=r.bottom+1};})()');
     assert.ok(currentGuide.headingVisible&&currentGuide.explanationVisible,'Current menu guidance still leads the default reader screen: '+JSON.stringify({language,...currentGuide}));
     await shot('guide-'+language);await shot('guide-context-'+language);
     await pointer(action('page','observation'));await pointer('.workspace-reader-tabs '+action('page','guide'));
     await assertGuideSection('context');assert.equal(await evaluate('document.activeElement.matches(".workspace-reader-tabs [data-value=guide]")'),true,'The remaining guide tab retains visible keyboard focus');await pointer(action('guide-section','coach'));
     assert.equal(await evaluate('document.querySelector(".workspace-shell").dataset.leftPage'),'guide');
     const coachText=await assertGuideSection('coach');assert.notEqual(coachText,panelText,'Step coaching and panel explanations actually display different content');
     assert.equal(await evaluate('(()=>{const r=document.querySelector(".workspace-left-page[data-reader-page=guide]").getBoundingClientRect(),h=document.querySelector("#practice-coach h3").getBoundingClientRect();return h.top>=r.top-1&&h.bottom<=r.bottom+1;})()'),true,'Explicit step-guide navigation still exposes the requested coaching section');
     await shot('guide-coach-'+language);assert.deepEqual(await rect('.lcd-bezel'),machineBox,'Targeting a guide section does not move the instrument');
     await pointer(action('guide-section','context'));await assertGuideSection('context');
    }
    await select('topic-select','pd');await settle();
    assert.deepEqual(await rect('.lcd-bezel'),machineBox,'Returning to the manual does not reflow the instrument');
    assert.equal(await capture(),displayOnly,'Reading preferences do not change the exercise');
   }
  }
  await evaluate('LAB.locale.set("en");document.querySelector("[data-theme-choice=warm]").click()');await settle();
  await call('Emulation.setDeviceMetricsOverride',{width:1366,height:768,deviceScaleFactor:1,mobile:false});await settle();
  await pointer(action('page','guide'));await assertGuideSection('context');
  const guideScroll=()=>evaluate('document.querySelector(".workspace-left-page[data-reader-page=guide]").scrollTop');
  const contextPosition=await guideScroll();await pointer(action('guide-section','coach'));
  const guidePoint=await evaluate('(()=>{const p=document.querySelector(".workspace-left-page[data-reader-page=guide]"),r=p.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,room:p.scrollHeight-p.clientHeight};})()');
  assert.ok(guidePoint.room>40,'Step guidance provides real content for the independent-bookmark check');
  await call('Input.dispatchMouseEvent',{type:'mouseWheel',x:guidePoint.x,y:guidePoint.y,deltaX:0,deltaY:160});await sleep(150);await settle();
  const coachPosition=await guideScroll();assert.ok(coachPosition>20,'Trusted scrolling reaches later step guidance');
  await pointer(action('guide-section','context'));await assertGuideSection('context');
  assert.ok(Math.abs(await guideScroll()-contextPosition)<=3,'The panel bookmark is not overwritten by the step page scroll');
  await pointer(action('guide-section','coach'));await assertGuideSection('coach');
  assert.ok(Math.abs(await guideScroll()-coachPosition)<=3,'Returning to steps restores its separate bookmark');
  await pointer(action('page','observation'));await pointer('.workspace-reader-tabs '+action('page','guide'));await assertGuideSection('context');
  assert.ok(Math.abs(await guideScroll()-contextPosition)<=3,'Reopening the unified entry preserves the panel bookmark');
  await pointer(action('guide-section','coach'));assert.ok(Math.abs(await guideScroll()-coachPosition)<=3,'Reopening the guide also preserves the step bookmark');
  for(const fromLayer of [false,true]){
   if(fromLayer)await open('order');
   await evaluate('LAB.application.reveal("#practice-coach h3")');
   for(let i=0;i<30&&await evaluate('document.getElementById("workspace-layer").open');i++)await sleep(20);
   await settle();await assertGuideSection('coach');
   assert.equal(await evaluate('(()=>{const p=document.querySelector(".workspace-left-page[data-reader-page=guide]").getBoundingClientRect(),h=document.querySelector("#practice-coach h3").getBoundingClientRect();return h.top>=p.top-1&&h.bottom<=p.bottom+1;})()'),true,'Explicit guide targets survive delayed bookmark restoration'+(fromLayer?' after closing a layer':''));
  }
  assert.equal(await capture(),displayOnly,'Guide subpages and their bookmarks never change the exercise');
  await call('Emulation.setDeviceMetricsOverride',{width:360,height:800,deviceScaleFactor:1,mobile:false});await settle();
  await pointer(action('mobile-pane','reference'));
  for(const key of ['context','coach']){
   await pointer(action('guide-section',key));await assertGuideSection(key);
   const tabs=await evaluate('Array.from(document.querySelectorAll(".workspace-guide-tabs button")).map(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,visible:e.checkVisibility()};})');
   assert.ok(tabs.length===2&&tabs.every(t=>t.visible&&t.width>0&&t.left>=0&&t.right<=360),'Both guide choices remain visible on a narrow screen');
   assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true,'Guide subpages do not add horizontal overflow');
   await shot('guide-'+key+'-360');
  }
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await settle();
  await device('reset');await close();
  assert.equal(await evaluate('workspaceState.phase'),'idle');
  await assertFlow('trace');assert.equal(await evaluate('document.querySelector(".workspace-load-link").hidden'),true,'Reset clears previous load readiness');
  assert.equal(await evaluate('document.getElementById("topic-select").value'),'pd','A generic fixed chapter may survive a new exercise');
  await pointer('.workspace-reader-tabs '+action('page','guide'));await assertGuide();
  assert.equal(await evaluate('document.getElementById("key-help").hidden'),true,'A new exercise has no stale special key-help content');
  await pointer(action('page','observation'));
 });
 await check('pinned machining view survives concurrent tracing and both stop paths use the active controller',async()=>{
  await device('reset');await close();await pointer(action('station','edge'));await pointer(action('page','observation'));
  await manualFromGeometry('clamp',{mounted:false,clamped:false,chuckClosed:true},'chuck');
  await manualFromGeometry('clamp',{mounted:false,clamped:false,chuckClosed:false},'chuck');
  await pointer(action('view','geometry'));await pointer('[data-action="mount"]');
  assert.equal(await evaluate('workspaceState.mounted'),false);assert.equal((await observation()).view,'geometry','Rejected mounting before blocking does not change the view');
  await click('[data-action="trace"][data-side="BOTH"]');await device('load');await device('block');await close();await pointer(action('station','edge'));
  await manualFromGeometry('mount',{mounted:true,clamped:false,chuckClosed:false},'lens');
  await pointer(action('view','geometry'));await pointer('[data-action="cover"]');
  assert.equal(await evaluate('workspaceState.coverClosed'),false);assert.equal((await observation()).view,'geometry','A rejected closure while the hand supports the lens cannot change the view');
  await manualFromGeometry('clamp',{mounted:true,clamped:true,chuckClosed:true},'chuck');
  await pointer(action('view','geometry'));await pointer('[data-action="mount"]');
  assert.equal(await evaluate('workspaceState.mounted'),true);assert.equal((await observation()).view,'geometry','A rejected removal while clamped does not change the view');
  await manualFromGeometry('clamp',{mounted:true,clamped:false,chuckClosed:false},'chuck');
  await manualFromGeometry('mount',{mounted:false,clamped:false,chuckClosed:false},'lens');
  await pointer('[data-action="view-tracer"]');assert.equal((await observation()).tracer,true);
  await pointer('[data-action="cover"]');await assertManualMachine({coverClosed:true},'cover','manual-tracer-to-cover');
  assert.equal((await observation()).tracer,false,'A direct accepted cover action replaces an obsolete pinned tracer camera');
  await pointer(action('view','geometry'));await pointer(action('page','guide'));await pointer('[data-action="cover"]');
  assert.equal(await evaluate('workspaceState.coverClosed'),false);assert.equal(await evaluate('document.querySelector(".workspace-left-page[data-reader-page=guide]").checkVisibility()'),true,'A cover action keeps the operating guide open');
  await pointer(action('page','observation'));await assertManualMachine({coverClosed:false});
  await pointer(action('view','geometry'));await pointer('[data-action="cover"]');await open('tools');await sleep(850);
  assert.equal(await evaluate('document.getElementById("workspace-layer").open'),true,'Finishing a cover animation does not close a tool layer');await close();await assertManualMachine({coverClosed:true});
  await pointer(action('view','geometry'));await pointer('[data-action="cover"]');await sleep(150);await pointer('[data-action="cover"]');await assertManualMachine({coverClosed:true},'cover');
  await pointer(action('view','geometry'));await device('reset');await close();assert.equal((await observation()).view,'geometry','Reset does not impersonate a new manual mechanical operation');
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await sleep(100);
  await manualFromGeometry('cover',{coverClosed:true});await manualFromGeometry('cover',{coverClosed:false});
  assert.equal(await evaluate('document.getElementById("handling-display").getAnimations({subtree:true}).some(a=>a.playState==="running")'),false,'Reduced motion keeps the accepted state and camera handoff without decorative movement');
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});await sleep(100);
  await prepare();assert.equal(await evaluate('workspaceState.phase'),'running');
  await assertFlow('edge',['trace','block']);
  await pointer(action('station','trace'));await pointer('[data-action="view-machine"]');
  await pointer('[data-action="trace"][data-side="R"]');await pointer(action('station','edge'));
  await open('tools');const p=await evaluate('({process:workspaceState.progress,trace:workspaceState.scan.progress})');await sleep(350);
  const next=await evaluate('({process:workspaceState.progress,trace:workspaceState.scan.progress})');assert.ok(next.process>p.process&&next.trace>p.trace);
  const concurrent=await evaluate('document.querySelector(".workspace-status > span").textContent');
  assert.equal((concurrent.match(/\d+(?=%)/g)||[]).length,2,'Concurrent edging and tracing each expose their own progress: '+concurrent);
  await assertFlow('edge',['trace','block']);
  assert.equal(await evaluate('document.querySelector(".tracing-scene").hidden'),true,'Pinned machine camera is retained');
  await close();await pointer(action('station','block'));await pointer('.workspace-status '+action('stop'));assert.equal(await evaluate('workspaceState.phase'),'stopped');
  await assertFlow('edge',['trace','block']);
  await device('start');await open('tools');await pointer('#workspace-layer '+action('stop'));assert.equal(await evaluate('workspaceState.phase'),'stopped');
  if(!await evaluate('document.querySelector("#workspace-layer [data-workspace-action=trace-stop]").disabled'))await pointer('#workspace-layer '+action('trace-stop'));
  await close();await shot('concurrent-stopped');
 });
 await check('awaiting confirmation persists in its layer and completed results remain available',async()=>{
  await prepare(true);await device('finish');await close();
  assert.equal(await evaluate('workspaceState.phase'),'awaiting');const frozen=await evaluate('JSON.stringify(workspaceState.snapshot)');assert.ok(frozen);
  await assertFlow('edge',['trace','block']);
  await pointer('.workspace-status [data-value="section"]');await sleep(250);
  assert.equal(await evaluate('workspaceState.phase'),'awaiting');assert.equal(await evaluate('JSON.stringify(workspaceState.snapshot)'),frozen);await shot('awaiting-section');
  await close();await device('start');await device('finish');await close();assert.equal(await evaluate('workspaceState.phase'),'complete');
  await assertFlow('inspect',['trace','block','edge']);
  await pointer(action('station','inspect'));const saved=await capture();await open('review');await close();assert.equal(await capture(),saved);
  await assertFlow('inspect',['trace','block','edge']);
  await device('submit-review');await close();await assertFlow(null,['trace','block','edge','inspect']);
  assert.notEqual((await stream()).animation,'none','After submission all four activated sections retain the requested continuous flow');
  await pointer('#result-area .inspection-evidence > summary');
  assert.equal(await evaluate('document.querySelector("#result-area .inspection-evidence").open'),true,'All checks remain accessible for the three-language badge audit');
  for(const lang of ['zh-CN','en','ja'])for(const width of [1440,430]){
   await evaluate(`LAB.locale.set(${JSON.stringify(lang)})`);await call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});await settle();
   const badges=await evaluate(`Array.from(document.querySelectorAll('.result-section .check')).filter(e=>e.checkVisibility()).map(e=>{const tag=e.querySelector('.check-tag'),b=tag.getBoundingClientRect(),next=tag.nextElementSibling.getBoundingClientRect(),r=document.createRange();r.selectNodeContents(tag);return {text:tag.textContent,inside:Array.from(r.getClientRects()).every(g=>g.left>=b.left-1&&g.right<=b.right+1&&g.bottom<=b.bottom+1),separate:b.right<=next.left-1};})`);
   assert.ok(badges.length&&badges.every(b=>b.inside&&b.separate),JSON.stringify({lang,width,badges}));
   assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'));
  }
  await evaluate('LAB.locale.set("en")');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await settle();await shot('inspection');
 });
 await check('inspection leads with frozen conclusions and retains expandable checks formulas and range evidence',async()=>{
  const native=require('./workspace-layout-helpers.cjs')({root,file,call,evaluate,click,select,version,errors,requests});
  await native.pointer('#result-area .inspection-evidence > summary');
  assert.equal(await evaluate('document.querySelector("#result-area .inspection-evidence").open'),false);
  assert.equal(await evaluate('document.querySelector("#result-area .inspection-overview").checkVisibility()'),true);
  assert.equal(await evaluate('document.querySelector("#result-area .inspection-unverified").checkVisibility()'),true);
  const summary=await evaluate('document.querySelector("#result-area .inspection-overview").textContent');
  const source=await evaluate('workspaceState.runs.at(-1).result.source');
  assert.equal(await evaluate('document.querySelectorAll("#result-area .inspection-evidence [data-result-check]").length'),await evaluate('workspaceState.runs.at(-1).result.items.length'));
  assert.equal(await evaluate('document.querySelector("#result-area .inspection-evidence").textContent.includes(LAB.locale.displayText(workspaceState.runs.at(-1).result.source))'),true);
  const priorities=await evaluate('[...document.querySelectorAll("#result-area .inspection-priority [data-result-check]")].map(e=>e.dataset.resultCheck)');
  const expected=await evaluate('workspaceState.runs.at(-1).result.items.filter(i=>["fail","risk","pending"].includes(i.status)).sort((a,b)=>({fail:0,risk:1,pending:2})[a.status]-({fail:0,risk:1,pending:2})[b.status]).map(i=>i.id)');
  assert.deepEqual(priorities,expected);assert.ok(source);
  await native.pointer('#result-area .inspection-evidence > summary');
  assert.equal(await evaluate('[...document.querySelectorAll("#result-area .inspection-evidence .check")].every(e=>e.checkVisibility())'),true);
  await open('assessment');assert.equal(await evaluate('document.querySelector("#assessment-content .inspection-analysis").open'),false);
  assert.equal(await evaluate('document.querySelector("#assessment-content .inspection-overview").textContent'),summary);
  await native.pointer('#assessment-content .inspection-analysis > summary');
  assert.equal(await evaluate('[...document.querySelectorAll("#assessment-content .analysis-grid>section")].every(e=>e.checkVisibility())'),true);
  const formula='#assessment-content .analysis-grid section:first-child details';
  await native.pointer(formula+' > summary');assert.equal(await evaluate(`document.querySelector(${JSON.stringify(formula+' .formula')}).checkVisibility()`),true);
  const explanation=await evaluate(`(()=>{const d=document.querySelector(${JSON.stringify(formula)});return {formula:d.querySelector('.formula').textContent,coordinates:d.querySelector('.micro').textContent,limits:[...d.querySelectorAll('li')].map(e=>e.textContent)};})()`);
  assert.match(explanation.formula,/P\s*=\s*F\s*e\s*\/\s*10/i);assert.ok(explanation.coordinates.includes(await evaluate('LAB.locale.displayText("TABO")')),JSON.stringify(explanation));assert.ok(explanation.limits.length>0,'Model limits remain accessible');
  await close();await open('coach');await assertGuideSection('coach');await select('topic-select','groove');await settle();
  await native.pointer('#help-content [data-action="demo-start"][data-demo-id="groove-walls"]');
  await native.pointer('#demo-controls [data-action="demo-pause"]');
  await pointer(action('page','guide'));await assertGuideSection('context');
  const steps=await evaluate('LAB.demos.find("groove-walls").steps.length');
  for(let i=1;i<steps;i++)await native.pointer('#demo-controls [data-action="demo-next"]');
  assert.equal(await evaluate('workspaceState.phase'),'complete');
  await evaluate('LAB.application.reveal("#assessment-panel")');await settle();
  assert.equal(await evaluate('document.querySelector("#workspace-layer").dataset.panel'),'assessment');
  const frozenDemo=await evaluate('JSON.stringify(workspaceState)');
  assert.equal(await evaluate('document.querySelector("#assessment-content .inspection-analysis").open'),false);
  await native.pointer('#assessment-content .inspection-analysis > summary');
  assert.equal(await evaluate('document.querySelector("#assessment-content .inspection-analysis").open'),true);
  await native.key('Enter',13);assert.equal(await evaluate('document.querySelector("#assessment-content .inspection-analysis").open'),false);
  await native.key('Enter',13);assert.equal(await evaluate('document.querySelector("#assessment-content .inspection-analysis").open'),true);
  const ranges=await evaluate('LAB.assessment.evaluate(workspaceState.runs.at(-1)).assembly.sectionRequirements.checks.filter(c=>Number.isFinite(c.actualMaximum)).map(c=>c.actual.toFixed(3)+" ~ "+c.actualMaximum.toFixed(3))');
  assert.ok(ranges.length>=4,'Groove depth, width and both walls expose their sampled ranges');
  for(const range of ranges)assert.ok(await evaluate(`document.getElementById('assessment-content').textContent.includes(${JSON.stringify(range)})`),'Full sampled range '+range);
  const requirement='#assessment-content .analysis-grid section:nth-child(2) details:has(.mini-table)';
  await native.pointer(requirement+' > summary');
  assert.equal(await evaluate(`document.querySelector(${JSON.stringify(requirement+' .mini-table')}).checkVisibility()`),true);
  assert.equal(await evaluate('/[\\p{Script=Han}]/u.test(document.querySelector("#assessment-content").innerText)'),false,'English inspection contains no untranslated Chinese');
  assert.equal(await evaluate('JSON.stringify(workspaceState)'),frozenDemo,'Reading disclosures never changes the demonstration controller');
  await shot('inspection-details');await native.pointer('#demo-controls [data-action="demo-exit"]');await settle();await close();
  assert.equal(await evaluate('document.querySelector(".workspace-left-page[data-reader-page=manual]").checkVisibility()'),true,'Exiting a demonstration restores its original manual page');
  assert.equal(await evaluate('document.querySelector(".workspace-guide-tabs [data-value=coach]").getAttribute("aria-pressed")'),'true','Exiting a demonstration restores the saved guide subpage as well');
  await assertFlow(null,['trace','block','edge','inspect']);
  // A reviewed historical run cannot suppress an unfinished subsequent cut.
  await device('eye');await device('eye');
  for(let i=0;i<4&&await evaluate('workspaceState.settings.mode!=="AUT"');i++)await device('mode');
  assert.equal(await evaluate('workspaceState.settings.mode'),'AUT');await device('start');
  for(let i=0;i<200&&!await evaluate('LAB.engine.processingStage(workspaceState)==="ROUGH"');i++)await sleep(30);
  assert.equal(await evaluate('LAB.engine.processingStage(workspaceState)'),'ROUGH');
  await device('form');assert.equal(await evaluate('workspaceState.workflow.guideRequested'),true);await device('finish');
  assert.ok(await evaluate('workspaceState.progress>=.75'),'Reach the confirmation after coarse removal before cancelling');
  assert.equal(await evaluate('workspaceState.phase'),'awaiting');await device('stop');await close();
  assert.equal(await evaluate('workspaceState.workpieces[workspaceState.eye].status'),'partial');
  await assertFlow('edge',['trace','block']);
  await device('cover');await device('clamp');await device('mount');await close();
  await assertFlow('edge',['trace','block']);
  await device('new-blank');await close();await assertFlow('block',['trace']);
  assert.equal((await flow()).find(s=>s.key==='inspect').progress,'pending','A historic result cannot complete the replacement blank');
 });
 await check('independent practice keeps teaching answers locked in every auxiliary destination',async()=>{
  await select('practice-mode','independent');await close();const before=await capture();
  assert.equal(await evaluate('document.querySelector(".workspace-guide-brief").checkVisibility()'),false,'Independent practice hides current-step answers');
  assert.equal(await evaluate('document.querySelector(".workspace-block-reminder").hidden'),true,'Independent practice does not disclose the next required operation');
  await assertFlow(null);assert.ok((await flow()).every(s=>s.progress==='pending'&&s.animation==='none'),'Independent practice keeps numbered navigation without coaching cues');
  assert.equal((await stream()).animation,'none','Independent practice does not animate an empty coaching extent');
  await open('tools');await pointer('#workspace-layer [data-value="section"]');assert.equal(await evaluate('document.getElementById("section-panel").hidden'),true);
  assert.equal(await evaluate('document.querySelector("[data-panel=section] .workspace-availability").checkVisibility()'),true);
  assert.equal(await capture(),before);await close();
  // Manual operation starts are the only view handoff; passive ticks, rejected
  // keys and completed scans must not override a subsequent camera choice.
  for(const mode of ['guided','independent','explore'])for(const language of ['zh-CN','en','ja']){
   await select('practice-mode',mode);await device('reset');await close();await evaluate(`LAB.locale.set(${JSON.stringify(language)})`);
   await pointer(action('station','edge'));await pointer(action('page','observation'));
   await manualFromGeometry('cover',{coverClosed:true},'cover',mode==='guided'&&language==='zh-CN'?'manual-cover-closing':null);
   if(mode==='independent')await shot('manual-cover-'+language);
   await manualFromGeometry('cover',{coverClosed:false},'cover',mode==='guided'&&language==='zh-CN'?'manual-cover-opening':null);
   await pointer(action('station','trace'));await pointer(action('page','observation'));await pointer(action('view','geometry'));
   await pointer('[data-action="trace"][data-side="R"]');
   assert.equal((await observation()).view,'geometry','A rejected scan without an installed frame does not change the view');
   await pointer('[data-action="trace-install"]');
   assert.equal(await evaluate('workspaceState.traceRig.status'),'installing');assert.equal((await observation()).tracer,true,'Installation shows its accepted mechanical movement');
   await device('trace-finish');await close();await pointer(action('view','geometry'));
   await pointer('[data-action="trace"][data-side="R"]');await sleep(450);await assertLiveTrace(language);
   if(mode==='independent'){
    assert.equal(await evaluate('document.querySelector(".workspace-guide-brief").checkVisibility()'),false);
    assert.equal(await evaluate('document.querySelector("#lab-stage svg")===null&&document.getElementById("section-panel").hidden&&document.getElementById("assessment-panel").hidden'),true,'Physical movement does not reveal target geometry, teaching sections or assessment answers');
    await shot('independent-live-'+language);
   }
   await pointer(action('view','geometry'));await sleep(220);
   assert.equal((await observation()).geometry,true,'A deliberate geometry selection after start survives background trace ticks');
   if(mode==='independent'){
    const locked=await observation();assert.ok(locked.placeholder);assert.doesNotMatch(locked.placeholder,/等待描形|Waiting For Tracing|トレース待ち/,'The locked preview describes the live operation, not an idle edger');
   }
   await pointer('.workspace-status '+action('trace-stop'));await device('trace-finish');await close();
   assert.equal(await evaluate('workspaceState.scan.status'),'stopped');assert.equal((await observation()).view,'geometry','Stop does not steal a manually chosen view');
   await pointer(action('page','guide'));
   await pointer('[data-action="trace"][data-side="R"]');
   assert.equal(await evaluate('document.querySelector(".workspace-left-page[data-reader-page=guide]").checkVisibility()'),true,'An accepted operation does not close the user\'s operating guide');
   await pointer(action('page','observation'));
   assert.equal((await observation()).tracer,true,'A new accepted scan reopens its own physical scene');
   await device('trace-finish');await close();assert.equal(await evaluate('workspaceState.scan.status'),'complete');
   await pointer(action('station','edge'));await pointer(action('view','geometry'));await pointer('[data-action="load"]');await close();
   assert.equal(await evaluate('workspaceState.loaded'),true);assert.equal((await observation()).view,'geometry','DATA SET preserves the selected observation view');
   assert.equal(await evaluate('document.querySelector(".workspace-status [data-workspace-action=trace-stop]").hidden'),true,'A completed trace no longer advertises a running stop control');
  }
  await select('practice-mode','independent');await device('reset');await close();await pointer(action('station','trace'));await pointer(action('page','observation'));
  await pointer('[data-action="trace-install"]');await device('trace-finish');await close();await pointer(action('view','geometry'));
  await pointer('[data-action="trace"][data-side="R"]');await sleep(250);
  const interrupted=await evaluate('LAB.application.capture().payload');await device('reset');await close();
  await evaluate(`LAB.application.prepare(${JSON.stringify(interrupted)}).commit()`);await settle();
  const recovered=await evaluate('({state:LAB.session.import(LAB.application.capture().payload).state,stop:document.querySelector(".workspace-status [data-workspace-action=trace-stop]").hidden})');
  assert.equal(recovered.state.scan.status,'stopped','Restoration retains the existing paused tracing policy');assert.equal(recovered.stop,true,'Restored interrupted scan cannot display a running stop affordance');
  await sleep(220);assert.equal(await evaluate('document.querySelector("#lab-stage svg")===null&&document.getElementById("section-panel").hidden'),true,'Restoration keeps independent teaching answers locked');
 });
 await check('offline runtime and JavaScript error audit',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);});
 fs.writeFileSync(path.join(root,'test-results','workspace-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,checks,errors,requests,environment:'Windows Edge headless; file:// offline; trusted CDP pointer and keyboard; effective viewport zoom, not native browser zoom'},null,2));
};

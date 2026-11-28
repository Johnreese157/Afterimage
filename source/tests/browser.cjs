// Own fresh browser profile only. Navigate the actual file:// release with the
// page network offline before first navigation. No server or dev build involved.
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {root}=require('./load.cjs');
const {waitForPageEndpoint}=require('./browser-handshake.cjs');
const browser=process.argv[2]||'chrome';
const environment=require('./browser-environment.cjs');
environment.assertRuntime();
const executable=environment.executable(browser);
const resources=require('./browser-resources.cjs')(root,browser);
const profile=resources.profile;
fs.mkdirSync(profile,{recursive:true});
let child=resources.launch(executable,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:['ignore','ignore','pipe']});
let launchLog='',launchError=null;
function watchLaunch(process){
  process.on('error',error=>{launchError=error.message;});
  process.stderr?.on('data',d=>{launchLog=(launchLog+d).slice(-4000);});
}
watchLaunch(child);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws,seq=0,allowTestNavigation=false;const pending=new Map(),events=[],checks=[],errors=[],requests=[];
function call(method,params={}){if(method==='Page.reload'||method==='Page.navigate')allowTestNavigation=true;return new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},20000);pending.set(id,{resolve:r=>{clearTimeout(timer);resolve(r);},reject:e=>{clearTimeout(timer);reject(e);}});ws.send(JSON.stringify({id,method,params}));});}
async function evaluate(expression){const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text+': '+r.exceptionDetails.exception?.description);return r.result.value;}
// Legacy workflow suites use the public skip control; dedicated tracing tests exercise real time and pending data.
const revealControl=async selector=>{await evaluate(`LAB.application.reveal(${JSON.stringify(selector)})`);await evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))");};
const click=async selector=>{await revealControl(selector);return evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw Error('missing control');if(${!process.argv.includes('--tracing')}&&e.dataset.action==='trace'){const install=document.querySelector('[data-action=trace-install]'),skip=document.querySelector('[data-action=trace-finish]');if(!install.disabled){const src=document.getElementById('trace-source').value;document.getElementById('tracing-eye').value=src==='DUMMY'?(e.dataset.side==='L'?'R':'L'):e.dataset.side==='L'?'L':'R';install.click();if(!skip.disabled)skip.click();}}e.click();if(${!process.argv.includes('--tracing')}&&e.dataset.action==='trace'){const skip=document.querySelector('[data-action="trace-finish"]');if(skip&&!skip.disabled)skip.click();}if(${!process.argv.includes('--shell')}&&document.getElementById('shell-dialog')?.open&&!document.getElementById('shell-discard').hidden)document.getElementById('shell-discard').click();return true;})()`)};
const select=async(id,value)=>{await revealControl("#"+id);return evaluate(`(()=>{const e=document.getElementById(${JSON.stringify(id)});e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('change',{bubbles:true}));if(${!process.argv.includes('--shell')}&&document.getElementById('shell-dialog')?.open&&!document.getElementById('shell-discard').hidden)document.getElementById('shell-discard').click();return true;})()`)};
// Explicit test navigations accept the native beforeunload prompt raised after trusted pointer input.
// Real pointer input: one double click on the full-screen boot, no hidden skip API.
async function skipBoot(){
  for(const clickCount of [1,2]){
    await call('Input.dispatchMouseEvent',{type:'mousePressed',x:24,y:80,button:'left',clickCount});
    await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:24,y:80,button:'left',clickCount});
  }
}
async function check(name,fn){await fn();checks.push(name);console.log('PASS',name);}
(async()=>{
 try{
  const portFile=path.join(profile,'DevToolsActivePort');
  const endpoint=await waitForPageEndpoint({portFile,processState:()=>({exitCode:child.exitCode,log:launchLog,error:launchError})});
  ws=new WebSocket(endpoint);await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}}else{events.push(m);if(m.method==='Page.javascriptDialogOpening'&&m.params.type==='beforeunload'&&allowTestNavigation){allowTestNavigation=false;call('Page.handleJavaScriptDialog',{accept:true}).catch(e=>errors.push({text:e.message}));}if(m.method==='Page.loadEventFired')allowTestNavigation=false;if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);if(m.method==='Network.requestWillBeSent')requests.push(m.params.request.url);}};
  const version=await call('Browser.getVersion');
  await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:resources.downloads,eventsEnabled:true});
  await call('Page.enable');if(!process.argv.includes('--first-use'))await call('Page.addScriptToEvaluateOnNewDocument',{source:require('./consent-fixture.cjs').source});await call('Runtime.enable');await call('Network.enable');
  await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  if(process.argv.includes('--first-use'))await call('Page.addScriptToEvaluateOnNewDocument',{source:'globalThis.firstPaintThemes=[];const paint=()=>{if(document.body)firstPaintThemes.push(document.documentElement.dataset.theme);if(firstPaintThemes.length<10)requestAnimationFrame(paint);};requestAnimationFrame(paint);'});
  const file=path.join(root,'release','FE-100-LAB-v1.0.0.html');await call('Page.navigate',{url:pathToFileURL(file).href});
  for(let i=0;i<100;i++){if(await evaluate("!!document.querySelector('#lcd .lcd-screen')"))break;await sleep(100);}
  for(let i=0;i<200&&!await evaluate('!!globalThis.LAB?.shell?.status().ready');i++)await sleep(50);
  if(!process.argv.includes('--shell'))await skipBoot();
  const restartBrowser=async(url=pathToFileURL(file).href)=>{
    await call('Browser.close');ws.close();
    // This process supervises the owned browser job; allow its graceful drain
    // under concurrent disk load before reopening the persistence profile.
    const closeDeadline=Date.now()+30000;
    while(child.exitCode===null&&Date.now()<closeDeadline)await sleep(50);
    if(child.exitCode===null)throw Error('Browser did not close before persistence test');
    resources.stop();
    if(fs.existsSync(portFile))fs.unlinkSync(portFile);
    launchLog='';launchError=null;
    child=resources.launch(executable,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:['ignore','ignore','pipe']});
    watchLaunch(child);
    const endpoint=await waitForPageEndpoint({portFile,processState:()=>({exitCode:child.exitCode,log:launchLog,error:launchError})});
    ws=new WebSocket(endpoint);await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej;});
    ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}}else{events.push(m);if(m.method==='Page.javascriptDialogOpening'&&m.params.type==='beforeunload'&&allowTestNavigation){allowTestNavigation=false;call('Page.handleJavaScriptDialog',{accept:true}).catch(e=>errors.push({text:e.message}));}if(m.method==='Page.loadEventFired')allowTestNavigation=false;if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);if(m.method==='Network.requestWillBeSent')requests.push(m.params.request.url);}};
    await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:resources.downloads,eventsEnabled:true});
    await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:require('./consent-fixture.cjs').source});await call('Runtime.enable');await call('Network.enable');
    await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
    await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
    await call('Page.navigate',{url});
  };
  if(process.argv.includes('--first-use')){await require('./first-use-browser.cjs')({root,file,call,evaluate,errors,requests,skipBoot});return;}
  if(process.argv.includes('--shell')){await require('./shell-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests,restartBrowser,skipBoot});return;}
  if(process.argv.includes('--garden')){await require('./garden-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests,skipBoot,downloads:resources.downloads});return;}
  const enterPractice=()=>require('./onboarding-browser.cjs')({evaluate,click,select,keepGuideInvitation:process.argv.includes('--step-guide')});
  await enterPractice();
  if(process.argv.includes('--learning-tools')){await require('./learning-tools-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests,restartBrowser,skipBoot,enterPractice});return;}
  if(process.argv.includes('--step-guide')){await require('./step-guide-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests,restartBrowser,skipBoot,enterPractice});return;}
  if(process.argv.includes('--player')){await require('./player-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests,restartBrowser,skipBoot,enterPractice});return;}
  if(process.argv.includes('--locale')){await require('./locale-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests,restartBrowser,skipBoot,enterPractice});return;}
  if(process.argv.includes('--visual-layout')){await require('./visual-layout-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});return;}
  if(process.argv.includes('--workspace')){await require('./workspace-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});return;}
  if(process.argv.includes('--release-journey')){await require('./release-journey-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});return;}
  if(process.argv.includes('--polishing')){await require('./polishing-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});return;}
  // Existing suites are the retained Type PC compatibility contract. The PLB suite checks the new default separately.
  await require('./legacy-pc-browser.cjs')({evaluate});
  if(process.argv.includes('--diagrams')){await require('./diagrams-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});return;}
  if(process.argv.includes('--readability')){await require('./readability-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});return;}
  if(process.argv.includes('--rc-closure')){await require('./rc-closure-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});return;}
  if(process.argv.includes('--repair-style')){await require('./repair-style-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});return;}
  if(process.argv.includes('--render-projections')){await require('./render-projections-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});return;}
  if(process.argv.includes('--security')){await require('./security-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});return;}
  if(process.argv.includes('--power-cycle')){await require('./power-cycle-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});return;}
  if(process.argv.includes('--geometry-evidence')){await require('./geometry-evidence-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});return;}
  if(process.argv.includes('--menu-completion')){await require('./menu-completion-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});return;}
  if(process.argv.includes('--tracing')){await require('./tracing-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});return;}
  if(process.argv.includes('--maintenance')){await require('./maintenance-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});return;}
  if(process.argv.includes('--guidance')){
   await require('./guidance-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});
   return;
  }
  if(process.argv.includes('--workflow-sticky')){
   await require('./workflow-sticky-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});
   return;
  }
  if(process.argv.includes('--bevel-adjustment')){
   await require('./bevel-adjustment-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});
   return;
  }
  if(process.argv.includes('--size-adjustment')){
   await require('./size-adjustment-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});
   return;
  }
  if(process.argv.includes('--render-efficiency')){
   await require('./render-efficiency-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});
   return;
  }
  if(process.argv.includes('--themes')){
   await require('./themes-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests,skipBoot,enterPractice});
   return;
  }
  if(process.argv.includes('--handling')){
   await require('./handling-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});
   return;
  }
  if(process.argv.includes('--handling-order')){
   await require('./handling-order-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});
   return;
  }
  if(process.argv.includes('--handling-process')){
   await require('./handling-process-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});
   return;
  }
  if(process.argv.includes('--workorder-layout')){
   await require('./workorder-layout.cjs')({root,file,call,evaluate,click,select,version,errors,requests});
   return;
  }
  if(process.argv.includes('--panel-alignment')){
   await require('./panel-alignment.cjs')({root,file,call,evaluate,click,select,version,errors,requests});
   return;
  }
  if(process.argv.includes('--styles')){
   await require('./styles.cjs')({root,file,call,evaluate,click,select,version,errors,requests});
   return;
  }
  if(process.argv.includes('--learning')){
   await require('./learning.cjs')({root,file,call,evaluate,select,version,errors,requests});
   return;
  }
  if(process.argv.includes('--learning-layout')){
   await require('./learning-layout.cjs')({root,file,call,evaluate,click,select,version,errors,requests});
   return;
  }
  if(process.argv.includes('--demos')){
   await require('./demos-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});
   return;
  }
  if(process.argv.includes('--advanced-demos')){
   await require('./demos-advanced-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});
   return;
  }
  if(process.argv.includes('--async-audit')){
   await require('./async-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});
   return;
  }
  if(process.argv.includes('--lcd-flow')){
   await require('./lcd-flow-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});
   return;
  }
  if(process.argv.includes('--lcd-profile')){
   await require('./lcd-profile-browser.cjs')({root,file,call,evaluate,click,version,errors,requests});
   return;
  }
  if(process.argv.includes('--lcd-processes')){
   await require('./lcd-processes-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});
   return;
  }
  if(process.argv.includes('--lcd-menu')){
   await require('./lcd-menu-browser.cjs')({root,file,call,evaluate,click,version,errors,requests});
   return;
  }
  await check('first file:// load with network offline and fresh profile',async()=>{assert.equal(await evaluate('location.protocol'),'file:');assert.ok(await evaluate("!!document.querySelector('#lcd .lcd-screen')"));assert.equal(errors.length,0);});
  await check('counter first entry and return via physical panel controls',async()=>{await click('[data-action="screen"]');await click('[data-action="form"]');assert.match(await evaluate("document.querySelector('#lcd').textContent"),/玻璃.*000000 片/s);await click('[data-action="form"]');await click('[data-action="screen"]');assert.match(await evaluate("document.querySelector('#lcd').textContent"),/操作参数/);assert.match(await evaluate("document.querySelector('#lcd').textContent"),/0\.00/);await click('[data-action="screen"]');});
  await click('[data-action="trace"][data-side="BOTH"]');await click('[data-action="load"]');
  await check('smooth contour present after trace and DATA SET',async()=>{assert.match(await evaluate("document.querySelector('[data-lcd-mark=outline]').getAttribute('d')"),/Q/);});
  await check('POL leaves LCD unchanged and explains externally',async()=>{const before=await evaluate("document.querySelector('#lcd').innerHTML");await click('[data-action="pol"]');assert.equal(await evaluate("document.querySelector('#lcd').innerHTML"),before);assert.match(await evaluate("document.querySelector('#teaching-feedback').textContent"),/抛光/);});
  await check('help mode does not execute device actions',async()=>{const before=await evaluate("document.querySelector('#lcd').innerHTML");await click('[data-action="panel-help"]');await click('[data-action="plus"]');assert.equal(await evaluate("document.querySelector('#lcd').innerHTML"),before);await click('[data-action="panel-help"]');});
  await check('layout viewport at 100/125/150 percent page scale',async()=>{
   for(const scale of [1,1.25,1.5]){await call('Emulation.setPageScaleFactor',{pageScaleFactor:scale});const boxes=await evaluate(`(()=>{const s=document.querySelector('#lcd .lcd-screen');return [...s.querySelectorAll(':scope > g[data-lcd-field] > text,:scope > text')].map(e=>{const b=e.getBBox();return {text:e.textContent,x:b.x,y:b.y,right:b.x+b.width,bottom:b.y+b.height};});})()`);for(const b of boxes)assert.ok(b.x>=0&&b.right<=640&&b.y>=0&&b.bottom<=360,JSON.stringify(b));}
   await call('Emulation.setPageScaleFactor',{pageScaleFactor:1});
  });
  await evaluate("document.querySelector('.faithful-panel').scrollIntoView({block:'center'})");
  const clip=await evaluate("(()=>{const b=document.querySelector('#lcd').getBoundingClientRect();return {x:b.left+scrollX,y:b.top+scrollY,width:b.width,height:b.height,scale:1};})()");
  const shot=await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});fs.writeFileSync(path.join(root,'test-results',browser+'-layout.png'),Buffer.from(shot.data,'base64'));
  await check('automatic processing changes section before completion',async()=>{
   await click('[data-action="block"]');await click('[data-action="mount"]');await click('[data-action="clamp"]');await click('[data-action="cover"]');await click('[data-action="start"]');
   for(let i=0;i<100;i++){if((await evaluate("document.querySelector('#lcd').textContent")).includes('B CRV'))break;await sleep(100);}
   const before=await evaluate("document.querySelector('#lcd').innerHTML");assert.match(before,/B CRV/);await sleep(400);assert.notEqual(await evaluate("document.querySelector('#lcd').innerHTML"),before);
   await click('[data-action="stop"]');const paused=await evaluate("document.querySelector('#lcd').innerHTML");await sleep(250);assert.equal(await evaluate("document.querySelector('#lcd').innerHTML"),paused);await click('[data-action="start"]');await click('[data-action="finish"]');assert.match(await evaluate("document.querySelector('#lcd').textContent"),/FPD/);
  });
  await check('all LCD template families render finite SVG in browser',async()=>{
   const result=await evaluate(`(()=>{const E=LAB.engine;let s=E.initial();let errors=[];for(const screen of ['MENU','PARAM','COUNTER','SFB_SETTINGS','THICKNESS','HALF_EYE']){s.screen=screen;const out=LAB.lcd.menuFor(s,E);if(!out||/NaN|undefined|Infinity/.test(out))errors.push(screen);}return errors;})()`);assert.deepEqual(result,[]);
  });
  await check('no remote runtime requests or JS exceptions',async()=>{assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);assert.deepEqual(errors,[]);});
  fs.writeFileSync(path.join(root,'test-results',browser+'-browser.json'),JSON.stringify({releaseSha256:require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,environment:'Windows headless; fresh profile; actual release file://; CDP network offline before first page load',checks,errors,requests,manualDoubleClick:false,standardBrowserZoom:false},null,2));
 }catch(e){const error=e?.stack||e?.message||require('node:util').inspect(e);fs.writeFileSync(path.join(root,'test-results',browser+'-browser-failure.json'),JSON.stringify({checks,error,errors,requests},null,2));console.error(error);process.exitCode=1;}
 finally{if(ws?.readyState===1){try{await call('Browser.close');}catch(_){}ws.close();}try{resources.finish(process.exitCode?'failed':'passed');}catch(error){console.error('ARTIFACT CLEANUP FAILED',error);process.exitCode=1;}for(const p of pending.values())p.reject(Error('Browser closed'));pending.clear();}
})();

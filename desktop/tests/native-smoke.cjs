'use strict';
// The executable, not Edge/file://. Native children and downloads belong to the
// existing job/lease manager. No test bridge is added to either business HTML.
const fs=require('node:fs'),path=require('node:path'),net=require('node:net'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..'),evidence=path.join(root,'docs/tauri-evidence');
const resources=require(path.join(root,'source/tests/browser-resources.cjs'))(path.join(root,'source'),'tauri');
const exe=path.resolve(process.argv[2]||path.join(root,'desktop/target/release/afterimage-poc.exe'));
const report={exe,started:new Date().toISOString(),checks:[],errors:[],requests:[],dialogs:[]};
report.exeSha256=require('node:crypto').createHash('sha256').update(fs.readFileSync(exe)).digest('hex');
const evidenceName=process.env.AFTERIMAGE_EVIDENCE_NAME||'native-acceptance';
if(!/^[a-z0-9-]+$/.test(evidenceName))throw Error('Invalid evidence name');
const userDownloads=path.join(process.env.USERPROFILE,'Downloads');
const downloadNames=()=>fs.readdirSync(userDownloads).filter(n=>/^(AFTERIMAGE-|Optics-Lab-).*\.json$/.test(n)).sort();
const downloadsBefore=downloadNames();
let child,ws,seq=0,dialogAccept=false;const pending=new Map();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq,t=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},20000);pending.set(id,{resolve:r=>{clearTimeout(t);resolve(r);},reject:e=>{clearTimeout(t);reject(e);}});ws.send(JSON.stringify({id,method,params}));});
const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
const wait=async(expression,ms=20000)=>{const end=Date.now()+ms;while(Date.now()<end){try{if(await evaluate(expression))return;}catch(e){if(!/context|Cannot find|navigat/i.test(e.message))throw e;}await sleep(100);}throw Error('Wait: '+expression);};
const click=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
const select=(selector,value)=>evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
const check=async(name,fn)=>{try{await fn();report.checks.push({name,passed:true});console.log('PASS',name);}catch(e){report.checks.push({name,passed:false,error:e.stack});throw e;}};
async function launch(){
 const server=net.createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;await new Promise(r=>server.close(r));
 process.env.WEBVIEW2_USER_DATA_FOLDER=resources.profile;
 process.env.WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=`--remote-debugging-port=${port} --disable-background-networking --host-resolver-rules="MAP * ~NOTFOUND, EXCLUDE localhost"`;
 child=resources.launch(exe,[]);let log='';child.stderr.on('data',d=>{log+=d;});
 let endpoint;for(let i=0;i<200;i++){try{const tabs=await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();endpoint=tabs.find(t=>t.type==='page')?.webSocketDebuggerUrl;if(endpoint)break;}catch{}await sleep(100);}
 if(!endpoint)throw Error('Native WebView2 endpoint missing: '+log);
 ws=new WebSocket(endpoint);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}}else{
  if(m.method==='Runtime.exceptionThrown')report.errors.push(m.params.exceptionDetails);
  if(m.method==='Network.requestWillBeSent'){const u=m.params.request.url;report.requests.push(u.startsWith('data:')?{scheme:'data',length:u.length}:u);}
  if(m.method==='Page.javascriptDialogOpening'){report.dialogs.push(m.params);call('Page.handleJavaScriptDialog',{accept:dialogAccept}).catch(()=>{});}
 }};
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');
 await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:resources.downloads,eventsEnabled:true});
 await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 report.runtime=await call('Browser.getVersion');
 await wait('!!globalThis.LAB?.shell?.status().ready');await wait('LAB.application.status().page==="menu-page"');
}
async function closeNative(){
 const lease=JSON.parse(fs.readFileSync(path.join(resources.run.directory,'lease.json')));
 report.leaseChildren=lease.children;
 const pid=lease.children.at(-1).identity.pid;
 return execFileSync('powershell',['-NoProfile','-Command',`$p=Get-Process -Id ${pid}; $p.CloseMainWindow()`],{encoding:'utf8',windowsHide:true});
}
async function upload(selector,file){
 const {root}=await call('DOM.getDocument');
 const {nodeId}=await call('DOM.querySelector',{nodeId:root.nodeId,selector});
 assert.ok(nodeId,'File input exists');
 await call('DOM.setFileInputFiles',{nodeId,files:[file]});
}
async function download(selector,prefix){
 const before=new Set(fs.readdirSync(resources.downloads));await click(selector);
 for(let i=0;i<150;i++){
  const name=fs.readdirSync(resources.downloads).find(n=>!before.has(n)&&n.startsWith(prefix)&&n.endsWith('.json'));
  if(name){const file=path.join(resources.downloads,name);try{JSON.parse(fs.readFileSync(file,'utf8'));(report.downloadPaths??=[]).push(file);return file;}catch{}}
  await sleep(100);
 }throw Error('Download did not arrive: '+prefix);
}
async function screenshot(name){const r=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(evidence,name+'.png'),Buffer.from(r.data,'base64'));}
async function closeAndWait(){
 const old=child;const exited=new Promise(r=>old.once('exit',r));
 await closeNative();await Promise.race([exited,sleep(10000).then(()=>{throw Error('Native process did not exit');})]);
 if(ws?.readyState===1)ws.close();await sleep(300);
}
(async()=>{
 try{
  await launch();
  await check('native-boot-and-secure-context',async()=>{report.capabilities=await evaluate(`({url:location.href,secure:isSecureContext,storage:LAB.shell.status(),directory:typeof showDirectoryPicker,save:typeof showSaveFilePicker,uuid:typeof crypto.randomUUID})`);assert.ok(report.capabilities.secure);assert.equal(report.capabilities.storage.backend,'desktop');assert.equal(report.capabilities.storage.storage,'READY');});
  await check('real-onboarding-and-native-save',async()=>{await require(path.join(root,'source/tests/onboarding-browser.cjs'))({evaluate,click,select});report.saved=await evaluate('({status:LAB.shell.status(),progress:LAB.shell.playerStatus().progress,db:null})');assert.ok(report.saved.status.slotId);});
  await check('main-three-languages-three-themes',async()=>{
   report.preferences=[];
   for(const language of ['zh-CN','en','ja'])for(const theme of ['warm','graphite','black']){
    await click(`[data-language-choice="${language}"]`);await click(`[data-theme-choice="${theme}"]`);
    const actual=await evaluate('({language:LAB.locale.get(),theme:document.documentElement.dataset.theme})');
    assert.deepEqual(actual,{language,theme});report.preferences.push({system:'main',...actual});
   }
   await screenshot('native-main-ja');
  });
  await check('main-export-real-file-and-import-replay',async()=>{
   const before=await evaluate('LAB.application.capture().payload');
   const file=await download('[data-action="save-session"]','AFTERIMAGE-session-');
   report.sessionFile={name:path.basename(file),bytes:fs.statSync(file).size};
   assert.deepEqual(JSON.parse(fs.readFileSync(file,'utf8')),JSON.parse(before));
   await upload('#session-file',file);await sleep(800);
   if(await evaluate('document.getElementById("shell-dialog").open'))await click('#shell-discard');
   await wait('LAB.application.status().dirty');
   assert.deepEqual(JSON.parse(await evaluate('LAB.application.capture().payload')),JSON.parse(before));
  });
  await check('native-main-close-cancel-and-confirm',async()=>{
   const n=report.dialogs.length;dialogAccept=false;await closeNative();await sleep(500);
   assert.equal(report.dialogs.length,n+1);assert.ok(await evaluate('!!LAB.application'));
   dialogAccept=true;await closeAndWait();
  });
  await check('indexeddb-and-preferences-survive-real-exit-reopen',async()=>{
   dialogAccept=false;await launch();await click('#section-simulations');await click('#menu-continue');await wait('LAB.shell.status().admitted');
   assert.equal(await evaluate('LAB.shell.status().slotId'),report.saved.status.slotId);
   assert.equal(await evaluate('LAB.shell.playerStatus().progress.playerName'),'Browser operator');
   assert.equal(await evaluate('LAB.locale.get()'),'ja');assert.equal(await evaluate('document.documentElement.dataset.theme'),'black');
  });
  await evaluate('LAB.application.navigate("menu-page")');
  await check('same-window-optical-entry',async()=>{await click('#section-optical');await wait('!!globalThis.OpticsLab?.debug?.result');report.optical=await evaluate('({url:location.href,points:OpticsLab.debug.result.points.length,locale:OpticsLab.debug.view.locale,theme:OpticsLab.debug.view.theme})');assert.ok(report.optical.points>0);assert.match(report.optical.url,/tauri.localhost\/optics-lab\/dist\/OPTICS-LAB.html/);});
  await check('optical-three-languages-three-themes-and-shared-preferences',async()=>{
   assert.equal(await evaluate('OpticsLab.debug.view.locale'),'ja');assert.equal(await evaluate('OpticsLab.debug.view.theme'),'black');
   for(const language of ['zh','en','ja'])for(const theme of ['warm','graphite','black']){
    await select('#language',language);await select('#theme',theme);
    const actual=await evaluate('({language:OpticsLab.debug.view.locale,theme:OpticsLab.debug.view.theme})');
    assert.deepEqual(actual,{language,theme});report.preferences.push({system:'optical',...actual});
   }
   await select('#language','en');await select('#theme','warm');
   await wait('!OpticsLab.debug.lastError');await sleep(1200);await screenshot('native-optical');
  });
  await check('native-webgl-three-dimensional-eye',async()=>{
   await click('[data-eye-mode="3d"]');await sleep(1500);
   report.threeD=await evaluate('({mode:OpticsLab.debug.view.eyeMode,canvas:!!document.querySelector("#eye3d-host canvas"),failed:!document.getElementById("eye3d-failure").hidden})');
   assert.deepEqual(report.threeD,{mode:'3d',canvas:true,failed:false});await screenshot('native-optical-3d');
   await click('[data-eye-mode="2d"]');
  });
  await check('native-window-close-unsaved-guard',async()=>{
   await click('[data-action="edit-eye"]');
   await evaluate(`(()=>{const e=document.getElementById('f-eyeSphereD');if(!e)throw Error('No eye input');e.value=-2;e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
   await sleep(600);report.closeResult=await closeNative();await sleep(1200);
   assert.ok(report.dialogs.some(d=>d.type==='confirm'),'Native close did not run existing unsaved guard');
   assert.ok(await evaluate('!!OpticsLab.debug'),'Cancel must retain app');
  });
  await check('optical-export-import-restores-edited-state',async()=>{
   const before=await evaluate('JSON.stringify(OpticsLab.debug.store.state)');
   const file=await download('[data-action="export"]','Optics-Lab-experiment');
   report.opticalFile={name:path.basename(file),bytes:fs.statSync(file).size};
   await select('#f-eyeSphereD',-3);await sleep(700);
   assert.notEqual(await evaluate('JSON.stringify(OpticsLab.debug.store.state)'),before);
   await evaluate('document.getElementById("file").dataset.kind="experiment"');
   await upload('#file',file);await wait(`JSON.stringify(OpticsLab.debug.store.state)===${JSON.stringify(before)}`,30000);
  });
  await check('optical-return-menu-reload-and-one-window',async()=>{
   await click('[data-action="home"]');await sleep(100);
   if(await evaluate('!!document.querySelector("[data-action=leave-discard]")'))await click('[data-action="leave-discard"]');
   await wait('!!globalThis.LAB?.shell?.status().ready');await wait('LAB.application.status().page==="menu-page"');
   assert.equal(await evaluate('LAB.locale.get()'),'en');assert.equal(await evaluate('document.documentElement.dataset.theme'),'warm');
   await click('#section-optical');await wait('!!globalThis.OpticsLab?.debug?.result');
   dialogAccept=true;await call('Page.reload');await wait('!!globalThis.LAB?.shell?.status().ready');await wait('LAB.application.status().page==="menu-page"');
   const pages=(await call('Target.getTargets')).targetInfos.filter(t=>t.type==='page');assert.equal(pages.length,1);report.pages=pages.map(p=>p.url);
  });
  await check('offline-assets-and-no-runtime-exceptions',async()=>{
   assert.equal(report.errors.length,0);
   report.externalRequests=report.requests.filter(u=>typeof u==='string'&&/^https?:/.test(u)&&!u.startsWith('https://tauri.localhost/'));
   assert.deepEqual(report.externalRequests,[]);
  });
  await check('native-optical-close-confirm',async()=>{
   await click('#section-optical');await wait('!!globalThis.OpticsLab?.debug?.result');await click('[data-action="edit-eye"]');await select('#f-eyeSphereD',-2);await sleep(700);
   const n=report.dialogs.length;dialogAccept=true;await closeAndWait();assert.ok(report.dialogs.length>n);
  });
  await check('exports-do-not-pollute-user-downloads',async()=>{
   report.userDownloads={path:userDownloads,before:downloadsBefore,after:downloadNames()};
   assert.deepEqual(report.userDownloads.after,downloadsBefore);
  });
 }catch(e){report.failure=e.stack;console.error(e.stack);process.exitCode=1;}
 finally{if(ws?.readyState===1)ws.close();for(const p of pending.values())p.reject(Error('Closed'));pending.clear();try{report.cleanup=resources.finish(process.exitCode?'failed':'passed');}catch(e){report.cleanupError=e.stack;process.exitCode=1;}report.finished=new Date().toISOString();fs.writeFileSync(path.join(evidence,evidenceName+'.json'),JSON.stringify(report,null,2));}
})();

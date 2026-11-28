'use strict';
// Isolated host driver adapted from the PoC integration audit.
// Profiles, downloads and child processes remain owned by browser-resources.
const fs=require('node:fs'),path=require('node:path'),net=require('node:net');
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
const ROOT=path.resolve(__dirname,'../..'),OUT=process.env.AFTERIMAGE_EVIDENCE||__dirname;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
class Host {
 constructor(kind){this.kind=kind;this.res=require(path.join(ROOT,'source/tests/browser-resources.cjs'))(path.join(ROOT,'source'),'integration-'+kind);this.seq=0;this.pending=new Map();this.accept=false;this.dialogs=[];this.errors=[];this.requests=[];this.targets=[];}
 async start(){
  const server=net.createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));this.port=server.address().port;await new Promise(r=>server.close(r));
  let exe,args;
  if(this.kind==='native'){
   exe=process.env.AFTERIMAGE_TEST_EXE||path.join(ROOT,'desktop/target/release/afterimage-poc.exe');this.exe=exe;args=[];
   process.env.WEBVIEW2_USER_DATA_FOLDER=this.res.profile;
   process.env.WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=`--remote-debugging-port=${this.port} --disable-background-networking --host-resolver-rules="MAP * ~NOTFOUND, EXCLUDE localhost"`;
  }else{
   exe=require(path.join(ROOT,'source/tests/browser-environment.cjs')).executable('edge');
   args=['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-background-networking','--remote-debugging-port='+this.port,'--user-data-dir='+this.res.profile,'about:blank'];
  }
  this.child=this.res.launch(exe,args);let stderr='';this.child.stderr.on('data',d=>stderr+=d);
  let endpoint;for(let i=0;i<300;i++){try{const tabs=await(await fetch(`http://127.0.0.1:${this.port}/json/list`)).json();endpoint=tabs.find(t=>t.type==='page')?.webSocketDebuggerUrl;if(endpoint)break;}catch{}await sleep(100);}
  if(!endpoint)throw Error('Missing endpoint: '+stderr);
  if(process.env.AUDIT_CDP_TRACE)console.log('ENDPOINT',endpoint,stderr);
  this.endpoint=endpoint;this.ws=new WebSocket(endpoint);await new Promise((r,j)=>{this.ws.onopen=r;this.ws.onerror=j;});
  this.ws.onmessage=e=>{const m=JSON.parse(e.data);if(process.env.AUDIT_CDP_TRACE)console.log('RECV',JSON.stringify(m).slice(0,300));if(m.id){const p=this.pending.get(m.id);if(p){this.pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}}else{
   if(m.method==='Runtime.exceptionThrown')this.errors.push(m.params.exceptionDetails);
   if(m.method==='Network.requestWillBeSent'){const u=m.params.request.url;if(!u.startsWith('data:'))this.requests.push(u);}
   if(m.method==='Page.javascriptDialogOpening'){this.dialogs.push({...m.params,time:new Date().toISOString(),decision:this.manual?'manual':this.accept});if(!this.manual)this.call('Page.handleJavaScriptDialog',{accept:this.accept}).catch(()=>{});}
   if(m.method==='Runtime.bindingCalled'&&m.params.name==='afterimageTestDialog'){this.dialogs.push({type:'afterimage',message:m.params.payload,time:new Date().toISOString(),decision:this.manual?'manual':this.accept});if(!this.manual)this.click(this.accept?'#departure-discard':'#departure-keep').catch(()=>{});}
  }};
  await this.call('Page.enable');await this.call('Runtime.enable');await this.call('Network.enable');
  const consentFixture=require(path.join(ROOT,'source/tests/consent-fixture.cjs')).source;
  await this.call('Page.addScriptToEvaluateOnNewDocument',{source:consentFixture});await this.eval(consentFixture);
  await this.call('Runtime.addBinding',{name:'afterimageTestDialog'});
  const observePrompt=`(()=>{let open=false;new MutationObserver(()=>{const dialog=document.getElementById('afterimage-departure'),now=!!dialog?.open;if(now&&!open)afterimageTestDialog(dialog.innerText);open=now;}).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});})()`;
  await this.call('Page.addScriptToEvaluateOnNewDocument',{source:observePrompt});await this.eval(observePrompt);
  await this.call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:this.res.downloads,eventsEnabled:true});
  await this.call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  this.version=await this.call('Browser.getVersion');
  if(this.kind!=='native')await this.call('Page.navigate',{url:pathToFileURL(path.join(ROOT,'source/release/FE-100-LAB-v1.0.0.html')).href});
  await this.mainReady();
 }
 call(method,params={}){return new Promise((resolve,reject)=>{const id=++this.seq,t=setTimeout(()=>{this.pending.delete(id);reject(Error('CDP timeout '+method));},30000);this.pending.set(id,{resolve:r=>{clearTimeout(t);resolve(r);},reject:e=>{clearTimeout(t);reject(e);}});if(process.env.AUDIT_CDP_TRACE)console.log('SEND',id,method);this.ws.send(JSON.stringify({id,method,params}));});}
 async eval(expression){const r=await this.call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
 async wait(expression,ms=30000){const end=Date.now()+ms;while(Date.now()<end){try{if(await this.eval(expression))return;}catch(e){if(!/context|Cannot find|navigat/.test(e.message))throw e;}await sleep(100);}throw Error('Wait: '+expression);}
 click(s){return this.eval(`(()=>{const e=document.querySelector(${JSON.stringify(s)});if(!e)throw Error('Missing '+${JSON.stringify(s)});e.click();})()`);}
 async pointer(s){const p=await this.eval(`(()=>{const e=document.querySelector(${JSON.stringify(s)});e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);await this.call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...p});await this.call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...p});await sleep(300);}
 select(s,v){return this.eval(`(()=>{const e=document.querySelector(${JSON.stringify(s)});if(!e)throw Error('Missing '+${JSON.stringify(s)});e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('change',{bubbles:true}));})()`);}
 async mainReady(){await this.wait('!!globalThis.LAB?.shell?.status().ready && globalThis.LAB?.application.status().page==="menu-page"');}
 async onboarding(){await require(path.join(ROOT,'source/tests/onboarding-browser.cjs'))({evaluate:s=>this.eval(s),click:s=>this.click(s),select:(s,v)=>this.select(s,v)});}
 async captureStorage(){
  // CDP-only instrumentation of the existing composition boundary. No test
  // hook or generic filesystem API is shipped in the application.
  const source=`globalThis.LAB=globalThis.LAB||{};Object.defineProperty(LAB,'saves',{configurable:true,set(value){Object.defineProperty(LAB,'saves',{value,writable:true,configurable:true});const create=value.create;value.create=function(adapter){globalThis.auditStorage=adapter;return create(adapter);};}});`;
  await this.call('Page.addScriptToEvaluateOnNewDocument',{source});await this.eval('globalThis.auditStorage=null');await this.call('Page.reload');await this.wait('!!globalThis.auditStorage&&!!globalThis.LAB?.shell?.status().ready');await this.mainReady();
 }
 async oneWindow(label){const pages=(await this.call('Target.getTargets')).targetInfos.filter(t=>t.type==='page');assert.equal(pages.length,1,label);this.targets.push({label,pages:pages.map(t=>({id:t.targetId,url:t.url}))});}
 async shot(name){const r=await this.call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(OUT,this.kind+'-'+name+'.png'),Buffer.from(r.data,'base64'));}
 async download(s,prefix){const old=new Set(fs.readdirSync(this.res.downloads));await this.click(s);for(let i=0;i<200;i++){const name=fs.readdirSync(this.res.downloads).find(n=>!old.has(n)&&n.startsWith(prefix)&&n.endsWith('.json'));if(name){const file=path.join(this.res.downloads,name);try{JSON.parse(fs.readFileSync(file,'utf8'));return file;}catch{}}await sleep(100);}throw Error('Download absent '+prefix);}
 async upload(s,file){const {root}=await this.call('DOM.getDocument');const {nodeId}=await this.call('DOM.querySelector',{nodeId:root.nodeId,selector:s});assert.ok(nodeId);await this.call('DOM.setFileInputFiles',{nodeId,files:[file]});}
 async stop(){this.ws?.close();this.res.stop();for(let i=0;i<100&&this.child?.exitCode===null;i++)await sleep(100);}
 async finish(outcome){await this.stop();const provenance={main:hash(path.join(ROOT,'source/release/FE-100-LAB-v1.0.0.html')),optical:hash(path.join(ROOT,'optics-lab/dist/OPTICS-LAB.html')),exe:this.kind==='native'?hash(this.exe):null,htmlHashesReferToCurrentBuild:!process.env.AFTERIMAGE_TEST_EXE};return {...this.res.finish(outcome),provenance};}
}
module.exports={Host,ROOT,OUT,sleep};

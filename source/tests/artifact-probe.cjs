// Focused infrastructure probe; does not modify the maintained suite registry.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {root}=require('./load.cjs'),{waitForPageEndpoint}=require('./browser-handshake.cjs');
const resources=require('./browser-resources.cjs')(root,'artifact-probe');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const mode=process.argv[2]||'success';
let child,ws,seq=0,stderr='',error=null;const pending=new Map();
const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
(async()=>{
 let outcome='failed';
 try{
  const executable=mode==='launch-fail'?path.join(root,'absent-browser.exe'):require('./browser-environment.cjs').executable('edge');
  child=resources.launch(executable,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+resources.profile,'about:blank']);
  child.on('error',e=>{error=e.message;});child.stderr.on('data',d=>{stderr=(stderr+d).slice(-4000);});
  const endpoint=await waitForPageEndpoint({portFile:path.join(resources.profile,'DevToolsActivePort'),processState:()=>({exitCode:child.exitCode,log:stderr,error})});
  ws=new WebSocket(endpoint);await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
  ws.onmessage=e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}};
  await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:resources.downloads});
  await call('Page.enable');await call('Runtime.enable');await call('Network.enable');
  await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  const page=path.join(resources.run.directory,'workspace','probe.html');
  fs.writeFileSync(page,'<!doctype html><a id="export" download="LE9000-artifact-probe.json" href="data:application/json,%7B%22probe%22%3Atrue%7D">export</a>');
  await call('Page.navigate',{url:require('node:url').pathToFileURL(page).href});
  for(let i=0;i<100;i++){const r=await call('Runtime.evaluate',{expression:"!!document.getElementById('export')",returnByValue:true});if(r.result.value)break;await sleep(20);}
  await call('Runtime.evaluate',{expression:"document.getElementById('export').click()"});
  const output=path.join(resources.downloads,'LE9000-artifact-probe.json');
  for(let i=0;i<100&&!fs.existsSync(output);i++)await sleep(50);
  assert.deepEqual(JSON.parse(fs.readFileSync(output,'utf8')),{probe:true});
  console.log('READY',JSON.stringify(resources.run), 'DOWNLOAD',output);
  if(mode==='hang')await new Promise(()=>{});
  if(mode==='fail')throw Error('intentional probe failure');
  outcome='passed';
 }catch(e){console.error(e.stack);process.exitCode=1;}
 finally{
  if(ws?.readyState===1){await call('Browser.close').catch(()=>{});ws.close();}
  resources.finish(outcome);
 }
})();

'use strict';
const fs=require('node:fs');
// DevToolsActivePort is created before its contents and HTTP target are ready.
// Windows may also briefly deny reads while Chromium replaces the file.
async function waitForPageEndpoint({portFile,timeoutMs=10000,intervalMs=50,readFile=p=>fs.readFileSync(p,'utf8'),request=fetch,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms)),processState=()=>({})}){
 const deadline=now()+timeoutMs;let last='DevToolsActivePort has not been published';
 while(now()<deadline){
  const state=processState();
  if(state.error)throw Error('Browser launch failed before DevTools was ready; '+state.error);
  if(state.exitCode!==null&&state.exitCode!==undefined)throw Error('Browser exited before DevTools was ready; exit='+state.exitCode+'; '+(state.log||''));
  let port;
  try{
   const line=readFile(portFile).split(/\r?\n/)[0].trim();
   if(!/^\d{1,5}$/.test(line)||Number(line)<1||Number(line)>65535){last='DevToolsActivePort contains an incomplete or invalid port';}
   else port=Number(line);
  }catch(error){
   if(!['ENOENT','EBUSY','EPERM','EACCES'].includes(error.code))throw error;
   last='DevToolsActivePort '+error.code;
  }
  if(port){
   try{
    const response=await request('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(Math.max(1,Math.min(1000,deadline-now())))});
    if(!response.ok)last='DevTools target endpoint returned HTTP '+response.status;
    else{
     const targets=await response.json(),target=Array.isArray(targets)&&targets.find(t=>t.type==='page'&&typeof t.webSocketDebuggerUrl==='string');
     if(target){
      const address=new URL(target.webSocketDebuggerUrl);
      if(address.protocol==='ws:'&&['127.0.0.1','localhost'].includes(address.hostname)&&Number(address.port)===port)return target.webSocketDebuggerUrl;
     }
     last='DevTools has not published a valid local page target';
    }
   }catch(error){
    // This catches only the pre-navigation endpoint discovery request. Device
    // assertions and application/CDP errors are outside this handshake.
    last='DevTools target endpoint not ready: '+error.message;
   }
  }
  const remaining=deadline-now();if(remaining>0)await sleep(Math.min(intervalMs,remaining));
 }
 throw Error('Browser DevTools handshake timed out after '+timeoutMs+' ms; '+last+'; '+(processState().log||''));
}
// Read-only readiness probes can race destruction of the previous document.
// Never use this helper to retry clicks, writes or other application actions.
async function waitForDocumentReady({probe,description='document',timeoutMs=4000,intervalMs=25,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms))}){
 const deadline=now()+timeoutMs;let last='readiness predicate is false';
 while(now()<deadline){
  try{if(await probe())return;last='readiness predicate is false';}
  catch(error){
   let cdp;try{cdp=JSON.parse(error.message);}catch{throw error;}
   if(cdp.code!==-32000||!['Inspected target navigated or closed','Execution context was destroyed.','Cannot find context with specified id'].includes(cdp.message))throw error;
   last=cdp.message;
  }
  const remaining=deadline-now();if(remaining>0)await sleep(Math.min(intervalMs,remaining));
 }
 throw Error('Document readiness timed out after '+timeoutMs+' ms: '+description+'; '+last);
}
module.exports={waitForPageEndpoint,waitForDocumentReady};

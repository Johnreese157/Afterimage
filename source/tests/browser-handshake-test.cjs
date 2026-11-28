'use strict';
const assert=require('node:assert/strict');
const {waitForPageEndpoint,waitForDocumentReady}=require('./browser-handshake.cjs');
const target='ws://127.0.0.1:9222/devtools/page/test';
function fixture(overrides={}){
 let clock=0;const calls=[];
 return {calls,options:{portFile:'fixture-port',timeoutMs:300,intervalMs:25,now:()=>clock,sleep:async n=>{clock+=n;},readFile:()=> '9222\n/devtools/browser/example\n',request:async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>[{type:'page',webSocketDebuggerUrl:target}]};},...overrides}};
}
(async()=>{
 let passed=0;
 async function check(name,fn){await fn();passed++;console.log('PASS',name);}
 await check('Busy/missing and partial port files retry until the real page endpoint is ready',async()=>{
  let reads=0,requests=0;const f=fixture({readFile:()=>{reads++;if(reads<3)throw Object.assign(Error('temporary file publication'),{code:reads===1?'ENOENT':'EBUSY'});return reads===3?'':reads===4?'999999':'9222\n';},request:async()=>{requests++;if(requests===1)throw TypeError('fetch failed');if(requests===2)return {ok:true,json:async()=>[]};return {ok:true,json:async()=>[{type:'page',webSocketDebuggerUrl:target}]};}});
  assert.equal(await waitForPageEndpoint(f.options),target);assert.equal(reads,7);assert.equal(requests,3);
 });
 await check('HTTP publication and malformed target lists are retried within the same deadline',async()=>{
  let requests=0;const f=fixture({request:async()=>{requests++;return requests===1?{ok:false,status:503}:requests===2?{ok:true,json:async()=>{throw SyntaxError('partial JSON');}}:{ok:true,json:async()=>[{type:'page',webSocketDebuggerUrl:target}]};}});
  assert.equal(await waitForPageEndpoint(f.options),target);assert.equal(requests,3);
 });
 await check('Permanent EBUSY and absent page targets fail with bounded actionable errors',async()=>{
  const busy=fixture({readFile:()=>{throw Object.assign(Error('locked'),{code:'EBUSY'});}});await assert.rejects(()=>waitForPageEndpoint(busy.options),/timed out after 300 ms.*EBUSY/);
  const missing=fixture({request:async()=>({ok:true,json:async()=>[{type:'browser',webSocketDebuggerUrl:target}]})});await assert.rejects(()=>waitForPageEndpoint(missing.options),/timed out after 300 ms.*valid local page target/);
 });
 await check('Fatal filesystem errors and exited processes fail immediately without retry',async()=>{
  let reads=0;const f=fixture({readFile:()=>{reads++;throw Object.assign(Error('I/O failure'),{code:'EIO'});}});await assert.rejects(()=>waitForPageEndpoint(f.options),/I\/O failure/);assert.equal(reads,1);
  const dead=fixture({processState:()=>({exitCode:7,log:'launch failure'})});await assert.rejects(()=>waitForPageEndpoint(dead.options),/exited.*exit=7.*launch failure/);assert.equal(dead.calls.length,0);
  const failed=fixture({processState:()=>({exitCode:null,error:'spawn EACCES'})});await assert.rejects(()=>waitForPageEndpoint(failed.options),/launch failed.*spawn EACCES/);assert.equal(failed.calls.length,0);
 });
 await check('Only a page target at the published loopback port is accepted',async()=>{
  let requests=0;const f=fixture({request:async()=>({ok:true,json:async()=>[{type:'page',webSocketDebuggerUrl:++requests===1?'ws://127.0.0.1:9333/devtools/page/old':target}]})});assert.equal(await waitForPageEndpoint(f.options),target);assert.equal(requests,2);
 });
 console.log('Browser handshake checks: '+passed+'/'+passed);
 const readiness=probe=>{let clock=0;return {probe,description:'fixture ready',timeoutMs:100,intervalMs:25,now:()=>clock,sleep:async n=>{clock+=n;}};};
 await check('Read-only probes survive destroyed navigation contexts and still require readiness',async()=>{
  let calls=0;const messages=['Inspected target navigated or closed','Execution context was destroyed.','Cannot find context with specified id'];
  await waitForDocumentReady(readiness(async()=>{const n=calls++;if(n<3)throw Error(JSON.stringify({code:-32000,message:messages[n]}));return true;}));assert.equal(calls,4);
 });
 await check('A closed target or a false predicate never passes or waits indefinitely',async()=>{
  let calls=0;await assert.rejects(()=>waitForDocumentReady(readiness(async()=>{calls++;throw Error(JSON.stringify({code:-32000,message:'Inspected target navigated or closed'}));})),/timed out after 100 ms.*fixture ready.*navigated/);assert.equal(calls,4);
  await assert.rejects(()=>waitForDocumentReady(readiness(async()=>false)),/readiness predicate is false/);
 });
 await check('Application failures and unrelated protocol failures are not retried',async()=>{
  for(const message of ['Application assertion failed',JSON.stringify({code:-32000,message:'Missing control'}),JSON.stringify({code:-32602,message:'Inspected target navigated or closed'})]){
   let calls=0;const failure=Error(message);await assert.rejects(()=>waitForDocumentReady(readiness(async()=>{calls++;throw failure;})),e=>e===failure);assert.equal(calls,1);
  }
 });
 console.log('Browser readiness checks: '+(passed-5)+'/'+(passed-5));
})().catch(error=>{console.error(error);process.exitCode=1;});

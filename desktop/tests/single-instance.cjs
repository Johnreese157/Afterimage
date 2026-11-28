'use strict';
const {Host,ROOT,OUT,sleep}=require('./host.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const resources=require(path.join(ROOT,'source/tests/browser-resources.cjs'));
(async()=>{const hosts=[],finished=new Set(),r={checks:[],secondaries:[],cleanup:[]};let h;
 const finish=async(host,outcome)=>{if(finished.has(host))return;r.cleanup.push(await host.finish(outcome));finished.add(host);};
 const start=async()=>{h=new Host('native');hosts.push(h);await h.start();return h;};
 const again=async args=>{
  const res=resources(path.join(ROOT,'source'),'secondary-instance');let completed=false;
  try{
   const begun=Date.now(),child=res.launch(h.exe,args);let stderr='';child.stderr.on('data',d=>stderr+=d);
   const code=await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('Second instance did not exit')),15000);child.once('error',e=>{clearTimeout(t);reject(e);});child.once('exit',code=>{clearTimeout(t);resolve(code);});});
   assert.equal(code,0,stderr);r.secondaries.push({args,exit:code,elapsedMs:Date.now()-begun});completed=true;
  }finally{res.stop();res.finish(completed?'passed':'failed');}
 };
 const snapshot=()=>h.eval(`({url:location.href,marker:globalThis.instanceMarker,departure:globalThis.LAB?.shell.departure()||OpticsLab.departure(),payload:globalThis.LAB?LAB.application.capture().payload:OpticsLab.debug.store.state,garden:globalThis.LAB?.application.garden.snapshot()})`);
 const unchanged=async(label,args=[])=>{const before=await snapshot();await again(args);await sleep(200);assert.deepEqual(await snapshot(),before);await h.oneWindow(label);r.checks.push(label);};
 try{
  await start();await h.onboarding();await h.eval('globalThis.instanceMarker="main-instance"');
  await unchanged('second launch preserves Simulations and the same document',['--open','中文 日本語 unknown.json']);
  await h.eval('LAB.application.navigate("garden-page")');await h.pointer('#garden-text');
  assert.equal(await h.eval('LAB.shell.departure().dirty'),true);
  await unchanged('second launch preserves unsaved Garden cursor and data');
  const before=await snapshot();await Promise.all([again(['first']),again(['second']),again(['third'])]);assert.deepEqual(await snapshot(),before);await h.oneWindow('rapid repeated launches');r.checks.push('three rapid repeated launches all exit without replacing Garden');
  await h.click('#garden-save');await h.wait('!LAB.shell.departure().busy&&!LAB.shell.departure().dirty');
  await h.eval('LAB.application.navigate("menu-page")');await h.wait('!LAB.shell.departure().busy');await h.eval('Promise.all(document.getAnimations().filter(a=>a.effect.getComputedTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})))');await h.pointer('#section-optical');await h.wait('!!globalThis.OpticsLab?.debug?.result&&!OpticsLab.departure().busy');
  await h.eval('globalThis.instanceMarker="optical-instance"');await unchanged('second launch preserves Optical Lab and the same document');
  await h.eval('void AfterimageNative.close()');for(let i=0;i<100&&h.ws.readyState===WebSocket.OPEN;i++)await sleep(50);
  assert.notEqual(h.ws.readyState,WebSocket.OPEN);await finish(h,'passed');
  await start();await h.oneWindow('restart after ordinary exit');r.checks.push('ordinary exit releases the instance lock');
  await h.stop();await finish(h,'passed');
  await start();await h.oneWindow('restart after owned process termination');r.checks.push('abrupt process termination releases the instance lock');
  r.passed=true;
 }catch(e){r.failure=e.stack;console.error(e.stack);process.exitCode=1;}
 finally{for(const host of hosts)await finish(host,r.passed?'passed':'failed');fs.writeFileSync(path.join(OUT,'native-single-instance.json'),JSON.stringify(r,null,2));}
})();

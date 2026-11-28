'use strict';
const {Host,ROOT,OUT,sleep}=require('./host.cjs'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{const kind=process.argv[2]||'native',h=new Host(kind),r={kind,checks:[],started:new Date().toISOString()};
try{await h.start();await h.pointer('#section-optical');await h.wait('!!globalThis.OpticsLab?.debug?.result');
 await h.call('Performance.enable');r.before=(await h.call('Performance.getMetrics')).metrics;
 const api={evaluate:s=>h.eval(s),call:(m,p)=>h.call(m,p),click:s=>h.pointer(s),wait:s=>h.wait(s),ready:async()=>{await h.wait('OpticsLab.debug.result.revision===OpticsLab.debug.store.revision');await sleep(60);},sleep,viewport:async(width,height=900)=>{await h.call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await sleep(70);},shot:n=>h.shot(n),assert,check:async(id,fn)=>{const result=await fn();r.checks.push({id,passed:true,result});console.log('PASS',id);}};
 await require(path.join(ROOT,'optics-lab/tests/eye-3d-checks.cjs'))(api);
 r.after=(await h.call('Performance.getMetrics')).metrics;r.runtime=h.version;assert.deepEqual(h.errors,[]);r.passed=true;
}catch(e){r.failure=e.stack;console.error(e.stack);process.exitCode=1;}finally{r.errors=h.errors;r.cleanup=await h.finish(r.passed?'passed':'failed');r.finished=new Date().toISOString();fs.writeFileSync(path.join(OUT,kind+'-resources.json'),JSON.stringify(r,null,2));}})();

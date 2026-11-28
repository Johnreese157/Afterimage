const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,select,version,errors,requests}){
 const checks=[],action=a=>click('[data-action="'+a+'"]');
 await evaluate(`window.powerAudit={};const old=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>(powerAudit.last=old(c,e));powerAudit.domain=s=>{const r=JSON.parse(JSON.stringify(s));for(const k of ['feedback','sequence','history'])delete r[k];return r;};`);
 async function test(name,f){await f();checks.push(name);console.log('PASS',name);}
 async function pointer(selector){await evaluate(`LAB.application.reveal(${JSON.stringify(selector)})`);await evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))");await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center',behavior:'instant'})`);const p=await evaluate(`(()=>{const b=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()`);await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...p});await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...p});}
 await test('real installed scan and pointer restart preserve mounted domain and tracer view',async()=>{
  await action('reset');await click('[data-action=trace][data-side=BOTH]');await action('load');await action('block');await action('mount');await action('view-tracer');const before=await evaluate('powerAudit.domain(powerAudit.last.state)');await pointer('[data-action=power-cycle]');assert.deepEqual(await evaluate('powerAudit.domain(powerAudit.last.state)'),before);assert.equal(await evaluate('document.querySelector(".tracing-scene").hidden'),false);assert.ok(before.traceRig);
 });
 await test('rejected restart cannot partially clear an entered calibration transaction',async()=>{
  await action('screen');for(let i=0;i<4;i++)await action('down');await action('form');await action('plus');assert.equal(await evaluate('powerAudit.last.state.screen'),'AXIS_ADJUST');const before=await evaluate('powerAudit.domain(powerAudit.last.state)');await pointer('[data-action=power-cycle]');assert.deepEqual(await evaluate('powerAudit.domain(powerAudit.last.state)'),before);await action('maint-cancel');
 });
 await test('accepted restart clears old tracer timing and still permits the next installed acquisition',async()=>{
  await action('reset');await action('trace-install');await pointer('[data-action=power-cycle]');assert.equal(await evaluate('LAB.tracing.active(powerAudit.last.state)'),false);assert.equal(await evaluate('Object.hasOwn(powerAudit.last.state,"traceRig")'),false);await new Promise(r=>setTimeout(r,250));assert.equal(await evaluate('powerAudit.last.state.phase'),'idle');await click('[data-action=trace][data-side=R]');await action('load');assert.equal(await evaluate('powerAudit.last.state.loaded'),true);assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);
 });
 fs.writeFileSync(path.join(root,'test-results/power-cycle-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,passed:checks.length,total:3,checks,errors},null,2));
};

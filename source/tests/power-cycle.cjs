const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {load,root}=require('./load.cjs'),baseline=process.argv.includes('--baseline');
const file=path.join(root,baseline?'baseline/repair-rule17/LE-9000-LAB-v0.7.0.html':'release/FE-100-LAB-v1.0.0.html');
const {LAB,html}=load(file),E=LAB.engine,S=LAB.session,checks=[];
const cp=x=>JSON.parse(JSON.stringify(x)),ev=type=>({type}),step=(s,...events)=>events.reduce(E.dispatch,s);
const install={type:'TRACE_INSTALL',source:'FRAME',eye:'R',mount:'standard',rigidity:'normal'};
const events=[install,ev('TRACE_FINISH'),{type:'TRACE',side:'BOTH',source:'FRAME'},ev('DATA_SET'),{type:'BLOCK',mode:'ACT'},ev('MOUNT')];
function domain(s){const r=cp(s);for(const k of ['feedback','sequence','history'])delete r[k];return r;}
function test(name,f){f();checks.push(name);console.log('PASS',name);}
let c=events.reduce(S.dispatch,S.create('first-night')),before=cp(c.state),next=S.dispatch(c,ev('POWER_CYCLE'));
if(baseline){
 const bad=JSON.stringify(domain(before))!==JSON.stringify(domain(next.state));
 assert.equal(bad,true,'historical failure must really reproduce');
 fs.writeFileSync(path.join(root,'tests/fixtures/rule17-rejected-power-cycle.json'),S.export(S.dispatch(next,{type:'TRACE_RUN',source:'FRAME',side:'R'})));
 fs.writeFileSync(path.join(root,'baseline/repair-rule17/power-cycle-failure.json'),JSON.stringify({targetSha256:crypto.createHash('sha256').update(html).digest('hex'),defectReproduced:bad,productPassed:false,events:[...events,ev('POWER_CYCLE')],before:domain(before),after:domain(next.state),comparison:'All domain fields; only feedback, sequence, history excluded'},null,2));
 console.log('CONFIRMED rejected restart deleted traceRig; saved real rule 17 continuation fixture');process.exit(0);
}
test('session and direct core reject mounted restart without any domain loss or input mutation',()=>{
 assert.deepEqual(domain(next.state),domain(before));assert.deepEqual(cp(c.state),before);assert.deepEqual(domain(E.dispatch(c.state,ev('POWER_CYCLE'))),domain(before));assert.ok(next.state.traceRig);
});
test('reachable mounting and process phases retain both tracer transactions on rejected restart',()=>{
 const mounted=c.state,clamped=step(mounted,ev('CHUCK')),running=step(clamped,{type:'COVER',closed:true},ev('START')),stopped=step(running,ev('STOP'));
 const gui=step(E.initial('guided-bevel'),{type:'TRACE',source:'FRAME',side:'BOTH'},ev('DATA_SET'),{type:'BLOCK',mode:'ACT'},ev('MOUNT'),ev('CHUCK'),{type:'COVER',closed:true},ev('START'),{type:'TICK',delta:.25});assert.equal(gui.phase,'awaiting');
 for(const s of [mounted,clamped,running,stopped,gui]){assert.equal(E.powerCycleAdmission(s).allowed,false);const scanning=step(s,{type:'TRACE_BEGIN',source:'FRAME',side:'R'}),old=cp(scanning);assert.deepEqual(domain(E.dispatch(scanning,ev('POWER_CYCLE'))),domain(old));assert.deepEqual(cp(scanning),old);}
});
test('empty closed chuck rejects with installed and waiting tracer contexts intact',()=>{
 let s=step(E.initial(),ev('CHUCK'),install,ev('TRACE_FINISH'),{type:'TRACE_RUN',source:'FRAME',side:'BOTH',holdMs:3000},ev('TRACE_FINISH'));assert.equal(E.isChuckClosed(s),true);assert.ok(s.tracer.pendingPlacement);assert.deepEqual(domain(E.dispatch(s,ev('POWER_CYCLE'))),domain(s));
});
test('accepted restart clears tracer once and preserves persistent data and physical stock',()=>{
 const s=step(E.initial(),install,ev('TRACE_FINISH'),{type:'TRACE_RUN',source:'FRAME',side:'R'}),old=cp(s);assert.equal(E.powerCycleAdmission(s).allowed,true);const r=E.dispatch(s,ev('POWER_CYCLE'));for(const key of ['traceRig','scan'])assert.equal(Object.hasOwn(r,key),false);for(const key of ['workpieces','runs','parameters','service'])assert.deepEqual(cp(r[key]),cp(s[key]));assert.deepEqual(cp(s),old);assert.equal(r.phase,'idle');assert.equal(r.loaded,false);
});
test('rule 17 fixture needs explicit migration and corrected continuation retains the installed object',()=>{
 const p=path.join(root,'tests/fixtures/rule17-rejected-power-cycle.json'),raw=fs.readFileSync(p,'utf8');assert.equal(JSON.parse(raw).replayVersion,17);assert.throws(()=>S.import(raw),e=>e.code==='LEGACY_CONFIRMATION_REQUIRED');const r=S.import(raw,{allowLegacyReplay:true});assert.equal(r.migration.fromReplay,17);assert.equal(r.migration.toReplay,23);assert.ok(r.state.traceRig);assert.equal(r.state.mounted,true);assert.equal(r.state.scan.status,'stopped');assert.equal(fs.readFileSync(p,'utf8'),raw);const again=S.import(S.export(r));assert.deepEqual(cp(again.state),cp(r.state));
});
test('rule 17 extended menus and service events are not mistaken for pre-17 navigation',()=>{
 const old=load(path.join(root,'baseline/repair-rule17/LE-9000-LAB-v0.7.0.html')).LAB.session;let v=old.create('first-night');for(const e of [{type:'SERVICE_SETUP',tank:1,wheel:2,fault:null},ev('MENU'),{type:'CURSOR',direction:1},{type:'CURSOR',direction:1},{type:'CURSOR',direction:1},{type:'CURSOR',direction:1},ev('SELECT'),{type:'CURSOR',direction:1}])v=old.dispatch(v,e);const r=S.import(old.export(v),{allowLegacyReplay:true});assert.equal(r.state.maintenance.cursor,v.state.maintenance.cursor);assert.deepEqual(cp(r.state.service),cp(v.state.service));
});
test('new exports round-trip and old running machining, tracing and dressing restore stopped',()=>{
 assert.equal(S.replayVersion,23);let r=S.dispatch(c,ev('POWER_CYCLE'));assert.deepEqual(cp(S.import(S.export(r)).state),cp(r.state));
 for(const events of [[{type:'TRACE_BEGIN',source:'FRAME',side:'R'}],[...eventsForRun()],[ev('MENU'),{type:'CURSOR',direction:1},ev('SELECT'),ev('START')]]){let v=S.create('first-night');for(const e of events)v=S.dispatch(v,e);assert.ok(v.state.phase==='running'||LAB.tracing.active(v.state)||v.state.maintenance.dressing.running);const restored=S.import(S.export(v));assert.notEqual(restored.state.phase,'running');assert.equal(LAB.tracing.active(restored.state),false);assert.equal(restored.state.maintenance.dressing.running,false);assert.equal(restored.resumedPaused,true);}
 function eventsForRun(){return [...events,ev('CHUCK'),{type:'COVER',closed:true},ev('START')];}
});
fs.writeFileSync(path.join(root,'test-results/power-cycle.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(html).digest('hex'),passed:checks.length,total:7,checks},null,2));

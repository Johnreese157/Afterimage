const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {LAB,root}=require('./load.cjs').load(),E=LAB.engine,S=LAB.session,H=LAB.handlingView,checks=[];
const step=(s,...es)=>es.reduce((s,e)=>E.dispatch(s,e),s),event=type=>({type});
function mounted(mode='guided'){return step(E.initial('first-night',mode),{type:'TRACE',source:'FRAME',side:'BOTH'},event('DATA'),event('BLOCK'),event('MOUNT'));}
function test(name,f){f();checks.push(name);console.log('PASS',name);}
test('empty CHUCK and CLAMP toggle without preparation in every mode and cover position',()=>{
 for(const mode of ['guided','independent','explore'])for(const closed of [false,true])for(const type of ['CHUCK','CLAMP']){
  const s=step(E.initial('first-night',mode),{type:'COVER',closed}),n=step(s,event(type));
  assert.equal(E.isChuckClosed(n),true);assert.equal(n.clamped,false);assert.equal(n.mounted,false);assert.equal(n.block,null);assert.equal(n.phase,'idle');assert.equal(n.coverClosed,closed);assert.equal(H.project(n).supported,false);
  assert.deepEqual(n.settings,s.settings);assert.deepEqual(n.workpieces,s.workpieces);assert.equal(E.isChuckClosed(step(n,event(type))),false);
 }
});
test('empty closure permits preparation but requires opening jaws before mounting',()=>{
 let s=step(E.initial('first-night'),event('CHUCK'),{type:'TRACE',source:'FRAME',side:'BOTH'},event('DATA'),event('BLOCK'));
 assert.ok(s.block);s=step(s,event('MOUNT'));assert.equal(s.mounted,false);assert.match(s.feedback.text,/先按 CHUCK 张开/);
 s=step(s,event('CHUCK'),event('MOUNT'),event('CHUCK'));assert.equal(s.mounted,true);assert.equal(s.chuckClosed,true);assert.equal(s.clamped,true);
 s=step(s,event('CHUCK'));assert.equal(s.chuckClosed,false);assert.equal(s.clamped,false);assert.ok(H.project(s).supported);
});
test('empty jaws never satisfy processing readiness or create material changes',()=>{
 for(const prepared of [false,true]){
  let s=E.initial('first-night');if(prepared)s=step(s,{type:'TRACE',source:'FRAME',side:'BOTH'},event('DATA'),event('BLOCK'));
  s=step(s,event('CHUCK'),{type:'COVER',closed:true});const pieces=s.workpieces;
  s=step(s,event('START'),event('RETOUCH'),event('START'));assert.notEqual(s.phase,'running');assert.equal(s.progress,0);assert.equal(s.snapshot,null);assert.equal(s.runs.length,0);assert.deepEqual(s.workpieces,pieces);assert.equal(s.clamped,false);
 }
});
test('empty closure round trips and rule 12 migration requires explicit confirmation',()=>{
 const c=S.dispatch(S.create('first-night'),event('CHUCK')),r=S.import(S.export(c));assert.equal(r.state.chuckClosed,true);assert.equal(r.state.clamped,false);assert.equal(S.dispatch(r,event('RESET')).state.chuckClosed,false);
 const file=path.join(root,'tests/fixtures/v080-rule12-empty-chuck.json'),text=fs.readFileSync(file,'utf8');assert.equal(JSON.parse(text).replayVersion,12);
 assert.throws(()=>S.import(text),e=>e.code==='LEGACY_CONFIRMATION_REQUIRED');const migrated=S.import(text,{allowLegacyReplay:true});assert.equal(migrated.migration.fromReplay,12);assert.equal(migrated.migration.toReplay,23);assert.equal(migrated.state.chuckClosed,true);assert.equal(migrated.state.clamped,false);assert.equal(fs.readFileSync(file,'utf8'),text);
});
test('all practice modes reject both explicit and toggle cover closure while lens is hand supported',()=>{
 for(const mode of ['guided','independent','explore']){let s=mounted(mode);assert.ok(H.project(s).supported);for(const cover of [{type:'COVER',closed:true},event('COVER')]){const n=step(s,cover);assert.equal(n.coverClosed,false);assert.equal(n.mounted,true);assert.equal(n.clamped,false);assert.match(n.feedback.text,/手扶/);assert.equal(n.feedback.kind,'teaching');}}
});
test('both clamp aliases require open cover including legacy inconsistent states',()=>{
 for(const type of ['CHUCK','CLAMP']){let s=step(mounted(),event(type),{type:'COVER',closed:true});let n=step(s,event(type));assert.equal(n.clamped,true);assert.match(n.feedback.text,/先打开/);s={...s,clamped:false};n=step(s,event(type));assert.equal(n.clamped,false);assert.match(n.feedback.text,/先打开/);}
});
test('complete load process unload cycle requires opening cover and taking support before release',()=>{
 let s=step(mounted(),event('CHUCK'),{type:'COVER',closed:true},event('START'),event('FINISH'));assert.equal(s.phase,'complete');
 s=step(s,event('CHUCK'));assert.equal(s.clamped,true);s=step(s,{type:'COVER',closed:false},event('CHUCK'));assert.ok(H.project(s).supported);
 s=step(s,{type:'COVER',closed:true});assert.equal(s.coverClosed,false);s=step(s,event('MOUNT'));assert.equal(s.mounted,false);assert.equal(H.project(s).supported,false);s=step(s,{type:'COVER',closed:true});assert.equal(s.coverClosed,true);
});
test('hand support survives save restore and disappears on reset without new serialized state',()=>{
 let c=S.create('first-night');for(const e of [{type:'TRACE',source:'FRAME',side:'BOTH'},event('DATA'),event('BLOCK'),event('MOUNT')])c=S.dispatch(c,e);
 const text=S.export(c),r=S.import(text);assert.equal(JSON.parse(text).replayVersion,23);assert.ok(H.project(r.state).supported);assert.equal(r.state.coverClosed,false);assert.equal(H.project(S.dispatch(r,event('RESET')).state).supported,false);
});
test('real rule 11 cover-before-clamp fixture requires explicit migration and preserves original events',()=>{
 const text=fs.readFileSync(path.join(root,'tests/fixtures/v070-rule11-cover-before-chuck.json'),'utf8');assert.equal(JSON.parse(text).replayVersion,11);
 assert.throws(()=>S.import(text),e=>e.code==='LEGACY_CONFIRMATION_REQUIRED');const r=S.import(text,{allowLegacyReplay:true});assert.equal(r.migration.fromReplay,11);assert.equal(r.migration.toReplay,23);assert.equal(r.state.coverClosed,false);assert.equal(r.state.clamped,true);
 const exported=S.export(r);assert.equal(JSON.parse(exported).replayVersion,23);assert.equal(S.import(exported).state.coverClosed,false);assert.equal(fs.readFileSync(path.join(root,'tests/fixtures/v070-rule11-cover-before-chuck.json'),'utf8'),text);
});
test('every demonstration step obeys hand-support and open-cover invariant',()=>{
 for(const d of LAB.demos.definitions){const demo=LAB.demoPlayer.create(d.id);for(let i=0;i<d.steps.length;i++){if(i)LAB.demoPlayer.next(demo);const s=demo.controller.state;assert.ok(!(s.mounted&&!s.clamped&&s.coverClosed),d.id+' step '+i);}}
});
fs.writeFileSync(path.join(root,'test-results/handling-order.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'release/FE-100-LAB-v1.0.0.html'))).digest('hex'),passed:checks.length,total:10,checks},null,2));

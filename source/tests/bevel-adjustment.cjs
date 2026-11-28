const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {LAB,root}=require('./load.cjs').load(),E=LAB.engine,S=LAB.session,A=LAB.bevelAdjustment,checks=[];
const ev=type=>({type}),step=(s,...es)=>es.reduce(E.dispatch,s),copy=x=>JSON.parse(JSON.stringify(x)),set=(field,value)=>({type:'SET',field,value});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
function open(s){for(let i=0;s.screen!=='MENU'&&i<4;i++)s=step(s,ev('MENU'));for(let i=0;s.menuCursor!=='BEVEL_ADJUST'&&i<8;i++)s=step(s,ev('CURSOR'));s=step(s,ev('SELECT'));assert.equal(s.screen,'BEVEL_ADJUST');return s;}
function adjust(s,delta){s=open(s);for(let i=0;i<Math.round(Math.abs(delta)/.05);i++)s=step(s,{type:'ADJUST',direction:Math.sign(delta)});return step(s,ev('SELECT'),ev('MENU'),ev('MENU'));}
const ready=s=>step(s,{type:'TRACE',source:'FRAME',side:'BOTH'},ev('DATA_SET'),set('height',s.caseId==='acrylic-outline'?22:20),{type:'BLOCK',cup:s.settings.mode==='EX'?'lens':'suction'},ev('MOUNT'),ev('CHUCK'),{type:'COVER',closed:true});
const remove=s=>step(s,{type:'COVER',closed:false},ev('CHUCK'),ev('MOUNT'));
const finish=s=>step(s,ev('START'),ev('FINISH'));
function test(name,f){f();checks.push(name);console.log('PASS',name);}
test('single constant supports both directions, bounds, cancel and SELECT or MENU save',()=>{
 let s=open(E.initial());for(let i=0;i<60;i++)s=step(s,{type:'ADJUST',direction:1});assert.equal(A.value(s),2);
 s=step(s,ev('CURSOR'));assert.equal(s.screen,'BEVEL_ADJUST');s=step(s,ev('BEVEL_CANCEL'));assert.equal(A.value(s),0);
 s=adjust(s,-.3);assert.equal(A.value(s),-.3);s=open(s);for(let i=0;i<100;i++)s=step(s,{type:'ADJUST',direction:-1});assert.equal(A.value(s),-2);s=step(s,ev('MENU'));assert.equal(s.screen,'MENU');
});
test('positive goes rearward, negative frontward; PNT curve size and placement stay unchanged',()=>{
 const s=E.initial(),a=E.machiningPreview(s),settings=copy(s.settings),g=copy(E.geometry(s));
 for(const delta of [-.3,.3]){const n=adjust(s,delta),b=E.machiningPreview(n);assert.deepEqual(copy(n.settings),settings);assert.deepEqual(copy(E.geometry(n)),g);
  for(let i=0;i<a.sections.length;i++){near(b.sections[i].apex-a.sections[i].apex,delta);near(b.sections[i].frontMargin-a.sections[i].frontMargin,delta);near(b.sections[i].rearMargin-a.sections[i].rearMargin,-delta);near(b.sections[i].curveApex,a.sections[i].curveApex);}
 }
});
test('single global constant applies to both eyes and all materials but never groove or flat',()=>{
 for(const eye of ['R','L'])for(const mat of E.materials)for(const frame of ['MTL','CEL','PNT','NYL']){
  const s=step(E.initial(),{type:'EYE',eye},set('material',mat),set('frame',frame)),a=E.machiningPreview(s),b=E.machiningPreview(adjust(s,.2));
  near(b.sections[0].apex-a.sections[0].apex,['MTL','CEL'].includes(frame)?.2:0);
 }
});
test('GUI and EX use the same independent offset without changing curve anchoring',()=>{
 for(const id of ['guided-bevel','executive-bevel']){let s=ready(adjust(E.initial(id),.2));s=step(s,ev('START'),ev('FINISH'));if(s.screen==='HALF_EYE')s=step(s,ev('START'),ev('FINISH'));assert.equal(s.screen,'BEVEL');assert.equal(s.phase,'awaiting');
  const before=E.machiningPreview(s),n=step(s,{type:'SET_SECTION',field:'PNT',value:.4}),after=E.machiningPreview(n);near(after.sections[0].apex-before.sections[0].apex,.4);near(after.sections[0].bevelOffset,.2);assert.equal(n.snapshot.bevelAdjustment.value,.2);
 }
});
test('off-edge compensation remains visible and cannot masquerade as a valid virtual measurement',()=>{
 let s=finish(ready(adjust(E.initial('acrylic-outline'),2)));assert.equal(s.phase,'complete');assert.ok(s.result.machining.issues.some(i=>i.code==='BEVEL_OFF_EDGE'));assert.equal(A.trial(s.runs[0]).available,false);
 const r=copy(s.runs[0]);r.result.geometry.coverage.covered=false;assert.equal(A.trial(r).actual,null);r.snapshot.materialHistory=[{}];assert.equal(A.trial(r).available,false);
});
test('editing rejects process or workorder actions and processing freezes maintenance state',()=>{
 let s=open(E.initial());const before=copy(s.settings);for(const e of [ev('START'),ev('CHUCK'),set('siz',1),ev('SIZE_MEASURE')])s=step(s,e);assert.equal(s.screen,'BEVEL_ADJUST');assert.deepEqual(copy(s.settings),before);assert.equal(s.chuckClosed,false);
 s=step(ready(adjust(E.initial(),.2)),ev('START'));const snap=copy(s.snapshot);s=step(s,ev('BEVEL_CANCEL'),{type:'ADJUST',direction:1});assert.deepEqual(copy(s.snapshot),snap);s=step(s,ev('STOP'),ev('BEVEL_CANCEL'));assert.equal(A.value(s),.2);s=step(s,ev('START'),ev('FINISH'));assert.equal(s.runs[0].snapshot.bevelAdjustment.value,.2);
});
test('retouch and appended SFB refuse changed calibration on an existing bevel',()=>{
 let s=finish(ready(E.initial('acrylic-outline')));const saved=copy(s.runs[0]);s=adjust(s,.2);s=step(s,ev('RETOUCH'));assert.notEqual(s.phase,'running');assert.match(s.feedback.text,/新试片/);assert.deepEqual(copy(s.runs[0]),saved);
 s=step(s,ev('SFB'),ev('START'));assert.notEqual(s.phase,'running');assert.match(s.feedback.text,/新试片/);
});
test('measurement validates unloaded lens, record identity, blank input and physical edge thickness',()=>{
 let s=finish(ready(E.initial('acrylic-outline')));s=step(s,{type:'BEVEL_MEASURE',runId:'run-1',value:1.5});assert.equal(s.bevelMeasurements.length,0);s=remove(s);
 for(const value of ['',-1,201,NaN,Infinity]){s=step(s,{type:'BEVEL_MEASURE',runId:'run-1',value});assert.equal(s.bevelMeasurements.length,0);}
 s=step(s,{type:'BEVEL_MEASURE',runId:'missing',value:1});assert.equal(s.bevelMeasurements.length,0);
 const t=A.trial(s.runs[0]);s=step(s,{type:'BEVEL_MEASURE',runId:'run-1',value:t.actual});assert.equal(s.bevelMeasurements.length,1);assert.ok(Math.abs(s.bevelMeasurements[0].error)<.01);
 s=step(s,{type:'BEVEL_MEASURE',runId:'run-1',value:1.4});assert.equal(s.bevelMeasurements.length,1);assert.equal(s.bevelMeasurements[0].measured,1.4);
 assert.equal(A.trial(finish(ready(E.initial('rimless-trivex'))).runs[0]),null);
});
test('save restore preserves editing baseline, frozen measurements and restart; reset clears',()=>{
 const d=LAB.demoPlayer.create('bevel-adjustment');while(d.status!=='complete')assert.ok(LAB.demoPlayer.next(d),d.error);
 let c=d.controller;for(const e of [ev('MENU'),ev('SELECT'),{type:'ADJUST',direction:-1}])c=S.dispatch(c,e);
 const r=S.import(S.export(c));assert.deepEqual(copy(r.state),copy(c.state));c=S.dispatch(r,ev('BEVEL_CANCEL'));assert.equal(A.value(c.state),0);
 for(const e of [ev('SELECT'),{type:'ADJUST',direction:1},ev('SELECT')])c=S.dispatch(c,e);
 c=S.dispatch(c,ev('POWER_CYCLE'));assert.equal(A.value(c.state),.05);assert.equal(c.state.bevelMeasurements.length,2);c=S.dispatch(c,ev('RESET'));assert.equal(A.value(c.state),0);assert.equal(c.state.bevelMeasurements.length,0);
});
test('real rule 14 entry requires migration; old size events remain valid; forged bevel events reject',()=>{
 const file=path.join(root,'tests/fixtures/v080-rule14-bevel-entry.json'),text=fs.readFileSync(file,'utf8');assert.equal(JSON.parse(text).replayVersion,14);assert.throws(()=>S.import(text),e=>e.code==='LEGACY_CONFIRMATION_REQUIRED');const c=S.import(text,{allowLegacyReplay:true});assert.equal(c.state.screen,'BEVEL_ADJUST');assert.equal(c.migration.toReplay,23);assert.equal(fs.readFileSync(file,'utf8'),text);
 const p=JSON.parse(text);p.events.push({type:'BEVEL_CANCEL'});assert.throws(()=>S.import(JSON.stringify(p),{allowLegacyReplay:true}),e=>e.code==='INVALID_EVENT');
 p.events=[{type:'SIZE_CANCEL'}];assert.doesNotThrow(()=>S.import(JSON.stringify(p),{allowLegacyReplay:true}));
 assert.throws(()=>S.dispatch(S.create('first-night'),{type:'BEVEL_MEASURE',runId:'run-1',value:1,correction:0}));
});
test('demonstration and takeover follow real events with separate target and midpoint comparison',()=>{
 for(const mode of ['create','practice']){let d=LAB.demoPlayer[mode]('bevel-adjustment');if(mode==='create')while(d.status!=='complete')assert.ok(LAB.demoPlayer.next(d),d.error);else for(let i=d.index+1;i<d.definition.steps.length;i++){const st=d.definition.steps[i];for(const e of typeof st.events==='function'?st.events(d.controller.state):st.events)d.controller=S.dispatch(d.controller,e);assert.ok(st.expect(d.controller.state));}
  assert.ok(d.definition.check(d.controller.state).every(x=>x.met));const [a,b]=d.controller.state.bevelMeasurements;assert.equal(a.correction,.3);assert.equal(b.correction,0);assert.ok(a.error>.2&&Math.abs(b.error)<.02);assert.ok(Math.abs(b.centerError)<.05);assert.ok(a.standard&&b.standard);
 }
});
test('constant zero preserves legacy physical profiles; snapshots and caller inputs are not mutated',()=>{
 const s=E.initial(),snap=E.makeSnapshot(s),before=copy(snap),g=E.geometry(snap),surf=LAB.machining.getSurface(s.caseData.lens,s.eye);
 const input={points:g.outputPoints.map(p=>E.rotate({x:p.x-g.actualReference.x,y:p.y-g.actualReference.y},-g.angle)),outlinePoints:g.outputPoints,surface:surf,settings:s.settings,parameters:s.parameters};
 const a=LAB.machining.evaluate(input),b=LAB.machining.evaluate({...input,bevelOffset:0});assert.deepEqual(copy(a),copy(b));E.machiningPreview(snap);assert.deepEqual(copy(snap),before);
 const old=require('./load.cjs').load(path.join(root,'baseline/LE-9000-LAB-v0.6.0.html')).LAB.machining;
 const physical=m=>copy({valid:m.valid,geometryFits:m.geometryFits,curveWithinEdge:m.curveWithinEdge,sections:m.sections.map(({profile,apex,curveApex,frontMargin,rearMargin,bevelTriangleComplete})=>({profile,apex,curveApex,frontMargin,rearMargin,bevelTriangleComplete}))});
 for(const c of LAB.data.cases){const state=E.initial(c.id),g=E.geometry(state),input={points:g.outputPoints.map(p=>E.rotate({x:p.x-g.actualReference.x,y:p.y-g.actualReference.y},-g.angle)),outlinePoints:g.outputPoints,surface:LAB.machining.getSurface(state.caseData.lens,state.eye),settings:state.settings,parameters:state.parameters,edgeProfile:state.caseData.frame.edgeProfile};assert.deepEqual(physical(LAB.machining.evaluate(input)),physical(old.evaluate(input)),c.id);}
});
fs.writeFileSync(path.join(root,'test-results/bevel-adjustment.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'release/FE-100-LAB-v1.0.0.html'))).digest('hex'),passed:checks.length,total:12,checks},null,2));

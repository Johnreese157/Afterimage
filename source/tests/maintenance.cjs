const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {LAB,root,html}=require('./load.cjs').load(),E=LAB.engine,A=LAB.maintenance,S=LAB.session,checks=[];
const copy=x=>JSON.parse(JSON.stringify(x)),ev=type=>({type}),step=(s,...es)=>es.reduce(E.dispatch,s),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`),set=(field,value)=>({type:'SET',field,value});
const ready=s=>step(s,{type:'TRACE',source:'FRAME',side:'BOTH'},ev('DATA_SET'),set('height',20),{type:'BLOCK',mode:'ACT'},ev('MOUNT'),ev('CHUCK'),{type:'COVER',closed:true});
const remove=s=>step(s,{type:'COVER',closed:false},ev('CHUCK'),ev('MOUNT'));
function open(s,id){for(let i=0;s.screen!=='MENU'&&i<4;i++)s=step(s,ev('MENU'));for(let i=0;s.menuCursor!==id&&i<8;i++)s=step(s,ev('CURSOR'));return step(s,ev('SELECT'));}
function adjust(s,screen,value,cursor){s=open(s,screen);for(let i=0;cursor&&s.maintenance.cursor!==cursor&&i<7;i++)s=step(s,ev('CURSOR'));const n=Math.round(Math.abs(value)/(cursor==='tilt'?.5:.05));for(let i=0;i<n;i++)s=step(s,{type:'ADJUST',direction:Math.sign(value)});return step(s,ev('SELECT'),ev('MENU'),ev('MENU'));}
function test(name,f){f();checks.push(name);console.log('PASS',name);}
test('all maintenance pages enter through SELECT; selection alone never starts a wheel',()=>{
 for(const id of A.screens){const s=open(E.initial(),id);assert.equal(s.screen,id);assert.equal(s.maintenance.dressing.running,false);assert.match(LAB.lcd.menuFor(s,E),new RegExp(id==='AXIS_ADJUST'?'AXIS adjustment':id==='PD_ADJUST'?'PD adjustment':'Wheel dressing'));}
 assert.equal(LAB.data.topics.length,51);
});
test('dressing directions explain direct keys without changing wheels, settings or LCD',()=>{
 for(const running of [false,true]){
  let s=open(E.initial(),'DRESSING');if(running)s=step(s,ev('START'));
  const before=copy(s),lcd=LAB.lcd.menuFor(s,E);
  for(const type of ['CURSOR','ADJUST'])for(const direction of [-1,1]){
   s=step(s,{type,direction});assert.match(s.feedback.text,/没有方向光标/);assert.match(s.feedback.text,/修整准备与手动动作/);
   assert.equal(s.screen,'DRESSING');assert.deepEqual(copy(s.maintenance),before.maintenance);assert.deepEqual(copy(s.settings),before.settings);assert.equal(LAB.lcd.menuFor(s,E),lcd);
  }
  if(running)s=step(s,ev('STOP'));s=step(s,ev('SELECT'));assert.equal(s.screen,'MENU');const cursor=s.menuCursor;s=step(s,ev('CURSOR'));assert.notEqual(s.menuCursor,cursor);
 }
});
test('axis manual signs and wrap are independent numeric oracles for both eyes and all six groups',()=>{
 near(A.axisError(1,180),1);near(A.axisError(179,180),-1);near(A.axisError(0,180),0);
 for(const eye of ['R','L'])for(const material of E.materials)for(const frame of ['MTL','PNT']){
  let s=step(E.initial(),{type:'EYE',eye},set('material',material),set('frame',frame),{type:'MAINT_SETUP',field:'axis',value:1});
  const before=copy(s);near(E.geometry(s).angle,-1);s=adjust(s,'AXIS_ADJUST',1);near(E.geometry(s).angle,0);assert.deepEqual(copy(s.settings),before.settings);
  assert.equal(Object.values(s.maintenance.axis).filter(x=>x!==0).length,1);const b=A.bank(s.settings);assert.equal(s.maintenance.axis[b],1);
 }
 let s=step(E.initial(),{type:'MAINT_SETUP',field:'axis',value:-1});s=adjust(s,'AXIS_ADJUST',-1);near(E.geometry(s).angle,0);
 for(const eye of ['R','L'])for(const bias of [-1,1]){
  let s=step(E.initial(),{type:'EYE',eye},{type:'MAINT_SETUP',field:'axis',value:bias});s=step(ready(s),ev('START'),ev('FINISH'));
  const t=A.trial(s.runs[0],'AXIS'),optical=LAB.assessment.optics({lensType:'SV',rx:s.caseData.lens.prescription[eye],positionError:s.runs[0].result.geometry.positionError,rotationDegrees:s.runs[0].result.geometry.angle,eye});
  near(A.wrap(t.actual),optical.rotation.actualAxisTABO);near(t.error,bias);
 }
});
test('PD manual total-distance example preserves asymmetry, signs and clinical truth',()=>{
 let s=step(E.initial(),set('monoPD',32),{type:'SET',field:'monoPD',eye:'L',value:34},{type:'MAINT_SETUP',field:'pd',value:-.5});
 const original=copy(s),r=E.geometry(s),l=E.geometry({...s,eye:'L'});near(r.actualReference.x-r.inputReference.x,-.25);near(l.actualReference.x-l.inputReference.x,.25);
 s=adjust(s,'PD_ADJUST',.5);near(E.geometry(s).actualReference.x,E.geometry(s).inputReference.x);near(E.geometry({...s,eye:'L'}).actualReference.x,E.geometry({...s,eye:'L'}).inputReference.x);
 assert.deepEqual(copy(s.settings),original.settings);assert.deepEqual(copy(s.caseData),original.caseData);assert.equal(s.maintenance.rig.pd,-.5);
});
test('tilt documented limits step and reset; flat projection differs while bevel is invariant',()=>{
 let s=step(E.initial(),set('frame','PNT'),{type:'MAINT_SETUP',field:'tilt',value:30}),g=E.geometry(s),pd=s.settings.monoPD.R;
 near(g.actualReference.x-g.inputReference.x,pd*(Math.sqrt(3)/2/Math.cos(5*Math.PI/180)-1));
 s=adjust(s,'PD_ADJUST',25,'tilt');near(E.geometry(s).actualReference.x,E.geometry(s).inputReference.x);assert.equal(s.maintenance.tilt,30);
 s=open(s,'PD_ADJUST');s=step(s,ev('CURSOR'),{type:'ADJUST',direction:1});assert.equal(s.maintenance.tilt,30);s=step(s,ev('MAINT_CANCEL'));assert.equal(s.maintenance.tilt,30);
 const b=E.initial(),x=adjust(b,'PD_ADJUST',10,'tilt');assert.deepEqual(copy(E.geometry(b)),copy(E.geometry(x)));
});
test('edits clamp, cancel atomically and lock unrelated operations',()=>{
 let s=open(E.initial(),'AXIS_ADJUST');for(let i=0;i<150;i++)s=step(s,{type:'ADJUST',direction:1});assert.equal(s.maintenance.axis.PLA_bevel,5);
 const before=copy(s.settings);for(const e of [ev('CHUCK'),ev('START'),set('pd',50),{type:'MAINT_SETUP',field:'axis',value:2}])s=step(s,e);
 assert.deepEqual(copy(s.settings),before);assert.equal(s.chuckClosed,false);s=step(s,ev('MAINT_CANCEL'));assert.equal(s.maintenance.axis.PLA_bevel,0);
 s=open(E.initial(),'PD_ADJUST');for(let i=0;i<150;i++)s=step(s,{type:'ADJUST',direction:-1});assert.equal(s.maintenance.pd,-3);s=step(s,ev('MENU'));assert.equal(s.screen,'MENU');
});
test('completed snapshots do not mutate; changed maintenance rejects retouch and processing locks edits',()=>{
 let s=step(ready(E.initial()),ev('START'));const snap=copy(s.snapshot);s=step(s,{type:'MAINT_SETUP',field:'pd',value:1},ev('MAINT_CANCEL'));assert.deepEqual(copy(s.snapshot),snap);
 s=step(s,ev('FINISH'));const run=copy(s.runs[0]);s=adjust(s,'PD_ADJUST',.5);assert.deepEqual(copy(s.runs[0]),run);s=step(s,ev('RETOUCH'));assert.notEqual(s.phase,'running');assert.match(s.feedback.text,/新试片/);
});
test('measurements require valid unloaded trial and reject missing blank invalid and hidden values',()=>{
 let s=step(ready(E.initial()),ev('START'),ev('FINISH'));s=step(s,{type:'MAINT_MEASURE',kind:'AXIS',runId:'run-1',value:180});assert.equal(s.maintenance.measurements.length,0);s=remove(s);
 for(const value of ['',NaN,Infinity,-1,181]){s=step(s,{type:'MAINT_MEASURE',kind:'AXIS',runId:'run-1',value});assert.equal(s.maintenance.measurements.length,0);}
 s=step(s,{type:'MAINT_MEASURE',kind:'AXIS',runId:'run-1',value:180});assert.equal(s.maintenance.measurements.length,1);
 const r=copy(s.runs[0]);r.result.geometry.coverage.covered=false;assert.equal(A.trial(r,'PD'),null);
 let hidden=copy(s);hidden.practiceMode='independent';hidden.maintenance.measurements=[];hidden=step(hidden,{type:'MAINT_MEASURE',kind:'PD',runId:'run-1',value:31});assert.equal(hidden.maintenance.measurements.length,0);
});
test('dressing requires empty open chuck, correct tool, scoped cover exception and normal safety remains',()=>{
 assert.notEqual(open(ready(E.initial()),'DRESSING').screen,'DRESSING');assert.notEqual(open(step(E.initial(),ev('CHUCK')),'DRESSING').screen,'DRESSING');
 let s=open(E.initial(),'DRESSING');s=step(s,{type:'COVER',closed:true},ev('START'));assert.equal(s.maintenance.dressing.running,false);
 s=step(s,{type:'COVER',closed:false},{type:'DRESS_SELECT',wheel:'GLASS',tool:'WA320K'},ev('START'));assert.equal(s.maintenance.dressing.running,false);
 s=step(s,{type:'DRESS_SELECT',wheel:'GLASS',tool:'WA80K'},ev('START'));assert.equal(s.maintenance.dressing.running,true);assert.equal(s.coverClosed,false);s=step(s,ev('RETOUCH'));assert.equal(s.maintenance.dressing.chamber,false);assert.equal(s.maintenance.dressing.water,true);s=step(s,ev('RETOUCH'));assert.equal(s.maintenance.dressing.chamber,true);
 s=step(s,ev('SELECT'),ev('CHUCK'),{type:'COVER',closed:true});assert.equal(s.screen,'DRESSING');assert.equal(s.chuckClosed,false);assert.equal(s.coverClosed,false);
 const n=step(ready(E.initial()),{type:'COVER',closed:false},ev('START'));assert.notEqual(n.phase,'running');
});
test('wet stop-water contact retract flush stop flow has no false completion or sharpening value',()=>{
 let s=step(open(E.initial(),'DRESSING'),ev('START'),ev('DRESS_CONTACT'));assert.equal(s.maintenance.dressing.contact,false);
 s=step(s,ev('DRESS_WET'),ev('START'),ev('DRESS_CONTACT'),{type:'DRESS_TICK',delta:4},ev('DRESS_CONTACT'),ev('START'),ev('STOP'));assert.equal(s.maintenance.dressing.log.length,0);
 s=step(s,ev('START'),ev('DRESS_WET'),ev('START'),ev('DRESS_CONTACT'),{type:'DRESS_TICK',delta:5},ev('START'));assert.equal(s.maintenance.dressing.water,false);
 s=step(s,ev('DRESS_CONTACT'),ev('START'),ev('STOP'));assert.equal(s.maintenance.dressing.log[0].passes,1);assert.equal(s.maintenance.dressing.running,false);assert.equal(s.maintenance.dressing.sharpness,undefined);
});
test('SFB extends only with right tool and retracts on STOP; unsupported wheels never run',()=>{
 let s=step(open(E.initial(),'DRESSING'),{type:'DRESS_SELECT',wheel:'SFB',tool:'WA320K'},ev('START'));assert.equal(s.maintenance.dressing.running,false);
 s=step(s,ev('SFB'));assert.equal(s.maintenance.dressing.extended,true);s=step(s,ev('STOP'));assert.equal(s.maintenance.dressing.extended,false);
 for(const wheel of ['PLASTIC','GROOVE','POLISH']){const before=copy(s.maintenance.dressing);s=step(s,{type:'DRESS_SELECT',wheel,tool:'WA320K'});assert.deepEqual(copy(s.maintenance.dressing),before);}
});
test('dressing ticks compact deterministically, restore stops and does not invent completion',()=>{
 let c=S.create('first-night');for(const e of [ev('MENU'),ev('CURSOR'),ev('SELECT'),ev('START'),ev('DRESS_WET'),ev('START'),ev('DRESS_CONTACT')])c=S.dispatch(c,e);
 for(let i=0;i<600;i++)c=S.dispatch(c,{type:'DRESS_TICK',delta:.01});assert.ok(c.events.length<15);near(c.state.maintenance.dressing.elapsed,6);
 const text=S.export(c),r=S.import(text);assert.equal(r.resumedPaused,true);assert.equal(r.state.maintenance.dressing.running,false);assert.equal(r.state.maintenance.dressing.log.length,0);assert.equal(r.state.maintenance.dressing.contact,false);
 let stopped=S.dispatch(c,ev('STOP'));assert.deepEqual(copy(S.import(S.export(stopped)).state),copy(stopped.state));
});
test('rule 15 migration requires consent and rejects backdated new maintenance events',()=>{
 const payload=JSON.parse(S.export(S.create('first-night')));payload.replayVersion=15;assert.throws(()=>S.import(JSON.stringify(payload)),e=>e.code==='LEGACY_CONFIRMATION_REQUIRED');assert.equal(S.import(JSON.stringify(payload),{allowLegacyReplay:true}).migration.toReplay,23);
 payload.events=[{type:'MAINT_SETUP',field:'axis',value:1}];assert.throws(()=>S.import(JSON.stringify(payload),{allowLegacyReplay:true}),e=>e.code==='INVALID_EVENT');
 for(const e of [{type:'DRESS_TICK',delta:61},{type:'DRESS_SELECT',wheel:'PLASTIC',tool:'WA80K'},{type:'MAINT_SETUP',field:'axis',value:1,unsafe:true}])assert.throws(()=>S.dispatch(S.create('first-night'),e));
});
test('five demonstrations and takeover reach independent expected endpoints',()=>{
 for(const id of ['axis-adjustment','pd-adjustment','wheel-dressing','sfb-dressing','flat-tilt'])for(const mode of ['create','practice']){
  const d=LAB.demoPlayer[mode](id);if(mode==='create')while(d.status!=='complete')assert.ok(LAB.demoPlayer.next(d),d.error);
  else for(let i=d.index+1;i<d.definition.steps.length;i++){const st=d.definition.steps[i];for(const e of typeof st.events==='function'?st.events(d.controller.state):st.events)d.controller=S.dispatch(d.controller,e);assert.ok(st.expect(d.controller.state),id+':'+i);}
  assert.ok(d.definition.check(d.controller.state).every(x=>x.met),id);if(id==='axis-adjustment')near(d.controller.state.maintenance.measurements[0].error,1);if(id==='pd-adjustment')near(d.controller.state.maintenance.measurements[0].error,-.25);
 }
});
test('animated player and instant steps use identical maintenance clock and records',()=>{
 for(const id of ['wheel-dressing','sfb-dressing']){const fast=LAB.demoPlayer.create(id),animated=LAB.demoPlayer.create(id);animated.status='playing';while(fast.status!=='complete')assert.ok(LAB.demoPlayer.next(fast));while(animated.status!=='complete'){assert.ok(LAB.demoPlayer.begin(animated));for(let n=0;animated.transition&&n<100;n++)LAB.demoPlayer.advance(animated,90);assert.equal(animated.transition,null);}assert.deepEqual(copy(animated.controller.state),copy(fast.controller.state));}
});
test('restart retains calibration but reset clears; caller inputs are immutable',()=>{
 const s=adjust(E.initial(),'AXIS_ADJUST',1),saved=copy(s),n=step(s,ev('POWER_CYCLE'));assert.equal(n.maintenance.axis.PLA_bevel,1);assert.deepEqual(copy(s),saved);assert.equal(step(n,ev('RESET')).maintenance.axis.PLA_bevel,0);
 const before=copy(E.initial());E.geometry(before);assert.deepEqual(before,copy(E.initial()));
});
test('all new topics have manual sources, error examples, detailed steps and matching demonstrations',()=>{
 for(const id of ['axisAdjustment','pdAdjustment','wheelDressing']){const t=LAB.data.topics.find(x=>x.id===id);assert.equal(t.procedure.length,5);assert.ok(t.errors.length>=2);for(const source of t.sourceIds)assert.ok(LAB.data.sources[source]);assert.ok(LAB.demos.definitions.some(d=>d.topics.includes(id)));}
 for(const id of A.screens)assert.equal(LAB.guidance.pageTopic({...E.initial(),screen:id}),LAB.maintenanceView.topic[id]);assert.equal(LAB.guidance.actionTopic({...E.initial(),screen:'DRESSING'},'sfb'),'wheelDressing');
});
fs.writeFileSync(path.join(root,'test-results/maintenance.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(html).digest('hex'),passed:checks.length,total:17,checks},null,2));

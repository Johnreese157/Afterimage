'use strict';
// Independent manual branches and animated/atomic event equivalence, against the built release.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {load,render,root}=require('./load.cjs'),lab=load(),{LAB}=lab,E=LAB.engine,S=LAB.session,P=LAB.demoPlayer,checks=[];
const step=(s,...events)=>events.reduce((s,e)=>E.dispatch(s,e),s),copy=x=>JSON.parse(JSON.stringify(x));
function test(name,fn){fn();checks.push(name);console.log('PASS',name);}
function parameter(s,id){s=step(s,{type:'MENU'},{type:'MENU'});for(let i=0;s.paramCursor!==id&&i<40;i++)s=step(s,{type:'CURSOR',direction:1});assert.equal(s.paramCursor,id);return step(s,{type:'ADJUST',direction:1},{type:'MENU'});}
function mount(s,source='FRAME'){return step(s,{type:'TRACE',source,side:source==='FRAME'?'BOTH':'R'},{type:'DATA'},{type:'SET',field:'height',value:20},{type:'BLOCK',mode:s.settings.layout,cup:'lens'},{type:'MOUNT'},{type:'CHUCK'},{type:'COVER',closed:true});}
function start(s){s=step(s,{type:'START'});if(s.screen==='HALF_EYE')s=step(s,{type:'START'});assert.equal(s.phase,'running');return s;}

test('4-41 AUT groove stays on layout and traverses finish then groove without a GUI stop',()=>{
 let s=mount(E.initial('guided-groove'),'PATTERN');s=step(s,{type:'SET',field:'mode',value:'AUT'});s=start(s);
 s=step(s,{type:'TICK',delta:.3});assert.equal(s.phase,'running');assert.equal(s.screen,'LAYOUT');
 s=step(s,{type:'TICK',delta:.5});assert.equal(E.processingStage(s),'FINISH');
 s=step(s,{type:'TICK',delta:.1});assert.equal(E.processingStage(s),'GROOVE');
 s=step(s,{type:'FINISH'});assert.equal(s.screen,'LAYOUT');assert.equal(s.phase,'complete');
});
test('4-43 and 4-47 GUI/EX groove stop before stock removal; EX preserves REAR and lens cup',()=>{
 for(const id of ['guided-groove','executive-groove']){
  let s=start(mount(E.initial(id),'PATTERN'));s=step(s,{type:'FINISH'});
  assert.equal(s.screen,'GROOVE');assert.equal(s.phase,'awaiting');assert.equal(s.progress,.2);
  if(id==='executive-groove'){assert.equal(s.settings.machining.curveMode,'REAR');assert.equal(s.block.cup,'lens');}
  const stock=JSON.stringify(s.workpieces);s=step(s,{type:'FINISH'});assert.equal(JSON.stringify(s.workpieces),stock);
  const html=render(lab,s).html;for(const field of ['G CRV','DEP','WID','PNT'])assert.ok(html.includes(field));assert.doesNotMatch(html,/NaN|undefined|Infinity/);
  const note=LAB.lcdNote(s,E.geometry(s.snapshot),E.machiningPreview(s));assert.match(note,/实际前壁/);
  s=step(s,{type:'START'},{type:'FINISH'});assert.equal(s.phase,'complete');
 }
});
test('4-34 EX TILT starts at auto-equivalent numeric curve and displays GUI only on bevel',()=>{
 let s=parameter(E.initial('executive-bevel'),'TILT');s=mount(s);
 const model=E.machiningPreview(s),expected=Math.round(model.effectiveCurve*10)/10;
 s=start(s);s=step(s,{type:'FINISH'});assert.equal(s.screen,'BEVEL');assert.equal(s.settings.mode,'EX');
 assert.equal(s.settings.machining.curveMode,'SPHERE');assert.equal(s.settings.machining.curve,expected);
 assert.equal(LAB.lcd.modeLabel(s),'GUI');assert.match(render(lab,s).html,/GUI/);
 const changed=copy(s);changed.settings.machining.curveMode='REAR';assert.equal(LAB.lcd.modeLabel(changed),'GUI','curve selection must not change processing mode');
 let g=start(mount(parameter(E.initial('executive-groove'),'TILT'),'PATTERN'));g=step(g,{type:'FINISH'});
 assert.equal(g.settings.machining.curveMode,'REAR');assert.equal(LAB.lcd.modeLabel(g),'EX');
 let flat=mount(E.initial('executive-bevel'));flat=step(flat,{type:'SET',field:'frame',value:'PNT'},{type:'SET',field:'mode',value:'EX'});
 flat=start(flat);flat=step(flat,{type:'FINISH'});assert.equal(flat.phase,'complete');assert.equal(flat.screen,'LAYOUT');
});
test('real rule 10 EX snapshot requires explicit migration and the current rule replays identically',()=>{
 const old=fs.readFileSync(path.join(__dirname,'fixtures/v070-rule10-ex-tilt.json'),'utf8');
 assert.equal(JSON.parse(old).replayVersion,10);assert.throws(()=>S.import(old),e=>e.code==='LEGACY_CONFIRMATION_REQUIRED');
 const c=S.import(old,{allowLegacyReplay:true});assert.equal(c.migration.toReplay,23);assert.notEqual(c.state.settings.machining.curve,5);
 assert.deepEqual(copy(S.import(S.export(c)).state),copy(c.state));
});
test('4-57 SFB follows finishing; one glyph represents rear or both edges consistently',()=>{
 let s=start(mount(E.initial('glass-safety-bevel')));s=step(s,{type:'TICK',delta:.8});assert.equal(E.processingStage(s),'FINISH');
 s=step(s,{type:'TICK',delta:.1});assert.equal(E.processingStage(s),'SFB');assert.match(LAB.lcd.flowNote(s),/精磨 → 安全倒角/);
 s=step(s,{type:'STOP'});const frozen=JSON.stringify(s);s=step(s,{type:'TICK',delta:1});assert.equal(s.progress,.9);assert.match(LAB.lcd.flowNote(s),/已停止/);
 s=step(s,{type:'START'},{type:'FINISH'});assert.equal(s.screen,'LAYOUT');assert.match(render(lab,s).html,/aria-label="SFB F &amp; R"|aria-label="SFB F & R"/);
 const r=copy(s.settings);r.machining.sfbMode='R';assert.match(LAB.lcd.sfbMark(r),/SFB R/);r.frame='PNT';assert.match(LAB.lcd.sfbMark(r),/SFB F & R/);
});
test('4-57 RETOUCH_ADD includes finish before SFB; SIZ reduction excludes secondary operations',()=>{
 let s=start(mount(parameter(E.initial(),'ADD_SFB')));s=step(s,{type:'FINISH'},{type:'SFB'},{type:'RETOUCH'});
 assert.equal(s.snapshot.operation,'RETOUCH_ADD');assert.equal(E.processingStage(s),'RETOUCH');
 s=step(s,{type:'TICK',delta:.8});assert.equal(E.processingStage(s),'FINISH');
 s=step(s,{type:'TICK',delta:.1});assert.equal(E.processingStage(s),'SFB');s=step(s,{type:'FINISH'});
 s=step(s,{type:'SET',field:'siz',value:-.2},{type:'RETOUCH'});assert.equal(s.snapshot.operation,'RETOUCH');assert.ok(s.snapshot.skippedSecondary);
 assert.match(LAB.lcd.flowNote(s),/不再追加/);s=step(s,{type:'FINISH'});assert.equal(s.phase,'complete');
});
test('all 30 animated demonstrations have the identical verified endpoints and replay records as manual next',()=>{
 for(const definition of LAB.demos.definitions){
  const atomic=P.create(definition.id),animated=P.create(definition.id);animated.status='playing';
  for(let i=0;i<definition.steps.length;i++){
   assert.ok(P.next(atomic),atomic.error);assert.ok(P.begin(animated),animated.error);
   // Two-eye tracing now includes the uncompressed, slower withdrawal/home
   // sequence (~14.85 s including installation). Keep a bounded watchdog for
   // multi-event steps; completion and exact atomic-state assertions stay below.
   for(let n=0;animated.transition&&n<400;n++)P.advance(animated,137);
   assert.equal(animated.transition,null,definition.id+' completed transition');assert.equal(animated.index,i,animated.error);
   assert.deepEqual(copy(animated.controller),copy(atomic.controller),definition.id+' step '+i);
  }
 }
});
test('mid-transition pause freezes state, resume preserves endpoint, next fast-forwards only the current step',()=>{
 const r=P.create('ex-rear');P.next(r);P.next(r);r.status='playing';P.begin(r);P.advance(r,450);
 assert.ok(r.controller.state.progress>0&&r.controller.state.progress<.2||r.controller.state.phase==='awaiting');
 r.status='paused';const frozen=JSON.stringify(r.controller),elapsed=r.transition.elapsed;P.advance(r,1800);assert.equal(JSON.stringify(r.controller),frozen);assert.equal(r.transition.elapsed,elapsed);
 assert.ok(P.next(r));assert.equal(r.index,2);assert.equal(r.controller.state.phase,'awaiting');assert.equal(r.controller.state.screen,'BEVEL');
 r.status='playing';P.begin(r);const before=r.controller.state.simulation.angle;P.advance(r,900);assert.notEqual(r.controller.state.simulation.angle,before);
});
test('failed animated step restores the previous verified immutable controller',()=>{
 const r=P.create('sfb-cycle');P.next(r);P.next(r);const origin=r.controller;
 r.definition={...r.definition,steps:r.definition.steps.map((s,i)=>i===2?{...s,expect:()=>false}:s)};r.status='playing';P.begin(r);P.advance(r,300);assert.notEqual(r.controller,origin);
 P.advance(r,1800);assert.equal(r.status,'error');assert.equal(r.controller,origin);assert.equal(r.index,1);assert.equal(r.transition,null);
});
fs.writeFileSync(path.join(root,'test-results/lcd-processes.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'release/FE-100-LAB-v1.0.0.html'))).digest('hex'),passed:checks.length,total:9,checks},null,2));

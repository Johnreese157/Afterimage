'use strict';
// Manual sequence assertions plus independent ray/edge geometry checks.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {load,render,root}=require('./load.cjs'),lab=load(),{LAB}=lab,E=LAB.engine,results=[];
const step=(s,...events)=>events.reduce((s,e)=>E.dispatch(s,e),s),copy=x=>JSON.parse(JSON.stringify(x));
function test(name,fn){try{fn();results.push({name,passed:true});console.log('PASS',name);}catch(e){results.push({name,passed:false,error:e.stack});console.error('FAIL',name,e.message);}}
function prepared(mode='AUT') {return step(E.initial(),{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA'},{type:'SET',field:'mode',value:mode},{type:'BLOCK'},{type:'MOUNT'},{type:'CHUCK'},{type:'COVER',closed:true},{type:'START'});}
function gui(){return step(prepared('GUI'),{type:'TICK',delta:.25});}
test('4-23 AUT: measurement, rotating bevel, finishing, layout return',()=>{
 let s=prepared();assert.equal(s.screen,'LAYOUT');assert.equal(E.processingStage(s),'MEASURE');
 s=step(s,{type:'TICK',delta:.21});assert.equal(s.screen,'BEVEL');assert.equal(E.processingStage(s),'ROUGH');
 const before=render(lab,s).html;s=step(s,{type:'TICK',delta:.1});assert.notEqual(render(lab,s).html,before);
 s=step(s,{type:'TICK',delta:.46});assert.equal(E.processingStage(s),'FINISH');assert.equal(s.screen,'BEVEL');
 s=step(s,{type:'FINISH'});assert.equal(s.phase,'complete');assert.equal(s.screen,'LAYOUT');assert.ok(s.completed.R);
});
test('4-25 GUI: large tick cannot bypass confirmation; rotation and SELECT preserve processing',()=>{
 let s=step(prepared('GUI'),{type:'TICK',delta:1});assert.equal(s.phase,'awaiting');assert.equal(s.progress,.2);
 s=step(s,{type:'FINISH'});assert.equal(s.phase,'awaiting');
 const angle=s.simulation.angle;s=step(s,{type:'ADJUST',direction:1},{type:'SECTION_TICK',delta:1});assert.ok(Math.abs(((s.simulation.angle-angle+360)%360)-30)<1e-8);assert.equal(s.progress,.2);
 s=step(s,{type:'ADJUST',direction:-1});const stopped=copy(s.simulation);s=step(s,{type:'SECTION_TICK',delta:1});assert.deepEqual(copy(s.simulation),stopped);
 s=step(s,{type:'SELECT'});assert.ok(['THIN','THICK'].includes(s.simulation.stopId));assert.equal(s.simulation.rotation,0);
 s=step(s,{type:'START'},{type:'FINISH'});assert.equal(s.phase,'complete');assert.equal(s.screen,'LAYOUT');
});
test('4-28 GUI layout reminder accepts only MENU and preserves all settings',()=>{
 let s=step(gui(),{type:'SCREEN'}),before=copy(s);assert.equal(s.screen,'LAYOUT');
 for(const e of [{type:'START'},{type:'STOP'},{type:'ADJUST',direction:1},{type:'CURSOR',direction:1},{type:'SELECT'},{type:'TICK',delta:1},{type:'SECTION_TICK',delta:1}])s=step(s,e);
 assert.deepEqual(copy(s.settings),before.settings);assert.equal(s.phase,'awaiting');assert.equal(s.progress,before.progress);
 s=step(s,{type:'SCREEN'});assert.equal(s.screen,'BEVEL');s=step(s,{type:'START'},{type:'SCREEN'});assert.equal(s.screen,'BEVEL');assert.equal(s.phase,'running');
});
test('3-8 and 4-28 AUT roughing MENU and SELECT request stop after roughing',()=>{
 let s=step(prepared(),{type:'TICK',delta:.3},{type:'SCREEN'});assert.equal(s.screen,'LAYOUT');
 s=step(s,{type:'SCREEN'},{type:'SELECT'},{type:'TICK',delta:1});assert.equal(s.phase,'awaiting');assert.equal(s.progress,.75);assert.equal(s.settings.mode,'GUI');assert.equal(s.screen,'BEVEL');
 s=step(s,{type:'START'},{type:'FINISH'});assert.equal(s.phase,'complete');
});
test('STOP freezes scan; START resumes; rendering cannot mutate state or calculation',()=>{
 let s=step(prepared(),{type:'TICK',delta:.3},{type:'STOP'}),before=JSON.stringify(s),html=render(lab,s).html;
 for(let i=0;i<10;i++){render(lab,s);assert.equal(JSON.stringify(s),before);}
 s=step(s,{type:'TICK',delta:.1});assert.equal(render(lab,s).html,html);s=step(s,{type:'START'},{type:'TICK',delta:.1});assert.notEqual(render(lab,s).html,html);
});
test('continuous scan intersects known rectangle and wraps 360 degrees',()=>{
 const p=[{x:-4,y:-2},{x:4,y:-2},{x:4,y:2},{x:-4,y:2}];
 for(const a of [0,.01,30,45,89.99,90,180,270,359.99,360,-.01,720]){
  const q=LAB.lcd.scanPoint(p,a),rad=a*Math.PI/180;
  assert.ok(Math.abs(q.x*Math.sin(rad)-q.y*Math.cos(rad))<1e-8);
  assert.ok(Math.abs(Math.abs(q.x)-4)<1e-8||Math.abs(Math.abs(q.y)-2)<1e-8);
  assert.ok(Math.abs(q.x)<=4+1e-8&&Math.abs(q.y)<=2+1e-8);
 }
 assert.deepEqual(copy(LAB.lcd.scanPoint([],0,{x:1,y:2})),{x:1,y:2});
 assert.equal(LAB.lcd.scanPoint(p,NaN),null);
});
test('subsample movement changes line without inventing another section or material',()=>{
 let s=step(gui(),{type:'ADJUST',direction:1}),model=E.machiningPreview(s),index=s.simulation.index;
 const before=render(lab,s).html.match(/data-lcd-mark="section-line" d="([^"]+)"/)[1];
 s=step(s,{type:'SECTION_TICK',delta:.00001});assert.equal(s.simulation.index,index);
 const after=render(lab,s).html.match(/data-lcd-mark="section-line" d="([^"]+)"/)[1];assert.notEqual(after,before);
 assert.deepEqual(copy(E.machiningPreview(s).sections),copy(model.sections));assert.doesNotMatch(render(lab,s).html,/NaN|undefined|Infinity/);
});
test('4-29 TILT base is an unfilled square; whole-off-edge still requires second START',()=>{
 let s=E.initial('guided-bevel');s=step(s,{type:'MENU'},{type:'MENU'});
 for(let i=0;s.paramCursor!=='TILT'&&i<40;i++)s=step(s,{type:'CURSOR',direction:1});assert.equal(s.paramCursor,'TILT');
 s=step(s,{type:'ADJUST',direction:1},{type:'MENU'},{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA'},{type:'BLOCK'},{type:'MOUNT'},{type:'CHUCK'},{type:'COVER',closed:true},{type:'START'},{type:'TICK',delta:.25});
 assert.match(render(lab,s).html,/<rect data-lcd-mark="tilt-base"[^>]+fill="none"/);
 s=step(s,{type:'SET_SECTION',field:'PNT',value:15},{type:'START'});assert.equal(s.phase,'awaiting');assert.equal(s.feedback.sound,'double-short');assert.equal(s.simulation.rotation,1);
 s=step(s,{type:'START'},{type:'FINISH'});assert.equal(s.phase,'complete');
});
fs.writeFileSync(path.join(root,'test-results/lcd-flow.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'release/FE-100-LAB-v1.0.0.html'))).digest('hex'),passed:results.filter(x=>x.passed).length,total:results.length,results},null,2));
if(results.some(x=>!x.passed))process.exitCode=1;

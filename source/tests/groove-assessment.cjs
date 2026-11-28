'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {LAB,root,html}=require('./load.cjs').load(),E=LAB.engine,S=LAB.session,M=LAB.machining,checks=[];
const copy=x=>JSON.parse(JSON.stringify(x)),step=(s,...events)=>events.reduce(E.dispatch,s),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
function test(name,fn){fn();checks.push(name);console.log('PASS',name);}
function ready(bias=0){return step(E.initial('guided-groove'),{type:'TRACE',source:'PATTERN',side:'R'},{type:'DATA_SET'},{type:'SET',field:'height',value:20},{type:'SET',field:'mode',value:'AUT'},{type:'MAINT_SETUP',field:'wheelHeight',value:bias});}
function finish(s){s=step(s,{type:'BLOCK'},{type:'MOUNT'},{type:'CHUCK'},{type:'COVER',closed:true});for(let i=0;i<8&&s.phase!=='complete';i++)s=step(s,{type:s.phase==='running'?'FINISH':'START'});assert.equal(s.phase,'complete');return s;}
const last=s=>s.runs.at(-1),targetItem=r=>r.result.items.find(x=>x.id==='section-target'),requirement=r=>LAB.assessment.evaluate(r).assembly.sectionRequirements;
// Independent polygon intersection at the centre of the notch: the nearest
// retained material must start at the actual depth, not at the panel DEP.
function polygonDepth(section){const z=(section.groove.front+section.groove.rear)/2,hits=[];section.profile.forEach((a,i)=>{const b=section.profile[(i+1)%section.profile.length];if((a.z<=z&&b.z>z)||(b.z<=z&&a.z>z))hits.push(a.x+(b.x-a.x)*(z-a.z)/(b.z-a.z));});assert.equal(hits.length,2);return Math.min(...hits);}
for(const [bias,actual,status] of [[0,.3,'pass'],[.1,.4,'fail'],[-.1,.2,'fail']])test(`actual groove ${actual.toFixed(2)} mm against 0.30 mm target is ${status}`,()=>{
 const r=last(finish(ready(bias))),m=r.result.machining,q=requirement(r);near(r.snapshot.settings.machining.depth,.3);
 m.sections.forEach(s=>near(polygonDepth(s),actual));assert.equal(targetItem(r).status,status);assert.equal(m.geometricRequirementsMet,status==='pass');assert.equal(q.status,status==='pass'?'met':'unmet');near(q.checks[0].actual,actual);near(q.checks[0].actualMaximum,actual);assert.equal(q.evidence.continuousCertification,false);
});
test('perimeter axis variation and missing local grooves cannot pass from nominal depth',()=>{
 for(const tilt of [.1,2]){const r=last(finish(step(ready(),{type:'MAINT_SETUP',field:'grooveAxis',value:tilt}))),m=r.result.machining,q=requirement(r);assert.notEqual(targetItem(r).status,'pass');assert.notEqual(q.status,'met');assert.notEqual(m.geometricRequirementsMet,true);if(tilt===.1){assert.equal(q.status,'unmet');assert.ok(q.checks[0].actual<.3&&q.checks[0].actualMaximum>.3);}else{assert.ok(m.sections.some(s=>!s.groove.exists));assert.equal(q.status,'unknown');}}
});
test('actual width and axial position change wall evidence and declared requirements',()=>{
 const base=E.machiningPreview(ready()),wide=ready();wide.settings.machining.width=.8;const w=E.machiningPreview(wide);assert.equal(w.geometricRequirementsMet,false);near(M.grooveEvidence(w).width.minimum,.8);
 const moved=step(ready(),{type:'MAINT_SETUP',field:'groovePosition',value:.95}),m=E.machiningPreview(moved),a=M.grooveEvidence(base),b=M.grooveEvidence(m);assert.ok(b.available);near(b.front.minimum-a.front.minimum,.95);assert.ok(b.rearWall.minimum<a.rearWall.minimum);const q=M.grooveRequirements(m,{depth:.3,width:.6,minRearWall:.3});assert.equal(q.status,'unmet');assert.equal(q.checks.find(c=>c.key==='rearWall').status,'unmet');
});
test('SFB cutting through a groove wall remains unknown, never a false pass',()=>{
 const s=step(ready(),{type:'MAINT_SETUP',field:'sfbFLTF',value:1},{type:'MAINT_SETUP',field:'sfbFLTR',value:1});s.settings.sfb=true;s.settings.machining.sfbMode='FR';s.settings.machining.sfbFlatFront=1;s.settings.machining.sfbFlatRear=1;
 const r=last(finish(s));assert.equal(r.result.machining.geometryFits,false);assert.equal(requirement(r).status,'unknown');assert.notEqual(targetItem(r).status,'pass');
});
test('intersecting prior cuts retain removed material and invalidate nominal groove certification',()=>{
 const old=E.machiningPreview(ready(.1)),next=E.machiningPreview(ready()),frozen=JSON.stringify(old),cut=M.captureCut(old),combined=M.combineRemaining(next,[cut]);
 assert.equal(JSON.stringify(old),frozen);assert.ok(combined.residual.affectedSections>0);assert.equal(combined.geometricRequirementsMet,null);assert.equal(M.grooveRequirements(combined,{depth:.3,width:.6}).status,'unknown');assert.ok(combined.sections.some((s,i)=>s.profileArea<next.sections[i].profileArea));
});
test('later PD HEIGHT SIZ DEP WID and maintenance changes cannot rewrite finished evidence',()=>{
 let s=finish(ready(.1));const frozen=JSON.stringify(last(s));s=step(s,{type:'COVER',closed:false},{type:'CHUCK'},{type:'MOUNT'},{type:'SET',field:'pd',value:65},{type:'SET',field:'height',value:21},{type:'SET',field:'siz',value:-.1});
 s.settings.machining.depth=.2;s.settings.machining.width=.7;s=step(s,{type:'MAINT_SETUP',field:'wheelHeight',value:0});
 assert.equal(JSON.stringify(last(s)),frozen);assert.equal(targetItem(last(s)).status,'fail');near(requirement(last(s)).checks[0].actual,.4);assert.notEqual(E.machiningPreview(s).settings.depth,last(s).snapshot.settings.machining.depth);
});
test('calibrated new test blank has a new identity and passes without editing the prior failed record',()=>{
 let s=finish(ready(.1));const old=JSON.stringify(last(s)),id=last(s).workpieceId;s=step(s,{type:'COVER',closed:false},{type:'CHUCK'},{type:'MOUNT'});
 // Genuine menu adjustment, two -0.05 mm steps, against independent +0.10 rig bias.
 s=step(s,{type:'MENU'});for(let i=0;s.menuCursor!=='SFB_SETTINGS'&&i<15;i++)s=step(s,{type:'CURSOR'});s=step(s,{type:'SELECT'});for(let i=0;s.simulation.cursor!=='wheelHeight'&&i<20;i++)s=step(s,{type:'CURSOR'});assert.equal(s.simulation.cursor,'wheelHeight');s=step(s,{type:'ADJUST',direction:-1},{type:'ADJUST',direction:-1},{type:'SELECT'},{type:'MENU'},{type:'MENU'},{type:'NEW_BLANK'});near(s.maintenance.secondary.wheelHeight,-.1);
 s=finish(s);assert.notEqual(last(s).workpieceId,id);assert.equal(JSON.stringify(s.runs[0]),old);assert.equal(targetItem(last(s)).status,'pass');near(requirement(last(s)).checks[0].actual,.3);
});
test('real rule21 biased save requires consent, recomputes failure, and round-trips current frozen results',()=>{
 const file=path.join(root,'tests/fixtures/rule21-groove-bias.json'),raw=fs.readFileSync(file,'utf8');assert.equal(JSON.parse(raw).replayVersion,21);assert.throws(()=>S.import(raw),e=>e.code==='LEGACY_CONFIRMATION_REQUIRED');const c=S.import(raw,{allowLegacyReplay:true});assert.equal(c.migration.toReplay,23);assert.equal(targetItem(last(c.state)).status,'fail');near(requirement(last(c.state)).checks[0].actual,.4);assert.equal(fs.readFileSync(file,'utf8'),raw);assert.deepEqual(copy(S.import(S.export(c)).state),copy(c.state));
});
test('ADD and RETOUCH_ADD assess their actual biased cut on the same frozen workpiece',()=>{
 for(const type of ['START','RETOUCH']){
  let s=ready(.1);s.parameters.addSFB='Exec';s.settings.mode='FLAT';s=finish(s);const prior=JSON.stringify(last(s)),id=last(s).workpieceId;
  s=step(s,{type:'SET',field:'mode',value:'AUT'},{type});assert.equal(s.snapshot.operation,type==='START'?'ADD':'RETOUCH_ADD');
  for(let i=0;i<8&&s.phase!=='complete';i++)s=step(s,{type:s.phase==='running'?'FINISH':'START'});
  assert.equal(s.phase,'complete');assert.equal(last(s).workpieceId,id);assert.equal(JSON.stringify(s.runs[0]),prior);near(last(s).result.machining.sections[0].groove.depth,.4);assert.notEqual(targetItem(last(s)).status,'pass');assert.notEqual(requirement(last(s)).status,'met');
 }
});
test('size-reducing RETOUCH cannot certify a skipped groove from panel depth',()=>{
 let s=finish(ready(.1));const old=JSON.stringify(last(s));s=step(s,{type:'SET',field:'siz',value:-.1},{type:'RETOUCH'});assert.equal(s.snapshot.operation,'RETOUCH');assert.ok(s.snapshot.skippedSecondary);s=step(s,{type:'FINISH'});assert.equal(s.phase,'complete');assert.equal(JSON.stringify(s.runs[0]),old);assert.notEqual(targetItem(last(s)).status,'pass');assert.notEqual(requirement(last(s)).status,'met');
});
test('missing declared dimensions and malformed actual section evidence remain unknown',()=>{
 const model=E.machiningPreview(ready());assert.equal(M.grooveRequirements(model,{}).status,'unknown');
 for(const change of [s=>{s.groove.depth=NaN;},s=>{s.groove.exists=false;},s=>{s.profile=[];}]){const m=copy(model);change(m.sections[0]);assert.equal(M.grooveRequirements(m,{depth:.3,width:.6}).status,'unknown');}
});
test('mathematical sections outside the blank or old-lens coverage cannot certify finished cuts',()=>{
 const base=last(finish(ready()));
 for(const change of [g=>{g.coverage.covered=false;},g=>{g.coverage.boundaryUncertain=true;},g=>{g.coverage=null;},g=>{g.oldLensPoints=[{x:0,y:0}];g.fcCoverage={covered:false};}]){
  const r=copy(base);change(r.result.geometry);assert.equal(LAB.assessment.assembly(r).sectionRequirements.status,'unknown');
 }
 const snap=copy(base.snapshot);snap.caseData.lens.blankDiameter=40;const r=E.evaluate(snap);assert.equal(r.coverage.covered,false);assert.notEqual(r.items.find(i=>i.id==='section-target').status,'pass');assert.equal(LAB.assessment.assembly({snapshot:snap,result:r}).sectionRequirements.status,'unknown');
});
fs.writeFileSync(path.join(root,'test-results/groove-assessment.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(html).digest('hex'),passed:checks.length,total:14,checks},null,2));

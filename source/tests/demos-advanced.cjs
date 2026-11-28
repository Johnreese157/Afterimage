'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {LAB,root}=require('./load.cjs').load(),P=LAB.demoPlayer,S=LAB.session,E=LAB.engine,checks=[];
const json=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v)),near=(a,b,epsilon=1e-8)=>assert.ok(Math.abs(a-b)<epsilon,`${a} versus ${b}`);
const step=(c,...events)=>events.reduce((x,e)=>S.dispatch(x,e),c);
function test(name,fn){fn();checks.push(name);console.log('PASS',name);}
function through(id,index){const r=P.create(id);while(r.index<index)assert.ok(P.next(r),id+': '+r.error);return r;}
function all(id){const r=P.create(id);while(r.status!=='complete')assert.ok(P.next(r),id+': '+r.error);return r.controller.state;}
test('Advanced, process and size adjustment samples: valid topics, distinct IDs, incomplete and reachable practice starts',()=>{
 assert.equal(LAB.demos.definitions.length,35);assert.equal(new Set(LAB.demos.definitions.map(d=>d.id )).size,35);
 for(const d of LAB.demos.definitions.slice(2)){assert.ok(d.task);assert.ok(d.source);assert.ok(d.steps.length<20);assert.ok(d.topics.every(t=>LAB.demos.forTopic(t).includes(d)));const r=P.practice(d.id);assert.ok(d.check(r.controller.state).some(c=>!c.met),d.id);assert.equal(r.status,'practice');}
});
test('Height reference uses independent lower boundary, preserves position on form changes, changes on copied numbers',()=>{
 const r=through('height-reference',0),original=E.geometry(r.controller.state).inputReference;
 assert.equal(original.y,-6);P.next(r);near(E.geometry(r.controller.state).inputReference.y,original.y);
 P.next(r);assert.equal(E.geometry(r.controller.state).inputReference.y-original.y,18);
 P.next(r);const s=r.controller.state,g=E.geometry(s),low=E.lowerBoundary(g.points,g.inputReference.x,E.activeCase(s).frame.contourCurves.R);
 near(s.settings.height.R+low,12,.051);assert.notEqual(s.settings.height.R,30);P.next(r);near(signedY(r.controller.state),12,.051);
 function signedY(s){return s.settings.height.R+E.bounds(E.contour(E.activeCase(s).frame,'R')).minY;}
});
test('Changing PAS does not move the old physical cup; rotation has a geometric consequence',()=>{
 const r=through('blocking-centers',1),cup=json(r.controller.state.block);P.next(r);assert.deepEqual(json(r.controller.state.block),cup);
 assert.ok(E.geometry(r.controller.state).positionErrorMagnitude>5);P.next(r);near(E.geometry(r.controller.state).positionErrorMagnitude,0);
 near(E.geometry(r.controller.state).cupCenter.x,0);near(E.geometry(r.controller.state).cupCenter.y,0);
 P.next(r);const expected=2*Math.hypot(4,4)*Math.sin(5*Math.PI/180);near(E.geometry(r.controller.state).positionErrorMagnitude,expected);
});
test('Coverage independently checks every contour vertex and rejects the tempting PD shortcut',()=>{
 const r=through('blank-coverage',0),s=r.controller.state,g=E.geometry(s);
 assert.ok(g.bounds.a<g.blankDiameter);const max=Math.max(...g.outputPoints.map(p=>Math.hypot(p.x-g.blankCenter.x,p.y-g.blankCenter.y)));
 assert.ok(max>g.blankDiameter/2);near(g.coverage.requiredDiameter,max*2);
 P.next(r);P.next(r);assert.ok(E.geometry(r.controller.state).coverage.covered);assert.equal(r.controller.state.caseData.truth.monoPD.R,27);
 assert.equal(r.controller.state.settings.monoPD.R,40);P.next(r);assert.equal(E.geometry(r.controller.state).coverage.covered,false);
});
test('GUI cannot bypass confirmation with FINISH or a large clock delta; START preserves snapshot identity',()=>{
 const r=through('gui-confirm',3),s=r.controller.state;
 for(const event of [{type:'FINISH'},{type:'TICK',delta:1}]){const c=S.dispatch(r.controller,event);assert.equal(c.state.phase,'awaiting');assert.equal(c.state.workflow.step,'SIMULATION');assert.equal(c.state.runs.length,0);}
 const c=S.dispatch(r.controller,{type:'START'});assert.equal(c.state.phase,'running');assert.equal(c.state.snapshot.workpieceId,s.snapshot.workpieceId);
 assert.equal(all('gui-confirm').completed.R.snapshot.settings.machining.pnt,0);
});
test('Groove width reduces both walls, PNT trades front for rear, and risky preview never removes stock',()=>{
 const r=through('groove-walls',2),before=E.machiningPreview(r.controller.state),history=json(r.controller.state.workpieces.R.materialHistory);
 P.next(r);let after=E.machiningPreview(r.controller.state);for(let i=0;i<before.sections.length;i++){near(after.sections[i].groove.frontWall,before.sections[i].groove.frontWall-.2);near(after.sections[i].groove.rearWall,before.sections[i].groove.rearWall-.2);}
 P.next(r);const deep=E.machiningPreview(r.controller.state);P.next(r);const shifted=E.machiningPreview(r.controller.state);
 for(let i=0;i<deep.sections.length;i++){near(shifted.sections[i].groove.frontWall,deep.sections[i].groove.frontWall+.4);near(shifted.sections[i].groove.rearWall,deep.sections[i].groove.rearWall-.4);}
 P.next(r);assert.ok(E.machiningPreview(r.controller.state).minGrooveWall<0);assert.deepEqual(json(r.controller.state.workpieces.R.materialHistory),history);
 const final=all('groove-walls');assert.ok(E.machiningPreview(final.completed.R.snapshot).sections.every(q=>q.groove.frontWall>0&&q.groove.rearWall>0));
});
test('RETOUCH rejects material growth and independently verifies radial reduction with unchanged cup and prescription',()=>{
 const r=through('size-retouch',3),first=json(r.controller.state.runs[0]);P.next(r);assert.deepEqual(json(r.controller.state.runs[0]),first);assert.equal(r.controller.state.runs.length,1);
 const s=all('size-retouch'),a=s.runs[0],b=s.runs[1];assert.ok(a.workpieceId);assert.equal(a.workpieceId,b.workpieceId);assert.equal(b.snapshot.previousRunId,a.runId);
 assert.deepEqual(json(a.snapshot.block),json(b.snapshot.block));assert.deepEqual(json(a.snapshot.caseData.lens.prescription),json(b.snapshot.caseData.lens.prescription));
 const ga=E.geometry(a.snapshot),gb=E.geometry(b.snapshot);for(let i=0;i<ga.outputPoints.length;i++)near(Math.hypot(ga.outputPoints[i].x,ga.outputPoints[i].y)-Math.hypot(gb.outputPoints[i].x,gb.outputPoints[i].y),.2);
});
test('MEM Exec and None have different recall boundaries; initial display stores no numbers',()=>{
 const r=through('memory-display',1);let c=step(r.controller,{type:'MENU'},{type:'MENU'});
 for(let i=0;c.state.paramCursor!=='LAYOUT_MEMORY'&&i<30;i++)c=S.dispatch(c,{type:'CURSOR',direction:1});
 c=step(c,{type:'ADJUST',direction:1},{type:'MENU'},{type:'SET',field:'pd',value:66},{type:'SET',field:'fpd',value:80},{type:'DATA_SET',holdMs:1000});
 assert.equal(c.state.parameters.layoutMemory,'None');assert.equal(c.state.settings.pd,66);assert.equal(c.state.settings.fpd,68);
 const s=all('memory-display');assert.equal(s.memory[1].settings.pd,63);assert.ok(!('pd' in s.initialDisplay));assert.ok(!('fpd' in s.initialDisplay));assert.equal(s.settings.pd,s.parameters.initialPD);assert.notEqual(s.settings.pd,63);
});
test('LENS hold threshold, single signal, non-glass and BF restrictions remain distinct',()=>{
 const c=through('lens-soft',1).controller,a=S.dispatch(c,{type:'MATERIAL',holdMs:999}),b=S.dispatch(c,{type:'MATERIAL',holdMs:1000});
 assert.equal(a.state.settings.material,'ACR');assert.equal(a.state.settings.soft,false);assert.equal(b.state.settings.material,'GLS');assert.equal(b.state.settings.soft,true);assert.equal(b.state.feedback.sound,'single-short');
 const bf=step(c,{type:'SET',field:'layout',value:'BF'},{type:'MATERIAL',holdMs:5000});assert.equal(bf.state.settings.soft,false);assert.equal(bf.state.settings.material,'GLS');
 const non=S.dispatch(P.create('lens-soft').controller,{type:'MATERIAL',holdMs:1000});assert.equal(non.state.settings.soft,false);
});
test('Safety: opening a running cover does not stop the motor; safe sequence STOP then open blocks resume',()=>{
 const c=through('cover-safety',3).controller,opened=S.dispatch(c,{type:'COVER',closed:false});assert.equal(opened.state.phase,'running');
 const stopped=step(c,{type:'STOP'},{type:'COVER',closed:false},{type:'START'});assert.equal(stopped.state.phase,'stopped');assert.equal(stopped.state.coverClosed,false);
 const final=all('cover-safety');assert.equal(final.phase,'stopped');assert.equal(final.coverClosed,true);
});
test('All new sample sessions replay exactly and never alter an independent original',()=>{
 const original=S.create('asymmetric-pd','independent'),backup=S.export(original);
 for(const d of LAB.demos.definitions.slice(2)){const r=P.create(d.id);while(r.status!=='complete')assert.ok(P.next(r),d.id+': '+r.error);const text=S.export(r.controller),restored=S.import(text);assert.deepEqual(json(restored.state),json(r.controller.state));assert.equal(S.export(original),backup);}
});
const file=path.join(root,'release/FE-100-LAB-v1.0.0.html');fs.writeFileSync(path.join(root,'test-results/demos-advanced.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),passed:checks.length,total:checks.length,checks},null,2));

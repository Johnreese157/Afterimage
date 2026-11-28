const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {load,render,root}=require('./load.cjs');
const lab=load(),{LAB}=lab,E=LAB.engine,S=LAB.session,results=[];
const copyPairs=new Map(JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/rebrand-data-copy.json'),'utf8')).map(e=>[e.current,e.old]));
const originalCopy=value=>typeof value==='string'?(copyPairs.get(value)??value):Array.isArray(value)?value.map(originalCopy):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([k,v])=>[k,originalCopy(v)])):value;
function test(name,f){try{f();results.push({name,passed:true});console.log('PASS',name);}catch(e){results.push({name,passed:false,error:e.stack});console.error('FAIL',name,e.message);}}
function step(s,...events){for(const e of events)s=E.dispatch(s,e);return s;}
function param(s,id){s=step(s,{type:'MENU'},{type:'MENU'});for(let i=0;s.paramCursor!==id&&i<30;i++)s=step(s,{type:'CURSOR',direction:1});return step(s,{type:'ADJUST',direction:1},{type:'MENU'});}
function prepare(id='first-night',tilt=false){let s=E.initial(id);if(tilt)s=param(s,'TILT');return step(s,{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA'},{type:'BLOCK',mode:s.settings.layout},{type:'MOUNT'},{type:'CHUCK'},{type:'COVER',closed:true},{type:'START'});}
function cursor(s,id){for(let i=0;s.simulation.cursor!==id&&i<10;i++)s=step(s,{type:'CURSOR',direction:1});assert.equal(s.simulation.cursor,id);return s;}
const close=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
const clean=x=>JSON.parse(JSON.stringify(x));
let tiltState;
test('manual 4-30: TILT four stops in order after setting a distinct base',()=>{
 let s=step(prepare('guided-bevel',true),{type:'TICK',delta:.25});assert.equal(s.phase,'awaiting');
 s=step(s,{type:'ADJUST',direction:1},{type:'SECTION_TICK',delta:1.2},{type:'ADJUST',direction:1});
 const base=s.simulation.angle;s=cursor(s,'TILT');s=step(s,{type:'SELECT'});close(s.settings.machining.tiltBaseAngle,base);close(s.simulation.angle,(base+180)%360);
 s=step(s,{type:'SET_SECTION',field:'TILT',value:1});s=cursor(s,'NONE');
 const m=E.machiningPreview(s),angle=i=>{const p=m.sections[i].outlinePoint||m.sections[i].point;return(Math.atan2(p.y,p.x)*180/Math.PI+360)%360;};
 const actual=[];for(let i=0;i<4;i++){s=step(s,{type:'SELECT'});actual.push(s.simulation.angle);}
 [angle(m.thinIndex),angle(m.thickIndex),base,(base+180)%360].forEach((v,i)=>close(actual[i],v));tiltState=s;
});
test('manual 4-29: SELECT clears nonzero TILT before moving its base',()=>{
 let s=cursor(tiltState,'TILT'),base=s.settings.machining.tiltBaseAngle,angle=s.simulation.angle;
 s=step(s,{type:'SELECT'});assert.equal(s.settings.machining.tilt,0);close(s.settings.machining.tiltBaseAngle,base);close(s.simulation.angle,angle);
 s=step(s,{type:'SELECT'});close(s.settings.machining.tiltBaseAngle,angle);close(s.simulation.angle,(angle+180)%360);
});
test('manual 4-25: ordinary GUI still alternates thin/thick',()=>{
 let s=step(prepare('guided-bevel'),{type:'TICK',delta:.25}),m=E.machiningPreview(s);
 s=step(s,{type:'SELECT'});assert.equal(s.simulation.index,m.thickIndex);s=step(s,{type:'SELECT'});assert.equal(s.simulation.index,m.thinIndex);
});
test('manual 4-23: automatic section changes and STOP holds it',()=>{
 let s=step(prepare(),{type:'TICK',delta:.25}),angle=s.simulation.angle,index=s.simulation.index;
 assert.equal(s.screen,'BEVEL');s=step(s,{type:'TICK',delta:.1});assert.notEqual(s.simulation.angle,angle);assert.notEqual(s.simulation.index,index);
 s=step(s,{type:'STOP'});const before=clean(s.simulation);s=step(s,{type:'TICK',delta:.1},{type:'SECTION_TICK',delta:1});assert.deepEqual(clean(s.simulation),before);
 s=step(s,{type:'START'},{type:'TICK',delta:.1});assert.notEqual(s.simulation.angle,before.angle);
});
test('manual 4-31: partial loss does not trigger the ALL-off-edge gate',()=>{
 let s=step(prepare('guided-bevel',true),{type:'TICK',delta:.25},{type:'SET_SECTION',field:'PNT',value:1.5});
 const m=E.machiningPreview(s),outside=m.sections.filter(q=>q.apex<q.front-1e-8||q.apex>q.back+1e-8).length;
 assert.ok(outside>0&&outside<m.sections.length);s=step(s,{type:'START'});assert.equal(s.phase,'running');assert.ok(!s.workflow.offEdgeAcknowledged);
});
test('manual 4-31: ALL loss emits double signal, scans, then second START continues',()=>{
 let s=step(prepare('guided-bevel',true),{type:'TICK',delta:.25},{type:'SET_SECTION',field:'PNT',value:15});
 assert.equal(E.bevelEdgeStatus(E.machiningPreview(s)),'all-outside');s=step(s,{type:'START'});assert.equal(s.phase,'awaiting');assert.equal(s.feedback.sound,'double-short');assert.equal(s.simulation.rotation,1);
 const angle=s.simulation.angle;s=step(s,{type:'SECTION_TICK',delta:1});close(s.simulation.angle,(angle+30)%360);s=step(s,{type:'START'});assert.equal(s.phase,'running');assert.equal(s.simulation.rotation,0);
});
test('editing settings invalidates prior off-edge acknowledgement',()=>{
 let s=step(prepare('guided-bevel',true),{type:'TICK',delta:.25},{type:'SET_SECTION',field:'PNT',value:15},{type:'START'},{type:'SET_SECTION',field:'PNT',value:14.9},{type:'START'});assert.equal(s.phase,'awaiting');assert.equal(s.feedback.sound,'double-short');
});
test('geometric boundary tolerance and empty/invalid sections',()=>{
 assert.equal(E.bevelEdgeStatus({kind:'bevel',sections:[{front:0,back:2,apex:0},{front:0,back:2,apex:2}]}),'inside');
 assert.equal(E.bevelEdgeStatus({kind:'bevel',sections:[]}), 'not-applicable');
 assert.equal(E.bevelEdgeStatus({kind:'bevel',sections:[{front:0,back:2,apex:NaN}]}),'unknown');
});
test('initial process counter starts at Glass with six digits and PCS',()=>{
 const s=step(E.initial(),{type:'MENU'},{type:'SELECT'});assert.equal(s.screen,'COUNTER');assert.equal(s.counterCursor,'GLS');const svg=render(lab,s).html;assert.match(svg,/Glass/);assert.match(svg,/Plastic/);assert.match(svg,/000000 PCS/);assert.doesNotMatch(svg,/非真实|未模拟/);
});
test('parameter formatting is defined independently of adjustment range',()=>{
 assert.equal(LAB.lcd.parameterText({id:'SIZE_PLA_MTL'},0),'0.00');assert.equal(LAB.lcd.parameterText({id:'INITIAL_FPD'},70),'70.00');assert.equal(LAB.lcd.parameterText({id:'LAYOUT_PRESET'},2),'2.0');
});
test('source-specific feedback: POL does not change machine settings or invent device text',()=>{
 const s=E.initial(),t=step(s,{type:'POL'});assert.deepEqual(clean(t.settings),clean(s.settings));assert.equal(t.feedback.kind,'teaching');assert.equal(t.feedback.text,'Type PC 兼容配置不支持抛光，抛光状态保持关闭。');
});
test('photo layout cursor reverses label only, not colon or value',()=>{
 let s=step(E.initial(),{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA'});s.settings.heightForm='PD';s.cursor='HEIGHT';const svg=render(lab,s).html;
 assert.match(svg,/class="lcd-inverse">PD↕<\/text><text[^>]*>:<\/text>/);assert.doesNotMatch(svg,/lcd-top|lcd-scope-note/);
});
test('TILT base marker and signed numeric display are present',()=>{
 const out=render(lab,tiltState).html;assert.match(out,/data-lcd-mark="tilt-base"/);assert.match(out,/>\+1\.0<\/text>/);
});
test('84 mm contour and all markers fit the common viewport',()=>{
 const points=[{x:-42,y:-10},{x:42,y:-10},{x:42,y:10},{x:-42,y:10}];
 for(const height of [145,155]){const view=LAB.lcd.viewport(points,[],height);for(const p of points){const q=view.map(p);assert.ok(q.x>=12&&q.x<=188&&q.y>=12&&q.y<=height-12);}close(Math.abs(view.map(points[1]).x-view.map(points[0]).x)/84,view.scale);}
 const spec=clean(LAB.workorders.defaults());spec.frame={type:'MTL',dbl:10,contours:{R:points,L:points}};spec.lens.blankDiameter={R:90,L:90};spec.placement={monoPD:{R:47,L:47},height:{R:0,L:0},heightReference:'center'};
 let s=step(E.initial(LAB.workorders.create(spec)),{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA'},{type:'SET',field:'monoPD',eye:'R',value:47},{type:'SET',field:'monoPD',eye:'L',value:47},{type:'SET',field:'pd',value:94});
 for(const siz of [0,9.95,-9.95]){s=step(s,{type:'SET',field:'siz',value:siz});const g=E.geometry(s);assert.equal(g.valid,true);const svg=render(lab,s).simulationOutline(g,E.machiningPreview(s));assert.doesNotMatch(svg,/M 205|L -5/);for(const m of svg.matchAll(/<rect x="([^"]+)" y="([^"]+)"/g)){assert.ok(+m[1]>=8&&+m[1]<=188);assert.ok(+m[2]>=8&&+m[2]<=147);}}
});
test('PAS up direction follows cup/boxing center, ACT follows input reference',()=>{
 for(const mode of ['PAS','ACT']){let s=step(E.initial(),{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA'},{type:'SET',field:'layout',value:mode});const g=E.geometry(s);const svg=render(lab,s).html;assert.match(svg,new RegExp('data-cup-x="'+g.cupCenter.x+'"'));if(mode==='PAS'){close(g.cupCenter.x,0);close(g.cupCenter.y,0);}else{close(g.cupCenter.x,g.inputReference.x);close(g.cupCenter.y,g.inputReference.y);}}
});
test('all supported layout/height/eye combinations generate finite smooth LCD',()=>{
 for(const eye of ['R','L'])for(const mode of ['ACT','PAS','BF'])for(const form of ['CENTER','PD','BT']){
  let s=step(E.initial(),{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA'},{type:'EYE',eye},{type:'SET',field:'layout',value:mode},{type:'SET',field:'heightForm',value:form});const svg=render(lab,s).html;assert.doesNotMatch(svg,/NaN|Infinity|undefined/);assert.match(svg,/viewBox="0 0 640 360"/);assert.match(svg,/ Q /);
 }
});
test('manual PD vs BT height uses different lower references on an asymmetric contour',()=>{
 const points=[{x:-20,y:-10},{x:20,y:-20},{x:20,y:20},{x:-20,y:20}];close(E.lowerBoundary(points,0),-15);assert.equal(E.bounds(points).minY,-20);
});
test('asymmetric monocular PD preserves separate eye inputs and case truth',()=>{
 let s=E.initial(),truth=clean(s.caseData.truth);s=step(s,{type:'SET',field:'pdForm',value:'MONO'},{type:'SET',field:'monoPD',eye:'R',value:30},{type:'SET',field:'monoPD',eye:'L',value:33});assert.equal(s.settings.monoPD.R,30);assert.equal(s.settings.monoPD.L,33);assert.deepEqual(clean(s.caseData.truth),truth);
});
test('parameter clamp and step, disabled POL and unsupported glass grooving',()=>{
 let s=E.initial();s=step(s,{type:'SET',field:'siz',value:99});assert.equal(s.settings.siz,9.95);s.cursor='SIZ';s=step(s,{type:'ADJUST',direction:-1});close(s.settings.siz,9.9);
 assert.equal(E.support({...s.settings,material:'GLS',frame:'NYL',mode:'GUI'}).allowed,false);
});
test('skip, fine ticks and coarse ticks yield identical automatic results',()=>{
 function run(ds){let s=prepare();for(const d of ds)s=step(s,d==='finish'?{type:'FINISH'}:{type:'TICK',delta:d});assert.equal(s.phase,'complete');return clean(s.result);}
 assert.deepEqual(run(['finish']),run(Array(100).fill(.01)));assert.deepEqual(run(['finish']),run([.25,.25,.25,.25]));
 assert.deepEqual(run(['finish']),run(Array(10).fill(.1)));
 let almost=step(prepare(),{type:'TICK',delta:1-1e-12});assert.equal(almost.phase,'running');assert.ok(almost.progress<1);
 let c=S.create('first-night');for(const e of [{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA'},{type:'BLOCK',mode:'ACT'},{type:'MOUNT'},{type:'CHUCK'},{type:'COVER',closed:true},{type:'START'}])c=S.dispatch(c,e);
 for(let i=0;i<9;i++)c=S.dispatch(c,{type:'TICK',delta:.1});assert.equal(c.state.phase,'running');
 c=S.dispatch(c,{type:'STOP'});const saved=S.export(c),restored=S.import(saved);
 assert.equal(restored.state.phase,'stopped');assert.equal(restored.state.progress,c.state.progress);
 const finish=x=>S.dispatch(S.dispatch(x,{type:'START'}),{type:'TICK',delta:.1});
 const direct=finish(c),resumed=finish(restored);assert.equal(direct.state.phase,'complete');assert.equal(resumed.state.phase,'complete');
 assert.equal(direct.state.progress,1);assert.deepEqual(clean(direct.state.result),clean(resumed.state.result));
 assert.deepEqual(clean(S.import(S.export(direct)).state),clean(direct.state));
});
test('reset discards transient display state and reproduces original start',()=>{
 const s=step(tiltState,{type:'RESET'});assert.equal(s.phase,'idle');assert.equal(s.simulation.rotation,0);assert.equal(s.simulation.index,0);assert.equal(s.counterCursor,'GLS');assert.deepEqual(clean(s),clean(E.initial(s.caseId)));
});
test('new replay round-trip and explicit v0.6 migration',()=>{
 let c=S.create('first-night');c=S.dispatch(c,{type:'TRACE',source:'FRAME',side:'BOTH'});c=S.dispatch(c,{type:'DATA'});const json=S.export(c);assert.equal(JSON.parse(json).replayVersion,LAB.identity.replayVersion);assert.deepEqual(clean(S.import(json).state),clean(c.state));
 const old=load(path.join(root,'baseline','LE-9000-LAB-v0.6.0.html'));let legacy=old.LAB.session.create('first-night');legacy=old.LAB.session.dispatch(legacy,{type:'TRACE',source:'FRAME',side:'BOTH'});const data=old.LAB.session.export(legacy);assert.throws(()=>S.import(data),/新版规则重放/);const next=S.import(data,{allowLegacyReplay:true});assert.equal(next.migration.fromReplay,7);assert.equal(next.migration.toReplay,23);
});
test('all built-in cases retain their v0.6 data and geometry before machining',()=>{
 const old=load(path.join(root,'baseline','LE-9000-LAB-v0.6.0.html'));
 // Lessons and source metadata intentionally grow; physical case data must not.
 const physical=d=>Object.fromEntries(Object.entries(clean(d)).filter(([key])=>!['topics','sources'].includes(key)));
 const actual=physical(LAB.data),referenceData=physical(old.LAB.data);
 // Explicitly reviewed branding and teaching-copy edits. Every other field,
 // including all numeric/model data, still compares with the immutable baseline.
 for(const edit of JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/rebrand-data-copy.json'),'utf8'))){
  const keys=edit.path.split('.'),key=keys.pop(),a=keys.reduce((o,k)=>o[k],actual),b=keys.reduce((o,k)=>o[k],referenceData);
  assert.equal(a[key],edit.current,edit.path+' reviewed copy');assert.equal(b[key],edit.old,edit.path+' original copy');a[key]=edit.old;
 }
 assert.deepEqual(actual,referenceData);
 for(const [id,reference] of Object.entries(old.LAB.data.sources)){
  // Removed manufacturer-manual metadata keeps stable internal IDs, but must
  // not retain page claims or links in the current fictional-device product.
  if(['manual','capabilities','configuration','panel','eyePoint','soft','retouch','frameChanging','mirror','initialDisplay','operatorParameters','halfeye','frameCurve','memory','wheels','glassSafety','tracing','layout','pntSize','bifocal','progressive','blocking','process','sections','exLens','grooving','sfb','limits','safety','sizeMaintenance','bevelMaintenance','maintenanceCalibration','wheelMaintenance'].includes(id))assert.deepEqual(clean(LAB.data.sources[id]),{id,title:'',section:'',kind:'teaching'});
  else if(id==='ophthalmicOptics')assert.deepEqual(clean(LAB.data.sources[id]),{...clean(reference),printedPages:'§5.5 p34；§8.3 pp54–55；§9.2 pp62–66',section:'Meister／Sheedy，第六次印刷2008：球柱镜功率、轴位、Prentice关系及近似限制、单眼PD与boxing；二维矩阵推广为本项目推导。https://opticampus.opti.vision/files/introduction_to_ophthalmic_optics.pdf'});
  else if(id==='practice')assert.deepEqual(clean(LAB.data.sources[id]),{...clean(reference),kind:'engineering',section:'src/practice.js 与 src/diagrams.js：练习引导、基于加工快照的复盘、同病例同眼对照与只读图解试验；属于学习工具'});
  else assert.deepEqual(clean(LAB.data.sources[id]),clean(reference));
 }
 // Geometry includes a copy of the case's human-readable provenance. Permit
 // only the exact reviewed text pairs; all numerical geometry stays identical.
 for(const c of LAB.data.cases){const a=E.geometry(E.initial(c.id)),b=old.LAB.engine.geometry(old.LAB.engine.initial(c.id));assert.deepEqual(originalCopy(clean(a)),clean(b),c.id);}
});
test('each built-in case still reaches a supported completion or explicit model boundary',()=>{
 for(const c of LAB.data.cases){
  let s=prepare(c.id);
  for(let i=0;i<8&&['running','awaiting'].includes(s.phase);i++){
   if(s.workflow.step==='SIZE_WARNING'){
    // Rule 19: a measured missing region is a recoverable warning, not a finished lens.
    assert.equal(E.geometry(s.snapshot).coverage.covered,false);
    assert.equal(s.runs.length,0);assert.match(s.feedback.text,/STOP/);
    s=step(s,{type:'STOP'});break;
   }
   s=step(s,{type:s.phase==='running'?'FINISH':'START'});
  }
  assert.ok(!['running','awaiting'].includes(s.phase),c.id+' stuck');
  if(s.phase!=='complete')assert.ok(s.feedback.text.length>0,c.id+' missing explanation');
 }
});
test('v0.6 custom workorder replay is allowed only through explicit migration',()=>{
 const old=load(path.join(root,'baseline','LE-9000-LAB-v0.6.0.html'));let c=old.LAB.session.createCustom(old.LAB.workorders.defaults(),'explore');c=old.LAB.session.dispatch(c,{type:'TRACE_SETUP',scaleX:1.001});const json=old.LAB.session.export(c);assert.throws(()=>S.import(json),/新版规则重放/);const restored=S.import(json,{allowLegacyReplay:true});assert.equal(restored.state.caseData.custom,true);close(restored.state.traceSetup.scaleX,1.001);
});
test('full warning scan and coarse/fine section ticks preserve identical geometry',()=>{
 let s=step(prepare('guided-bevel',true),{type:'TICK',delta:.25},{type:'SET_SECTION',field:'PNT',value:15},{type:'START'}),c={...S.create('guided-bevel'),state:s};
 const before=clean(s.snapshot);let a=S.dispatch(c,{type:'SECTION_TICK',delta:13}),b=c;for(let i=0;i<130;i++)b=S.dispatch(b,{type:'SECTION_TICK',delta:.1});close(a.state.simulation.angle,b.state.simulation.angle,1e-6);assert.deepEqual(clean(a.state.snapshot),before);assert.deepEqual(clean(b.state.snapshot),before);
});
test('double beep is a one-action signal, not a repeated notification',()=>{
 let s=step(prepare('guided-bevel',true),{type:'TICK',delta:.25},{type:'SET_SECTION',field:'PNT',value:15},{type:'START'});assert.equal(s.feedback.sound,'double-short');s=step(s,{type:'CURSOR',direction:1});assert.equal(s.feedback.sound,undefined);
});
test('unchanged calculation modules retain code and extended workorders preserve baseline outputs',()=>{
 const base=fs.readFileSync(path.join(root,'baseline','LE-9000-LAB-v0.6.0.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
 // Remove only the explicitly namespaced editorial blocks added for human
 // review. Preserve all executable code and every pre-existing source comment.
 const removeAuditComments=text=>text.replace(/^[ \t]*\/\* @audit\r?\n[\s\S]*?^[ \t]*\*\/\r?\n/gm,'').replace(/^[ \t]*\/\/ #(?:end)?region AUDIT:[^\r\n]*\r?\n/gm,'');
 // Machining now accepts independent bevel compensation; its zero-offset
 // physical output is compared with the actual baseline in bevel-adjustment.cjs.
 // Assessment adds read-only evidence; existing outputs are compared against
 // the actual baseline in geometry-evidence.cjs, not byte equality.
 // The authorised manufacturer rename changes this comment only. Do not
 // normalise executable code or arbitrary comments in the baseline comparison.
 const curves=removeAuditComments(fs.readFileSync(path.join(root,'src','curves.js'),'utf8')).replace('/* Fictional teaching-contour reconstruction, not a IRIS PRECISION tracing algorithm.','/* Fictional teaching-contour reconstruction, not a NIDEK tracing algorithm.');
 assert.ok(base.includes(curves),'curves code changed');
 // Practice now distinguishes a blocking service timeout from ordinary STOP.
 // Compare every exported read-only operation against the actual archived
 // implementation, installed with the current engine and current run format.
 const practiceExport=base.indexOf('LAB.practice={'),practiceStart=base.lastIndexOf('(function (global) {',practiceExport),practiceClose="})(typeof globalThis!=='undefined'?globalThis:this);",practiceEnd=base.indexOf(practiceClose,practiceExport);
 assert.ok(practiceExport>=0&&practiceStart>=0&&practiceEnd>practiceExport,'archived practice module must be found');
 const practiceCompatibility=load();require('node:vm').runInContext(base.slice(practiceStart,practiceEnd+practiceClose.length),practiceCompatibility.context);
 const archivedPractice=practiceCompatibility.LAB.practice,currentPractice=LAB.practice;
 // Readiness and procedure are explicit read-only additions; the original
 // guide/review/compare contracts below still match the archived implementation.
 assert.deepEqual(Object.keys(currentPractice).sort(),[...Object.keys(archivedPractice),'readiness','procedure'].sort());
 // Only PNT's presentation labels changed. Keep the complete historical
 // report, numeric values, decisions, event references and state comparison.
 function expectedReview(state,id){
  const report=clean(archivedPractice.review(state,id));
  if(report.available){
   const run=state.runs.find(r=>r.runId===report.runId),kind=run.result.machining?.kind;
   for(const p of report.dimensions.find(d=>d.id==='section')?.parameters||[])if(p.label==='PNT')p.label=kind==='groove'?'{{groove.PNT}}':kind==='bevel'?'{{profile.PNT}}':'{{section.PNT}}';
  }
  if(report.available)for(const d of report.dimensions)if(d.details)d.details=d.details.map(t=>t==='关闭 Half eye check 只抑制提示，不会改变实物夹具。原厂完整加工范围及三维碰撞未验证。'?'关闭半眼检查只会隐藏提示，不会改变实际夹具；本模型未验证完整的三维碰撞范围。':t);
  return report;
 }
 function expectedComparison(state,a,b){
  const report=clean(archivedPractice.compareRuns(state,a,b));
  for(const row of report.inputs||[])if(row.key==='machining.pnt'&&row.label==='PNT')row.label='{{section.PNT}}';
  return report;
 }
 function comparePractice(state,label){
  const before=clean(state);
  const procedure=currentPractice.procedure(state);
  assert.deepEqual(clean(procedure.flow),clean(currentPractice.readiness(state)),label+' shared readiness');
  assert.ok(Object.isFrozen(procedure)&&Object.isFrozen(procedure.flow),label+' immutable procedure');
  // A finished, removed lens still belongs at inspection. The old guide used
  // phase alone and incorrectly returned to mounting after removal.
  const run=state.completed?.[state.eye],piece=state.workpieces?.[state.eye];
  const finished=!['running','awaiting','stopped'].includes(state.phase)&&run?.result?.complete&&piece?.status==='processed'&&run.workpieceId===piece.id;
  assert.deepEqual(clean(currentPractice.guide(state)),clean(archivedPractice.guide(finished?{...state,phase:'complete'}:state)),label+' guide');
  for(const id of [undefined,'missing-run',...state.runs.map(r=>r.runId)])assert.deepEqual(clean(currentPractice.review(state,id)),expectedReview(state,id),label+' review '+id);
  const ids=state.runs.map(r=>r.runId);
  for(const [a,b]of [[undefined,undefined],['missing-run',ids[0]],[ids[0],ids[0]],[ids[0],ids.at(-1)],[ids.at(-1),ids[0]]]){
   const actual=clean(currentPractice.compareRuns(state,a,b)),legacy=expectedComparison(state,a,b);
   if(actual.available&&legacy.available){
    // Keep every legacy field and numeric assertion. New calibration inputs and
    // output metrics extend the contract; they have independent source checks below.
    const extraInputs=actual.inputs.filter(r=>!legacy.inputs.some(x=>x.key===r.key));
    const extraOutputs=actual.outputs.filter(r=>!legacy.outputs.some(x=>x.key===r.key));
    const before=state.runs.find(r=>r.runId===actual.first.runId),after=state.runs.find(r=>r.runId===actual.second.runId);
    const lookup=(run,key)=>key.startsWith('sizeAdjustment.')?run.snapshot.sizeAdjustment.values[key.slice(15)]:key==='bevelAdjustment'?run.snapshot.bevelAdjustment.value:undefined;
    for(const row of extraInputs){
     assert.notDeepEqual(row.first,row.second,label+' new input is a real difference');
     if(row.key.startsWith('sizeAdjustment.')||row.key==='bevelAdjustment'){assert.deepEqual(row.first,lookup(before,row.key));assert.deepEqual(row.second,lookup(after,row.key));}
    }
    for(const row of extraOutputs){assert.ok(Number.isFinite(row.first)||row.first===null);assert.ok(Number.isFinite(row.second)||row.second===null);assert.equal(row.delta,row.first===null||row.second===null?null:row.second-row.first);}
    const projected={...actual,inputs:actual.inputs.filter(r=>legacy.inputs.some(x=>x.key===r.key)),outputs:actual.outputs.filter(r=>legacy.outputs.some(x=>x.key===r.key))};
    if(extraInputs.length){
     const changed=actual.inputs.filter(r=>!['operation','executedStages'].includes(r.key)).length;
     assert.equal(actual.attribution.kind,changed>1?'multiple-changes':actual.stock.historyChanged?'stock-history-changed':'single-recorded-change');
     projected.attribution=legacy.attribution;
    }
    assert.deepEqual(projected,legacy,label+' legacy comparison fields '+a+'/'+b);
   }else assert.deepEqual(actual,legacy,label+' unavailable comparison '+a+'/'+b);
  }
  assert.deepEqual(clean(state),before,label+' read-only');
 }
 for(const c of LAB.data.cases){
  comparePractice(E.initial(c.id),c.id+' initial');let s=prepare(c.id);comparePractice(s,c.id+' start');
  if(s.phase==='running'){comparePractice(step(s,{type:'STOP'}),c.id+' ordinary stop');s=step(s,{type:'FINISH'});}
  for(let i=0;i<8&&['running','awaiting'].includes(s.phase);i++){
   comparePractice(s,c.id+' confirmation '+i);
   if(s.workflow?.step==='SIZE_WARNING'){s=step(s,{type:'STOP'});break;}
   s=step(s,{type:s.phase==='running'?'FINISH':'START'});
  }
  comparePractice(s,c.id+' endpoint');
 }
 for(const id of ['size-retouch','size-adjustment']){
  const demo=LAB.demoPlayer.create(id);for(let i=0;demo.status!=='complete'&&i<20;i++)assert.ok(LAB.demoPlayer.next(demo),demo.error);
  assert.equal(demo.status,'complete');assert.equal(demo.controller.state.runs.length,2);
  for(const practiceMode of ['guided','independent','explore'])comparePractice({...demo.controller.state,practiceMode},id+' '+practiceMode);
  comparePractice({...demo.controller.state,history:demo.controller.state.history.slice(-1)},id+' truncated history');
 }
 let timeout=step(E.initial(),{type:'SERVICE_SETUP',tank:0,wheel:0,fault:'FINISH'},{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA'},{type:'BLOCK',mode:'ACT'},{type:'MOUNT'},{type:'CHUCK'},{type:'COVER',closed:true},{type:'START'},{type:'FINISH'});
 assert.equal(timeout.phase,'stopped');assert.equal(timeout.service.timeout,true);
 const priorGuide=archivedPractice.guide(timeout),timeoutGuide=currentPractice.guide(timeout),timeoutBefore=clean(timeout);
 assert.equal(priorGuide.id,'resume');assert.equal(timeoutGuide.id,'service-timeout');assert.match(timeoutGuide.summary,/START 不能继续/);assert.match(timeoutGuide.actions[0].detail,/结束本次试片.*取片修整.*新片/);
 for(const key of ['conditions','mode','answerFree'])assert.deepEqual(clean(timeoutGuide[key]),clean(priorGuide[key]),'timeout preserves '+key);
 assert.deepEqual(clean(currentPractice.review(timeout)),clean(archivedPractice.review(timeout)));assert.deepEqual(clean(currentPractice.compareRuns(timeout)),clean(archivedPractice.compareRuns(timeout)));assert.deepEqual(clean(timeout),timeoutBefore);
 // Diagrams now has new presentation/controls. Preserve its numerical contract
 // against the archived pre-change diagram implementation with the same current
 // engine (v0.6 predates legitimate machining calibration extensions).
 const diagramCompatibility=load();
 require('node:vm').runInContext(fs.readFileSync(path.join(root,'tests/fixtures/diagrams-before-readability.js'),'utf8'),diagramCompatibility.context);
 const oldDiagrams=diagramCompatibility.LAB.diagrams;
 const diagramState=E.initial();
 for(const topic of ['pd','height','blocking','section']){
  assert.deepEqual(clean(LAB.diagrams.model(diagramState,{topic})),clean(oldDiagrams.model(diagramState,{topic})),topic+' diagram baseline');
 }
 // Workorders gained optional tracing metadata / XYZ. Compare actual old-format
 // normalized objects and case IDs with v0.6, not an obsolete byte-equality rule.
 const old=load(path.join(root,'baseline','LE-9000-LAB-v0.6.0.html'));
 for(const frame of LAB.data.frames){const spec=clean(old.LAB.workorders.defaults());spec.frame={id:frame.id};assert.deepEqual(originalCopy(clean(LAB.workorders.create(spec))),clean(old.LAB.workorders.create(spec)),frame.id);}
 const custom=clean(old.LAB.workorders.defaults());custom.frame={type:'MTL',dbl:18,contours:{R:[{x:-25,y:-15},{x:25,y:-15},{x:25,y:15},{x:-25,y:15}],L:[{x:-25,y:-15},{x:25,y:-15},{x:25,y:15},{x:-25,y:15}]}};assert.deepEqual(clean(LAB.workorders.create(custom)),clean(old.LAB.workorders.create(custom)));
});
fs.mkdirSync(path.join(root,'test-results'),{recursive:true});fs.writeFileSync(path.join(root,'test-results','regression.json'),JSON.stringify({releaseSha256:require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,'release','FE-100-LAB-v1.0.0.html'))).digest('hex'),environment:{node:process.version,platform:process.platform},passed:results.filter(r=>r.passed).length,total:results.length,results},null,2));
if(results.some(r=>!r.passed))process.exitCode=1;

const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {load}=require('./load.cjs'),{LAB,root,html}=load(),E=LAB.engine,A=LAB.assessment,checks=[];
const cp=x=>JSON.parse(JSON.stringify(x)),step=(s,...events)=>events.reduce(E.dispatch,s),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const ready=(id)=>step(E.initial(id),{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA_SET'});
const triangle=[{x:0,y:0,z:0},{x:3,y:0,z:0},{x:0,y:4,z:3}];
function test(name,f){f();checks.push(name);console.log('PASS',name);}
function freeze(v){if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;}
test('closed XYZ triangle has independently known projected and spatial lengths',()=>{
 const r=A.measureTracePoints(triangle);near(r.projectedPerimeterMm,12);near(r.spatialPerimeterMm,8+Math.sqrt(34));near(r.heightSpanMm,3);assert.equal(r.profile.length,4);near(r.profile[1].fraction,.25);near(r.profile[2].fraction,8/12);near(r.profile[3].fraction,1);near(r.profile[3].z,0);
});
test('flat contour closes once and explicit duplicate endpoint does not change length',()=>{
 const ps=triangle.map(p=>({...p,z:-4})),a=A.measureTracePoints(ps),b=A.measureTracePoints([...ps,ps[0]]);near(a.projectedPerimeterMm,a.spatialPerimeterMm);near(a.heightSpanMm,0);near(b.spatialPerimeterMm,a.spatialPerimeterMm);
});
test('rigid transforms preserve measurements and immutable inputs',()=>{
 const ps=freeze(cp(triangle)),before=JSON.stringify(ps),a=A.measureTracePoints(ps),b=A.measureTracePoints(ps.map(p=>({x:-p.y+18,y:p.x-3,z:p.z+10})));near(a.projectedPerimeterMm,b.projectedPerimeterMm);near(a.spatialPerimeterMm,b.spatialPerimeterMm);near(a.heightSpanMm,b.heightSpanMm);assert.equal(JSON.stringify(ps),before);
});
test('invalid and degenerate data remains unavailable without fabricated measurements',()=>{
 for(const ps of [null,[],[triangle[0],triangle[1]],[...triangle.slice(0,2),{x:0,y:4,z:NaN}],[...triangle.slice(0,2),{x:0,y:Infinity,z:3}],Array(3).fill({x:0,y:0,z:3})])assert.equal(A.measureTracePoints(ps).available,false);
});
test('preview, 2D and mirrored eyes cannot masquerade as acquired XYZ',()=>{
 assert.equal(A.traceGeometry(E.initial()).available,false);let s=step(E.initial(),{type:'TRACE',source:'FRAME',side:'R'},{type:'DATA_SET'});assert.equal(A.traceGeometry(s).xyz.available,false);s={...s,eye:'L'};assert.equal(A.traceGeometry(s).independentlyAcquired,false);assert.equal(A.traceGeometry(s).xyz.available,false);
});
test('XYZ without reference index has measurements but no invented F CRV',()=>{
 const s=ready();s.trace.frameCurve3D={R:{points:cp(triangle)}};const before=JSON.stringify(s),lengths=cp(E.traceLengths(s)),r=A.traceGeometry(freeze(s));assert.equal(r.xyz.available,true);assert.equal(r.frameCurve.available,false);near(r.xyz.spatialPerimeterMm,8+Math.sqrt(34));assert.deepEqual(cp(E.traceLengths(s)),lengths);assert.equal(JSON.stringify(s),before);
});
test('synthetic sphere fit and outside-model data remain explicitly distinguished',()=>{
 const id=LAB.data.cases.find(c=>c.frame.curve3D).id,s=ready(id),r=A.traceGeometry(s);assert.equal(r.xyz.available,true);assert.equal(r.frameCurve.available,true);const bad=cp(s);bad.trace.frameCurve3D.R.points[0].z=-1;const b=A.traceGeometry(bad);assert.equal(b.xyz.available,true);assert.equal(b.frameCurve.available,false);
});
test('90 mm blank boundary is checked but layout and minimum diameter stay unknown',()=>{
 const s=ready();for(const [d,status] of [[90,'within-declared-bound'],[90.01,'outside-declared-bound']]){s.caseData.lens.blankDiameter=d;const r=A.processingRange(s);assert.equal(r.checks.find(c=>c.id==='blank').status,status);assert.equal(r.checks.find(c=>c.id==='layout').status,'unknown');assert.equal(r.checks.find(c=>c.id==='minimum-diameter').status,'unknown');assert.equal(r.fullyVerified,false);}
});
test('manual minimum dimensions follow frame, SFB and fixture without altering START rules',()=>{
 const s=ready();for(const flat of [false,true])for(const sfb of [false,true])for(const small of [false,true]){s.settings.frame=flat?'PNT':'MTL';s.settings.sfb=sfb;s.fixture=small?'HALF_EYE':'STANDARD';const before=JSON.stringify(s),r=A.processingRange(s),minimum=r.checks.find(c=>c.id==='minimum-diameter');assert.equal(minimum.limitMm,sfb?(flat?(small?28:34):(small?29:36)):(flat?(small?21:28):(small?22:30)));const height=r.checks.find(c=>c.id==='minimum-height');assert.equal(!!height,small);if(small)assert.equal(height.limitMm,sfb?(flat?25:26):(flat?19:20));assert.equal(JSON.stringify(s),before);}
});
test('old lens unknown blank and insufficient half-eye height do not become full passes',()=>{
 const s=ready();s.caseData.lens.existingContour={R:cp(s.caseData.frame.contours.R),L:cp(s.caseData.frame.contours.L)};assert.equal(A.processingRange(s).checks.find(c=>c.id==='blank').status,'unknown');const shallow=ready();
 // Use an explicit small target, independent of the built-in case name.
 shallow.fixture='HALF_EYE';shallow.settings.frame='MTL';shallow.trace.processingFrame.contours.R=[{x:-20,y:-4},{x:20,y:-4},{x:20,y:4},{x:-20,y:4}];delete shallow.trace.processingFrame.contourCurves;
 const r=A.processingRange(shallow);assert.equal(r.checks.find(c=>c.id==='minimum-height').status,'outside-declared-bound');assert.equal(r.status,'outside-declared-bound');
});
test('frozen records retain baseline assessment values with the explicitly updated optics limitation',()=>{
 const old=load(path.join(root,'baseline','LE-9000-LAB-v0.6.0.html')).LAB.assessment;
 const oldLimit='未建模误差没有数值上界；棱镜量和方向功率差不等于视力、舒适度或临床验收结论。';
 const updatedLimit='输入域不代表已验证精度；高光度或很低光度下 Prentice 近似准确性也会下降。'+oldLimit;
 for(const c of LAB.data.cases){
  const s=ready(c.id),run=freeze({snapshot:s,result:{complete:true,geometry:E.geometry(s)},runId:'evidence-test'}),before=JSON.stringify(run),r=cp(A.evaluate(run)),expected=cp(old.evaluate(run));
  delete r.traceGeometry;delete r.processingRange;delete r.physicalEvidence;
  // Only this source-backed teaching annotation changed. Do not ignore numeric,
  // availability, direction, or other explanatory fields in the baseline check.
  for(const limits of [expected.optics.limits,expected.limits]){
   assert.equal(limits.filter(v=>v===oldLimit).length,1);limits[limits.indexOf(oldLimit)]=updatedLimit;
  }
  assert.deepEqual(r,expected,c.id);assert.equal(JSON.stringify(run),before);
  const a=cp(A.evaluate(run)),live=cp(s);live.settings.material='GLS';live.settings.size=5;A.processingRange(live);assert.deepEqual(cp(A.evaluate(run)),a);
 }
});
test('all material evidence stays qualitative and never manufactures physical quality',()=>{
 const s=ready();for(const material of ['PLA','HPL','PC','GLS','ACR','TRX']){s.caseData.lens.material=material;const before=JSON.stringify(s),r=A.physicalEvidence(s);assert.equal(r.physicalQualityPredicted,false);assert.equal(r.unmodeled.length,3);assert.equal(JSON.stringify(s),before);}
});
fs.writeFileSync(path.join(root,'test-results','geometry-evidence.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(html).digest('hex'),passed:checks.length,total:12,checks},null,2));

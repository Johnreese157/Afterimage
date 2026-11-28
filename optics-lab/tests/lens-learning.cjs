'use strict';
const {O,fs,path,root}=require('./load.cjs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
require('../src/lens-learning-copy.js');require('../src/lens-learning.js');
const H=O.lensLearning,D=O.domain,P=O.optics,checks=[];
function check(name,fn){fn();checks.push({name,passed:true});console.log('PASS',name);}
const near=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
check('disabled-power-is-zero-with-dormant-add-and-cylinder',()=>{
 const s=D.make({sphereD:-4,cylinderD:-2,axisRad:1,addD:3,design:'progressive',gazeYM:-.015});
 const v=H.inspect(s);for(const k of ['first','second','addition','low','high'])near(v[k],0);
 assert.equal(v.zone,'llOff');assert.deepEqual(P.solve(s).points,P.solve(D.make()).points);
});
check('principal-meridians-match-matrix-at-any-axis',()=>{
 for(const axisRad of [0,.5,Math.PI/2,Math.PI])for(const design of ['single','bifocal','progressive']){
  const s=D.make({corrected:true,sphereD:-3,cylinderD:-1.25,axisRad,addD:2,design,gazeYM:-.005}),v=H.inspect(s);
  near(v.first,s.sphereD+v.addition);near(v.second,v.first+s.cylinderD);
 }
});
check('bifocal-boundary-is-not-mislabelled-as-single-power',()=>{
 const v=H.inspect(D.make({corrected:true,design:'bifocal',addD:2,gazeYM:-.003}));
 assert.equal(v.mixed,true);near(v.low,0);near(v.high,2);near(v.addition,0);
});
check('lens-schemes-retain-all-current-eye-and-observation-conditions',()=>{
 const s=D.make({eyeSphereD:-5,eyeCylinderD:-1,age:64,pupilM:.004,targetMode:'nearTarget',nearDistanceM:.1,responseMode:'auto',uv:.7,exposureS:120,polarInput:'unpolarised'});
 const a=D.make({corrected:true,sphereD:-2,vertexM:.015}),b=D.make({corrected:true,sphereD:-5,cylinderD:-1,addD:2});
 const pair=H.schemePair(s,a,b,1.25);
 for(const t of [pair.a,pair.b]){for(const k of D.eyeKeys.filter(k=>!['responseMode','responseD'].includes(k)))assert.equal(t[k],s[k]);for(const k of ['distanceM','infinity','targetMode','nearDistanceM','nearWidthM','uv','exposureS','polarInput'])assert.equal(t[k],s[k]);assert.equal(t.responseMode,'manual');near(t.responseD,1.25);}
 for(const k of H.keys){assert.equal(pair.a[k],a[k]);assert.equal(pair.b[k],b[k]);}
});
check('axis-exercise-is-single-factor-and-reversible',()=>{
 const s=[0,1,2].map(i=>H.exercise('axis',i)),r=s.map(x=>P.solve(x));
 assert.deepEqual(Object.keys(s[0]).filter(k=>s[0][k]!==s[1][k]),['axisRad']);
 assert.ok(r[1].rmsM>r[0].rmsM*2);assert.deepEqual(s[0],s[2]);near(r[0].rmsM,r[2].rmsM);
});
check('addition-exercise-exposes-near-benefit-and-distance-defocus',()=>{
 const s=Array.from({length:5},(_,i)=>H.exercise('addition',i)),r=s.map(x=>P.solve(x));
 assert.deepEqual(Object.keys(s[0]).filter(k=>s[0][k]!==s[1][k]),['addD']);
 assert.deepEqual(Object.keys(s[1]).filter(k=>s[1][k]!==s[2][k]),['distanceM']);
 assert.ok(r[1].rmsM<r[0].rmsM/5);assert.ok(r[2].rmsM>r[1].rmsM*5);assert.ok(r[3].rmsM<r[2].rmsM/5);near(r[1].rmsM,r[4].rmsM);
});
check('vertex-exercise-changes-distance-then-compensates-power',()=>{
 const s=[0,1,2].map(i=>H.exercise('vertex',i)),r=s.map(x=>P.solve(x));
 assert.deepEqual(Object.keys(s[0]).filter(k=>s[0][k]!==s[1][k]),['vertexM']);
 assert.deepEqual(Object.keys(s[1]).filter(k=>s[1][k]!==s[2][k]),['sphereD']);
 assert.ok(r[1].rmsM>r[0].rmsM*2);assert.ok(r[2].rmsM<r[1].rmsM/3);
});
check('copy-has-three-complete-languages-and-all-exercise-steps',()=>{
 for(const [k,row] of Object.entries(O.locale.rows).filter(([k])=>k.startsWith('ll')||k==='matchEye')){assert.equal(row.length,3,k);assert.ok(row.every(s=>typeof s==='string'&&s.length>0),k);assert.ok(!/[\u3400-\u9fff\u3040-\u30ff]/.test(row[1]),k);}
 for(const id of Object.keys(H.steps))for(let step=0;step<H.steps[id];step++)assert.ok(O.locale.rows[`llStep-${id}-${step}`]);
 for(const bad of [['axis',-1],['axis',3],['other',0]])assert.throws(()=>H.exercise(...bad));
});
const files=['src/domain.js','src/optics.js','src/lens.js','src/lens-learning.js','src/lens-learning-copy.js','tests/lens-learning.cjs'];
fs.writeFileSync(path.join(root,'audits/20261102-lens-learning/numeric.json'),JSON.stringify({checks,passed:checks.length,inputs:Object.fromEntries(files.map(p=>[p,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex')]))},null,2));

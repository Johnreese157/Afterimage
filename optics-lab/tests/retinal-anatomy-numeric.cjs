'use strict';
const {O,root,fs,path}=require('./load.cjs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
require(path.join(root,'src/eye-geometry.js'));require(path.join(root,'src/eye-view-data.js'));
const checks=[],check=(id,fn)=>{const result=fn();checks.push({id,passed:true,result});console.log('PASS',id);};
const close=(a,b,t=1e-10)=>assert.ok(Math.abs(a-b)<t,`${a} differs from ${b}`);
// The saved reference was evaluated by Edge, this check by Node. Permit only
// floating-point round-off; the browser suite also requires exact equality.
function referenceEqual(a,b){if(typeof a==='number'&&typeof b==='number'){close(a,b,1e-12);return;}if(a&&b&&typeof a==='object'&&typeof b==='object'){assert.deepEqual(Object.keys(a),Object.keys(b));for(const k of Object.keys(b))referenceEqual(a[k],b[k]);}else assert.equal(a,b);}
const results=[];
for(const axialM of [.021,.024,.029])for(const responseD of [0,5,10])for(const pupilM of [.002,.003,.005]){const input=O.domain.make({authority:'geometry',axialM,responseMode:'manual',responseD,pupilM});results.push({...O.optics.solve(input),input});}
check('legacy-core-and-nine-preset-results',()=>{
 const baseline=JSON.parse(fs.readFileSync(path.join(root,'audits/20261101-eye-3d/baseline.json')));
 require('./reference-regression.cjs');
 for(const b of baseline.samples){const r=O.optics.solve(O.domain.make(O.domain.preset(b.id)));for(const k of ['rays','points','eye','rmsM','responseD','bestPlaneM','focalLinesM'])referenceEqual(r[k],b[k]);}
 return {presets:baseline.samples.length};
});
check('exact-retinal-margin-and-shared-wall-boundary',()=>{
 for(const r of results){const d=O.eyeViewData.fromResult(r),g=d.geometry;
  assert.deepEqual(d.retinalProfile[0],g.retina[0]);assert.deepEqual(d.retinalProfile.at(-1),g.retina.at(-1));
  assert.ok(d.retinalProfile.every(p=>d.wallInnerProfile.includes(p)));
  assert.ok(g.ciliaryTop.some(p=>Math.hypot(p[0]-g.ora[0],p[1]-g.ora[1])<1e-10));
  for(const [z,y] of d.retinalProfile)close(((z-g.inner.centre)/g.inner.a)**2+(y/g.inner.b)**2,1);
  const pole=d.retinalProfile.reduce((a,b)=>Math.abs(a[1])<Math.abs(b[1])?a:b);close(pole[0],r.eye.axialM);close(pole[1],0);
 }return {combinations:results.length};
});
check('anterior-structure-order-and-clearances',()=>{
 let minimum=Infinity;
 for(const r of results){const g=O.eyeGeometry(r),sf=r.eye.surfaces;assert.ok(sf[0].zM<sf[1].zM&&sf[1].zM<g.irisZ&&g.irisZ<sf[2].zM&&sf[2].zM<sf[3].zM&&sf[3].zM<r.eye.axialM);
  for(const p of g.lens)assert.ok(((p[0]-g.inner.centre)/g.inner.a)**2+(p[1]/g.inner.b)**2<1);
  for(const [z,y] of g.irisTop){const gap=sf[2].zM+O.optics.sag(sf[2].rM,sf[2].q,0,y)-z;assert.ok(gap>0);minimum=Math.min(minimum,gap);}
  for(let i=1;i<g.irisTop.length;i++)assert.ok(g.irisTop[i][1]>=g.irisTop[i-1][1]);
 }return {combinations:results.length,minimumIrisLensGapMM:minimum*1000};
});
check('lens-central-surface-and-compartment-joins',()=>{
 for(const r of results){const g=O.eyeGeometry(r);for(const [ps,index] of [[g.lensFront,2],[g.lensBack,3]])for(const [z,y] of ps.filter(p=>Math.abs(p[1])<=g.centralRadius)){const sf=r.eye.surfaces[index];close(z,sf.zM+O.optics.sag(sf.rM,sf.q,0,y));}
  for(const p of g.lensFront)assert.ok(g.aqueous.includes(p));for(const p of g.lensBack)assert.ok(g.vitreous.includes(p));
  for(const [start,end] of g.zonules){assert.ok(start[1]*end[1]>0);assert.ok(Math.abs(start[1])>Math.abs(end[1]));}
 }return {combinations:results.length};
});
check('adapter-readonly-and-calculated-ray-intercepts',()=>{
 for(const r of results){const before=JSON.stringify(r),d=O.eyeViewData.fromResult(r);assert.equal(JSON.stringify(r),before);
  d.rays.forEach((ray,i)=>ray.forEach((p,j)=>O.eyeViewData.model(p).forEach((v,k)=>close(v,r.rays[i][j][k]))));
  for(const p of d.spots)close(p[0],r.eye.axialM*1000);
 }return {combinations:results.length};
});
check('three-language-structure-explanations-and-citations',()=>{
 for(const k of ['retinalSheet','retinalMargin','inspect-retina','inspect-aqueous','inspect-sclera']){assert.equal(O.locale.rows[k].length,3);assert.ok(O.locale.rows[k].every(t=>typeof t==='string'&&t.length));assert.ok(!/[\u3400-\u9fff]/u.test(O.locale.rows[k][1]));}
 for(const id of ['EYE-ANATOMY','RETINAL-LAYERS','ORA-BOUNDARY'])assert.ok(O.data.sources.some(s=>s.id===id&&s.url.startsWith('https://')));
});
const inputs=['src/eye-geometry.js','src/eye-view-data.js','src/eye-view-3d.js','src/locale.js','data/sources.json','tests/retinal-anatomy-numeric.cjs'];
fs.writeFileSync(path.join(root,'audits/20261102-retinal-anatomy/numeric.json'),JSON.stringify({passed:checks.length,total:6,checks,inputs:Object.fromEntries(inputs.map(p=>[p,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex')]))},null,2));

/* A core upgrade preserves old results, not the source bytes of an old UI task.
   These fixtures were captured before structural-v2 existed; never regenerate
   them to make a new implementation pass. */
'use strict';
const {O,root,fs,path}=require('./load.cjs'),assert=require('node:assert/strict');
const fixtures=JSON.parse(fs.readFileSync(path.join(root,'audits/20261103-structural-eye-upgrade/legacy-fixtures.json')));
const close=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=1e-12,`${a} / ${b}`);
const walk=(a,b)=>{if(typeof b==='number')close(a,b);else if(Array.isArray(b)){assert.equal(a.length,b.length);b.forEach((v,i)=>walk(a[i],v));}else assert.deepEqual(a,b);};
assert.equal(fixtures.length,36);assert.equal(O.domain.presets.length,9);
for(const f of fixtures){const r=O.optics.solve(O.domain.make(f.state));for(const k of ['rmsM','responseD','bestPlaneM'])close(r[k],f[k]);walk(r.rays,f.rays);assert.equal(r.points.length,f.points.length);r.points.forEach((p,i)=>walk([p.xM,p.yM],f.points[i]));}
module.exports={conditions:fixtures.length,tolerance:1e-12};

'use strict';
// Standalone repeatable microbenchmark; run via artifacts.py, never a UI/frame benchmark.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),os=require('node:os');
const {performance}=require('node:perf_hooks'),{load}=require('./load.cjs');
const {LAB}=load(),P=LAB.playerProgress,S=LAB.session;
const label=process.argv[2],output=process.argv[3];
if(!label||!path.isAbsolute(output||''))throw Error('Supply a label and absolute evidence path');
const at='2026-10-27T00:00:00.000Z',id=n=>'00000000-0000-4000-8000-'+n.toString(16).padStart(12,'0');
const c=S.create('first-night','guided','PLB-2R'),payload=S.export(c),observation=P.observe(c.state);
const changed=S.export(S.dispatch(c,{type:'MENU'}));
const report={label,node:process.version,platform:process.platform,cpu:os.cpus()[0].model,repetitions:12,warmups:3,rows:[]};
for(const count of [100,1000,5000]){
 const fixture=JSON.parse(JSON.stringify(P.create(observation,payload,{id:id(0),at})));
 fixture.history=Array.from({length:count},(_,i)=>({...fixture.current,attemptId:id(i+1),status:'abandoned',startedAt:at,endedAt:at,reason:'reset'}));
 const row={count,bytes:Buffer.byteLength(JSON.stringify(fixture)),fixtureSha256:crypto.createHash('sha256').update(JSON.stringify(fixture)).digest('hex')};
 for(const kind of ['unchanged','changed']){
  let progress=P.validate(fixture),samples=[];
  for(let i=0;i<report.repetitions+report.warmups;i++){
   const nextPayload=kind==='unchanged'?payload:i%2?payload:changed;
   const start=performance.now();progress=P.update(progress,observation,nextPayload,{at});const elapsed=performance.now()-start;
   if(i>=report.warmups)samples.push(elapsed);
  }
  const sorted=[...samples].sort((a,b)=>a-b);
  row[kind]={samplesMs:samples,minMs:sorted[0],medianMs:(sorted[5]+sorted[6])/2,maxMs:sorted.at(-1)};
 }
 report.rows.push(row);
}
fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report));

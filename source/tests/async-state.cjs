'use strict';
// Delayed file reads must never win over a later user action or a newer file selection.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {createHarness}=require('./dom-harness.cjs'),{root}=require('./load.cjs'),checks=[];
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
async function check(name,fn){try{await fn();checks.push({name,passed:true});console.log('PASS',name);}catch(e){checks.push({name,passed:false,error:e.stack});console.error('FAIL',name,e.message);}}
async function fixture(){const h=createHarness();h.click('trace');h.click('load');h.click('save-session');return {h,text:await h.blobs.at(-1).text()};}
const jobFile=async(h,d)=>{h.element('job-file').files=[{size:100,text:()=>d.promise}];await h.element('job-file').handlers.change();};
(async()=>{
await check('Pending restore cannot undo RESET or a new case',async()=>{
 for(const changeCase of [false,true]){const {h,text}=await fixture(),d=deferred(),p=h.restore({size:text.length,text:()=>d.promise});
 if(changeCase){h.element('case-select').value='asymmetric-pd';h.element('case-select').handlers.change();}else h.click('reset');
 const before=h.element('lcd').innerHTML;d.resolve(text);await p;assert.equal(h.element('lcd').innerHTML,before);const s=await h.snapshot();assert.equal(s.loaded,false);assert.equal(s.caseId,changeCase?'asymmetric-pd':'first-night');}
});
await check('A manual panel edit cancels an older restore',async()=>{
 const {h,text}=await fixture(),d=deferred(),p=h.restore({size:text.length,text:()=>d.promise});h.click('plus');const before=h.element('lcd').innerHTML;d.resolve(text);await p;assert.equal(h.element('lcd').innerHTML,before);
});
await check('Two restore requests commit only the newest selection, regardless of completion order',async()=>{
 const {h,text}=await fixture();h.click('plus');h.click('save-session');const newer=await h.blobs.at(-1).text();
 for(const latestFirst of [true,false]){const a=deferred(),b=deferred(),pa=h.restore({size:text.length,text:()=>a.promise}),pb=h.restore({size:newer.length,text:()=>b.promise});
 if(latestFirst){b.resolve(newer);await pb;a.resolve(text);await pa;}else{a.resolve(text);await pa;b.resolve(newer);await pb;}
 assert.equal((await h.snapshot()).settings.fpd,68.5);}
});
await check('Canceled read errors do not overwrite a newer operation feedback',async()=>{
 const {h,text}=await fixture(),d=deferred(),p=h.restore({size:text.length,text:()=>d.promise});h.click('reset');const before=h.element('teaching-feedback').textContent;d.reject(Error('stale read failed'));await p;assert.equal(h.element('teaching-feedback').textContent,before);
});
await check('A successful custom job cancels an older practice restore',async()=>{
 const {h,text}=await fixture(),d=deferred(),p=h.restore({size:text.length,text:()=>d.promise});h.click('custom-job');h.click('apply-job');const before=h.element('lcd').innerHTML;d.resolve(text);await p;assert.equal(h.element('lcd').innerHTML,before);assert.equal((await h.snapshot()).caseData.custom,true);
});
await check('Legacy replay confirmation is discarded by reset',async()=>{
 const h=createHarness(),text=fs.readFileSync(path.join(root,'tests/fixtures/v070-rule9-pd.json'),'utf8');await h.restore({size:text.length,text:async()=>text});assert.equal(h.element('legacy-restore').hidden,false);h.click('reset');assert.equal(h.element('legacy-restore').hidden,true);const before=h.element('lcd').innerHTML;h.click('restore-legacy');assert.equal(h.element('lcd').innerHTML,before);
});
await check('A closed and reopened editor cannot receive an earlier job file',async()=>{
 const h=createHarness();h.click('custom-job');const text=h.element('job-json').value,d=deferred(),p=jobFile(h,d);h.click('close-job');h.click('custom-job');h.element('job-name').value='New draft';d.resolve(text);await p;assert.equal(h.element('job-name').value,'New draft');
});
await check('Two job imports retain only the latest file and suppress stale failures',async()=>{
 const h=createHarness();h.click('custom-job');const first=JSON.parse(h.element('job-json').value),second={...first,title:'Newest imported draft'},a=deferred(),b=deferred();const pa=jobFile(h,a),pb=jobFile(h,b);b.resolve(JSON.stringify(second));await pb;a.resolve(JSON.stringify(first));await pa;assert.equal(h.element('job-name').value,second.title);
 const c=deferred(),pc=jobFile(h,c);h.click('close-job');h.click('custom-job');const before=h.element('job-status').textContent;c.reject(Error('old job error'));await pc;assert.equal(h.element('job-status').textContent,before);
});
const file=path.join(root,'release/FE-100-LAB-v1.0.0.html');fs.writeFileSync(path.join(root,'test-results/async-state.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),passed:checks.filter(c=>c.passed).length,total:checks.length,checks},null,2));if(checks.some(c=>!c.passed))process.exitCode=1;
})();

const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,evaluate,click,version,errors,requests}){
 const measure=!!process.env.AUDIT_MEASURE_ONLY,checks=[];
 const metrics=await evaluate(`(()=>{
   const root=document.querySelector('#handling-display').cloneNode(true);document.body.append(root);
   const view=LAB.handlingView.create(root),state=LAB.engine.initial(),before=JSON.stringify(state);
   const options={epoch:1,reducedMotion:true};view.update(state,options);
   const html=root.innerHTML,observer=new MutationObserver(()=>{});observer.observe(root,{subtree:true,childList:true,attributes:true,characterData:true});
   for(let i=0;i<60;i++)view.update(state,options);
   const records=observer.takeRecords(),result={repeatedFrameMutations:records.length,textReplacements:records.filter(r=>r.type==='childList').length,sameOutput:html===root.innerHTML,sameState:before===JSON.stringify(state)};
   observer.disconnect();view.destroy();root.remove();return result;
 })()`);
 assert.ok(metrics.sameOutput&&metrics.sameState);checks.push('repeated rendering preserves identical markup and engine state');
 if(!measure)assert.equal(metrics.repeatedFrameMutations,0,'unchanged render must not rewrite DOM');
 checks.push('60 identical frames do not rewrite SVG attributes or status text');
 const cache=await evaluate(`(()=>{
   const root=document.querySelector('#handling-display').cloneNode(true);document.body.append(root);
   const view=LAB.handlingView.create(root),state=LAB.engine.initial();
   const a={points:[{x:-20,y:-10},{x:20,y:-10},{x:20,y:10},{x:-20,y:10}]};
   const b={points:[{x:-12,y:-23},{x:12,y:-23},{x:12,y:23},{x:-12,y:23}]};
   const paths=[];
   for(const [geometry,phase] of [[a,'complete'],[b,'complete'],[b,'idle'],[a,'complete']]){
     view.update({...state,phase},{epoch:1,reducedMotion:true,geometry});paths.push(root.querySelector('[data-handling-part="face"]').getAttribute('d'));
   }
   view.destroy();root.remove();return paths;
 })()`);
 assert.notEqual(cache[0],cache[1]);assert.notEqual(cache[1],cache[2]);assert.equal(cache[0],cache[3]);
 checks.push('cached face responds to new geometry and resets after material progress changes');
 for(const action of ['trace','load','block','mount','clamp','cover','start'])await click(action==='trace'?'[data-action="trace"][data-side="BOTH"]':'[data-action="'+action+'"]');
 const workflow=await evaluate(`new Promise(resolve=>{
   const list=document.querySelector('#workflow'),first=list.firstElementChild,records=[];
   const observer=new MutationObserver(r=>records.push(...r));observer.observe(list,{childList:true});
   setTimeout(()=>{observer.disconnect();resolve({sameNode:list.firstElementChild===first,replacements:records.length});},500);
 })`);
 await click('[data-action="stop"]');
 if(!measure){assert.ok(workflow.sameNode);assert.equal(workflow.replacements,0);}
 checks.push('processing ticks retain unchanged workflow nodes');
 assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);
 const report={releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,passed:checks.length,total:4,checks,metrics,workflow,measurementOnly:measure,errors};
 fs.writeFileSync(path.join(root,measure?'../tmp/render-before.json':'test-results/render-efficiency.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({metrics,workflow}));checks.forEach(c=>console.log((measure?'MEASURE ':'PASS ')+c));
};

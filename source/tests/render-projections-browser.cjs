const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,evaluate,click,version,errors,requests}){
 await evaluate(`window.projectionAudit={};const dispatch=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>(projectionAudit.last=dispatch(c,e));`);
 const measure=process.env.AUDIT_MEASURE_ONLY==='1',checks=[];
 const staticViews=await evaluate(`(()=>{
  const results={};
  for(const kind of ['tracer','AXIS_ADJUST','PD_ADJUST','DRESSING','SFB_SETTINGS']){
   const root=document.querySelector('#handling-display').cloneNode(true);document.body.append(root);
   const s=LAB.engine.initial(),o={view:'tracer',reducedMotion:true,preview:true};
   const view=kind==='tracer'?LAB.tracingView.create(root):LAB.maintenanceView.create(root);
   if(kind!=='tracer'){s.screen='MENU';s.menuCursor=kind;}
   view.update(s,o);const before=JSON.stringify(s),html=root.innerHTML;
   const observer=new MutationObserver(()=>{});observer.observe(root,{subtree:true,attributes:true,childList:true,characterData:true});
   for(let i=0;i<60;i++)view.update(s,o);
   results[kind]={mutations:observer.takeRecords().length,sameOutput:html===root.innerHTML,sameState:before===JSON.stringify(s)};
   observer.disconnect();root.remove();
  }
  return results;
 })()`);
 for(const r of Object.values(staticViews)){assert.ok(r.sameOutput&&r.sameState);if(!measure)assert.equal(r.mutations,0);}
 checks.push('60 repeated projections preserve state and markup with no redundant writes');
 for(const action of ['trace','load','block','mount','clamp','cover','start'])await click(action==='trace'?'[data-action="trace"][data-side="BOTH"]':'[data-action="'+action+'"]');
 const live=await evaluate(`new Promise(resolve=>{
  const selectors=['#trace-source','#tracing-mount','#tracing-rigidity','#tracing-eye','#tracing-mount-status','#tracing-actions','[data-action="view-machine"]','[data-action="view-tracer"]','[data-action="trace-support"]','[data-action="trace-install"]','[data-action="trace-remove"]','[data-action="trace-finish"]','[data-action="trace-stop"]'];
  const nodes=selectors.map(x=>document.querySelector(x)),before=nodes.map(n=>n.outerHTML),records=[],observer=new MutationObserver(r=>records.push(...r));
  for(const n of nodes)observer.observe(n,{attributes:true,childList:true,subtree:true});
  const state=projectionAudit.last.state,progress=state.progress;
  setTimeout(()=>{records.push(...observer.takeRecords());observer.disconnect();resolve({intervalMs:700,mutations:records.length,sameOutput:nodes.every((n,i)=>n.outerHTML===before[i]),phase:projectionAudit.last.state.phase,progressBefore:progress,progressAfter:projectionAudit.last.state.progress});},700);
 })`);
 await click('[data-action="stop"]');
 assert.ok(live.sameOutput);assert.equal(live.phase,'running');assert.ok(live.progressAfter>live.progressBefore);if(!measure)assert.equal(live.mutations,0);
 checks.push('unchanged tracing controls remain stable during real processing ticks');
 assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);checks.push('offline browser has no runtime exceptions or network requests');
 const report={releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,viewport:{width:1440,height:1000},case:'first-night',theme:'warm',staticViews,live,measurementOnly:measure,passed:checks.length,total:3,checks,errors};
 fs.writeFileSync(path.join(root,'test-results',measure?'render-projections-before.json':'render-projections.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
};

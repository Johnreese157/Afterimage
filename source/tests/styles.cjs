// CSS refactor guard: compare both stylesheets against the SAME DOM in real Edge.
// The historical fixture is evidence only; it is never loaded by the application.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,select,version,errors,requests}){
 const before=fs.readFileSync(path.join(__dirname,'fixtures/styles-before-cleanup.css'),'utf8');
 const after=fs.readFileSync(path.join(root,'src/styles.css'),'utf8');
 const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
 const checks=[];
 // Explicit later bug fix: the oversized learning column must scroll with the page.
 // Keep the historical fixture intact; normalize ONLY that approved declaration.
 const stickyColumn=/(\.learning-column\s*\{\s*position\s*:)sticky(?=;)/g;
 assert.equal([...before.matchAll(stickyColumn)].length,1);
 const comparisonBefore=before.replace(stickyColumn,'$1static');
 await evaluate(`window.cssAudit={before:${JSON.stringify(before)},after:${JSON.stringify(after)}}`);
 const inventory=await evaluate(`(()=>{
  function inspect(text){
   const sheet=new CSSStyleSheet();sheet.replaceSync(text);
   const exact=new Map(),atomic=new Map(),media=new Map();let rules=0,declarations=0;
   function visit(list,scope='base'){
    for(const r of list){
     if(r instanceof CSSMediaRule){media.set(r.conditionText,(media.get(r.conditionText)||0)+1);visit(r.cssRules,r.conditionText);}
     else if(r instanceof CSSStyleRule){
      rules++;declarations+=r.style.length;
      const key=scope+' | '+r.selectorText;exact.set(key,(exact.get(key)||0)+1);
      for(const s of r.selectorText.split(',')){const k=scope+' | '+s.trim();atomic.set(k,(atomic.get(k)||0)+1);}
     }else throw Error('Unexpected rule type '+r.constructor.name);
    }
   }
   visit(sheet.cssRules);
   const duplicates=m=>[...m].filter(([,n])=>n>1);
   return {rules,declarations,duplicateSelectorLists:duplicates(exact),duplicateSelectorBranches:duplicates(atomic),duplicateMedia:duplicates(media)};
  }
  return {before:inspect(cssAudit.before),after:inspect(cssAudit.after)};
 })()`);
 assert.deepEqual(inventory.after.duplicateSelectorLists,[],'Duplicate selector list in same media context');
 assert.deepEqual(inventory.after.duplicateMedia,[],'Media condition should have one home');
 await evaluate(`cssAudit.before=${JSON.stringify(comparisonBefore)}`);
 await evaluate(`(()=>{
  cssAudit.style=document.querySelector('head style');
  const freeze=document.createElement('style');freeze.textContent='*,*::before,*::after{transition:none!important;animation:none!important;scroll-behavior:auto!important;}';document.head.append(freeze);
  cssAudit.compare=()=>{
   const nodes=[...document.querySelectorAll('body,body *')].filter(e=>!['SCRIPT','STYLE'].includes(e.tagName));
   function snapshot(text){
    cssAudit.style.textContent=text;
    return nodes.map(e=>{
     const rect=e.getBoundingClientRect();const styles={};
     for(const pseudo of ['', '::before','::after','::backdrop']){
      if(pseudo==='::backdrop'&&e.tagName!=='DIALOG')continue;
      const c=getComputedStyle(e,pseudo||null);
      // Pseudo-elements without content do not participate in rendering.
      if(pseudo!=='::backdrop'&&pseudo&&(c.content==='none'||c.content==='normal'))continue;
      styles[pseudo]=Object.fromEntries([...c].map(p=>[p,c.getPropertyValue(p)]));
     }
     return {rect:[rect.x,rect.y,rect.width,rect.height],styles};
    });
   }
   const old=snapshot(cssAudit.before),next=snapshot(cssAudit.after),diff=[];
   for(let i=0;i<nodes.length;i++){
    const label=nodes[i].tagName+'#'+nodes[i].id+'.'+nodes[i].getAttribute('class');
    if(JSON.stringify(old[i].rect)!==JSON.stringify(next[i].rect))diff.push({label,property:'boundingRect',before:old[i].rect,after:next[i].rect});
    for(const pseudo of new Set([...Object.keys(old[i].styles),...Object.keys(next[i].styles)])){
     const a=old[i].styles[pseudo]||{},b=next[i].styles[pseudo]||{};
     for(const p of new Set([...Object.keys(a),...Object.keys(b)]))if(a[p]!==b[p])diff.push({label,pseudo,property:p,before:a[p],after:b[p]});
    }
   }
   return {elements:nodes.length,differenceCount:diff.length,differences:diff.slice(0,60)};
  };
 })()`);
 async function compare(name,width,media='screen',reduced='no-preference'){
  await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
  await call('Emulation.setEmulatedMedia',{media,features:[{name:'prefers-reduced-motion',value:reduced}]});
  const result=await evaluate('cssAudit.compare()');
  if(result.differenceCount){
   fs.writeFileSync(path.join(root,'test-results/styles-failure.json'),JSON.stringify({name,width,media,reduced,...result},null,2));
   assert.fail(JSON.stringify({name,width,media,...result}));
  }
  checks.push({name,width,media,reduced,elements:result.elements});console.log('PASS CSS',name,width,media,reduced);
 }
 // Every width threshold, immediately below/at/above, plus minimum and wide desktop.
 const widths=[320,429,430,431,519,520,521,599,600,601,699,700,701,759,760,761,1098,1099,1100,1239,1240,1241,1440,1549,1550,1551,1920];
 for(const w of widths)await compare('initial',w);
 await compare('print',1440,'print');await compare('reduced motion',760,'screen','reduce');
 await call('Emulation.setEmulatedMedia',{media:'screen',features:[]});
 await click('[data-action="trace"][data-side="BOTH"]');await click('[data-action="load"]');
 for(const w of [430,760,1440])await compare('loaded LCD',w);
 await click('[data-action="screen"]');await compare('menu',760);await click('[data-action="form"]');await compare('counter',430);
 await click('[data-action="form"]');await click('[data-action="screen"]');await compare('parameters',1440);await click('[data-action="screen"]');
 await click('[data-action="panel-help"]');await click('[data-action="plus"]');await compare('panel help',600);await click('[data-action="panel-help"]');
 await click('[data-action="custom-job"]');for(const w of [430,700,1440])await compare('workorder dialog',w);
 await evaluate("document.querySelectorAll('dialog[open]').forEach(e=>e.close())");
 await click('[data-action="support"]');await compare('support dialog',760);
 await evaluate("document.querySelectorAll('dialog[open]').forEach(e=>e.close())");
 await click('[data-action="block"]');await click('[data-action="mount"]');await click('[data-action="clamp"]');await click('[data-action="cover"]');await click('[data-action="start"]');
 await click('[data-action="stop"]');await compare('paused processing',1440);
 await click('[data-action="start"]');await click('[data-action="finish"]');
 for(const w of [430,760,1440])await compare('finished result',w);
 await evaluate("document.querySelectorAll('details').forEach(e=>e.open=true)");
 await compare('expanded teaching details',760);
 assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);
 const report={releaseSha256:hash(fs.readFileSync(file)),beforeCssSha256:hash(before),afterCssSha256:hash(after),browser:version,inventory,checks,passed:checks.length,total:checks.length,
  method:'Same live DOM, full computed styles and bounding rects, generated before/after pseudo-elements and dialog backdrop; transitions/animations disabled symmetrically. Historical learning-column position:sticky normalized to static for the explicit reading-navigation fix; verified separately by learning.cjs.',
  limitation:'Finite UI state and viewport samples; not an exhaustive browser or interaction matrix.',errors};
 fs.writeFileSync(path.join(root,'test-results/styles.json'),JSON.stringify(report,null,2));
};

// Typography coverage is part of the existing locale gate. It checks the
// rendered software UI, including generated workspace labels and form values.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
module.exports=async args=>{
 const h=require('./workspace-layout-helpers.cjs')(args),{evaluate,call,pointer}=h;
 const samples=[],layout=[];
 // These are authored device/splash surfaces, not ordinary software prose.
 // Do not exclude data-locale-ignore: generated workspace labels use it too.
 const protectedSelectors='#boot-page,#menu-page,.brand,#boot-brand,.machine-maker,.machine-top h1,.machine-spec,.original-keyboard,.tracer-panel,#lcd,.lcd-caption,.handling-display,.geometry-stats,svg,code,pre,#job-json,script,style';
 const report=()=>fs.writeFileSync(path.join(args.root,'test-results','locale-typography.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(args.file)).digest('hex'),browser:args.version.product,protectedSelectors,samples,layout},null,2));
 async function audit(label,selector='body',actual=false){
  // Translation checks can inspect authored text while its tool is closed.
  // Font checks must first show that same surface to measure rendered text.
  if(await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});return !!e&&!e.closest(${JSON.stringify(protectedSelectors)})&&!e.checkVisibility()})()`))await h.show(selector);
  const result=await evaluate(`(()=>{
   const root=document.querySelector(${JSON.stringify(selector)});if(!root)throw Error('Missing typography surface: '+${JSON.stringify(selector)});
   const expected=getComputedStyle(document.documentElement).fontFamily,seen=new Set(),rows=[],failures=[],numericFailures=[];
   const add=e=>{
    if(seen.has(e)||e.closest(${JSON.stringify(protectedSelectors)})||!e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return;
    const b=e.getBoundingClientRect();if(!b.width||!b.height)return;
    seen.add(e);const text=(e.matches('input,select,textarea')?e.value:e.textContent).trim();if(!/[A-Za-z0-9]/.test(text))return;
    const s=getComputedStyle(e),row={tag:e.tagName,id:e.id,className:e.getAttribute('class')||'',text:text.slice(0,150),family:s.fontFamily,size:s.fontSize,weight:s.fontWeight,lineHeight:s.lineHeight,numerals:s.fontVariantNumeric};
    rows.push(row);if(row.family!==expected)failures.push(row);
    if(e.matches('input[type="number"]')&&!s.fontVariantNumeric.includes('tabular-nums'))numericFailures.push(row);
   };
   const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(w.nextNode())if(w.currentNode.textContent.trim())add(w.currentNode.parentElement);
   for(const e of root.querySelectorAll('input,select,textarea'))if(!e.matches('input[type=hidden],input[type=checkbox],input[type=radio],input[type=range]'))add(e);
   let probe=null;
   if(${actual})for(const e of seen){if(!e.children.length&&/^[A-Za-z][A-Za-z0-9 .,:;()/'&+!?%=-]*$/.test(e.textContent.trim())){e.setAttribute('data-typography-probe','');probe=e.textContent.trim();break;}}
   return {expected,rows,failures,numericFailures,probe,protectedRoot:!!root.closest(${JSON.stringify(protectedSelectors)})};
  })()`);
  const sample={label,selector,...result};samples.push(sample);
  try{
   if(result.protectedRoot)return;
   assert.ok(result.rows.length,label+' must contain visible software text or fields');
   assert.deepEqual(result.failures,[],label+' has unintended fonts: '+JSON.stringify(result.failures));
   assert.deepEqual(result.numericFailures,[],label+' number fields need aligned tabular digits');
   if(actual){
    assert.ok(result.probe,label+' needs actual rendered Latin glyph evidence');
    const {root:doc}=await call('DOM.getDocument'),{nodeId}=await call('DOM.querySelector',{nodeId:doc.nodeId,selector:'[data-typography-probe]'});
    const fonts=(await call('CSS.getPlatformFontsForNode',{nodeId})).fonts.filter(f=>f.glyphCount>0).map(f=>f.familyName);sample.platformFonts=fonts;
    assert.ok(fonts.length&&fonts.every(f=>/^Segoe UI(?: Semibold)?$/.test(f)),label+' rendered software glyphs: '+fonts.join(', '));
   }
  }finally{await evaluate('document.querySelector("[data-typography-probe]")?.removeAttribute("data-typography-probe")');report();}
 }
 async function surface(label,selector,shot=false){
  const opened=await evaluate(`(()=>{const d=[...document.querySelector(${JSON.stringify(selector)}).querySelectorAll('details')].filter(e=>!e.open);d.forEach((e,i)=>{e.open=true;e.setAttribute('data-typography-open',String(i))});return d.length})()`);
  try{
   await h.settle();await audit(label,selector,true);
   if(label==='new'||label==='saves'){
    const bounds=await evaluate('(()=>{const r=document.body.getBoundingClientRect();return {bodyTop:r.top+scrollY,bodyBottom:r.bottom+scrollY,height:innerHeight,background:getComputedStyle(document.body).backgroundColor}})()');
    layout.push({label,...bounds});
    assert.ok(bounds.bodyTop<=0&&bounds.bodyBottom>=bounds.height-1,label+' dark page background must cover the viewport: '+JSON.stringify(bounds));
   }
   if(label==='experiment')await experimentFit();
   if(shot)await h.shot('locale-typography-'+label+'.png');
  }
  finally{if(opened)await evaluate('for(const e of document.querySelectorAll("[data-typography-open]")){e.open=false;e.removeAttribute("data-typography-open")}');}
 }
 async function experimentFit(){
  const previous=await evaluate('({width:innerWidth,height:innerHeight})');
  try{
   await h.viewport(1920,1200);
   const fit=await evaluate(`(()=>{
    const e=document.getElementById('diagram-height-policy'),s=getComputedStyle(e),canvas=document.createElement('canvas'),c=canvas.getContext('2d');
    c.font=s.fontStyle+' '+s.fontWeight+' '+s.fontSize+' '+s.fontFamily;const text=e.selectedOptions[0].textContent.trim(),spacing=parseFloat(s.letterSpacing)||0;
    const nativeArrowReserve=24,measured=c.measureText(text).width+Math.max(0,text.length-1)*spacing;
    return {visible:e.checkVisibility(),text,font:c.font,measured,nativeArrowReserve,available:e.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)-nativeArrowReserve,width:innerWidth};
   })()`);
   layout.push({label:'experiment-height-policy-desktop',...fit});
   assert.ok(fit.visible&&fit.text.length>30,'Measure the actual expanded height-conversion option');
   assert.ok(fit.measured<=fit.available,'Full selected English height policy must fit after padding and native arrow: '+JSON.stringify(fit));
   await h.viewport(360,900);
   const narrow=await evaluate(`(()=>{
    const e=document.querySelector('.diagram-config-grid:has(#diagram-height-policy)'),r=e.getBoundingClientRect();
    const header=document.querySelector('.site-header').getBoundingClientRect(),main=document.getElementById('experiment-page').getBoundingClientRect();
    const navigation=[...document.querySelectorAll('.top-nav a,.top-nav button')].filter(n=>n.checkVisibility()).map(n=>({text:n.textContent.trim(),...n.getBoundingClientRect().toJSON()}));
    return {viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,left:r.left,right:r.right,clientWidth:e.clientWidth,scrollWidth:e.scrollWidth,header:header.toJSON(),main:main.toJSON(),navigation};
   })()`);
   layout.push({label:'experiment-height-policy-narrow',...narrow});
   assert.ok(narrow.documentWidth<=narrow.viewport+1&&narrow.left>=-1&&narrow.right<=narrow.viewport+1&&narrow.scrollWidth<=narrow.clientWidth+1,'Height-reference conditions must fit a narrow viewport: '+JSON.stringify(narrow));
   assert.ok(narrow.navigation.length&&narrow.navigation.every(r=>r.left>=narrow.header.left-1&&r.right<=narrow.header.right+1&&r.top>=narrow.header.top-1&&r.bottom<=narrow.header.bottom+1),'Every wrapped navigation item must remain inside the header: '+JSON.stringify(narrow));
   assert.ok(narrow.header.bottom<=narrow.main.top+1&&narrow.navigation.every(r=>r.bottom<=narrow.main.top+1),'Wrapped navigation must not overlap the experiment page: '+JSON.stringify(narrow));
   await h.shot('locale-typography-experiment-360.png');
  }finally{await h.viewport(previous.width,previous.height);}
 }
 async function panel(key){
  await h.close();
  if(['teach','library','coach','context'].includes(key)){
   if(await evaluate('innerWidth<1180'))await pointer('[data-workspace-action="mobile-pane"][data-value="reference"]');
   const page=key==='library'?'manual':'guide';
   await pointer('[data-workspace-action="page"][data-value="'+page+'"]');
   if(page==='guide')await pointer('[data-workspace-action="guide-section"][data-value="'+(key==='coach'?'coach':'context')+'"]');
   assert.equal(await evaluate('document.querySelector(".workspace-shell").dataset.leftPage'),page);
   assert.equal(await evaluate('document.getElementById("workspace-layer").open'),false);
   return '.workspace-left-page[data-reader-page="'+page+'"]';
  }
  if(key==='tools')await pointer('#workspace-tools-link');
  else if(key==='order')await pointer('.workspace-toolbar .workspace-menus [data-value="order"]');
  else if(key==='motion'){
   if(await evaluate('innerWidth<1180'))await pointer('[data-workspace-action="mobile-pane"][data-value="reference"]');
   await pointer('[data-workspace-action="page"][data-value="observation"]');
   assert.equal(await evaluate('document.getElementById("workspace-layer").open'),false);
   assert.equal(await evaluate('document.querySelector(".workspace-observation-foot #speed-select").checkVisibility()'),true);
   return '.workspace-observation-foot';
  }
  else{
   await pointer('#workspace-tools-link');
   await pointer('#workspace-layer .workspace-layer-panel[data-panel="tools"] [data-workspace-action="open"][data-value="'+key+'"]');
  }
  assert.equal(await evaluate('document.getElementById("workspace-layer").dataset.panel'),key);
  assert.equal(await evaluate('document.querySelector("#workspace-layer [data-panel='+key+']").checkVisibility()'),true);
  return '#workspace-layer';
 }
 const before=await h.capture();
 try{
  await call('DOM.enable');await call('CSS.enable');
  await evaluate('LAB.application.navigate("main")');await h.settle();
  for(const station of ['trace','block','inspect','edge']){
   await pointer('.workspace-stations [data-value="'+station+'"]');
   await surface('workbench-'+station,'#main',station==='edge');
  }
  for(const key of ['order','tools','teach','section','assessment','review','history','polishing','maintenance','daily','faults','bevel','size','traceError','calibration','coach','library','context','motion']){
   const selector=await panel(key);await surface('destination-'+key,selector,['order','library','maintenance'].includes(key));
  }
  await h.close();
  for(const [key,selector] of [['experiment','#experiment-page'],['new','#new-page'],['saves','#saves-page']]){
   await evaluate('LAB.application.navigate('+JSON.stringify(selector.slice(1))+')');await h.settle();
   if(key==='new'||key==='saves')for(let i=0;i<100&&!await evaluate('!!document.querySelector('+JSON.stringify(selector+' .system-fields')+')');i++)await h.sleep(25);
   await surface(key,selector,true);
  }
  await pointer('#saves-page [data-shell="profile-create"]');
  assert.equal(await evaluate('document.getElementById("shell-dialog").open'),true);
  await surface('save-dialog','#shell-dialog');await pointer('#shell-cancel');
  await evaluate('LAB.application.navigate("main")');await h.settle();
  await pointer('.top-nav [data-action="settings"]');await surface('settings','#settings-dialog',true);
  await evaluate('document.getElementById("settings-dialog").close()');
  await pointer('.top-nav [data-action="support"]');await surface('support','#support-dialog');
  await evaluate('document.getElementById("support-dialog").close()');
  assert.equal(await h.capture(),before,'Typography navigation and expanded details do not mutate the exercise');
  return {audit,report};
 }finally{report();}
};

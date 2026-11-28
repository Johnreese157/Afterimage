'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
module.exports=async({root,file,call,evaluate,click,select,version,errors,requests,restartBrowser,skipBoot})=>{
 const checks=[],findings=[],check=async(name,fn)=>{await fn();checks.push(name);console.log('PASS',name);};
 let typography,lcdConditions;
 const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
 const wait=async(expression)=>{for(let i=0;i<160;i++){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,50));}throw Error('Timed out: '+expression);};
 const switchLanguage=async language=>{await click('[data-action="settings"]');await click('[data-language-choice="'+language+'"]');await evaluate('document.getElementById(AfterimagePreferences.status().dirty?"desktop-apply":"desktop-revert").click()');await settle();};
 const action=name=>click('[data-action="'+name+'"]');
 const state=()=>evaluate('JSON.stringify(LAB.application.capture())');
 async function scan(label,language,selector='body'){
  if(language==='en'&&typography)await typography.audit(label,selector);
  const rows=await evaluate(`(()=>{
   const root=document.querySelector(${JSON.stringify(selector)}),out=[],inspect=(value,e,attr='')=>{
    if(!value?.trim())return;
    if(attr==='aria-label'&&e.matches('.machine-key[data-device-key]')){const legend=e.querySelector('[data-locale-verbatim]')?.textContent;if(legend&&value.startsWith(legend+' · '))value=value.slice(legend.length+3);}
    const workorder=e.closest('[data-workorder-id]'),customer=workorder&&LAB.localeCatalog.customers[workorder.dataset.workorderId];
    const prefix=customer?customer.number+' - '+customer.names[1]+' - ':'';
    // Names retain their canonical romanization (Do-yun, Min-seo); the complete
    // name/title binding is checked separately for every case and language.
    const prose=prefix&&value.startsWith(prefix)?value.slice(prefix.length):value;
    if(${language==='en'}&&!e.closest('code,pre,[data-locale-verbatim]')&&prose!==LAB.locale.englishCase(prose))out.push({kind:'English casing',text:value,tag:e.tagName,id:e.id,attr});
    // Keep exact physical legends, mode/field codes and JSON input literals.
    // These are references to controls/data, not an exemption for English prose.
    // Keyboard names are allowed only in the boot shortcut hint.
    const text=value.trim(),withoutIdentifiers=text.replace(/\\b(?:AFTERIMAGE|IRIS PRECISION|DATA SET|MENU|SELECT|SIZ|B CRV|G CRV|FPD|DEP|WID|PNT|BF|LENS|FRAME|MODE|POL|FC|MEM|LAYOUT|RETOUCH|SFB|CHUCK|START|STOP|ACT|PAS|AUT|GUI|EX|GLS|SOFT|REAR|PD|BT|DBL|JSON|null|true)\\b/g,'').replace(/\\b(?:LE[-—]?\\d+[A-Z]*(?:-OME-K)?|FE-100|PLB(?:-2R)?|PL4|PC|CE-1|F45|FP-100|WA\\d+[A-Z]?|RH-?20|40341-P902K|\\d+-[A-Z]\\d+|RS232C|US\\d+[A-Z]|SX)\\b/g,'').replace(/\\bv?\\d+(?:\\.\\d+)+\\b/g,'').replace(/\\b(?:cos|sin|tan)\\b/g,'').replace(e.id==='boot-skip-help'?/\\b(?:Enter|Esc)\\b/g:/(?!)/g,'');
    if(${language==='en'?'/\\p{Script=Han}/u.test(text)':'/[A-Za-z]{2,}/.test(withoutIdentifiers)'})out.push({text,tag:e.tagName,id:e.id,attr});
   };
   const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
   while(walker.nextNode()){
    const n=walker.currentNode,e=n.nodeType===3?n.parentElement:n;if(!e||e.closest('script,style,[data-user-content],[data-locale-ignore]'))continue;
    if(n.nodeType===3){if(!e.closest('textarea,[data-locale-verbatim]')&&!(e.closest('.lcd-screen text')&&!e.closest('[data-lcd-message]')&&(!e.closest('[data-lcd-menu]')||document.documentElement.lang==='en')&&!/\\p{Script=Han}/u.test(n.nodeValue)))inspect(n.nodeValue,e);}else for(const attr of ['title','aria-label','aria-description','placeholder','alt'])inspect(e.getAttribute(attr),e,attr);
   }return out;
  })()`);
  if(rows.length)findings.push({label,language,rows});
  if(language==='ja'){const missing=await evaluate('LAB.locale.missing()');if(missing.length)findings.push({label,language,missing});await evaluate('LAB.locale.resetMissing()');}
  return rows;
 }
 async function shot(name,selector){
  await evaluate(`LAB.application.reveal(${JSON.stringify(selector)});document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center',behavior:'instant'})`);await settle();
  const clip=await evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:1}})()`);
  if(selector==='#handling-display'){
   const fit=await evaluate(`(()=>{const e=document.getElementById('handling-display'),r=e.getBoundingClientRect();return {width:r.width,content:e.scrollWidth,client:e.clientWidth,right:r.right,viewport:innerWidth};})()`);
   assert.ok(fit.content<=fit.client+1&&fit.right<=fit.viewport+1,JSON.stringify(fit));
  }
  const out=await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});fs.writeFileSync(path.join(root,'test-results',name),Buffer.from(out.data,'base64'));
 }
 try{
 await evaluate('document.documentElement.style.scrollbarGutter="stable"');
 lcdConditions=await require('./lcd-conditions-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});
 await check('Settings switch all three languages without resetting the device or marking it dirty',async()=>{
  const before=await state(),status=await evaluate('LAB.application.status()');
  for(const language of ['en','ja','zh-CN','en']){await switchLanguage(language);assert.equal(await state(),before);assert.deepEqual(await evaluate('LAB.application.status()'),status);assert.equal(await evaluate('document.documentElement.lang'),language);}
 });
 await check('English main menu, workbench, settings and accessibility labels are inspected',async()=>{
  await scan('menu','en');await click('.top-nav [data-page="main"]');await settle();await scan('workbench','en');assert.doesNotMatch(await evaluate(`document.querySelector("meta[name=description]").content`),/\p{Script=Han}/u);await shot('locale-workbench-en.png','.faithful-panel');
  assert.match(await evaluate('document.getElementById("machine-feedback").textContent'),/^Edger State: Waiting For Outline Data/);
  const before=await state();
  await evaluate(`(()=>{const p=document.createElement('section');p.id='casing-fixture';p.innerHTML='<p title="open the cover">close the soundproof cover, then load it.</p><code>schemaVersion monoPD sin(x)</code><span data-user-content>my draft / van den berg</span><span data-locale-verbatim>10 mm</span><textarea>my saved field</textarea>';document.body.append(p);})()`);await settle();
  assert.deepEqual(await evaluate(`(()=>{const p=document.getElementById('casing-fixture');return [p.querySelector('p').textContent,p.querySelector('p').title,p.querySelector('code').textContent,p.querySelector('[data-user-content]').textContent,p.querySelector('[data-locale-verbatim]').textContent,p.querySelector('textarea').value]})()`),['Close The Soundproof Cover, Then Load It.','Open The Cover','schemaVersion monoPD sin(x)','my draft / van den berg','10 mm','my saved field']);
  await evaluate('document.querySelector("#casing-fixture p").textContent="cover open · not clamped"');await settle();
  assert.equal(await evaluate('document.querySelector("#casing-fixture p").textContent'),'Cover Open · Not Clamped');
  await evaluate('document.getElementById("casing-fixture").remove()');assert.equal(await state(),before);
  await shot('locale-title-case-feedback.png','.workspace-feedback');
 });
 await check('Original interface, physical key and nameplate fonts are restored in all languages',async()=>{
  await switchLanguage('en');const before=await state();
  await call('Emulation.setDeviceMetricsOverride',{width:1920,height:1200,deviceScaleFactor:1,mobile:false});await settle();
  await call('DOM.enable');await call('CSS.enable');
  const platformFonts=async selector=>{
   await evaluate(`LAB.application.reveal(${JSON.stringify(selector)})`);await settle();
   const {root:doc}=await call('DOM.getDocument');const {nodeId}=await call('DOM.querySelector',{nodeId:doc.nodeId,selector});assert.ok(nodeId,selector);
   return (await call('CSS.getPlatformFontsForNode',{nodeId})).fonts.filter(f=>f.glyphCount>0).map(f=>f.familyName);
  };
  for(const selector of ['#practice-mode-note','.top-nav [data-page="main"]']){
   assert.deepEqual(await platformFonts(selector),['Segoe UI'],selector+' renders the original English interface font');
  }
  const originalMono=async(selector,mixed=false)=>{const fonts=await platformFonts(selector),native=f=>['Consolas','Cascadia Mono'].includes(f);assert.ok(fonts.some(native)&&fonts.every(mixed?f=>!/Courier/.test(f):native),selector+': '+fonts);};
  let lettering;
  for(const language of ['en','zh-CN','ja']){
   await switchLanguage(language);
   for(const selector of ['.original-keyboard [data-action="screen"]>span','.original-keyboard [data-action="start"]>span','.original-keyboard [data-action="load"]>span','.machine-top h1','.tracer-panel [data-side="L"] text','.tracer-panel [data-side="R"] text'])await originalMono(selector);
   await originalMono('#device-model-label',language!=='en');
   const fonts=await evaluate(`(()=>{const selectors=['.machine-maker','.machine-top h1','.machine-top h1>span','#device-model-label','.original-keyboard .machine-key>span','.tracer-panel svg text'];return selectors.flatMap(s=>[...document.querySelectorAll(s)].map(e=>{const f=getComputedStyle(e);return {selector:s,family:f.fontFamily,size:f.fontSize,weight:f.fontWeight,spacing:f.letterSpacing,lineHeight:f.lineHeight}}))})()`);
   if(lettering)assert.deepEqual(fonts,lettering,'Physical lettering is independent of system language');lettering=fonts;
   assert.ok(fonts.every(f=>/Cascadia Mono/.test(f.family)&&!/Courier/.test(f.family)),JSON.stringify(fonts));
   await shot('locale-original-keyboard-'+language+'.png','.original-keyboard');
   await shot('locale-original-nameplate-'+language+'.png','.machine-top');
  }
  await switchLanguage('en');
  const retained=await evaluate(`(()=>{const selectors=['#lcd .lcd-screen','.window-toolbar','.handling-display','#menu-title','#simulations-title','#continue-reason','#boot-title','#boot-diagnostics'];return selectors.map(s=>({selector:s,font:getComputedStyle(document.querySelector(s)).fontFamily}))})()`);
  for(const item of retained)assert.doesNotMatch(item.font,/^"?Courier/,JSON.stringify(item));
  await originalMono('#lcd [data-lcd-field="FPD"]');
  await shot('locale-original-fonts-workbench.png','.machine');
  await select('topic-select','size');await shot('locale-original-fonts-learning.png','.learning-card');
  await click('[data-action="settings"]');const headingFonts=await platformFonts('#settings-title');assert.ok(headingFonts.length&&headingFonts.every(f=>/^Segoe UI(?: Semibold)?$/.test(f)),headingFonts.join(', '));await shot('locale-original-fonts-settings.png','#settings-dialog');await evaluate('document.getElementById("settings-dialog").close()');
  await evaluate('LAB.application.navigate("menu-page")');await settle();assert.ok((await platformFonts('#menu-title')).every(f=>f!=='Courier New'));await evaluate('LAB.application.navigate("main")');
  typography=await require('./typography-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests});
  assert.equal(await state(),before,'Typography and navigation do not mutate the exercise');
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await settle();
 });
 await check('Original brand artwork, layout codes and physical keys are invariant across languages',async()=>{
  const expected=['LENS','FRAME','MODE','POL','FC','R/L','RETOUCH','SFB','CHUCK','START','STOP','MENU','SELECT','DATA SET'];
  let shape;
  for(const lang of ['zh-CN','en','ja']){
   await switchLanguage(lang);await action('reset');
   assert.deepEqual(await evaluate('[...document.querySelectorAll(".original-keyboard .machine-key>span")].map(e=>e.textContent)'),expected);
   assert.equal(await evaluate('document.querySelectorAll(".original-keyboard button small").length'),0);
   assert.equal(await evaluate('[...document.querySelectorAll(".original-keyboard button[data-device-key]")].every(e=>{const legend=e.querySelector("[data-locale-verbatim]")?.textContent;return !legend||e.getAttribute("aria-label").startsWith(legend+" · ")})'),true);
   assert.deepEqual(await evaluate('[...document.querySelectorAll("#lcd [data-lcd-field] text:first-of-type")].map(e=>e.textContent)'),['FPD','½PD','BT↕','SIZ','ACT','MEM']);
   assert.equal(await evaluate('document.querySelector("#lcd [data-lcd-conditions]").textContent'),'PLA MTL AUT');
   assert.equal(await evaluate('document.querySelector(".lcd-caption span:last-child").textContent'),'');
   assert.ok(await evaluate('document.querySelector(".machine-maker").textContent.startsWith("IRIS PRECISION")'));
   const brand=await evaluate('document.querySelector(".brand-english").outerHTML');if(shape)assert.equal(brand,shape);shape=brand;
   assert.equal(await evaluate('document.querySelector(".brand-english").checkVisibility()'),true);
   assert.equal(await evaluate('document.querySelectorAll(".brand-chinese").length'),0);
   assert.deepEqual(await evaluate('[...document.querySelectorAll(".tracer-panel svg text")].map(e=>e.textContent)'),['L','R']);assert.equal(await evaluate('document.querySelectorAll(".tracer-panel button small").length'),0);assert.equal(await evaluate('document.querySelectorAll(".machine-spec>span").length'),0);await shot('locale-tracer-keys-'+lang+'.png','.tracer-panel');
   const fonts=await evaluate('[...document.querySelectorAll(".original-keyboard button>span")].map(e=>getComputedStyle(e).fontFamily)');assert.equal(new Set(fonts).size,1);
   await action('screen');assert.equal(await evaluate('document.querySelector("[data-menu-item=PD_ADJUST] text:nth-of-type(2)").textContent'),lang==='en'?'PD Adjustment':lang==='ja'?'瞳孔間距離校正':'瞳距校正');
   await shot('locale-native-menu-'+lang+'.png','#lcd');await action('reset');await shot('locale-brand-'+lang+'.png','.brand');
  }
  const original=await evaluate('LAB.application.capture().payload');
  try{
   for(const [id,screen,translations] of [
    ['halfeye-centered','HALF_EYE',{'zh-CN':'请换用小框专用夹具',en:'Use The Small-Frame Chuck',ja:'小天地用チャックを使用してください'}],
    ['groove-too-thin','THICKNESS',{'zh-CN':'镜片厚度不足',en:'Insufficient Lens Thickness',ja:'レンズの厚み不足'}]
   ]){
    const reached=await evaluate(`(()=>{const S=LAB.session;let c=S.create(${JSON.stringify(id)},'guided','PLB-2R');
     for(const e of [{type:'TRACE',source:'PATTERN',side:'R'},{type:'DATA'},{type:'BLOCK',mode:'ACT',cup:'lens'},{type:'MOUNT'},{type:'CHUCK'},{type:'COVER',closed:true},{type:'START'}])c=S.dispatch(c,e);
     if(${JSON.stringify(screen)}==='THICKNESS'){if(c.state.screen==='HALF_EYE')c=S.dispatch(c,{type:'START'});c=S.dispatch(c,{type:'FINISH'});}
     LAB.application.prepare(S.export(c)).commit(false);return c.state.screen;})()`);
    assert.equal(reached,screen,'Warning must come from actual device events');
    const before=await state();
    for(const lang of ['zh-CN','en','ja','zh-CN']){
     await switchLanguage(lang);await scan('device-warning:'+screen,lang,'#lcd');
     assert.equal(await evaluate('document.querySelector("#lcd [data-lcd-message]").textContent'),translations[lang]);
     assert.equal(await state(),before,'Language changes preserve the paused device and session');
     assert.deepEqual(await evaluate('[...document.querySelectorAll(".original-keyboard .machine-key>span")].map(e=>e.textContent)'),expected);
     for(const width of [360,1440]){
      await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
      await evaluate('LAB.application.reveal("#lcd")');await settle();
      assert.equal(await evaluate('(()=>{const t=document.querySelector("#lcd [data-lcd-message]"),b=t.getBBox();return t.checkVisibility()&&b.x>=0&&b.x+b.width<=640&&b.y>=0&&b.y+b.height<=360&&Math.abs(b.x+b.width/2-320)<1;})()'),true,screen+'/'+lang+'/'+width);
     }
     await shot('locale-warning-'+screen+'-'+lang+'.png','#lcd');
    }
   }
  }finally{await evaluate(`LAB.application.prepare(${JSON.stringify(original)}).commit(false)`);}
 });
 await check('Geometry uses original letter markers with translated legends and unchanged colors',async()=>{
  let optics;
  for(const lang of ['zh-CN','en','ja']){
   await switchLanguage(lang);await action('reset');
   await evaluate('(()=>{const e=document.getElementById("geometry-guides");if(e&&!e.checked)e.click();})()');await settle();
   const marks=await evaluate('[...document.querySelectorAll("[data-geometry-point]")].map(e=>[e.dataset.geometryPoint,e.textContent])');
   assert.deepEqual(marks.flatMap(([code])=>code.split('/')).sort(),['B','C','G','P','T']);for(const [code,text] of marks)assert.equal(text,code);
   assert.deepEqual(await evaluate('[...document.querySelectorAll(".geometry-legend b")].map(e=>e.textContent)'),['G','T','P','B','C']);
   const colors=await evaluate('[...document.querySelectorAll("[data-geometry-point]")].map(e=>getComputedStyle(e).fill)');if(optics)assert.deepEqual(colors,optics);optics=colors;
   await shot('locale-geometry-'+lang+'.png','#lab-stage');
  }
 });
 await check('All 51 teaching topics are inspected in all three languages',async()=>{
  const topics=await evaluate('[...document.querySelectorAll("#topic-select option")].map(o=>o.value)');assert.equal(topics.length,51);
  for(const language of ['en','zh-CN','ja']){await switchLanguage(language);for(const topic of topics){await select('topic-select',topic);await scan('topic:'+topic,language,'#help-content');}}
 });
 await check('All three languages cover every built-in work order without changing preset data',async()=>{
  const cases=await evaluate('LAB.data.cases.map(c=>c.id)'),before=await evaluate('JSON.stringify(LAB.data.cases)');
  for(const language of ['en','zh-CN','ja']){await switchLanguage(language);for(const id of cases){
   await select('case-select',id);await settle();await scan('work-order:'+id,language,'#work-order');
   const actual=await evaluate(`(()=>{const c=LAB.data.cases.find(c=>c.id===${JSON.stringify(id)}),power=v=>(v>0?'+':'')+v.toFixed(2);
    return {title:LAB.locale.workorderTitle(c.title,c.id),full:document.querySelector('#case-info h3').textContent,summary:document.querySelector('.workspace-reference-heading strong').textContent,option:document.getElementById('case-select').selectedOptions[0].textContent,
     values:[...document.querySelectorAll('.workspace-rx-table tbody tr')].map(row=>[...row.querySelectorAll('td')].map(cell=>cell.textContent)),
     expected:['R','L'].map(eye=>{const p=c.lens.prescription[eye];return [power(p.sphere),power(p.cylinder),p.cylinder===0?'—':p.axis+'°',power(p.add),c.truth.monoPD[eye].toFixed(2),c.truth.height[eye].toFixed(1)];})};})()`);
   assert.equal(actual.full,actual.title);assert.equal(actual.summary,actual.title);assert.equal(actual.option,actual.title);assert.deepEqual(actual.values,actual.expected);
  }}
  assert.equal(await evaluate('JSON.stringify(LAB.data.cases)'),before);
  for(const language of ['en','zh-CN','ja']){await switchLanguage(language);for(const shape of ['pol-circle','pol-square']){await action(shape);await scan('standard-work-order:'+shape,language,'#work-order');assert.equal(await evaluate('document.querySelector("#work-order h3").hasAttribute("data-user-content")'),false);}}
  await action('custom-job');await evaluate('document.getElementById("job-name").value="自填 PD / Job";document.getElementById("job-name").dispatchEvent(new Event("input",{bubbles:true}))');await action('apply-job');await settle();
  for(const language of ['en','zh-CN','ja']){await switchLanguage(language);assert.equal(await evaluate('document.querySelector("#work-order h3").textContent'),'自填 PD / Job');await scan('custom-work-order',language,'#work-order');}
  await select('case-select',cases[0]);

 });
 await check('All device parameter and adjustment menus fit the display in all three languages',async()=>{
  for(const language of ['zh-CN','en','ja']){await switchLanguage(language);
   for(const [screen,count] of [['MENU',7],['PARAM',24],['SFB_SETTINGS',13],['COUNTER',8]]){
    await action('reset');await action('screen');if(screen==='PARAM')await action('screen');if(screen==='COUNTER')await action('form');if(screen==='SFB_SETTINGS'){for(let i=0;i<6;i++)await action('down');await action('form');}
    for(let i=0;i<count;i++){await scan('menu:'+screen+':'+i,language,'#lcd');
     const bounds=await evaluate(`([...document.querySelectorAll('#lcd [data-menu-item]')].map(row=>{const t=[...row.querySelectorAll('text')],b=t[1].getBBox(),v=t[2]?.getBBox();return {label:t[1].textContent,valid:!v||!t[2].textContent||b.x+b.width+10<=v.x};}))`);
     assert.ok(bounds.every(b=>b.valid),screen+':'+JSON.stringify(bounds));await action('down');}
   }
   await action('reset');await shot('locale-lcd-'+language+'.png','#lcd');
   const labels=await evaluate(`(()=>{const svg=document.querySelector('#lcd svg');return [...svg.querySelectorAll('[data-lcd-field]')].map(g=>{const t=[...g.children].filter(e=>e.tagName==='text'),label=t[0].getBBox(),value=t.at(-1).getBBox();return {name:t[0].textContent,valid:t.at(-1).textContent===''||label.x+label.width+10<=value.x};});})()`);
   assert.ok(labels.every(x=>x.valid),JSON.stringify(labels));
  }
 });
 await check('Native height and frame codes stay distinct from translated explanations',async()=>{
  await switchLanguage('zh-CN');await action('reset');
  assert.equal(await evaluate('document.querySelector("[data-lcd-field=HEIGHT] text").textContent'),'BT↕');
  for(let i=0;i<2;i++)await action('frame');
  assert.match(await evaluate('document.querySelector("[data-lcd-conditions]").textContent'),/PNT/);
  assert.doesNotMatch(await evaluate('document.querySelector("[data-lcd-conditions]").textContent'),/尖顶/);
 });
 await check('A paused teaching demonstration retains its step and state when language changes',async()=>{
  await select('topic-select','tracing');await click('#help-content [data-action="demo-start"]');await action('demo-pause');
  const before=await evaluate('LAB.application.status()'),progress=await evaluate('document.querySelector("#demo-progress").textContent.match(/\\d+\\s*\\/\\s*\\d+/)?.[0]');
  for(const language of ['en','zh-CN','ja']){await switchLanguage(language);await scan('paused-demo',language,'#demo-controls');assert.deepEqual(await evaluate('LAB.application.status()'),before);assert.equal(await evaluate('document.querySelector("#demo-progress").textContent.match(/\\d+\\s*\\/\\s*\\d+/)?.[0]'),progress);}
  await action('demo-exit');
 });
 await check('Tracer and dressing animation captions follow all three languages',async()=>{
  for(const language of ['zh-CN','en','ja']){await switchLanguage(language);
   for(const source of ['FRAME','DUMMY','PATTERN']){
    await action('reset');await select('trace-source',source);await action('trace-install');await action('trace-finish');
    await scan('tracer-ready:'+source,language,'#handling-display');
    await evaluate(`document.querySelector('[data-action="trace"][data-side="R"]').click()`);
    await new Promise(r=>setTimeout(r,250));await scan('tracer-active:'+source,language,'#handling-display');
    assert.equal(await evaluate('document.querySelector(".tracing-scene").hidden'),false);
    await action('trace-finish');await scan('tracer-complete:'+source,language,'#handling-display');
    if(source==='DUMMY')await shot('locale-tracer-'+language+'.png','#handling-display');
   }
   await action('reset');await action('screen');await action('down');await action('form');
   await select('dress-wheel','FINISH');await select('dress-tool','WA320K');await action('dress-select');
   await scan('dressing-preview',language,'#handling-display');await shot('locale-dressing-'+language+'.png','#handling-display');
   await action('stop');await action('reset');
  }
 });
 await check('Language changes preserve an active processing transaction',async()=>{
  await select('case-select',await evaluate('LAB.data.cases[0].id'));await action('reset');
  for(const a of ['trace','load','block','mount','clamp','cover','start'])await action(a);
  assert.ok(await evaluate('JSON.parse(LAB.application.capture().payload).events.some(e=>e.type==="START")'));
  const intact=await evaluate(`(()=>{const before=JSON.stringify(LAB.application.capture());for(const lang of ['en','zh-CN','ja'])document.querySelector('[data-language-choice="'+lang+'"]').click();return before===JSON.stringify(LAB.application.capture());})()`);
  assert.equal(intact,true);await action('stop');await action('reset');
 });
 await check('Experiment drafts and authoritative session payload survive language changes',async()=>{
  await action('reset');await action('trace');await action('load');await click('[data-page="experiment-page"]');await settle();
  await evaluate('document.getElementById("diagram-value").value="22";document.getElementById("diagram-value").dispatchEvent(new Event("input",{bubbles:true}))');
  const before=await state(),value=await evaluate('document.getElementById("diagram-value").value');
  for(const language of ['en','zh-CN','ja']){await switchLanguage(language);assert.equal(await state(),before);assert.equal(await evaluate('document.getElementById("diagram-value").value'),value);await scan('experiment',language,'#experiment-page');const codes=await evaluate('[...document.querySelectorAll(".diagram-callout text")].map(e=>e.textContent)');assert.ok(codes.length);for(const code of codes)assert.match(code,/^[GTBPAC][01]?(?:\/[GTBPAC][01]?)*$/);await shot('locale-experiment-'+(language==='zh-CN'?'zh':language)+'.png','#diagram-panel');}
  await evaluate('document.getElementById("diagram-value").value="70";document.getElementById("diagram-value").dispatchEvent(new Event("input",{bubbles:true}))');await settle();
  for(const language of ['en','zh-CN','ja']){
   await switchLanguage(language);
   const codes=await evaluate('[...document.querySelectorAll(".diagram-callout text")].map(e=>e.textContent)');assert.ok(codes.some(c=>c.includes('0'))&&codes.some(c=>c.includes('1')),JSON.stringify(codes));
   const boxes=await evaluate('[...document.querySelectorAll(".diagram-callout text")].map(e=>{const b=e.getBBox();return {x:b.x,y:b.y,w:b.width,h:b.height}})');
   for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j];assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,'letter markers overlap');}
   assert.equal(await state(),before);await shot('locale-comparison-'+language+'.png','#diagram-panel');
  }
  await click('[data-page="main"]');
 });
 await check('User-entered operator and save names stay unchanged across languages and successful storage',async()=>{
  const previousOwner=await evaluate('LAB.shell.status().operatorId');
  await evaluate('LAB.application.navigate("saves-page")');await wait('!!document.querySelector("[data-shell=profile-create]")');
  await click('[data-shell="profile-create"]');await wait('document.getElementById("shell-dialog").open');
  await evaluate('document.getElementById("shell-name").value="操作员 PD / Operator"');await click('#shell-confirm');await wait('LAB.shell.status().operatorId!=='+JSON.stringify(previousOwner)+'||document.getElementById("shell-dialog").open');
  if(await evaluate('document.getElementById("shell-dialog").open'))await click('#shell-discard');
  await wait('LAB.shell.status().operatorId!=='+JSON.stringify(previousOwner));
  await click('[data-shell="save-as"]');await wait('document.getElementById("shell-dialog").open');await evaluate('document.getElementById("shell-name").value="镜片 BT / Lens"');await click('#shell-confirm');await wait('!!LAB.shell.status().slotId&&!LAB.shell.status().saveBusy');
  for(const language of ['en','zh-CN','ja']){await switchLanguage(language);assert.ok(await evaluate('[...document.querySelectorAll("[data-user-content]")].some(e=>e.textContent==="镜片 BT / Lens")'));assert.ok(await evaluate('document.getElementById("continue-reason").textContent.includes("操作员 PD / Operator")'));await scan('saved-profile',language,'#saves-page');}
  assert.equal(await evaluate('LAB.application.status().dirty'),false);
 });
 await check('The save name and a user-entered rename draft survive language changes and archive refresh',async()=>{
  const current=await evaluate('({owner:LAB.shell.status().operatorId,slot:LAB.shell.status().slotId,payload:LAB.application.capture().payload})');
  await evaluate('LAB.application.navigate("new-page")');await wait('!!document.getElementById("new-case")');
  assert.equal(await evaluate('document.getElementById("new-name")'),null,'Another work order does not request another save name');
  assert.equal(await evaluate('document.getElementById("new-operator")'),null,'New practice no longer splits operator selection from the save');
  assert.equal(await evaluate('LAB.shell.status().operatorId'),current.owner);
  await evaluate('LAB.application.navigate("saves-page")');await wait('!!document.querySelector("#archive-list [data-shell=rename]")');
  await click('#archive-list [data-shell="rename"][data-slot="'+current.slot+'"]');await wait('document.getElementById("shell-dialog").open');
  assert.equal(await evaluate('document.getElementById("shell-name").value'),'镜片 BT / Lens');
  await evaluate('document.getElementById("shell-name").value="用户 PD / Draft"');
  for(const language of ['en','zh-CN','ja']){await switchLanguage(language);assert.equal(await evaluate('document.getElementById("shell-name").value'),'用户 PD / Draft');}
  await click('[data-shell="storage-retry"]');await wait('LAB.shell.status().storage==="READY"');await settle();
  assert.equal(await evaluate('document.getElementById("shell-name").value'),'用户 PD / Draft');await click('#shell-cancel');
  assert.deepEqual(await evaluate('({owner:LAB.shell.status().operatorId,slot:LAB.shell.status().slotId,payload:LAB.application.capture().payload})'),current,'Draft editing and refresh leave the current player and controller intact');
 });
 await check('All three languages remain usable at desktop and narrow viewport widths',async()=>{
  for(const language of ['en','zh-CN','ja']){await switchLanguage(language);await evaluate('LAB.application.navigate("main")');
   for(const width of [360,1440]){await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await settle();assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'));
    const clipped=await evaluate(`([...document.querySelectorAll('.original-keyboard button span,.original-keyboard button small')].filter(e=>{if(!e.checkVisibility())return false;const p=e.closest('button').getBoundingClientRect(),r=document.createRange();r.selectNodeContents(e);return [...r.getClientRects()].some(b=>b.left<p.left-1||b.right>p.right+1||b.top<p.top-1||b.bottom>p.bottom+1);}).map(e=>e.textContent))`);assert.deepEqual(clipped,[],language+'/'+width);
    const labels=await evaluate(`(()=>{
     const out=[];for(const e of document.querySelectorAll('.manual-handling-controls button,.operation-guide button,.case-column button,#work-order button,.top-nav a')){
      if(!e.checkVisibility())continue;const p=e.getBoundingClientRect(),w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);
      while(w.nextNode()){if(!w.currentNode.textContent.trim())continue;const r=document.createRange();r.selectNodeContents(w.currentNode);if([...r.getClientRects()].some(b=>b.width&&(b.left<p.left-1||b.right>p.right+1||b.top<p.top-1||b.bottom>p.bottom+1)))out.push(e.textContent.trim());}
     }return out;
    })()`);assert.deepEqual(labels,[],language+'/'+width+' control glyphs stay inside buttons');
    await evaluate('document.activeElement?.blur()');await shot('locale-panel-'+language+'-'+width+'.png','.faithful-panel');}
  }
 });
 await check('Local Terminal opens system language settings at desktop and phone widths',async()=>{
  for(const language of ['zh-CN','en','ja']){
   await switchLanguage(language);await evaluate('LAB.application.navigate("menu-page")');
   for(const width of [360,1440]){
    await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await settle();
    await scan('terminal:'+width,language,'#menu-page');await shot('locale-terminal-'+language+'-'+width+'.png','#menu-page');
    await click('#menu-page [data-action="settings"]');await click('[data-settings-tab=language]');await settle();
    assert.equal(await evaluate('document.getElementById("settings-dialog").open'),true);
    assert.equal(await evaluate('document.querySelectorAll("[data-language-choice]").length'),3);
    const fit=await evaluate(`(()=>{const d=document.getElementById('settings-dialog'),r=d.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&d.scrollWidth<=d.clientWidth+1&&[...d.querySelectorAll('[data-preference-step="language"],#preference-language-value')].every(e=>e.checkVisibility()&&e.scrollWidth<=e.clientWidth+1);})()`);
    assert.equal(fit,true,language+'/'+width);assert.equal(await evaluate('document.getElementById("settings-title").textContent'),language==='en'?'Settings':language==='ja'?'設定':'设置');await scan('settings:'+width,language,'#settings-dialog');
    await shot('locale-settings-'+language+'-'+width+'.png','#settings-dialog');await evaluate('document.getElementById("settings-dialog").close()');
   }
  }
 });
 await check('Browser restart remembers English and Japanese and always enters Local Terminal after boot',async()=>{
  for(const language of ['en','ja']){await switchLanguage(language);await evaluate('LAB.application.navigate("experiment-page")');await restartBrowser(pathToFileURL(file).href+'#experiment-page');await wait('!!globalThis.LAB?.shell?.status().ready');
  assert.equal(await evaluate('document.documentElement.lang'),language);assert.equal(await evaluate('LAB.application.status().page'),'boot-page');assert.equal(await evaluate('document.querySelector("#boot-brand .brand-english").checkVisibility()'),true);await skipBoot();await wait('LAB.application.status().page==="menu-page"');
  assert.equal(await evaluate('document.getElementById("menu-title").firstChild.nodeValue.trim()'),language==='en'?'Local Terminal':'ローカル端末');if(language==='en')assert.doesNotMatch(await evaluate('document.getElementById("boot-diagnostics").textContent'),/\p{Script=Han}/u);else{await scan('japanese-boot',language,'#boot-page');assert.doesNotMatch(await evaluate('document.getElementById("boot-diagnostics").textContent'),/[A-Za-z]{2,}/);}assert.equal(await evaluate('LAB.shell.status().storage'),'READY');}
 });
 await check('Every audited authored text and accessibility label uses its selected language',async()=>{
  // Prove that device-code exemptions still reject an untranslated sentence.
  const previous=findings.length;
  await evaluate(`(()=>{const p=document.createElement('section');p.id='language-marker-probe';p.innerHTML='<p>START・CHUCK・GUI・JSON・null・true</p><p>This sentence was not translated.</p>';document.body.append(p);})()`);
  const probe=await scan('marker-probe','ja','#language-marker-probe');
  assert.equal(probe.length,1,JSON.stringify(probe));assert.match(probe[0].text,/This sentence was not translated/);
  await evaluate('document.getElementById("language-marker-probe").remove()');findings.splice(previous);
  assert.deepEqual(findings,[],JSON.stringify(findings.slice(0,6)));
 });
 await check('Offline release has no external requests or runtime exceptions',()=>{assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);});
 fs.writeFileSync(path.join(root,'test-results/locale-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version.product,passed:checks.length,total:20,checks,errors,lcdConditions},null,2));
 }finally{typography?.report();fs.writeFileSync(path.join(root,'test-results/locale-audit.json'),JSON.stringify({checks,findings,errors},null,2));}
};

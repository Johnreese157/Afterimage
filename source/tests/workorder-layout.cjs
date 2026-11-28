// Work orders occupy a top layer. Long orders must not move the LCD or keypad.
const assert=require('node:assert/strict');
module.exports=async args=>{
 const h=require('./workspace-layout-helpers.cjs')(args),{evaluate,click,select}=h;
 await h.call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 for(const width of [320,430,600,760,1000,1100,1240,1440,1550,1920,2560]){
  await h.viewport(width,1200);await h.show('.original-keyboard');
  for(const long of [false,true]){
   const before=await h.capture(),lcd=await h.box('.lcd-bezel'),keys=await h.box('.keyboard-scroll');
   await h.open('order');await evaluate(`document.getElementById('work-order').style.paddingBottom=${JSON.stringify(long?'600px':'0px')}`);await h.settle();
   assert.deepEqual(await h.box('.lcd-bezel'),lcd);assert.deepEqual(await h.box('.keyboard-scroll'),keys);assert.equal(await h.capture(),before);
   assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'));
   const controls=await evaluate(`(()=>{const p=document.querySelector('#workspace-layer').getBoundingClientRect();return [...document.querySelectorAll('#work-order button,#work-order select')].filter(e=>e.checkVisibility()).map(e=>{const r=e.getBoundingClientRect();return r.left>=p.left&&r.right<=p.right})})()`);
   assert.ok(controls.length>4&&controls.every(Boolean));
   for(const selector of ['#practice-mode','[data-action="restore-session"]']){await evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);await h.settle();const r=await h.box(selector),p=await h.box('.workspace-layer-body');assert.ok(r.y>=p.y-1&&r.bottom<=p.bottom+1);}
   if(width===1440&&long)await h.shot('workorder-layer-long.png');
   await h.close();assert.equal(await h.capture(),before);assert.ok(keys.y>=lcd.bottom&&keys.y-lcd.bottom<=12,'LCD adjacent to keypad');
   h.checks.push({width,long,keys,lcd});console.log('PASS work-order layer',width,long);
  }
 }
 const ids=await evaluate('[...document.querySelector("#case-select").options].map(o=>o.value)');
 for(const id of ids){await select('case-select',id);assert.equal(await evaluate(`(()=>{const e=document.querySelector('#case-info'),r=e.querySelector('.case-reference-scroll');return e.querySelectorAll('details').length===r.querySelectorAll('details').length&&(!e.querySelector('.case-fc-note')||r.contains(e.querySelector('.case-fc-note')))&&!r.contains(document.querySelector('[data-action=reset]'))})()`),true);}
 await select('case-select',ids[0]);await h.viewport(1440,768);await h.open('order');
 await evaluate('document.querySelector(".workspace-layer-body").focus()');const before=await h.capture();await h.key('End',35);
 for(let i=0;i<80&&!await evaluate('(()=>{const p=document.querySelector(".workspace-layer-body");return p.scrollTop>=p.scrollHeight-p.clientHeight-1})()');i++)await h.sleep(25);
 assert.ok(await evaluate('(()=>{const p=document.querySelector(".workspace-layer-body");return p.scrollTop>0&&p.scrollTop>=p.scrollHeight-p.clientHeight-1})()'));assert.equal(await h.capture(),before);
 await click('[data-action="custom-job"]');assert.equal(await evaluate('document.getElementById("job-dialog").open'),true);await click('[data-action="close-job"]');await h.close();
 for(const action of ['trace','load','block','mount','clamp','cover','start','stop'])await click(action==='trace'?'[data-action="trace"][data-side="BOTH"]':'[data-action="'+action+'"]');
 await click('#panel-help-toggle');assert.equal(await evaluate('document.querySelector("#panel-help-toggle").getAttribute("aria-pressed")'),'true');await click('#panel-help-toggle');
 const languageLayouts=[];
 for(const model of ['PC','PLB-2R']){
  await click('[data-action="reset"]');
  if(model==='PC')await require('./legacy-pc-browser.cjs')({evaluate});
  else{await evaluate('LAB.application.navigate("new-page")');await click('[data-shell="new-start"]');
  await evaluate('new Promise((resolve,reject)=>{const until=performance.now()+8000;const poll=()=>{if(LAB.application.status().page==="main"&&!LAB.shell.departure().busy)return resolve();if(performance.now()>until)return reject(Error("New practice did not finish"));setTimeout(poll,25);};poll();})');
  assert.equal(await evaluate('LAB.session.import(LAB.application.capture().payload).state.deviceType'),'PLB-2R');}
  await h.show('.original-keyboard');
  await click('[data-action="screen"]');for(let i=0;i<6;i++)await click('[data-action="down"]');assert.equal(await evaluate('!!document.querySelector("#lcd [data-lcd-menu]")'),true);
  for(const lang of ['zh-CN','en','ja']){
   await evaluate(`LAB.locale.set(${JSON.stringify(lang)})`);const saved=await h.capture();
   for(const width of [1920,1440,430]){await h.viewport(width,1200);const lcd=await h.box('.lcd-bezel'),keys=await h.box('.keyboard-scroll');assert.ok(keys.y>=lcd.bottom&&keys.y-lcd.bottom<=12);assert.equal(await h.capture(),saved);languageLayouts.push({model,lang,width,gap:keys.y-lcd.bottom});}
  }
 }
 const summaryLayouts=[];
 await select('case-select','asymmetric-pd');await h.close();
 for(const language of ['zh-CN','en','ja'])for(const theme of ['black','warm','graphite'])for(const width of [360,1440]){
  await evaluate(`LAB.locale.set(${JSON.stringify(language)});document.querySelector('[data-theme-choice="${theme}"]').click()`);
  await evaluate('Promise.all(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished.catch(()=>{})))');
  await h.viewport(width,1000);if(width===360)await h.pointer('[data-workspace-action="mobile-pane"][data-value="reference"]');
  await h.show('.workspace-reference');await evaluate('document.querySelector(".workspace-reference").scrollIntoView({block:"center"})');await h.settle();
  const summary=await evaluate(`(()=>{const table=document.querySelector('.workspace-rx-table'),scroller=table.parentElement,rows=[...table.querySelectorAll('tbody tr')];return {
   visible:table.checkVisibility(),pageOverflow:document.documentElement.scrollWidth-innerWidth,tableFits:table.getBoundingClientRect().width<=scroller.clientWidth+1,
   title:document.querySelector('.workspace-reference-heading strong').textContent,
   values:rows.map(row=>[row.dataset.eye,...[...row.querySelectorAll('[data-target="pd"],[data-target="height"]')].map(cell=>cell.textContent)]),
   clipped:[...table.querySelectorAll('th,td')].filter(cell=>{const range=document.createRange();range.selectNodeContents(cell);const a=range.getBoundingClientRect(),b=cell.getBoundingClientRect();return a.left<b.left-1||a.right>b.right+1;}).map(cell=>cell.textContent)
  };})()`);
  const context=JSON.stringify({language,theme,width,...summary});
  assert.equal(summary.visible,true,context);assert.ok(summary.pageOverflow<=1,context);assert.equal(summary.tableFits,true,context);assert.deepEqual(summary.clipped,[],context);
  assert.deepEqual(summary.values,[['R','29.00','21.0'],['L','34.00','19.0']]);
  assert.ok(summary.title.startsWith('02 - '));summaryLayouts.push({language,theme,width,...summary});
  await h.shot('workorder-summary-'+language+'-'+theme+'-'+width+'.png');
 }
 await h.viewport(1440,1000);const values=await evaluate('document.querySelector(".workspace-rx-table tbody").textContent');
 await click('[data-action="eye"]');await click('[data-action="plus"]');
 assert.equal(await evaluate('document.querySelector(".workspace-rx-table tbody").textContent'),values,'Eye selection and device input must not change either work-order target');
 h.report('workorder-layout',{cases:ids.length,keyboardScroll:true,workflowActions:true,languageLayouts,summaryLayouts});
};

// Everyday reading shares the workstation. Narrow screens switch panes; neither
// reading nor returning to the instrument changes its size or session.
const assert=require('node:assert/strict');
module.exports=async args=>{
 const h=require('./workspace-layout-helpers.cjs')(args),{evaluate,click,select}=h;
 await h.call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await click('[data-action="trace"][data-side="BOTH"]');await click('[data-action="load"]');await select('topic-select','pd');
 await evaluate('document.querySelectorAll("#help-content details").forEach(e=>e.open=true)');await h.close();
 // The whole-form invariant below includes the real music seek control. Pause
 // explicitly before the baseline so playback time is not mistaken for reflow.
 // Keep every existing form field and all 27 viewport assertions in the check.
 await evaluate('AfterimageBGM.pause();void 0');await h.settle();
 assert.equal(await evaluate('AfterimageBGM.status().state'),'paused');
 assert.equal(await evaluate('AfterimageBGM.status().pausedIntent'),true);
 const page=key=>h.pointer('[data-workspace-action="page"][data-value="'+key+'"]');
 async function reference(){if(await evaluate('innerWidth<1180'))await h.pointer('[data-workspace-action="mobile-pane"][data-value="reference"]');}
 async function operation(){if(await evaluate('innerWidth<1180'))await h.pointer('[data-workspace-action="mobile-pane"][data-value="operation"]');}
 const initial=await h.capture(),reading=()=>evaluate('JSON.stringify({topic:document.getElementById("topic-select").value,details:[...document.querySelectorAll("#help-content details")].map(n=>n.open),form:[...document.querySelectorAll("input[id],select[id]")].map(e=>[e.id,e.value,e.checked])})');
 const savedReading=await reading();
 for(const width of [320,429,430,431,519,520,521,599,600,601,699,700,701,759,760,761,1098,1099,1100,1239,1240,1241,1440,1549,1550,1551,1920]){
  await h.viewport(width);await h.show('.original-keyboard');const before=await h.box('.lcd-bezel');
  await reference();await page('manual');assert.equal(await evaluate('document.querySelector("#learning-panel").checkVisibility()'),true);
  assert.equal(await evaluate('document.getElementById("workspace-layer").open'),false,'Ordinary reading never blocks the instrument with a modal');
  if(width>=1180){assert.deepEqual(await h.box('.lcd-bezel'),before);assert.equal(await evaluate('document.querySelector(".original-keyboard").checkVisibility()'),true);}
  else assert.equal(await evaluate('document.querySelector(".workspace-operation").checkVisibility()'),false,'Narrow reader gets the available width');
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'));
  assert.equal(await h.capture(),initial);assert.equal(await reading(),savedReading);
  await page('observation');await operation();
  assert.equal(await evaluate('document.getElementById("learning-panel").checkVisibility()'),false);assert.deepEqual(await h.box('.lcd-bezel'),before,'Returning restores the instrument boundary');
  for(const selector of ['.original-keyboard [data-action="load"]','.original-keyboard [data-action="retouch"]']){
   await evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);await h.settle();
   assert.ok(await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)}),r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})()`));
  }
  h.checks.push({width,stablePanel:true});console.log('PASS nonmodal library',width);
 }
 await evaluate('document.querySelector(".workspace-reader-tabs [data-workspace-action=page][data-value=guide]").focus()');await h.key('Enter',13);
 assert.equal(await evaluate('document.querySelector(".workspace-shell").dataset.leftPage'),'guide');assert.equal(await evaluate('document.getElementById("workspace-layer").open'),false);
 await page('manual');await select('topic-select','pd');
 const manualTopic=await evaluate('document.getElementById("topic-select").value');
 await h.pointer('.original-keyboard [data-action="frame"]');
 assert.equal(await evaluate('document.getElementById("topic-select").value'),manualTopic,'An instrument action cannot overwrite a hand-picked chapter');
 assert.equal(await evaluate('document.querySelector(".workspace-shell").dataset.leftPage'),'manual','Background context does not steal the reader page');
 const beforeScroll=await h.capture();await evaluate('document.querySelector(".workspace-left-page[data-reader-page=manual]").focus()');await h.key('ArrowDown',40);
 assert.equal(await h.capture(),beforeScroll,'Reader arrows scroll instead of changing machine selection');
 await h.pointer('.workspace-reader-tabs [data-workspace-action="page"][data-value="observation"]');
  if(await evaluate('innerWidth<1180'))await h.pointer('[data-workspace-action="mobile-pane"][data-value="operation"]');
 await click('[data-action="settings"]');assert.equal(await evaluate('document.getElementById("workspace-layer").open'),false);await click('#settings-dialog .dialog-close');
 await click('[data-action="frame"]');assert.equal(await evaluate('document.getElementById("workspace-layer").open'),false,'Automatic context updates never open teaching');
 for(const action of ['block','mount','clamp','cover','start','stop'])await click('[data-action="'+action+'"]');
 await h.close();const paused=await h.capture();await page('manual');await page('observation');assert.equal(await h.capture(),paused);
 await click('[data-action="start"]');await click('[data-action="finish"]');await h.close();const complete=await h.capture();await page('manual');await page('observation');assert.equal(await h.capture(),complete);
 h.report('learning-layout',{keyboard:true,readingReopens:true,machiningStatePreserved:true});
};

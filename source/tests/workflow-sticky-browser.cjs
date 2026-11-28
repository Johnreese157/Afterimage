// Workstations replace the old sticky preparation sidebar. Check keyboard access,
// short-screen overflow, demo space and preservation of the workstation boundary.
const assert=require('node:assert/strict');
module.exports=async args=>{
 const h=require('./workspace-layout-helpers.cjs')(args),{evaluate,click,select}=h;
 for(const [width,height] of [[1440,900],[1920,1080],[1000,600],[761,500],[430,740]]){
  await h.viewport(width,height);await h.pointer('[data-workspace-action="station"][data-value="block"]');
  await evaluate('document.querySelector("[data-action=block]").focus()');await h.settle();
  for(let i=0;i<80&&!await evaluate('(()=>{const r=document.querySelector("[data-action=block]").getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})()');i++)await h.sleep(25);
  const hit=await evaluate('(()=>{const e=document.querySelector("[data-action=block]"),r=e.getBoundingClientRect(),n=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {hit:e.contains(n),rect:r.toJSON(),target:n?.outerHTML.slice(0,200)}})()');
  assert.ok(hit.hit,JSON.stringify({width,height,...hit}));
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'));
  const before=await h.box('.workspace-operation');if(await evaluate('innerWidth<1180'))await h.pointer('[data-workspace-action="mobile-pane"][data-value="reference"]');await h.pointer('.workspace-reader-tabs [data-workspace-action="page"][data-value="guide"]');
  await h.pointer('[data-workspace-action="guide-section"][data-value="coach"]');
  assert.equal(await evaluate('document.querySelector("#practice-coach").checkVisibility()'),true);
  assert.equal(await evaluate('document.getElementById("workspace-layer").open'),false);
  if(width<1180)await h.pointer('[data-workspace-action="mobile-pane"][data-value="operation"]');
  assert.deepEqual(await h.box('.workspace-operation'),before,'Nonmodal reading preserves the workstation boundary after narrow-pane return');
  h.checks.push({width,height,blockReachable:true});
 }
 await h.viewport(1440,720);await h.show('#block-mode');
 await evaluate('document.getElementById("workspace-station-body").tabIndex=0;document.getElementById("workspace-station-body").focus()');await h.key('End',35);
 await h.show('[data-action="block"]');await h.pointer('[data-workspace-action="station"][data-value="trace"]');
 await select('topic-select','tracing');await click('#help-content [data-action="demo-start"]');await click('[data-action="demo-pause"]');
 await h.close();await evaluate('scrollTo(0,0)');await h.settle();
 const demo=await h.box('#demo-controls');assert.ok(demo.height>0);
 const grid=await h.box('.workspace-grid');assert.ok(grid.y>=demo.bottom-1,'Demo controls precede workstation');
 await click('[data-action="demo-exit"]');await h.close();await h.settle();
 assert.equal((await h.box('#demo-controls')).height,0);
 if(await evaluate('innerWidth<1180'))await h.pointer('[data-workspace-action="mobile-pane"][data-value="reference"]');await h.pointer('.workspace-reader-tabs [data-workspace-action="page"][data-value="guide"]');await h.pointer('[data-workspace-action="page"][data-value="manual"]');
 assert.ok(await evaluate('(()=>{const c=document.querySelector(".workspace-grid").getBoundingClientRect(),w=document.querySelector("#main").getBoundingClientRect();return c.bottom<=w.bottom+1})()'));
 await h.shot('workflow-workstations.png');
 h.report('workflow-sticky',{keyboardScroll:true,blockButtonReachable:true,demoOffsetRestored:true,collapsedNotes:true,workbenchBoundary:true});
};

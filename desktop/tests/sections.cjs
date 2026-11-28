'use strict';
const {Host,OUT}=require('./host.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{const kind=process.argv[2]||'edge',h=new Host(kind),r={kind,checks:[]};try{
 await h.start();assert.deepEqual(await h.eval('[...document.querySelectorAll("#section-entries>a")].map(x=>x.id)'),['section-simulations','section-optical','section-garden']);
 await h.oneWindow('three equal entries');await h.pointer('#section-simulations');await h.wait('LAB.application.status().page==="simulations-page"');await h.pointer('#system-menu-actions [data-page="experiment-page"]');await h.wait('LAB.application.status().page==="new-page"');await h.onboarding();
 const state=await h.eval('LAB.application.capture().payload');
 for(let i=0;i<4;i++){await h.eval('LAB.application.navigate("menu-page")');await h.click('#section-garden');await h.wait('LAB.application.status().page==="garden-page"');await h.eval('LAB.application.navigate("menu-page")');await h.click('#section-simulations');assert.equal(await h.eval('LAB.application.capture().payload'),state);await h.oneWindow('reentry '+i);}
 await h.eval('LAB.application.navigate("menu-page")');await h.wait('!LAB.shell.departure().busy');
 await h.eval('Promise.all(document.getAnimations().filter(a=>a.effect.getComputedTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})))');await h.shot('three-sections');
 assert.equal(await h.eval('document.querySelectorAll("#menu-page #shell-health,#menu-page #shell-context,#menu-page #shell-storage").length'),0,'home status and storage paths removed');
 assert.equal(await h.eval('document.querySelectorAll("#menu-page .terminal-art>svg").length'),2,'prism and decorative halo preserved');
 assert.equal(await h.eval('document.querySelectorAll("#system-menu-actions>a,#system-menu-actions>button").length'),4);
 assert.deepEqual(await h.eval('[...document.querySelectorAll("#system-menu-actions>*")].map(e=>e.textContent.trim().slice(0,2))'),['01','02','03','04']);
 assert.equal(await h.eval('document.getElementById("menu-common-actions")'),null);
 assert.deepEqual(await h.eval('[...document.querySelectorAll("#section-entries>button")].map(e=>e.id)'),['menu-settings','menu-credits','menu-exit']);
 assert.equal(await h.eval('document.querySelectorAll("#menu-page #system-menu-actions,#menu-page #entry-setup,.section-tools-title,#menu-optics").length'),0);
 assert.equal(await h.eval('[...document.querySelectorAll("a[href]")].filter(a=>a.getAttribute("href").includes("optics-lab/dist/OPTICS-LAB.html")).length'),1);
 h.accept=true;await h.wait('!LAB.shell.departure().busy');await h.click('#section-optical');await h.wait('!!globalThis.OpticsLab?.debug?.result&&!OpticsLab.departure().busy');await h.oneWindow('optical');await h.click('[data-action="home"]');await h.mainReady();await h.oneWindow('returned');
 r.checks=['three ordered peers','Simulations submenu and admission preserved','four memory-preserving Garden/Simulations round trips','four simulation entries, six home entries and no duplicate sections','Optical in same target and return'];r.targets=h.targets;r.passed=true;
}catch(e){r.error=e.stack;console.error(e.stack);process.exitCode=1;}finally{r.errors=h.errors;r.cleanup=await h.finish(r.passed?'completed':'failed');fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,kind+'-sections.json'),JSON.stringify(r,null,2));}})();

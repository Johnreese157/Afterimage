'use strict';
// Cooperative, isolated native fixture. Inputs to the real window are performed
// separately through Computer Use; this driver only prepares and records state.
const {Host,ROOT,OUT,sleep}=require('./host.cjs'),{hold}=require('./transactions.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{const h=new Host('native'),r={started:new Date().toISOString(),checks:[]};let last='';
 const status=async label=>{const data=await h.eval('({departure:globalThis.LAB?.shell.departure(),page:globalThis.LAB?.application.status().page,display:AfterimagePreferences.display(),optical:!!globalThis.OpticsLab,transactionPending:globalThis.transactionPending,canvas:globalThis.OpticsLab?.debug.eye3d?.inspect(),garden:globalThis.LAB?.application.garden.snapshot()})');if(!data.optical)data.payloadSha256=require('node:crypto').createHash('sha256').update(await h.eval('LAB.application.capture().payload')).digest('hex');r.checks.push({label,data,time:new Date().toISOString()});fs.writeFileSync(path.join(OUT,'gui-status.json'),JSON.stringify(data,null,2));console.log(label,JSON.stringify(data));};
 try{await h.start();await h.onboarding();h.manual=true;await h.eval('globalThis.transactionPending=false;globalThis.transactionCommitted=false');await h.eval(hold);await h.eval('LAB.application.navigate("new-page");globalThis.holdTransaction=true');await h.click('[data-shell="new-start"]');await h.wait('transactionPending&&LAB.shell.status().saveBusy');await status('READY real transaction pending');
 fs.writeFileSync(path.join(OUT,'gui-ready.json'),JSON.stringify({endpoint:h.endpoint,downloads:h.res.downloads}));
 const end=Date.now()+20*60*1000;
 while(Date.now()<end){const f=path.join(OUT,'gui-command.json');if(fs.existsSync(f)){const raw=fs.readFileSync(f,'utf8');if(raw!==last){last=raw;const c=JSON.parse(raw);if(c.action==='finish')break;
 if(c.action==='check-pending'){assert.equal(await h.eval('transactionPending&&LAB.shell.status().saveBusy'),true);await h.oneWindow(c.label);}
 if(c.action==='release'){await h.eval('holdTransaction=false');await h.wait('transactionCommitted&&!LAB.shell.status().saveBusy');}
 if(c.action==='garden'){await h.eval('LAB.application.navigate("garden-page")');await h.pointer('#garden-text');}
 if(c.action==='menu'){await h.eval('LAB.application.navigate("menu-page")');}
 if(c.action==='save'){await h.click('[data-shell="save"]');await h.wait('!LAB.shell.status().saveBusy');}
 if(c.action==='optical'){await h.pointer('#section-optical');await h.wait('!!globalThis.OpticsLab?.debug?.result');await h.click('[data-eye-mode="3d"]');}
 if(c.action==='fixture'){const payload=await h.eval('LAB.application.capture().payload');const file=path.join(h.res.run.directory,'tmp','中文 日本語 space.json');fs.writeFileSync(file,payload);console.log('FILE_FIXTURE',file);r.fixture=file;await h.eval('LAB.application.navigate("saves-page")');}
 await status(c.label||c.action);
 }}await sleep(250);}
 r.passed=true;
 }catch(e){r.failure=e.stack;console.error(e.stack);process.exitCode=1;}finally{r.dialogs=h.dialogs;r.errors=h.errors;r.cleanup=await h.finish(r.failure?'failed':'gui-reviewed');r.finished=new Date().toISOString();fs.writeFileSync(path.join(OUT,'gui-session.json'),JSON.stringify(r,null,2));}
})();

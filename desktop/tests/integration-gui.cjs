'use strict';
// Real file dialogs and window minimization are operated with Computer Use.
// This cooperative driver only prepares isolated data and asserts readback.
const {Host,OUT,sleep}=require('./host.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{const h=new Host('native'),r={checks:[]};let last='',baseline,envelope,slot;
 const record=()=>h.eval(`(async()=>{const a=LAB.storage.browser();await a.init();return a.read('saves',${JSON.stringify(slot)});})()`);
 const snapshot=()=>h.eval('({page:LAB.application.status().page,departure:LAB.shell.departure(),payload:LAB.application.capture().payload,garden:LAB.application.garden.snapshot(),slot:LAB.shell.status().slotId})');
 const status=async label=>{fs.writeFileSync(path.join(OUT,'integration-status.json'),JSON.stringify({label,data:await snapshot(),display:await h.eval('AfterimagePreferences.display()')},null,2));};
 try{
  const preferences=path.join(h.res.profile,'Default','Preferences'),prefs=JSON.parse(fs.readFileSync(preferences,'utf8'));prefs.download.prompt_for_download=true;fs.writeFileSync(preferences,JSON.stringify(prefs));
  await h.start();await h.onboarding();await h.eval('LAB.application.navigate("garden-page")');await h.pointer('#garden-text');await h.click('#garden-save');await h.wait('!LAB.shell.departure().busy&&!LAB.shell.departure().dirty');
  slot=await h.eval('LAB.shell.status().slotId');envelope=await record();
  const valid=path.join(h.res.run.directory,'tmp','中文 日本語 space.json'),invalid=path.join(h.res.run.directory,'tmp','错误 invalid.json'),exported=path.join(h.res.run.directory,'tmp','导出 export.json');
  fs.writeFileSync(valid,JSON.stringify(envelope));fs.writeFileSync(invalid,'{invalid');
  await h.eval('LAB.application.navigate("saves-page")');h.manual=true;
  await h.call('Browser.setDownloadBehavior',{behavior:'default'});
  fs.writeFileSync(path.join(OUT,'integration-ready.json'),JSON.stringify({endpoint:h.endpoint,valid,invalid,exported,downloads:h.res.downloads,slot}));await status('READY');
  const end=Date.now()+30*60*1000;
  while(Date.now()<end){const file=path.join(OUT,'integration-command.json');if(fs.existsSync(file)){const raw=fs.readFileSync(file,'utf8');if(raw!==last){last=raw;const c=JSON.parse(raw);
   if(c.action==='abort'){r.interrupted=true;break;}
   if(c.action==='capture'){baseline=await snapshot();}
   if(c.action==='unchanged'){assert.ok(baseline);assert.deepEqual(await snapshot(),baseline);r.checks.push(c.label);}
   if(c.action==='imported'){await h.wait('!LAB.shell.departure().busy');assert.equal(await h.eval('LAB.application.capture().payload'),envelope.payload);assert.deepEqual(await h.eval('LAB.application.garden.snapshot()'),envelope.garden);assert.equal(await h.eval('LAB.shell.status().slotId'),null);assert.deepEqual(await record(),envelope);r.checks.push(c.label);}
   if(c.action==='exported'){const file=c.path||exported;assert.ok(path.resolve(file).startsWith(path.resolve(h.res.run.directory)+path.sep),'Export evidence must be in the owned test directory');assert.deepEqual(JSON.parse(fs.readFileSync(file,'utf8')),envelope);r.checks.push(c.label);}
   if(c.action==='launch'){const before=await snapshot(),child=h.res.launch(h.exe,['--ignored-test-path',valid]);let stderr='';child.stderr.on('data',d=>stderr+=d);const code=await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('Second launch timeout')),15000);child.once('exit',code=>{clearTimeout(t);resolve(code);});});assert.equal(code,0,stderr);assert.deepEqual(await snapshot(),before);await h.oneWindow('real GUI repeated launch');r.checks.push('repeated launch preserves data while restoring the existing native window');}
   if(c.action==='status'){await h.oneWindow(c.label);}
   if(c.action==='finish'){assert.ok(r.checks.length>=6,'GUI acceptance is incomplete');assert.deepEqual(h.errors,[]);r.passed=true;break;}
   await status(c.label||c.action);
  }}await sleep(200);}
  if(!r.passed&&!r.interrupted)throw Error('GUI fixture did not finish');
 }catch(e){r.failure=e.stack;console.error(e.stack);process.exitCode=1;}
 finally{r.dialogs=h.dialogs;r.errors=h.errors;r.cleanup=await h.finish(r.passed?'passed':r.interrupted?'interrupted':'failed');fs.writeFileSync(path.join(OUT,'native-integration-gui.json'),JSON.stringify(r,null,2));}
})();

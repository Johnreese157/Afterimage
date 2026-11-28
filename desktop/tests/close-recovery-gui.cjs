'use strict';
// Cooperative fixture. Real X/Alt+F4 and owned native notices are operated via
// Computer Use; no application escape hatch or forced close is added for tests.
const {Host,OUT,sleep}=require('./host.cjs');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
(async()=>{const h=new Host('native'),r={checks:[],started:new Date().toISOString()};let last='',armed;
 const snapshot=async()=>{
  const data=await h.eval('({page:globalThis.LAB?.application.status().page||"optical",language:document.documentElement.lang,departure:globalThis.LAB?.shell.departure()||OpticsLab.departure(),payload:globalThis.LAB?LAB.application.capture().payload:JSON.stringify({state:OpticsLab.debug.state,result:OpticsLab.debug.result})})');
  data.payloadSha256=crypto.createHash('sha256').update(data.payload).digest('hex');delete data.payload;return data;
 };
 const status=async label=>{const data=await snapshot();fs.writeFileSync(path.join(OUT,'recovery-status.json'),JSON.stringify({label,...data},null,2));console.log(label,JSON.stringify(data));return data;};
 try{
  await h.start();await h.onboarding();h.manual=true;await status('READY');
  fs.writeFileSync(path.join(OUT,'recovery-ready.json'),JSON.stringify({endpoint:h.endpoint,pid:h.child.pid}));
  const deadline=Date.now()+20*60*1000;
  while(Date.now()<deadline){const file=path.join(OUT,'recovery-command.json');if(fs.existsSync(file)){
   const raw=fs.readFileSync(file,'utf8');if(raw!==last){last=raw;const c=JSON.parse(raw);
    if(c.action==='abort'){r.interrupted=true;break;}
    if(c.action==='arm'){
     if(c.section==='optical'){
      await h.eval(`LAB.locale.set('${c.language}');LAB.application.navigate('menu-page')`);await h.pointer('#section-optical');await h.wait('!!globalThis.OpticsLab?.debug?.result&&!OpticsLab.departure().busy');
     }else{
      await h.eval(`LAB.locale.set('${c.language}');LAB.application.navigate('${c.section==='garden'?'garden-page':'main'}')`);
      if(c.section==='garden')await h.pointer('#garden-text');
     }
     await h.eval('globalThis.recoveryStallEnded=false;window.addEventListener("beforeunload",()=>{const until=performance.now()+9000;while(performance.now()<until){};globalThis.recoveryStallEnded=true;},{once:true})');
     armed={before:await status('ARMED '+c.section+' '+c.language),dialogs:h.dialogs.length};
    }
    if(c.action==='verify'){
     assert.ok(armed);await h.wait('recoveryStallEnded===true');const after=await status('RECOVERED');
     assert.deepEqual(after,armed.before,'Timed-out close must preserve current document and data');
     assert.equal(h.dialogs.length,armed.dialogs,'Late guard must not open a stale confirmation');
     await h.oneWindow('renderer recovery '+after.page+' '+after.language);r.checks.push({before:armed.before,after});armed=null;
    }
    if(c.action==='save'){
     await h.click('#garden-save');await h.wait('!LAB.shell.departure().busy&&!LAB.shell.departure().dirty');await status('SAVED');
    }
    if(c.action==='finish'){
     assert.equal(r.checks.length,3);assert.notEqual(h.ws.readyState,WebSocket.OPEN,'Real clean close must end the WebView connection');r.passed=true;break;
    }
   }
  }await sleep(200);}
  if(!r.passed&&!r.interrupted)throw Error('GUI recovery checks did not finish');
 }catch(e){r.failure=e.stack;console.error(e.stack);process.exitCode=1;}
 finally{r.dialogs=h.dialogs;r.errors=h.errors;r.cleanup=await h.finish(r.passed?'passed':r.interrupted?'interrupted':'failed');r.finished=new Date().toISOString();fs.writeFileSync(path.join(OUT,'native-close-recovery-gui.json'),JSON.stringify(r,null,2));}
})();

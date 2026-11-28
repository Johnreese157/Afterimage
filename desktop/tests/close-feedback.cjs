'use strict';
const {Host,OUT,sleep}=require('./host.cjs'),{hold}=require('./transactions.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{const h=new Host('native'),r={checks:[]};try{
 await h.start();await h.onboarding();await h.eval(hold);
 const payload=await h.eval('LAB.application.capture().payload');
 await h.eval('LAB.application.navigate("new-page");globalThis.transactionPending=false;globalThis.holdTransaction=true');
 await h.click('[data-shell="new-start"]');await h.wait('transactionPending&&LAB.shell.departure().busy');
 for(const [language,expected] of [['zh-CN','暂时无法退出'],['en','try closing again'],['ja','再度終了してください']]){
  await h.eval(`LAB.locale.set('${language}')`);const focus=await h.eval('document.activeElement.id');
  await h.eval('AfterimageNative.close()');
  await h.wait(`document.getElementById('afterimage-native-close-status')?.checkVisibility()&&document.getElementById('afterimage-native-close-status').textContent.includes(${JSON.stringify(expected)})`);
  assert.equal(await h.eval('LAB.application.capture().payload'),payload);
  assert.equal(await h.eval('document.activeElement.id'),focus);
  assert.equal(await h.eval('LAB.shell.departure().busy'),true);
  assert.equal(await h.eval('getComputedStyle(document.getElementById("afterimage-native-close-status")).pointerEvents'),'none');
  await h.oneWindow('busy notice '+language);r.checks.push('busy notice '+language+' preserves transaction, payload and focus');
 }
 await h.eval('holdTransaction=false;testTransaction.abort()');await h.wait('!LAB.shell.departure().busy');
 assert.equal(await h.eval('LAB.application.capture().payload'),payload);
 await h.eval('LAB.locale.set("en");LAB.application.navigate("garden-page")');await h.pointer('#garden-text');
 const garden=await h.eval('LAB.application.garden.snapshot()'),count=h.dialogs.length;h.manual=true;
 await h.eval('void AfterimageNative.close()');
 for(let i=0;i<100&&h.dialogs.length===count;i++)await sleep(50);
 assert.equal(h.dialogs.length,count+1);assert.equal(h.dialogs.at(-1).type,'afterimage');
 assert.equal(await h.eval('document.activeElement.id'),'departure-keep');
 await sleep(7000);await h.pointer('#departure-keep');h.manual=false;
 await h.wait('!!LAB.shell&&LAB.shell.departure().dirty');
 assert.deepEqual(await h.eval('LAB.application.garden.snapshot()'),garden);
 r.checks.push('a real confirmation held beyond watchdog duration cancels without changing Garden');
 await h.click('#garden-save');await h.wait('!LAB.shell.departure().busy&&!LAB.shell.departure().dirty');
 await h.eval('AfterimageNative.close()');
 for(let i=0;i<100&&h.ws.readyState===WebSocket.OPEN;i++)await sleep(50);
 assert.notEqual(h.ws.readyState,WebSocket.OPEN,'fresh clean close must work after a long confirmation; no spurious native timeout notice');
 r.checks.push('fresh close succeeds after delayed user cancellation and save');
 assert.deepEqual(h.errors,[]);r.passed=true;
}catch(e){r.failure=e.stack;r.state=await h.eval('({language:document.documentElement.lang,notice:document.getElementById("afterimage-native-close-status")?.outerHTML,departure:LAB.shell.departure()})').catch(()=>null);console.error(e.stack);process.exitCode=1;}finally{r.dialogs=h.dialogs;r.errors=h.errors;r.cleanup=await h.finish(r.passed?'passed':'failed');fs.writeFileSync(path.join(OUT,'native-close-feedback.json'),JSON.stringify(r,null,2));}})();

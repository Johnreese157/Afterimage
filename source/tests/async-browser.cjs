'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,select,version,errors,requests}){
 const checks=[],action=a=>click('[data-action="'+a+'"]');
 await evaluate(`(()=>{window.readAudit={reads:{},first:LAB.session.export(LAB.session.create('first-night')),second:LAB.session.export(LAB.session.create('asymmetric-pd'))};})()`);
 async function begin(input,key){await evaluate(`(()=>{const e=document.getElementById(${JSON.stringify(input)});Object.defineProperty(e,'files',{configurable:true,value:[{size:100,text:()=>new Promise((resolve,reject)=>{readAudit.reads[${JSON.stringify(key)}]={resolve,reject};})}]});e.dispatchEvent(new Event('change',{bubbles:true}));})()`);}
 const resolve=async(key,expression)=>{
  await evaluate(`readAudit.reads[${JSON.stringify(key)}].resolve(${expression});Promise.resolve()`);
  // File-read completion now correctly asks before replacing a dirty practice.
  // Explicitly choose discard for this legacy ordering test; shell tests cover cancel/save.
  if(await evaluate('document.getElementById("shell-dialog").open&&!document.getElementById("shell-discard").hidden'))await click('#shell-discard');
 };
 const caseId=()=>evaluate('document.querySelector("#case-select").value');
 await begin('session-file','reset');await action('reset');const lcd=await evaluate('document.querySelector("#lcd").innerHTML');await resolve('reset','readAudit.second');assert.equal(await caseId(),'first-night');assert.equal(await evaluate('document.querySelector("#lcd").innerHTML'),lcd);checks.push('pending restore cannot undo reset in browser');
 await begin('session-file','older');await begin('session-file','newer');await resolve('newer','readAudit.second');assert.equal(await caseId(),'asymmetric-pd');await resolve('older','readAudit.first');assert.equal(await caseId(),'asymmetric-pd');checks.push('newest selected restore wins even when old read finishes last');
 await begin('session-file','failure');await action('plus');const feedback=await evaluate('document.querySelector("#teaching-feedback").textContent');await evaluate("readAudit.reads.failure.reject(Error('obsolete failure'));Promise.resolve()");assert.equal(await evaluate('document.querySelector("#teaching-feedback").textContent'),feedback);checks.push('stale errors cannot replace current feedback');
 const legacy=fs.readFileSync(path.join(root,'tests/fixtures/v070-rule9-pd.json'),'utf8');await begin('session-file','legacy');await resolve('legacy',JSON.stringify(legacy));assert.equal(await evaluate('document.querySelector("#legacy-restore").hidden'),false);await select('case-select','first-night');assert.equal(await evaluate('document.querySelector("#legacy-restore").hidden'),true);checks.push('changing case removes obsolete legacy replay confirmation');
 await action('custom-job');await evaluate('readAudit.job=document.querySelector("#job-json").value');await begin('job-file','typing');
 await evaluate(`(()=>{const e=document.querySelector('#job-name');e.value='Keep my typed draft';e.dispatchEvent(new Event('input',{bubbles:true}));})()`);await resolve('typing','readAudit.job');assert.equal(await evaluate('document.querySelector("#job-name").value'),'Keep my typed draft');checks.push('native bubbling input protects unsaved draft from slow import');
 await begin('job-file','closed');await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});assert.equal(await evaluate('document.querySelector("#job-dialog").open'),false);await action('custom-job');await evaluate('document.querySelector("#job-name").value="Reopened draft"');await resolve('closed','readAudit.job');assert.equal(await evaluate('document.querySelector("#job-name").value'),'Reopened draft');checks.push('Escape and reopening invalidate previous draft import');
 await begin('job-file','jobOlder');await begin('job-file','jobNewer');await resolve('jobNewer','JSON.stringify({...JSON.parse(readAudit.job),title:"Newest job"})');await resolve('jobOlder','readAudit.job');assert.equal(await evaluate('document.querySelector("#job-name").value'),'Newest job');await action('close-job');checks.push('latest workorder import wins and editor closes normally');
 await action('custom-job');
 await evaluate(`(async()=>{
  const dialog=document.getElementById('job-dialog');
  const closed=new Promise(resolve=>dialog.addEventListener('close',resolve,{once:true}));
  document.querySelector('[data-action="close-job"]').click();
  document.querySelector('[data-action="custom-job"]').click();
  const input=document.getElementById('job-file');
  Object.defineProperty(input,'files',{configurable:true,value:[{size:100,text:()=>new Promise(resolve=>{readAudit.reopenedResolve=resolve;})}]});
  input.dispatchEvent(new Event('change',{bubbles:true}));
  // Native dialog.close() queues its event. Deliver that old close only after
  // a fresh open and fresh read, then complete the CURRENT import.
  await closed;readAudit.reopenedResolve(JSON.stringify({...JSON.parse(readAudit.job),title:'Current reopen import'}));
  await Promise.resolve();
 })()`);
 assert.equal(await evaluate('document.getElementById("job-name").value'),'Current reopen import');
 await action('close-job');checks.push('queued close from an older editor cannot invalidate a new import');
 assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);
 fs.writeFileSync(path.join(root,'test-results/async-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version.product,passed:checks.length,total:checks.length,checks,errors},null,2));console.log('PASS async browser',checks.length,'groups');
};

'use strict';
// Fault injection is confined to the driver's owned profile and downloads.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {Host,OUT,sleep}=require('./host.cjs'),h=new Host('native'),r={checks:[],passed:false};
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
async function check(name,fn){await fn();r.checks.push(name);console.log('PASS '+name);}
const settle=()=>h.wait('!AfterimageNative.preferences.status().busy&&!LAB.shell.departure().busy');
(async()=>{try{
 await h.start();await settle();
 const root=path.resolve(h.res.profile,'savedat');assert.equal(fs.realpathSync(root),root);assert.ok(root.startsWith(path.resolve(h.res.run.directory)+path.sep));
 const settings=path.join(root,'settings.json'),backup=path.join(root,'backups/settings.json');
 await check('invalid legacy music migrates through real native IPC without losing other settings',async()=>{
  await h.eval(`localStorage.setItem('afterimage-language','ja');localStorage.setItem('le9000-color-study','black');localStorage.setItem('afterimage.audio.preferences.v1',JSON.stringify({volume:35,muted:true}));localStorage.setItem('afterimage.music.preferences.v1',JSON.stringify({repeat:'all',shuffle:true,paused:true,sections:{'menu-page':42,optical:'speedier-than-photons'}}))`);
  await h.eval('void AfterimageNative.close()');for(let i=0;i<100&&h.child.exitCode===null;i++)await sleep(100);
  assert.notEqual(h.child.exitCode,null,'normal exit flushes legacy localStorage before restart');await h.stop();
  for(const file of [settings,backup])if(fs.existsSync(file)){assert.equal(fs.lstatSync(file).isSymbolicLink(),false);assert.ok(path.resolve(file).startsWith(root+path.sep));fs.unlinkSync(file);}
  await h.start();await settle();const s=await h.eval('AfterimageNative.preferences.status()');r.migration={status:s,values:JSON.parse(fs.readFileSync(settings,'utf8')).values};assert.equal(s.available,true);assert.equal(s.error,'');assert.equal(s.legacyAdjusted,true);
  const values=JSON.parse(fs.readFileSync(settings,'utf8')).values;assert.equal(values.language,'ja');assert.equal(values.theme,'black');assert.deepEqual(values.audio,{volume:35,muted:true});assert.deepEqual(values.music,{repeat:'all',shuffle:true,paused:true,sections:{optical:'speedier-than-photons'}});
  for(const [language,text] of [['zh-CN','旧音乐偏好'],['en','legacy music preferences'],['ja','旧音楽設定']]){
   await h.eval(`LAB.locale.set(${JSON.stringify(language)})`);await settle();
   const notice=await h.eval('(()=>{const e=document.getElementById("afterimage-preference-storage");return {visible:!e.hidden&&e.getClientRects().length>0,text:e.textContent};})()');
   assert.equal(notice.visible,true);assert.ok(notice.text.includes(text));
  }
  await h.shot('legacy-music-repaired-ja');
  assert.equal(await h.eval('AfterimageNative.preferences.retry()'),true);
 });
 await check('invalid UTF-8 restores validated backup and exports every original byte',async()=>{
  await h.eval('AfterimageNative.preferences.commit({"afterimage-language":"en"})');await settle();
  const prior=fs.readFileSync(backup),bytes=Buffer.from([0xff,0xfe,0,0x7b,0x80,0x7d]);fs.writeFileSync(settings,bytes);
  assert.equal(await h.eval('AfterimageNative.preferences.retry()'),true);await settle();assert.deepEqual(JSON.parse(fs.readFileSync(settings,'utf8')),JSON.parse(prior));assert.equal(hash(fs.readFileSync(backup)),hash(prior));
  const records=fs.readdirSync(path.join(root,'quarantine'));assert.equal(records.length,1);
  const saved=JSON.parse(fs.readFileSync(path.join(root,'quarantine',records[0]),'utf8')),exported=JSON.parse(saved.text);assert.equal(exported.encoding,'hex');assert.deepEqual(Buffer.from(exported.data,'hex'),bytes);assert.equal(exported.sha256,hash(bytes));
  assert.equal(await h.eval('AfterimageNative.preferences.status().recovered'),true);
  assert.equal(await h.eval('document.getElementById("afterimage-preference-storage").getClientRects().length>0'),true);
  await h.shot('settings-recovered-ja');await h.eval('AfterimageNative.preferences.retry()');assert.equal(fs.readdirSync(path.join(root,'quarantine')).length,1);
 });
 await h.eval('LAB.locale.set("zh-CN")');await settle();await h.onboarding();await settle();
 await check('actual file import rejects pathological chapter before device, progress, slot or Garden changes',async()=>{
  const capture='JSON.stringify({device:LAB.application.capture().payload,player:LAB.shell.playerStatus(),garden:LAB.application.garden.snapshot(),slot:LAB.shell.status().slotId,dirty:LAB.shell.departure().dirty})';
  const before=await h.eval(capture),payload=await h.eval('LAB.session.export(LAB.session.create("asymmetric-pd","guided"))');
  const slot={format:'AFTERIMAGE-SAVE',schemaVersion:1,slotId:'slot-'+crypto.randomUUID(),operatorId:'operator-'+crypto.randomUUID(),storageRevision:'revision-'+crypto.randomUUID(),displayName:'Synthetic archive',mode:'training',createdAt:'2026-11-19T00:00:00.000Z',updatedAt:'2026-11-19T00:00:00.000Z',payload};
  const text=JSON.stringify(slot).slice(0,-1)+',"garden":{"saveVersion":2,"chapters":{"le9000_garden":'+'{"x":'.repeat(10000)+'0'+'}'.repeat(10000)+'}}}';
  const file=path.join(h.res.downloads,'synthetic-nested.json');fs.writeFileSync(file,text);await h.upload('#archive-file',file);await h.wait('!LAB.shell.departure().busy&&!!document.getElementById("shell-message").textContent');
  await settle();assert.equal(await h.eval(capture),before);assert.equal(await h.eval('!!document.querySelector("#shell-dialog[open]")'),false);
  // The presentation layer intentionally localizes unknown engine errors.
  r.importMessage=await h.eval('document.getElementById("shell-message").textContent');assert.equal(r.importMessage,await h.eval('LAB.locale.errorText(new RangeError("Maximum call stack size exceeded"))'));
 });
 await h.oneWindow('four review fixes');assert.deepEqual(h.errors,[]);r.passed=true;
}catch(e){r.failure=e.stack;console.error(e.stack);process.exitCode=1;}
finally{r.errors=h.errors;r.cleanup=await h.finish(r.passed?'passed':'failed');fs.writeFileSync(path.join(OUT,'native-review-fixes.json'),JSON.stringify(r,null,2));}})();

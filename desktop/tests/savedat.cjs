'use strict';
// Real Debug host + owned WebView2 profile. No ordinary user data is accessed.
const {Host,ROOT,OUT,sleep}=require('./host.cjs');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const guard=fs.readFileSync(path.join(ROOT,'desktop/src-tauri/src/close-guard.js'),'utf8');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const h=new Host('native'),r={checks:[],started:new Date().toISOString()};
let root,slot,owner,original;
const json=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
function inventory(){const rows={};for(const c of ['profiles','saves','backups','meta','quarantine'])for(const n of fs.readdirSync(path.join(root,c)).sort())rows[c+'/'+n]=hash(fs.readFileSync(path.join(root,c,n)));return rows;}
function resetOwnedData(){assert.notEqual(h.child.exitCode,null);assert.equal(fs.realpathSync(root),path.resolve(h.res.profile,'savedat'));assert.ok(path.resolve(root).startsWith(path.resolve(h.res.run.directory)+path.sep));assert.equal(fs.lstatSync(root).isSymbolicLink(),false);fs.rmSync(root,{recursive:true});}
async function settled(){await h.wait('!AfterimageNative.preferences.status().busy');const state=await h.eval('AfterimageNative.preferences.flush()');assert.equal(state.error,'');assert.equal(state.dirty,false);}
async function restart(){await h.stop();await h.start();await settled();}
async function loadSlot(){await h.eval('LAB.application.navigate("saves-page")');const selector=`[data-shell="load"][data-slot="${slot}"]`;await h.wait(`!!document.querySelector(${JSON.stringify(selector)}) && !document.querySelector(${JSON.stringify(selector)}).disabled`);await h.click(selector);await h.wait(`LAB.shell.status().slotId===${JSON.stringify(slot)}&&LAB.shell.status().admitted&&!LAB.shell.departure().busy`);}
async function check(name,work){await work();r.checks.push(name);console.log('PASS',name);}
(async()=>{try{
 await h.start();await settled();root=path.join(h.res.profile,'savedat');
 await check('isolated fixed root and empty migration committed once',async()=>{
  const info=await h.eval('AfterimageNative.storage("status")');assert.equal(path.resolve(info.root),path.resolve(root));assert.equal(info.migration.complete,true);assert.equal(await h.eval('LAB.shell.status().backend'),'desktop');assert.equal(await h.eval('LAB.shell.status().storage'),'READY');
  assert.equal(fs.readdirSync(path.join(root,'saves')).length,0);assert.equal(json('settings.json').format,'AFTERIMAGE-SETTINGS');
 });
 await h.onboarding();slot=await h.eval('LAB.shell.status().slotId');owner=await h.eval('LAB.shell.status().operatorId');original=json('saves/'+slot+'.json');
 await check('same slot updated repeatedly with one recovery and no temporary buildup',async()=>{
  for(let i=0;i<12;i++){assert.equal(await h.eval('LAB.shell.saveGarden()'),true);assert.equal(await h.eval('LAB.shell.status().slotId'),slot);}
  assert.deepEqual(fs.readdirSync(path.join(root,'saves')),[slot+'.json']);assert.deepEqual(fs.readdirSync(path.join(root,'profiles')),[owner+'.json']);
  assert.equal(json('backups/'+slot+'.json').slotId,slot);assert.ok(!Object.keys(inventory()).some(n=>n.endsWith('.next')||n==='meta/pending.json'));
 });
 await check('settings persist independently of user saves and clear only after acknowledgement',async()=>{
  const before=hash(fs.readFileSync(path.join(root,'saves',slot+'.json')));
  await h.eval('LAB.locale.set("ja");document.querySelector("[data-theme-choice=graphite]").click();AfterimagePreferences.audio.setVolume(37)');
  await settled();const settings=json('settings.json').values;assert.equal(settings.language,'ja');assert.equal(settings.theme,'graphite');assert.equal(settings.audio.volume,37);
  assert.equal(hash(fs.readFileSync(path.join(root,'saves',slot+'.json'))),before);
  await loadSlot();
  assert.equal(await h.eval('LAB.locale.get()'),'ja');assert.equal(json('settings.json').values.audio.volume,37);
  await h.eval('LAB.application.navigate("saves-page")');await h.wait('!LAB.shell.departure().busy');await h.shot('savedat-archive-ja');
 });
 await check('cleared WebView preference cache and forced process exit retain native records',async()=>{
  await h.eval('localStorage.clear()');await restart();assert.equal(await h.eval('LAB.locale.get()'),'ja');assert.equal(await h.eval('document.documentElement.dataset.theme'),'graphite');assert.equal(await h.eval('AfterimagePreferences.audio.preferences().volume'),37);
  assert.equal(json('saves/'+slot+'.json').slotId,slot);assert.equal(await h.eval('LAB.shell.status().operatorId'),owner);
 });
 await check('Optical uses shared settings but experimental edits create no saved records',async()=>{
  await settled();const before=inventory();await h.pointer('#section-optical');await h.wait('!!globalThis.OpticsLab?.debug?.result&&!OpticsLab.departure().busy');
  assert.equal(await h.eval('OpticsLab.debug.view.locale'),'ja');await h.eval('OpticsLab.debug.update({distanceM:3,infinity:false});void 0');await h.wait('OpticsLab.debug.result.revision===OpticsLab.debug.store.revision');await settled();
  assert.match(await h.eval('AfterimageNative.storage("status").then(()=>"unexpected",e=>String(e))'),/STORAGE_ORIGIN/);
  assert.deepEqual(inventory(),before);assert.equal(await h.eval('OpticsLab.departure().dirty'),true);await h.oneWindow('Optical edit does not create storage');h.accept=true;await h.click('[data-action="home"]');await h.mainReady();h.accept=false;await settled();
 });
 await check('pending native save acknowledgement blocks close and navigation',async()=>{
  // Returning from Optical makes the page ready before archive reads finish.
  // Wait for idle before the instrumentation reload; retain the close guard.
  await h.wait('!LAB.shell.departure().busy');
  await h.captureStorage();await settled();await loadSlot();
  // Hold the acknowledgement of a real completed host write, not a fake save.
  await h.eval(`globalThis.originalWrite= auditStorage.writeSlot;auditStorage.writeSlot=function(...args){return originalWrite.apply(this,args).then(value=>new Promise(resolve=>{globalThis.releaseSave=()=>resolve(value);globalThis.saveOnDisk=true;}));};globalThis.saveTask=LAB.shell.saveGarden();void 0`);
  await h.wait('globalThis.saveOnDisk&&LAB.shell.status().saveBusy');assert.equal(await h.eval(guard),0);
  const url=await h.eval('location.href');await h.click('#section-optical');assert.equal(await h.eval('location.href'),url);await h.eval('AfterimageNative.close()');await sleep(200);await h.oneWindow('pending real write acknowledgement');
  assert.equal(json('saves/'+slot+'.json').slotId,slot);await h.eval('releaseSave();auditStorage.writeSlot=originalWrite');assert.equal(await h.eval('saveTask'),true);await h.wait('!LAB.shell.departure().busy');assert.equal(await h.eval(guard),1);
 });
 await check('legacy browser migration preserves source, IDs, backups and corrupted bytes',async()=>{
  const current=json('saves/'+slot+'.json'),backup=json('backups/'+slot+'.json'),profile=json('profiles/'+owner+'.json');
  const damaged='slot-eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
  await h.eval(`(async()=>{const b=LAB.storage.browser();await b.init();await b.put('profiles',${JSON.stringify(owner)},${JSON.stringify(profile)});await b.put('saves',${JSON.stringify(slot)},${JSON.stringify(current)});await b.put('backups',${JSON.stringify(slot)},${JSON.stringify(backup)});await b.put('saves',${JSON.stringify(damaged)},{broken:true});await b.put('meta','last-operator',${JSON.stringify(owner)});b.close();})()`);
  await h.stop();
  // Only this driver's synthetic savedat directory, after its child has stopped.
  resetOwnedData();await h.start();await settled();
  assert.deepEqual(json('saves/'+slot+'.json'),current);assert.deepEqual(json('backups/'+slot+'.json'),backup);assert.deepEqual(json('profiles/'+owner+'.json'),profile);assert.deepEqual(json('saves/'+damaged+'.json'),{broken:true});
  const source=await h.eval(`(async()=>{const b=LAB.storage.browser();await b.init();const v=await b.read('saves',${JSON.stringify(slot)});b.close();return v;})()`);assert.deepEqual(source,current);
  const before=inventory();await restart();assert.deepEqual(inventory(),before);assert.equal(json('meta/migration.json').complete,true);
 });
 await check('selected folder adapter migrates real isolated FileSystem handles without changing originals',async()=>{
  const saved=json('saves/'+slot+'.json'),profile=json('profiles/'+owner+'.json');
  await h.eval(`(async()=>{const parent=await navigator.storage.getDirectory();const f=LAB.storage.folder(parent);await f.init();await f.put('profiles',${JSON.stringify(owner)},${JSON.stringify(profile)});await f.put('saves',${JSON.stringify(slot)},${JSON.stringify(saved)});await f.put('meta','last-operator',${JSON.stringify(owner)});const b=LAB.storage.browser();await b.init();await b.put('meta','storage-selection',{kind:'folder',handle:parent});b.close();})()`);
  await h.stop();resetOwnedData();await h.start();await settled();assert.equal(json('meta/migration.json').source,'folder');assert.deepEqual(json('saves/'+slot+'.json'),saved);
  const source=await h.eval(`(async()=>{const f=LAB.storage.folder(await navigator.storage.getDirectory());await f.init();return f.read('saves',${JSON.stringify(slot)});})()`);assert.deepEqual(source,saved);
  const before=inventory();await restart();assert.deepEqual(inventory(),before);
 });
 await check('native file conflict rejects overwrite without changing either record',async()=>{
  const before=json('saves/'+slot+'.json');const changed={...before,storageRevision:'revision-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'};
  const error=await h.eval(`AfterimageNative.storage('write-slot',{value:${JSON.stringify(changed)},expected:'revision-bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'}).then(()=>null,e=>String(e))`);assert.match(error,/CONFLICT/);assert.deepEqual(json('saves/'+slot+'.json'),before);
 });
 await check('settings corruption recovers previous copy without touching user progress',async()=>{
  const before=hash(fs.readFileSync(path.join(root,'saves',slot+'.json')));await h.eval('LAB.locale.set("en")');await settled();const expected=json('backups/settings.json').values;
  await h.stop();fs.writeFileSync(path.join(root,'settings.json'),'{corrupt-settings','utf8');await h.start();await settled();assert.deepEqual(json('settings.json').values,expected);assert.equal(hash(fs.readFileSync(path.join(root,'saves',slot+'.json'))),before);assert.ok(fs.readdirSync(path.join(root,'quarantine')).length>0);
 });
 assert.deepEqual(h.errors,[]);r.passed=true;r.finalInventory=inventory();
}catch(error){r.failure=error.stack;if(h.ws?.readyState===WebSocket.OPEN)try{r.state=await h.eval('({url:location.href,shell:globalThis.LAB?.shell?.status(),prefs:AfterimageNative.preferences.status(),message:document.getElementById("shell-message")?.textContent})');}catch{}console.error(error.stack,r.state);process.exitCode=1;
}finally{r.errors=h.errors;r.targets=h.targets;r.cleanup=await h.finish(r.passed?'passed':'failed');r.finished=new Date().toISOString();fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,'native-savedat.json'),JSON.stringify(r,null,2));}})();

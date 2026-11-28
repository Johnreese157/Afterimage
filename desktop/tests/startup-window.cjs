'use strict';
const {Host,ROOT,OUT,sleep}=require('./host.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const python=execFileSync('python',['-c','import sys;print(sys.executable)'],{encoding:'utf8',windowsHide:true}).trim();
const exe=process.env.AFTERIMAGE_TEST_EXE;
assert.ok(exe,'An explicit native EXE is required');
fs.mkdirSync(OUT,{recursive:true});
const r={checks:[],cases:[]};let h,observation;
async function waitFile(file){for(let i=0;i<150;i++){if(fs.existsSync(file))return;await sleep(100);}throw Error('Missing observer file: '+file);}
async function observe(name){
 observation=path.join(OUT,'visibility-'+name+'.json');
 for(const file of [observation,observation.replace(/\.json$/,'.ready'),observation.replace(/\.json$/,'.stop')])if(fs.existsSync(file))fs.unlinkSync(file);
 h.res.launch(python,[path.join(ROOT,'desktop/tests/window-observer.py'),exe,observation]);
 await waitFile(observation.replace(/\.json$/,'.ready'));
}
async function finishObservation(){
 fs.writeFileSync(observation.replace(/\.json$/,'.stop'),'stop');await waitFile(observation);
 const data=JSON.parse(fs.readFileSync(observation,'utf8'));assert.deepEqual(data.errors,[]);return data.states;
}
function firstVisible(states,mode,logical,scale){
 const visible=states.filter(s=>s.visible&&!s.minimized);assert.ok(visible.length,'A native window was shown');
 assert.equal(new Set(visible.map(s=>s.hwnd)).size,1,'One native application window');
 for(const state of visible){
  if(mode==='fullscreen')assert.deepEqual(state.outer,state.monitor,'Every visible startup state fills the monitor');
  else if(mode==='maximized')assert.equal(state.maximized,true,'Already maximized at first visibility');
  else{assert.equal(state.maximized,false);assert.deepEqual(state.client.slice(2),logical.map(n=>Math.round(n*scale)),'Windowed client size is correct at first visibility');}
 }
 return visible[0];
}
async function stop(){if(h){r.cleanup=await h.finish('completed');h=null;}}
(async()=>{try{
 h=new Host('native');await observe('first-run');await h.start();await h.wait('!!AfterimagePreferences.display()');await sleep(300);
 let actual=await h.eval('AfterimageNative.display("read")'),states=await finishObservation();
 r.cases.push({name:'first-run',actual,first:firstVisible(states,'windowed',actual.windowed,actual.scale)});
 await h.eval('AfterimageNative.preferences.flush()');
 const seed=JSON.parse(fs.readFileSync(path.join(h.res.profile,'savedat/settings.json'),'utf8'));await stop();
 for(const mode of ['fullscreen','maximized','windowed']){
  h=new Host('native');const settings=structuredClone(seed);settings.values.display={mode,width:1000,height:700};
  fs.mkdirSync(path.join(h.res.profile,'savedat'),{recursive:true});fs.writeFileSync(path.join(h.res.profile,'savedat/settings.json'),JSON.stringify(settings));
  await observe(mode);await h.start();await h.wait(`AfterimagePreferences.display()?.mode===${JSON.stringify(mode)}`);await sleep(400);
  actual=await h.eval('AfterimageNative.display("read")');states=await finishObservation();
  r.cases.push({name:mode,actual,first:firstVisible(states,mode,[1000,700],actual.scale)});
  await h.oneWindow('startup '+mode);
  if(mode==='fullscreen'){
   await h.shot('startup-fullscreen');await h.click('#section-optical');await h.wait('!!globalThis.OpticsLab?.debug?.result');await h.wait('AfterimagePreferences.display()?.mode==="fullscreen"');
   await h.oneWindow('optical retains fullscreen');await h.click('[data-action="home"]');await h.mainReady();await h.wait('AfterimagePreferences.display()?.mode==="fullscreen"');
   await h.eval('AfterimagePreferences.applyDisplay({mode:"windowed",width:1000,height:700})');await sleep(300);
   assert.deepEqual((await h.eval('AfterimageNative.display("read")')).windowed,[1000,700]);
  }
  assert.deepEqual(h.errors,[]);await stop();
 }
 r.checks.push('first-run and saved windowed/fullscreen/maximized modes correct at first native visibility','one native window and fullscreen retained across Optical navigation','saved windowed client size survives fullscreen startup');
 // Disable script execution through CDP before DOM startup to exercise a slow
 // or failed page without shipping test flags or changing application inputs.
 for(const watchdog of [false,true]){
  h=new Host('native');const name=watchdog?'watchdog':'duplicate-during-startup';
  const settings=structuredClone(seed);settings.values.display={mode:'fullscreen',width:1000,height:700};
  fs.mkdirSync(path.join(h.res.profile,'savedat'),{recursive:true});fs.writeFileSync(path.join(h.res.profile,'savedat/settings.json'),JSON.stringify(settings));
  const call=h.call.bind(h);let disabled=false;h.call=async(method,args)=>{if(method==='Page.enable'&&!disabled){disabled=true;await call('Emulation.setScriptExecutionDisabled',{value:true});}return call(method,args);};
  h.mainReady=async()=>{};
  await observe(name);await h.start();
  assert.equal(await h.eval('!!globalThis.AfterimagePreferences?.display()'),false,'Instrumentation paused before display restoration');
  h.res.launch(exe,[]);await sleep(1500);
  if(watchdog){await sleep(15000);}else{await call('Emulation.setScriptExecutionDisabled',{value:false});await call('Page.reload');await Host.prototype.mainReady.call(h);await h.wait('AfterimagePreferences.display()?.mode==="fullscreen"');await sleep(300);}
  states=await finishObservation();
  const first=states.find(s=>s.visible);assert.ok(first);const hidden=states.find(s=>!s.visible);assert.ok(hidden);
  if(watchdog){assert.ok(first.ms-hidden.ms>=13000,'No early reveal from duplicate launch');assert.ok(first.ms-hidden.ms<20000,'Failed startup is revealed within bounded timeout');}
  else{actual=await h.eval('AfterimageNative.display("read")');firstVisible(states,'fullscreen',null,actual.scale);}
  r.cases.push({name,first,hidden});await h.oneWindow(name);await stop();
 }
 r.checks.push('duplicate launch cannot reveal pending startup','native timeout exposes a page with stalled scripts instead of remaining invisible');
 h=new Host('native');fs.mkdirSync(path.join(h.res.profile,'savedat/settings.json'),{recursive:true});
 await observe('unreadable-settings');await h.start();await h.wait('!!AfterimagePreferences.display()');
 assert.ok(await h.eval('AfterimageNative.preferences.status().error'));states=await finishObservation();assert.ok(states.some(s=>s.visible));
 r.cases.push({name:'unreadable-settings',visible:true,error:await h.eval('AfterimageNative.preferences.status().error')});
 r.checks.push('unreadable preferences still show a usable window with existing storage error');await stop();r.passed=true;
}catch(error){r.error=error.stack;console.error(error.stack);process.exitCode=1;try{if(h&&observation)r.failureStates=await finishObservation();}catch{}}
finally{if(h)r.failureCleanup=await h.finish('failed');fs.writeFileSync(path.join(OUT,'startup-window.json'),JSON.stringify(r,null,2));}})();

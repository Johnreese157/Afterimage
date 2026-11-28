'use strict';
const {Host,OUT,sleep}=require('./host.cjs'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
// A generated, silent PCM fixture; not a production music asset or third-party track.
const wav=Buffer.alloc(16044);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(16000,40);const src='data:audio/wav;base64,'+wav.toString('base64');
(async()=>{const kind=process.argv[2]||'edge',h=new Host(kind),r={kind,checks:[]};try{
 await h.start();await h.onboarding();const payload=await h.eval('LAB.application.capture().payload');
 assert.equal((await h.eval('AfterimagePreferences.audio.status()')).live,1);
 await h.eval('AfterimagePreferences.audio.dispose()');
 assert.deepEqual(await h.eval('AfterimagePreferences.audio.preferences()'),{volume:60,muted:false});assert.equal(await h.eval('document.getElementById("desktop-play").disabled'),true);assert.equal(await h.eval('AfterimagePreferences.audio.play()'),false);
 r.checks.push('no track has no false playback state');
 await h.eval(`globalThis.testAudio=AfterimagePreferences.audio.attach(${JSON.stringify(src)});void 0`);
 for(const volume of [0,47,100]){await h.eval(`AfterimagePreferences.audio.setVolume(${volume})`);assert.equal((await h.eval('AfterimagePreferences.audio.status()')).volume,volume/100);}
 await h.eval('AfterimagePreferences.audio.setVolume(0);AfterimagePreferences.audio.setMuted(true);AfterimagePreferences.audio.setMuted(false)');assert.deepEqual(await h.eval('AfterimagePreferences.audio.preferences()'),{volume:0,muted:false});
 await h.eval('AfterimagePreferences.audio.setVolume(47);AfterimagePreferences.audio.setMuted(true)');assert.equal((await h.eval('AfterimagePreferences.audio.status()')).muted,true);await h.eval('AfterimagePreferences.audio.setMuted(false)');
 assert.equal(await h.eval('AfterimagePreferences.audio.play()'),true);await sleep(220);assert.ok(await h.eval('testAudio.currentTime>0&&!testAudio.paused'));await h.eval('AfterimagePreferences.audio.pause()');assert.equal(await h.eval('testAudio.paused'),true);
 r.checks.push('actual HTMLAudioElement playback, time advancement, 0/47/100 volume, independent zero and mute');
 await h.eval('testAudio.play=()=>Promise.reject(new DOMException("blocked","NotAllowedError"))');assert.equal(await h.eval('AfterimagePreferences.audio.play()'),false);assert.equal((await h.eval('AfterimagePreferences.audio.status()')).state,'blocked');await h.eval('delete testAudio.play');
 await h.eval('AfterimagePreferences.audio.attach("data:audio/wav;base64,bm90IGF1ZGlv");void 0');assert.equal(await h.eval('AfterimagePreferences.audio.play()'),false);assert.equal((await h.eval('AfterimagePreferences.audio.status()')).state,'audioError');
 assert.equal(await h.eval('(()=>{try{AfterimagePreferences.audio.attach("https://example.invalid/song.mp3");return false;}catch{return true;}})()'),true);
 r.checks.push('injected autoplay rejection, real decode failure and external track rejection');
 for(let i=0;i<10;i++)await h.eval(`AfterimagePreferences.audio.attach(${JSON.stringify(src)});void 0`);
 const stats=await h.eval('AfterimagePreferences.audio.status()');assert.equal(stats.live,1);assert.equal(stats.created-stats.disposed,1);r.stats=stats;
 await h.wait('!globalThis.AfterimageNative?.preferences.status().busy');
 assert.equal(await h.eval('LAB.application.capture().payload'),payload);assert.equal(await h.eval('LAB.shell.departure().dirty'),false);
 await h.eval('LAB.application.navigate("garden-page")');assert.deepEqual(await h.eval('AfterimagePreferences.audio.preferences()'),{volume:47,muted:false});await h.eval('LAB.application.navigate("menu-page")');
 await h.eval('window.addEventListener("pagehide",()=>sessionStorage.setItem("audio-exit-probe",JSON.stringify(AfterimagePreferences.audio.status())));AfterimagePreferences.audio.setMuted(true)');await h.eval('AfterimagePreferences.audio.play()');await h.wait('!globalThis.AfterimageNative?.preferences.status().busy&&!LAB.shell.departure().busy');h.accept=true;await h.click('#section-optical');await h.wait('!!globalThis.OpticsLab?.debug?.result&&!OpticsLab.departure().busy');h.accept=false;
 assert.equal(await h.eval('JSON.parse(sessionStorage.getItem("audio-exit-probe")).live'),0);assert.deepEqual(await h.eval('AfterimagePreferences.audio.preferences()'),{volume:47,muted:true});assert.equal((await h.eval('AfterimagePreferences.audio.status()')).live,1);
 await h.eval('AfterimagePreferences.audio.dispose()');assert.equal((await h.eval('AfterimagePreferences.audio.status()')).live,0);
 await h.click('[data-action="home"]');await h.mainReady();await sleep(500);await h.stop();await h.start();assert.deepEqual(await h.eval('AfterimagePreferences.audio.preferences()'),{volume:47,muted:true});r.checks.push('three sections, real document unload disposal and process restart preserve only preferences');
 await h.eval('AfterimagePreferences.audio.reset()');assert.deepEqual(await h.eval('AfterimagePreferences.audio.preferences()'),{volume:60,muted:false});
 await h.click('[data-action="settings"]');await h.click('[data-settings-tab=audio]');await h.shot('audio-settings');
 r.externalAudioRequests=h.requests.filter(u=>/^https?:/.test(u)&&!u.startsWith('https://tauri.localhost/')&&!u.startsWith('https://ipc.localhost/'));assert.deepEqual(r.externalAudioRequests,[]);r.passed=true;
}catch(e){r.error=e.stack;console.error(e.stack);process.exitCode=1;}finally{r.errors=h.errors;r.cleanup=await h.finish(r.passed?'completed':'failed');fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,kind+'-audio.json'),JSON.stringify(r,null,2));}})();

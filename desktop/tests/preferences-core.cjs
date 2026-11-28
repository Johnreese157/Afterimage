'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../src-tauri/src/preferences.js'),'utf8'),musicKey='afterimage.music.preferences.v1';
const good={repeat:'all',shuffle:true,paused:true,sections:{'optical':'speedier-than-photons'}};
function fixture(raw,{exists=false,failFirst=false}={}){
 const memory=new Map([['afterimage-language','ja'],['le9000-color-study','black'],['afterimage.audio.preferences.v1','{"volume":35,"muted":true}'],['afterimage.desktop.display.v1','{"mode":"fullscreen","width":1600,"height":900}']]);
 if(raw!==undefined)memory.set(musicKey,raw);const calls=[];let stored=exists?{language:'en',theme:'graphite',audio:{volume:10,muted:false},display:{mode:'windowed',width:1440,height:900},music:good}:null;
 const ctx=vm.createContext({structuredClone,setTimeout,clearTimeout,CustomEvent:class{},StorageEvent:class{},window:{dispatchEvent(){}},localStorage:{getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},__TAURI_IIFE__:{core:{invoke:async(_,{operation,request})=>{
  calls.push({operation,request:structuredClone(request)});
  if(operation==='read')return {exists:!!stored,values:stored};
  if(operation==='initialize'){
   if(failFirst){failFirst=false;throw Error('synthetic temporary write refusal');}
   const m=request.values.music;assert.deepEqual(Object.keys(m).sort(),['paused','repeat','sections','shuffle']);assert.ok(!Array.isArray(m.sections));
   for(const [k,v] of Object.entries(m.sections)){assert.ok(['menu-page','simulations-page','optical','garden-page'].includes(k));assert.equal(typeof v,'string');assert.match(v,/^[A-Za-z0-9-]{1,80}$/);}
   stored=structuredClone(request.values);return {exists:true,values:stored};
  }
  throw Error('Unexpected IPC '+operation);
 }}}});
 vm.runInContext(source+'\nglobalThis.preferences=nativePreferences;',ctx);return {p:ctx.preferences,calls,memory,stored:()=>structuredClone(stored)};
}
let tests=0;async function test(name,fn){await fn();tests++;console.log('PASS '+name);}
(async()=>{
 for(const [name,value,expected] of [
  ['numeric selection',{...good,sections:{...good.sections,'menu-page':42}},good],
  ['unknown section',{...good,sections:{...good.sections,elsewhere:'vaporware'}},good],
  ['array sections',{...good,sections:[]},{...good,sections:{}}],
  ['bad track path',{...good,sections:{...good.sections,'menu-page':'../file'}},good],
  ['extra key',{...good,extra:true},good],
  ['missing mode',{shuffle:true,paused:true,sections:good.sections},{...good,repeat:'one'}],
  ['malformed JSON','{bad',{repeat:'one',shuffle:false,paused:false,sections:{}}],
 ])await test(name+' cannot block settings and preserves valid values',async()=>{
  const f=fixture(typeof value==='string'?value:JSON.stringify(value));assert.equal(await f.p.ready,true);assert.equal(f.p.status().available,true);assert.equal(f.p.status().legacyAdjusted,true);
  const saved=f.stored();assert.equal(JSON.stringify(saved.music),JSON.stringify(expected));assert.equal(saved.language,'ja');assert.equal(saved.theme,'black');assert.deepEqual(saved.audio,{volume:35,muted:true});assert.deepEqual(saved.display,{mode:'fullscreen',width:1600,height:900});
  await f.p.retry();assert.equal(f.calls.filter(x=>x.operation==='initialize').length,1);assert.equal(f.p.status().error,'');
 });
 await test('valid legacy settings migrate unchanged without repair notice',async()=>{const f=fixture(JSON.stringify(good));await f.p.ready;assert.equal(JSON.stringify(f.stored().music),JSON.stringify(good));assert.equal(f.p.status().legacyAdjusted,false);});
 await test('absent music uses defaults without repair notice',async()=>{const f=fixture();await f.p.ready;assert.equal(f.stored().music.repeat,'one');assert.equal(f.p.status().legacyAdjusted,false);});
 await test('authoritative native settings override corrupted browser cache',async()=>{const f=fixture('{bad',{exists:true});await f.p.ready;assert.equal(f.p.getItem('afterimage-language'),'en');assert.equal(f.p.status().legacyAdjusted,false);assert.equal(f.calls.length,1);});
 await test('retry after transient failure sends sanitized values and succeeds',async()=>{const f=fixture(JSON.stringify({...good,sections:{...good.sections,'menu-page':42}}),{failFirst:true});assert.equal(await f.p.ready,false);assert.equal(await f.p.retry(),true);assert.equal(JSON.stringify(f.stored().music),JSON.stringify(good));assert.equal(f.p.status().error,'');});
 await test('normal updates reject invalid music before IPC or cache mutation',async()=>{const f=fixture(JSON.stringify(good));await f.p.ready;const before=f.p.getItem(musicKey),calls=f.calls.length;for(const value of [{...good,sections:[]},{...good,sections:{optical:42}},{...good,extra:true}]){assert.throws(()=>f.p.setItem(musicKey,JSON.stringify(value)),/Invalid preference/);await assert.rejects(f.p.commit({[musicKey]:JSON.stringify(value)}),/Invalid preference/);}assert.equal(f.p.getItem(musicKey),before);assert.equal(f.calls.length,calls);});
 console.log(JSON.stringify({passed:true,tests}));
})().catch(e=>{console.error(e);process.exitCode=1;});

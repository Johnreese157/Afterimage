'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../../desktop/src-tauri/src/preferences.js'),'utf8'),key='afterimage.disclaimer.v1',record={version:'2026-11-22',accepted:true};
function fixture({theme,legacy=false,fail=false}={}){
 const memory=new Map();if(theme)memory.set('le9000-color-study',theme);
 memory.set(key,JSON.stringify(record)); // Native authority never trusts this mirror.
 let saved=legacy?{language:'ja',theme:theme||'graphite',audio:{volume:35,muted:true},display:{mode:'windowed',width:1440,height:900}}:null;
 const calls=[],deferred=[];let hold=false;
 const ctx=vm.createContext({structuredClone,setTimeout,clearTimeout,CustomEvent:class{},StorageEvent:class{},window:{dispatchEvent(){}},localStorage:{getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},__TAURI_IIFE__:{core:{invoke:async(_,{operation,request})=>{
  calls.push({operation,request:structuredClone(request)});
  if(operation==='read')return {exists:!!saved,values:structuredClone(saved)};
  if(operation==='initialize'){saved=structuredClone(request.values);return {exists:true,values:structuredClone(saved)};}
  if(operation==='update'){
   if(hold)await new Promise(r=>deferred.push(r));if(fail)throw Error('synthetic refusal');
   for(const field of Object.keys(request.values))assert.equal(JSON.stringify(saved[field]),JSON.stringify(request.expected[field]),'CAS must bind latest confirmed field');
   Object.assign(saved,structuredClone(request.values));return {values:structuredClone(saved)};
  }
  throw Error(operation);
 }}}});vm.runInContext(code+'\nglobalThis.p=nativePreferences',ctx);
 return {p:ctx.p,calls,saved:()=>structuredClone(saved),hold:()=>hold=true,release:()=>{hold=false;deferred.splice(0).forEach(r=>r());},fail:value=>fail=value};
}
(async()=>{
 let count=0;
 for(const theme of [undefined,'invalid','warm','graphite','black']){
  const f=fixture({theme});await f.p.ready;assert.equal(f.p.getItem('le9000-color-study'),['warm','graphite','black'].includes(theme)?theme:'black');assert.equal(f.p.getItem(key),null);assert.equal(f.saved().disclaimer,undefined);count++;
 }
 const f=fixture({legacy:true});await f.p.ready;const before=f.saved();assert.equal(f.p.getItem(key),null);
 f.hold();const saving=f.p.commit({[key]:JSON.stringify(record)});await new Promise(r=>setTimeout(r,10));assert.equal(f.p.status().busy,true);assert.equal(f.p.getItem(key),null);
 // Another preference queued while confirmation is in flight is neither lost
 // nor allowed to overwrite the confirmed disclaimer field.
 f.p.setItem('le9000-color-study','warm');f.release();await saving;await f.p.flush();
 assert.equal(f.p.status().busy,false);assert.deepEqual(f.saved().disclaimer,record);assert.equal(f.saved().theme,'warm');for(const k of ['language','audio','display'])assert.deepEqual(f.saved()[k],before[k]);count++;
 const denied=fixture({legacy:true,fail:true});await denied.p.ready;await assert.rejects(denied.p.commit({[key]:JSON.stringify(record)}),/synthetic refusal/);assert.equal(denied.p.getItem(key),null);assert.equal(denied.saved().disclaimer,undefined);denied.fail(false);await denied.p.commit({[key]:JSON.stringify(record)});assert.deepEqual(denied.saved().disclaimer,record);count++;
 for(const bad of [{...record,accepted:false},{version:42,accepted:true},{...record,extra:1},null,{},[],{version:'../path',accepted:true}]){const n=f.calls.length;await assert.rejects(f.p.commit({[key]:JSON.stringify(bad)}),/Invalid preference/);assert.equal(f.calls.length,n);}count++;
 console.log(JSON.stringify({passed:true,groups:count,native:'real preference JS with isolated IPC fixture; Rust/EXE not executed'}));
})().catch(e=>{console.error(e);process.exitCode=1;});

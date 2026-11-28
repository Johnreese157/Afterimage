'use strict';
// Read the real embedded documents and exercise the restricted native bridge.
// All denial probes use owned profiles and loopback/local destinations only.
const {Host,ROOT,OUT,sleep}=require('./host.cjs');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const h=new Host('native'),report={checks:[],assets:[]};
async function check(name,fn){await fn();report.checks.push(name);console.log('PASS',name);}
async function embedded(relative){
 const {frameTree}=await h.call('Page.getResourceTree');
 const r=await h.call('Page.getResourceContent',{frameId:frameTree.frame.id,url:frameTree.frame.url});
 const bytes=Buffer.from(r.content,r.base64Encoded?'base64':'utf8');
 const expected=fs.readFileSync(path.join(ROOT,relative));
 assert.equal(hash(bytes),hash(expected),'Embedded document differs from audited HTML: '+relative);
 report.assets.push({file:relative,sha256:hash(bytes),bytes:bytes.length});
}
async function csp(){
 await h.eval(`globalThis.privacyViolations=[];document.addEventListener('securitypolicyviolation',e=>privacyViolations.push(e.effectiveDirective));
  const s=document.createElement('script');s.textContent='globalThis.unapprovedPrivacyScript=1';document.body.append(s);
  const b=document.createElement('button');b.id='privacy-negative-button';b.setAttribute('onclick','globalThis.unapprovedPrivacyAttribute=1');document.body.append(b);b.click();`);
 assert.equal(await h.eval('globalThis.unapprovedPrivacyScript||0'),0);
 assert.equal(await h.eval('globalThis.unapprovedPrivacyAttribute||0'),0);
 assert.equal(await h.eval(`fetch('http://127.0.0.1:1/privacy-denied').then(()=>false,()=>true)`),true);
 await sleep(100);
 const violations=await h.eval('privacyViolations');
 for(const d of ['script-src-elem','script-src-attr','connect-src'])assert.ok(violations.includes(d),d);
 await h.eval('document.getElementById("privacy-negative-button").remove()');
}
(async()=>{try{
 await h.start();
 await check('embedded main HTML equals the independently audited build',()=>embedded('source/release/FE-100-LAB-v1.0.0.html'));
 await check('native main CSP blocks injected code, event handlers and connections',csp);
 await check('ungranted filesystem, shell, opener and window APIs are denied',async()=>{
  for(const [command,args] of [
   ['plugin:fs|read_text_file',{path:'C:/Windows/win.ini'}],
   ['plugin:shell|execute',{program:'cmd',args:[]}],
   ['plugin:opener|open_url',{url:'http://127.0.0.1:1/denied'}],
   ['plugin:webview|create_webview_window',{options:{label:'denied-window',url:'about:blank'}}]
  ]){
   const result=await h.eval(`__TAURI_INTERNALS__.invoke(${JSON.stringify(command)},${JSON.stringify(args)}).then(()=>({allowed:true}),e=>({allowed:false,error:String(e)}))`);
   assert.equal(result.allowed,false,command);assert.match(result.error,/not allowed|not found|not registered|denied|permission/i,command);
  }
  await h.oneWindow('native permission denial');
 });
 await check('fixed-root storage rejects traversal and unsupported operations',async()=>{
  for(const request of [{collection:'../outside',key:'current'},{collection:'saves',key:'../../outside'},{collection:'settings',key:'../settings'}]){
   const result=await h.eval(`AfterimageNative.storage('read',${JSON.stringify(request)}).then(()=>'',e=>String(e))`);assert.match(result,/STORAGE_PATH/);
  }
  assert.match(await h.eval(`AfterimageNative.storage('execute',{}).then(()=>'',e=>String(e))`),/unsupported operation/);
 });
 await check('unsafe external reference schemes are rejected before launching',async()=>{
  for(const url of ['file:///C:/Windows/win.ini','javascript:alert(1)','data:text/html,test','https://tauri.localhost/x','https://user:pass@127.0.0.1/']){
   assert.match(await h.eval(`AfterimageNative.reference(${JSON.stringify(url)}).then(()=>'',e=>String(e))`),/Invalid reference URL/);
  }
 });
 await check('unknown local navigation and additional windows are blocked',async()=>{
  const before=await h.eval('location.href');await h.eval(`location.href='https://tauri.localhost/not-an-app.html';void 0`);await sleep(300);assert.equal(await h.eval('location.href'),before);
  await h.eval(`window.open('about:blank','_blank');void 0`);await sleep(100);await h.oneWindow('popup denied');
 });
 await h.click('#section-optical');await h.wait('!!globalThis.OpticsLab?.debug?.result&&!OpticsLab.departure().busy');
 await check('embedded Optical HTML equals the independently audited build',()=>embedded('optics-lab/dist/OPTICS-LAB.html'));
 await check('Optical CSP blocks injected scripts and external connections',csp);
 await check('Optical cannot access archive records but can read shared settings',async()=>{
  assert.match(await h.eval(`AfterimageNative.storage('status').then(()=>'',e=>String(e))`),/STORAGE_ORIGIN/);
  assert.equal(await h.eval('AfterimageNative.preferences.status().available'),true);
  assert.ok(['zh-CN','en','ja'].includes(await h.eval('AfterimageNative.preferences.getItem("afterimage-language")')));
 });
 await h.click('[data-action="home"]');await h.mainReady();await h.oneWindow('audit return');
 const external=h.requests.filter(url=>/^https?:/.test(url)&&!/^https:\/\/(?:tauri|ipc)\.localhost\//.test(url)&&url!=='http://127.0.0.1:1/privacy-denied');
 assert.deepEqual(external,[]);assert.deepEqual(h.errors,[]);
 report.checks.push('no unexpected application network request or unhandled exception');report.passed=true;
}catch(error){report.error=error.stack;console.error(error.stack);process.exitCode=1;}
finally{report.cleanup=await h.finish(report.passed?'completed':'failed');fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,'native-release-security.json'),JSON.stringify(report,null,2));}})();

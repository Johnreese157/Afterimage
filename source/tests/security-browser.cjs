const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{pathToFileURL}=require('node:url');
module.exports=async function({root,file,call,evaluate,click,version,errors,requests}){
 const checks=[],action=a=>click('[data-action="'+a+'"]'),baselineRequests=requests.length,negative=path.join(root,'test-results/security-negative.html');let violations=[];
 async function test(name,f){await f();checks.push(name);console.log('PASS',name);}
 await test('hash CSP starts the normal offline application and dialog Esc returns focus',async()=>{
  assert.ok(await evaluate('!!LAB.engine && !!document.querySelector("#lcd svg")'));await evaluate('document.querySelector("[data-action=settings]").focus()');await action('settings');assert.equal(await evaluate('document.querySelector("#settings-dialog").open'),true);await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});assert.equal(await evaluate('document.querySelector("#settings-dialog").open'),false);assert.equal(await evaluate('document.activeElement.dataset.action'),'settings');
 });
 await test('user title and validation errors display as text through the real workorder UI',async()=>{
  await action('custom-job');await evaluate(`document.querySelector('#job-name').value='<img src=x onerror=globalThis.injected=1>';document.querySelector('#job-name').dispatchEvent(new Event('input',{bubbles:true}));`);await action('apply-job');assert.equal(await evaluate('document.querySelector("#case-info img") !== null'),false);assert.ok(await evaluate('document.querySelector("#case-info").textContent.includes("<img")'));assert.equal(await evaluate('globalThis.injected || 0'),0);await action('custom-job');await evaluate(`document.querySelector('#job-json').value='{"<img onerror=x>":1}';`);await action('load-job-json');assert.equal(await evaluate('document.querySelector("#job-status img") !== null'),false);await action('close-job');assert.deepEqual(requests.slice(baselineRequests).filter(u=>/^https?:/.test(u)),[]);assert.deepEqual(errors,[]);
 });
 await test('JSON Blob export remains allowed under the strict script policy',async()=>{
  await evaluate(`window.securityBlob=null;const old=URL.createObjectURL;URL.createObjectURL=b=>(securityBlob=b,old(b));`);await action('save-session');const p=await evaluate('securityBlob.text().then(JSON.parse)');assert.equal(p.format,'LE9000-LAB-PRACTICE');assert.equal(p.replayVersion,23);
 });
 try{
  await test('unapproved inline scripts and event attributes cannot execute in an isolated file copy',async()=>{
   const html=fs.readFileSync(file,'utf8'),extra='<script>globalThis.unauthorizedInline=1</script><button id="untrusted" onclick="globalThis.unauthorizedAttr=1">probe</button><script src="http://127.0.0.1:1/csp-script-negative.js"></script>';
   fs.writeFileSync(negative,html.replace('</body>',extra+'</body>'));await call('Page.addScriptToEvaluateOnNewDocument',{source:"globalThis.cspViolations=[];document.addEventListener('securitypolicyviolation',e=>cspViolations.push({directive:e.effectiveDirective,blocked:e.blockedURI}));"});await call('Page.navigate',{url:pathToFileURL(negative).href});for(let i=0;i<60;i++){if(await evaluate('!!document.querySelector("#untrusted")'))break;await new Promise(r=>setTimeout(r,50));}await evaluate('document.querySelector("#untrusted").click()');assert.equal(await evaluate('globalThis.unauthorizedInline || 0'),0);assert.equal(await evaluate('globalThis.unauthorizedAttr || 0'),0);assert.ok(await evaluate('!!LAB.engine'));
  });
  await test('connections are blocked by CSP; negative probes never use a third-party endpoint',async()=>{
   assert.equal(await evaluate(`fetch('http://127.0.0.1:1/csp-connect-negative').then(()=>false,()=>true)`),true);await new Promise(r=>setTimeout(r,100));violations=await evaluate('cspViolations');for(const directive of ['script-src-elem','script-src-attr','connect-src'])assert.ok(violations.some(v=>v.directive===directive),directive);assert.ok(violations.some(v=>v.blocked==='http://127.0.0.1:1/csp-script-negative.js'));assert.deepEqual(requests.filter(u=>/^https?:/.test(u)&&!u.startsWith('http://127.0.0.1:1/')),[]);
  });
 }finally{if(fs.existsSync(negative))fs.unlinkSync(negative);}
 fs.writeFileSync(path.join(root,'test-results/security-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,passed:checks.length,total:5,checks,violations,requests,errors:[]},null,2));
};

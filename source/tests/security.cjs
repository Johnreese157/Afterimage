const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {LAB,root,html}=require('./load.cjs').load(),S=LAB.session,W=LAB.workorders,checks=[];
const cp=x=>JSON.parse(JSON.stringify(x)),validate=x=>W.importJSON(JSON.stringify(x));function test(name,f){f();checks.push(name);console.log('PASS',name);}
test('CSP trusts exact executable script bytes and blocks script attributes, connections and forms',()=>{
 const policy=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1],src=policy.match(/(?:^|;)\s*script-src\s+([^;]+)/)[1];assert.ok(!src.includes('unsafe-'));for(const [,body] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)){assert.ok(src.includes("'sha256-"+crypto.createHash('sha256').update(body).digest('base64')+"'"));}for(const d of ["script-src-attr 'none'","connect-src 'none'","form-action 'none'"])assert.ok(policy.includes(d));assert.ok(html.indexOf('Content-Security-Policy')<html.indexOf('<script>'));
});
test('session invalid keys events enums and nonfinite numbers cannot mutate a live controller',()=>{
 const c=S.create('first-night'),old=JSON.stringify(c);for(const e of [{type:'UNKNOWN'},{type:'START',extra:true},{type:'SET',field:'material',value:'bogus'},{type:'SET',field:'siz',value:Infinity},{type:'SET',field:'siz',value:NaN},{type:'TICK',delta:1e100}]){assert.throws(()=>S.dispatch(c,e));assert.equal(JSON.stringify(c),old);}
});
test('session prototype pollution, oversized depth bytes and event lists are bounded',()=>{
 const raw=S.export(S.create('first-night')),p=JSON.parse(raw);for(const text of [raw.slice(0,-1)+',"__proto__":{"polluted":true}}',JSON.stringify({...p,extra:{constructor:{prototype:{polluted:true}}}}),' '.repeat(S.limits.bytes+1),JSON.stringify({...p,events:Array(S.limits.events+1).fill({type:'STOP'})}),'['.repeat(14)+'0'+']'.repeat(14)])assert.throws(()=>S.import(text));assert.equal({}.polluted,undefined);
});
test('workorder unsafe structure unknown fields overflow and oversized point counts fail atomically',()=>{
 const original=W.defaults(),old=JSON.stringify(original);for(const edit of [p=>p.extra=true,p=>p.title='x'.repeat(81),p=>p.lens.blankDiameter.R=1e100,p=>p.frame={type:'MTL',dbl:18,contours:{R:Array(257).fill({x:0,y:0}),L:Array(257).fill({x:0,y:0})}}]){const p=cp(original);edit(p);assert.throws(()=>validate(p));assert.equal(JSON.stringify(original),old);}assert.throws(()=>W.importJSON('{"__proto__":{"polluted":true}}'));assert.throws(()=>W.importJSON(' '.repeat(W.limits.maxBytes+1)));assert.equal({}.polluted,undefined);
});
test('high but valid convex custom input is accepted within declared bounds',()=>{
 const p=cp(W.defaults()),points=Array.from({length:256},(_,i)=>({x:25*Math.cos(i*2*Math.PI/256),y:18*Math.sin(i*2*Math.PI/256)}));p.frame={type:'MTL',dbl:18,contours:{R:points,L:points}};const q=validate(p);assert.equal(q.frame.contours.R.length,256);assert.ok(Buffer.byteLength(W.exportJSON(q))<=W.limits.maxBytes);
});
test('HTML-looking user names stay plain data and result reports cannot impersonate sessions',()=>{
 const p=cp(W.defaults());p.title='<img src=x onerror=globalThis.injected=1>';const c=S.createCustom(p,'explore');assert.equal(c.state.caseData.customWorkorderSpec.title,p.title);assert.equal(globalThis.injected,undefined);assert.throws(()=>S.import(JSON.stringify({schema:'LE9000-LAB/result-report',processedRuns:[]})));
});
fs.writeFileSync(path.join(root,'test-results/security.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(html).digest('hex'),passed:checks.length,total:6,checks},null,2));

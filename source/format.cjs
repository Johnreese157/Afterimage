// Development-only whitespace formatter. No downloaded dependency. Node 24
// embeds Acorn; fail explicitly on runtimes without that parser. Do not ship
// this internal API into the application. Raw literals/templates stay intact.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const native=process.binding('natives')['internal/deps/acorn/acorn/dist/acorn'];
if(!native)throw Error('Formatting requires the documented Node 24 embedded Acorn');
const box={exports:{},module:{}};vm.runInNewContext(native,box);const acorn=box.exports;
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
function parse(s){return acorn.parse(s,{ecmaVersion:'latest',sourceType:'script'});}
function normalized(node){if(Array.isArray(node))return node.map(normalized);if(node&&typeof node==='object')return Object.fromEntries(Object.entries(node).filter(([k])=>!['start','end','loc','range'].includes(k)).map(([k,v])=>[k,normalized(v)]));return node;}
function format(source){
 const ast=parse(source),protectedRanges=[],forSeparators=new Set();
 function visit(n){if(!n||typeof n!=='object')return;if(n.type==='TemplateLiteral'){protectedRanges.push([n.start,n.end]);return;}if(n.type==='ForStatement')for(const t of acorn.tokenizer(source.slice(n.start,n.body.start),{ecmaVersion:'latest'}))if(t.type.label===';')forSeparators.add(n.start+t.start);for(const v of Object.values(n))if(Array.isArray(v))v.forEach(visit);else if(v&&typeof v==='object')visit(v);}
 visit(ast);const tokens=[],comments=[];
 for(const t of acorn.tokenizer(source,{ecmaVersion:'latest',onComment:comments}))tokens.push({start:t.start,end:t.end,kind:t.type.label});
 const pieces=[...tokens,...comments.map(c=>({...c,kind:c.type==='Line'?'line-comment':'comment'}))].filter(t=>!protectedRanges.some(([a,b])=>t.start>=a&&t.end<=b));
 for(const [start,end] of protectedRanges)pieces.push({start,end,kind:'template'});pieces.sort((a,b)=>a.start-b.start);
 let result='',depth=0,last=null;
 for(const t of pieces){
  const gap=source.slice(last?.end||0,t.start),close=t.kind==='}';if(close)depth=Math.max(0,depth-1);
  const breakLine=last&&(last.kind==='line-comment'||last.kind==='{'||close||last.kind===';'&&!forSeparators.has(last.start)||last.kind==='}'&&![';',',',')',']','.','?.','(',':'].includes(t.kind));
  // Existing line boundaries are retained (ASI, comments and audit regions).
  result+=(breakLine||/\r?\n/.test(gap)?'\n'+'  '.repeat(depth):gap)+source.slice(t.start,t.end);
  if(t.kind==='{')depth++;last=t;
 }
 result+=source.slice(last?.end||0);result=result.replace(/^\n/,'');
 assert.deepEqual(normalized(parse(result)),normalized(ast),'AST differs; refusing to write');return result;
}
if(require.main===module){
 const files=process.argv.slice(2),proof={node:process.version,parser:'Node embedded Acorn '+acorn.version,method:'Only token gaps change; complete AST equal after removing positions',files:[]};
 for(const file of files){const before=fs.readFileSync(file,'utf8'),after=format(before);proof.files.push({file:path.relative(__dirname,file).replaceAll('\\','/'),beforeSha256:sha(before),afterSha256:sha(after),astSha256:sha(JSON.stringify(normalized(parse(after)))),equivalent:true});fs.writeFileSync(file,after);}
 fs.writeFileSync(path.join(__dirname,'test-results/format-equivalence.json'),JSON.stringify(proof,null,2));console.log(JSON.stringify(proof));
}
module.exports={format,parse,normalized};

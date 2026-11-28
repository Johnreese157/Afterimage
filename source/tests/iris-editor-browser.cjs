'use strict';
// Use the suite's existing owned browser and download directory. No extra
// browser process or nested Windows job is required for the editable export.
module.exports=async({root,call,evaluate,downloads})=>{
 const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const file=path.join(root,'src/media/garden/manuscripts/iris-zh-20261110-repaired.html');
 const prior=new Set(fs.readdirSync(downloads));
 await call('Page.navigate',{url:pathToFileURL(file).href});
 for(let i=0;i<100&&!await evaluate('!!document.getElementById("ge-export-json")');i++)await sleep(50);
 await evaluate('document.getElementById("ge-export-json").click()');
 const fresh=()=>fs.readdirSync(downloads).find(n=>!prior.has(n)&&n.endsWith('.json'));
 for(let i=0;i<100&&!fresh();i++)await sleep(50);
 assert.ok(fresh(),'The editable document exports JSON without validation failure');
 const download=path.join(downloads,fresh()),data=JSON.parse(fs.readFileSync(download,'utf8'));
 const flatten=data.groups.flatMap(g=>g.rows.flat());assert.equal(flatten.length,81);
 for(const [id,choice] of [['FIRST_REST','B'],['L_PAUSE','D']]){const n=flatten.find(n=>n.id===id),c=n.choices.find(c=>c.id===choice);assert.equal(c.action,'leave');assert.equal(c.to,'EXIT');}
 // Import a changed model so commit() must rebuild articles, not take its
 // identical-model early return. This file stays in the owned test downloads.
 const revised=structuredClone(data),first=revised.groups.flatMap(g=>g.rows.flat()).find(n=>n.id==='ENTRY_FIRST');
 first.lines[0].text+=' [editor round-trip]';
 fs.writeFileSync(download,JSON.stringify(revised));
 await call('DOM.enable');const doc=await call('DOM.getDocument'),input=await call('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'#ge-file'});
 await call('DOM.setFileInputFiles',{nodeId:input.nodeId,files:[download]});
 for(let i=0;i<100&&!await evaluate('!!document.querySelector("dialog[open]")');i++)await sleep(30);
 const labels=await evaluate('[...document.querySelectorAll("dialog[open] button")].map(b=>b.textContent)');
 assert.ok(labels.some(x=>/导入|替换|确定/.test(x)),'Import confirmation: '+JSON.stringify(labels));
 await evaluate('(()=>{const b=[...document.querySelectorAll("dialog[open] button")].find(b=>/导入|替换|确定/.test(b.textContent));b.click();})()');
 for(let i=0;i<100&&await evaluate('!!document.querySelector("dialog[open]")');i++)await sleep(30);
 assert.equal(await evaluate('!!document.querySelector("dialog[open]")'),false,'Import completed, not left on an error dialog');
 assert.equal(await evaluate('document.querySelector("#L_PAUSE [data-choice-id=\\"D\\"]")?.dataset.action'),'leave');
 assert.equal(await evaluate('document.querySelector("#ENTRY_FIRST .line p").textContent'),first.lines[0].text);
 assert.equal(await evaluate('document.querySelectorAll("article.node").length'),81);
 console.log('IRIS-EDITOR: exported/imported 81 nodes; choice IDs and departure actions preserved');
};

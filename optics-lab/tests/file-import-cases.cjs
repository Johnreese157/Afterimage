'use strict';
module.exports=async({evaluate,ready,wait,assert})=>{
 const pick=`(()=>{const input=document.getElementById('image-file'),dt=new DataTransfer();dt.items.add(new File(['fixture'],'same-image.png',{type:'image/png'}));input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));})();`;
 await evaluate('globalThis.fileImportProbe={original:OpticsLab.scene.importImage};void 0');
 try{
  await evaluate(`OpticsLab.scene.importImage=()=>Promise.reject(Error('current image failure'));${pick}`);
  await wait('document.getElementById("status").dataset.key==="badImport"');
  assert.equal(await evaluate('document.getElementById("image-file").value'),'');
  await evaluate(`OpticsLab.scene.importImage=()=>new Promise((resolve,reject)=>{fileImportProbe.resolve=resolve;fileImportProbe.reject=reject});${pick}`);
  await evaluate('OpticsLab.debug.loadScene(OpticsLab.scene.builtin("chart"))');await ready();
  await evaluate('fileImportProbe.reject(Error("obsolete image failure"));void 0');
  assert.equal(await evaluate('document.getElementById("status").dataset.key'),'ready');
  assert.equal(await evaluate('document.getElementById("image-file").value'),'');
  await evaluate(`fileImportProbe.json=OpticsLab.debug.importJSON({size:10,text:()=>new Promise(resolve=>fileImportProbe.jsonResolve=resolve)},'scene');${pick}fileImportProbe.jsonResolve(JSON.stringify(OpticsLab.scene.builtin('office')));void 0`);
  assert.equal(await evaluate('fileImportProbe.json'),false);
  assert.equal(await evaluate('OpticsLab.debug.scene.id'),'chart');
  await evaluate('fileImportProbe.resolve(OpticsLab.scene.builtin("nightRoad"));void 0');
  await wait('OpticsLab.debug.scene.id==="nightRoad"');await ready();
  await evaluate(`fileImportProbe.json=OpticsLab.debug.importJSON({size:10,text:()=>new Promise((_,reject)=>fileImportProbe.jsonReject=reject)},'scene');void 0`);
  await evaluate('OpticsLab.debug.loadScene(OpticsLab.scene.builtin("chart"))');await ready();
  await evaluate('fileImportProbe.jsonReject(Error("obsolete JSON read failure"));void 0');
  assert.equal(await evaluate('fileImportProbe.json'),false);
  assert.equal(await evaluate('document.getElementById("status").dataset.key'),'ready');
  assert.equal(await evaluate('OpticsLab.debug.scene.id'),'chart');
  // A current invalid JSON still rejects and preserves the last valid scene.
  assert.ok(await evaluate(`(async()=>{try{await OpticsLab.debug.importJSON({size:3,text:async()=>'{x}'},'scene');return false;}catch{return OpticsLab.debug.scene.id==='chart';}})()`));
 }finally{await evaluate('OpticsLab.scene.importImage=fileImportProbe.original;delete globalThis.fileImportProbe;void 0');}
};

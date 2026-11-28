'use strict';
// Load the compatibility fixture through the real JSON import transaction,
// including its unsaved-change guard and player-history notification.
module.exports=async({evaluate})=>{
 const generation=await evaluate(`(()=>{
  const info=LAB.application.status(),payload=LAB.session.export(LAB.session.create(info.caseId,info.mode,'PC'));
  const input=document.getElementById('session-file'),files=new DataTransfer();
  files.items.add(new File([payload],'legacy-pc-fixture.json',{type:'application/json'}));
  input.files=files.files;input.dispatchEvent(new Event('change',{bubbles:true}));
  return info.generation;
 })()`);
 for(let i=0;i<200;i++){
  if(await evaluate(`(()=>{
   const dialog=document.getElementById('shell-dialog'),discard=document.getElementById('shell-discard');
   if(dialog.open&&!discard.hidden)discard.click();
   const info=LAB.application.status();
   return info.generation>=${generation+2}&&
    (LAB.session.import(LAB.application.capture().payload).state.deviceType||'PC')==='PC'&&
    LAB.shell.playerStatus().progress?.current.deviceType==='PC'&&!dialog.open;
  })()`))return;
  await new Promise(r=>setTimeout(r,25));
 }
 throw Error('Legacy PC fixture did not restore: '+await evaluate('document.getElementById("teaching-feedback").textContent+document.getElementById("shell-message").textContent'));
};

'use strict';
// All browser journeys enter through the same real profile/save UI as users.
// This helper never bypasses the entry guard or writes storage directly.
module.exports=async({evaluate,click,select,keepGuideInvitation=false})=>{
 const wait=async expression=>{for(let i=0;i<240;i++){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,25));}throw Error('Onboarding timeout: '+expression+'; '+await evaluate('document.getElementById("shell-message").textContent'));};
 const chooseIndependentEntry=async()=>{
  if(keepGuideInvitation)return;
  if(await evaluate('LAB.shell.playerStatus().progress?.playerName===""')){
   await wait('document.getElementById("step-guide-invitation").open&&!document.getElementById("step-guide-name").disabled');
   await evaluate('document.getElementById("step-guide-name").value="Browser operator"');
   await click('#step-guide-invitation [data-guide-action="name"]');
   await wait('!LAB.shell.status().saveBusy&&LAB.shell.playerStatus().progress.playerName==="Browser operator"');
  }
  if(await evaluate('LAB.shell.playerStatus().progress?.guide.choice==="pending"')){
   await wait('document.getElementById("step-guide-invitation").open');
   await click('#step-guide-invitation [data-guide-action="off"]');
   await wait('!LAB.shell.status().saveBusy&&LAB.shell.playerStatus().progress.guide.choice==="off"');
  }
 };
 if(await evaluate('LAB.shell.status().admitted')){await evaluate('LAB.application.navigate("main")');await chooseIndependentEntry();return;}
 await evaluate('LAB.application.navigate("menu-page")');
 await click('#section-simulations');await wait('LAB.application.status().page==="simulations-page"');
 await wait('document.getElementById("menu-continue").getAttribute("aria-busy")==="false"');
 if(await evaluate('!document.getElementById("menu-continue").disabled')){
  await click('#menu-continue');await wait('LAB.shell.status().admitted&&LAB.application.status().page==="main"');await chooseIndependentEntry();return;
 }
 await click('#system-menu-actions [data-page="new-page"]');
 await wait('!!document.getElementById("new-case")');
 if(await evaluate('!!document.getElementById("new-operator")||!!document.querySelector("#new-page [data-shell=profile-create]")'))throw Error('New player entry must not require a separate operator');
 await click('#new-page [data-shell="new-start"]');
 await wait('LAB.application.status().page==="main"&&LAB.shell.status().admitted&&!!LAB.shell.status().slotId&&!LAB.shell.status().saveBusy');
 await chooseIndependentEntry();
};

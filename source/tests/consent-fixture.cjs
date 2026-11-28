'use strict';
// Existing business suites complete the new user prerequisite through its real
// controls. First-use tests never install this helper; no preference is seeded.
exports.source=`(() => {
  let attempted=false;
  const accept=() => {
    const gate=document.getElementById('disclaimer-dialog');
    if(!gate?.open||!globalThis.AfterimageConsent?.blocked())return;
    const read=document.getElementById('disclaimer-read');
    if(!read||read.disabled)return;
    if(!read.checked)read.click();
    const confirm=document.getElementById('disclaimer-confirm');
    if(!attempted&&!confirm.disabled){attempted=true;confirm.click();}
    const session=document.getElementById('disclaimer-session');
    if(attempted&&!session.hidden&&!session.disabled)session.click();
  };
  const observer=new MutationObserver(accept);
  observer.observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['open','disabled','hidden']});
  addEventListener('afterimage-consent-ready',()=>observer.disconnect(),{once:true});
  accept();
})();`;

// The official Tauri JS API above is private to this initialization closure.
// withGlobalTauri stays false; there is no generic public invoke function here.
Object.defineProperty(window, 'AfterimageNative', {value:Object.freeze({
  preferences:nativePreferences,
  storage:(operation,request={})=>__TAURI_IIFE__.core.invoke('desktop_storage',{operation,request}),
  display:(operation,preference=null)=>__TAURI_IIFE__.core.invoke('desktop_display',{operation,preference}),
  close:()=>__TAURI_IIFE__.core.invoke('desktop_close'),
  reference:url=>__TAURI_IIFE__.core.invoke('desktop_reference',{url})
})});
// Native notice language only; no save/dirty state is mirrored into the host.
window.addEventListener('afterimage-close-confirmation',event=>{
  __TAURI_IIFE__.core.invoke('desktop_close_wait',event.detail).catch(error=>console.error('Native close wait could not update',error));
});
window.addEventListener('afterimage-close-response',event=>{
  __TAURI_IIFE__.core.invoke('desktop_close_response',event.detail).catch(error=>console.error('Native close response could not complete',error));
});
let closeNotice,closeNoticeTimer;
function closeMessage(){
  const language=document.documentElement.lang;
  return language.startsWith('ja')?'準備・保存・読み込み中のため終了できません。処理が完了したら、再度終了してください。':language.startsWith('en')?'The app is preparing, saving or loading data. Wait for the operation to finish, then try closing again.':'正在准备、保存或载入数据，暂时无法退出。请等待操作完成后，再次退出。';
}
function nativeLocale(){
  const language=document.documentElement.lang;
  const code=language.startsWith('ja')?'ja':language.startsWith('en')?'en':'zh-CN';
  __TAURI_IIFE__.core.invoke('desktop_locale',{language:code}).catch(error=>console.error('Native notice language could not update',error));
  if(closeNotice&&!closeNotice.hidden)closeNotice.textContent=closeMessage();
}
function observeLocale(){nativeLocale();new MutationObserver(nativeLocale).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',observeLocale,{once:true});else observeLocale();
window.addEventListener('afterimage-close-blocked',()=>{
  if(!closeNotice){
    closeNotice=document.createElement('div');closeNotice.id='afterimage-native-close-status';closeNotice.setAttribute('role','status');closeNotice.setAttribute('aria-live','polite');closeNotice.setAttribute('popover','manual');closeNotice.setAttribute('data-locale-ignore','');
    closeNotice.style.cssText='position:fixed;inset:auto 16px 16px auto;margin:0;width:380px;max-width:calc(100vw - 32px);box-sizing:border-box;padding:14px 18px;border:1px solid var(--line,#80786e);border-radius:4px;background:var(--panel,#242424);color:var(--text,#f0ede7);font:14px/1.6 system-ui,sans-serif;box-shadow:0 4px 20px #0003;z-index:2147483647;pointer-events:none';
    document.body.append(closeNotice);
  }
  closeNotice.textContent=closeMessage();closeNotice.hidden=false;
  if(typeof closeNotice.showPopover==='function'&&!closeNotice.matches(':popover-open'))closeNotice.showPopover();
  clearTimeout(closeNoticeTimer);closeNoticeTimer=setTimeout(()=>{if(closeNotice.matches(':popover-open'))closeNotice.hidePopover();closeNotice.hidden=true;},6000);
});
window.addEventListener('click',event=>{
  const link=event.target.closest?.('a[href]');
  if(!event.isTrusted||!link||link.target!=='_blank')return;
  const url=new URL(link.href);
  if(['https:','http:'].includes(url.protocol)&&url.hostname!=='tauri.localhost'){
    event.preventDefault();AfterimageNative.reference(url.href).catch(error=>console.error('Reference could not open',error));
  }
},true);

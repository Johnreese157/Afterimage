/* One admission gate for both offline documents. Legal copy has one source. */
(() => {
  'use strict';
  if(!globalThis.document?.createElement||!globalThis.MutationObserver)return;
  const {version,copy}=globalThis.AfterimageDisclaimer;
  const key='afterimage.disclaimer.v1',sessionKey=key+'.session',root=document.documentElement;
  const native=globalThis.AfterimageNative;
  let admitted=false,initialized=false,saving=false,failed=false,reread=false,opener=null,dialog=null,language='zh-CN',disposed=false,confirmedNow=false;
  let resolveReady;const ready=new Promise(resolve=>resolveReady=resolve);
  const valid=raw=>{try{const v=JSON.parse(raw);return v?.accepted===true&&v.version===version&&Object.keys(v).length===2;}catch{return false;}};
  const labels={
    'zh-CN':{read:'我已阅读并理解上述免责声明。',continue:'确认并继续',saving:'正在保存…',error:'未能保存确认记录。请重试，或仅在本次会话继续；下次启动可能需要重新确认。',retry:'重试保存',session:'仅本次会话继续',back:'关闭',language:'语言',intro:'首次使用前，请阅读以下声明。',review:'免责声明',waiting:'正在读取本机设置…',reset:'恢复默认配色'},
    en:{read:'I have read and understood the disclaimer above.',continue:'Confirm and continue',saving:'Saving…',error:'Your acknowledgement could not be saved. Retry, or continue for this session only; you may be asked again next time.',retry:'Retry saving',session:'Continue for this session only',back:'Close',language:'Language',intro:'Please read this notice before first use.',review:'Disclaimer',waiting:'Reading local settings…',reset:'Default colors'},
    ja:{read:'上記の免責事項を読み、内容を理解しました。',continue:'確認して続ける',saving:'保存中…',error:'確認記録を保存できませんでした。再試行するか、今回のセッションのみ続行できます。次回の起動時に再確認が必要になる場合があります。',retry:'保存を再試行',session:'今回のセッションのみ続行',back:'閉じる',language:'言語',intro:'初めて使用する前に、以下の事項をお読みください。',review:'免責事項',waiting:'端末の設定を読み込んでいます…',reset:'配色を初期値に戻す'}
  };
  const currentLanguage=()=>{const value=root.lang;return value.startsWith('en')?'en':value.startsWith('ja')?'ja':'zh-CN';};
  const $=id=>document.getElementById(id);
  const t=name=>labels[language][name];
  function secure(){
    if(admitted)return;
    for(const node of document.body?.children||[])if(node!==dialog&&!['SCRIPT','STYLE'].includes(node.tagName)&&!node.inert){node.inert=true;node.dataset.consentInert='';}
  }
  function status(){return {initialized,admitted,saving,failed,version,confirmedNow};}
  function draw(){
    if(!dialog)return;
    const notice=copy[language];$('disclaimer-title').textContent=notice.title;
    $('disclaimer-intro').textContent=t('intro');$('disclaimer-intro').hidden=reread;
    $('disclaimer-language-label').textContent=t('language');$('disclaimer-language').value=language;
    const body=$('disclaimer-body');body.replaceChildren(...notice.paragraphs.map(text=>{const p=document.createElement('p');p.textContent=text;return p;}));
    body.setAttribute('aria-label',notice.title);body.lang=language;
    $('disclaimer-read-label').textContent=t('read');$('disclaimer-read-row').hidden=reread;
    $('disclaimer-confirm').textContent=t(saving?'saving':failed?'retry':'continue');
    $('disclaimer-confirm').hidden=reread;$('disclaimer-confirm').disabled=!initialized||saving||!$('disclaimer-read').checked;
    $('disclaimer-read').disabled=!initialized||saving;
    $('disclaimer-session').textContent=t('session');$('disclaimer-session').hidden=!failed||reread;
    $('disclaimer-session').disabled=saving||!$('disclaimer-read').checked;
    $('disclaimer-message').textContent=saving?t('saving'):failed?t('error'):!initialized?t('waiting'):'';
    $('disclaimer-close').textContent='×';$('disclaimer-close').title=t('back');$('disclaimer-close').setAttribute('aria-label',t('back'));$('disclaimer-close').hidden=!reread;
  }
  function focus(){if(dialog?.open)$('disclaimer-body').focus({preventScroll:true});}
  function admit(){
    if(admitted||disposed)return;
    admitted=true;failed=false;
    if(dialog?.open)dialog.close();
    for(const node of document.querySelectorAll('[data-consent-inert]')){node.inert=false;delete node.dataset.consentInert;}
    observer.disconnect();delete root.dataset.firstUse;
    resolveReady();window.dispatchEvent(new Event('afterimage-consent-ready'));
    if(!globalThis.LAB?.application){const app=document.getElementById('app');if(app){app.tabIndex=-1;app.focus({preventScroll:true});}}
  }
  async function confirm(){
    if(!initialized||saving||admitted||!$('disclaimer-read').checked)return;
    saving=true;failed=false;draw();
    const record=JSON.stringify({version,accepted:true});
    try{
      if(native){await native.preferences.commit({[key]:record});if(!valid(native.preferences.getItem(key)))throw Error('Confirmation not committed');}
      else {localStorage.setItem(key,record);if(!valid(localStorage.getItem(key)))throw Error('Confirmation not retained');}
      try{sessionStorage.removeItem(sessionKey);}catch{}
      confirmedNow=true;admit();
    }catch(error){failed=true;console.warn('AFTERIMAGE disclaimer acknowledgement was not saved:',error);}
    finally{saving=false;if(!disposed)draw();}
  }
  function sessionContinue(){
    if(!failed||saving||admitted||!$('disclaimer-read').checked)return;
    try{sessionStorage.setItem(sessionKey,JSON.stringify({version,accepted:true}));}catch{}
    confirmedNow=true;admit();
  }
  function closeReview(){if(!reread)return;dialog.close();reread=false;opener?.focus({preventScroll:true});}
  function mount(){
    if(dialog)return;
    dialog=document.createElement('dialog');dialog.id='disclaimer-dialog';dialog.dataset.localeIgnore='';dialog.setAttribute('aria-labelledby','disclaimer-title');
    dialog.innerHTML='<header><div><small>AFTERIMAGE</small><h1 id="disclaimer-title"></h1></div><button type="button" id="disclaimer-close" hidden></button></header><div class="disclaimer-toolbar"><p id="disclaimer-intro"></p><label><span id="disclaimer-language-label"></span><select id="disclaimer-language"><option value="zh-CN">简体中文</option><option value="en">English</option><option value="ja">日本語</option></select></label></div><section id="disclaimer-body" tabindex="0" role="region"></section><footer><label id="disclaimer-read-row"><input id="disclaimer-read" type="checkbox"><span id="disclaimer-read-label"></span></label><p id="disclaimer-message" role="status" aria-live="polite"></p><div class="disclaimer-actions"><button type="button" id="disclaimer-session" hidden></button><button type="button" id="disclaimer-confirm" disabled></button></div></footer>';
    const style=document.createElement('style');style.textContent=`
      #disclaimer-dialog{box-sizing:border-box;width:min(860px,calc(100vw - 24px));max-width:none;height:min(760px,calc(100dvh - 24px));max-height:calc(100dvh - 24px);padding:0;border:1px solid var(--paper-line,var(--line));border-radius:6px;background:var(--paper-panel,var(--panel));color:var(--paper-text,var(--ink));font:15px/1.7 var(--sans,system-ui);overflow:hidden}
      #disclaimer-dialog[open]{display:flex;flex-direction:column}#disclaimer-dialog::backdrop{background:var(--paper-bg,var(--bg,#0b0d0e))}
      #disclaimer-dialog header{display:flex;align-items:center;justify-content:space-between;padding:20px 28px;border-bottom:1px solid color-mix(in srgb,currentColor 18%,transparent);background:transparent;flex-shrink:0}
      #disclaimer-dialog h1{font-size:24px;margin:0}#disclaimer-dialog small{letter-spacing:.2em;font-size:11px;color:var(--paper-muted,var(--muted))}
      #disclaimer-dialog .disclaimer-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 28px;flex-wrap:wrap;flex-shrink:0}#disclaimer-dialog label{display:flex;gap:10px;align-items:center}#disclaimer-dialog p{margin:0}
      #disclaimer-body{overflow:auto;min-height:0;padding:4px 28px 20px;overscroll-behavior:contain;flex:1;outline-offset:-3px}#disclaimer-body p+p{margin-top:1em}
      #disclaimer-language-label{white-space:nowrap}#disclaimer-dialog button{min-height:40px;padding:8px 16px}#disclaimer-dialog footer{display:block;padding:16px 28px;border-top:1px solid color-mix(in srgb,currentColor 18%,transparent);flex-shrink:0}#disclaimer-read{width:18px;height:18px;flex-shrink:0;accent-color:var(--paper-accent,var(--accent))}
      #disclaimer-message:not(:empty){margin:10px 0;font-size:13px}#disclaimer-dialog .disclaimer-actions{display:flex;justify-content:flex-end;gap:12px;flex-wrap:wrap;margin-top:12px}#disclaimer-dialog button{cursor:pointer}#disclaimer-dialog button:disabled{cursor:default;opacity:.45}#disclaimer-dialog [hidden]{display:none!important}
      @media(max-width:540px){#disclaimer-dialog{font-size:14px}#disclaimer-dialog header{padding:12px 16px}#disclaimer-dialog .disclaimer-toolbar{padding:8px 16px}#disclaimer-body{padding:4px 16px 12px}#disclaimer-dialog footer{padding:12px 16px}#disclaimer-dialog .disclaimer-actions button{flex:1}}
    `;
    document.head.append(style);document.body.append(dialog);secure();
    $('disclaimer-read').addEventListener('change',draw);
    $('disclaimer-confirm').addEventListener('click',confirm);$('disclaimer-session').addEventListener('click',sessionContinue);
    $('disclaimer-close').addEventListener('click',closeReview);
    $('disclaimer-language').addEventListener('change',()=>{language=$('disclaimer-language').value;draw();});
    dialog.addEventListener('cancel',event=>{event.preventDefault();if(reread)closeReview();});
    dialog.addEventListener('close',()=>{if(!admitted&&!disposed){dialog.showModal();focus();}});
    // Keep keys local; Enter on body/checkbox never acts as an implicit submit.
    dialog.addEventListener('keydown',event=>{
      // Own Escape explicitly: a reread must never also dismiss Settings.
      if(event.key==='Escape'){event.preventDefault();if(reread)closeReview();}
      else if(event.key==='Enter'&&!event.target.matches('button'))event.preventDefault();
      event.stopPropagation();
    });
  }
  const observer=new MutationObserver(secure);observer.observe(document.documentElement,{childList:true,subtree:true});
  for(const type of ['click','pointerdown','keydown','keyup','input','change','submit'])document.addEventListener(type,event=>{
    if(admitted||dialog?.contains(event.target))return;
    // Native close shortcuts are owned by the host, never consumed here.
    if(type==='keydown'&&event.altKey&&event.key==='F4')return;
    event.preventDefault();event.stopImmediatePropagation();focus();
  },true);
  document.addEventListener('focusin',event=>{if(!admitted&&dialog?.open&&!dialog.contains(event.target)){event.stopImmediatePropagation();focus();}},true);
  window.addEventListener('pagehide',()=>{disposed=true;observer.disconnect();});
  window.addEventListener('pageshow',()=>{disposed=false;if(!admitted){observer.observe(root,{childList:true,subtree:true});secure();if(dialog&&!dialog.open){dialog.showModal();focus();}}});
  globalThis.AfterimageConsent=Object.freeze({ready,blocked:()=>!admitted,status,
    review(){if(!admitted)return false;mount();reread=true;language=currentLanguage();opener=document.activeElement;draw();dialog.showModal();focus();return true;},
    label(name='review'){return labels[currentLanguage()][name];}
  });
  async function start(){
    mount();language=currentLanguage();draw();
    await native?.preferences?.ready;
    if(disposed)return;
    window.dispatchEvent(new StorageEvent('storage',{key:null}));language=currentLanguage();
    let accepted=false;
    try{accepted=(!native||native.preferences.status().available)&&valid((native?.preferences||localStorage).getItem(key));}catch{}
    if(!accepted)try{accepted=valid(sessionStorage.getItem(sessionKey));}catch{}
    initialized=true;
    if(accepted){admit();return;}
    draw();dialog.showModal();focus();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else void start();
})();

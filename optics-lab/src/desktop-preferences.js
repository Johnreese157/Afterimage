/* Shared presentation adapter, embedded by both offline builders.
 * No dependency on a controller, optical solver, story or save schema. */
(() => {
 'use strict';
 // Numerical/offline tooling loads business modules without a browser DOM.
 if(typeof document==='undefined'||typeof MutationObserver==='undefined')return;
 // One shared scrollbar skin for both offline documents and dynamically created
 // panels. Native scrolling/hit areas remain in charge; only the thumb is painted.
 const scrollStyle=document.createElement('style');scrollStyle.id='afterimage-scrollbars';
 scrollStyle.textContent=`
  *{scrollbar-width:thin;scrollbar-color:var(--afterimage-scroll-idle,color-mix(in srgb,var(--text,var(--ink,#74746c)) 28%,transparent)) transparent}
  .terminal-scroll{--afterimage-scroll-idle:var(--shell-accent-soft,#c7a78130);--afterimage-scroll-active:var(--shell-accent,#c7a781)}
  @supports selector(::-webkit-scrollbar){
   *{scrollbar-width:auto;scrollbar-color:auto}
   ::-webkit-scrollbar{width:6px;height:6px}
   ::-webkit-scrollbar-track,::-webkit-scrollbar-corner{background:transparent}
   ::-webkit-scrollbar-thumb{background:linear-gradient(var(--afterimage-scroll-idle,color-mix(in srgb,var(--text,var(--ink,#74746c)) 28%,transparent)),var(--afterimage-scroll-idle,color-mix(in srgb,var(--text,var(--ink,#74746c)) 28%,transparent))) center/2px 48px no-repeat}
   ::-webkit-scrollbar-thumb:horizontal{background-size:48px 2px}
   ::-webkit-scrollbar-thumb:hover,::-webkit-scrollbar-thumb:active{background-image:linear-gradient(var(--afterimage-scroll-active,var(--text,var(--ink,#74746c))),var(--afterimage-scroll-active,var(--text,var(--ink,#74746c))));background-size:3px 48px}
   ::-webkit-scrollbar-thumb:horizontal:hover,::-webkit-scrollbar-thumb:horizontal:active{background-size:48px 3px}
   ::-webkit-scrollbar-button{display:none;width:0;height:0}
  }
 `;
 document.head.append(scrollStyle);
  const closeStyle=document.createElement('style');closeStyle.id='afterimage-close-controls';
  closeStyle.textContent=`
   :is(#garden-drawer,dialog,aside) button.dialog-close.afterimage-close{position:relative;display:inline-grid;place-items:center;float:none;flex:0 0 44px;width:44px;min-width:44px;height:44px;min-height:44px;margin:0;padding:0;border:1px solid transparent;border-radius:3px;background:transparent;color:inherit;font-size:0;line-height:0;cursor:pointer}
   button.afterimage-close::before,button.afterimage-close::after{content:'';position:absolute;width:18px;height:1.6px;background:currentColor;transform:rotate(45deg);pointer-events:none}
   button.afterimage-close::after{transform:rotate(-45deg)}
   :is(#garden-drawer,dialog,aside) button.afterimage-close:hover:not(:disabled){background:color-mix(in srgb,currentColor 8%,transparent);border-color:color-mix(in srgb,currentColor 25%,transparent)}
   :is(#garden-drawer,dialog,aside) button.afterimage-close:focus-visible{outline:2px solid var(--paper-accent,var(--accent,var(--cyan,currentColor)));outline-offset:2px}
   button.afterimage-close:disabled{opacity:.4;cursor:default}
   .afterimage-dialog-heading{position:sticky;top:0;z-index:4;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-shrink:0;background:var(--paper-panel,var(--panel,#f3eee4));color:inherit}
   .afterimage-dialog-heading>h2,.afterimage-dialog-heading>div{min-width:0;overflow-wrap:anywhere}
   .afterimage-dialog-heading>h2{margin:0;flex:1}
   #dialog{--close-inset:20px}#garden-drawer,#step-guide-invitation{--close-inset:24px}
   #shell-dialog,#afterimage-departure,#settings-departure{--close-inset:28px}
   #garden-drawer[data-kind="topics"]{--close-inset:20px}
   :is(#dialog,#garden-drawer,#shell-dialog,#afterimage-departure,#settings-departure,#step-guide-invitation)>.afterimage-dialog-heading{top:calc(-1 * var(--close-inset));margin:calc(-1 * var(--close-inset)) calc(-1 * var(--close-inset)) 12px;padding:12px var(--close-inset)}
   @media(max-width:700px){#step-guide-invitation{--close-inset:18px}}
   @media(max-width:600px){#garden-drawer[data-kind="topics"]{--close-inset:16px}}
   #step-guide-invitation>.afterimage-dialog-heading strong{color:var(--paper-accent)}
   :is(#shell-dialog,#afterimage-departure,#settings-departure)>.afterimage-dialog-heading{margin-bottom:12px}
   :is(#afterimage-departure,#settings-departure)>.afterimage-dialog-heading h2{margin:0}
   [data-afterimage-settings] .preferences-header{position:sticky;top:0;z-index:4;background:var(--paper-panel,var(--panel,#f3eee4))}
  `;
  document.head.append(closeStyle);
 const native=globalThis.AfterimageNative,displayKey='afterimage.desktop.display.v1';
 const savedStorage=()=>native?.preferences||localStorage;
 const preferenceKeys=['afterimage-language','le9000-color-study','afterimage.audio.preferences.v1',displayKey,'afterimage.music.preferences.v1'];
 let edit=null,settling=false,settingsQuestion=null,questionResolve=null;
 const storage=Object.freeze({
  getItem(key){return edit&&preferenceKeys.includes(key)?edit.values[key]:savedStorage().getItem(key);},
  setItem(key,value){if(edit&&preferenceKeys.includes(key)){if(settling)return;edit.values[key]=String(value);queueMicrotask(showActual);}else savedStorage().setItem(key,value);}
 });
 const preferenceStorage=()=>storage;
 let displayStarted=!native;
 const defaults={mode:'windowed',width:1440,height:900};
 const copy={
  zh:{settings:'显示与音频',close:'返回',display:'窗口显示',mode:'窗口模式',windowed:'窗口化',maximized:'最大化',fullscreen:'全屏',size:'窗口化客户端尺寸（逻辑像素）',apply:'应用',reset:'恢复默认',html:'原生窗口设置仅在 Windows 桌面版中可用。',monitor:'显示器物理像素',work:'可用工作区',scale:'Windows 缩放',logical:'客户端逻辑尺寸',physical:'客户端物理像素',viewport:'页面 CSS 视口',canvas:'3D 画布像素',error:'设置未完成，以下显示实际状态：',persist:'偏好未能保存；本次设置仍可使用。',exit:'退出应用',busy:'操作正在完成，请稍后重试。'},
  en:{settings:'Display & Audio',close:'Back',display:'Window display',mode:'Window mode',windowed:'Windowed',maximized:'Maximized',fullscreen:'Fullscreen',size:'Windowed client size (logical pixels)',apply:'Apply',reset:'Restore defaults',html:'Native window settings are available in the Windows desktop app.',monitor:'Monitor physical pixels',work:'Available work area',scale:'Windows scale',logical:'Client logical size',physical:'Client physical pixels',viewport:'Page CSS viewport',canvas:'3D canvas pixels',error:'Setting was not completed. Actual state is shown:',persist:'Preferences could not be saved; current settings remain usable.',exit:'Exit application',busy:'An operation is finishing. Please retry shortly.'},
  ja:{settings:'表示と音声',close:'戻る',display:'ウィンドウ表示',mode:'表示モード',windowed:'ウィンドウ',maximized:'最大化',fullscreen:'全画面',size:'ウィンドウ内寸（論理ピクセル）',apply:'適用',reset:'初期値に戻す',html:'ネイティブ表示設定は Windows デスクトップ版で使用できます。',monitor:'モニター物理ピクセル',work:'使用可能な作業領域',scale:'Windows 拡大率',logical:'内寸・論理ピクセル',physical:'内寸・物理ピクセル',viewport:'ページ CSS ビューポート',canvas:'3D キャンバスピクセル',error:'設定を完了できませんでした。実際の状態：',persist:'設定を保存できませんでした。現在の設定は使用できます。',exit:'アプリを終了',busy:'処理中です。しばらくしてから再試行してください。'}
 };
 const lang=()=>document.documentElement.lang.startsWith('ja')?'ja':document.documentElement.lang.startsWith('en')?'en':'zh';
 const t=key=>{const text=copy[lang()][key]||key;return globalThis.LAB?.locale?.englishCase(text)||text;},$=id=>document.getElementById(id);
 Object.assign(copy.zh,{unsaved:'尚有未保存的更改',unsavedNote:'继续操作会丢弃未保存的更改。你可以返回，先保存当前内容。',keep:'继续编辑',discardClose:'不保存并退出',discardLeave:'不保存并离开',discardReload:'不保存并重新载入'});
 Object.assign(copy.en,{unsaved:'Unsaved changes',unsavedNote:'Continuing will discard unsaved changes. You can return and save your work first.',keep:'Keep editing',discardClose:'Exit without saving',discardLeave:'Leave without saving',discardReload:'Reload without saving'});
 Object.assign(copy.ja,{unsaved:'未保存の変更があります',unsavedNote:'続けると未保存の変更が失われます。編集に戻って、先に保存できます。',keep:'編集を続ける',discardClose:'保存せずに終了',discardLeave:'保存せずに移動',discardReload:'保存せずに再読み込み'});
 const departureState=()=>globalThis.LAB?.shell?.departure?.()||globalThis.OpticsLab?.departure?.();
 let departureDialog=null,departureResolve=null,departureKind='close',approvedUnload=false;
 function departureLabels(){if(!departureDialog)return;departureDialog.querySelector('h2').textContent=t('unsaved');departureDialog.querySelector('p').textContent=t('unsavedNote');$('departure-keep').textContent=t('keep');$('departure-close').textContent=t('keep');$('departure-close').title=t('keep');$('departure-discard').textContent=t(departureKind==='reload'?'discardReload':departureKind==='leave'?'discardLeave':'discardClose');}
 function confirmWorkDeparture(kind='close'){
  if(departureResolve)return Promise.resolve(false);
  if(!departureDialog){
   departureDialog=document.createElement('dialog');departureDialog.id='afterimage-departure';departureDialog.dataset.localeIgnore='';departureDialog.setAttribute('aria-labelledby','departure-title');departureDialog.setAttribute('aria-describedby','departure-note');
   departureDialog.innerHTML='<div class="afterimage-dialog-heading"><h2 id="departure-title"></h2><button id="departure-close" class="dialog-close afterimage-close" type="button"></button></div><p id="departure-note"></p><div class="desktop-actions"><button id="departure-keep" type="button" autofocus></button><button id="departure-discard" type="button"></button></div>';
   document.body.append(departureDialog);
   const style=document.createElement('style');style.textContent='#afterimage-departure{box-sizing:border-box;width:min(520px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;padding:28px;border:1px solid var(--line,#777);background:var(--paper-panel,var(--panel,#f3eee4));color:var(--paper-text,var(--ink,#302c27));font:16px/1.6 var(--sans,system-ui)}#afterimage-departure::backdrop{background:#0009}#afterimage-departure h2{margin:0 0 14px;font-size:22px}#afterimage-departure .desktop-actions{display:flex;flex-wrap:wrap;gap:12px;justify-content:flex-end;margin-top:24px}#afterimage-departure button{min-height:44px;padding:10px 18px;font:inherit;background:transparent;color:inherit;border:1px solid currentColor;cursor:pointer}#departure-keep{font-weight:700}#afterimage-departure button:focus-visible{outline:3px solid var(--accent,#b26838);outline-offset:3px}';document.head.append(style);
   const answer=confirmed=>{const resolve=departureResolve;departureResolve=null;departureDialog.close(confirmed?'discard':'cancel');resolve?.(confirmed);};
   $('departure-keep').addEventListener('click',()=>answer(false));$('departure-close').addEventListener('click',()=>answer(false));
   $('departure-discard').addEventListener('click',()=>answer(true));
   departureDialog.addEventListener('cancel',event=>{event.preventDefault();answer(false);});
   // A queued close event from the previous prompt cannot answer a new prompt.
   departureDialog.addEventListener('close',()=>{if(departureDialog.open)return;const resolve=departureResolve;departureResolve=null;resolve?.(false);});
  }
  departureKind=kind;departureLabels();departureDialog.returnValue='cancel';
  return new Promise(resolve=>{departureResolve=resolve;departureDialog.showModal();$('departure-keep').focus({preventScroll:true});});
 }
 async function confirmDeparture(kind='close'){
  if(working||settling)return false;
  if(edit&&isDirty()){
   if(!await resolveSettings())return false;
   // Saving settings never authorizes discarding the practice or Garden state.
   const guard=new Event('beforeunload',{cancelable:true});window.dispatchEvent(guard);
   if(!guard.defaultPrevented)return true;
  }
  return confirmWorkDeparture(kind);
 }
 async function leave({url=null,replace=false,reload=false}={}){
  if(globalThis.AfterimageConsent?.blocked()&&!reload)return false;
  const state=departureState();
  if(!state?.ready||state.busy){window.dispatchEvent(new Event('afterimage-close-blocked'));return false;}
  const guard=new Event('beforeunload',{cancelable:true});window.dispatchEvent(guard);
  if(guard.defaultPrevented&&!await confirmDeparture(reload?'reload':'leave'))return false;
  const latest=departureState();if(!latest?.ready||latest.busy){window.dispatchEvent(new Event('afterimage-close-blocked'));return false;}
  approvedUnload=true;
  // This one-use permit applies only to the actual unload immediately following
  // this confirmed navigation. Synthetic dirty checks never consume or bypass it.
  setTimeout(()=>{approvedUnload=false;},1000);
  if(reload)location.reload();else if(replace)location.replace(url);else location.assign(url);
  return true;
 }
 function allowsUnload(event){if(!native||!event.isTrusted||!approvedUnload)return false;approvedUnload=false;return true;}
 document.addEventListener('click',event=>{
  if(!native||event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  const link=event.target.closest?.('a[href]');if(!link||link.hasAttribute('download')||link.target&&link.target!=='_self')return;
  const url=new URL(link.href,location.href);if(url.origin!==location.origin||url.pathname===location.pathname)return;
  event.preventDefault();event.stopImmediatePropagation();void leave({url:url.href});
 },true);
 document.addEventListener('keydown',event=>{
  if(!native||!(event.key==='F5'||(event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='r'))return;
  event.preventDefault();event.stopImmediatePropagation();void leave({reload:true});
 },true);
 Object.assign(copy.zh,{audio:'背景音乐',volume:'BGM 音量',mute:'静音 BGM',play:'播放',pause:'暂停',noTrack:'尚未提供 BGM 曲目；音量偏好会保存。',playing:'正在播放',paused:'已暂停',blocked:'播放被自动播放策略阻止，请再次点击播放。',audioError:'音频不可用，未开始播放。'});
 Object.assign(copy.en,{audio:'Background music',volume:'BGM volume',mute:'Mute BGM',play:'Play',pause:'Pause',noTrack:'No BGM track is supplied. Volume preferences are saved.',playing:'Playing',paused:'Paused',blocked:'Autoplay was blocked. Click Play again.',audioError:'Audio is unavailable; playback did not start.'});
 Object.assign(copy.ja,{audio:'背景音楽',volume:'BGM 音量',mute:'BGM をミュート',play:'再生',pause:'一時停止',noTrack:'BGM は未収録です。音量設定は保存されます。',playing:'再生中',paused:'一時停止',blocked:'自動再生がブロックされました。再生をもう一度押してください。',audioError:'音声を利用できず、再生できませんでした。'});
 let dialog=null,lastActual=null,working=false,opening=false,refreshTimer=null,disposed=false,notice='',restoreFocus=null;
 const audio=globalThis.AfterimageBGM.legacy;
 function audioUI(){globalThis.AfterimageBGM.render();}
 function load(){try{const p=JSON.parse(preferenceStorage().getItem(displayKey));if(p&&Object.keys(p).length===3&&['windowed','maximized','fullscreen'].includes(p.mode)&&Number.isInteger(p.width)&&Number.isInteger(p.height)&&p.width>=320&&p.height>=240&&p.width<=7680&&p.height<=4320)return p;}catch{}return {...defaults};}
 function persist(actual){if(actual.minimized)return;try{preferenceStorage().setItem(displayKey,JSON.stringify({mode:actual.mode,width:actual.windowed[0],height:actual.windowed[1]}));}catch{notice=t('persist');}}
 let draft=null,reading=false,displayRevision=0,activeTab='display';
 function syncDraft(){const a=lastActual;draft=a?{mode:a.mode,width:a.windowed[0],height:a.windowed[1]}:{...defaults};}
 const windowPreference=a=>({mode:a.mode,width:a.windowed[0],height:a.windowed[1]});
 function isDirty(){return !!edit&&preferenceKeys.some(key=>edit.values[key]!==edit.original[key]);}
 function beginEdit(){
  const values={};for(const key of preferenceKeys){try{values[key]=savedStorage().getItem(key);}catch{values[key]=null;}}
  values['afterimage-language']=document.documentElement.lang.startsWith('zh')?'zh-CN':document.documentElement.lang;
  values['le9000-color-study']=document.documentElement.dataset.theme||'black';
  values['afterimage.audio.preferences.v1']=JSON.stringify(audio.preferences());
  const music=audio.status();values['afterimage.music.preferences.v1']=JSON.stringify({repeat:music.repeat,shuffle:music.shuffle,paused:music.pausedIntent,sections:music.sections});
  if(lastActual)values[displayKey]=JSON.stringify(windowPreference(lastActual));
  edit={original:{...values},values,window:lastActual?windowPreference(lastActual):null};
 }
 function questionLabels(){if(!settingsQuestion)return;
  settingsQuestion.querySelector('h2').textContent=t('settingsUnsaved');settingsQuestion.querySelector('p').textContent=t('settingsUnsavedNote');
  for(const key of ['save','discard','keep'])$('settings-'+key).textContent=t(key);$('settings-question-close').textContent=t('keep');$('settings-question-close').title=t('keep');
 }
 function askSettings(){
  if(questionResolve)return Promise.resolve('keep');
  if(!settingsQuestion){
   settingsQuestion=document.createElement('dialog');settingsQuestion.id='settings-departure';settingsQuestion.dataset.localeIgnore='';settingsQuestion.setAttribute('aria-labelledby','settings-unsaved-title');
   settingsQuestion.innerHTML='<div class="afterimage-dialog-heading"><h2 id="settings-unsaved-title"></h2><button id="settings-question-close" class="dialog-close afterimage-close" type="button"></button></div><p></p><div class="settings-question-actions"><button type="button" id="settings-keep" autofocus></button><button type="button" id="settings-discard"></button><button type="button" id="settings-save"></button></div>';
   document.body.append(settingsQuestion);
   const answer=value=>{const resolve=questionResolve;questionResolve=null;settingsQuestion.close();resolve?.(value);};
   for(const key of ['keep','discard','save'])$('settings-'+key).onclick=()=>answer(key);$('settings-question-close').onclick=()=>answer('keep');
   settingsQuestion.addEventListener('cancel',e=>{e.preventDefault();answer('keep');});
   settingsQuestion.addEventListener('close',()=>{if(!settingsQuestion.open&&questionResolve)answer('keep');});
  }
  questionLabels();return new Promise(resolve=>{questionResolve=resolve;settingsQuestion.showModal();$('settings-keep').focus();});
 }
 async function finishEdit(save){
  if(working||settling)return false;if(!edit)return true;
  settling=true;notice='';showActual();const session=edit;
  try{
   if(save){
    const patch=Object.fromEntries(preferenceKeys.filter(key=>session.values[key]!==session.original[key]).map(key=>[key,session.values[key]]));
    if(native){session.attempted=Object.keys(patch);await native.preferences.commit(patch);}
    else{
     const old={},written=[];try{for(const [key,value] of Object.entries(patch)){old[key]=savedStorage().getItem(key);savedStorage().setItem(key,value);written.push(key);}}
     catch(error){for(const key of written.reverse())try{old[key]===null?savedStorage().removeItem(key):savedStorage().setItem(key,old[key]);}catch{}throw error;}
    }
   }else{
    // A refused native write can leave a recoverable journal. Explicitly
    // restore the original values before allowing a failed draft to be closed.
    if(native&&session.attempted)await native.preferences.commit(Object.fromEntries(session.attempted.map(key=>[key,session.original[key]])));
    if(native&&session.window&&JSON.stringify(windowPreference(lastActual))!==JSON.stringify(session.window)){
     displayRevision++;lastActual=await native.display('apply',session.window);syncDraft();
    }
    session.values={...session.original};
    // Restore sound preferences before the general storage event hydrates them.
    audio.hydrate({restorePlayback:true});window.dispatchEvent(new StorageEvent('storage',{key:null}));
   }
   edit=null;notice='';return true;
  }catch(error){notice=t(save?'saveError':'restoreError')+' '+String(error);return false;}
  finally{settling=false;showActual();schedule();}
 }
 async function resolveSettings(){if(working||settling)return false;if(!isDirty())return finishEdit(false);const choice=await askSettings();return choice==='keep'?false:finishEdit(choice==='save');}
 async function closeSettings(action='ask'){if(action==='ask'?await resolveSettings():await finishEdit(action==='save'))dialog.close();}
 const stepper=(name,label)=>`<div class="preference-row" data-locale-ignore><span id="preference-${name}-label" data-pref-label="${label}"></span><div class="preference-stepper" role="group" aria-labelledby="preference-${name}-label"><button type="button" data-preference-step="${name}" data-direction="-1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg></button><output id="preference-${name}-value" aria-live="polite"></output><button type="button" data-preference-step="${name}" data-direction="1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 6 6 6-6 6"/></svg></button></div></div>`;
 function sizes(){const list=['1280x720','1440x900','1600x900','1920x1080'],current=draft.width+'x'+draft.height;if(!list.includes(current))list.push(current);return list;}
 async function step(name,direction){
  if(!edit||working||settling)return;
  const move=(list,current)=>list[(Math.max(0,list.indexOf(current))+direction+list.length)%list.length];notice='';
  if(name==='mode'||name==='size'){
   if(!native||name==='size'&&draft.mode!=='windowed')return;
   const next={...draft};if(name==='mode')next.mode=move(['windowed','maximized','fullscreen'],draft.mode);
   else [next.width,next.height]=move(sizes(),draft.width+'x'+draft.height).split('x').map(Number);
   await apply(next);return;
  }
  if(name==='theme'){
   const next=move(['warm','graphite','black'],document.documentElement.dataset.theme);
   if($('theme')){$('theme').value=next;$('theme').dispatchEvent(new Event('change',{bubbles:true}));}
   else dialog.querySelector(`[data-theme-choice="${next}"]`)?.click();
  }
  if(name==='language'){
   const next=move(['zh-CN','en','ja'],lang()==='zh'?'zh-CN':lang());
   if($('language')){$('language').value=next==='zh-CN'?'zh':next;$('language').dispatchEvent(new Event('change',{bubbles:true}));}
   else globalThis.LAB.locale.set(next);
  }
  showActual();
 }
 Object.assign(copy.zh,{settings:'设置',displayTab:'显示',audioTab:'声音',languageTab:'语言',savesTab:'存档',theme:'界面配色',language:'界面语言',immediate:'语言、配色和音量即时生效并保存。窗口显示选择后，请点击应用。',languageNote:'语言偏好保存在本机；切换语言不会重置当前练习。',savesNote:'查看用户进度，管理操作员与练习存档。',details:'查看显示信息',current:'当前窗口',pending:'尚未应用',applied:'已应用',applying:'正在应用…',clamped:'已应用；窗口尺寸已适配当前工作区。',revert:'撤销未应用更改',apply:'应用窗口设置',close:'关闭',size:'窗口客户区大小（逻辑像素）'});
 Object.assign(copy.en,{settings:'Settings',displayTab:'Display',audioTab:'Audio',languageTab:'Language',savesTab:'Saves',theme:'Interface colors',language:'Interface language',immediate:'Language, colors and volume are saved immediately. Apply window changes after selecting them.',languageNote:'Language is saved on this device. Changing it keeps your current practice.',savesNote:'View progress and manage operator profiles and practice saves.',details:'View display information',current:'Current window',pending:'Not applied',applied:'Applied',applying:'Applying…',clamped:'Applied; the window size was fitted to the current work area.',revert:'Undo unapplied changes',apply:'Apply window settings',close:'Close',size:'Window client size (logical pixels)'});
 Object.assign(copy.ja,{settings:'設定',displayTab:'表示',audioTab:'音声',languageTab:'言語',savesTab:'保存データ',theme:'画面の配色',language:'表示言語',immediate:'言語・配色・音量はすぐに反映・保存されます。ウィンドウの変更は選択後に適用してください。',languageNote:'言語はこの端末に保存されます。切り替えても現在の練習は保持されます。',savesNote:'進捗を確認し、操作員と練習の保存データを管理します。',details:'表示情報を確認',current:'現在のウィンドウ',pending:'未適用',applied:'適用済み',applying:'適用中…',clamped:'適用しました。サイズを現在の作業領域に合わせました。',revert:'未適用の変更を取り消す',apply:'ウィンドウ設定を適用',close:'閉じる',size:'ウィンドウ内寸（論理ピクセル）'});
 Object.assign(copy.zh,{size:'窗口大小',sizeNote:'窗口客户区大小 · 逻辑像素',previous:'上一项',next:'下一项',warm:'暖白',graphite:'中灰',black:'黑色',confirm:'确认更改',cancel:'取消更改',save:'保存更改',discard:'放弃更改',pending:'有未确认的更改',applied:'没有待确认的更改',applying:'正在处理…',settingsUnsaved:'保存设置更改？',settingsUnsavedNote:'保存本次更改，或放弃更改并恢复进入设置时的状态。',saveError:'保存失败，更改仍保留在设置中。',restoreError:'恢复失败，请重试；更改尚未关闭。',languageNote:'选择界面使用的语言。',previewNote:'更改可即时预览，确认后保存。',reset:'恢复默认窗口',windowOnly:'窗口化时可调整',clamped:'窗口大小已适配当前工作区；确认后保存。'});
 Object.assign(copy.en,{size:'Window size',sizeNote:'Client area · logical pixels',previous:'Previous option',next:'Next option',warm:'Warm white',graphite:'Graphite',black:'Black',confirm:'Confirm changes',cancel:'Cancel changes',save:'Save changes',discard:'Discard changes',pending:'Unconfirmed changes',applied:'No pending changes',applying:'Working…',settingsUnsaved:'Save settings changes?',settingsUnsavedNote:'Save these changes, or discard them and restore the settings you started with.',saveError:'Saving failed. Your changes are still available in Settings.',restoreError:'Restoring failed. Please retry; your changes remain open.',languageNote:'Choose the language used by the interface.',previewNote:'Preview changes now. Confirm to save.',reset:'Default window',windowOnly:'Available in windowed mode',clamped:'Window size fitted to the work area. Confirm to save.'});
 Object.assign(copy.ja,{size:'ウィンドウサイズ',sizeNote:'クライアント領域 · 論理ピクセル',previous:'前の項目',next:'次の項目',warm:'ウォームホワイト',graphite:'グラファイト',black:'ブラック',confirm:'変更を確定',cancel:'変更を取り消す',save:'変更を保存',discard:'変更を破棄',pending:'未確定の変更があります',applied:'未確定の変更はありません',applying:'処理中…',settingsUnsaved:'設定の変更を保存しますか？',settingsUnsavedNote:'変更を保存するか、破棄して設定を開いたときの状態に戻せます。',saveError:'保存に失敗しました。変更は設定画面に保持されています。',restoreError:'復元に失敗しました。変更は保持されています。再試行してください。',languageNote:'画面に表示する言語を選びます。',previewNote:'変更をプレビューできます。確定すると保存されます。',reset:'ウィンドウを初期値に戻す',windowOnly:'ウィンドウモードで変更できます',clamped:'作業領域に合わせてサイズを調整しました。確定すると保存されます。'});
 function showActual(){if(!dialog)return;const a=lastActual;
  dialog.querySelectorAll('[data-pref-label]').forEach(e=>{e.dataset.localeIgnore='';e.textContent=t(e.dataset.prefLabel);});
  document.querySelectorAll('[data-desktop-open]').forEach(e=>e.textContent=t('settings'));
  document.querySelectorAll('[data-desktop-exit]').forEach(e=>{if(!e.querySelector('[data-section-copy]'))e.textContent=t('exit');e.disabled=!native;});
  if($('language-status')){$('language-status').dataset.localeIgnore='';$('language-status').textContent=t('languageNote');}
  if(!draft)syncDraft();
  $('desktop-notice').textContent=notice||(!native&&activeTab==='display'?t('html'):'');
  $('desktop-display-fields').disabled=!native||working||settling;
  $('preferences-disclaimer').textContent=globalThis.AfterimageConsent.label();
  $('preferences-theme-default').textContent=globalThis.AfterimageConsent.label('reset');
  $('preferences-theme-default').disabled=working||settling;
  $('desktop-reset').disabled=!native||working||settling;
  $('desktop-mode').value=draft.mode;$('desktop-size').value=draft.width+'x'+draft.height;
  const busy=working||settling;
  $('preference-mode-value').textContent=t(draft.mode);$('preference-size-value').textContent=draft.width+' × '+draft.height;
  $('preference-theme-value').textContent=t(document.documentElement.dataset.theme||'black');$('preference-language-value').textContent={zh:'简体中文',en:'English',ja:'日本語'}[lang()];
  dialog.querySelectorAll('[data-preference-step]').forEach(b=>{const name=b.dataset.preferenceStep;b.disabled=busy||!edit||(['mode','size'].includes(name)&&!native)||(name==='size'&&draft.mode!=='windowed');b.setAttribute('aria-label',t(b.dataset.direction==='-1'?'previous':'next')+' · '+t(name));});
  $('desktop-apply').disabled=busy||!isDirty();$('desktop-revert').disabled=busy;
  dialog.querySelector('.preferences-body').inert=settling;
  $('desktop-change-status').textContent=t(busy?'applying':isDirty()?'pending':'applied');
  $('desktop-size-note').textContent=t(draft.mode==='windowed'?'sizeNote':'windowOnly');
  dialog.querySelector('[data-desktop-back]').setAttribute('aria-label',t('close'));
  $('desktop-current').textContent=a?`${t('current')}: ${t(a.mode)} · ${a.logical.map(Math.round).join(' × ')}`:t('html');
  if(a){const canvas=globalThis.OpticsLab?.debug?.eye3d?.canvas;
   $('desktop-actual').textContent=[`${t('monitor')}: ${a.monitor.join(' × ')}`,`${t('work')}: ${a.workArea.join(' × ')}`,`${t('scale')}: ${Math.round(a.scale*100)}%`,`${t('logical')}: ${a.logical.map(Math.round).join(' × ')}`,`${t('physical')}: ${a.physical.join(' × ')}`,`${t('viewport')}: ${innerWidth} × ${innerHeight}`,`${t('canvas')}: ${canvas?canvas.width+' × '+canvas.height:'—'}`].join('\n');
  }else $('desktop-actual').textContent=`${t('viewport')}: ${innerWidth} × ${innerHeight}`;
  audioUI();
 }
 async function refresh(){if(!native||!displayStarted||working||settling||reading||disposed)return;reading=true;const revision=displayRevision;try{const actual=await native.display('read');if(revision!==displayRevision)return;lastActual=actual;persist(actual);syncDraft();}catch(e){if(revision===displayRevision)notice=t('error')+' '+String(e);}finally{reading=false;showActual();}}
 function schedule(){clearTimeout(refreshTimer);refreshTimer=setTimeout(refresh,180);}
 async function apply(preference,operation='apply'){
  if(!native||working||settling)return false;working=true;displayRevision++;notice='';showActual();
  try{lastActual=await native.display(operation,preference);persist(lastActual);syncDraft();notice=notice||t(preference.mode==='windowed'&&(preference.width!==lastActual.windowed[0]||preference.height!==lastActual.windowed[1])?'clamped':'applied');return true;}
  catch(e){notice=t('error')+' '+String(e);try{lastActual=await native.display('read');persist(lastActual);}catch{}return false;}
  finally{working=false;showActual();schedule();}
 }
 function button(parent){if(!parent||parent.querySelector('[data-desktop-open]'))return;const b=document.createElement('button');b.type='button';b.dataset.desktopOpen='';b.dataset.localeIgnore='';b.textContent=t('settings');parent.append(b);}
 function selectTab(name,focus=false){activeTab=name;dialog.querySelectorAll('[data-settings-tab]').forEach(b=>{const selected=b.dataset.settingsTab===name;b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;if(selected&&focus)b.focus();});dialog.querySelectorAll('[data-settings-panel]').forEach(p=>p.hidden=p.dataset.settingsPanel!==name);}
 async function open(target){
  if(globalThis.AfterimageConsent?.blocked())return;
  mount();if(dialog.open||opening)return;opening=true;restoreFocus=target||document.activeElement;notice='';
  try{
   if(native){try{lastActual=await native.display('read');}catch(error){notice=t('error')+' '+String(error);}}
   syncDraft();beginEdit();showActual();selectTab(activeTab);dialog.showModal();
  }finally{opening=false;}
 }
 function mount(){
  button(document.querySelector('.garden-toolbar nav'));
  if(!dialog){
   dialog=$('settings-dialog')||document.createElement('dialog');const main=dialog.id==='settings-dialog';
   const language=dialog.querySelector('.language-settings'),theme=dialog.querySelector('.theme-preview'),archives=dialog.querySelector('.archive-settings');
   if(!main)dialog.id='desktop-settings';dialog.dataset.afterimageSettings='';
   const title=main?'settings-title':'desktop-settings-title';dialog.setAttribute('aria-labelledby',title);
   const tabs=['display','audio','language',...(main?['saves']:[])];
   dialog.innerHTML=`<header class="preferences-header" data-locale-ignore><h2 id="${title}" data-pref-label="settings"></h2><button type="button" class="preferences-close dialog-close" data-desktop-back><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header>
   <nav class="preferences-tabs" role="tablist" aria-labelledby="${title}" data-locale-ignore>${tabs.map(tab=>`<button type="button" role="tab" id="preferences-tab-${tab}" aria-controls="preferences-panel-${tab}" data-settings-tab="${tab}" data-pref-label="${tab}Tab"></button>`).join('')}</nav>
   <div class="preferences-body"><section id="preferences-panel-display" role="tabpanel" aria-labelledby="preferences-tab-display" data-settings-panel="display">
    <fieldset id="desktop-display-fields"><legend class="preferences-eyebrow" data-pref-label="display" data-locale-ignore></legend>${stepper('mode','mode')}${stepper('size','size')}<input id="desktop-mode" type="hidden"><input id="desktop-size" type="hidden"><p class="preference-hint" id="desktop-size-note" data-locale-ignore></p></fieldset>
    ${stepper('theme','theme')}<button type="button" id="preferences-theme-default" data-locale-ignore></button><div id="preferences-theme" hidden></div>
    <div class="preferences-secondary"><button type="button" id="desktop-reset" data-pref-label="reset" data-locale-ignore></button><details class="preferences-details"><summary data-pref-label="details" data-locale-ignore></summary><p id="desktop-current" data-locale-ignore></p><pre id="desktop-actual" data-locale-ignore></pre></details></div>
   </section><section id="preferences-panel-audio" role="tabpanel" aria-labelledby="preferences-tab-audio" data-settings-panel="audio" hidden></section>
   <section id="preferences-panel-language" role="tabpanel" aria-labelledby="preferences-tab-language" data-settings-panel="language" hidden><p class="preferences-eyebrow" data-pref-label="languageTab" data-locale-ignore></p>${stepper('language','language')}<p class="preference-hint" data-pref-label="languageNote" data-locale-ignore></p><div id="preferences-language-controls" hidden></div></section>
   ${main?'<section id="preferences-panel-saves" role="tabpanel" aria-labelledby="preferences-tab-saves" data-settings-panel="saves" hidden><p data-pref-label="savesNote" data-locale-ignore></p></section>':''}</div>
   <footer class="preferences-footer" data-locale-ignore><div class="preferences-status"><span id="desktop-change-status" role="status"></span><small data-pref-label="previewNote"></small><p id="desktop-notice" role="status"></p></div><div class="preferences-commit"><button type="button" id="desktop-revert" data-pref-label="cancel"></button><button type="button" id="desktop-apply" data-pref-label="confirm"></button></div><div id="preferences-support"><button type="button" id="preferences-disclaimer"></button><span id="preferences-reference"></span></div></footer>`;
   if(theme)$('preferences-theme').append(theme);if(language)$('preferences-language-controls').append(language);if(archives)$('preferences-panel-saves').append(archives);
   if(!main)document.body.append(dialog);
   const style=document.createElement('style');style.textContent=`
   [data-afterimage-settings]{--pref-accent:var(--paper-accent,var(--accent,#a65f2c));--pref-line:color-mix(in srgb,currentColor 18%,transparent);box-sizing:border-box;width:min(840px,calc(100vw - 32px));max-width:none;max-height:calc(100dvh - 32px);padding:0;border:1px solid var(--pref-line);border-radius:6px;background:var(--paper-panel,var(--panel,#f3eee4));color:var(--paper-text,var(--ink,#302c27));font:15px/1.55 var(--sans,system-ui);overflow:auto}
   [data-afterimage-settings]::backdrop,#settings-departure::backdrop{background:#0009}
   [data-afterimage-settings] .preferences-header{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:22px 32px 10px}
   [data-afterimage-settings] h2{margin:0;font-size:25px;font-weight:500;letter-spacing:.06em}
   [data-afterimage-settings] button,[data-afterimage-settings] select{font:inherit;color:inherit;background:transparent;border:0;border-radius:3px;padding:10px 16px;min-height:44px;cursor:pointer}
   [data-afterimage-settings] option{background:var(--paper-panel,var(--panel,#f3eee4));color:var(--paper-text,var(--ink,#302c27))}
   [data-afterimage-settings] button:disabled{opacity:.38;cursor:default}
   [data-afterimage-settings] button:hover:not(:disabled){background:color-mix(in srgb,currentColor 6%,transparent)}
   [data-afterimage-settings] :is(button,input,select,summary):focus-visible{outline:2px solid var(--pref-accent);outline-offset:3px}
   [data-afterimage-settings] .preferences-close{display:grid;place-items:center;width:44px;padding:10px}
   [data-afterimage-settings] :is(.preferences-close,.preference-stepper button) svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.6;pointer-events:none}
   [data-afterimage-settings] .preferences-tabs{display:flex;gap:24px;margin:0 32px;overflow-x:auto;border-bottom:1px solid var(--pref-line)}
   [data-afterimage-settings] .preferences-tabs button{flex-shrink:0;padding:12px 2px;border-radius:0;position:relative;font-weight:400;opacity:.6}
   [data-afterimage-settings] .preferences-tabs button[aria-selected="true"]{color:var(--pref-accent);opacity:1;box-shadow:inset 0 -2px currentColor}
   [data-afterimage-settings] .preferences-body{padding:28px 32px;min-height:220px}
   [data-afterimage-settings] [hidden]{display:none!important}
   [data-afterimage-settings] section{margin:0;padding:0;border:0}
   [data-afterimage-settings] fieldset{padding:0;margin:0;border:0;min-width:0}
   [data-afterimage-settings] .preferences-eyebrow{font-size:12px;letter-spacing:.12em;opacity:.6;margin:0 0 14px}
   [data-afterimage-settings] .preference-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(230px,1.1fr);align-items:center;gap:24px;min-height:64px;padding:4px 0}
   [data-afterimage-settings] .preference-stepper{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;align-items:center;gap:12px}
   [data-afterimage-settings] .preference-stepper button{display:grid;place-items:center;padding:10px;color:var(--pref-accent)}
   [data-afterimage-settings] .preference-stepper output{display:block;text-align:center;overflow-wrap:anywhere;font-variant-numeric:tabular-nums;line-height:1.5;color:var(--pref-accent)}
   [data-afterimage-settings] .preference-hint{margin:2px 0 16px;font-size:12px;opacity:.58}
   [data-afterimage-settings] .preferences-secondary{border-top:1px solid var(--pref-line);margin-top:20px;padding-top:12px}
   [data-afterimage-settings] .preferences-secondary>button{padding:8px 0;font-size:13px;text-decoration:underline;text-underline-offset:4px}
   [data-afterimage-settings] .preferences-details{margin-top:4px;font-size:12px;opacity:.75}
   [data-afterimage-settings] .preferences-details summary{cursor:pointer;min-height:36px;display:flex;align-items:center}
   [data-afterimage-settings] pre{font:12px/1.7 ui-monospace,monospace;white-space:pre-wrap;overflow-wrap:anywhere}
   [data-afterimage-settings] .preferences-footer{margin:0 32px;padding:18px 0 22px;border-top:1px solid var(--pref-line);display:flex;flex-wrap:wrap;align-items:center;gap:12px 24px}
   [data-afterimage-settings] .preferences-status{flex:1 1 220px;min-width:0;font-size:12px}
   [data-afterimage-settings] .preferences-status small{display:block;opacity:.6;margin-top:3px}
   [data-afterimage-settings] #desktop-notice{margin:4px 0 0;overflow-wrap:anywhere}
   [data-afterimage-settings] #desktop-notice:empty{display:none}
   [data-afterimage-settings] .preferences-commit{display:flex;flex-wrap:wrap;gap:16px}
   [data-afterimage-settings] .preferences-commit button{padding:8px 4px;border-radius:0;border-bottom:1px solid var(--pref-line)}
   [data-afterimage-settings] #desktop-apply{color:var(--pref-accent);border-color:currentColor}
   [data-afterimage-settings] #preferences-support:empty{display:none}
   [data-afterimage-settings] #preferences-support{width:100%;font-size:12px}
   [data-afterimage-settings] .archive-settings{display:flex;gap:16px;flex-wrap:wrap}
   #settings-departure{box-sizing:border-box;width:min(520px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;padding:28px;border:1px solid var(--line,#85755f);background:var(--paper-panel,var(--panel,#f3eee4));color:var(--paper-text,var(--ink,#302c27));font:15px/1.6 var(--sans,system-ui)}
   #settings-departure h2{font-size:22px;margin:0 0 12px}#settings-departure p{opacity:.8}
   .settings-question-actions{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:12px;margin-top:24px}
   .settings-question-actions button{font:inherit;min-height:44px;background:transparent;color:inherit;border:0;border-bottom:1px solid currentColor;padding:8px;cursor:pointer}
   .settings-question-actions button:focus-visible{outline:2px solid var(--paper-accent,var(--accent,#a65f2c));outline-offset:3px}
   @media(max-width:620px){[data-afterimage-settings] .preferences-header{padding:16px 20px 8px}[data-afterimage-settings] .preferences-tabs{gap:20px;margin:0 20px}[data-afterimage-settings] .preferences-body{padding:20px;min-height:180px}[data-afterimage-settings] .preferences-footer{margin:0 20px}[data-afterimage-settings] .preference-row{grid-template-columns:1fr;gap:0;padding:10px 0}[data-afterimage-settings] .preference-row>span{font-size:13px;opacity:.75}[data-afterimage-settings] .preference-stepper{grid-template-columns:44px minmax(0,1fr) 44px}[data-afterimage-settings] .preferences-commit{width:100%;justify-content:flex-end}}
   `;
   document.head.append(style);
   // Navigation may already have focused its destination before this queued
   // close event. Only restore focus when no other control has claimed it.
   dialog.addEventListener('close',()=>{if(dialog.open)return;if(edit){dialog.showModal();void closeSettings();return;}syncDraft();const active=document.activeElement,target=restoreFocus?.isConnected?restoreFocus:restoreFocus?.id?$(restoreFocus.id):null;if(active===document.body||active===target||dialog.contains(active))target?.focus({preventScroll:true});});
   dialog.addEventListener('cancel',event=>{event.preventDefault();void closeSettings();});
   dialog.querySelector('[role=tablist]').addEventListener('keydown',event=>{const tabs=[...dialog.querySelectorAll('[data-settings-tab]')],index=tabs.indexOf(event.target);if(index<0)return;let next;if(event.key==='ArrowRight')next=(index+1)%tabs.length;else if(event.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=tabs.length-1;else return;event.preventDefault();selectTab(tabs[next].dataset.settingsTab,true);});
  }
  // Optical Lab rebuilds its header when its language changes. Adopt the new
  // controls after each render, retaining their existing delegated handlers.
  const controls=$('lab-preference-controls');
  if(controls){const theme=controls.querySelector('#theme')?.closest('label'),language=controls.querySelector('#language')?.closest('label'),support=controls.querySelector('[data-action=sources]');if(theme)$('preferences-theme').replaceChildren(theme);if(language)$('preferences-language-controls').replaceChildren(language);if(support)$('preferences-reference').replaceChildren(support);controls.remove();}
  globalThis.AfterimageBGM.mount($('preferences-panel-audio'));
  selectTab(activeTab);showActual();
 }
 document.addEventListener('click',event=>{
  const target=event.target.closest?.('button');if(!target)return;
  if(target.hasAttribute('data-desktop-open'))open(target);
  if(target.hasAttribute('data-desktop-back'))void closeSettings();
  if(target.dataset.settingsTab){selectTab(target.dataset.settingsTab);showActual();}
  if(target.dataset.preferenceStep)void step(target.dataset.preferenceStep,Number(target.dataset.direction));
  if(target.hasAttribute('data-desktop-exit'))native?.close().catch(e=>{notice=t('error')+' '+String(e);showActual();});
  if(target.id==='desktop-apply')void closeSettings('save');
  if(target.id==='preferences-disclaimer')globalThis.AfterimageConsent.review();
  if(target.id==='preferences-theme-default'&&edit&&!working&&!settling){
   if($('theme')){$('theme').value='black';$('theme').dispatchEvent(new Event('change',{bubbles:true}));}
   else dialog.querySelector('[data-theme-choice=black]')?.click();showActual();
  }
  if(target.id==='desktop-reset')void apply({...defaults});
  if(target.id==='desktop-revert')void closeSettings('discard');
 });
 // Resolve pending settings before the existing in-document navigation runs.
 document.addEventListener('click',event=>{
  const target=event.target.closest?.('[data-page]');if(!target||!dialog?.open||!dialog.contains(target))return;
  event.preventDefault();event.stopImmediatePropagation();if(working||settling)return;
  void resolveSettings().then(ok=>{if(ok){dialog.close();target.click();}});
 },true);
 window.addEventListener('beforeunload',event=>{if((isDirty()||working||settling)&&!allowsUnload(event)){event.preventDefault();event.returnValue='';}});
 const languageObserver=new MutationObserver(()=>{showActual();departureLabels();questionLabels();});languageObserver.observe(document.documentElement,{attributes:true,attributeFilter:['lang','data-theme']});
 window.addEventListener('afterimage-settings-mount',mount);
 window.addEventListener('afterimage-display-change',schedule);window.addEventListener('resize',schedule);window.addEventListener('focus',schedule);
 window.addEventListener('pagehide',()=>{disposed=true;clearTimeout(refreshTimer);languageObserver.disconnect();});
 window.addEventListener('pageshow',()=>{disposed=false;languageObserver.observe(document.documentElement,{attributes:true,attributeFilter:['lang','data-theme']});schedule();});
 globalThis.AfterimagePreferences=Object.freeze({display:()=>lastActual,applyDisplay:apply,audio,mount,open,confirmDeparture,allowsUnload,leave,storage,status:()=>({editing:!!edit,dirty:isDirty(),busy:working||settling})});
 function storageNotice(){
  const state=native?.preferences?.status();if(!state)return;
  let node=$('afterimage-preference-storage');
  if(!node&&document.body){node=document.createElement('div');node.id='afterimage-preference-storage';node.className='system-message';node.setAttribute('role','status');node.dataset.localeIgnore='';node.style.cssText='position:fixed;inset:auto auto 16px 16px;max-width:min(520px,calc(100vw - 32px));padding:12px 16px;background:var(--panel,#242424);color:var(--text,#f0ede7);border:1px solid var(--line,#80786e);z-index:2147483646;pointer-events:auto';document.body.append(node);}
  const recovery={zh:'系统设置已从上次有效副本恢复；损坏原件已保留。',en:'Settings were restored from the previous valid copy. The damaged original was preserved.',ja:'前回の有効な設定を復元しました。破損した原本は保持されています。'};
  const adjusted={zh:'旧音乐偏好中的无效项目已恢复默认；有效选曲及其他设置已保留。',en:'Invalid items in legacy music preferences were reset. Valid selections and other settings were preserved.',ja:'旧音楽設定の無効な項目を既定値に戻しました。有効な選曲とほかの設定は保持されています。'};
  if(node){node.hidden=!state.error&&!state.recovered&&!state.legacyAdjusted;node.replaceChildren();if(!node.hidden){const message=document.createElement('span');message.textContent=state.error?t('persist'):state.recovered?recovery[lang()]:adjusted[lang()];node.append(message);if(state.error){const retry=document.createElement('button');retry.textContent={zh:'重试保存',en:'Retry saving',ja:'保存を再試行'}[lang()];retry.onclick=()=>native.preferences.retry();node.append(retry);}}}
  if(state.error){notice=t('persist');showActual();}
 }
 window.addEventListener('afterimage-settings-storage',storageNotice);
 const start=()=>{mount();if(native)Promise.resolve(native.preferences?.ready).then(async()=>{storageNotice();await apply(load(),'restore');displayStarted=true;schedule();});};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();

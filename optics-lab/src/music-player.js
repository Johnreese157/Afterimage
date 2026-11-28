/* One BGM controller per active document, shared by both offline applications.
 * Preferences use the existing host store. No simulator, story or save dependency. */
(function (global) {
 'use strict';
 function createMusic({registry,storage,createAudio=()=>new Audio(),random=Math.random,notify=()=>{}}) {
  const tracks=registry.tracks,byId=new Map(tracks.map(t=>[t.id,t])),defaults=Object.fromEntries(tracks.filter(t=>t.defaultSection).map(t=>[t.defaultSection,t.id]));
  const musicKey='afterimage.music.preferences.v1',audioKey='afterimage.audio.preferences.v1';
  const cleanMusic=p=>({repeat:['off','one','all'].includes(p?.repeat)?p.repeat:'one',shuffle:p?.shuffle===true,paused:p?.paused===true,
   sections:Object.fromEntries(Object.entries(p?.sections&&typeof p.sections==='object'?p.sections:{}).filter(([s,id])=>Object.hasOwn(defaults,s)&&byId.has(id)))});
  const cleanAudio=p=>({volume:Number.isInteger(p?.volume)&&p.volume>=0&&p.volume<=100?p.volume:60,muted:p?.muted===true});
  let warning='',prefs,volume,element=null,section=null,id=null,state='noTrack',error='',serial=0,created=0,disposed=0,history=[],bag=[],seen=new Set(),generation=0,sourceIndex=0,alive=true;
  const resources=new Map(tracks.map(t=>[t.id,{state:'unloaded',error:''}]));
  function read(key){try{return JSON.parse(storage.getItem(key));}catch(e){warning='storage';return null;}}
  prefs=cleanMusic(read(musicKey));volume=cleanAudio(read(audioKey));
  function save(key,value){try{storage.setItem(key,JSON.stringify(value));warning='';}catch(e){warning='storage';}emit();}
  function emit(){notify(status());}
  function status(){const current=byId.get(id);return {section,trackId:id,track:current?{id:current.id,title:current.title,author:current.author,path:current.sources[sourceIndex]?.file,license:current.license}:null,state,error,warning,generation,pausedIntent:prefs.paused,repeat:prefs.repeat,shuffle:prefs.shuffle,
   sections:{...prefs.sections},defaultTrackId:defaults[section]||null,custom:!!prefs.sections[section],currentTime:Number.isFinite(element?.currentTime)?element.currentTime:0,
   duration:Number.isFinite(element?.duration)&&element.duration>0?element.duration:null,volume:element?element.volume:volume.volume/100,muted:volume.muted,
   created,disposed,live:element?1:0,resourceStates:Object.fromEntries(resources)};}
  function release(){serial++;generation++;if(element){const old=element;element=null;old.pause();old.removeAttribute('src');old.load();disposed++;}}
  function applyVolume(){if(element){element.volume=volume.volume/100;element.muted=volume.muted;}}
  function resetTraversal(){history=[];seen=new Set(id?[id]:[]);bag=[];}
  function failed(message){element?.pause();state='audioError';error=message;if(id)resources.set(id,{state:'error',error:message});emit();}
  async function play(manual=true){
   if(!element)return false;
   if(manual){prefs.paused=false;save(musicKey,prefs);}
   if(prefs.paused)return false;
   const target=element,ticket=++serial;
   try {await target.play();if(target!==element||ticket!==serial||!alive){if(target!==element||prefs.paused||!alive)target.pause();return false;}
    state=target.paused?'paused':'playing';error='';emit();return !target.paused;
   }catch(e){if(target===element&&ticket===serial){state=e.name==='NotAllowedError'?'blocked':'audioError';error=String(e.message||e);emit();}return false;}
  }
  function pause(){prefs.paused=true;serial++;element?.pause();if(element)state='paused';save(musicKey,prefs);}
  function begin(url,autoplay){
   release();const target=createAudio();element=target;created++;target.preload='metadata';target.loop=false;state='loading';error='';
   const current=fn=>(...args)=>{if(element===target&&alive)fn(...args);};
   const metadata=current(()=>{
    // Metadata readiness is not playback permission. In particular, a late
    // event must preserve blocked so the first user gesture can unlock audio.
    if(state==='loading'||state==='unknownDuration')state=!Number.isFinite(target.duration)||target.duration<=0?'unknownDuration':target.paused?'paused':'playing';
    if(id&&state!=='audioError')resources.set(id,{state:'ready',error:''});emit();
   });
   target.addEventListener('loadedmetadata',metadata);target.addEventListener('durationchange',metadata);
   target.addEventListener('timeupdate',current(emit));target.addEventListener('seeked',current(emit));
   target.addEventListener('playing',current(()=>{if(prefs.paused){target.pause();return;}state='playing';error='';emit();}));
   target.addEventListener('pause',current(()=>{if(state==='playing')state=target.ended?'ended':'paused';emit();}));
   target.addEventListener('ended',current(()=>{state='ended';if(prefs.paused){emit();return;}if(prefs.repeat==='one'){target.currentTime=0;void play(false);}else advance(false);emit();}));
   target.addEventListener('error',current(()=>{
    const entry=byId.get(id);if(entry&&sourceIndex+1<entry.sources.length){sourceIndex++;begin(entry.sources[sourceIndex].url,autoplay);return;}
    failed('MEDIA '+(target.error?.code||'UNKNOWN')+': '+(target.error?.message||'Missing or undecodable audio'));
   }));
   target.src=url;applyVolume();if(id)resources.set(id,{state:'loading',error:''});target.load();emit();if(autoplay&&!prefs.paused)void play(false);return target;
  }
  function load(next,{autoplay=true,remember=false,reset=true}={}){
   if(!byId.has(next))return false;
   id=next;sourceIndex=0;if(reset)resetTraversal();else seen.add(id);
   if(remember&&section){prefs.sections[section]=id;save(musicKey,prefs);}
   const entry=byId.get(id),source=entry.sources[0];
   if(!source?.url||!/^data:audio\//.test(source.url)){release();failed('RESOURCE: missing embedded audio');return false;}
   begin(source.url,autoplay);return true;
  }
  function available(){return tracks.filter(t=>resources.get(t.id)?.state!=='error').map(t=>t.id);}
  function nextId(manual){
   const list=available();if(!list.length)return null;
   if(prefs.shuffle){
    if(!bag.length){let candidates=list.filter(v=>v!==id&&(manual||prefs.repeat==='all'||!seen.has(v)));
     if(!candidates.length)return (manual||prefs.repeat==='all')?list[0]:null;
     for(let i=candidates.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[candidates[i],candidates[j]]=[candidates[j],candidates[i]];}bag=candidates;
    }return bag.shift();
   }
   const at=list.indexOf(id);if(at+1<list.length)return list[at+1];return manual||prefs.repeat==='all'?list[0]:null;
  }
  function advance(manual=true){const next=nextId(manual);if(!next){state='ended';emit();return false;}if(id)history.push(id);if(manual)prefs.paused=false;return load(next,{remember:manual,reset:false});}
  function previous(){let next=prefs.shuffle?history.pop():null;if(!next){const list=available();next=list[(list.indexOf(id)-1+list.length)%list.length];}prefs.paused=false;bag=[];return load(next,{remember:true,reset:false});}
  function route(page){
   const next=page==='optical'?'optical':page==='menu-page'?'menu-page':page==='garden-page'?'garden-page':['simulations-page','main','experiment-page','new-page'].includes(page)?'simulations-page':null;
   // Archive/help/settings overlays retain the actual originating music scene.
   if(!next||section===next)return;section=next;load(prefs.sections[next]||defaults[next]);
  }
  function select(track){if(!byId.has(track))return false;prefs.paused=false;return load(track,{remember:true});}
  function restore(){if(!section)return;delete prefs.sections[section];save(musicKey,prefs);load(defaults[section]);}
  function seek(seconds,token=generation){if(token!==generation)return {ok:false,reason:'changed'};const duration=status().duration;if(!duration)return {ok:false,reason:'duration'};
   if(!Number.isFinite(seconds)||seconds<0)return {ok:false,reason:'time'};const clamped=Math.min(seconds,duration);try{element.currentTime=clamped;emit();return {ok:true,time:clamped,clamped:clamped!==seconds};}catch(e){return {ok:false,reason:'seek'};}}
  function parseTime(text){if(typeof text!=='string'||!/^\d{1,3}:[0-5]\d(?::[0-5]\d)?$/.test(text.trim()))return null;const parts=text.trim().split(':').map(Number);return parts.reduce((a,b)=>a*60+b,0);}
  function hydrate({restorePlayback=false}={}){const previousPrefs=prefs;prefs=cleanMusic(read(musicKey));volume=cleanAudio(read(audioKey));applyVolume();
   if(restorePlayback&&section&&previousPrefs.sections[section]!==prefs.sections[section])load(prefs.sections[section]||defaults[section]);
   if(prefs.paused&&!previousPrefs.paused){serial++;element?.pause();state=element?'paused':'noTrack';}
   else if(restorePlayback&&!prefs.paused&&previousPrefs.paused)void play(false);
   if(restorePlayback&&(prefs.repeat!==previousPrefs.repeat||prefs.shuffle!==previousPrefs.shuffle)){seen=new Set(id?[id]:[]);bag=[];}emit();}
  return Object.freeze({status,route,select,restore,play,pause,next:()=>advance(true),previous,seek,parseTime,hydrate,
   setRepeat(mode){if(!['off','one','all'].includes(mode))throw Error('Invalid repeat mode');prefs.repeat=mode;seen=new Set(id?[id]:[]);bag=[];save(musicKey,prefs);},
   setShuffle(value){if(typeof value!=='boolean')throw Error('Invalid shuffle');prefs.shuffle=value;seen=new Set(id?[id]:[]);bag=[];save(musicKey,prefs);},
   retry(){if(id)load(id);},unlock(){if(state==='blocked'&&!prefs.paused)void play(false);},
   preferences:()=>({...volume}),setVolume(value){if(!Number.isFinite(value)||value<0||value>100)throw Error('Volume must be 0–100');volume.volume=Math.round(value);applyVolume();save(audioKey,volume);},
   setMuted(value){if(typeof value!=='boolean')throw Error('Mute must be boolean');volume.muted=value;applyVolume();save(audioKey,volume);},reset(){volume={volume:60,muted:false};applyVolume();save(audioKey,volume);},
   attach(url){if(typeof url!=='string'||!(/^(data:audio\/|blob:)/.test(url)))throw Error('Only embedded audio or local Blob URLs are supported');id=null;const result=begin(url,false);state='paused';emit();return result;},
   dispose(){release();state='noTrack';emit();},shutdown(){alive=false;release();state='noTrack';emit();},resume(){alive=true;section=null;},
   registry:tracks.map(({sources,...t})=>({...t,sources:sources.map(({url,...s})=>s)}))});
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={createMusic};
 if(typeof document==='undefined'||typeof MutationObserver==='undefined'||!global.AfterimageMusicRegistry)return;
 const registry=global.AfterimageMusicRegistry;
 let panel=null,drag=null,jumpToken=null,feedback='',transient=new Map(),started=false,pendingRoute=null;
 const preferenceStorage=()=>global.AfterimagePreferences?.storage||global.AfterimageNative?.preferences||localStorage;
 const storage={getItem(key){try{return preferenceStorage().getItem(key);}catch(e){if(transient.has(key))return transient.get(key);throw e;}},
  setItem(key,value){transient.set(key,value);preferenceStorage().setItem(key,value);}};
 const core=createMusic({registry,storage,notify:()=>render()});
 const copy={
  zh:{heading:'背景音乐',track:'曲目',previous:'上一首',next:'下一首',play:'播放',pause:'暂停',retry:'重新加载',repeat:'循环模式',off:'关闭循环',one:'单曲循环',all:'列表循环',shuffle:'随机播放',restore:'恢复本区域默认音乐',volume:'BGM 音量',mute:'静音 BGM',reset:'恢复音量默认值',seek:'播放进度',jump:'跳转',time:'指定时间（MM:SS）',credits:'音乐署名与授权',source:'来源',license:'授权',default:'本区域默认曲目',custom:'本区域已记住选曲',menu:'主菜单',simulator:'模拟练习',optical:'光学实验室',garden:'花园',loading:'正在加载…',playing:'正在播放',paused:'已暂停',ended:'播放结束',noTrack:'尚未加载曲目',blocked:'点击播放以启用声音。',audioError:'音频加载或播放失败，请重新加载或选择其他曲目。',unknownDuration:'暂时无法读取时长。',storage:'音乐偏好未能保存；本次会话仍可使用。',timeError:'请输入有效的 MM:SS 或 HH:MM:SS 时间。',durationError:'时长尚未就绪，暂时不能跳转。',changed:'曲目已切换，请重新选择时间。',clamped:'输入超出时长，已跳到曲目末尾。',seekError:'跳转失败，请重试。'},
  en:{heading:'Background music',track:'Track',previous:'Previous',next:'Next',play:'Play',pause:'Pause',retry:'Reload',repeat:'Repeat mode',off:'Repeat off',one:'Repeat one',all:'Repeat all',shuffle:'Shuffle',restore:'Restore section default music',volume:'BGM volume',mute:'Mute BGM',reset:'Reset volume',seek:'Playback position',jump:'Go',time:'Time (MM:SS)',credits:'Music credits & licenses',source:'Source',license:'License',default:'Section default track',custom:'Selection saved for this section',menu:'Main menu',simulator:'Simulations',optical:'Optical Lab',garden:'Garden',loading:'Loading…',playing:'Playing',paused:'Paused',ended:'Playback ended',noTrack:'No track loaded',blocked:'Press Play to enable audio.',audioError:'Audio could not load or play. Reload or select another track.',unknownDuration:'Duration is not available yet.',storage:'Music preferences could not be saved; this session remains usable.',timeError:'Enter a valid MM:SS or HH:MM:SS time.',durationError:'Wait for the duration before seeking.',changed:'The track changed. Choose the time again.',clamped:'Time exceeded duration; moved to the end.',seekError:'Seek failed. Please retry.'},
  ja:{heading:'背景音楽',track:'曲',previous:'前の曲',next:'次の曲',play:'再生',pause:'一時停止',retry:'再読み込み',repeat:'リピート',off:'リピートなし',one:'1曲リピート',all:'全曲リピート',shuffle:'シャッフル',restore:'このセクションの既定曲に戻す',volume:'BGM 音量',mute:'BGM をミュート',reset:'音量を初期値に戻す',seek:'再生位置',jump:'移動',time:'時刻（MM:SS）',credits:'音楽クレジット・ライセンス',source:'配布元',license:'ライセンス',default:'セクションの既定曲',custom:'このセクションの選曲を保存済み',menu:'メインメニュー',simulator:'シミュレーション',optical:'光学実験室',garden:'ガーデン',loading:'読み込み中…',playing:'再生中',paused:'一時停止中',ended:'再生終了',noTrack:'曲が未読み込みです',blocked:'再生を押すと音声が有効になります。',audioError:'音声を読み込めません。再読み込み、または別の曲を選んでください。',unknownDuration:'再生時間を取得できません。',storage:'音楽設定を保存できません。現在のセッションでは使用できます。',timeError:'有効な MM:SS または HH:MM:SS を入力してください。',durationError:'再生時間の取得後に操作してください。',changed:'曲が変わりました。時刻を選び直してください。',clamped:'再生時間を超えたため末尾に移動しました。',seekError:'移動に失敗しました。再試行してください。'}
 };
 Object.assign(copy.zh,{converted:'WAV 转为 OGG；未剪辑、未调整增益。',unchanged:'音频内容未修改。'});
 Object.assign(copy.en,{converted:'WAV converted to OGG; no editing or gain change.',unchanged:'Audio bytes unchanged.'});
 Object.assign(copy.ja,{converted:'WAV を OGG に変換。編集・ゲイン変更なし。',unchanged:'音声データは未変更です。'});
 Object.assign(copy.zh,{more:'更多音乐设置',unmute:'取消静音 BGM',custom:'本区域自定义曲目'});
 Object.assign(copy.en,{more:'More music settings',unmute:'Unmute BGM',custom:'Section custom track'});
 Object.assign(copy.ja,{more:'音楽の詳細設定',unmute:'BGM のミュートを解除',custom:'このセクションの選択曲'});
 const icons={
  previous:'<path d="M6 5v14"/><path d="m18 5-10 7 10 7Z" fill="currentColor" stroke="none"/>',
  next:'<path d="M18 5v14"/><path d="m6 5 10 7-10 7Z" fill="currentColor" stroke="none"/>',
  play:'<path d="m8 4 12 8-12 8Z" fill="currentColor" stroke="none"/>',
  pause:'<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>',
  repeat:'<path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-3v4a3 3 0 0 1-3 3H3"/>',
  one:'<path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-3v4a3 3 0 0 1-3 3H3"/><path d="m10 10 2-1v6m-2 0h4"/>',
  shuffle:'<path d="M3 6h2c5 0 9 12 14 12h2m-4-4 4 4-4 4M3 18h2c2 0 4-2 5-4m4-4c2-3 3-4 5-4h2m-4-4 4 4-4 4"/>',
  volume:'<path d="m11 4-5 4H3v8h3l5 4Zm4 4a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  quiet:'<path d="m11 4-5 4H3v8h3l5 4Zm4 4a6 6 0 0 1 0 8"/>',
  mute:'<path d="m11 4-5 4H3v8h3l5 4Zm5 5 5 6m0-6-5 6"/>',
  more:'<circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
  chevron:'<path d="m7 10 5 5 5-5"/>',
  reload:'<path d="M20 7a9 9 0 1 0 1 8M20 3v5h-5"/>',
  jump:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
  restore:'<path d="M4 8a8 8 0 1 1-1 7M4 3v6h6"/><path d="M14 8v6a2 2 0 1 1-2-2h2"/>'
 };
 const svg=name=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${icons[name]}</svg>`;
 const button=(id,name,key)=>`<button type="button" id="${id}" class="music-icon" data-music-tip="${key}" data-icon="${name}">${svg(name)}</button>`;
 function iconControl(id,name,label,pressed){const node=$(id);if(node.dataset.icon!==name){node.innerHTML=svg(name);node.dataset.icon=name;}node.title=label;node.setAttribute('aria-label',label);if(pressed!==undefined)node.setAttribute('aria-pressed',String(pressed));}
 const language=()=>document.documentElement.lang.startsWith('ja')?'ja':document.documentElement.lang.startsWith('en')?'en':'zh';
 const t=k=>copy[language()][k]||k;
 const fmt=s=>{if(!Number.isFinite(s))return '--:--';s=Math.floor(Math.max(0,s));return (s>=3600?String(Math.floor(s/3600)).padStart(2,'0')+':':'')+String(Math.floor(s/60)%60).padStart(2,'0')+':'+String(s%60).padStart(2,'0');};
 const $=id=>panel?.querySelector('#'+id);
 function render(){if(!panel)return;const s=core.status(),v=core.preferences();
  panel.querySelectorAll('[data-music-label]').forEach(e=>e.textContent=t(e.dataset.musicLabel));
  panel.querySelectorAll('[data-music-tip]').forEach(e=>{e.title=t(e.dataset.musicTip);e.setAttribute('aria-label',t(e.dataset.musicTip));});
  $('music-title').textContent=s.track?.title||t('noTrack');$('music-author').textContent=s.track?.author||'';
  $('music-section').textContent=t({'menu-page':'menu','simulations-page':'simulator',optical:'optical','garden-page':'garden'}[s.section]||'menu')+' · '+(s.trackId===s.defaultTrackId?t('default'):s.custom?t('custom'):'');
  $('music-track').value=s.trackId||'';
  iconControl('desktop-play',s.state==='playing'?'pause':'play',t(s.state==='playing'?'pause':'play'),s.state==='playing');$('desktop-play').disabled=!s.live;
  iconControl('music-repeat',s.repeat==='one'?'one':'repeat',t('repeat')+': '+t(s.repeat),s.repeat!=='off');$('music-repeat').dataset.mode=s.repeat;
  iconControl('music-shuffle','shuffle',t('shuffle'),s.shuffle);
  iconControl('desktop-mute',v.muted||v.volume===0?'mute':v.volume<50?'quiet':'volume',t(v.muted?'unmute':'mute'),v.muted);
  $('desktop-volume').value=v.volume;$('desktop-volume-value').textContent=v.volume+'%';$('desktop-volume').style.setProperty('--music-progress',v.volume+'%');
  $('desktop-audio-status').textContent=t(s.state);$('music-error').textContent=s.state==='audioError'?s.error:'';
  $('music-status').hidden=['playing','paused','ended'].includes(s.state);$('music-retry').hidden=!['audioError','unknownDuration'].includes(s.state);
  $('music-warning').textContent=s.warning?t(s.warning):'';$('music-feedback').textContent=feedback?t(feedback):'';
  const seek=$('music-seek');seek.disabled=!s.duration;seek.max=s.duration||1;
  if(drag&&drag.token!==s.generation){feedback='changed';}
  if(!drag)seek.value=s.currentTime;$('music-position').textContent=fmt(drag?drag.time:s.currentTime)+' / '+fmt(s.duration);
  $('music-elapsed').textContent=fmt(drag?drag.time:s.currentTime);$('music-duration').textContent=fmt(s.duration);seek.style.setProperty('--music-progress',(s.duration?Math.min(100,Number(seek.value)/s.duration*100):0)+'%');
  seek.setAttribute('aria-valuetext',fmt(drag?drag.time:s.currentTime));
  if(document.activeElement!==$('music-time')&&!drag)$('music-time').value=fmt(s.currentTime);
  $('music-jump').disabled=!s.duration;$('music-time').disabled=!s.duration;
 }
 function mount(node){if(!node)return;if(panel===node){render();return;}panel=node;panel.dataset.localeIgnore='';
  panel.classList.add('music-player');
  panel.innerHTML=`<h3 class="music-heading" data-music-label="heading"></h3><div class="music-deck">
   <div class="music-now"><div class="music-track-picker"><strong id="music-title"></strong>${svg('chevron')}<select id="music-track" data-music-tip="track"></select></div><span id="music-author"></span><small id="music-section"></small></div>
   <div class="music-toolbar"><div class="music-transport">${button('music-previous','previous','previous')}${button('desktop-play','play','play')}${button('music-next','next','next')}</div>
    <div class="music-modes">${button('music-repeat','one','repeat')}${button('music-shuffle','shuffle','shuffle')}</div>
    <div class="music-volume">${button('desktop-mute','volume','mute')}<input id="desktop-volume" data-music-tip="volume" type="range" min="0" max="100" step="1"><output id="desktop-volume-value" for="desktop-volume"></output></div></div>
   <div class="music-timeline"><span id="music-elapsed"></span><input id="music-seek" data-music-tip="seek" type="range" min="0" max="1" step="0.1"><span id="music-duration"></span><output id="music-position" class="music-sr-only" for="music-seek"></output></div>
   <div id="music-status"><p id="desktop-audio-status" role="status"></p>${button('music-retry','reload','retry')}</div><p id="music-warning" role="status"></p><p id="music-feedback" role="status"></p><small id="music-error"></small>
   <details id="music-details"><summary class="music-icon" data-music-tip="more">${svg('more')}</summary><div class="music-extra">
    <div class="music-time-row"><label for="music-time" data-music-label="time"></label><input id="music-time" type="text" inputmode="numeric" maxlength="10" autocomplete="off">${button('music-jump','jump','jump')}</div>
    <div class="music-reset-row"><span data-music-label="restore"></span>${button('music-restore','restore','restore')}</div><div class="music-reset-row"><span data-music-label="reset"></span>${button('desktop-audio-reset','reload','reset')}</div>
    <details class="music-credits-panel"><summary data-music-label="credits"></summary><div id="music-credits"></div></details>
   </div></details></div>`;
  for(const track of registry.tracks){const option=document.createElement('option');option.value=track.id;option.textContent=track.title+' — '+track.author;$('music-track').append(option);
   const row=document.createElement('p');row.append(track.title+' — '+track.author+' · '+track.license+' ');
   for(const [key,url] of [['source',track.sourceUrl],['license',track.licenseUrl]]){const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.dataset.musicLabel=key;row.append(a,' ');}if(track.attributionUrl){const a=document.createElement('a');a.href=track.attributionUrl;a.target='_blank';a.rel='noopener noreferrer';a.textContent=track.author;row.append(a);}const note=document.createElement('small');note.dataset.musicLabel=track.modification.startsWith('WAV')?'converted':'unchanged';row.append(note);$('music-credits').append(row);}
  const style=document.createElement('style');style.textContent=`
   [data-afterimage-settings] .music-player{--music-accent:var(--paper-accent,var(--accent,#a65f2c));--music-line:color-mix(in srgb,currentColor 18%,transparent);--music-soft:color-mix(in srgb,currentColor 6%,transparent)}
   [data-afterimage-settings] .music-player .music-heading{font-size:13px;letter-spacing:.12em;opacity:.65;margin-bottom:12px}
   [data-afterimage-settings] .music-deck{position:relative;border:1px solid var(--music-line);border-radius:8px;padding:20px 24px;background:var(--music-soft)}
   [data-afterimage-settings] .music-now{display:grid;grid-template-columns:minmax(0,1fr);gap:3px;min-width:0;padding-right:40px;margin-bottom:20px}
   [data-afterimage-settings] .music-track-picker{position:relative;display:flex;align-items:center;gap:10px;width:fit-content;min-width:0;max-width:100%;min-height:32px;border-radius:3px}
   [data-afterimage-settings] .music-track-picker strong{min-width:0;font-size:19px;font-weight:600;line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
   [data-afterimage-settings] .music-track-picker>svg{width:16px;height:16px;flex-shrink:0;opacity:.6}
   [data-afterimage-settings] .music-player #music-track{position:absolute;inset:0;width:100%;height:100%;min-height:0;opacity:0;padding:0;cursor:pointer}
   [data-afterimage-settings] .music-track-picker:focus-within{outline:2px solid var(--music-accent);outline-offset:4px}
   [data-afterimage-settings] #music-author{font-size:14px;opacity:.75;overflow-wrap:anywhere}
   [data-afterimage-settings] #music-section{font-size:11px;opacity:.55;margin-top:3px;overflow-wrap:anywhere}
   [data-afterimage-settings] .music-toolbar,[data-afterimage-settings] .music-transport,[data-afterimage-settings] .music-modes,[data-afterimage-settings] .music-volume{display:flex;align-items:center;gap:8px}
   [data-afterimage-settings] .music-toolbar{gap:20px;margin:12px 0}
   [data-afterimage-settings] .music-modes{margin-left:auto;gap:4px}
   [data-afterimage-settings] .music-player .music-icon{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;width:40px;height:40px;min-height:40px;padding:9px;border:0;border-radius:50%;background:transparent;box-shadow:none;font-weight:400;color:inherit;cursor:pointer;position:relative;transition:background .15s,color .15s,transform .15s}
   [data-afterimage-settings] .music-player .music-icon svg{display:block;width:22px;height:22px;pointer-events:none;overflow:visible}
   [data-afterimage-settings] .music-player .music-icon:hover:not(:disabled){background:var(--music-line)}
   [data-afterimage-settings] .music-player .music-icon:active:not(:disabled){transform:scale(.94)}
   [data-afterimage-settings] .music-player .music-icon[aria-pressed=true]{color:var(--music-accent);background:color-mix(in srgb,var(--music-accent) 12%,transparent);box-shadow:none;font-weight:400}
   [data-afterimage-settings] .music-player .music-modes .music-icon[aria-pressed=true]::after{content:'';position:absolute;bottom:1px;width:3px;height:3px;background:currentColor;border-radius:50%}
   [data-afterimage-settings] .music-player #desktop-play{width:50px;height:50px;background:var(--music-accent);color:var(--paper-panel,var(--panel,#f8f5ef));padding:13px;box-shadow:none}
   [data-afterimage-settings] .music-player #desktop-play:hover:not(:disabled){background:color-mix(in srgb,var(--music-accent) 82%,currentColor)}
   [data-afterimage-settings] .music-volume{width:190px;gap:8px;min-width:0}
   [data-afterimage-settings] .music-player #desktop-volume-value{font:11px/1.4 var(--mono,ui-monospace,monospace);width:4ch;min-width:4ch;text-align:right;opacity:.7}
   [data-afterimage-settings] .music-timeline{display:grid;grid-template-columns:5ch minmax(0,1fr) 5ch;align-items:center;gap:12px;font:12px/1.4 var(--mono,ui-monospace,monospace);font-variant-numeric:tabular-nums}
   [data-afterimage-settings] #music-duration{text-align:right;opacity:.6}
   [data-afterimage-settings] .music-player input[type=range]{appearance:none;-webkit-appearance:none;display:block;width:100%;min-width:0;height:28px;min-height:28px;margin:0;padding:0;background:transparent;border:0;cursor:pointer}
   [data-afterimage-settings] .music-player input[type=range]::-webkit-slider-runnable-track{height:3px;border-radius:3px;background:linear-gradient(to right,var(--music-accent) var(--music-progress,0%),var(--music-line) var(--music-progress,0%))}
   [data-afterimage-settings] .music-player input[type=range]::-webkit-slider-thumb{appearance:none;-webkit-appearance:none;width:10px;height:10px;border:0;border-radius:50%;margin-top:-3.5px;background:var(--music-accent);box-shadow:0 0 0 3px transparent}
   [data-afterimage-settings] .music-player input[type=range]:hover::-webkit-slider-thumb{box-shadow:0 0 0 3px color-mix(in srgb,var(--music-accent) 15%,transparent)}
   [data-afterimage-settings] .music-player input[type=range]::-moz-range-track{height:3px;border-radius:3px;background:var(--music-line)}
   [data-afterimage-settings] .music-player input[type=range]::-moz-range-progress{height:3px;background:var(--music-accent)}
   [data-afterimage-settings] .music-player input[type=range]::-moz-range-thumb{width:10px;height:10px;border:0;border-radius:50%;background:var(--music-accent)}
   [data-afterimage-settings] .music-player :is(button,input,summary):focus-visible{outline:2px solid var(--music-accent);outline-offset:4px}
   [data-afterimage-settings] .music-player .music-sr-only{position:absolute;width:1px;height:1px;min-width:0;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
   [data-afterimage-settings] #music-details>summary{position:absolute;top:16px;right:14px;list-style:none}
   [data-afterimage-settings] #music-details>summary::-webkit-details-marker{display:none}
   [data-afterimage-settings] #music-details[open]>summary{background:var(--music-line)}
   [data-afterimage-settings] .music-extra{margin-top:18px;padding-top:14px;border-top:1px solid var(--music-line);font-size:13px}
   [data-afterimage-settings] .music-time-row,[data-afterimage-settings] .music-reset-row{display:flex;align-items:center;gap:12px;min-height:48px}
   [data-afterimage-settings] .music-time-row>label,[data-afterimage-settings] .music-reset-row>span{margin-right:auto}
   [data-afterimage-settings] #music-time{box-sizing:border-box;width:7em;min-height:36px;padding:6px 8px;font:13px/1.5 var(--mono,ui-monospace,monospace);color:inherit;background:transparent;border:1px solid var(--music-line);border-radius:3px}
   [data-afterimage-settings] .music-credits-panel{margin-top:12px;padding-top:14px;border-top:1px solid var(--music-line)}
   [data-afterimage-settings] .music-credits-panel>summary{cursor:pointer;min-height:32px}
   [data-afterimage-settings] #music-credits{overflow-wrap:anywhere;font-size:12px}
   [data-afterimage-settings] #music-credits small{display:block;opacity:.7}
   [data-afterimage-settings] #music-status{display:flex;gap:12px;align-items:center;font-size:12px}
   [data-afterimage-settings] .music-player [hidden]{display:none!important}
   [data-afterimage-settings] #music-error{display:block;overflow-wrap:anywhere;font-size:11px;opacity:.7}
   [data-afterimage-settings] #music-feedback,[data-afterimage-settings] #music-warning{font-size:12px}
   [data-afterimage-settings] #music-feedback:empty,[data-afterimage-settings] #music-warning:empty,[data-afterimage-settings] #music-error:empty{display:none}
   @media(max-width:640px){[data-afterimage-settings] .music-deck{padding:16px}[data-afterimage-settings] .music-toolbar{flex-wrap:wrap;gap:8px 12px}[data-afterimage-settings] .music-volume{width:100%;margin-top:2px}[data-afterimage-settings] .music-now{margin-bottom:14px}[data-afterimage-settings] .music-track-picker strong{font-size:16px}[data-afterimage-settings] .music-time-row{flex-wrap:wrap}[data-afterimage-settings] .music-time-row>label{width:100%}[data-afterimage-settings] .music-timeline{gap:8px}}
   @media(prefers-reduced-motion:reduce){[data-afterimage-settings] .music-player .music-icon{transition:none}}
  `;panel.append(style);
  panel.addEventListener('click',e=>{const id=e.target.closest('button')?.id;if(!id)return;feedback='';
   const actions={'desktop-play':()=>core.status().state==='playing'?core.pause():core.play(),'music-next':core.next,'music-previous':core.previous,'music-restore':core.restore,'music-retry':core.retry,'desktop-audio-reset':core.reset,'music-jump':jump,'music-repeat':()=>{const modes=['off','one','all'];core.setRepeat(modes[(modes.indexOf(core.status().repeat)+1)%modes.length]);},'music-shuffle':()=>core.setShuffle(!core.status().shuffle),'desktop-mute':()=>core.setMuted(!core.preferences().muted)};actions[id]?.();render();});
  panel.addEventListener('change',e=>{const {id,value}=e.target;if(id==='music-track'){drag=null;feedback='';core.select(value);}if(id==='music-seek'){const token=drag?.token??core.status().generation;const result=core.seek(Number(value),token);drag=null;feedback=result.ok?'':result.reason==='changed'?'changed':'durationError';render();}});
  panel.addEventListener('input',e=>{if(e.target.id==='desktop-volume')core.setVolume(Number(e.target.value));if(e.target.id==='music-seek'){drag=drag||{token:core.status().generation};drag.time=Number(e.target.value);render();}});
  $('music-seek').addEventListener('pointerdown',()=>{drag={token:core.status().generation,time:core.status().currentTime};});
  $('music-seek').addEventListener('pointercancel',()=>{drag=null;render();});
  $('music-time').addEventListener('focus',()=>{jumpToken=core.status().generation;});$('music-time').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();jump();}});render();
 }
 function jump(){const seconds=core.parseTime($('music-time').value);if(seconds===null)feedback='timeError';else {const r=core.seek(seconds,jumpToken??core.status().generation);feedback=r.ok?(r.clamped?'clamped':''):r.reason==='changed'?'changed':r.reason==='duration'?'durationError':'seekError';}jumpToken=core.status().generation;render();}
 global.AfterimageBGM=Object.freeze({...core,route(page){pendingRoute=page;if(started)core.route(page);},mount,render,legacy:core});
 // The Play button owns its gesture. Unlocking on its pointerdown would make
 // the following click see "playing" and immediately pause the same track.
 const unlock=e=>{if(e.isTrusted&&!e.target.closest?.('#desktop-play'))core.unlock();};
 document.addEventListener('pointerdown',unlock,{capture:true});document.addEventListener('keydown',unlock,{capture:true});
 window.addEventListener('storage',e=>{if(e.key===null||e.key==='afterimage.music.preferences.v1'||e.key==='afterimage.audio.preferences.v1')core.hydrate();});
 window.addEventListener('pagehide',()=>core.shutdown());
 const boot=async()=>{await global.AfterimageNative?.preferences?.ready;core.hydrate();started=true;core.route(global.OpticsLab?'optical':pendingRoute||document.body.dataset.appPage||'menu-page');};
 window.addEventListener('pageshow',e=>{if(e.persisted){core.resume();void boot();}});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>void boot(),{once:true});else void boot();
})(globalThis);

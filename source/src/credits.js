/* Main-menu credits. Reads the shared music registry; owns no audio or save state. */
(() => {
  'use strict';
  const copy={
    'zh-CN':{title:'致谢',music:'音乐致谢',intro:'本项目使用了以下背景音乐，谨向各位作曲家与创作者致以诚挚谢意。',sections:['主菜单','模拟练习','光学实验室','花园'],composer:'作曲',attribution:'署名',source:'来源',artist:'艺术家主页',license:'授权协议',licensing:'第三方音乐授权',paragraphs:['所有第三方音乐均适用各自的 Creative Commons 授权协议或公共领域贡献声明。','AFTERIMAGE 原创源代码所采用的 MIT 许可证，不替代或凌驾于这些音乐的授权协议。','本项目提供署名以感谢原创作者。使用这些曲目并不表示其创作者对本项目予以认可、赞助或存在关联。'],thanks:'衷心感谢各位艺术家，让独立开发者能够使用你们的音乐。',converted:'播放版本由 WAV 转为 OGG；未剪辑或调整音量。',back:'返回主菜单',pause:'暂停滚动',play:'继续滚动',restart:'从头播放致谢',hint:'滚轮或方向键浏览 · 空格暂停 / 继续 · Esc 返回',ended:'致谢播放完毕',licenses:{'CC BY 4.0':'知识共享 署名 4.0 国际 (CC BY 4.0)','CC BY 3.0':'知识共享 署名 3.0 未本地化版本 (CC BY 3.0)','CC0 1.0':'知识共享 CC0 1.0 通用公共领域贡献 (CC0 1.0)'}},
    en:{title:'Credit',music:'Music Credits',intro:'The following background music tracks are used in this project with appreciation to their respective composers and creators.',sections:['Main Menu','Simulator','Optical Lens','Garden'],composer:'Composer',attribution:'Attribution',source:'Source',artist:'Artist',license:'License',licensing:'Third-Party Music Licensing',paragraphs:['All third-party music remains subject to its respective Creative Commons license or public-domain dedication.','The MIT License governing the original source code of AFTERIMAGE does not replace or supersede these music licenses.','Attribution is provided to acknowledge the original creators. Inclusion of these tracks does not imply endorsement, sponsorship, or affiliation by their respective creators.'],thanks:'We sincerely thank the artists for making their music available to independent developers.',converted:'Playback format converted from WAV to OGG; no editing or gain change.',back:'Main menu',pause:'Pause scrolling',play:'Resume scrolling',restart:'Restart credits',hint:'Wheel or arrow keys to browse · Space to pause / resume · Esc to return',ended:'End of credits',licenses:{'CC BY 4.0':'Creative Commons Attribution 4.0 International (CC BY 4.0)','CC BY 3.0':'Creative Commons Attribution 3.0 Unported (CC BY 3.0)','CC0 1.0':'Creative Commons Zero 1.0 Universal (CC0 1.0)'}},
    ja:{title:'クレジット',music:'音楽クレジット',intro:'本プロジェクトでは、以下の楽曲を背景音楽として使用しています。作曲家およびクリエイターの皆様に心より感謝いたします。',sections:['メインメニュー','シミュレーション','光学実験室','庭園'],composer:'作曲',attribution:'クレジット表記',source:'配布元',artist:'アーティスト',license:'ライセンス',licensing:'第三者の音楽ライセンス',paragraphs:['第三者の楽曲には、それぞれの Creative Commons ライセンスまたはパブリックドメインへの提供条件が適用されます。','AFTERIMAGE のオリジナルソースコードに適用される MIT ライセンスは、これらの音楽ライセンスに代わるものではなく、優先するものでもありません。','原作者への敬意を表してクレジットを掲載しています。楽曲の使用は、各クリエイターによる本プロジェクトへの推奨、後援、または提携を意味するものではありません。'],thanks:'インディー開発者が音楽を利用できるよう公開してくださったアーティストの皆様に、心より感謝いたします。',converted:'再生用に WAV から OGG へ変換。編集・音量調整は行っていません。',back:'メインメニューへ',pause:'スクロールを一時停止',play:'スクロールを再開',restart:'最初から再生',hint:'ホイール・方向キーで移動 · スペースで一時停止 / 再開 · Esc で戻る',ended:'クレジット終了',licenses:{'CC BY 4.0':'クリエイティブ・コモンズ 表示 4.0 国際 (CC BY 4.0)','CC BY 3.0':'クリエイティブ・コモンズ 表示 3.0 非移植 (CC BY 3.0)','CC0 1.0':'クリエイティブ・コモンズ CC0 1.0 全世界 (CC0 1.0)'}}
  };

  const menu=document.getElementById('menu-credits');
  const dialog=document.createElement('dialog');dialog.id='credits-dialog';dialog.dataset.localeIgnore='';dialog.setAttribute('aria-labelledby','credits-label');
  dialog.innerHTML='<header class="credits-bar"><span id="credits-label"></span><button type="button" id="credits-back"><span aria-hidden="true">‹</span> <span></span></button></header><div id="credits-viewport" tabindex="0" role="region" aria-labelledby="credits-heading"><div id="credits-roll"></div></div><footer class="credits-controls"><span id="credits-hint"></span><div><button type="button" id="credits-toggle"></button><button type="button" id="credits-restart"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11a8 8 0 1 1 2 7M4 4v7h7"/></svg></button></div><span id="credits-status" class="sr-only" role="status"></span></footer>';
  document.body.append(dialog);
  const find=id=>document.getElementById(id),view=find('credits-viewport'),roll=find('credits-roll'),toggle=find('credits-toggle');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=true,ended=false,frame=0,last=0,position=0,opener=null;
  const text=()=>copy[LAB.locale.get()]||copy['zh-CN'];
  function element(tag,value,className){const e=document.createElement(tag);e.textContent=value;if(className)e.className=className;return e;}
  function link(label,url){const e=element('a',label);e.href=url;e.target='_blank';e.rel='noopener noreferrer';return e;}
  function controls(){
    const t=text();toggle.title=toggle.ariaLabel=paused?t.play:t.pause;toggle.setAttribute('aria-pressed',String(!paused));
    toggle.innerHTML=paused?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7Z"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>';
    find('credits-status').textContent=ended?t.ended:'';dialog.dataset.scrolling=String(!paused);
  }
  function render(){
    const t=text(),ratio=view.scrollTop/Math.max(1,view.scrollHeight-view.clientHeight);
    find('credits-label').textContent=t.title;find('credits-back').lastElementChild.textContent=t.back;
    find('credits-hint').textContent=t.hint;find('credits-restart').title=find('credits-restart').ariaLabel=t.restart;
    roll.replaceChildren();
    const opening=element('section','', 'credits-opening');
    opening.append(element('p','AFTERIMAGE','credits-brand'));
    const heading=element('h1',t.music);heading.id='credits-heading';opening.append(heading,element('p',t.intro));roll.append(opening);
    // Order follows the registry's default Sections, without maintaining another track list.
    const sections=['menu-page','simulations-page','optical','garden-page'];
    sections.forEach((section,index)=>{
      const track=globalThis.AfterimageMusicRegistry.tracks.find(v=>v.defaultSection===section);if(!track)return;
      const c=track.credits||{},block=element('section','','credits-track');block.dataset.trackId=track.id;
      block.append(element('p',String(index+1).padStart(2,'0')+' — '+t.sections[index],'credits-role'),element('h2',c.title||track.title));
      block.append(element('p',t.composer,'credits-role'),element('p',c.composer||track.author,'credits-composer'));
      if(c.attribution)block.append(element('p',t.attribution,'credits-role'),element('p',c.attribution,'credits-attribution'));
      block.append(element('p',t.licenses[track.license]||track.license,'credits-license'));
      const links=element('p','','credits-links');links.append(link(t.source,track.sourceUrl));
      if(c.artistUrl||track.attributionUrl)links.append(link(t.artist,c.artistUrl||track.attributionUrl));
      links.append(link(t.license,track.licenseUrl));block.append(links);
      if(c.converted)block.append(element('p',t.converted,'credits-modification'));
      roll.append(block);
    });
    const legal=element('section','','credits-legal');legal.append(element('h2',t.licensing));t.paragraphs.forEach(p=>legal.append(element('p',p)));roll.append(legal);
    const closing=element('section','','credits-ending');closing.append(element('p',t.thanks),element('p','AFTERIMAGE','credits-brand'),element('p','2026','credits-year'));roll.append(closing);
    if(dialog.open){view.scrollTop=ratio*(view.scrollHeight-view.clientHeight);position=view.scrollTop;}controls();
  }
  function stop(){cancelAnimationFrame(frame);frame=0;last=0;}
  function tick(now){
    frame=0;if(!dialog.open||paused||document.hidden)return;
    if(last)position+=Math.min(now-last,80)*.032;last=now;view.scrollTop=position;
    if(view.scrollTop>=view.scrollHeight-view.clientHeight-1){paused=true;ended=true;stop();controls();return;}
    frame=requestAnimationFrame(tick);
  }
  function resume(){if(ended){view.scrollTop=0;ended=false;}position=view.scrollTop;paused=false;stop();controls();if(!document.hidden)frame=requestAnimationFrame(tick);}
  function pause(){paused=true;stop();controls();}
  function close(){if(dialog.open)dialog.close();}
  menu.addEventListener('click',()=>{
    if(dialog.open)return;opener=document.activeElement;render();dialog.showModal();view.scrollTop=0;position=0;ended=false;pause();view.focus({preventScroll:true});if(!motion.matches)resume();
  });
  find('credits-back').addEventListener('click',close);
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  dialog.addEventListener('close',()=>{pause();opener?.focus({preventScroll:true});opener=null;});
  toggle.addEventListener('click',()=>paused?resume():pause());
  find('credits-restart').addEventListener('click',()=>{view.scrollTop=0;position=0;ended=false;motion.matches?pause():resume();});
  for(const name of ['wheel','pointerdown','touchstart'])view.addEventListener(name,pause,{passive:true});
  view.addEventListener('focusin',event=>{if(event.target!==view)pause();});
  dialog.addEventListener('keydown',event=>{
    if(event.target.closest('a,button'))return;
    if(event.code==='Space'){event.preventDefault();paused?resume():pause();}
    else if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(event.key))pause();
  });
  document.addEventListener('visibilitychange',()=>{stop();if(dialog.open&&!paused&&!document.hidden)frame=requestAnimationFrame(tick);});
  window.addEventListener('pagehide',stop);
  motion.addEventListener('change',()=>{if(motion.matches)pause();});
  LAB.locale.subscribe(render);render();
})();

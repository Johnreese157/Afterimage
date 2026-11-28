/* The chapter owns its presentation only; saves/navigation are shell callbacks. */
(() => {
  'use strict';
  const words={
    description:['坐一会儿，聊聊这台机器的故事','Sit awhile and hear the story behind the machine','少し座って、この機械の物語を聞いてみませんか'],
    title:['花园','Garden','庭園'],topics:['聊点别的','Something else','別の話をしよう'],log:['日志','Log','会話履歴'],
    save:['保存','Save','保存'],leave:['离开','Leave','退出'],
    close:['关闭','Close','閉じる'],resume:['继续上次','Resume','続きから'],
    restart:['重新选话题','Choose another topic','話題を選び直す'],
    resumeTitle:['还要接着上次聊吗？','Shall we pick up where we left off?','前の話の続きにしますか？'],
    leaveTitle:['准备离开花园了吗？','Ready to leave the garden?','庭園を出ますか？'],
    leaveHint:['未保存的阅读进度会留在本次会话中。','Unsaved reading progress stays in this session.','未保存の進行状況は、このセッション中だけ保持されます。'],
    moreTopics:['看看其他话题','Other things to talk about','ほかの話も見てみる'],
    cancel:['继续聊','Stay here','まだここにいる'],done:['聊过','Discussed','話したことがある'],
    iris:['伊莉丝','Iris','イリス'],player:['你','You','あなた'],
    review:['回看段落','Revisit a passage','場面を読み返す'],returnStory:['返回正文','Return to the story','本編に戻る'],
    reviewRead:['回看已读段落','Revisit a passage you have read','既読の場面を読み返す'],
    reviewEnd:['已到这次回看的末尾。可以返回正文，或选择另一段已读内容。','You have reached the end of this passage. Return to the story, or revisit another passage you have read.','この読み返しはここまでです。本編に戻るか、別の既読の場面を選べます。'],
    updated:['对话内容已更新，已回到话题列表。','The dialogue has been updated. You are back at the topic list.','会話の内容が更新されたため、話題一覧に戻りました。'],
    invalid:['花园记录无法读取，已重新开始；其他存档内容不受影响。','The garden record could not be read. It has been reset; the rest of your archive is unaffected.','庭園の記録を読み込めなかったため、初めから再開します。ほかのセーブ内容には影響しません。'],
    saveFirst:['请先创建或载入用户存档，再保存花园进度。','Create or load a user archive to save your garden progress.','庭園の進行状況を保存するには、ユーザーのセーブを作成するか読み込んでください。'],
    saved:['花园进度已保存。','Garden progress saved.','庭園の進行状況を保存しました。'],
    unsaved:['保存未完成，阅读进度仍保留在当前会话中。','Save did not complete. Your reading progress is still in this session.','保存が完了しませんでした。進行状況はこのセッション内に保持されています。'],
    unavailable:['花园剧本暂时无法读取。你可以返回主页继续使用模拟器。','The garden story could not be loaded. You can return to the menu and continue using the simulator.','庭園の会話を読み込めませんでした。メニューに戻ってシミュレーターを引き続き利用できます。']
  };
  function create({root,onBack,onChange=()=>{},onSave=async()=>false}){
    const $=id=>root.querySelector('#garden-'+id);
    const language=()=>LAB.locale.get(),label=k=>words[k][language()==='en'?1:language()==='ja'?2:0];
    let story=null,active=false,full='',focused=true,press=null,bundled=true;
    let data=LAB.garden.opening(language()),chapters={};
    try{story=LAB.garden.create(data);}catch(_){/* Keep the rest of the simulator usable. */}
    let drawer='',returnFocus=null,saving=false,noticeKey='';
    let media=LAB.garden.assets(language());const failedMedia=new Set();
    const currentKey=()=>data.storyId;
    const capture=()=>{if(story){const saved=story.snapshot();
      // Changing the interface language outside the Garden is not reading a
      // chapter. Do not create an empty edition and falsely dirty a saved game.
      if(saved.hasVisitedGarden||Object.hasOwn(chapters,currentKey()))chapters[currentKey()]=saved;
    }};
    const snapshot=()=>{capture();return {saveVersion:2,chapters:structuredClone(chapters)};};
    // Decode and exercise archive serialization before the shell replaces any
    // device/player state. The returned commit consumes only prepared data.
    function prepare(checkpoint){
      if(!story)return Object.freeze({commit:()=> 'invalid'});
      const bank=LAB.garden.checkpoints(checkpoint),candidate=LAB.garden.create(data);
      const result=candidate.restore(bank.chapters[currentKey()]??null),status=bank.statuses?.[currentKey()]||result;
      JSON.stringify({saveVersion:2,chapters:bank.chapters});
      return Object.freeze({commit(){
        chapters=bank.chapters;story=candidate;noticeKey=bank.invalid?'invalid':status==='ok'?'':status;
        if(drawer)closeDrawer();if(active){story.enter();render();if(status==='updated')openDrawer('topics');}
        return bank.invalid?'invalid':status;
      }});
    }
    const modal=$('drawer'),body=$('drawer-body');
    const changed=()=>{onChange();};
    function picture(img,src,alt='',fallback=null){
      if(failedMedia.has(src))src=fallback&&!failedMedia.has(fallback)?fallback:null;
      img.alt=alt;if(img.getAttribute('src')===src)return;
      img.hidden=true;img.onload=()=>{if(img.getAttribute('src')===src)img.hidden=false;};
      img.onerror=()=>{if(img.getAttribute('src')!==src)return;failedMedia.add(src);img.hidden=true;
        if(fallback&&fallback!==src){img.style.setProperty('--garden-anchor-x','-50%');picture(img,fallback,alt);}};
      if(src){img.setAttribute('src',src);if(img.complete&&img.naturalWidth)img.hidden=false;}
      else{img.removeAttribute('src');img.onload=null;}
    }
    // Iris has a close-up portrait track. Decode off screen before replacing
    // the visible picture; reading/choices never wait for this transition.
    const actor=$('actor-center'),outgoing=document.createElement('img');
    outgoing.id='garden-actor-outgoing';outgoing.alt='';outgoing.hidden=true;
    outgoing.setAttribute('aria-hidden','true');actor.before(outgoing);
    const decoded=new Map(),reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    let portraitGeneration=0,portraitTarget,portraitTimer=0,portraitFrame=0;
    function resetPortrait(){
      portraitGeneration++;portraitTarget=undefined;
      clearTimeout(portraitTimer);cancelAnimationFrame(portraitFrame);
      outgoing.hidden=true;outgoing.removeAttribute('src');outgoing.style.opacity='0';
      actor.style.removeProperty('opacity');
      actor.style.removeProperty('transition');outgoing.style.removeProperty('transition');
    }
    function preparePortrait(src){
      if(!decoded.has(src)){
        const probe=new Image();probe.src=src;
        const ready=probe.decode?probe.decode():new Promise((resolve,reject)=>{
          probe.onload=resolve;probe.onerror=reject;
          if(probe.complete&&probe.naturalWidth)resolve();
        });
        decoded.set(src,ready.then(()=>true,()=>{failedMedia.add(src);return false;}));
      }
      return decoded.get(src);
    }
    function portrait(pose){
      const fallback=media.CG06,target=pose==='BG'?null:media[pose]||fallback;
      actor.alt=label('iris');actor.dataset.pose=pose;
      actor.style.setProperty('--garden-anchor-x','-50%');
      if(!active){resetPortrait();actor.hidden=true;actor.removeAttribute('src');return;}
      if(portraitTarget===target)return;
      portraitTarget=target;const generation=++portraitGeneration;
      clearTimeout(portraitTimer);cancelAnimationFrame(portraitFrame);
      const current=()=>generation===portraitGeneration&&active&&data.character==='iris';
      const finish=()=>{outgoing.hidden=true;outgoing.removeAttribute('src');};
      if(!target){
        finish();actor.style.opacity='0';
        const hide=()=>{if(current()){actor.hidden=true;actor.removeAttribute('src');actor.dataset.displayedPose='BG';}};
        if(reduced.matches)hide();else portraitTimer=setTimeout(hide,220);
        return;
      }
      // Seven finite local assets only; repeated lines reuse their promises.
      for(const [key,src] of Object.entries(media))if(src&&/^CG0[1-7]$/.test(key))preparePortrait(src);
      (async()=>{
        let src=target,shown=pose;
        if(!await preparePortrait(src)){
          if(!current())return;
          src=fallback;shown='CG06';
          if(!src||!await preparePortrait(src)){
            if(current()){finish();actor.hidden=true;actor.removeAttribute('src');}
            return;
          }
        }
        if(!current())return;
        const old=actor.getAttribute('src'),fade=!reduced.matches;
        finish();
        if(old===src&&!actor.hidden){actor.style.opacity='1';actor.dataset.displayedPose=shown;return;}
        if(fade&&old&&!actor.hidden){
          outgoing.style.transition='none';outgoing.src=old;outgoing.hidden=false;outgoing.style.opacity='1';
          outgoing.getBoundingClientRect(); // Establish the outgoing start frame.
          outgoing.style.removeProperty('transition');
        }
        actor.style.transition='none';
        actor.src=src;actor.hidden=false;actor.dataset.displayedPose=shown;
        actor.style.opacity=fade?'0':'1';
        actor.getBoundingClientRect();actor.style.removeProperty('transition');
        if(fade){
          portraitFrame=requestAnimationFrame(()=>{
            if(!current())return;
            actor.style.opacity='1';outgoing.style.opacity='0';
            portraitTimer=setTimeout(()=>{if(current())finish();},220);
          });
        }
      })();
    }
    function controls(){
      root.setAttribute('aria-label',label('title'));root.querySelector('.garden-toolbar nav').setAttribute('aria-label',label('title'));
      for(const [id,key] of [['topics','topics'],['log-open','log'],['save','save'],['back','leave'],['drawer-close','close']])$(id).textContent=label(key);
      $('drawer-close').title=label('close');
      root.dataset.edition='iris';
      if(data.flow)$('topics').textContent=label('review');
      $('return-story').hidden=!story?.scene().review;$('return-story').textContent=label('returnStory');
      for(const id of ['topics','log-open'])$(id).disabled=!story;
      if(data.flow)$('topics').disabled=!story||story.scene().farewell||!story.topics().length;
      const reviewEnd=data.flow&&story?.scene().reviewEnded;
      $('save').disabled=saving;$('notice').textContent=reviewEnd?label('reviewEnd'):noticeKey?label(noticeKey):'';$('notice').hidden=!noticeKey&&!reviewEnd;
    }
    function actions(){
      const s=story.scene();
      $('choices').hidden=s.review||s.cursor?.phase!=='choosing';
      $('accessible-text').textContent=full;
      root.dataset.phase=drawer?'drawer':s.cursor?.phase||'closed';
    }
    function render(){
      controls();
      if(!story){
        $('text').textContent=label('unavailable');$('accessible-text').textContent=label('unavailable');$('speaker').hidden=true;
        $('choices').hidden=true;
        for(const id of ['topics','log-open','save'])$(id).disabled=true;
        return;
      }
      const s=story.scene(),n=s.node;
      if(!n)return;
      root.dataset.node=n.id;root.dataset.line=String(s.cursor.lineIndex);
      full=n.lines[s.cursor.lineIndex].text;
      $('speaker').textContent=n.lines[s.cursor.lineIndex].speaker==='narrator'?'':label(n.lines[s.cursor.lineIndex].speaker);
      $('speaker').hidden=!$('speaker').textContent;
      const pose=s.pose;
      picture($('background'),media.greenhouse);
      portrait(pose);
      $('actor-center').dataset.speaking=String(n.lines[s.cursor.lineIndex].speaker!=='narrator');
      $('choices').replaceChildren();
      for(const choice of n.choices||[]){
        const b=document.createElement('button');b.type='button';b.dataset.choice=choice.id;b.dataset.token=String(s.token);
        b.textContent=choice.label;$('choices').append(b);
      }
      $('text').textContent=full;$('text').scrollTop=0;
      // Keep old checkpoint phases/preferences readable, but never animate text.
      // The reader's reveal operation records this whole line exactly once.
      if(story.reveal())changed();actions();
    }
    // All pointer/key intentions use this gate. Each gesture advances once;
    // detached old choice buttons cannot target the next beat.
    function activate(choiceId,eventToken){
      if(!story){onBack();return;}
      if(!active||drawer||saving)return;
      const s=story.scene();if(eventToken!==undefined&&eventToken!==s.token)return;
      if(!story.advance(choiceId,s.token))return;
      if(story.scene().closed){changed();onBack();return;}render();
      if(!root.contains(document.activeElement)||document.activeElement===document.body)$('dialogue').focus({preventScroll:true});
    }
    function closeDrawer(){
      if(!drawer)return;drawer='';modal.close();root.dataset.phase=story.scene().cursor?.phase||'closed';
      const focus=returnFocus;returnFocus=null;if(active)(focus?.isConnected&&!focus.hidden?focus:$('dialogue')).focus({preventScroll:true});
    }
    function button(text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.addEventListener('click',fn);return b;}
    function openDrawer(kind,expandTopics=false){
      if(saving||!story)return;returnFocus=document.activeElement;drawer=kind;modal.dataset.kind=kind;body.replaceChildren();
      $('drawer-title').textContent=label(kind==='resume'?'resumeTitle':kind==='exit'?'leaveTitle':kind==='topics'&&data.flow?'review':kind);
      if(kind==='topics'){
        for(const t of story.topics()){const b=button(t.title,()=>{closeDrawer();story.topic(t.id);render();$('dialogue').focus();});b.dataset.topic=t.id;body.append(b);}
      }else if(kind==='log'){
        for(const entry of story.history()){
          const item=document.createElement('p');
          const name=entry.speaker==='narrator'?'':label(entry.speaker)+': ';
          item.textContent=name+entry.text;body.append(item);
        }
      }else if(kind==='resume'){
        body.append(button(label('resume'),()=>{closeDrawer();story.resume();changed();render();}));
        if(!data.flow||story.topics().length)body.append(button(data.flow?label('reviewRead'):label('restart'),()=>{closeDrawer();story.resume(true);changed();render();openDrawer('topics');}));
      }else{
        const p=document.createElement('p');p.textContent=label('leaveHint');body.append(p);
        body.append(button(label('leave'),leave),button(label('cancel'),closeDrawer));
      }
      modal.showModal();modal.scrollTop=0;body.scrollTop=0;root.dataset.phase='drawer';$('drawer-close').hidden=false;(body.querySelector('button')||$('drawer-close')).focus();
    }
    function leave(){if(!story){onBack();return;}closeDrawer();const result=story.leave();changed();if(result==='home')onBack();else{render();$('dialogue').focus();}}
    // The scene is the advance surface. Bind each physical press to its beat,
    // rather than imposing a cooldown that discards the next intentional click.
    const controlsSelector='.garden-toolbar,dialog,button,a,input,select,textarea';
    root.addEventListener('pointerdown',e=>{
      press=null;if(!e.isPrimary||e.button!==0||!active||drawer||saving)return;
      const choice=e.target.closest('#garden-choices button[data-choice]');
      const scroll=e.target.closest('#garden-text,#garden-choices'),r=scroll?.getBoundingClientRect();
      const scrollbar=scroll&&e.clientX>=r.left+(scroll.clientLeft+scroll.clientWidth)*r.width/scroll.offsetWidth;
      press={id:e.pointerId,x:e.clientX,y:e.clientY,story,token:story?.scene().token,
        cancelled:!!scrollbar||!choice&&!!e.target.closest(controlsSelector)};
    },true);
    root.addEventListener('pointermove',e=>{if(press&&e.pointerId===press.id&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>8)press.cancelled=true;},true);
    root.addEventListener('pointercancel',()=>{press=null;},true);
    root.addEventListener('scroll',()=>{if(press)press.cancelled=true;},true);
    root.addEventListener('wheel',()=>{if(press)press.cancelled=true;},{capture:true,passive:true});
    root.addEventListener('click',e=>{
      const gesture=press;press=null;
      if(e.defaultPrevented||e.button>0)return;
      const choice=e.target.closest('#garden-choices button[data-choice]');
      if(!choice&&e.target.closest(controlsSelector+',#garden-choices'))return;
      if(e.detail>0&&(!gesture||gesture.cancelled||gesture.story!==story||gesture.token!==story?.scene().token))return;
      activate(choice?.dataset.choice,choice?Number(choice.dataset.token):e.detail>0?gesture?.token:undefined);
    });
    $('topics').addEventListener('click',()=>openDrawer('topics'));
    $('log-open').addEventListener('click',()=>openDrawer('log'));
    $('back').addEventListener('click',leave);
    function cancelDrawer(){if(drawer==='resume'){closeDrawer();onBack();}else closeDrawer();}
    $('drawer-close').addEventListener('click',cancelDrawer);
    modal.addEventListener('cancel',e=>{e.preventDefault();cancelDrawer();});
    $('save').addEventListener('click',async()=>{
      if(saving)return;saving=true;controls();
      try{const result=await onSave();noticeKey=result===true?'saved':result==='missing'?'saveFirst':'unsaved';}
      finally{saving=false;controls();}
    });
    root.addEventListener('keydown',event=>{
      if(!active||event.defaultPrevented||!story)return;
      if(event.repeat&&[' ','Enter'].includes(event.key)){event.preventDefault();return;}
      if(event.repeat||drawer||event.target.closest('input,textarea,select'))return;
      if(event.key==='Escape'){event.preventDefault();if(story.scene().farewell)leave();else openDrawer('exit');}
      else if([' ','Enter'].includes(event.key)&&!event.target.closest('button,a')){event.preventDefault();activate();}
      else if(/^[a-e]$/i.test(event.key)&&story.scene().cursor?.phase==='choosing'){event.preventDefault();activate(event.key.toUpperCase());}
    });
    const pause=()=>{root.dataset.paused=String(document.hidden||!focused);};
    document.addEventListener('visibilitychange',pause);
    window.addEventListener('blur',()=>{focused=false;pause();});
    window.addEventListener('focus',()=>{focused=true;pause();});
    LAB.locale.subscribe(()=>{
      const kind=drawer,expandTopics=!!body.querySelector('.garden-topic-more[open]');if(kind)closeDrawer();
      if(story&&bundled){
        resetPortrait();actor.hidden=true;actor.removeAttribute('src');
        capture();data=LAB.garden.opening(language());
        const candidate=LAB.garden.create(data),saved=chapters[currentKey()];
        const result=saved?candidate.restore(saved):'ok';
        story=candidate;press=null;noticeKey=result==='ok'?'':result;
        media=LAB.garden.assets(language());
        if(active)story.enter();changed();
      }
      render();
      if(active){if(noticeKey==='updated')openDrawer('topics');else if(kind)openDrawer(kind,expandTopics);}
    });
    const returnStory=document.createElement('button');returnStory.id='garden-return-story';returnStory.type='button';
    root.querySelector('.garden-toolbar nav').prepend(returnStory);
    returnStory.addEventListener('click',()=>{if(story.returnToStory()){if(story.scene().closed)onBack();else render();}});
    controls();picture($('background'),media.greenhouse);
    return Object.freeze({
      route(page){
        const entering=page==='garden-page';if(active===entering)return;
        active=entering;
        if(!story){if(active)render();return;}
        if(active){
          focused=document.hasFocus();const result=story.enter();noticeKey=story.scene().notice;
          if(result==='resume')openDrawer('resume');else{render();changed();if(result==='review'||noticeKey==='updated')openDrawer('topics');}
        }else{resetPortrait();if(data.character==='iris'){actor.hidden=true;actor.removeAttribute('src');}if(drawer)closeDrawer();story.suspend();}
      },
      load(input,checkpoint){const candidate=LAB.garden.create(input);if(checkpoint)candidate.restore(checkpoint);
        capture();data=structuredClone(input);bundled=JSON.stringify(data)===JSON.stringify(LAB.garden.opening(data.language));story=candidate;
        media=LAB.garden.assets();
        if(drawer)closeDrawer();if(active){story.enter();render();}},
      prepare,
      restore:checkpoint=>prepare(checkpoint).commit(),
      snapshot,
      media(value){const candidate=LAB.garden.validateMedia(value);media=candidate;failedMedia.clear();
        resetPortrait();decoded.clear();
        for(const id of ['background','actor-center']){$(id).removeAttribute('src');$(id).hidden=true;}
        if(active)render();},
      status:()=>({active,drawer,typing:story?.scene().cursor?.phase==='typing',token:story?.scene().token})
    });
  }
  LAB.gardenView=Object.freeze({create});
})();

/* AFTERIMAGE: archive identity and UI only. Device state stays in app.js. */
(() => {
  'use strict';
  const api=LAB.application,$=id=>document.getElementById(id);
  // The independent lab receives only its host filename, never device state.
  const opticsEntry=$('section-optical');
  if(opticsEntry){const link=new URL(opticsEntry.href);link.searchParams.set('home',decodeURIComponent(location.pathname.split('/').pop()));opticsEntry.href=link.href;}
  const sectionCopy={
    'zh-CN':{simulationsTitle:'模拟练习',opticalTitle:'光学实验室',gardenTitle:'花园',settingsTitle:'设置',creditsTitle:'致谢',credits:'音乐与创作者',exitTitle:'退出',exit:'结束本次会话',settings:'显示、声音、语言与存档',simulations:'镜片加工、练习与参数实验',optical:'眼球、镜片与成像实验',garden:'伊莉丝·林登的温室',backHome:'‹ 返回主菜单',backSimulations:'‹ 返回模拟练习'},
    en:{simulationsTitle:'Simulations',opticalTitle:'Optical Lab',gardenTitle:'Garden',settingsTitle:'Settings',creditsTitle:'Credit',credits:'Music and creators',exitTitle:'Exit',exit:'End this session',settings:'Display, audio, language and saves',simulations:'Lens processing, practice and experiments',optical:'Eyes, lenses and imaging experiments',garden:'Iris Linden’s greenhouse',backHome:'‹ Main menu',backSimulations:'‹ Back to Simulations'},
    ja:{simulationsTitle:'シミュレーション',opticalTitle:'光学実験室',gardenTitle:'庭園',settingsTitle:'設定',creditsTitle:'クレジット',credits:'音楽とクリエイター',exitTitle:'終了',exit:'アプリを終了',settings:'表示・音声・言語・保存データ',simulations:'レンズ加工・練習・パラメーター実験',optical:'眼球・レンズ・結像の実験',garden:'イリス・リンデンの温室',backHome:'‹ メインメニューへ',backSimulations:'‹ シミュレーションに戻る'}
  };
  Object.assign(sectionCopy['zh-CN'],{storageName:'本机存档（savedat）',storageNote:'系统设置和用户存档分别保存在本机 savedat 目录。保存会更新当前记录；新建或另存为才创建另一份。'});
  Object.assign(sectionCopy.en,{storageName:'Local saves (savedat)',storageNote:'Settings and user saves are stored separately in the local savedat folder. Save updates the current record; only New or Save As creates another.'});
  Object.assign(sectionCopy.ja,{storageName:'本体の保存データ（savedat）',storageNote:'設定とユーザーデータは本体の savedat フォルダーに分けて保存されます。保存は現在の記録を更新します。新規作成または別名保存でのみ別の記録を作成します。'});
  const sectionText=key=>sectionCopy[LAB.locale.get()][key];
  function sectionLabels(){
    document.querySelectorAll('[data-section-copy]').forEach(node=>node.textContent=sectionText(node.dataset.sectionCopy));
    $('section-entries').setAttribute('aria-label',{'zh-CN':'主菜单',en:'Main menu',ja:'メインメニュー'}[LAB.locale.get()]);
  }
  sectionLabels();LAB.locale.subscribe(sectionLabels);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const userText=value=>'<span data-user-content>'+esc(value)+'</span>';
  const browserAdapter=LAB.storage.browser();
  let adapter=globalThis.AfterimageNative?.storage?LAB.storage.desktop(browserAdapter):browserAdapter,manager=LAB.saves.create(adapter),operatorId=null,currentSlot=null,draftName='未命名练习',draftUserNamed=false;
  // Admission belongs to this operator/backend visit, not to device state.
  // After entry, unsaved edits/reset/recovery keep the existing manual-save contract.
  let admitted=false,newBusy=false,newRequest=0,newError='',profileDraft='';
  api.setEntryGuard(()=>admitted&&!!operatorId);
  let ready=false,saveBusy=false,storageBusy=false,request=0,refreshRequest=0,context=0,profiles=[],slots=[],backups=[],recent=null,promptResolve=null,storageError='',promptKind=null;
  let archiveLoading=false,archiveError='',loadingRequest=0,archiveSearch='',continueKey='',archiveWarnings=[];
  let damagedRecords=[],quarantinedRecords=[];
  const damageCopy={
    'zh-CN':{title:'损坏记录与隔离区',note:'无法读取的记录不会自动删除。可以先导出原始内容，再隔离记录；隔离区保留原件，且不再阻止删除空操作员。',raw:'导出原始内容',isolate:'隔离记录',isolated:'已隔离',confirm:'将此记录移入隔离区？原始内容会保留，普通存档列表将不再使用它。',done:'记录已隔离，原始内容已保留。',index:'重建存档索引',download:'已发起原始内容下载，请确认文件已保存。'},
    en:{title:'Damaged records and quarantine',note:'Unreadable records are never deleted automatically. Export the original contents or move a record to quarantine, where it is preserved without preventing the removal of an empty operator profile.',raw:'Export original contents',isolate:'Quarantine record',isolated:'Quarantined',confirm:'Move this record to quarantine? Its original contents will be preserved and it will no longer appear in the active archive list.',done:'Record quarantined. The original contents have been preserved.',index:'Rebuild archive index',download:'Download started. Please check that the file has been saved.'},
    ja:{title:'破損した記録と隔離領域',note:'読み込めない記録が自動で削除されることはありません。元の内容を出力するか、記録を隔離できます。隔離後も原本は保持され、空の操作員プロフィールを削除できるようになります。',raw:'元の内容を出力',isolate:'記録を隔離',isolated:'隔離済み',confirm:'この記録を隔離しますか？元の内容は保持され、通常の保存データ一覧では使用されなくなります。',done:'記録を隔離しました。元の内容は保持されています。',index:'保存データの索引を再構築',download:'ダウンロードを開始しました。ファイルが保存されたことを確認してください。'}
  };
  damageCopy['zh-CN'].incomplete='隔离文件（需检查）';damageCopy.en.incomplete='Quarantine file (needs review)';damageCopy.ja.incomplete='隔離ファイル（要確認）';
  const dt=key=>(damageCopy[LAB.locale.get()]||damageCopy['zh-CN'])[key];
  function renderDamagedRecords(){
    const section=document.createElement('details');section.id='archive-damaged';section.className='archive-options';section.dataset.localeIgnore='';section.open=damagedRecords.length>0;
    section.innerHTML='<summary>'+esc(dt('title'))+'</summary><p class="system-note">'+esc(dt('note'))+'</p>'+damagedRecords.map((record,index)=>'<div class="archive-heading"><code data-user-content>'+esc(record.collection+'/'+String(record.key))+'</code><div class="system-actions">'+btn('damaged-export',dt('raw'),'data-damaged="'+index+'"')+btn('damaged-quarantine',dt('isolate'),'data-damaged="'+index+'"')+'</div></div>').join('')+quarantinedRecords.map((record,index)=>'<div class="archive-heading"><span>'+esc(dt(record.invalid?'incomplete':'isolated'))+' · '+esc(record.sourceCollection+'/'+String(record.sourceKey))+'</span>'+btn('quarantine-export',dt('raw'),'data-quarantine="'+index+'"')+'</div>').join('')+btn('archive-reindex',dt('index'));
    const actions=document.createElement('div');actions.className='system-actions';actions.append(section.lastElementChild);section.append(actions);
    $('archive-content').append(section);
  }
  let progress=null,progressDirty=false,playerMutating=false,playerKey='',playerOpened='',playerNotice='',playerScheduled=false;
  let gardenSaved=JSON.stringify(api.garden.snapshot());
  const gardenDirty=()=>JSON.stringify(api.garden.snapshot())!==gardenSaved;
  const unsaved=()=>api.status().dirty||progressDirty||gardenDirty();
  function restoreGarden(value,prepared=api.garden.prepare(value)){prepared.commit();gardenSaved=JSON.stringify(api.garden.snapshot());}
  let guideNameError='',automaticOwner=null;
  const playerOwner=()=>progress?.playerName?{...owner(),displayName:progress.playerName}:owner();
  const playerUI=LAB.playerView.create({scoringVersion:LAB.playerProgress.scoringVersion,onAction:(action,detail)=>run(()=>playerAction(action,detail||{}))});
  const guideUI=LAB.stepGuideView.create({onAction:(action,detail)=>run(()=>guideAction(action,detail))});
  const learningUI=LAB.learningView.create({context:()=>({...api.learningContext(),progress:admitted?progress:null,dirty:unsaved()}),onAction:learningAction});
  const learningButton=document.createElement('button');learningButton.type='button';learningButton.id='learning-open';learningButton.dataset.localeIgnore='';learningButton.setAttribute('aria-haspopup','dialog');learningButton.setAttribute('aria-controls','learning-dialog');
  document.querySelector('.top-nav').append(learningButton);
  const learningLabel=()=>{learningButton.textContent=LAB.learning.text('search');$('diagram-notebook-open').textContent=LAB.learning.text('notebook');$('diagram-notebook-help').textContent=LAB.learning.text('notebookNote');$('diagram-records').dataset.localeIgnore='';$('diagram-records').textContent=LAB.learning.text(admitted&&progress?.notebook.records.length?'notebookNote':'notebookEmpty');};learningLabel();LAB.locale.subscribe(learningLabel);
  learningButton.addEventListener('click',()=>learningUI.open());
  $('diagram-notebook-open').addEventListener('click',()=>learningUI.open('notebook'));
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-experiment]');if(!button||button.disabled)return;
    run(async()=>{const result=await learningAction({action:'experiment',value:button.dataset.experiment});if(result!==true)message(LAB.learning.text(typeof result==='string'?result:'unavailable'));});
  });
  let notebookShown=null,notebookOwner='';
  function syncNotebook(){
    const value=progress?.notebook,key=admitted?[operatorId,currentSlot?.slotId||'draft'].join('/'):'none';
    if(value===notebookShown&&key===notebookOwner)return;
    if(key!==notebookOwner)learningUI.close();
    notebookShown=value;notebookOwner=key;api.notebookRestore(admitted?value:undefined,key);
  }
  async function learningAction({action,value}){
    if(!admitted||!progress)return 'noSave';
    if(saveBusy||newBusy||storageBusy||loadingRequest||playerMutating||api.status().demo||api.status().replacing)return 'unavailable';
    if(action==='experiment'){
      if(api.learningContext().hidden)return 'hidden';
      if(!LAB.learning.experiment(value))return false;
      if(!api.openExperiment(value))return 'unavailable';
      learningUI.close();playerUI.closeOverview();playerUI.closeSettlement();
      document.getElementById('diagram-title').focus({preventScroll:true});
      return true;
    }
    if(action==='save'){try{const ok=await save(false);learningUI.render();return ok;}catch(_){return 'unsaved';}}
    if(action==='delete-confirm'){
      progress=LAB.playerProgress.setNotebook(progress,{version:1,records:progress.notebook.records.filter(r=>r.id!==Number(value))});progressDirty=true;syncNotebook();updateContext();return true;
    }
    if(action==='export'){download(JSON.stringify({format:'LE9000-diagram-notebook',version:1,identity:LAB.identity,records:progress.notebook.records},null,2),'AFTERIMAGE-diagram-notebook.json');return true;}
    if(action==='topic'&&!LAB.data.topics.some(t=>t.id===value)||['watch','practice'].includes(action)&&!LAB.demos.definitions.some(d=>d.id===value))return false;
    if(['topic','watch','practice','tool'].includes(action)){
      learningUI.close();api.navigate('main');
      if(action==='topic')return api.guideDestination('manual',value);
      if(action==='tool')return api.learningTool(value);
      return api.guideDemo(value,action==='practice');
    }
    return false;
  }
  const guideContextKey=()=>[context,currentSlot?.slotId,progress?.current.attemptId].join('/');
  let guideReadingKey='',guideReading={},guideCursor='',guidePending=null,guideFollowing=false;
  function guideStep(){
    const c=api.guideContext(),key=guideContextKey();
    if(guideReadingKey!==key){guideReadingKey=key;guideReading={};}
    const reading=Object.fromEntries(Object.entries(c.preparation).map(([id,value])=>[id,guideReading[id]===value]));
    return LAB.stepGuide.select({...c,complete:currentObservation().complete,readyForReview:currentObservation().readyForReview},progress.guide,reading);
  }
  function followGuide(step,explicit=false){
    if(!explicit&&guidePending?.explicit&&guidePending.context===guideContextKey()&&guidePending.cue===step.cue)return;
    guidePending={context:guideContextKey(),cue:step.cue,target:step.target,topic:step.topic,explicit};
  }
  function flushGuide(){
    if(guideFollowing||!guidePending)return;
    const pending=guidePending;
    if(!progress||pending.context!==guideContextKey()||progress.guide.choice!=='on'||api.status().demo){guidePending=null;return;}
    if(api.status().page!=='main'||api.status().replacing||saveBusy||newBusy||storageBusy||playerMutating||loadingRequest)return;
    if(document.querySelector('dialog[open]'))return;
    guidePending=null;
    if(guideStep().cue!==pending.cue)return;
    const workspace=api.guideWorkspace();
    if(!pending.explicit&&(workspace?.readingMode==='manual'||workspace?.pinned||workspace?.leftPage!=='observation'))return;
    guideFollowing=true;
    try{api.guideDestination(pending.target,pending.topic,pending.explicit);}finally{guideFollowing=false;}
    renderGuide();
  }
  function renderGuide(){
    const info=api.status(),visible=!!(admitted&&progress&&info.page==='main'),demo=visible?api.guideDemoContext():null;
    const step=visible&&!demo?guideStep():null;
    const blockedModal=Array.from(document.querySelectorAll('dialog[open]:not(#step-guide-invitation)'))
      .some(modal=>modal.id!=='workspace-layer'||!info.demo&&modal.dataset.panel!=='order');
    const busy=playerMutating||saveBusy||newBusy||storageBusy||!!loadingRequest||info.replacing||blockedModal;
    const cursor=visible&&!demo&&progress.guide.choice==='on'?guideContextKey()+'/'+step.cue+'/'+step.eye:'';
    if(cursor&&cursor!==guideCursor){
      guideCursor=cursor;
      if(!['processing','scanning','trace-positioning','trace-removing','settlement'].includes(step.cue))followGuide(step);
    }else if(!visible||progress?.guide.choice!=='on')guideCursor='';
    guideUI.render({visible,step,demo,feedback:visible&&!demo?api.guideContext().feedback:'',choice:progress?.guide.choice,mode:progress?.current.mode,
      attemptId:progress?.current.attemptId,slotId:currentSlot?.slotId,context:guideContextKey(),
      playerName:playerOwner()?.displayName,naming:progress?.playerName==='',nameError:guideNameError,
      unsaved:!!progress&&JSON.stringify(progress.guide)!==JSON.stringify(currentSlot?.progress?.guide),
      busy});
    api.guidePoint(visible&&!demo&&progress.guide.choice==='on'&&!busy?step.target:null);
    if(guidePending)queueMicrotask(flushGuide);
  }
  async function guideAction(action,detail){
    if(!progress||detail.context!==guideContextKey()||api.status().page!=='main'||api.status().replacing||saveBusy||newBusy||storageBusy||loadingRequest||playerMutating)return;
    if(api.status().demo){
      if(action==='demo-return')api.guideDemoExit();
      else if(action==='toggle'){progress=LAB.playerProgress.setGuide(progress,{choice:progress.guide.choice==='on'?'off':'on'});progressDirty=true;}
      updateContext();return;
    }
    if(action==='name-later'){api.navigate('menu-page');return;}
    if(action==='name'){
      if(progress.playerName!==''||!currentSlot)return;
      let named;try{named=LAB.playerProgress.setPlayerName(progress,detail.name);}catch(_){guideNameError='nameInvalid';renderGuide();return;}
      const snapshot=api.capture(),backend=manager,slot=currentSlot,serial=context;
      const candidate=LAB.playerProgress.update(named,currentObservation(),snapshot.payload);
      guideNameError='';saveBusy=true;updateContext();
      try{
        const saved=await backend.save({operatorId,displayName:candidate.playerName,payload:snapshot.payload,previous:slot,progress:candidate});
        if(serial!==context||backend!==manager||currentSlot!==slot)return;
        currentSlot=saved;progress=candidate;progressDirty=!api.stored(snapshot);draftName=saved.displayName;draftUserNamed=true;
        await refresh();
      }catch(_){if(serial===context&&backend===manager&&currentSlot===slot)guideNameError='nameFailed';}
      finally{saveBusy=false;updateContext();}
      return;
    }
    if(progress.playerName==='')return;
    const step=guideStep();
    if(detail.cue&&detail.cue!==step.cue&&!['enable','off','toggle'].includes(action))return;
    if(action==='locate'){
      if(detail.step!==step.id)return;
      if(step.target==='settlement'){renderPlayer();playerUI.openOverview();}
      else api.guideDestination(step.target,step.topic);
    }else if(action==='manual')api.guideDestination('manual',step.topic);
    else if(action==='watch'||action==='try-demo'){
      if(step.demo)api.guideDemo(step.demo,action==='try-demo');
    }
    else if(action==='acknowledge'){
      if(!step.ack||detail.step!==step.id)return;
      if(step.ack==='order'){
        progress=LAB.playerProgress.setGuide(progress,{orderRead:true});progressDirty=true;api.guideCloseOrder();
      }else guideReading[step.ack]=api.guideContext().preparation[step.ack];
      followGuide(guideStep(),true);
    }else if(['enable','off','toggle'].includes(action)){
      const first=progress.guide.choice==='pending';
      progress=LAB.playerProgress.setGuide(progress,{choice:action==='enable'?'on':action==='off'?'off':progress.guide.choice==='on'?'off':'on'});
      progressDirty=true;updateContext();
      // Only the first-save invitation commits immediately. Later lesson choices
      // participate in the existing manual-save/unsaved-change contract.
      if(first)await save(false,{quiet:true});
      if(detail.context===guideContextKey()&&progress.guide.choice==='on')followGuide(guideStep(),true);
    }
    updateContext();scheduleSettlement();
  }
  const pt=key=>LAB.playerView.text(key);
  const playerError=error=>error?.code==='PLAYER_PROGRESS_CAPACITY'?pt('historyFull'):String(error?.code||'').startsWith('PLAYER_')?pt('invalidProgress'):LAB.locale.errorText(error);
  let observedKey='',observedValue=null,summaryProgress=null,summaryValue=null;
  function observePlayer(){return api.playerObservation(progress?.current.reviewedRunIds||[]);}
  function currentObservation(){
    const key=api.playerKey()+'|'+(progress?.current.reviewedRunIds||[]).join(',');
    if(key!==observedKey){observedKey=key;observedValue=observePlayer();}return observedValue;
  }
  function playerSummary(){if(summaryProgress!==progress){summaryProgress=progress;summaryValue=progress?LAB.playerProgress.summary(progress):null;}return summaryValue;}
  function syncPlayer(){
    const info=api.status();
    if(!progress||!admitted||playerMutating||info.replacing||info.demo)return;
    const key=api.playerKey();if(key===playerKey)return;
    const observation=currentObservation();
    if(observation.caseId!==progress.current.caseId||observation.mode!==progress.current.mode||observation.deviceType!==progress.current.deviceType)return;
    const next=LAB.playerProgress.update(progress,observation,api.capture().payload);
    playerKey=key;progress=next;
    if(info.dirty)progressDirty=true;
    scheduleSettlement();
  }
  function renderPlayer(){
    try{syncPlayer();}catch(error){playerNotice=playerError(error);}
    syncNotebook();
    playerUI.render({owner:playerOwner(),slot:currentSlot||{displayName:draftName},progress,
      summary:playerSummary(),observation:progress&&!api.status().demo?currentObservation():null,
      dirty:unsaved(),saving:saveBusy||newBusy,blocked:storageBusy||!!loadingRequest||!!api.status().demo,
      storage:adapter.status,backend:adapter.kind,notice:playerNotice});
    for(const node of document.querySelectorAll('[data-shell="player-overview"]')){
      if(node.textContent!==pt('overviewTitle'))node.textContent=pt('overviewTitle');node.disabled=!progress||!admitted;node.dataset.localeIgnore='';
    }
  }
  function scheduleSettlement(){
    if(playerScheduled)return;playerScheduled=true;
    queueMicrotask(async()=>{
      playerScheduled=false;
      if(!progress||!admitted||playerMutating||saveBusy||newBusy||storageBusy||loadingRequest||api.status().demo||api.status().replacing||api.status().page!=='main')return;
      const observation=currentObservation(),record=progress.current;
      if(record.seen||playerOpened===record.attemptId||(!observation.complete&&!observation.readyForReview))return;
      if(document.querySelector('dialog[open]'))return;
      playerOpened=record.attemptId;
      if(observation.readyForReview&&!observation.complete){playerUI.openSettlement({record,requiresReview:true,saved:!progressDirty});return;}
      const id=record.attemptId,serial=context;
      let stored=false;
      try{stored=await save(false,{quiet:true});}catch(error){playerNotice=playerError(error);}
      if(!progress||progress.current.attemptId!==id||serial!==context||api.status().page!=='main')return;
      playerUI.openSettlement({record:progress.current,saved:stored});renderPlayer();
    });
  }
  async function playerAction(action,detail){
    if(action==='revision'){
      if(progress&&admitted&&LAB.learning.skill(detail.skill))learningUI.open('revision',detail.skill);
      return;
    }
    if(detail.dismissedAttemptId&&progress?.current.attemptId===detail.dismissedAttemptId&&progress.current.status==='completed'){
      progress=LAB.playerProgress.markSeen(progress,detail.dismissedAttemptId);progressDirty=true;
      if(!await save(false,{quiet:true}))return;
    }
    if(action==='continue'){playerUI.closeOverview();playerUI.closeSettlement();api.navigate('main');return;}
    if(action==='change-practice'||action==='next-practice'){playerUI.closeOverview();playerUI.closeSettlement();api.navigate('new-page');return;}
    if(action==='save'){await save(false);renderPlayer();return;}
    if(action==='export-player'){
      if(!progress) return;syncPlayer();
      const snapshot=api.capture(),stamp=new Date().toISOString();
      const copy={format:LAB.saves.format,schemaVersion:LAB.saves.playerSchema,slotId:currentSlot?.slotId||'slot-'+crypto.randomUUID(),operatorId,
        displayName:currentSlot?.displayName||draftName,mode:'training',createdAt:currentSlot?.createdAt||stamp,updatedAt:stamp,
        storageRevision:'revision-'+crypto.randomUUID(),payload:snapshot.payload,progress:structuredClone(progress),garden:api.garden.snapshot()};
      copy.progress.current.payload=snapshot.payload;
      download(manager.backup(copy),'AFTERIMAGE-player-'+copy.slotId+'.json');return;
    }
    if(action==='settlement-seen'){
      if(!progress||progress.current.attemptId!==detail.attemptId)return;
      progress=LAB.playerProgress.markSeen(progress,detail.attemptId);progressDirty=true;
      if(!saveBusy)await save(false,{quiet:true});return;
    }
    if(action==='submit-review'){
      if(!progress||saveBusy||storageBusy||api.status().demo)return;
      const observation=currentObservation();if(!observation.readyForReview)return;
      progress=LAB.playerProgress.approve(progress,observation.eyes.map(eye=>eye.runId).filter(Boolean));
      playerKey='';progressDirty=true;playerOpened='';playerUI.closeSettlement();syncPlayer();scheduleSettlement();return;
    }
    if(action==='retry'||action==='resume-history'){
      const record=progress&&[progress.current,...progress.history].find(item=>item.attemptId===detail.attemptId);
      if(!record)return;
      // A completed historical result is evidence, not a newly earned result.
      // Starting another attempt from it must clear its completed workpieces.
      const restart=action==='retry'||record.status==='completed';
      const controller=LAB.session.import(record.payload),payload=restart?LAB.session.export(LAB.session.dispatch(controller,{type:'RESET'})):record.payload;
      await guard(async()=>{
        const next=await candidate(payload);if(!next)return;
        syncPlayer();const updated=LAB.playerProgress.rotate(progress,next.observation(),next.payload,{reason:restart?'reset':'import'});
        playerMutating=true;try{next.commit(false);progress=updated;progressDirty=true;playerKey='';playerOpened='';context++;request++;}finally{playerMutating=false;}
        playerUI.closeOverview();playerUI.closeSettlement();api.navigate('main');await save(false,{quiet:true});
      },pt('choosePractice'));return;
    }
  }
  const archivePageSize=24;let archivePage=0,recoveryPage=0;
  const messageNode=$('shell-message'),siteHeader=document.querySelector('.site-header');
  let messageTimer=0,messageTicket=0,pendingMessage=false,currentMessage=null;
  function positionMessage(){
    if(messageNode.hidden)return;
    const headerBottom=siteHeader.getClientRects().length?siteHeader.getBoundingClientRect().bottom:0;
    const top=Math.max(8,Math.min(headerBottom+8,innerHeight-messageNode.offsetHeight-8));
    messageNode.style.setProperty('--message-top',top+'px');
  }
  function dismissMessage(){
    const focused=messageNode.contains(document.activeElement);
    clearTimeout(messageTimer);messageTimer=0;messageTicket++;pendingMessage=false;currentMessage=null;
    messageNode.hidden=true;messageNode.replaceChildren();
    if(focused)$(api.status().page)?.focus({preventScroll:true});
  }
  function showMessage(){
    clearTimeout(messageTimer);messageTimer=0;
    const {text,persistent}=currentMessage;
    const ticket=++messageTicket;
    messageNode.textContent=text;pendingMessage=api.status().page==='boot-page';
    messageNode.dataset.persistent=String(persistent);
    messageNode.setAttribute('role',persistent?'alert':'status');
    messageNode.setAttribute('aria-live',persistent?'assertive':'polite');
    if(persistent){
      const content=document.createElement('span');content.textContent=text;
      const close=document.createElement('button');close.id='shell-message-close';close.type='button';close.className='afterimage-close';
      close.title=LAB.locale.text('关闭');close.setAttribute('aria-label',close.title);close.addEventListener('click',dismissMessage);
      messageNode.replaceChildren(content,close);
    }
    messageNode.hidden=!text||!!pendingMessage;
    if(messageNode.hidden)return;
    positionMessage();
    if(persistent)return;
    messageTimer=setTimeout(()=>{
      if(ticket!==messageTicket)return;
      dismissMessage();
    },3000);
  }
  function message(text,{persistent=false,key='',resolves='',error=null}={}){
    // An unrelated transient notice must not erase a failure awaiting attention.
    if(currentMessage?.persistent&&!persistent&&currentMessage.key!==resolves)return;
    currentMessage={text,persistent,key,error};showMessage();
  }
  function reportError(error,text=playerError(error),key='operation'){
    if(currentMessage?.persistent&&currentMessage.error===error)return;
    message(text,{persistent:true,key,error});
  }
  window.addEventListener('resize',positionMessage);
  window.addEventListener('scroll',positionMessage,{passive:true});
  if(typeof ResizeObserver!=='undefined'){
    const messageObserver=new ResizeObserver(positionMessage);
    messageObserver.observe(siteHeader);messageObserver.observe(messageNode);
  }
  const storageReady=()=>adapter.status==='READY',owner=()=>profiles.find(p=>p.operatorId===operatorId);
  const dialog=document.createElement('dialog');dialog.id='shell-dialog';dialog.className='system-dialog';dialog.setAttribute('aria-labelledby','shell-dialog-title');
  dialog.innerHTML='<div class="afterimage-dialog-heading"><h2 id="shell-dialog-title"></h2><button id="shell-dialog-close" class="dialog-close afterimage-close" type="button" title="取消">取消</button></div><p id="shell-dialog-text"></p><label id="shell-name-label" hidden>名称<input id="shell-name" maxlength="60"></label><div class="system-actions"><button id="shell-confirm" type="button">确认</button><button id="shell-discard" type="button" hidden>不保存，继续</button><button id="shell-cancel" type="button">取消</button></div>';
  document.body.append(dialog);
  const importInput=document.createElement('input');importInput.id='archive-file';importInput.type='file';importInput.accept='.json,application/json';importInput.hidden=true;document.body.append(importInput);
  function closePrompt(value){if(!promptResolve)return;const resolve=promptResolve;promptResolve=null;dialog.close();promptKind=null;resolve(value);}
  $('shell-cancel').addEventListener('click',()=>closePrompt(null));$('shell-dialog-close').addEventListener('click',()=>closePrompt(null));$('shell-discard').addEventListener('click',()=>closePrompt('discard'));
  $('shell-confirm').addEventListener('click',()=>closePrompt(promptKind==='name'?$('shell-name').value:'confirm'));
  dialog.addEventListener('cancel',e=>{e.preventDefault();closePrompt(null);});dialog.addEventListener('close',()=>{if(!dialog.open&&promptResolve)closePrompt(null);});
  function ask(title,text,{kind='confirm',value='',confirm='确认',name=null}={}){
    if(promptResolve)return Promise.reject(Error('请先完成当前确认。'));
    const focus=document.activeElement;promptKind=kind;$('shell-dialog-title').textContent=title;$('shell-dialog-text').textContent=text;
    if(name!==null){const span=document.createElement('span');span.dataset.userContent='';span.textContent=' “'+name+'”';$('shell-dialog-text').append(span);}
    $('shell-name-label').hidden=kind!=='name';$('shell-name').value=value;$('shell-confirm').textContent=confirm;$('shell-discard').hidden=kind!=='dirty';
    return new Promise(resolve=>{promptResolve=resolve;dialog.showModal();(kind==='name'?$('shell-name'):$('shell-cancel')).focus();}).finally(()=>{
      if(dialog.open)return;
      if(focus?.isConnected&&!focus.closest('[hidden]'))focus.focus({preventScroll:true});else $(api.status().page)?.focus({preventScroll:true});
    });
  }
  async function guard(run,reason,{preserveGarden=false}={}){
    if(api.status().demo){message('请先退出教学示范，原练习仍保留。');return false;}
    if(!api.status().dirty&&!progressDirty&&(preserveGarden||!gardenDirty())){await run();return true;}
    api.lock(true);
    try{
      const answer=await ask('UNSAVED PRACTICE',reason+'会替换当前练习。保存成功后才能继续；取消会保留当前内容。',{kind:'dirty',confirm:'保存后继续'});
      if(!answer)return false;if(answer==='confirm'&&!await save(false))return false;await run();return true;
    }catch(e){reportError(e);return false;}finally{api.lock(false);}
  }
  function detached(change){
    request++;context++;
    if(change?.previous&&progress&&admitted&&operatorId){
      const previous=change.previous;
      const prior=LAB.playerProgress.update(progress,previous.observe(progress.current.reviewedRunIds),previous.payload);
      const observation=api.playerObservation(),reason=change.imported?'import':observation.caseId!==prior.current.caseId?'new-workorder':observation.mode!==prior.current.mode?'mode-change':'reset';
      const next=LAB.playerProgress.rotate(prior,observation,api.capture().payload,{reason});
      progress=next;
      progressDirty=true;playerKey='';playerOpened='';
    }else{currentSlot=null;progress=null;progressDirty=false;playerKey='';playerOpened='';draftName='未命名练习';draftUserNamed=false;}
    updateContext();
  }
  api.setGuard(guard,detached);
  const dateText=value=>new Intl.DateTimeFormat(LAB.locale.get(),{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));
  const timeHTML=value=>'<time data-locale-ignore datetime="'+esc(value)+'">'+esc(dateText(value))+'</time>';
  function continueState(){
    // These operations publish both busy transitions through updateContext.
    // Returning to the live practice does not replace or import its controller.
    return {current:admitted&&!!operatorId,busy:!!(archiveLoading||storageBusy||saveBusy||newBusy||loadingRequest||playerMutating)};
  }
  function updateContinue(){
    const {current,busy}=continueState(),dirty=unsaved(),unavailable=!!archiveError||!storageReady();
    $('menu-continue').disabled=busy||(!current&&(unavailable||!recent));
    $('menu-continue').setAttribute('aria-busy',String(busy));
    $('menu-continue').dataset.continueAction=current?'current':recent&&!unavailable?'saved':'none';
    const player=playerOwner()?.displayName,name=currentSlot?.displayName||draftName;
    const key=JSON.stringify([LAB.locale.get(),busy,current,dirty,unavailable,player,name,draftUserNamed,!!currentSlot,operatorId,recent?.slotId,recent?.displayName,recent?.updatedAt,slots.length]);
    if(key===continueKey)return;continueKey=key;
    $('continue-title').textContent=pt(current?'resumeCurrent':recent&&!unavailable?'continueSaved':'menuContinue');
    const currentName=(player&&player!==name?userText(player)+' · ':'')+(currentSlot||draftUserNamed?userText(name):esc(LAB.locale.text(name)));
    $('continue-reason').innerHTML=busy?esc(pt('menuBusy')):current?currentName+(dirty?' · '+esc(pt('unsaved')):'')+(unavailable?' · '+esc(pt('menuStorageError')):''):unavailable?esc(pt('menuStorageError')):recent?userText(recent.displayName)+' · '+timeHTML(recent.updatedAt):esc(pt('startFirstPractice'));
    $('menu-archive-summary').textContent=unavailable?pt('menuStorageError'):!operatorId?pt('archiveHint'):pt('savedPracticeCount').replace('{count}',String(slots.length));
  }
  function updateContext(){
    const info=api.status();
    renderPlayer();
    renderGuide();
    for(const b of document.querySelectorAll('[data-shell="save"],[data-shell="save-as"]'))b.disabled=!storageReady()||saveBusy||storageBusy||info.demo||!operatorId;
    for(const b of document.querySelectorAll('[data-shell="load"],[data-shell="recover"],[data-shell="recovery-delete"],[data-shell="rename"],[data-shell="delete"],[data-shell="export"],[data-shell="profile-delete"]'))b.disabled=!storageReady()||archiveLoading||!!loadingRequest||saveBusy||storageBusy||b.dataset.shell==='profile-delete'&&!operatorId;
    for(const b of document.querySelectorAll('#new-practice-content input,#new-practice-content select,#new-practice-content button'))b.disabled=newBusy||saveBusy||storageBusy||!storageReady();
    const start=$('new-practice-content').querySelector('[data-shell="new-start"]');
    const continuing=admitted&&!!progress;
    if(start){start.dataset.localeIgnore='';start.textContent=pt(continuing?'newPractice':'createPlayerSave');}
    if($('player-new-note'))$('player-new-note').textContent=pt('sameSaveNote');
    for(const node of document.querySelectorAll('[data-player-text]')){const value=pt(node.dataset.playerText);if(node.textContent!==value)node.textContent=value;}
    if($('new-error')){$('new-error').textContent=newError||(!storageReady()?'请先恢复存储连接，再创建或载入存档。':'');$('new-error').hidden=!$('new-error').textContent;}
    updateContinue();
  }
  const btn=(action,text,attrs='')=>'<button type="button" data-shell="'+action+'" '+attrs+'>'+text+'</button>';
  const profileOptions=selected=>'<option value="">选择操作员</option>'+profiles.map(p=>'<option data-user-content value="'+p.operatorId+'"'+(p.operatorId===selected?' selected':'')+'>'+esc(p.displayName)+' · '+p.operatorId.slice(-6)+'</option>').join('');
  const newModeNotes={guided:'引导练习采用病例教学预设，并逐步说明操作原因。',independent:'独立练习从统一设备默认值开始。请根据工单自行设置设备。',explore:'自由探索采用病例教学基准，可使用试验台观察参数关系。'};
  function updateNewModeNote(){$('new-mode-note').textContent=newModeNotes[$('new-mode').value]||newModeNotes.guided;}
  function renderNew(){
    const draft={};for(const id of ['new-case','new-mode'])if($(id))draft[id]=$(id).value;
    $('new-practice-content').innerHTML='<p class="system-note">先选择或创建操作员，再为这次练习建立存档。</p><div class="system-fields"><label>CASE<select id="new-case">'+LAB.data.cases.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.title)+'</option>').join('')+'</select></label><label>MODE<select id="new-mode" aria-describedby="new-mode-note"><option value="guided">引导练习</option><option value="independent">独立练习</option><option value="explore">自由探索</option></select></label></div><p class="system-note" id="new-mode-note" role="status"></p><p class="system-note">初始存档写入成功后进入工作台。之后的修改仍需手动保存；同名不会覆盖旧存档。</p><p id="new-error" class="system-note" role="alert" hidden></p><div class="system-actions">'+btn('new-start','创建存档并开始')+'<a href="#saves-page" data-page="saves-page">选择已有存档</a></div><a href="#simulations-page" data-page="simulations-page" data-section-copy="backSimulations" data-locale-ignore>'+sectionText('backSimulations')+'</a>';
    for(const option of $('new-case').options)option.dataset.workorderId=option.value;
    for(const [id,value] of Object.entries(draft))$(id).value=value;
    const notes=$('new-practice-content').querySelectorAll('p.system-note');
    for(const [node,key] of [[notes[0],'createNote'],[notes[2],'newNote']]){node.dataset.playerText=key;node.dataset.localeIgnore='';node.textContent=pt(key);}
    const note=document.createElement('p');note.id='player-new-note';note.className='system-note';note.dataset.localeIgnore='';note.textContent=pt('sameSaveNote');
    $('new-practice-content').prepend(note);
    updateNewModeNote();$('new-mode').addEventListener('change',updateNewModeNote);
    updateContext();
  }
  function slotHTML(slot,recovery=false){
    const attr='data-slot="'+slot.slotId+'"',active=!recovery&&slot.slotId===currentSlot?.slotId;
    const origin=recovery?'<p><span>原操作员</span> · '+userText(profiles.find(p=>p.operatorId===slot.operatorId)?.displayName||slot.operatorId)+'<br><span>原存档创建时间</span> · '+timeHTML(slot.createdAt)+'</p>':'';
    return '<article class="archive-slot" data-slot-card="'+slot.slotId+'"'+(active?' data-current="true"':'')+'><h2 data-user-content>'+esc(slot.displayName)+'</h2>'+(active?'<span class="archive-current">当前存档</span>':'')+origin+'<p><span>更新时间</span> · '+timeHTML(slot.updatedAt)+'<br><span>存档编号</span> · <span data-locale-ignore>'+slot.slotId.slice(-12)+'</span></p><div class="system-actions">'+(recovery?btn('recover','RESTORE AS COPY',attr)+btn('recovery-delete','永久删除恢复副本',attr):btn('load','LOAD',attr)+btn('rename','RENAME',attr)+btn('delete','DELETE',attr)+btn('export','EXPORT JSON',attr))+'</div></article>';
  }
  function renderSlotList(){
    const query=archiveSearch.trim().toLocaleLowerCase(),items=slots.filter(slot=>!query||slot.displayName.toLocaleLowerCase().includes(query)||slot.slotId.includes(query));
    const pages=Math.max(1,Math.ceil(items.length/archivePageSize));archivePage=Math.min(archivePage,pages-1);
    $('archive-count').textContent=archiveError?'—':String(slots.length);
    $('archive-list').innerHTML=archiveError?'<p>存档列表未能读取，请重新检查存储。</p>':!operatorId?'<p>先创建或选择操作员，再查看和保存练习。</p>':!slots.length?'<p>此操作员在当前后端没有存档。旧版 JSON 可通过 IMPORT JSON 导入。</p>':items.length?items.slice(archivePage*archivePageSize,(archivePage+1)*archivePageSize).map(s=>slotHTML(s)).join(''):'<p>没有匹配的存档。</p>';
    $('archive-pages').innerHTML=pageControls('archive',archivePage,pages);
    updateContext();
  }
  function pageControls(kind,page,pages){
    if(pages<2)return '';
    return btn(kind+'-previous','←','aria-label="'+esc(LAB.locale.text('上一页'))+'"'+(page===0?' disabled':''))+'<span data-locale-ignore>'+(page+1)+' / '+pages+'</span>'+btn(kind+'-next','→','aria-label="'+esc(LAB.locale.text('下一页'))+'"'+(page===pages-1?' disabled':''));
  }
  function renderRecoveryList(){
    const pages=Math.max(1,Math.ceil(backups.length/archivePageSize));recoveryPage=Math.min(recoveryPage,pages-1);
    $('archive-recovery-list').innerHTML=backups.slice(recoveryPage*archivePageSize,(recoveryPage+1)*archivePageSize).map(s=>slotHTML(s,true)).join('');
    $('archive-recovery-pages').innerHTML=pageControls('recovery',recoveryPage,pages);updateContext();
  }
  function renderArchive(warnings=archiveWarnings){
    archiveWarnings=warnings;
    const storageOpen=$('archive-storage-options')?.open,profileOpen=$('archive-profile-options')?.open,recoveryOpen=$('archive-recovery-options')?.open;
    $('archive-content').innerHTML='<div class="archive-heading"><p class="system-note">每次另存都会创建独立存档；保存只更新当前存档。可保存多份练习，数量取决于可用存储空间。</p><a href="#simulations-page" data-page="simulations-page" data-section-copy="backSimulations" data-locale-ignore>'+sectionText('backSimulations')+'</a></div><div class="system-fields archive-owner"><label>OPERATOR<select id="archive-operator">'+profileOptions(operatorId)+'</select></label><div class="system-actions">'+btn('profile-create','CREATE OPERATOR')+'</div></div><div class="system-actions">'+btn('save','SAVE CURRENT SLOT')+btn('save-as','SAVE AS NEW SLOT')+btn('import','IMPORT JSON')+'<button type="button" data-action="save-session">EXPORT PRACTICE JSON</button></div><p id="archive-read-status" class="system-note" role="status">'+esc(archiveError||warnings.join('；'))+'</p><section class="archive-inventory" aria-labelledby="archive-list-title"><div class="archive-heading"><h2 id="archive-list-title"><span>已保存的练习</span> · <span id="archive-count" data-locale-ignore></span></h2><label class="archive-search"><span>查找名称或编号</span><input id="archive-search" type="search" value="'+esc(archiveSearch)+'"></label></div><p class="system-note">按更新时间从新到旧排列。删除前会确认所选名称，并保留一份可恢复的副本。</p><div id="archive-list" class="archive-list"></div><div id="archive-pages" class="system-actions"></div></section><details class="archive-options" id="archive-profile-options"'+(profileOpen?' open':'')+'><summary>操作员管理</summary><div class="system-actions">'+btn('profile-rename','RENAME OPERATOR',operatorId?'':'disabled')+btn('profile-delete','DELETE OPERATOR',operatorId?'':'disabled')+'</div></details><details class="archive-options" id="archive-storage-options"'+(storageOpen||!storageReady()||archiveError?' open':'')+'><summary>存储位置与连接</summary><p class="system-note">'+(adapter.kind==='desktop'?esc(sectionText('storageNote')):adapter.kind==='browser'?'BROWSER LOCAL：数据位于此浏览器的本地存储，不是普通磁盘文件夹。清除浏览器数据、换浏览器／启动地址或隐私模式可能使存档不可见；请导出 JSON 备份。':'AUTHORIZED FOLDER：只访问授权的 Save Data 目录；权限失效时不会悄悄切换后端。')+'</p><div class="system-actions">'+btn('storage-retry','RECHECK STORAGE')+(adapter.kind==='desktop'?'':btn('folder-select','SELECT SAVE LOCATION',typeof showDirectoryPicker==='function'?'':'disabled'))+btn('folder-reconnect','RECONNECT SAVE FOLDER',adapter.kind==='folder'||adapter.kind==='desktop'&&adapter.parent?'':'hidden')+(adapter.kind==='desktop'?'':btn('browser-select','USE BROWSER LOCAL',adapter.kind==='browser'?'hidden':''))+'</div></details><details class="archive-options" id="archive-recovery-options"'+(recoveryOpen?' open':'')+'><summary>RECOVERY / 上次覆盖或删除前的副本</summary><p class="system-note">载入为副本，手动另存为新 Slot；每个 Slot 保留最近一次写入前副本。</p><div id="archive-recovery-list"></div><div id="archive-recovery-pages" class="system-actions"></div></details>';
    $('archive-operator').addEventListener('change',e=>{const selected=e.target.value;e.target.value=operatorId||'';run(()=>switchOperator(selected));});
    const overviewButton=document.createElement('button');overviewButton.type='button';overviewButton.dataset.shell='player-overview';overviewButton.dataset.localeIgnore='';
    $('archive-content').querySelector('.archive-heading').prepend(overviewButton);
    const exportNote=document.createElement('p');exportNote.className='system-note';exportNote.dataset.playerText='legacyJSON';exportNote.dataset.localeIgnore='';exportNote.textContent=pt('legacyJSON');
    $('archive-content').querySelector('[data-action="save-session"]').parentElement.after(exportNote);
    $('archive-search').addEventListener('input',e=>{archiveSearch=e.target.value;archivePage=0;renderSlotList();});
    renderSlotList();renderRecoveryList();renderDamagedRecords();
    if(!storageReady())for(const b of $('archive-content').querySelectorAll('[data-shell]'))if(!['storage-retry','folder-select','folder-reconnect','browser-select','import'].includes(b.dataset.shell))b.disabled=true;
  }
  async function refresh(){
    const ticket=++refreshRequest,backend=manager,selected=operatorId,attached=currentSlot,serial=context;
    archiveLoading=true;updateContext();
    try{
      if(!storageReady())throw Error('存档暂不可用，请打开存档管理检查。');
      const p=await backend.profiles(),s=selected?await backend.slots(selected):{items:[],warnings:[]},b=selected?await backend.slots(selected,'backups'):{items:[],warnings:[]},q=await backend.adapter.listQuarantine();
      if(ticket!==refreshRequest||backend!==manager||selected!==operatorId)return;
      profiles=p.items;slots=s.items;backups=b.items;damagedRecords=[...(s.damaged||[]),...(b.damaged||[])];quarantinedRecords=q;recent=null;archiveError='';
      // Only detach the attachment this read actually checked. A failed read
      // proves nothing about existence; a later load/save owns its new identity.
      if(attached&&currentSlot===attached&&serial===context&&!slots.some(slot=>slot.slotId===attached.slotId)){
        currentSlot=null;context++;api.detach();
        message('当前存档已被移除。内存练习仍保留，但尚未保存；请另存为新档。',{persistent:true,key:'save'});
      }
      // Inventory contains headers only. A load validates the chosen payload;
      // finding Continue must not replay every saved practice on every route.
      recent=slots[0]||null;
      renderArchive([...p.warnings,...s.warnings,...b.warnings]);renderNew();
    }catch(error){
      if(ticket!==refreshRequest||backend!==manager||selected!==operatorId)return;
      recent=null;slots=[];backups=[];damagedRecords=[];quarantinedRecords=[];archiveError=LAB.locale.errorText(error);
      renderArchive([]);renderNew();
    }finally{if(ticket===refreshRequest){archiveLoading=false;updateContext();}}
  }
  async function rememberOperator(){await adapter.put('meta','last-operator',operatorId);}
  async function switchOperator(selected){
    if(!selected||selected===operatorId)return;if(!profiles.some(p=>p.operatorId===selected))throw Error('操作员不存在。');
    const perform=async()=>{
      const bindingImported=!operatorId&&!!progress&&!admitted;
      request++;context++;currentSlot=null;playerKey='';playerOpened='';
      if(!bindingImported){progress=null;progressDirty=false;draftName='未命名练习';draftUserNamed=false;restoreGarden(null);}
      if(operatorId&&(admitted||api.status().dirty))api.newPractice(LAB.data.cases[0].id,'guided');else api.invalidate();
      admitted=false;operatorId=selected;if($('new-operator'))$('new-operator').value=selected;archiveSearch='';archivePage=0;recoveryPage=0;
      await rememberOperator();await refresh();if(['main','experiment-page'].includes(api.status().page))api.navigate('new-page');
    };
    if(!operatorId){if(api.status().demo)throw Error('请先退出示范。');await perform();}else await guard(perform,'切换操作员');
  }
  async function save(asNew,{quiet=false}={}){
    if(saveBusy)throw Error('正在保存，请等待本次写入完成。');
    if(!storageReady()||!operatorId)throw Error('请先取消当前操作，在 PROFILES & SAVES 中选择可写后端并创建／选择操作员。当前练习仍保留。');
    syncPlayer();
    const snapshot=api.capture(),ownerId=operatorId,old=asNew?null:currentSlot,serial=context,backend=manager;
    // Automatic practice checkpoints preserve the last explicitly saved chapter.
    // Reading, leaving, and settlement never persist new garden progress.
    const capturedGarden=quiet?currentSlot?.garden:api.garden.snapshot();
    if(!progress)progress=LAB.playerProgress.create(api.playerObservation(),snapshot.payload,{origin:'legacy'});
    const savedProgress=LAB.playerProgress.update(progress,observePlayer(),snapshot.payload),capturedProgress=progress;
    const title=asNew?await ask('SAVE AS NEW SLOT','另存不会覆盖已有 Slot。',{kind:'name',value:currentSlot?.displayName||(draftUserNamed?draftName:LAB.locale.text(draftName)),confirm:'SAVE'}):currentSlot?.displayName||(draftUserNamed?draftName:LAB.locale.text(draftName));
    if(title===null)return false;saveBusy=true;updateContext();
    try{
      const saved=await backend.save({operatorId:ownerId,displayName:title,payload:snapshot.payload,previous:old,progress:savedProgress,garden:capturedGarden});
      if(serial!==context||backend!==manager||ownerId!==operatorId){message('原练习的写入已完成；当前练习未被覆盖。');return false;}
      currentSlot=saved;draftName=saved.displayName;draftUserNamed=true;const clean=api.stored(snapshot);
      if(clean){admitted=true;if(progress===capturedProgress){progress=savedProgress;progressDirty=false;}playerNotice='';}
      if(!quiet)gardenSaved=JSON.stringify(capturedGarden);
      if(!quiet||currentMessage?.key==='save')message(!unsaved()?'存档已写入并确认完成。':'已保存点击时的练习；期间新增的修改仍未保存。',{resolves:'save'});
      await refresh();return clean&&!api.status().dirty&&!progressDirty&&(quiet||!gardenDirty());
    }catch(e){playerNotice=pt('resultSaveFailed');reportError(e,'保存失败：'+playerError(e)+' 未保存内容仍在当前内存中。','save');throw e;}finally{saveBusy=false;updateContext();}
  }
  async function candidate(payload){
    try{return api.prepare(payload);}catch(e){
      if(e.code!=='LEGACY_CONFIRMATION_REQUIRED')throw e;const generation=api.status().generation;
      if(!await ask('LEGACY REPLAY',LAB.locale.errorText(e)+'\n确认后按新版规则重放，原档不覆盖，迁移练习需要另存。',{confirm:'REPLAY AS COPY'}))return null;
      if(generation!==api.status().generation)throw Error('旧版恢复请求已失效。');return api.prepare(payload,{allowLegacyReplay:true});
    }
  }
  async function load(slotId,recovery=false){
    if(api.status().demo)throw Error('请先退出教学示范。');
    const ticket=++request,generation=api.invalidate(),backend=manager,selected=operatorId;
    loadingRequest=ticket;updateContext();
    try{
      const slot=await backend.read(slotId,selected,recovery?'backups':'saves');if(ticket!==request||generation!==api.status().generation||backend!==manager)return;
      const next=await candidate(slot.payload);if(!next||ticket!==request||generation!==api.status().generation)return;
      const migrateCalibration=!!next.migration&&LAB.session.replayVersion===23&&JSON.parse(slot.payload).replayVersion===22;
      if(slot.progress&&next.migration&&!migrateCalibration)throw Object.assign(Error('User history needs an explicit version migration.'),{code:'PLAYER_PROGRESS_INVALID'});
      const current=()=>ticket===request&&generation===api.status().generation&&backend===manager&&selected===operatorId;
      const verified=slot.progress?await LAB.playerProgress.restore(slot.progress,{isCurrent:current,migrateCalibration}):null;
      if(!current()||slot.progress&&!verified)return;
      const legacy=slot.schemaVersion!==LAB.saves.playerSchema;
      const restored=verified?LAB.playerProgress.update(verified,next.observation(verified.current.reviewedRunIds),next.payload):LAB.playerProgress.create(next.observation(),next.payload,{origin:'legacy'});
      const revised=!!slot.progress&&JSON.stringify(restored)!==JSON.stringify(slot.progress);
      const garden=api.garden.prepare(slot.garden);
      await guard(async()=>{
        if(!current())throw Error('读取已失效，当前练习保持不变。');
        playerMutating=true;
        try{next.commit(!recovery&&!next.migration&&!legacy);context++;currentSlot=recovery||next.migration||legacy?null:slot;progress=restored;progressDirty=!!(recovery||next.migration||legacy||next.normalized||revised);playerKey='';playerOpened='';playerNotice=legacy?pt('archivedLegacy'):slot.progress?.scoringVersion!==LAB.playerProgress.scoringVersion?pt('scoringUpdated'):'';}
        finally{playerMutating=false;}
        restoreGarden(slot.garden,garden);
        draftUserNamed=true;draftName=slot.displayName+(recovery?LAB.locale.text(' · 恢复副本'):next.migration?LAB.locale.text(' · 迁移副本'):'');
        if(!recovery&&!next.migration)admitted=true;
        api.navigate(admitted?'main':'saves-page');message(recovery||next.migration?'副本已恢复，请另存为新 Slot；原档未改动。':'练习已恢复。运行中作业按原有契约暂停／停止。',{resolves:'load'});updateContext();
      },'读取另一份存档');
    }catch(error){
      if(ticket!==request||generation!==api.status().generation||backend!==manager||selected!==operatorId)return;
      await refresh();
      if(ticket!==request||generation!==api.status().generation||backend!==manager||selected!==operatorId)return;
      reportError(error,'未能载入所选存档。当前练习保持不变，请在存档管理中重新选择。 '+playerError(error),'load');
    }finally{if(loadingRequest===ticket){loadingRequest=0;updateContext();}}
  }
  function download(text,filename){const url=URL.createObjectURL(new Blob([text],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  async function importFile(file){
    if(!file)return;if(file.size>LAB.saves.maxPlayerBytes)throw Error(pt('historyFull'));
    const ticket=++request,generation=api.invalidate(),text=await file.text();if(ticket!==request||generation!==api.status().generation)return;
    const parsed=JSON.parse(text),wrapped=parsed?.format===LAB.saves.format?manager.parse(text):null,next=await candidate(wrapped?wrapped.payload:text);
    if(!next||ticket!==request||generation!==api.status().generation)return;
    const migrateCalibration=!!next.migration&&LAB.session.replayVersion===23&&JSON.parse(wrapped?wrapped.payload:text).replayVersion===22;
    if(wrapped?.progress&&next.migration&&!migrateCalibration)throw Object.assign(Error('User history needs an explicit version migration.'),{code:'PLAYER_PROGRESS_INVALID'});
    const current=()=>ticket===request&&generation===api.status().generation;
    const verified=wrapped?.progress?await LAB.playerProgress.restore(wrapped.progress,{isCurrent:current,migrateCalibration}):null;
    if(!current()||wrapped?.progress&&!verified)return;
    const restored=verified?LAB.playerProgress.update(verified,next.observation(verified.current.reviewedRunIds),next.payload):LAB.playerProgress.create(next.observation(),next.payload,{origin:'legacy'});
    const garden=api.garden.prepare(wrapped?.garden);
    await guard(async()=>{
      if(!current())throw Error('导入已失效。');
      playerMutating=true;try{next.commit(false);context++;currentSlot=null;progress=restored;progressDirty=true;playerKey='';playerOpened='';playerNotice=wrapped?.progress&&wrapped.progress.scoringVersion!==LAB.playerProgress.scoringVersion?pt('scoringUpdated'):'';}finally{playerMutating=false;}
      restoreGarden(wrapped?.garden,garden);
      draftUserNamed=true;draftName=wrapped?wrapped.displayName+LAB.locale.text(' · 导入副本'):LAB.locale.text('导入的练习');api.navigate(admitted?'main':'saves-page');updateContext();message('JSON 副本已载入内存，尚未写入当前后端。确认操作员后手动 Save；原文件未改动。',{resolves:'import'});
    },'导入 JSON 副本');
  }
  let pendingTasks=0;
  async function run(fn,key='operation'){pendingTasks++;try{await fn();}catch(e){reportError(e,e.name==='QuotaExceededError'?'存储空间不足。当前练习仍未保存，请导出 JSON 备份或释放空间。':playerError(e),key);}finally{pendingTasks--;updateContext();}}
  async function action(button){
    const kind=button.dataset.shell,slot=slots.find(s=>s.slotId===button.dataset.slot);
    if(['damaged-export','damaged-quarantine','quarantine-export','archive-reindex'].includes(kind)){
      if(!storageReady()||storageBusy||archiveLoading)return;
      const backend=manager,serial=context,damaged=damagedRecords[Number(button.dataset.damaged)],quarantined=quarantinedRecords[Number(button.dataset.quarantine)];
      storageBusy=true;updateContext();
      try{
        if(kind==='archive-reindex')await backend.adapter.rebuildIndexes();
        else if(kind==='quarantine-export'){
          if(!quarantined)return;const text=await backend.adapter.readRaw('quarantine',quarantined.key);
          download(text,'AFTERIMAGE-quarantined-record.json');message(dt('download'));
        }else{
          if(!damaged)return;const record=await backend.damagedRecord(damaged.collection,damaged.key);
          if(kind==='damaged-export'){download(record.text,'AFTERIMAGE-damaged-record.json');message(dt('download'));}
          else{
            if(!await ask(dt('isolate'),dt('confirm'),{confirm:dt('isolate'),name:String(record.key)}))return;
            if(backend!==manager||serial!==context)return;
            await backend.quarantine(record);message(dt('done'));
          }
        }
        if(backend===manager)await refresh();
      }finally{storageBusy=false;updateContext();}
      return;
    }
    if(kind==='player-overview'){renderPlayer();playerUI.openOverview();return;}
    if(['archive-previous','archive-next','recovery-previous','recovery-next'].includes(kind)){
      const recovery=kind.startsWith('recovery'),step=kind.endsWith('next')?1:-1;
      if(recovery){recoveryPage=Math.max(0,recoveryPage+step);renderRecoveryList();}else{archivePage=Math.max(0,archivePage+step);renderSlotList();}
      const group=$(recovery?'archive-recovery-pages':'archive-pages'),same=group.querySelector('[data-shell="'+kind+'"]');
      (same&&!same.disabled?same:group.querySelector('button:not(:disabled)'))?.focus({preventScroll:true});return;
    }
    if(kind==='save'||kind==='save-as')return save(kind==='save-as');
    if(kind==='new-start'){
      if(newBusy||saveBusy||storageBusy||loadingRequest||!storageReady())return;
      let selected=operatorId||profiles[0]?.operatorId||null;
      const title=pt('newSave'),caseId=$('new-case').value,mode=$('new-mode').value,device='PLB-2R';
      const ticket=++newRequest;newBusy=true;newError='';updateContext();
      try{return await guard(async()=>{
        if(ticket!==newRequest||api.status().page!=='new-page')return;
        syncPlayer();
        const backend=manager,serial=context,generation=api.invalidate(),next=api.prepareNew(caseId,mode,device);
        const continuing=admitted&&selected===operatorId&&!!progress,previous=continuing?currentSlot:null;
        const nextProgress=continuing?LAB.playerProgress.rotate(progress,next.observation(),next.payload,{reason:progress.current.mode!==mode?'mode-change':'new-practice'}):LAB.playerProgress.create(next.observation(),next.payload);
        const current=()=>ticket===newRequest&&backend===manager&&serial===context&&generation===api.status().generation;
        saveBusy=true;updateContext();
        try{
          // Legacy ownership remains internal. New users create only a user save.
          if(!selected){
            const profile=automaticOwner?.backend===backend?automaticOwner.profile:await backend.createProfile(title);
            automaticOwner={backend,profile};
            if(!current())return;
            selected=profile.operatorId;operatorId=selected;
            if(!profiles.some(p=>p.operatorId===selected))profiles.push(profile);
          }
          const capturedGarden=api.garden.snapshot();
          const saved=await backend.save({operatorId:selected,displayName:continuing?(currentSlot?.displayName||draftName):title,payload:next.payload,previous,progress:nextProgress,garden:capturedGarden});
          if(!current()){message('原练习的写入已完成；当前练习未被覆盖。');return;}
          playerMutating=true;
          try{next.commit(true);request++;context++;guideNameError='';operatorId=selected;currentSlot=saved;progress=nextProgress;progressDirty=false;playerKey='';playerOpened='';playerNotice='';draftName=saved.displayName;draftUserNamed=true;admitted=true;}
          finally{playerMutating=false;}
          gardenSaved=JSON.stringify(capturedGarden);
          api.navigate('main');
          try{await rememberOperator();}catch(e){reportError(e);}
          await refresh();message('初始存档已写入，可以开始练习。');
        }catch(e){if(current()){newError='创建失败，原练习和填写内容已保留。请检查存储后重试。';updateContext();}throw e;}
        finally{saveBusy=false;}
      },'开始新练习',{preserveGarden:true});}finally{newBusy=false;updateContext();}
    }
    if(kind==='profile-create'){
      const backend=manager,serial=context,generation=api.status().generation;
      const current=()=>backend===manager&&serial===context&&generation===api.status().generation;
      const title=await ask('CREATE OPERATOR','显示名称可重复；存储身份使用独立 ID。',{kind:'name',value:profileDraft,confirm:'CREATE'});if(title===null)return;
      if(!current())return;
      profileDraft=title;const p=await backend.createProfile(title);profileDraft='';
      if(backend===manager)await refresh();
      if(current())await switchOperator(p.operatorId);return;
    }
    if(kind==='profile-rename'){
      const title=await ask('RENAME OPERATOR','只改显示名称；所属 Slot 和内部 ID 保留。',{kind:'name',value:owner().displayName});if(title===null)return;await manager.renameProfile(operatorId,title);return refresh();
    }
    if(kind==='profile-delete'){
      if(!operatorId||!storageReady()||archiveLoading||storageBusy||saveBusy||loadingRequest)return;
      if(api.status().demo){message('请先退出教学示范，原练习仍保留。');return;}
      const backend=manager,selected=operatorId,serial=context;
      const current=()=>backend===manager&&selected===operatorId&&serial===context;
      let deletionLocked=false;
      storageBusy=true;updateContext();
      try{
        const [saved,recovery]=await Promise.all([backend.slots(selected),backend.slots(selected,'backups')]);
        if(!current())return;
        slots=saved.items;backups=recovery.items;renderSlotList();renderRecoveryList();
        const problem=saved.warnings.length||recovery.warnings.length?'有无法读取的存档记录。请先检查或备份这些文件，再删除操作员。':slots.length?'此操作员还有存档。请先处理下方的存档，再删除操作员。':backups.length?'存档列表虽已清空，恢复区仍有副本。请先导出所需副本，再在下方永久删除，之后即可删除操作员。':'';
        if(problem){
          $('archive-read-status').textContent=problem;message(problem,{persistent:true,key:'load'});
          const target=$(backups.length&&!slots.length?'archive-recovery-options':'archive-list');
          if(target.tagName==='DETAILS')target.open=true;
          target.scrollIntoView({block:'center'});target.querySelector('summary')?.focus({preventScroll:true});return;
        }
        // Saving here would create a fresh dependent slot and prevent deletion.
        // This explicit confirmation owns the discard decision instead.
        api.lock(true);deletionLocked=true;
        const warning=unsaved()?'删除这个操作员？此操作不可撤销，未保存的用户进度将被丢弃。如需保留，请取消并先保存或导出。':'删除这个操作员？此操作不可撤销，当前练习将解除关联。';
        if(!await ask('DELETE OPERATOR',warning,{confirm:'DELETE',name:owner()?.displayName})||!current())return;
        await backend.deleteProfile(selected);
        if(automaticOwner?.backend===backend&&automaticOwner.profile.operatorId===selected)automaticOwner=null;
        if(!current()){if(backend===manager)await refresh();return;}
        operatorId=null;admitted=false;profiles=[];detached();restoreGarden(null);api.detach();await rememberOperator();await refresh();
        message('操作员已删除。');
      }finally{storageBusy=false;if(deletionLocked)api.lock(false);updateContext();}
      return;
    }
    if(kind==='load'||kind==='recover')return load(button.dataset.slot,kind==='recover');
    if(kind==='recovery-delete'){
      if(!storageReady()||storageBusy||saveBusy||loadingRequest)throw Error('请等待正在进行的存储操作。');
      const record=backups.find(s=>s.slotId===button.dataset.slot),backend=manager,selected=operatorId,serial=context;
      if(!record)return;
      const current=()=>backend===manager&&selected===operatorId&&serial===context;
      if(!await ask('永久删除恢复副本','此操作不可撤销。将永久删除以下恢复副本，不能再从恢复区找回；正式存档和当前练习保持不变。',{confirm:'永久删除恢复副本',name:record.displayName})||!current())return;
      storageBusy=true;updateContext();
      try{
        await backend.deleteRecovery(record);
        if(backend===manager)await refresh();
        if(current())message('恢复副本已永久删除。');
      }finally{storageBusy=false;updateContext();}
      return;
    }
    if(kind==='rename'){
      if(!slot)return;const backend=manager,selected=operatorId,serial=context,attached=currentSlot;
      const title=await ask('RENAME SLOT','Slot ID 和设备练习保持不变。',{kind:'name',value:slot.displayName});if(title===null)return;
      if(backend!==manager||selected!==operatorId||serial!==context)return;
      storageBusy=true;updateContext();
      try{const next=await backend.rename(slot,title);if(backend===manager&&serial===context&&currentSlot===attached&&attached?.slotId===next.slotId)currentSlot=next;if(backend===manager)await refresh();}
      finally{storageBusy=false;updateContext();}return;
    }
    if(kind==='delete'){
      if(!slot)return;const backend=manager,selected=operatorId,serial=context,attached=currentSlot;
      if(!await ask('DELETE SLOT','删除所选存档？删除前的副本会保留在恢复区。',{confirm:'DELETE',name:slot.displayName}))return;
      if(backend!==manager||selected!==operatorId||serial!==context)return;
      storageBusy=true;updateContext();
      try{await backend.delete(slot);if(backend!==manager)return;if(serial===context&&currentSlot===attached&&attached?.slotId===slot.slotId){currentSlot=null;api.detach();context++;}await refresh();message('Slot 已删除；内存练习保留，恢复副本可另存。');}
      finally{storageBusy=false;updateContext();}return;
    }
    if(kind==='export'){download(manager.backup(await manager.read(slot.slotId,operatorId)),slot.slotId+'.json');message('JSON 下载已发起；请确认文件实际保存在磁盘。未保存标记保持。');return;}
    if(kind==='import'){importInput.click();return;}
    if(kind==='storage-retry'){
      if(saveBusy||storageBusy)throw Error('请等待正在进行的存储操作。');
      storageBusy=true;updateContext();
      try{await adapter.init();storageError='';await refresh();message(archiveError||'存储连接已确认，存档列表已更新。',{persistent:!!archiveError,key:'storage',resolves:'storage'});}
      catch(error){storageError=LAB.locale.errorText(error);await refresh();throw error;}
      finally{storageBusy=false;updateContext();}
      return;
    }
    if(['folder-select','folder-reconnect','browser-select'].includes(kind))return changeStorage(kind);
  }
  async function changeStorage(kind){
    if(storageBusy||saveBusy)throw Error('请等待当前存储操作完成。');
    if(api.status().demo)throw Error('请先退出教学示范。');
    storageBusy=true;updateContext();
    try{
      let next;
      if(adapter.kind==='desktop'&&kind!=='folder-reconnect')throw Error(sectionText('storageNote'));
      if(kind==='folder-reconnect'){await adapter.reconnect();storageError='';await refresh();return;}
      if(kind==='folder-select'){
        // Called directly from a user click. No permission request happens at boot.
        if(typeof showDirectoryPicker!=='function')throw Error('此浏览器没有目录选择 API，请使用 BROWSER LOCAL。');
        const parent=await showDirectoryPicker({id:'afterimage-save-parent',mode:'readwrite'});next=LAB.storage.folder(parent);await next.init();
      }else{
        if(!await ask('USE BROWSER LOCAL','切换到此浏览器的独立存档库，不会迁移或合并目录存档。当前内存练习保留并需要另存。',{confirm:'SWITCH STORAGE'}))return;
        next=browserAdapter;await next.init();
      }
      // Persist settings only; inability to persist a handle is stated, not hidden.
      let preferenceWarning='';
      try{await browserAdapter.put('meta','storage-selection',next.kind==='folder'?{kind:'folder',handle:next.parent}:{kind:'browser'});}
      catch(error){preferenceWarning=' 本次可用，但无法记住目录设置：'+LAB.locale.errorText(error)+' 下次打开需重新选择。';}
      request++;refreshRequest++;context++;admitted=false;adapter=next;manager=LAB.saves.create(adapter);currentSlot=null;operatorId=null;profiles=[];slots=[];backups=[];recent=null;storageError='';archiveSearch='';archivePage=0;recoveryPage=0;api.detach();
      const p=await manager.profiles();profiles=p.items;const last=await adapter.read('meta','last-operator');if(profiles.some(x=>x.operatorId===last))operatorId=last;
      await refresh();message('已切换到 '+(adapter.kind==='folder'?'授权目录 / Save Data':'BROWSER LOCAL')+'。存档库未合并；当前内存练习保留，请选择操作员后手动另存。'+preferenceWarning);
    }catch(error){if(error.name==='AbortError'){message('已取消目录选择，原存储后端保持。');return;}throw error;}
    finally{storageBusy=false;updateContext();}
  }
  for(const id of ['new-page','saves-page','menu-page','simulations-page','settings-dialog'])$(id).addEventListener('click',e=>{const button=e.target.closest('[data-shell]');if(button&&!button.disabled){if(id==='settings-dialog')$(id).close();const key=({'save':'save','save-as':'save','load':'load','recover':'load','storage-retry':'storage'})[button.dataset.shell]||'operation';run(()=>action(button),key);}});
  $('menu-continue').addEventListener('click',()=>{
    const {current,busy}=continueState();if(busy)return;
    if(current)api.navigate('main');else if(storageReady()&&!archiveError&&recent)run(()=>load(recent.slotId));
  });
  document.addEventListener('close',scheduleSettlement,true);
  importInput.addEventListener('change',()=>{const file=importInput.files?.[0];importInput.value='';run(()=>importFile(file),'import');});
  // One monotonic visual timeline, independent of storage readiness. The viewport
  // is already covered in the source HTML, before this bootstrap executes.
  const bootPage=$('boot-page'),visualDuration=3000,visualPace=visualDuration/6000,visualStart=performance.now();
  bootPage.style.setProperty('--boot-visual-duration',visualDuration+'ms');
  let visualFrame=null,visualTimer=null,visualDone=false,bootFinished=false;
  const diagnosticLines=[],diagnosticSources=[];
  let diagnosticLine=0,diagnosticCharacter=0,diagnosticOutput='',nextCharacterAt=visualStart+200*visualPace;
  const flushDiagnostics=()=>{
    diagnosticOutput=diagnosticLines.map(chars=>chars.join('')).join('\n');
    $('boot-diagnostics').textContent=diagnosticOutput;
    diagnosticLine=diagnosticLines.length;diagnosticCharacter=0;
    $('boot-status').textContent=diagnosticLines.at(-1)?.join('')||'';
  };
  const queueDiagnostic=text=>{
    diagnosticSources.push(text);
    diagnosticLines.push(Array.from(LAB.locale.text(text)));
    if(visualDone)flushDiagnostics();
  };
  LAB.locale.subscribe(()=>{
    diagnosticLines.splice(0,diagnosticLines.length,...diagnosticSources.map(text=>Array.from(LAB.locale.text(text))));
    if(visualDone)flushDiagnostics();
    else{diagnosticLine=0;diagnosticCharacter=0;diagnosticOutput='';}
  });
  const typeDiagnostics=now=>{
    // Consume elapsed time without separate per-character timers. Each completed
    // line pauses before the next; assistive technology hears whole lines only.
    if(diagnosticLine===diagnosticLines.length){nextCharacterAt=Math.max(nextCharacterAt,now);return;}
    let changed=false;
    while(diagnosticLine<diagnosticLines.length&&now>=nextCharacterAt){
      const chars=diagnosticLines[diagnosticLine];
      if(diagnosticCharacter<chars.length){diagnosticOutput+=chars[diagnosticCharacter++];nextCharacterAt+=30*visualPace;}
      else{
        $('boot-status').textContent=chars.join('');diagnosticLine++;diagnosticCharacter=0;
        diagnosticOutput+='\n';nextCharacterAt+=220*visualPace;
      }
      changed=true;
    }
    if(changed)$('boot-diagnostics').textContent=diagnosticOutput;
  };
  const finishBoot=()=>{
    if(!ready||!visualDone||bootFinished||globalThis.AfterimageConsent?.blocked())return;
    bootFinished=true;clearTimeout(visualTimer);cancelAnimationFrame(visualFrame);
    bootPage.removeEventListener('dblclick',skipBoot);bootPage.removeEventListener('keydown',skipBootKey);api.finishBoot();
  };
  const completeVisual=()=>{
    if(visualDone){finishBoot();return;}
    visualDone=true;clearTimeout(visualTimer);cancelAnimationFrame(visualFrame);
    flushDiagnostics();
    $('boot-progress').style.transform='scaleX(1)';$('boot-percent').textContent='100%';
    bootPage.dataset.phase='complete';
    $('boot-phase').textContent=ready?'04 / ENTERING TERMINAL':'WAITING FOR APPLICATION';
    finishBoot();
  };
  const skipBoot=e=>{if(e.button===0){e.preventDefault();completeVisual();}};
  const skipBootKey=e=>{
    if(e.isComposing||e.repeat||dialog.open||api.status().page!=='boot-page'||!['Enter',' ','Spacebar','Escape'].includes(e.key))return;
    e.preventDefault();completeVisual();
  };
  bootPage.addEventListener('dblclick',skipBoot);
  bootPage.addEventListener('keydown',skipBootKey);
  const phases=['01 / OPTICAL WAKE','02 / LIGHT TRANSMISSION','03 / SIGNATURE ASSEMBLY','04 / ENTERING TERMINAL'];
  const animateBoot=()=>{
    const now=performance.now(),elapsed=now-visualStart;
    if(elapsed>=visualDuration){completeVisual();return;}
    typeDiagnostics(now);
    const phase=Math.min(3,Math.floor(elapsed/(visualDuration/4)));
    if(bootPage.dataset.phase!==String(phase)){
      bootPage.dataset.phase=String(phase);$('boot-phase').textContent=phases[phase];
    }
    $('boot-percent').textContent=String(Math.floor(elapsed/visualDuration*100)).padStart(2,'0')+'%';
    $('boot-progress').style.transform='scaleX('+elapsed/visualDuration+')';
    visualFrame=requestAnimationFrame(animateBoot);
  };
  $('boot-brand').innerHTML=document.querySelector('.brand').innerHTML.replaceAll('id="ai-','id="boot-ai-').replaceAll('url(#ai-','url(#boot-ai-');
  $('boot-brand').querySelector('svg > g[stroke]').classList.add('boot-reticle');
  $('boot-brand').querySelector('svg > g[transform]').classList.add('boot-lettering');
  bootPage.focus({preventScroll:true});animateBoot();
  // A deadline also completes the sequence if animation frames are suspended.
  visualTimer=setTimeout(completeVisual,visualDuration);
  // This is the authority used by document unload and the native host. Busy
  // lasts through storage transaction completion (including post-write refresh).
  LAB.shell={changed:updateContext,dirty:()=>progressDirty||gardenDirty(),
    departure:()=>({ready,busy:!!(saveBusy||newBusy||storageBusy||loadingRequest||playerMutating||pendingTasks||api.status().pendingImports||globalThis.AfterimageNative?.preferences?.status().busy),dirty:unsaved()||!!globalThis.AfterimageNative?.preferences?.status().dirty}),
    rememberDiagram(record){
      if(!progress||!admitted||!currentSlot){message(LAB.learning.text('noSave'));return false;}
      if(saveBusy||newBusy||storageBusy||loadingRequest||api.status().demo){message(LAB.learning.text('unavailable'));return false;}
      try{progress=LAB.playerProgress.setNotebook(progress,{version:1,records:[...progress.notebook.records,JSON.parse(JSON.stringify(record))]});progressDirty=true;syncNotebook();message(LAB.learning.text('notebookSaved'));return true;}
      catch(error){reportError(error,LAB.learning.text(error.code==='LEARNING_NOTEBOOK_CAPACITY'?'notebookFull':'notebookInvalid'));return false;}
    },
    async saveGarden(){
      if(!operatorId||!currentSlot)return 'missing';
      if(storageBusy||loadingRequest||newBusy||api.status().demo)return false;
      try{return await save(false);}catch(error){reportError(error,playerError(error),'save');return false;}
    },
    report:error=>reportError(error),playerStatus(){syncPlayer();return structuredClone({progress,summary:playerSummary(),observation:progress?currentObservation():null,dirty:unsaved(),notice:playerNotice,saving:saveBusy||newBusy,slotId:currentSlot?.slotId||null});},playerOverview(){renderPlayer();if(progress&&admitted)playerUI.openOverview();},routeChanged(page){
    if(newBusy&&page!=='new-page')newRequest++;
    if(pendingMessage&&page!=='boot-page')showMessage();else positionMessage();
    updateContext();scheduleSettlement();if(['menu-page','simulations-page','saves-page','new-page'].includes(page))run(refresh);
  },status:()=>({operatorId,slotId:currentSlot?.slotId||null,storage:adapter.status,backend:adapter.kind,ready,saveBusy,admitted})};
  LAB.locale.subscribe(()=>{renderGuide();updateContinue();if($('archive-content').children.length)renderArchive();const close=$('shell-message-close');if(close){close.title=LAB.locale.text('关闭');close.setAttribute('aria-label',close.title);}});
  // Native dialog close does not bubble. Restore guide availability after any
  // higher-priority modal, including the player's own close-only view actions.
  document.addEventListener('close',()=>{updateContext();scheduleSettlement();},true);
  async function boot(){
    const core=!!(LAB.engine?.dispatch&&LAB.session?.export&&LAB.session?.import&&LAB.data?.cases?.length);
    queueDiagnostic('OPTICAL CORE ........ '+(core?'READY':'UNAVAILABLE'));
    queueDiagnostic('SESSION MODULE ...... '+(LAB.session?'READY':'UNAVAILABLE'));
    try{
      await globalThis.AfterimageNative?.preferences?.ready;
      if(adapter.kind==='desktop')await adapter.init();
      else{await browserAdapter.init();const selection=await browserAdapter.read('meta','storage-selection');if(selection?.kind==='folder'){adapter=LAB.storage.folder(selection.handle);manager=LAB.saves.create(adapter);await adapter.init();}}
      operatorId=await adapter.read('meta','last-operator');const p=await manager.profiles();profiles=p.items;if(!profiles.some(x=>x.operatorId===operatorId))operatorId=null;await refresh();
    }
    catch(e){storageError=LAB.locale.errorText(e);renderArchive();renderNew();}
    queueDiagnostic('STORAGE BACKEND ..... '+adapter.status);queueDiagnostic('OFFLINE MODE ........ ACTIVE');
    if(storageError)queueDiagnostic(storageError);
    ready=core;updateContext();
    if(ready){
      finishBoot();
      if(storageError)message('存储不可用：'+storageError+' 请先恢复存储连接，再创建或载入存档。',{persistent:true,key:'storage'});
    }else queueDiagnostic('设备模块未完整初始化。请重新打开完整发布 HTML。');
  }
  globalThis.AfterimageConsent?.ready.then(finishBoot);
  boot().catch(e=>{queueDiagnostic('启动失败：'+LAB.locale.errorText(e));$('boot-status').textContent='启动失败：'+LAB.locale.errorText(e);});
})();

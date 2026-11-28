/* Presentation-only workspace. Existing nodes move; device events and session
 * ownership remain in app.js. Reading never opens a modal or dispatches a device
 * event. Closing a layer never rebuilds its form controls. */
(() => {
  'use strict';
  const labels={
    trace:['描形','Tracing','トレース'],block:["定位制块","Blocking","軸打ち"],edge:['磨边','Edging','玉摺り'],inspect:['检查','Inspection','検査'],
    order:["工单","Work order","作業指示書"],tools:['工具','Tools','ツール'],teach:['教学','Learning','学習'],system:['设置','Settings','設定'],
    observe:['观察窗口','Observation','観察画面'],geometry:['定位预览','Layout preview','レイアウト表示'],mechanism:['机械动作','Machine view','機械の動作'],
    follow:['跟随当前工位','Follow station','作業に合わせて表示'],pin:['固定当前视图','Pin this view','表示を固定'],expand:['放大查看','Expand view','拡大表示'],
    index:['全部工具','All tools','ツール一覧'],close:['关闭','Close','閉じる'],
    section:['截面与加工几何','Section and machining geometry','断面・加工形状'],assessment:['光学、材料与装配','Optics, material and fit','光学・材質・組付け'],
    result:['检查结果','Inspection results','検査結果'],review:['复盘与记录对比','Review and comparison','振り返り・比較'],history:['操作记录与报告','History and report','操作履歴・レポート'],
    polishing:["抛光研究","Polishing study","鏡面加工の学習"],maintenance:['维护与校准','Maintenance and calibration','保守・校正'],
    daily:['日常检查与附件','Daily checks and accessories','日常点検・付属品'],faults:['故障参考','Troubleshooting reference','トラブル対処'],
    bevel:['尖边位置校正','Bevel adjustment','ヤゲン位置調整'],size:['尺寸校正','Size adjustment','サイズ調整'],
    traceError:['描形误差实验','Tracing error experiment','トレース誤差の実験'],calibration:['描形器校准','Tracer calibration','トレーサー校正'],
    coach:['当前步骤与原因','Current step and explanation','現在の手順と理由'],library:['随身教材','Reference library','参考資料'],
    currentGuide:['操作说明','Operating guide','操作ガイド'],manual:['知识库','Learning library','学習資料'],
    guideSteps:['操作步骤','Steps','操作手順'],guidePanel:['当前面板','Current panel','現在のパネル'],
    reader:['观察与说明','Observation and guidance','観察とガイド'],readingFollow:['跟随当前操作','Following current operation','現在の操作に合わせて表示'],readingFixed:['固定阅读本页','Reading this page','このページを固定表示'],
    returnCurrent:['返回当前说明','Follow current operation','現在のガイドに戻る'],returnOperation:['返回操作','Return to controls','操作に戻る'],referencePane:['说明与观察','Reference and observation','ガイドと観察'],operationPane:['操作台','Controls','操作パネル'],
    context:['当前面板说明','Current panel guide','現在のパネルの説明'],details:['查看详情','View details','詳細を見る'],
    status:['当前设备','Live device','現在の装置'],target:['工单目标','Work order targets','指示値'],height:['高度','Height','高さ'],
    dirty:['未保存','Unsaved changes','未保存の変更'],saved:['无未保存更改','No unsaved changes','未保存の変更なし'],
    stop:['停止加工','Stop edging','加工停止'],traceStop:['停止描形','Stop tracing','トレース停止'],
    waiting:['等待截面确认','Section confirmation required','断面の確認待ち'],locked:['独立练习：提交本眼记录后开放','Independent practice: submit this eye’s record to unlock','自主練習：この眼の記録を提出すると表示されます'],
    empty:['完成加工后可查看记录','Records are available after machining','加工完了後に記録を確認できます'],
    live:['当前状态','Live state','現在の状態'],preview:['当前预览','Current preview','現在のプレビュー'],finished:['本眼成品','Finished lens for this eye','この眼の仕上がりレンズ'],
    workflow:['加工路径','Workflow','作業の流れ'],
    sequence:['加工顺序','Process sequence','加工の順序'],stepCurrent:['当前步骤','Current step','現在の手順'],stepDone:['已完成','Completed','完了'],stepLater:['待完成','Pending','未完了'],
    stepLoad:['待读取','Load required','読込み待ち'],stepRecorded:['已提交','Submitted','提出済み'],loadLink:['前往面板，按 DATA SET 读取轮廓，再继续 02 定位制块','Go to the panel, load the trace with DATA SET, then continue with 02 Blocking','操作パネルの DATA SET で輪郭を読み込み、02 軸打ちへ進む'],
    blockReminder:['轮廓已读取。下一步：02 定位制块。','Outline loaded. Next: 02 Blocking.','輪郭を読み込めました。次は 02 軸打ちです。'],
    blockLink:['前往 02 定位制块','Go to 02 Blocking','02 軸打ちへ'],
    work:["当前工单","Current work order","現在の作業指示書"],idleTrace:['描形待机','Tracer idle','トレース待機'],activeTrace:['描形中','Tracing in progress','トレース中'],
    calibrationStop:['取消校准','Cancel calibration','校正を中止'],
    attention:['查看待确认截面','Review the pending section','確認が必要な断面を表示'],
    reference:['目标仅供核对，不会自动填入设备','Reference only; device inputs are unchanged','参照用です。装置の入力値は変更されません'],
    rxTargets:['双眼处方与定位目标','Prescription and layout targets for both eyes','両眼の処方とレイアウト指示値'],
    rxEye:['眼别','Eye','眼別'],rxSphere:['球镜度数','Sphere','球面度数'],rxCylinder:['柱镜度数','Cylinder','円柱度数'],rxAxis:['轴位；柱镜为零时不适用','Axis; not applicable when cylinder is zero','乱視軸。円柱度数がゼロの場合は対象外'],rxAdd:['下加光度','Addition','加入度数'],
    rxUnits:["球镜、柱镜、下加：屈光度；瞳距、高度：毫米。","Sphere, cylinder and addition: dioptres. PD and height: millimetres.","球面度数・円柱度数・加入度数：ジオプトリー。PD・高さ：ミリメートル。"],
    sectionLink:['截面图','Cross-section','断面図'],
    sectionReading:['图表与坐标说明','Charts and coordinates','図と座標の説明'],
    sectionModel:['模型与计算说明','Model and calculations','モデルと計算の説明'],
    nextStep:['下一步','Next step','次の手順'],exploreStep:['探索操作','Explore','自由操作'],exploreHint:["按工单操作；需要时打开操作说明或工具。","Work from the order. Open the operating guide or tools when needed.","作業指示書に沿って操作し、必要に応じて操作ガイドやツールを開いてください。"]
  };
  function create(callbacks){
    const $=id=>document.getElementById(id),q=s=>document.querySelector(s),root=$('main');
    const localNodes=new Map(),panels=new Map(),stations=new Map(),positions=new Map(),stationPositions=new Map(),readerPages=new Map(),readerPositions=new Map(),readerSections=new Map();
    let station='edge',view='geometry',mechanismMode='machine',pinned=false,activePanel=null,returnFocus=null,expanded=null,last=null,lastPhase=null;
    let closing=false,pendingOpen=null,restoredFocus=null,closeToMain=false;
    let activeVisit=null,layerDepth=0,origin=null,pendingReturn=null;
    const visits=new Map();
    let leftPage='observation',guideSection='context',readingMode='follow',readerTopic=null,mobilePane='reference',readerReturnFocus=null;
    let readerTransition=null;
    const demoControls=$('demo-controls'),demoHome=document.createComment('demo controls home');
    demoControls.before(demoHome);
    const t=key=>LAB.locale.englishCase(labels[key][{'zh-CN':0,en:1,ja:2}[LAB.locale.get()]]);
    const el=(tag,cls,parent)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(parent)parent.append(n);return n;};
    const label=(node,key)=>{node.dataset.localeIgnore='';localNodes.set(node,key);node.textContent=t(key);return node;};
    const button=(parent,key,action,value)=>{const n=label(el('button','workspace-button',parent),key);n.type='button';n.dataset.workspaceAction=action;if(value)n.dataset.value=value;return n;};
    const move=(node,parent)=>{if(node)parent.append(node);return node;};
    root.classList.add('workspace-shell');
    const bar=el('div','workspace-toolbar');root.prepend(bar);
    const flowGroup=el('div','workspace-flow-group',bar);
    const nav=el('nav','workspace-stations',flowGroup);nav.dataset.localeIgnore='';nav.setAttribute('aria-label',t('workflow'));
    label(el('span','workspace-sequence-title',nav),'sequence');
    const flowTrack=el('div','workspace-progress-track',nav);flowTrack.dataset.activeCount='0';
    // One continuous arrow stream; only its clipping extent changes with progress.
    // The decoration never owns navigation, focus, device state or a timer.
    // Both the section tip and arrow arms rise 15.5 units over a 6-unit run.
    // Keep their center at 16 and paint the unfilled outline above the stream.
    const sections=['M.5 .5H93.5L99.5 16 93.5 31.5H.5Z',...Array.from({length:3},(_,i)=>{
      const x=(i+1)*100;return `M${x+2} .5H${x+93.5}L${x+99.5} 16 ${x+93.5} 31.5H${x+2}L${x+5} 16Z`;
    })];
    flowTrack.innerHTML=`<svg class="workspace-flow-art" viewBox="0 0 400 32" preserveAspectRatio="none" aria-hidden="true" focusable="false"><defs><clipPath id="workspace-flow-sections">${sections.map(d=>`<path d="${d}"/>`).join('')}</clipPath><clipPath id="workspace-flow-clip"><rect id="workspace-flow-extent" width="0" height="32"/></clipPath><pattern id="workspace-flow-arrows" width="24" height="32" patternUnits="userSpaceOnUse"><path d="M0 .5 6 16 0 31.5H5L11 16 5 .5Z"/></pattern></defs><g clip-path="url(#workspace-flow-sections)"><g clip-path="url(#workspace-flow-clip)"><rect class="workspace-flow-stream" x="-24" width="448" height="32" fill="url(#workspace-flow-arrows)"/></g></g><g class="workspace-flow-sections">${sections.map(d=>`<path d="${d}" vector-effect="non-scaling-stroke"/>`).join('')}</g></svg>`;
    const flowExtent=flowTrack.querySelector('#workspace-flow-extent');
    const flowNodes=new Map();
    for(const [index,key] of ['trace','block','edge','inspect'].entries()){
      const b=el('button','workspace-button workspace-step',flowTrack);b.type='button';b.dataset.workspaceAction='station';b.dataset.value=key;
      const number=el('span','workspace-step-number',b);number.textContent=String(index+1).padStart(2,'0');number.setAttribute('aria-hidden','true');
      label(el('span','workspace-step-label',b),key);
      const status=el('span','workspace-step-state',b);status.setAttribute('aria-hidden','true');
      flowNodes.set(key,{button:b,status,index});
    }
    const menus=el('nav','workspace-menus',bar);
    button(menus,'order','open','order');
    const allTools=button(q('.top-nav'),'index','open','tools');
    allTools.id='workspace-tools-link';allTools.classList.remove('workspace-button');
    allTools.setAttribute('aria-haspopup','dialog');allTools.setAttribute('aria-controls','workspace-layer');
    q('.top-nav [data-action="settings"]').before(allTools);
    const status=el('div','workspace-status',flowGroup),statusText=el('span','',status),attention=button(status,'attention','open','section');
    const liveStop=button(status,'stop','stop'),liveTraceStop=button(status,'traceStop','trace-stop');
    statusText.dataset.localeIgnore='';
    const mobileNav=el('nav','workspace-mobile-nav',root);mobileNav.dataset.localeIgnore='';mobileNav.setAttribute('aria-label',t('reader'));
    button(mobileNav,'referencePane','mobile-pane','reference');button(mobileNav,'operationPane','mobile-pane','operation');
    const grid=el('div','workspace-grid',root),observation=el('section','workspace-observation',grid);
    const reference=el('div','workspace-reference',observation);
    const refHeading=el('div','workspace-reference-heading',reference),refTitle=el('strong','',refHeading);
    refTitle.dataset.userContent='';
    const refValues=el('div','workspace-targets',reference);refValues.dataset.localeIgnore='';
    const targetTable=el('table','workspace-rx-table',refValues),targetCaption=el('caption','visually-hidden',targetTable);
    const targetHead=el('tr','',el('thead','',targetTable));
    const targetHeaders=['','SPH','CYL','AXIS','ADD','PD','BT'].map(code=>{const th=el('th','',targetHead);th.scope='col';th.textContent=code;return th;});
    const targetBody=el('tbody','',targetTable),targetRows=['R','L'].map(eye=>{
      const row=el('tr','',targetBody);row.dataset.eye=eye;
      const heading=el('th','',row);heading.scope='row';heading.textContent=eye;
      const values=['sphere','cylinder','axis','add','pd','height'].map(key=>{const cell=el('td','',row);cell.dataset.target=key;return cell;});
      return {row,heading,values};
    });
    const targetFoot=el('div','workspace-target-foot',refValues),targetFPD=el('span','workspace-target-fpd',targetFoot),targetUnits=el('span','workspace-target-units',targetFoot);
    const readerTabs=el('nav','workspace-reader-tabs',observation);readerTabs.dataset.localeIgnore='';readerTabs.setAttribute('aria-label',t('reader'));
    button(readerTabs,'observe','page','observation');button(readerTabs,'currentGuide','page','guide');button(readerTabs,'manual','page','manual');
    const guideTabs=el('nav','workspace-guide-tabs',observation);guideTabs.dataset.localeIgnore='';guideTabs.setAttribute('aria-label',t('currentGuide'));
    for(const [key,title] of [['coach','guideSteps'],['context','guidePanel']]){
      const tab=button(guideTabs,title,'guide-section',key);tab.id='workspace-guide-tab-'+key;tab.setAttribute('aria-controls','workspace-guide-'+key);
    }
    const leftPages=el('div','workspace-left-pages',observation);
    for(const key of ['observation','guide','manual']){
      const page=el('section','workspace-left-page',leftPages);page.dataset.readerPage=key;page.id='workspace-reader-'+key;page.tabIndex=-1;
      readerPages.set(key,page);
      const tab=readerTabs.querySelector('[data-value="'+key+'"]');tab.id='workspace-reader-tab-'+key;tab.setAttribute('aria-controls',page.id);page.setAttribute('aria-labelledby',tab.id);
    }
    const observationPage=readerPages.get('observation'),guidePage=readerPages.get('guide'),manualPage=readerPages.get('manual');
    const observationBar=el('div','workspace-observation-bar',observationPage);
    button(observationBar,'geometry','view','geometry');button(observationBar,'mechanism','view','mechanism');
    const pin=button(observationBar,'follow','pin'),expand=button(observationBar,'expand','open','preview');
    const viewport=el('div','workspace-viewport',observationPage);
    const geometry=move(q('.process-window'),viewport),mechanism=move(q('.manual-handling'),viewport);
    // One compact preview toolbar. The global status already carries eye and phase.
    move(geometry.querySelector('.guide-toggle'),geometry.querySelector('.view-switch'));
    const handlingSwitch=move(q('.handling-view-controls'),observationPage);
    const feedbackRegion=el('div','workspace-feedback-region',root);
    const guideBrief=el('div','workspace-guide-brief',feedbackRegion),briefTitle=el('strong','',guideBrief),brief=el('span','',guideBrief);
    guideBrief.dataset.localeIgnore='';
    const feedback=el('div','workspace-feedback',feedbackRegion);
    move($('machine-feedback'),feedback);move($('teaching-feedback'),feedback);
    const observeFoot=el('div','workspace-observation-foot',observationPage);
    button(observeFoot,'sectionLink','open','section');
    move(q('.machine-foot'),observeFoot);
    move($('motion-note'),observationPage);
    const machineColumn=move(q('.machine-column'),grid),machine=q('.machine');
    machineColumn.classList.add('workspace-operation');machineColumn.querySelector(':scope > .section-heading').hidden=true;
    const stationBody=el('div','workspace-station-body',machine);stationBody.id='workspace-station-body';
    const blockReminder=el('div','workspace-block-reminder',guideBrief);blockReminder.dataset.localeIgnore='';blockReminder.hidden=true;
    const blockReminderText=el('span','',blockReminder);label(blockReminderText,'blockReminder');
    button(blockReminder,'blockLink','station','block');
    const trace=el('section','workspace-station',stationBody),block=el('section','workspace-station',stationBody);
    stations.set('trace',trace);stations.set('block',block);
    const external=q('.external-station'),divider=external.querySelector('.station-rule');
    let node=divider.nextSibling;
    while(node){const next=node.nextSibling;block.append(node);node=next;}divider.remove();
    move(external,trace);
    const loadLink=button(trace,'loadLink','load-panel');loadLink.classList.add('workspace-load-link');loadLink.hidden=true;
    const console=move(q('.control-console'),stationBody);stations.set('edge',console);
    const inspection=el('section','workspace-station',stationBody);stations.set('inspect',inspection);
    move(q('.result-section'),inspection);
    const inspectLinks=el('div','workspace-inspection-links',inspection);
    for(const key of ['assessment','review','history','section'])button(inspectLinks,key,'open',key);
    const dialog=el('dialog','workspace-layer',document.body);dialog.id='workspace-layer';dialog.setAttribute('aria-labelledby','workspace-layer-title');
    const header=el('header','workspace-layer-header',dialog),heading=el('h2','',header);heading.id='workspace-layer-title';heading.dataset.localeIgnore='';
    heading.tabIndex=-1;const layerClose=button(header,'close','close-layer');layerClose.classList.add('dialog-close','afterimage-close');layerClose.title=t('close');
    const layerStatus=el('div','workspace-layer-status',dialog),layerStatusText=el('span','',layerStatus);layerStatusText.dataset.localeIgnore='';
    const stop=button(layerStatus,'stop','stop'),traceStop=button(layerStatus,'traceStop','trace-stop');
    const layerBody=el('div','workspace-layer-body',dialog);layerBody.tabIndex=0;layerBody.setAttribute('aria-labelledby','workspace-layer-title');
    function dockDemo(local=false){
      if(!local)delete dialog.dataset.demoOffset;
      else if(demoControls.parentElement!==dialog)dialog.dataset.demoOffset=root.style.getPropertyValue('--demo-bar-height')||'0px';
      if(demoControls.parentElement!==dialog)dialog.insertBefore(demoControls,layerBody);
      root.style.setProperty('--demo-bar-height',local?dialog.dataset.demoOffset||'0px':'0px');
    }
    function restoreDemo(){
      if(demoControls.parentElement===dialog)demoHome.after(demoControls);
      delete dialog.dataset.demoOffset;
      root.style.setProperty('--demo-bar-height',demoControls.getBoundingClientRect().height+'px');
    }
    function restoreFocus(node){
      if(closing){restoredFocus=node;return;}
      if(readerTransition&&readerTransition.page==='manual'&&manualPage.contains(node)&&['key-help','help-topic-title'].includes(node.id))readerTransition.target=node;
      const accessible=node?.isConnected&&node.getClientRects().length&&!node.closest('[hidden]')&&(!dialog.matches(':modal')||dialog.contains(node));
      (accessible?node:dialog.open?heading:root).focus({preventScroll:true});
    }
    function panel(key,nodes){
      const wrapper=el('section','workspace-layer-panel',layerBody);wrapper.dataset.panel=key;wrapper.hidden=true;
      for(const n of nodes)move(n,wrapper);
      panels.set(key,wrapper);return wrapper;
    }
    panel('order',[$('work-order')]);
    panel('preview',[]);
    panel('section',[$('section-panel')]);panel('assessment',[$('assessment-panel')]);
    // Presentation state only: live section rendering must not close explanations
    // or move a reader's focus/scroll position as the device advances.
    const sectionDetails=new Map();let sectionReading=null,sectionMobilePane=null,sectionFitFrame=0;
    function fitSectionFigures(){
      sectionFitFrame=0;
      if(!dialog.open||activePanel!=='section')return;
      dialog.style.removeProperty('--section-figure-height');dialog.style.removeProperty('--section-chart-height');
      // Reduce graphical whitespace only; text keeps its original size. Narrow
      // screens and expanded reading retain ordinary scrolling.
      if(dialog.clientWidth<600||$('section-content').querySelector('details[open]'))return;
      const figure=dialog.querySelector('.section-study-grid .section-screen>svg'),chart=dialog.querySelector('.section-chart svg');
      if(!figure||!chart)return;
      const excess=layerBody.scrollHeight-layerBody.clientHeight;
      if(excess<=1)return;
      const fh=figure.getBoundingClientRect().height,ch=chart.getBoundingClientRect().height;
      const room=Math.max(0,fh-120)+Math.max(0,ch-90);
      if(!room)return;
      const ratio=Math.min(1,(excess+2)/room);
      dialog.style.setProperty('--section-figure-height',(fh-Math.max(0,fh-120)*ratio)+'px');
      dialog.style.setProperty('--section-chart-height',(ch-Math.max(0,ch-90)*ratio)+'px');
    }
    function fitSection(){
      if(!dialog.open||activePanel!=='section')return;
      const top=machine.getBoundingClientRect().top;
      dialog.style.setProperty('--section-room',Math.max(160,innerHeight-Math.max(0,top)-8)+'px');
      if(!sectionFitFrame)sectionFitFrame=requestAnimationFrame(fitSectionFigures);
    }
    window.addEventListener('resize',fitSection);
    window.addEventListener('scroll',fitSection,{passive:true});
    $('section-content').addEventListener('toggle',fitSection,true);
    if(typeof ResizeObserver!=='undefined')new ResizeObserver(fitSection).observe(machine);
    function rememberSection(){
      const content=$('section-content');
      for(const d of content.querySelectorAll('details'))sectionDetails.set(d.dataset.sectionInfo||'evidence',d.open);
      if(activePanel==='section')sectionReading={scroll:layerBody.scrollTop,focus:document.activeElement.closest?.('details')?.dataset.sectionInfo};
    }
    function layoutSection(){
      const content=$('section-content');
      if(content.querySelector('.section-study-grid')){
        const notes=el('div','section-information',content);
        function fold(key,selector){
          const d=el('details','section-information-group',notes);d.dataset.sectionInfo=key;
          const s=el('summary','',d);s.dataset.localeIgnore='';s.dataset.sectionLabel=key;s.textContent=t(key);
          for(const n of content.querySelectorAll(selector))d.append(n);
        }
        fold('sectionReading','.section-location-direction,.section-axis-help,.section-values > p');
        fold('sectionModel','.section-evidence,.geometry-evidence,.auto-path-note');
      }
      for(const d of content.querySelectorAll('details'))d.open=sectionDetails.get(d.dataset.sectionInfo||'evidence')||false;
      fitSection();
      if(sectionReading){
        layerBody.scrollTop=sectionReading.scroll;
        if(sectionReading.focus)content.querySelector('[data-section-info="'+sectionReading.focus+'"] > summary')?.focus({preventScroll:true});
        sectionReading=null;
      }
    }
    panel('review',[$('review-panel')]);panel('history',[q('.history-section')]);
    panel('polishing',[$('polishing-study')]);panel('maintenance',[$('maintenance-study')]);
    panel('daily',[$('daily-care')]);panel('faults',[$('fault-reference')]);
    panel('bevel',[$('bevel-study')]);panel('size',[$('size-study')]);
    panel('traceError',[$('trace-error-settings')]);panel('calibration',[$('tracer-calibration')]);
    // Each explanation has one home. Switch visibility, never move or clone
    // live controls; the generic guide entry starts with the current panel.
    for(const [key,nodes] of [['context',[$('operation-guide'),$('lcd-model-note'),$('panel-mode-note'),q('.keyboard-note')]],['coach',[$('practice-coach'),q('.workflow-section')]]]){
      const section=el('section','workspace-guide-section',guidePage);section.dataset.guideSection=key;section.tabIndex=-1;
      section.id='workspace-guide-'+key;section.setAttribute('aria-labelledby','workspace-guide-tab-'+key);
      for(const n of nodes)move(n,section);
      readerSections.set(key,section);
    }
    move($('learning-panel'),manualPage);
    for(const key of ['section','assessment','review']){
      const notice=el('p','workspace-availability',panels.get(key));notice.dataset.localeIgnore='';
    }
    const tools=panel('tools',[]);
    const group=(host,title,items)=>{const section=el('section','workspace-tool-group',host);label(el('h3','',section),title);const list=el('div','workspace-tool-list',section);for(const key of items)button(list,key,'open',key);};
    group(tools,'trace',['traceError','calibration']);group(tools,'edge',['polishing','maintenance','size','bevel','daily','faults']);
    group(tools,'inspect',['section','assessment','review','history']);
    // The old columns have no remaining controls. Their content now has one home.
    q('.case-column').remove();
    const learningToggle=$('learning-toggle');learningToggle.hidden=true;
    root.dataset.station=station;
    const readerKey=page=>page==='manual'?'manual:'+(readerTopic||''):page==='guide'?'guide:'+guideSection:page;
    const readerAnchors=(node,selector='h3[id],h4[id],details')=>Array.from(node.querySelectorAll(selector)).filter(n=>n.getClientRects().length&&!n.closest('[hidden]'));
    function saveReaderPosition(page=leftPage){
      const node=readerPages.get(page);if(!node||node.hidden||!node.getClientRects().length)return;
      if(readerTransition?.key===readerKey(page))return;
      const bounds=node.getBoundingClientRect(),anchors=readerAnchors(node);
      const anchor=anchors.find(n=>n.getBoundingClientRect().bottom>bounds.top);
      readerPositions.set(readerKey(page),{scrollTop:node.scrollTop,anchor:anchor?.id||null,index:anchor?anchors.indexOf(anchor):-1,offset:anchor?anchor.getBoundingClientRect().top-bounds.top:0});
    }
    function restoreReaderPosition(page=leftPage,resetMissing=false,saved=readerPositions.get(readerKey(page))){
      const node=readerPages.get(page);if(!node)return;
      if(!saved){if(resetMissing)node.scrollTop=0;return;}
      node.scrollTop=Number(saved.scrollTop)||0;
      const anchors=readerAnchors(node);
      const anchor=saved.anchor?anchors.find(n=>n.id===saved.anchor):anchors[saved.index];
      if(anchor)node.scrollTop+=anchor.getBoundingClientRect().top-node.getBoundingClientRect().top-(Number(saved.offset)||0);
      else if(saved.anchor||saved.index>=0){
        const title=readerAnchors(node,'h3[id],h4[id],h3,h4')[0];
        if(title)node.scrollTop+=title.getBoundingClientRect().top-node.getBoundingClientRect().top;
        else node.scrollTop=0;
      }
    }
    function applyReaderTransition(transition){
      const page=readerPages.get(transition.page);
      if(readerTransition!==transition||readerKey(transition.page)!==transition.key||page.hidden||!page.getClientRects().length)return;
      if(transition.target?.isConnected&&page.contains(transition.target)){
        const item=transition.target.getBoundingClientRect(),bounds=page.getBoundingClientRect();
        page.scrollTop+=item.top-bounds.top;
      }else restoreReaderPosition(transition.page,true,transition.bookmark);
    }
    function targetReaderNode(node){
      if(!node?.getClientRects().length||!readerTransition||!readerPages.get(readerTransition.page)?.contains(node))return;
      readerTransition.target=node;applyReaderTransition(readerTransition);
    }
    function beginReaderTransition(page=leftPage){
      const key=readerKey(page);
      if(readerTransition?.key===key)return;
      const saved=readerPositions.get(key),transition={page,key,bookmark:saved?{...saved}:null,target:null};
      readerTransition=transition;
      // Focus, translation and DOM replacement may all emit programmatic scroll
      // events. Keep the destination bookmark immutable until layout has settled.
      requestAnimationFrame(()=>{
        if(readerTransition!==transition)return;
        applyReaderTransition(transition);
        requestAnimationFrame(()=>{
          if(readerTransition!==transition)return;
          applyReaderTransition(transition);readerTransition=null;saveReaderPosition(page);
        });
      });
    }
    function claimReaderScroll(page){
      if(readerTransition?.page!==page)return;
      applyReaderTransition(readerTransition);readerTransition=null;
    }
    function paintReader(){
      root.dataset.leftPage=leftPage;root.dataset.guideSection=guideSection;root.dataset.readingMode=readingMode;root.dataset.mobilePane=mobilePane;
      for(const [key,page] of readerPages)page.hidden=key!==leftPage;
      for(const [key,section] of readerSections)section.hidden=key!==guideSection;
      guideTabs.hidden=leftPage!=='guide';
      for(const b of guideTabs.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.value===guideSection));
      for(const b of readerTabs.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.value===leftPage));
      for(const b of mobileNav.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.value===mobilePane));
    }
    function followTopic(id){
      if(readingMode!=='follow'||!id||last?.demoActive||readerTopic===id)return false;
      saveReaderPosition('manual');readerTopic=id;callbacks.topic?.(id);return true;
    }
    function topicSelected(id,{manual=true,reveal=false}={}){
      if(!id)return;
      const changed=readerTopic!==id;
      if(changed){saveReaderPosition('manual');readerTopic=id;beginReaderTransition('manual');}
      if(manual)readingMode='manual';
      paintReader();
      if(reveal)open('library');
    }
    function choosePage(next,changeReadingMode=true,nextGuideSection='context'){
      if(!readerPages.has(next))return false;
      const section=readerSections.has(nextGuideSection)?nextGuideSection:'context';
      if(next!==leftPage||(next==='guide'&&section!==guideSection))saveReaderPosition();
      if(next==='guide')guideSection=section;
      leftPage=next;mobilePane='reference';
      if(changeReadingMode&&next!=='observation')readingMode=next==='guide'?'follow':'manual';
      if(leftPage!=='observation')beginReaderTransition(leftPage);
      paintReader();
      if(readerTransition?.page===leftPage)applyReaderTransition(readerTransition);
      else restoreReaderPosition(leftPage,leftPage!=='observation');
      if(readingMode==='follow')followTopic(last?.currentTopic);
      callbacks.refresh();LAB.localeView?.refresh();
      return true;
    }
    function chooseMobilePane(next){
      if(!['reference','operation'].includes(next))return;
      if(next==='operation')saveReaderPosition();
      mobilePane=next;paintReader();
      if(next==='reference'){beginReaderTransition();applyReaderTransition(readerTransition);}
      callbacks.refresh();
    }
    function openReader(key,trigger){
      const destination=key==='library'?'manual':'guide';
      if(machineColumn.contains(trigger))readerReturnFocus=trigger;
      if(dialog.open){
        pendingOpen={key,trigger};restoredFocus=readerSections.get(key)||readerPages.get(destination);close();
        if(!closing&&!dialog.open){pendingOpen=null;return openReader(key,trigger);}
        return true;
      }
      choosePage(destination,true,key);
      return true;
    }
    function returnToOperation(){
      const active=stations.get(station);
      const target=readerReturnFocus?.isConnected?readerReturnFocus:active.querySelector('.original-keyboard button:not([disabled])')||active.querySelector('button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex="0"]')||nav.querySelector('[data-value="'+station+'"]');
      reveal(target);chooseMobilePane('operation');restoreFocus(target);
    }
    for(const [key,page] of readerPages){
      page.addEventListener('scroll',()=>saveReaderPosition(key),{passive:true});
      page.addEventListener('wheel',()=>claimReaderScroll(key),{passive:true});
      page.addEventListener('touchstart',()=>claimReaderScroll(key),{passive:true});
      page.addEventListener('pointerdown',event=>{if(event.target===page)claimReaderScroll(key);},{passive:true});
      page.addEventListener('keydown',event=>{
        if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(event.key)&&!event.target.closest('input,select,textarea,button,a,summary'))claimReaderScroll(key);
      });
    }
    function restorePreview(){
      if(!expanded)return;
      expanded.marker.replaceWith(expanded.node);
      if(expanded.viewportStyle===null)viewport.removeAttribute('style');else viewport.setAttribute('style',expanded.viewportStyle);
      expanded=null;
    }
    function paintViews(){
      geometry.hidden=view!=='geometry';mechanism.hidden=view!=='mechanism';
      handlingSwitch.hidden=view!=='mechanism';
      for(const b of observationBar.querySelectorAll('[data-workspace-action="view"]'))b.setAttribute('aria-pressed',String(b.dataset.value===view));
      label(pin,pinned?'pin':'follow');pin.setAttribute('aria-pressed',String(pinned));
    }
    function chooseView(next,camera=null){
      if(!['geometry','mechanism'].includes(next))return;
      view=next;if(view==='mechanism')mechanismMode=camera||(station==='trace'?'tracer':'machine');
      paintViews();callbacks.view(view==='mechanism'?mechanismMode:null);
    }
    function chooseStation(next){
      if(!stations.has(next))return;
      const changed=station!==next;
      stationPositions.set(station,stationBody.scrollTop);
      if(changed)readerReturnFocus=null;
      station=next;root.dataset.station=next;
      for(const [key,n] of stations)n.hidden=key!==next;
      for(const b of nav.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.value===next));
      // Pinning protects a camera from background updates. An explicit move to
      // another station is a new request and must not retain the old machine.
      if(changed||!pinned){lastPhase=last?.observationKey;chooseView(next==='trace'||next==='edge'?'mechanism':'geometry');}
      callbacks.refresh();
      LAB.localeView?.refresh();
      stationBody.scrollTop=stationPositions.get(next)||0;
    }
    function rememberVisit(){
      if(!activePanel)return;
      positions.set(activePanel,layerBody.scrollTop);
      if(activeVisit)visits.set(activeVisit,{scroll:layerBody.scrollTop,focus:dialog.contains(document.activeElement)?document.activeElement:null});
      // Old browser entries can still reopen by panel when their focus record expires.
      if(visits.size>256)visits.delete(visits.keys().next().value);
    }
    function open(key,trigger=document.activeElement,recordHistory=true,entry=null){
      if(['teach','coach','context','library'].includes(key)){
        if(closing){pendingOpen={key,trigger};return true;}
        return openReader(key,trigger);
      }
      if(!panels.has(key))return false;
      if(closing){pendingOpen={key,trigger};return true;}pendingReturn=null;rememberVisit();restorePreview();
      if(recordHistory&&(!dialog.open||activePanel!==key)){
        if(!dialog.open){origin=entry||{page:document.body.dataset.appPage,x:scrollX,y:scrollY};layerDepth=0;returnFocus=trigger;}
        layerDepth++;activeVisit=crypto.randomUUID();
        const state={...window.history.state,workspaceLayer:key,workspaceDepth:layerDepth,workspaceVisit:activeVisit,workspaceOrigin:origin};
        // Coming from another page already added #main; use that entry rather
        // than leaving an extra workbench stop between the tools and its origin.
        window.history[entry?'replaceState':'pushState'](state,'',window.location.href);
      }else if(!recordHistory){
        const state=window.history.state||{};
        layerDepth=Number.isInteger(state.workspaceDepth)&&state.workspaceDepth>0?state.workspaceDepth:1;
        activeVisit=state.workspaceVisit||null;origin=state.workspaceOrigin||origin;
      }
      const local=key==='section';
      if(dialog.open&&dialog.classList.contains('workspace-section-layer')!==local)dialog.close();
      dialog.classList.toggle('workspace-section-layer',local);
      if(local){
        if(sectionMobilePane===null)sectionMobilePane=mobilePane;
        chooseMobilePane('operation');
        if(dialog.parentElement!==machine)machine.append(dialog);
        dockDemo(true);document.body.classList.remove('workspace-layer-open');
        if(!dialog.open)dialog.show();
      }else{
        if(dialog.parentElement!==document.body)document.body.append(dialog);
        dockDemo();document.body.classList.add('workspace-layer-open');
        if(!dialog.open)dialog.showModal();
      }
      activePanel=key;dialog.dataset.panel=key;heading.textContent=t(key==='preview'?'expand':key);
      for(const [id,p] of panels)p.hidden=id!==key;
      const p=panels.get(key);
      if(key==='preview'){
        const n=view==='geometry'?geometry:mechanism,marker=document.createComment('workspace preview home');
        const viewportStyle=viewport.getAttribute('style'),height=viewport.getBoundingClientRect().height;
        viewport.style.height=height+'px';viewport.style.minHeight=height+'px';viewport.style.flex='none';
        n.before(marker);expanded={node:n,marker,viewportStyle};p.append(n);
      }
      if(recordHistory)for(const d of p.querySelectorAll(':scope > details'))d.open=true;
      callbacks.refresh();LAB.localeView?.refresh();
      fitSection();
      const previous=!recordHistory&&visits.get(activeVisit);
      layerBody.scrollTop=previous?.scroll??positions.get(key)??0;
      (previous?.focus?.isConnected&&panels.get(key).contains(previous.focus)?previous.focus:heading).focus({preventScroll:true});
      return true;
    }
    function dismiss(restoreFocus=true){
      closing=false;if(!dialog.open)return;
      rememberVisit();restorePreview();activePanel=null;activeVisit=null;layerDepth=0;
      dialog.close();restoreDemo();document.body.classList.remove('workspace-layer-open');
      if(sectionMobilePane!==null){chooseMobilePane(sectionMobilePane);sectionMobilePane=null;}
      if(last)update(last);
      if(restoreFocus){pendingReturn={target:restoredFocus||returnFocus,from:origin};restoreOrigin();}
    }
    function restoreOrigin(){
      const pending=pendingReturn;if(!pending)return;
      requestAnimationFrame(()=>{
        const {target,from}=pending;
        if(pendingReturn===pending&&!dialog.open&&!document.querySelector('dialog[open]')&&location.hash==='#'+(from?.page||'main')){
          if(target?.isConnected&&target.getClientRects().length)target.focus({preventScroll:true});
          if(from)window.scrollTo({left:from.x,top:from.y,behavior:'instant'});
        }
      });
    }
    function close(){
      if(closing||!dialog.open)return;
      if(window.history.state?.workspaceLayer){closing=true;closeToMain=true;window.history.go(-Math.max(1,layerDepth));}
      else dismiss();
    }
    function back(){
      if(closing||!dialog.open)return;
      if(window.history.state?.workspaceLayer){closing=true;window.history.back();}
      else dismiss();
    }
    function reveal(node){
      if(!node)return false;
      if(observeFoot.contains(node)||node===$('motion-note')){
        if(dialog.open){returnFocus=node;close();}
        choosePage('observation',false);chooseMobilePane('reference');return true;
      }
      // Explicit destinations (keyboard help, demonstrations) can live in a
      // collapsed group. Open only their ancestors, retaining other choices.
      for(let parent=node.parentElement;parent;parent=parent.parentElement){
        if(parent.tagName==='DETAILS'&&!parent.querySelector(':scope > summary')?.contains(node))parent.open=true;
      }
      for(const [key,page] of readerPages)if(page.contains(node)&&key!=='observation'){
        open(key==='manual'?'library':readerSections.get('context')?.contains(node)?'context':'coach');
        if(key==='guide'){
          if(pendingOpen)pendingOpen.readerTarget=node;
          else targetReaderNode(node);
        }
        return true;
      }
      if(node.getClientRects().length&&!document.querySelector('dialog[open]'))return true;
      if(geometry.contains(node)||mechanism.contains(node)){
        if(dialog.open&&activePanel!=='preview'){returnFocus=expand;close();}
        choosePage('observation',false);
        // A link to a specific scene also selects its device, even when the
        // operation controls remain on another station (for example calibration).
        const camera=node.closest('.tracing-scene,.tracer-calibration-scene,.tracing-notes')?'tracer':node.closest('.handling-viewport > svg')?'machine':null;
        chooseView(geometry.contains(node)?'geometry':'mechanism',camera);
        // Closing a modal is asynchronous. Honour this explicit destination
        // when dismiss() projects the same state; follow the next state change.
        lastPhase=last?.observationKey;return true;
      }
      for(const [key,p] of panels)if(p.contains(node)){open(key);return true;}
      for(const [key,p] of stations)if(p.contains(node)){if(dialog.open){returnFocus=node;close();}if(station!==key)chooseStation(key);chooseMobilePane('operation');return true;}
      return false;
    }
    function update(snapshot){
      last=snapshot;
      paintFlow(snapshot);
      if(!readerTopic&&snapshot.topic)readerTopic=snapshot.topic;
      if(!snapshot.demoActive)followTopic(snapshot.currentTopic);
      const text=LAB.locale.englishCase(snapshot.liveText)+'  /  '+t(snapshot.dirty?'dirty':'saved');
      if(statusText.textContent!==text)statusText.textContent=text;
      const layerText=t('status')+' · '+text;
      if(layerStatusText.textContent!==layerText)layerStatusText.textContent=layerText;
      const traceStopLabel=snapshot.calibrating?'calibrationStop':'traceStop';
      if(localNodes.get(traceStop)!==traceStopLabel){label(traceStop,traceStopLabel);label(liveTraceStop,traceStopLabel);}
      stop.disabled=!snapshot.stoppable||snapshot.blocked;traceStop.disabled=!snapshot.tracing||snapshot.blocked;
      liveStop.hidden=!snapshot.stoppable;liveStop.disabled=stop.disabled;
      liveTraceStop.hidden=!snapshot.tracing;liveTraceStop.disabled=traceStop.disabled;
      attention.hidden=snapshot.phase!=='awaiting';
      const title=snapshot.custom?(snapshot.answersHidden?LAB.locale.displayText('工单')+' '+snapshot.caseNumber:snapshot.authoredTitle?LAB.locale.displayText(snapshot.title):snapshot.title):LAB.locale.workorderTitle(snapshot.title,snapshot.caseId,snapshot.answersHidden);
      if(refTitle.textContent!==title)refTitle.textContent=title;
      const r=snapshot.targets;
      targetCaption.textContent=t('rxTargets');targetHeaders[0].textContent=t('rxEye');targetHeaders[6].textContent=r.heightCode;
      [t('rxEye'),t('rxSphere'),t('rxCylinder'),t('rxAxis'),t('rxAdd'),LAB.locale.displayText('单眼 PD'),LAB.locale.displayText(r.heightLabel)].forEach((name,i)=>{targetHeaders[i].title=name;targetHeaders[i].setAttribute('aria-label',name);});
      r.eyes.forEach((eye,i)=>{
        const {row,heading,values}=targetRows[i];row.classList.toggle('is-current-eye',snapshot.eye===eye.eye);
        heading.title=LAB.locale.displayText(eye.eye==='R'?'右眼':'左眼');heading.setAttribute('aria-label',heading.title);
        ['sphere','cylinder','axis','add','pd','height'].forEach((key,j)=>{if(values[j].textContent!==eye[key])values[j].textContent=eye[key];});
      });
      targetFPD.textContent='FPD '+r.fpd+' '+LAB.locale.displayText('mm');targetFPD.title=LAB.locale.displayText('FPD');targetUnits.textContent=t('rxUnits');
      refValues.title=t('reference');
      guideBrief.hidden=snapshot.practiceMode==='independent';
      const titleText=snapshot.practiceMode==='guided'?t('nextStep')+' · '+LAB.locale.displayText(snapshot.guideTitle):t('exploreStep');
      if(briefTitle.textContent!==titleText)briefTitle.textContent=titleText;
      const instruction=snapshot.practiceMode==='guided'?LAB.locale.displayText(snapshot.instruction):t('exploreHint');
      if(brief.textContent!==instruction)brief.textContent=instruction;
      // The tracer note and teaching feedback project the same feedback.text.
      // Use that source contract, not partially translated DOM text; the normal
      // machine note describes its mechanism and must remain visible.
      const tracerScene=mechanism.querySelector('.tracing-scene');
      mechanism.dataset.duplicateNote=String(snapshot.feedbackIsTeaching&&!!tracerScene&&!tracerScene.hidden);
      for(const key of ['section','assessment','review']){
        const p=panels.get(key),content=p.firstElementChild,notice=p.querySelector('.workspace-availability');
        notice.hidden=!content.hidden;notice.textContent=snapshot.answersHidden?t('locked'):t('empty');
      }
      if(!pinned&&!activePanel&&lastPhase!==snapshot.observationKey){
        if(station==='edge')chooseView(snapshot.preferredView);
        lastPhase=snapshot.observationKey;
      }
    }
    function paintFlow(snapshot){
      const flow=snapshot.flow;if(!flow)return;
      const guided=snapshot.practiceMode!=='independent';
      // Viewing the edger to load/check data does not complete the blocking step.
      // Derive this reminder from the same per-eye readiness as the progress bar.
      blockReminder.hidden=!(guided&&station==='edge'&&flow.step==='block'&&flow.traceReady&&!flow.blockReady);
      const activeCount=guided?(flow.reviewed?4:['trace','block','edge','inspect'].indexOf(flow.step)+1):0;
      if(flowTrack.dataset.activeCount!==String(activeCount)){
        flowTrack.dataset.activeCount=String(activeCount);flowExtent.setAttribute('width',String(activeCount*100));
      }
      const completed={trace:flow.traceReady,block:flow.blockReady,edge:flow.edgeReady,inspect:flow.reviewed};
      for(const [key,item] of flowNodes){
        const current=guided&&key===flow.step&&!flow.reviewed;
        const done=guided&&!!completed[key]&&!current;
        const state=current?'current':done?'done':'pending';
        const statusKey=current?(flow.needsLoad?'stepLoad':'stepCurrent'):done?(key==='inspect'?'stepRecorded':'stepDone'):'stepLater';
        if(item.button.dataset.progress!==state)item.button.dataset.progress=state;
        const active=String(item.index<activeCount);if(item.button.dataset.active!==active)item.button.dataset.active=active;
        if(current&&item.button.getAttribute('aria-current')!=='step')item.button.setAttribute('aria-current','step');
        else if(!current&&item.button.hasAttribute('aria-current'))item.button.removeAttribute('aria-current');
        const text=guided?t(statusKey):'';
        if(item.status.textContent!==text)item.status.textContent=text;
        const name=(item.index+1)+'. '+t(key)+(text?' · '+text:'');
        if(item.button.getAttribute('aria-label')!==name)item.button.setAttribute('aria-label',name);
      }
      loadLink.hidden=!guided||!flow.needsLoad;
    }
    for(const type of ['pointerdown','keydown'])document.addEventListener(type,()=>{pendingReturn=null;},true);
    document.addEventListener('click',event=>{
      if(event.target.closest('.workspace-viewport svg')&&!event.target.closest('[data-action]')){open('preview',expand);return;}
      const b=event.target.closest('[data-workspace-action]');if(!b||b.disabled)return;
      const action=b.dataset.workspaceAction,value=b.dataset.value;
      if(action==='station'){
        const returning=station===value&&leftPage!=='observation';
        if(dialog.open){returnFocus=nav.querySelector('[data-value="'+value+'"]');close();}
        chooseStation(value);
        if(returning)returnToOperation();else chooseMobilePane('operation');
        if(b.closest('.workspace-block-reminder'))nav.querySelector('[data-value="'+value+'"]').focus({preventScroll:true});
      }
      else if(action==='load-panel'){
        chooseStation('edge');chooseMobilePane('operation');
        q('.original-keyboard [data-action="load"]').focus({preventScroll:true});
      }
      else if(action==='page')choosePage(value);
      else if(action==='guide-section')choosePage('guide',true,value);
      else if(action==='mobile-pane'){if(value==='operation')returnToOperation();else chooseMobilePane(value);}
      else if(action==='view'){pinned=true;chooseView(value);}
      else if(action==='pin'){pinned=!pinned;chooseStation(station);}
      else if(action==='open'){
        const entry=b===allTools&&document.body.dataset.appPage!=='main'?{page:document.body.dataset.appPage,x:scrollX,y:scrollY}:null;
        if(entry&&callbacks.navigate('main')===false)return;
        if(value==='section'&&dialog.open&&activePanel==='section')back();else open(value,b,true,entry);
      }
      else if(action==='close-layer')close();
      else if(action==='settings')q('[data-action="settings"]').click();
      else if(action==='stop'||action==='trace-stop')callbacks.stop(action);
    });
    dialog.addEventListener('cancel',event=>{event.preventDefault();back();});
    dialog.addEventListener('keydown',event=>{
      if(event.key!=='Escape'||event.defaultPrevented||event.target.closest('dialog')!==dialog)return;
      // Handle the key before native dialog dismissal: repeated Esc presses can
      // produce a non-cancelable native cancel event without a new activation.
      event.preventDefault();if(!event.repeat)back();
    });
    dialog.addEventListener('contextmenu',event=>{
      if(event.defaultPrevented||event.target.closest('dialog')!==dialog||event.target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"])'))return;
      event.preventDefault();back();
    });
    document.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&!event.repeat&&!event.defaultPrevented&&dialog.open&&activePanel==='section'&&!document.querySelector('dialog:modal')){event.preventDefault();back();return;}
      if(event.key!=='Escape'||event.repeat||event.defaultPrevented||document.querySelector('dialog[open]')||leftPage==='observation'||!observation.contains(event.target))return;
      event.preventDefault();returnToOperation();
    });
    // Native focus may leave a wide key partly clipped after a zoom/reflow.
    // Scroll only the keypad, preserving the workstation and reading position.
    document.addEventListener('focusin',event=>{
      const key=event.target.closest?.('.original-keyboard button'),scroller=key?.closest('.keyboard-scroll');
      if(!scroller)return;
      const item=key.getBoundingClientRect(),bounds=scroller.getBoundingClientRect();
      if(item.right>bounds.right)scroller.scrollLeft+=item.right-bounds.right;
      else if(item.left<bounds.left)scroller.scrollLeft-=bounds.left-item.left;
    });
    window.addEventListener('popstate',()=>{
      const key=window.history.state?.workspaceLayer,goMain=closeToMain;
      closing=false;closeToMain=false;
      const pending=pendingOpen;pendingOpen=null;
      if(!key){
        dismiss();if((goMain||pending)&&location.hash!=='#main')callbacks.navigate('main');
        if(pending&&location.hash==='#main')open(pending.key,pending.trigger);
        if(restoredFocus){const target=restoredFocus;restoredFocus=null;restoreFocus(target);}
        if(pending?.readerTarget&&location.hash==='#main')targetReaderNode(pending.readerTarget);
      }else if(panels.has(key)||['teach','coach','context','library'].includes(key)){
        // Forward navigation also accepts former reading-layer destinations.
        open(key,document.activeElement,false);
        if(pending)open(pending.key,pending.trigger);
      }
    });
    LAB.locale.subscribe(()=>{
      beginReaderTransition();
      for(const [node,key] of localNodes)node.textContent=t(key);layerClose.title=t('close');
      for(const node of $('section-content').querySelectorAll('[data-section-label]'))node.textContent=t(node.dataset.sectionLabel);
      nav.setAttribute('aria-label',t('workflow'));
      readerTabs.setAttribute('aria-label',t('reader'));guideTabs.setAttribute('aria-label',t('currentGuide'));mobileNav.setAttribute('aria-label',t('reader'));paintReader();
      if(activePanel)heading.textContent=t(activePanel==='preview'?'expand':activePanel);
      if(last)update(last);
    });
    for(const [key,n] of stations)n.hidden=key!==station;
    for(const b of nav.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.value===station));
    layoutSection();paintViews();paintReader();
    return Object.freeze({update,open,close,reveal,chooseStation,restoreFocus,topicSelected,followTopic,returnToOperation,rememberSection,layoutSection,
      currentStation(){return station;},
      // Direct physical actions identify the machine the user is manipulating.
      // Ordinary concurrent starts retain another pinned device; ticks never
      // call this entry point or override a later camera choice.
      operationStarted(mode,observationKey,{manualMotion=false}={}){
        if(!manualMotion&&view==='mechanism'&&pinned&&mechanismMode!==mode)return;
        lastPhase=observationKey;view='mechanism';mechanismMode=mode;
        paintViews();callbacks.view(mode);
      },
      manualView(mode){pinned=true;view='mechanism';mechanismMode=mode;paintViews();callbacks.view(mode);},
      projectionMode(fallback){return view==='mechanism'?mechanismMode:fallback;},
      restore(saved){
        if(!saved)return;
        readerTransition=null;
        station=saved.station;view=saved.view;pinned=saved.pinned;mechanismMode=saved.mechanismMode||'machine';root.dataset.station=station;
        for(const [key,n] of stations)n.hidden=key!==station;
        for(const b of nav.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.value===station));
        saveReaderPosition();
        leftPage=readerPages.has(saved.leftPage)?saved.leftPage:'observation';
        guideSection=readerSections.has(saved.guideSection)?saved.guideSection:'context';
        readingMode=saved.readingMode==='manual'?'manual':'follow';readerTopic=saved.readerTopic||null;
        readerReturnFocus=saved.readerReturnFocus?.isConnected&&machineColumn.contains(saved.readerReturnFocus)?saved.readerReturnFocus:null;
        mobilePane=saved.mobilePane==='operation'?'operation':'reference';
        readerPositions.clear();for(const [key,value] of Object.entries(saved.readerPositions||{}))readerPositions.set(key,value);
        paintReader();if(readerTopic)callbacks.topic?.(readerTopic);beginReaderTransition();applyReaderTransition(readerTransition);
        paintViews();if(saved.layer)open(saved.layer);else if(dialog.open)close();
        callbacks.refresh();LAB.localeView?.refresh();
      },
      route(page){
        if(page!=='main'){readerTransition=null;pendingOpen=null;dismiss(false);}
        // Both popstate and hashchange project the page and focus its root.
        // Restore the entry focus/scroll after each projection, until new input.
        if(pendingReturn&&page===(pendingReturn.from?.page||'main'))restoreOrigin();
        else pendingReturn=null;
      },
      visible(id){return !!$(id)?.getClientRects().length;},
      // DOM references belong only to the temporary demo UI snapshot, never a session export.
      status(){saveReaderPosition();return {station,view,pinned,mechanismMode,layer:activePanel,leftPage,guideSection,readingMode,readerTopic,readerPositions:Object.fromEntries(readerPositions),mobilePane,readerReturnFocus};}
    });
  }
  LAB.workspace=Object.freeze({create});
})();

/* @audit
 * AUDIT:MODULE-APP｜瀏覽器入口、介面與動畫
 * 維護來源：source/src/app.js；單檔 HTML 由 build.py 產生，應在來源修改後重新構建。
 * 最後載入；依賴前述 LAB 模組。審計路徑：HTML data-action → activate → send → session.dispatch → engine.dispatch → render。
 * 導覽：搜尋 AUDIT:APP-；各區可用 VS Code 的 region 摺疊。
 * 註解標籤：[手冊]=文件明定行為；[近似]=軟體教學約定；[契約]=資料和函式責任。
 */
(function () {
  'use strict';
  // #region AUDIT:APP-01 控制器、介面偏好與資料快取
  /* @audit
   * controller/state 是設備資料；viewMode、topic、動畫速度等是介面偏好，不應寫入加工真值。
   */
  const D = LAB.data, E = LAB.engine, S = LAB.session;
  let controller = S.create(D.cases[0].id,'guided','PLB-2R'), state = controller.state;
  let topic = 'workflow', speed = 1, lastTime = 0, lastDraw = 0;
  // Reading context is a UI preference, never a second device state. The key
  // expires action-specific references when the actual operation changes.
  let operationTopic = null, operationTopicKey = '';
  let learningCollapsed = false;
  let workspaceUI = null;
  let applicationPage='boot-page', booting=true, revision=0, replacementGuard=null, replacementNotice=null, transitionLocked=false, replacementActive=false;
  let demo = null, demoBackup = null, demoTimer = null, sessionGeneration = 0;
  let viewMode = 'setup', frameId = null, renderedCase = null, renderedTopic = null, renderedResult = null, renderedRun = null;
  const detailStates = new Map();
  const authoredWorkorders=new WeakMap();
  function authoredWorkorder(c){
    if(!c.custom)return true;
    if(!authoredWorkorders.has(c)){
      const spec=JSON.stringify(c.customWorkorderSpec);
      authoredWorkorders.set(c,['circle','square'].some(kind=>spec===JSON.stringify(LAB.workorders.validate(LAB.polishing.standard(kind)))));
    }
    return authoredWorkorders.get(c);
  }
  // Compare canonical render input, not the localized DOM output.
  const authoredHTML=new WeakMap();
  function renderHTML(node,html){if(authoredHTML.get(node)!==html){authoredHTML.set(node,html);node.innerHTML=html;}}
  const motionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let reducedMotion = !!motionQuery?.matches;
  let guides = false, stageGeometry = null, stageTransform = null, panelHelpMode = false, renderedScreen = null;
  const lcdView=LAB.lcdView.create({readState:()=>state,readModel:()=>currentMachining(),readFixture:()=>fixtureFor(),engine:E});
  let hold = null;
  let dirty = false, diagramExperiment = null, diagramControlsKey = null, diagramKey = null, comparisonKey = null, renderedReviewKey = null;
  let inspectionRunId=null;
  const inspectionRun=()=>comparableRuns().find(run=>run.runId===inspectionRunId)||null;
  const inspectionModel=()=>{const run=inspectionRun();return run?run.result.machining:currentMachining(true);};
  const inspectionIndex=model=>inspectionRun()?model?.thinIndex||0:sectionIndex(model);
  function renderInspectionSelectors(){
    const runs=comparableRuns();if(inspectionRunId&&!runs.some(r=>r.runId===inspectionRunId))inspectionRunId=null;
    for(const id of ['section','assessment']){
      let label=$(id+'-record-selector');
      if(!label){label=document.createElement('label');label.id=id+'-record-selector';label.className='tool-record-selector';label.innerHTML='<span>查看的数据</span><select aria-label="查看的数据"></select>';
        $(id+'-content').before(label);label.querySelector('select').addEventListener('change',event=>{inspectionRunId=event.target.value||null;sectionOwner='';sectionObservation=null;renderedAssessmentRun=null;render();LAB.localeView?.refresh();});}
      const select=label.querySelector('select'),options='<option value="">'+(id==='section'?'跟随工作台当前视图':'本眼最近完成记录')+'</option>'+runs.map(r=>'<option value="'+esc(r.runId)+'">'+esc(r.runId)+' · '+esc(r.workpieceId)+'</option>').join('');
      renderHTML(select,options);select.value=inspectionRunId||'';label.hidden=answersHidden();
    }
  }
  let localTeachingFeedback = false;
  let guideLastFeedback = null;
  let diagramControlRevision = 0;
  const diagramLab={base:null,source:null,mode:'single',changes:[],undo:[],records:[],scan:null,note:'',baselineId:0,recordId:0,study:null};
  let diagramScanKey='',diagramRecordKey='',diagramViewState=null,diagramViewOptions=null,diagramBaselineSerial=0;
  let pendingLegacyText = null;
  const practiceMode = () => state.practiceMode || 'guided';
  const reviewed = run => !!run && (state.reviewedRunIds || []).includes(run.runId);
  const currentRunReviewed = () => reviewed(finishedRun()) && finishedRun().workpieceId === state.workpieces?.[state.eye]?.id && !['running','stopped','awaiting'].includes(state.phase);
  const answersHidden = () => practiceMode() === 'independent' && !currentRunReviewed();
  const modeNames = {
    guided:'引导练习',independent:'独立练习',explore:'自由探索'
  };
  const heldClicks = new WeakSet();
  const $ = id => document.getElementById(id);
  // 配色是本机阅读偏好，独立于加工状态与练习存档；本地存储不可用时仍可切换。
  const themeRoot=document.documentElement||document.querySelector('html');
  const themeButtons=Array.from(document.querySelectorAll('[data-theme-choice]'));
  let themePreferencePending=false;
  const preferenceStorage=()=>globalThis.AfterimagePreferences?.storage||globalThis.AfterimageNative?.preferences||localStorage;
  function setTheme(value,persist=false){
    const theme=['warm','graphite','black'].includes(value)?value:'black';
    themeRoot.setAttribute('data-theme',theme);
    themeButtons.forEach(button=>button.setAttribute('aria-pressed',String(button.getAttribute('data-theme-choice')===theme)));
    if(persist)try{
      preferenceStorage().setItem('le9000-color-study',theme);
      themePreferencePending=false;
    }
    catch(_){
      /* file:// 或隐私设置可能禁止存储。 */
      themePreferencePending=true;
    }
  }
  let savedTheme='black';
  try{
    savedTheme=preferenceStorage().getItem('le9000-color-study')||'black';
  }
  catch(_){
  }
  setTheme(savedTheme);
  themeButtons.forEach(button=>button.addEventListener('click',()=>setTheme(button.getAttribute('data-theme-choice'),true)));
  // The independent Optical Lab shares this presentation preference. Read the
  // current value (not an older event payload), including browser-back restores.
  function syncThemePreference(){
    if(themePreferencePending)return;
    try{const value=preferenceStorage().getItem('le9000-color-study'),theme=['warm','graphite','black'].includes(value)?value:'black';if(themeRoot.getAttribute('data-theme')!==theme)setTheme(theme);}catch(_){}
  }
  window.addEventListener('storage',event=>{if(event.key===null||event.key==='le9000-color-study')syncThemePreference();});
  window.addEventListener('pageshow',syncThemePreference);
  window.addEventListener('focus',syncThemePreference);
  const handlingView = LAB.handlingView.create($('handling-display'));
  const tracingView=LAB.tracingView.create($('handling-display'));
  const calibrationView=LAB.tracerCalibration.createView($('handling-display'));
  let handlingMode='machine',tracerPreview=false,traceElapsed=0;
  const polishingStudy=LAB.polishingStudy.create($('polishing-study'),event=>send(event));
  const maintenanceStudy=LAB.maintenanceStudy.create($('maintenance-study'),event=>send(event));
  $('fault-maintenance').addEventListener('click',()=>{workspaceUI.open('maintenance');$('maintenance-study').open=true;$('service-panel').open=true;$('service-panel').querySelector('details').open=true;$('service-panel').scrollIntoView({block:'start'});});
  // These are views of the existing device controls, never another controller.
  // Entering a different maintenance transaction must not confirm the old one.
  const toolScreens=['SIZE_ADJUST','BEVEL_ADJUST','AXIS_ADJUST','PD_ADJUST','SFB_SETTINGS','DRESSING'];
  const toolControlViews=['size','bevel','maintenance'].map(name=>{
    const root=$(name+'-study'),bar=document.createElement('div');
    bar.className='tool-device-controls';
    const screens=name==='size'?['SIZE_ADJUST']:name==='bevel'?['BEVEL_ADJUST']:['AXIS_ADJUST','PD_ADJUST','SFB_SETTINGS','DRESSING'];
    bar.innerHTML='<label>设备维护项目<select data-tool-screen>'+screens.map(id=>'<option value="'+id+'">'+E.menuItems.find(x=>x.id===id).label+'</option>').join('')+'</select></label><div class="comparison-selects"><button type="button" data-tool-command="enter">进入校准／维护</button><button type="button" data-tool-command="previous" aria-label="上一参数">↑</button><button type="button" data-tool-command="next" aria-label="下一参数">↓</button><button type="button" data-tool-command="minus" aria-label="减小数值">−</button><button type="button" data-tool-command="plus" aria-label="增大数值">＋</button><button type="button" data-tool-command="save">保留并返回 MENU</button></div><p data-tool-reading role="status"></p><div data-tool-dressing class="comparison-selects" hidden><button type="button" data-tool-command="start">START</button><button type="button" data-tool-command="stop">STOP</button><button type="button" data-tool-command="sfb">SFB</button><button type="button" data-tool-command="retouch">RETOUCH</button></div>';
    root.querySelector('summary').after(bar);
    if(name==='maintenance')bar.querySelector('[data-tool-dressing]').insertAdjacentHTML('afterbegin','<button type="button" data-tool-command="cover">打开／关闭隔音罩</button>');
    bar.querySelectorAll('button').forEach(button=>button.classList.add('secondary-button'));
    bar.addEventListener('click',event=>{
      const b=event.target.closest('[data-tool-command]');if(!b||b.disabled)return;
      const target=bar.querySelector('select').value,command=b.dataset.toolCommand;
      if(command==='enter'){
        if(toolScreens.includes(state.screen))return;
        if(state.screen!=='MENU')send({type:'MENU'});
        if(state.screen!=='MENU')return;
        for(let i=0;i<E.menuItems.length&&state.menuCursor!==target;i++)send({type:'CURSOR',direction:1});
        if(state.menuCursor===target)send({type:'SELECT'});
      }else if(state.screen===target){
        const events={previous:{type:'CURSOR',direction:-1},next:{type:'CURSOR',direction:1},minus:{type:'ADJUST',direction:-1},plus:{type:'ADJUST',direction:1},save:{type:'SELECT'},start:{type:'START'},stop:{type:'STOP'},sfb:{type:'SFB'},retouch:{type:'RETOUCH'},cover:{type:'COVER'}};
        if(events[command])send(events[command]);
      }
    });
    bar.querySelector('select').addEventListener('change',()=>{renderToolControls();LAB.localeView?.refresh();});
    return {bar,screens};
  });
  function renderToolControls(){
    const editing=toolScreens.includes(state.screen),blocked=!!demo&&demo.status!=='practice'||['running','stopped','awaiting'].includes(state.phase);
    for(const {bar,screens} of toolControlViews){
      const select=bar.querySelector('select');
      if(screens.includes(state.screen))select.value=state.screen;
      select.disabled=blocked||editing;
      const own=state.screen===select.value,dressing=own&&state.screen==='DRESSING';
      bar.querySelector('[data-tool-dressing]').hidden=!dressing;
      for(const b of bar.querySelectorAll('button'))b.disabled=blocked||(b.dataset.toolCommand==='enter'?editing:!own)||dressing&&['previous','next','minus','plus'].includes(b.dataset.toolCommand);
      let reading=editing&&!own?'先保留或撤销当前校准，再切换项目。':'此处按键与设备面板同步。先测量，再校准，最后用新试片复测。';
      if(dressing)reading=state.feedback.text;
      if(own&&!dressing){
        const cursor=state.screen==='SIZE_ADJUST'?state.sizeAdjustment.cursor:state.screen==='BEVEL_ADJUST'?state.polishing?.cursor||'BEVEL_CONSTANT':state.screen==='SFB_SETTINGS'?state.simulation.cursor:state.maintenance.cursor;
        const pol=LAB.polishing.items.find(i=>i.id===cursor&&i.screen===state.screen);
        let value,unit='mm',label=cursor;
        if(pol){value=LAB.polishing.value(state,pol.id);unit=pol.unit;label=pol.label;}
        else if(state.screen==='SIZE_ADJUST'){value=state.sizeAdjustment.values[cursor];label=LAB.sizeAdjustment.items.find(i=>i.id===cursor)?.label||cursor;}
        else if(state.screen==='BEVEL_ADJUST'){value=state.bevelAdjustment.value;label='Bevel constant';}
        else if(state.screen==='AXIS_ADJUST'){value=state.maintenance.axis[cursor];unit='°';label=LAB.maintenance.axisItems.find(i=>i.id===cursor)?.label||cursor;}
        else if(state.screen==='PD_ADJUST'){value=state.maintenance[cursor];unit=cursor==='tilt'?'°':'mm';label=LAB.maintenance.pdItems.find(i=>i.id===cursor)?.label||cursor;}
        else {value=state.maintenance.secondary[cursor];label=LAB.secondaryCalibration.items.find(i=>i.id===cursor)?.label||cursor;
          if(value===undefined){const keys={DEP:'depth',WID:'width',SFB_MODE:'sfbMode',SFB_BVL_FRONT:'sfbBevelFront',SFB_BVL_REAR:'sfbBevelRear',SFB_FLAT_FRONT:'sfbFlatFront',SFB_FLAT_REAR:'sfbFlatRear'};value=state.machiningPresets[keys[cursor]];if(cursor==='SFB_MODE')unit='';}}
        reading=label+' · '+(typeof value==='number'?n(value,2):value??'—')+' '+unit;
      }
      const node=bar.querySelector('[data-tool-reading]');if(node.textContent!==reading)node.textContent=reading;
    }
  }
  let handlingEpoch = 0;
  // 切换练习上下文时直接同步姿态；普通操作从当前视觉位置接续。
  // DOM-only projection: compare individual values, never serialize state per frame.
  const setProperty=(node,key,value)=>{
    if(node[key]!==value)node[key]=value;
  };
  const setAttribute=(node,key,value)=>{
    value=String(value);
    if(node.getAttribute(key)!==value)node.setAttribute(key,value);
  };
  function renderHandling() {
    renderCalibrationReading();
    const calibration=LAB.tracerCalibration.config(state),calibrating=LAB.tracerCalibration.active(state);
    const tcLabels={idle:'尚未安装',ready:'已安装，待进入校准',armed:'按双眼键开始；L/R 取消',confirm:'偏差超过 ±1 mm，确认标准件后按双眼键',running:'校准采集中',calibrated:'完成校准，必须重新描形复验',verifying:'复验描形中',verified:'复验完成，DATA SET → MENU'};
    setProperty($('tc-status'),'textContent',(tcLabels[calibration.status]||'')+'；'+(calibration.kind==='FRAME'?'标准框目标 162.83±0.05 mm':'模板目标 162.83±0.10 mm')+(calibration.readings?'；R '+n(calibration.readings.R)+' mm，'+(calibration.readings.passed?'模型复验合格':'复验超差'):''));
    for(const action of ['install','enter','verify','finish','cancel','remove','setup']){
      const disabled=!!demo&&demo.status!=='practice'||(action==='install'||action==='setup'?!!calibration.fixture:action==='finish'?!calibrating:action==='verify'?!['calibrated','verified'].includes(calibration.status):action==='enter'||action==='remove'?!calibration.fixture||calibrating:!calibration.fixture);
      setProperty(document.querySelector('[data-action="tc-'+action+'"]'),'disabled',disabled);
    }
    setProperty($('tc-fixture'),'disabled',!!calibration.fixture);
    const view=workspaceUI?.projectionMode(handlingMode)||handlingMode;
    for(const mode of ['machine','tracer'])setAttribute(document.querySelector('[data-action="view-'+mode+'"]'),'aria-pressed',String(view===mode));
    if(calibrationView.update(state,{view})){
      handlingView.destroy();
      for(const key of document.querySelectorAll('[data-action="trace"]'))setAttribute(key,'data-trace-alert',String(key.dataset.side==='BOTH'&&['armed','confirm'].includes(calibration.status)));
      return;
    }
    const scanning=LAB.tracing.active(state),busy=LAB.tracing.busy(state),blocked=!!demo&&demo.status!=='practice';
    const rig=state.traceRig,installed=rig&&rig.status!=='empty';
    setProperty($('trace-source'),'disabled',busy||blocked||!!installed);
    for(const id of ['tracing-mount','tracing-rigidity','tracing-eye'])setProperty($(id),'disabled',busy||blocked||!!installed);
    setProperty(document.querySelector('[data-action="trace-install"]'),'disabled',busy||blocked||!!installed);
    setProperty(document.querySelector('[data-action="trace-remove"]'),'disabled',busy||blocked||!installed);
    const support=document.querySelector('[data-action="trace-support"]');
    setProperty(support,'hidden',!(installed&&rig.mount==='goggle'&&rig.source==='FRAME'));
    setProperty(support,'disabled',busy||blocked);
    setAttribute(support,'aria-pressed',String(!!rig?.handSupported));
    setProperty($('tracing-mount-status'),'textContent',rig?((LAB.tracing.labels[LAB.tracing.phase(state).kind]||'已安装')+' · '+(rig.mount==='goggle'&&rig.source==='FRAME'?(rig.handSupported?'手扶保持中':'须手扶镜腿'):'装夹教学演示')+'；扫描中按双框键停止。'):'先安装，再按下方描形键；普通镜框可选单眼或双眼。');
    setProperty($('tracing-actions'),'hidden',!busy);
    setProperty(document.querySelector('[data-action="trace-finish"]'),'disabled',!scanning||blocked);
    setProperty(document.querySelector('[data-action="trace-stop"]'),'disabled',!busy||blocked);
    const message=tracerPreview?'来源预览 · 尚未开始':scanning?(rig?LAB.tracing.labels[LAB.tracing.phase(state).kind]||'描形操作':'描形 '+Math.floor(state.scan.progress*100)+'%')+' · '+(state.phase==='running'?'加工机同时运行':'教学时序'):state.tracer?.pendingPlacement?'等待手动落针':state.scan?.status==='complete'?'描形完成 · '+(state.pendingTrace?'等待 DATA SET':'数据已调入'):'';
    setProperty($('tracing-view-status'),'textContent',message);
    const options={
      epoch:handlingEpoch,reducedMotion,hidden:document.hidden,answersHidden:answersHidden(),paused:demo?.status==='paused'||demo?.status==='error',view,source:$('trace-source').value,preview:tracerPreview,interpolation:demo&&demo.status!=='practice'?0:traceElapsed
    };
    const retry=LAB.tracing.phase(state).kind==='retry';
    for(const key of document.querySelectorAll('[data-action="trace"]'))if(key.dataset.side!=='BOTH')setAttribute(key,'data-trace-alert',String(retry&&(reducedMotion||Math.floor(LAB.tracing.phase(state).t*8)%2===0)));
    if(tracingView.update(state,options)){
      handlingView.destroy();
      return;
    }
    handlingView.update(state,{
      ...options,geometry:LAB.maintenance.screens.includes(state.screen)||state.screen==='MENU'&&LAB.maintenance.screens.includes(state.menuCursor)?null:currentGeometry(),
      model:currentMachining(),roughMargin:LAB.sizeAdjustment.roughMargin(state.snapshot||state),materialHistory:state.snapshot?.materialHistory||state.workpieces?.[state.eye]?.materialHistory||[]
    });
  }
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }
  [c]));
  const n = (v,p=2) => Number.isFinite(v) ? v.toFixed(p) : '—';
  const valueText=value=>typeof value==='number'?n(value,3):Array.isArray(value)?value.map(valueText).join(' → '):value==null?'—':typeof value==='object'?(Number.isFinite(value.x)&&Number.isFinite(value.y)?'('+n(value.x,3)+', '+n(value.y,3)+')':JSON.stringify(value)):String(value);
  const phases = {
    idle:'等待描形',traced:'等待载入',loaded:'布局与定位',blocked:'已制块',mounted:'已装片',clamped:'已夹紧',running:'加工中',awaiting:'等待确认',stopped:'已停止',complete:'加工完成'
  };
  const refNames = {
    optical:'光学参考点',segment:'子片顶线中心',fitting:'远用配镜定位点'
  };
  const source = id => D.sources[id] || {
  };
  let geometryCacheState=null,geometryCache=null,machiningCacheState=null,machiningCache=null;
  const fixtureCache=new Map(),inputIds=new WeakMap();
  let nextInputId=1;
  function inputId(value){
    if(!value||typeof value!=='object')return '';
    if(!inputIds.has(value))inputIds.set(value,nextInputId++);
    return inputIds.get(value);
  }
  const geometrySubject=subject=>['running','stopped','awaiting'].includes(subject.phase)&&subject.snapshot?subject.snapshot:subject;
  function currentGeometry(){
    const key=geometrySubject(state);
    if(geometryCacheState!==key){
      geometryCacheState=key;
      geometryCache=E.geometry(key);
    }
    return geometryCache;
  }
  function fixtureFor(subject=state){
    if(!E.fixtureCheck)return null;
    const input=geometrySubject(subject),key=JSON.stringify([inputId(input.caseData),inputId(input.trace),input.eye,input.fixture,input.mountAngle||0,input.settings,input.parameters,input.block]);
    if(!fixtureCache.has(key)){
      if(fixtureCache.size>=16)fixtureCache.delete(fixtureCache.keys().next().value);
      fixtureCache.set(key,E.fixtureCheck(input));
    }
    return fixtureCache.get(key);
  }
  const finishedRun = () => state.completed?.[state.eye] || null;
  const showingFinished = () => viewMode === 'finished' && !!finishedRun();
  const displayGeometry = () => showingFinished() ? finishedRun().result.geometry : currentGeometry();
  const topics = Array.isArray(D.topics) ? D.topics : Object.values(D.topics);
  topic = topics.find(t=>t.id==='workflow')?.id || topics[0].id;
  // #endregion AUDIT:APP-01
  // #region AUDIT:APP-02 狀態更新與單次音效
  /* @audit
   * send 是 UI 送設備事件的集中入口；錯誤先顯示說明，不直接篡改狀態。
   */
  function showTeaching(message) {
    localTeachingFeedback = true;
    $('teaching-feedback').textContent = message;
    renderWorkspace();
  }
  function dispatchDevice(event){
    const next=S.dispatch(controller,event);
    if(demo)LAB.demoPlayer.observe(demo,controller,event,next);
    return next;
  }
  function updateState(next, snapHandling = false) {
    const previous=state;
    controller=next;
    revision++;
    state=controller.state;
    if(snapHandling){
      guideLastFeedback=null;
      operationTopic=null;operationTopicKey='';
      $('key-help').hidden=true;
      handlingEpoch++;
      handlingMode=state.scan||state.traceRig?'tracer':'machine';
      tracerPreview=false;
      traceElapsed=0;
      $('tracing-mount').value=state.traceRig?.mount||state.caseData.frame.tracing?.mount||'standard';
      $('tracing-rigidity').value=state.traceRig?.rigidity||state.caseData.frame.tracing?.rigidity||'normal';
      $('tracing-eye').value=state.traceRig?.eye||state.eye;
    }
    if(previous.sequence!==state.sequence){
      const action=state.history.at(-1)?.type;
      if(['TRACE_BEGIN','TRACE_RUN','TRACE_INSTALL','TRACE_REMOVE','TRACE_SUPPORT','TRACE','TRACER_PLACE','TRACE_STOP'].includes(action)){
        handlingMode='tracer';
        tracerPreview=false;
        // A rejected/repeated key can add feedback while the same acquisition
        // continues. Keep its uncommitted RAF fraction to avoid a visual rewind.
        if(!LAB.tracing.active(previous)||!LAB.tracing.active(state)||
          previous.scan?.plan!==state.scan?.plan||previous.traceRig?.plan!==state.traceRig?.plan||
          (state.scan?.elapsed||0)<(previous.scan?.elapsed||0))traceElapsed=0;
      }
      else if(['DATA','LOAD'].includes(action)&&!LAB.tracing.busy(state)&&state.loaded&&!state.pendingTrace||['MOUNT','CHUCK','CLAMP','COVER'].includes(action)||action==='POWER_CYCLE'&&E.powerCycleAdmission(previous).allowed||['SCREEN','FORM','CURSOR'].includes(action)&&(state.screen==='MENU'||LAB.maintenance.screens.includes(state.screen)))handlingMode='machine';
    }
  }
  let audioContext=null;
  function playDeviceSignal(signal){
    if(signal!=='double-short'&&signal!=='single-short')return;
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return;
      audioContext=audioContext||new Audio();
      // 手冊規定單／雙響確認；頻率、包絡與間隔是教學音效，並非原機聲學規格。
      const beep=()=>{
        const t=audioContext.currentTime;
        (signal==='double-short'?[0,.18]:[0]).forEach(offset=>{
          const o=audioContext.createOscillator(),gain=audioContext.createGain();
          o.frequency.value=880;
          gain.gain.setValueAtTime(0,t+offset);
          gain.gain.linearRampToValueAtTime(.045,t+offset+.005);
          gain.gain.setValueAtTime(.045,t+offset+.075);
          gain.gain.linearRampToValueAtTime(0,t+offset+.09);
          o.connect(gain);
          gain.connect(audioContext.destination);
          o.start(t+offset);
          o.stop(t+offset+.1);
        });
      };
      if(audioContext.state==='suspended')audioContext.resume().then(beep).catch(()=>{
      });
      else beep();
    }
    catch(_){
      /* A blocked audio device must never alter machine state. */
    }
  }
  /* @audit
   * [主呼叫鏈] UI → S.dispatch → E.dispatch → updateState → render；捕獲輸入／重放錯誤後保留既有控制器。
   */
  function replacePractice(run,reason='替换当前练习') {
    const perform=()=>{
      const before=controller,wasDirty=dirty,previous={payload:S.export(controller),observe(reviewedRunIds=[]){return LAB.playerProgress.observe(before.state,{started:playerStarted(before),reviewedRunIds});}};
      replacementActive=true;
      try{
        invalidateSessionRead();run();
        if(controller!==before){dirty=true;replacementNotice?.({previous,reason});}
      }catch(error){
        // A history/capacity rejection must not leave the new device practice active.
        updateState(before,true);dirty=wasDirty;renderCaseOptions();syncWorkbench(true);
        if(LAB.shell?.report)LAB.shell.report(error);else showTeaching(LAB.locale.errorText(error));
      }finally{replacementActive=false;render();}
    };
    if(replacementGuard&&!demo){
      // Revert select UI while the decision is pending; cancellation preserves the entire context.
      $('case-select').value=state.caseId;$('practice-mode').value=practiceMode();
      replacementGuard(perform,reason);return;
    }
    perform();
  }
  function send(event,confirmed=false) {
    if(event.type==='RESET'&&!confirmed){replacePractice(()=>send(event,true),'重置／更换练习');return;}
    if (demo && demo.status !== 'practice') return;
    const previous = state;
    const previousView=workspaceUI?.projectionMode(handlingMode)||handlingMode;
    try {
      updateState(dispatchDevice(event), event.type==='RESET'||event.type==='POWER_CYCLE'&&E.powerCycleAdmission(previous).allowed);
    }
    catch (error) {
      showTeaching('操作未应用：' + LAB.locale.errorText(error));
      return;
    }
    const readingAction=({CURSOR:event.direction<0?'up':'down',ADJUST:event.direction<0?'minus':'plus',MENU:'screen',SELECT:'form',DATA_SET:'load',TRACE_RUN:'trace'})[event.type]||event.type.toLowerCase().replace(/_/g,'-');
    guideLastFeedback=!demo&&state.feedback.text&&!(answersHidden()&&state.feedback.classification==='evaluation')
      ?{eye:state.eye,gate:LAB.practice.procedure(state).id,text:state.feedback.text}:null;
    operationTopic=LAB.guidance.actionTopic(state,readingAction,event.holdMs||0);
    operationTopicKey=readingContextKey();
    if(!workspaceUI&&!demo&&operationTopic)help(operationTopic,false,false);
    // 新的人工操作优先于尚未完成的文件读取；自动 TICK 不走这里。
    invalidateSessionRead();
    if (event.type === 'RESET') {
      renderCaseOptions();
      dirty = true;
      diagramExperiment = null;
      comparisonKey = null;
      viewMode = 'setup';
      syncWorkbench(false);
    }
    else if (previous.eye !== state.eye) {
      viewMode = 'setup';
      syncWorkbench(true);
    }
    else if (event.type === 'NEW_BLANK' && previous.workpieces?.[state.eye]?.id !== state.workpieces?.[state.eye]?.id) {
      viewMode = 'setup';
      syncWorkbench(false);
    }
    if (event.type !== 'RESET' && state !== previous) dirty = true;
    if (state.phase === 'complete' && previous.phase !== 'complete') viewMode = 'finished';
    // START and the tracer keys have several meanings. Reveal motion only when
    // the controller actually accepted a new operation, never from the key name.
    const scanStarted=['scanning','positioning'].includes(state.scan?.status)&&state.scan?.status!==previous.scan?.status;
    const mountStarted=['installing','removing'].includes(state.traceRig?.status)&&state.traceRig?.status!==previous.traceRig?.status;
    const calibrationStarted=LAB.tracerCalibration.active(state)&&LAB.tracerCalibration.config(state).status!==LAB.tracerCalibration.config(previous).status;
    const machiningStarted=state.phase==='running'&&previous.phase!=='running'||state.maintenance.dressing.running&&!previous.maintenance.dressing.running;
    // A manual cover, lens or chuck action can leave the process phase unchanged.
    // Compare accepted physical state, not feedback/history (rejections have both).
    const manualMotion=['COVER','MOUNT','CLAMP','CHUCK'].includes(event.type)&&
      (!!state.coverClosed!==!!previous.coverClosed||!!state.mounted!==!!previous.mounted||
       !!state.clamped!==!!previous.clamped||E.isChuckClosed(state)!==E.isChuckClosed(previous));
    if(manualMotion&&previousView!=='machine'){
      // The machine renderer was not being updated while viewing the tracer.
      // Seed its real prior pose so revealing it animates the accepted action
      // rather than snapping directly to the end. Existing machine animations
      // retain their current interpolated pose for rapid direction reversals.
      handlingView.update(previous,{epoch:handlingEpoch,reducedMotion:true,hidden:document.hidden,answersHidden:answersHidden()});
    }
    if(event.type!=='RESET'&&(scanStarted||mountStarted||calibrationStarted||machiningStarted||manualMotion))
      workspaceUI?.operationStarted(machiningStarted||manualMotion?'machine':'tracer',observationKey(),{manualMotion});
    if(state.sequence!==previous.sequence&&state.feedback.sound)playDeviceSignal(state.feedback.sound);
    render();
  }
  // #endregion AUDIT:APP-02
  // #region AUDIT:APP-03 閱讀位置、說明查找與病例區
  /* @audit
   * 重繪保留展開狀態與閱讀位置；獨立練習未提交前不洩漏教學答案。
   */
  function rememberDetails(key, container) {
    if (!key) return;
    detailStates.set(key, Array.from(container.querySelectorAll('details')).map(node => !!node.open));
  }
  function restoreDetails(key, container) {
    const saved = detailStates.get(key);
    if (saved) Array.from(container.querySelectorAll('details')).forEach((node, i) => {
      if (i < saved.length) node.open = saved[i];
    });
  }
  function readingAnchor(container) {
    if (typeof window === 'undefined') return null;
    const node = Array.from(container.querySelectorAll('details')).find(item => {
      const rect = item.getBoundingClientRect();
      return rect.top >= 0 && rect.top < window.innerHeight;
    });
    return node ? {
      node,top:node.getBoundingClientRect().top
    } : null;
  }
  function preserveReadingAnchor(anchor) {
    if(workspaceUI)return;
    if (!anchor || !anchor.node.isConnected) return;
    const shift = anchor.node.getBoundingClientRect().top - anchor.top;
    if (Math.abs(shift) > .5) window.scrollBy(0,shift);
  }
  // 教材收放只改变 DOM 布局，不派发设备事件，也不销毁教材及其展开状态。
  function syncLearningLayout() {
    if(workspaceUI)return;
    if (!learningCollapsed) return;
    const workspace = $('main');
    // 同一帧内读取当前断点的原始列宽，按其比例分配空出的教材栏与间隔。
    // 不缓存像素宽度，避免窗口缩放或跨断点后仍沿用旧比例。
    workspace.classList.remove('learning-collapsed');
    const layout = getComputedStyle(workspace);
    const columns = layout.gridTemplateColumns.split(' ').map(parseFloat);
    if (columns.length === 3 && columns.every(Number.isFinite)) {
      workspace.style.setProperty('--workorder-share', columns[0] + 'fr');
      workspace.style.setProperty('--station-share', columns[1] + 'fr');
      const scale = (columns[0] + columns[1] + columns[2] + parseFloat(layout.columnGap)) / (columns[0] + columns[1]);
      workspace.style.setProperty('--learning-scale', String(scale));
    }
    workspace.classList.add('learning-collapsed');
  }
  function setLearningCollapsed(collapsed, focusToggle = false) {
    if(workspaceUI){learningCollapsed=collapsed;return;}
    if (learningCollapsed === collapsed) return;
    learningCollapsed = collapsed;
    const panel = $('learning-panel'), toggle = $('learning-toggle');
    // 同一按钮移到设备栏标题，确保隐藏整个 Section 03 后仍能原地恢复。
    const heading = collapsed ? document.querySelector('.machine-column > .section-heading') : $('learning-heading');
    heading.appendChild(toggle);
    panel.hidden = collapsed;
    $('main').classList.toggle('learning-collapsed', collapsed);
    toggle.setAttribute('aria-expanded', String(!collapsed));
    toggle.setAttribute('aria-label', collapsed ? '展开随身教材' : '收起随身教材');
    toggle.innerHTML = collapsed ? '显示教材 <span aria-hidden="true">＋</span>' : '随身教材 <span aria-hidden="true">−</span>';
    syncLearningLayout();
    if (focusToggle) {
      toggle.focus({
        preventScroll:true
      });
      toggle.scrollIntoView({
        behavior:'instant',block:'nearest',inline:'nearest'
      });
    }
  }
  if (typeof window !== 'undefined') window.addEventListener('resize', syncLearningLayout);
  // 只在保留 LCD 原尺寸后仍有至少 238px 时把工单放在左侧；不缩放文字或控件。
  // 观察实际设备宽度，因此教材收放和窗口断点都走同一判定。
  if (typeof ResizeObserver !== 'undefined') {
    // 教材控制条也会吸顶；按实际高度让出位置，包括换行、展开及退出示范。
    const demoBar=$('demo-controls');
    const syncWorkflowOffset=()=>document.querySelector('.workspace').style.setProperty('--demo-bar-height',(demoBar.hidden?0:demoBar.closest('.workspace-section-layer')?parseFloat(demoBar.parentElement.dataset.demoOffset)||0:demoBar.closest('#workspace-layer')?0:demoBar.getBoundingClientRect().height)+'px');
    const workflowObserver=new ResizeObserver(syncWorkflowOffset);
    workflowObserver.observe(demoBar);
    syncWorkflowOffset();
    const machine=document.querySelector('.machine');
    let manualDrop=0;
    const syncWorkOrderLayout=()=>{
      if(workspaceUI){machine.classList.remove('work-order-docked');return;}
      if(!machine.clientWidth)return;
      const inset=parseFloat(getComputedStyle(machine).getPropertyValue('--panel-inset'));
      const screen=document.querySelector('.process-window').getBoundingClientRect().width;
      machine.classList.toggle('work-order-docked',machine.clientWidth-screen-2*inset-20>=238);
      // LCD 留在动画下方的自然文档流；工单高度不再把两块屏幕拉开。
      const docked=machine.classList.contains('work-order-docked');
      if(docked){
        // 以真实屏幕底边分配左栏高度，并给手动操作条和间距留位。
        // 限制容器而非裁掉内容；鼠标、键盘及焦点滚动均可访问完整工单。
        const order=$('work-order').getBoundingClientRect();
        const lcd=document.querySelector('.lcd-bezel').getBoundingClientRect();
        const manualHeight=document.querySelector('.manual-handling-controls').getBoundingClientRect().height;
        machine.style.setProperty('--work-order-max-height',Math.max(0,lcd.bottom-order.top-manualHeight-12)+'px');
      }
      const keys=document.querySelector('.keyboard-scroll').getBoundingClientRect();
      // 横排工具条贴近左侧按键上方，保持与工单、LCD 各自的自然间距。
      const manual=document.querySelector('.manual-handling-controls').getBoundingClientRect();
      const nextManualDrop=docked?Math.max(0,keys.top-12-(manual.bottom-manualDrop)):0;
      if(Math.abs(nextManualDrop-manualDrop)>.1){
        manualDrop=nextManualDrop;
        machine.style.setProperty('--manual-drop',manualDrop+'px');
      }
    };
    const layoutObserver=new ResizeObserver(syncWorkOrderLayout);
    [machine,$('work-order'),document.querySelector('.manual-handling'),document.querySelector('.manual-handling-controls'),document.querySelector('.lcd-bezel'),document.querySelector('.console-title')].forEach(node=>layoutObserver.observe(node));
    syncWorkOrderLayout();
  }
  // 只有主动阅读才展开教材并移动视口；面板上下文更新不能抢走操作焦点。
  function revealLearning(id = 'topic-select', trigger = document.activeElement) {
    if(workspaceUI){
      workspaceUI.open('library',trigger);
      const target=$(id);
      if(target){workspaceUI.restoreFocus(target);if(id!=='topic-select'&&target.getClientRects().length)target.scrollIntoView({block:'nearest',behavior:'instant'});}
      return;
    }
    setLearningCollapsed(false);
    const target = $(id);
    target.focus({
      preventScroll:true
    });
    target.scrollIntoView({
      behavior:'instant',block:'start'
    });
  }
  // Preserve source URLs as link targets; the visible label follows the UI language.
  function referenceText(value){
    return String(value||'').split(/(https?:\/\/[^\s；，。]+)/g).map(part=>/^https?:\/\//.test(part)?'<a href="'+esc(part)+'" target="_blank" rel="noopener noreferrer">在线原始资料</a>':esc(part)).join('');
  }
  function help(id, reveal = false, manual = true) {
    const next = topics.find(item => item.id === id);
    if (!next) return;
    workspaceUI?.topicSelected(id,{manual});
    topic = id;
    $('topic-select').value = id;
    renderHelp();
    if (reveal) revealLearning('help-topic-title');
  }
  // #region AUDIT:APP-DEMO 示范隔离、播放器桥接与原练习恢复
  const demoBlockedActions = new Set(['custom-job','apply-job','import-job','export-job','load-job-json','refresh-job-json','save-session','restore-session','restore-legacy','cancel-legacy','export-report','reset']);
  function cancelDemoTimer() {
    if (demoTimer !== null) clearTimeout(demoTimer);
    demoTimer = null;
  }
  function stopAnimationClock() {
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    lastTime = 0;
    lastDraw = 0;
    clearHold();
  }
  function resetRenderKeys() {
    sizeStudyKey=sizeRunKey=bevelStudyKey=bevelRunKey='';
    inspectionRunId=null;
    renderedCase = renderedTopic = renderedResult = renderedRun = renderedScreen = renderedReviewKey = null;
    diagramControlsKey = diagramKey = comparisonKey = null;
  }
  function demoLaunchHTML(id) {
    return LAB.demos.forTopic(id).map(d=>'<div class="demo-launch"><b>'+esc(d.title)+'</b><p>'+esc(d.source)+'</p><button type="button" data-action="demo-start" data-demo-id="'+esc(d.id)+'">观看示范</button> <button type="button" data-action="demo-start-practice" data-demo-id="'+esc(d.id)+'">自己试试</button><small>专用示例 · 退出后返回原练习</small></div>').join('');
  }
  function startDemo(id, practice = false) {
    // 先创建成功再切换，未知示范或无效场景不能破坏当前练习。
    let next;
    try {
      next = practice ? LAB.demoPlayer.practice(id) : LAB.demoPlayer.create(id);
    }
    catch(error) {
      showTeaching('无法开始示范：'+LAB.locale.errorText(error));
      return;
    }
    cancelDemoTimer();
    stopAnimationClock();
    sessionGeneration++;
    if (!demoBackup) {
      demoBackup = {
        controller,topic,operationTopic,operationTopicKey,speed,viewMode,guides,panelHelpMode,dirty,diagramExperiment,pendingLegacyText,learningCollapsed,handlingMode,tracerPreview,traceElapsed,
        workspace:workspaceUI?.status(),
        detailStates:new Map(detailStates),details:Array.from(document.querySelectorAll('main details, #workspace-layer details')).map(e=>e.open),
        forms:Array.from(document.querySelectorAll('input,select,textarea')).filter(e=>e.id&&e.type!=='file').map(e=>({
          id:e.id,value:e.value,checked:e.checked
        })),
        scrolls:Array.from(document.querySelectorAll('main *, #workspace-layer *')).filter(e=>e.scrollTop||e.scrollLeft).map(e=>({
          node:e,id:e.id,top:e.scrollTop,left:e.scrollLeft
        })),
        disabled:Array.from(document.querySelectorAll('button,select')).filter(e=>demoBlockedActions.has(e.dataset.action)||['case-select','practice-mode'].includes(e.id)).map(e=>({
          node:e,value:e.disabled
        })),
        keyHelp:$('key-help').innerHTML,keyHelpHidden:$('key-help').hidden,saveStatus:$('save-status').textContent,legacyHidden:$('legacy-restore').hidden,
        focus:document.activeElement,scrollX:window.scrollX,scrollY:window.scrollY
      };
    }
    demo = next;
    updateState(demo.controller,true);
    topic = demo.definition.topics[0];
    speed = 1;
    viewMode = 'setup';
    guides = true;
    panelHelpMode = false;
    dirty = false;
    diagramExperiment = null;
    pendingLegacyText = null;
    detailStates.clear();
    resetRenderKeys();
    $('key-help').hidden = true;
    $('legacy-restore').hidden = true;
    $('panel-help-toggle').setAttribute('aria-pressed','false');
    $('panel-help-toggle').textContent='查看按键说明';
    document.querySelector('.faithful-panel').setAttribute('data-help-mode','false');
    $('geometry-guides').checked = true;
    $('speed-select').value = '1';
    $('practice-mode').value='explore';
    renderCaseOptions();
    syncWorkbench(true);
    render();
    $('demo-controls').querySelector('[data-action="demo-exit"]').focus({
      preventScroll:true
    });
    if (!practice) {
      advanceDemo();
      demo.status='playing';
      scheduleDemo();
      renderDemo();
      ensureAnimation();
    }
    else revealDemoTarget('#lcd');
  }
  function exitDemo() {
    if (!demoBackup) return;
    cancelDemoTimer();
    stopAnimationClock();
    sessionGeneration++;
    const saved=demoBackup;
    demo=null;
    demoBackup=null;
    updateState(saved.controller,true);
    topic=saved.topic;
    operationTopic=saved.operationTopic;operationTopicKey=saved.operationTopicKey;
    speed=saved.speed;
    viewMode=saved.viewMode;
    handlingMode=saved.handlingMode;
    tracerPreview=saved.tracerPreview;
    traceElapsed=saved.traceElapsed;
    guides=saved.guides;
    panelHelpMode=saved.panelHelpMode;
    dirty=saved.dirty;
    diagramExperiment=saved.diagramExperiment;
    pendingLegacyText=saved.pendingLegacyText;
    setLearningCollapsed(saved.learningCollapsed);
    resetRenderKeys();
    detailStates.clear();
    saved.detailStates.forEach((value,key)=>detailStates.set(key,value));
    renderCaseOptions();
    syncWorkbench(true);
    $('practice-mode').value=practiceMode();
    saved.disabled.forEach(item=>item.node.disabled=item.value);
    render();
    saved.forms.forEach(item=>{
      const node=$(item.id);
      if(node){
        node.value=item.value;
        node.checked=item.checked;
      }
    });
    // 图解控件是动态节点；恢复其选择后重绘，再恢复当前尚未提交的输入值。
    diagramControlsKey=diagramKey=null;
    renderDiagrams();
    saved.forms.forEach(item=>{
      const node=$(item.id);
      if(node){
        node.value=item.value;
        node.checked=item.checked;
      }
    });
    workspaceUI?.restore(saved.workspace);
    document.querySelectorAll('main details, #workspace-layer details').forEach((node,i)=>{
      if(i<saved.details.length)node.open=saved.details[i];
    });
    if(!answersHidden()&&finishedRun())renderComparison();
    $('key-help').innerHTML=saved.keyHelp;
    $('key-help').hidden=saved.keyHelpHidden;
    $('save-status').textContent=saved.saveStatus;
    $('legacy-restore').hidden=saved.legacyHidden;
    $('panel-help-toggle').setAttribute('aria-pressed',String(panelHelpMode));
    $('panel-help-toggle').textContent=panelHelpMode?'退出说明 · 恢复操作':'查看按键说明';
    document.querySelector('.faithful-panel').setAttribute('data-help-mode',String(panelHelpMode));
    const returnFocus=saved.focus?.isConnected?saved.focus:$('topic-select');
    if(workspaceUI)workspaceUI.restoreFocus(returnFocus);
    else returnFocus.focus({preventScroll:true});
    saved.scrolls.forEach(item=>{
      const node=item.id?$(item.id):item.node;
      if(node?.isConnected){
        node.scrollTop=item.top;
        node.scrollLeft=item.left;
      }
    });
    window.scrollTo({
      left:saved.scrollX,top:saved.scrollY,behavior:'instant'
    });
  }
  function revealDemoTarget(selector) {
    const node=document.querySelector(selector);
    if(!node)return;
    workspaceUI?.reveal(node);
    node.scrollIntoView({
      behavior:'instant',block:'center',inline:'nearest'
    });
    if(node.closest('#workspace-layer'))return;
    const top=node.getBoundingClientRect().top,bar=$('demo-controls').getBoundingClientRect().bottom;
    if(top<bar+12)window.scrollBy(0,top-bar-12);
    // 面板示范同时展示 LCD 与按键，不能只把按键居中而把数值滚到控制条后。
    if(node.closest('.faithful-panel')){
      const lcd=document.querySelector('.faithful-panel .lcd-bezel').getBoundingClientRect(),target=node.getBoundingClientRect();
      const first=Math.min(lcd.top,target.top),last=Math.max(lcd.bottom,target.bottom);
      if(last-first<=window.innerHeight-bar-24)window.scrollBy(0,first-bar-12);
    }
  }
  function renderDemo() {
    renderHandling();
    $('demo-controls').hidden=!demo;
    document.querySelectorAll('.demo-highlight').forEach(e=>e.classList.remove('demo-highlight'));
    if(!demo)return;
    demo.controller=controller;
    demoBackup.disabled.forEach(item=>item.node.disabled=true);
    const displayIndex=demo.transition?.index??demo.index;
    const step=demo.definition.steps[displayIndex],practice=demo.status==='practice';
    $('demo-title').textContent='教学示范 · '+demo.definition.title;
    $('demo-progress').textContent=practice?'自己试试 · 原练习已挂起':({
      playing:'播放中',paused:'已暂停',complete:'已完成',error:'已停止'
    })[demo.status]+' · '+Math.max(0,displayIndex+1)+' / '+demo.definition.steps.length+(demo.transition?' · 教学时间':'')+(step?.repeat?' · '+LAB.locale.text('按键次数')+' '+step.repeat.index+' / '+step.repeat.total:'');
    $('demo-description').textContent=demo.error||(practice?(demo.definition.task||'正在操作专用示例。按教材要求完成后点击“检查结果”；可随时退出，返回原练习。'):(step?step.title+'：'+step.text:'准备就绪。点击播放或下一步。'));
    if(demo.reading)$('demo-description').textContent+=' '+LAB.locale.text('阅读后可继续播放，或点下一步逐项查看。');
    const observation=$('demo-observation');
    observation.hidden=!demo.definition.observe&&demo.definition.id!=='mono-pd';
    if(demo.definition.observe)observation.textContent=demo.definition.observe(state);
    else if(!observation.hidden){
      const mono=state.settings.pdForm==='BIN'?{
        R:state.settings.pd/2,L:state.settings.pd/2
      }:state.settings.monoPD;
      observation.textContent='输入对照（mm）：R '+n(mono.R,2)+' / 目标 29.00；L '+n(mono.L,2)+' / 目标 34.00。'+(mono.R===29&&mono.L===34?'两眼水平 PD 已匹配。':'总数相同也不能代替单眼核对。');
    }
    const disabled={
      'demo-play':practice||['playing','complete','error'].includes(demo.status),'demo-pause':demo.status!=='playing','demo-next':practice||['complete','error'].includes(demo.status),'demo-check':!practice
    };
    Object.entries(disabled).forEach(([action,value])=>document.querySelector('[data-action="'+action+'"]').disabled=value);
    const result=$('demo-check-result');
    result.hidden=!practice;
    if(practice)result.textContent=LAB.demoPlayer.check(demo).map(item=>(item.met?'✓ ':'○ ')+item.label).join('；');
    if(step&&!practice)document.querySelector(step.target)?.classList.add('demo-highlight');
    LAB.shell?.changed?.();
  }
  function advanceDemo(animated=false) {
    if(!demo)return;
    const previous=state;
    demo.reading=false;
    LAB.demoPlayer[animated?'begin':'next'](demo);
    updateState(demo.controller);
    if(state.sequence!==previous.sequence&&state.feedback.sound)playDeviceSignal(state.feedback.sound);
    viewMode=state.phase==='complete'&&state.settings.siz===finishedRun()?.snapshot.settings.siz?'finished':'setup';
    syncWorkbench(true);
    render();
    if(demo.status!=='error')revealDemoTarget(demo.definition.steps[demo.transition?.index??demo.index]?.target||'#lcd');
  }
  function scheduleDemo() {
    cancelDemoTimer();
    if(!demo||demo.status!=='playing'||demo.transition)return;
    const pacing=LAB.demoPlayer.pacing(demo);
    if(pacing.pause&&demo.readIndex!==demo.index){
      demo.status='paused';
      demo.reading=true;
      renderDemo();
      return;
    }
    const owner=demo;
    demoTimer=setTimeout(()=>{
      demoTimer=null;
      if(demo!==owner||demo.status!=='playing')return;
      advanceDemo(true);
      scheduleDemo();
    },pacing.delay);
  }
  function playDemo() {
    if(!demo||['practice','error','complete'].includes(demo.status))return;
    demo.readIndex=demo.index;
    demo.reading=false;
    demo.status='playing';
    renderDemo();
    ensureAnimation();
    scheduleDemo();
  }
  function demoAction(button) {
    const action=button.dataset.action;
    if(action==='demo-start'||action==='demo-start-practice'){
      startDemo(button.dataset.demoId,action==='demo-start-practice');
      return;
    }
    if(!demo)return;
    if(action==='demo-exit'){
      exitDemo();
      return;
    }
    if(action==='demo-restart'||action==='demo-practice'){
      startDemo(demo.definition.id,action==='demo-practice');
      return;
    }
    if(action==='demo-play'){
      playDemo();
      return;
    }
    if(action==='demo-pause'||action==='demo-next'){
      cancelDemoTimer();
      stopAnimationClock();
      if(demo.status==='playing')demo.status='paused';
      if(action==='demo-next')advanceDemo();
      else renderDemo();
      return;
    }
    if(action==='demo-check')renderDemo();
  }
  // 捕获阶段阻止示范观看期间的设备输入；接手模式仍禁止覆盖原练习的文件／病例操作。
  function guardDemoInput(event) {
    if(!demo)return;
    if(event.type==='keydown'&&(event.key==='Tab'||event.key==='Escape'&&event.target.closest?.('#workspace-layer')))return;
    const node=event.target,button=node.closest?.('[data-action]'),action=button?.dataset.action;
    if(node.closest?.('#demo-controls,#shell-message-close')||action?.startsWith('demo-'))return;
    const disclosure=!action&&node.closest?.('#workspace-layer summary,main summary');
    const reading=disclosure||node.closest?.('#learning-panel,.top-nav,#support-dialog,#settings-dialog,[data-workspace-action],[data-frame-open],#frame-dialog')||node.closest?.('[data-help]')||['toggle-learning','view-machine','view-tracer'].includes(action);
    const blocked=demoBlockedActions.has(action)||['case-select','practice-mode','session-file','job-file'].includes(node.id);
    if(blocked||(!reading&&demo.status!=='practice')){
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }
  ['click','pointerdown','keydown','input','change'].forEach(type=>document.addEventListener(type,guardDemoInput,true));
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&demo?.status==='playing'){
      cancelDemoTimer();
      stopAnimationClock();
      demo.status='paused';
      renderDemo();
    }
    renderHandling();
  });
  // #endregion AUDIT:APP-DEMO
  function renderCase() {
    const c=state.caseData, r=c.truth, f=c.frame, l=c.lens;
    const ar=E.bounds(E.contour(f,'R')).a, al=E.bounds(E.contour(f,'L')).a;
    const caseKey=c.id+':'+practiceMode()+':'+answersHidden();
    if (renderedCase === caseKey) return;
    rememberDetails('case:' + renderedCase, $('case-info'));
    renderedCase = caseKey;
    const rx = eye => {
      const p=l.prescription?.[eye];
      return typeof p==='object' ? Object.entries(p).map(([k,v])=>`${esc(k)} ${esc(v)}`).join(' / ') : esc(p||'教学处方');
    };
    const blind=answersHidden(), index=c.custom?'自定义':D.cases.findIndex(item=>item.id===c.id)+1;
    let caseHTML=`<span class="eyebrow">虚构教学工单 · ${String(index).padStart(2,'0')}</span><h3 ${!authoredWorkorder(c)&&!blind?'data-user-content':''}>${blind?'工单 '+String(index).padStart(2,'0'):esc(c.title)}</h3>${blind?'<p>依据工单独立选择加工设置。完成后提交本眼记录，再查看偏差和修正解释。</p>':'<p>'+esc(c.description)+'</p>'}<div class="case-tag">${esc(f.name)} · ${esc(f.material)}</div><div class="case-tag">${esc(l.type)} / ${esc(l.material)} · 毛坯 R ${n(l.blankDiameter.R,0)} / L ${n(l.blankDiameter.L,0)} mm</div><p class="micro">样本实测：A<sub>R</sub> ${n(ar)} / A<sub>L</sub> ${n(al)} mm；DBL ${n(f.dbl)} mm；FPD ${n((ar+al)/2+Number(f.dbl))} mm。单眼 / 衬片 / 模板描形不能测得 FPD，请依据此实测值手动输入。</p><table class="mini-table"><thead><tr><th>目标</th><th>R 右眼</th><th>L 左眼</th></tr></thead><tbody><tr><td>单眼 PD</td><td>${n(r.monoPD.R)}</td><td>${n(r.monoPD.L)}</td></tr><tr><td>${esc(({bottom:'框底高度 BT',center:'框心高度',PD:'垂足高度 PD'})[r.heightReference]||'框底高度 BT')}</td><td>${n(r.height.R,1)}</td><td>${n(r.height.L,1)}</td></tr></tbody></table><p class="micro">单位 mm；参考：${refNames[r.referenceKind]||'定位点'}。真实高度基准：${esc(({bottom:'BT 轮廓最低点',center:'框心',PD:'正下方轮廓'})[r.heightReference]||'BT 轮廓最低点')}。这些目标不会随设备输入改变。</p><div class="case-reference-scroll" tabindex="0" role="region" aria-label="处方、截面数据与工件说明，可上下滚动"><details open><summary>查看镜片处方与样本属性</summary><p class="micro">R：${rx('R')}<br>L：${rx('L')}<br>处方是镜片已有属性，磨边不生成或改变处方。${f.contourCurves?'样本轮廓为独立连续曲线；计算从同一曲线细分取样。':'当前轮廓使用输入的闭合折线，绘制与计算使用相同线段，不把平滑显示当作原始几何。'}</p></details>`;
    if(l.surface) {
      const rs=l.surface.R||l.surface,ls=l.surface.L||l.surface;
      caseHTML+='<details open><summary>教学截面数据与适用范围</summary><p class="micro">前 / 后球面半径：R '+n(rs.frontRadius,1)+' / '+n(rs.backRadius,1)+' mm；L '+n(ls.frontRadius,1)+' / '+n(ls.backRadius,1)+' mm。中心厚度 R '+n(rs.centerThickness,1)+' / L '+n(ls.centerThickness,1)+' mm。这些合成输入与处方分别保存，用于验证参数与截面关系，不是该处方的唯一镜片设计。'+(l.ex?'本例另含明确给定的 EX 前表面台阶。':'')+'</p><p class="micro">F CRV 是镜框弯度。'+(f.curve3D?'本病例含工单声明的三维框槽坐标，通过 FRAME 描形获取。可计算空间折线长度和高度；只有参考折射率完整且符合顶点球面模型时才显示 F CRV，其他情况说明原因。':'本病例只有二维框形，未提供框弯数据，LCD 显示 —。')+'镜片前表面曲率不能代替镜框弯度。</p></details>';
    }
    if(l.existingContour&&!blind)caseHTML+='<p class="case-fc-note">本例工件是已加工旧片。先描新框并 DATA SET → 按 FC → 定位制块旧片 → 用 PATTERN 对旧片单眼描形；ACT 布局叠合旧片厚线与新框细线。旧片尺寸不会随设备设置改变。</p>';
    // 一次写入完整资料容器，避免 innerHTML 分次追加时浏览器提前闭合滚动区。
    $('case-info').innerHTML=caseHTML.replace('</h3>','</h3><div id="case-frame-preview"></div>')+'</div>';
    LAB.frameView.mount($('case-frame-preview'),f);
    if(!c.custom){
      const heading=$('case-info').querySelector('h3');heading.dataset.workorderId=c.id;
      if(blind)heading.dataset.workorderBlind='';
    }
    restoreDetails('case:' + caseKey, $('case-info'));
  }
  // #endregion AUDIT:APP-03
  // #region AUDIT:APP-04 工件動畫與平面幾何
  /* @audit
   * 動畫只是教學表示，位置來自共享幾何；不以動畫推導真實切削力或加工結果。
   */
  function toolPosition(g) {
    const motion=E.roughingMotion?.(state);
    const travel=motion?.active&&Number.isFinite(motion.turnProgress) ? .6+motion.turnProgress*1.65 : state.progress*3;
    const progress = ((travel%1)+1)%1, ps = g.outputPoints;
    const lengths = [0];
    for (let i=0;i<ps.length;i++) lengths.push(lengths[i]+Math.hypot(ps[(i+1)%ps.length].x-ps[i].x,ps[(i+1)%ps.length].y-ps[i].y));
    const distance=progress*lengths[lengths.length-1];
    let i=0;
    while(i<ps.length-1 && lengths[i+1]<distance)i++;
    const t=(distance-lengths[i])/(lengths[i+1]-lengths[i]||1),p=ps[i],q=ps[(i+1)%ps.length];
    return {
      x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t
    };
  }
  // Coincidence is a coordinate relation, not a screen-distance heuristic.
  // Group only numerically identical points; never move them to separate labels.
  function geometryPointGroups(g) {
    const points=[
      ['G',g.frameCenter,'var(--geometry-center)','right',125],
      ['T',g.target,'var(--geometry-target)','left',60],
      ['P',g.actualReference,'var(--geometry-reference)','right',60],
      ['B',g.blankCenter,'var(--geometry-blank)','left',145],
      ['C',g.cupCenter,'var(--geometry-cup)','left',230]
    ],groups=[];
    for(const [label,point,color,side,y] of points){
      const group=groups.find(item=>Math.hypot(item.point.x-point.x,item.point.y-point.y)<1e-6);
      if(group)group.labels.push({label,color});
      else groups.push({point,side,y,labels:[{label,color}]});
    }
    return groups;
  }
  function geometryAnnotations(g,notesOpen=false) {
    if(!g.valid)return '';
    const text=(key,source)=>'<span data-locale-key="geometry.'+key+'">'+source+'</span>';
    const point=(label,key,source)=>'<span><b data-locale-verbatim>'+label+'</b> '+text(key,source)+'</span>';
    const legend=guides?point('G','G','方框中心')+point('T','T','目标参考点')+
      point('P',g.hasPhysicalBlock?'Pblocked':'Pplanned',g.hasPhysicalBlock?'模型参考点':'预计参考点')+
      point('B','B','毛坯中心')+point('C',g.hasPhysicalBlock?'Cblocked':'Cplanned',g.hasPhysicalBlock?'装夹中心':'预计装夹中心'):
      '<span>浅金 · 镜框轮廓</span><span>琥珀 · 镜片</span><span>珊瑚 · 定位参考</span>';
    const fixture=guides&&fixtureFor(showingFinished()?finishedRun().snapshot:state);
    const provenance=showingFinished()?text('finished','成品 · 加工时快照'):g.hasPhysicalBlock?
      text('blocked','已制块 · 按制块记录计算'):text('assumed','未制块 · 按理想制块估算');
    const reference=g.referenceKind==='segment'?text('segment','T / P：双光子片顶端中心。'):
      g.referenceKind==='fitting'?text('fitting','T / P：渐进镜片配镜十字。'):text('optical','T / P：单光镜片光心。');
    return '<div class="geometry-legend '+(guides?'with-guides':'simple')+'">'+legend+'</div>'+
      '<div class="geometry-provenance">'+provenance+(fixture?.available?'<span class="geometry-fixture-key" style="color:'+(fixture.selectedFits?'var(--geometry-cup)':'var(--danger)')+'">'+text('fixture','虚线：合成夹具外廓')+'</span>':'')+'</div>'+
      (guides?'<details class="geometry-notes"'+(notesOpen?' open':'')+'><summary>'+text('details','坐标与标记说明')+'</summary><p>'+text('coordinates','以方框中心 G 为原点；+x 向佩戴者右侧，+y 向上。网格间距 5 毫米。')+'</p><p>'+reference+'</p><p>'+text('symbols','组合字母表示坐标重合；十字为定位符号，不表示零件大小。')+'</p>'+(fixture?.available?'<p>'+text('fixtureNote','夹具外廓为教学假设，不代表实物尺寸或实际防碰撞范围。')+'</p>':'')+'</details>':'');
  }
  function svgGeometry(g) {
    if(!g.valid) return '<p class="empty-state">当前几何输入无解，请核对定位点下方是否存在轮廓。</p>';
    const width=600,height=320,cx=300,cy=150;
    // 按可见轮廓和毛坯范围等比取景，取消旧画布的最小 44 mm 留白。
    // 使用同一个比例映射镜片、参考点、加工刀具及尺规，不改变几何数据。
    const extentPoints=[...g.points,...(g.outputPoints||[]),g.actualReference,g.cupCenter].filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y));
    const extentX=Math.max(1,Math.abs(g.blankCenter.x)+g.blankDiameter/2,...extentPoints.map(p=>Math.abs(p.x)));
    const extentY=Math.max(1,Math.abs(g.blankCenter.y)+g.blankDiameter/2,...extentPoints.map(p=>Math.abs(p.y)));
    // Reserve side gutters for labels; every physical point still shares one scale.
    const scale=Math.min(145/extentX,132/extentY),map=p=>({
      x:cx+p.x*scale,y:cy-p.y*scale
    });
    stageTransform=map;
    const xy=p=>{
      const v=map(p);
      return n(v.x,3)+' '+n(v.y,3);
    };
    const linearPath=ps=>'M '+ps.map(xy).join(' L ')+' Z';
    const outline=g.curve?LAB.curves.path(g.curve,map):linearPath(g.points);
    const output=g.outputCurve?LAB.curves.path(g.outputCurve,map):linearPath(g.outputPoints);
    const mark=(p,color)=>'<g stroke="'+color+'" stroke-width="1.4"><path d="M '+(cx+p.x*scale-5)+' '+(cy-p.y*scale)+' h 10 M '+(cx+p.x*scale)+' '+(cy-p.y*scale-5)+' v 10"/></g>';
    // Labels stay upright in fixed exterior lanes; leaders end at the actual
    // mapped point, including coincident centres and rotated lens markings.
    const callout=(point,color,label,side,y,note=false)=>{
      const x=side==='left'?138:462,elbow=side==='left'?150:450;
      return '<g class="geometry-callout" data-geometry-callout="'+(note?'optical':label)+'"><path d="M '+point.x+' '+point.y+' L '+elbow+' '+y+' H '+(x+(side==='left'?4:-4))+'" fill="none" stroke="'+color+'" stroke-opacity=".65" stroke-width=".8"/>'+(note?'<foreignObject x="'+x+'" y="'+(y-9)+'" width="126" height="90"><div xmlns="http://www.w3.org/1999/xhtml" class="geometry-callout-note">'+label+'</div></foreignObject>':'<text data-geometry-point="'+label+'" data-locale-verbatim text-anchor="'+(side==='left'?'end':'start')+'" x="'+x+'" y="'+(y+4)+'" fill="'+color+'">'+label+'</text>')+'</g>';
    };
    const oldLens=g.oldLensPoints?.length?linearPath(g.oldLensPoints):null;
    const cut = showingFinished();
    const running = !cut && !reducedMotion && (state.phase === 'running' || state.phase === 'stopped');
    const reveal = cut ? 1 : reducedMotion ? 0 : Math.max(0,Math.min(1,(state.progress-.18)/.65));
    const p=g.actualReference,b=map(g.blankCenter),tool=map(toolPosition(g));
    const blankClip=oldLens?'<path d="'+oldLens+'"/>':'<circle cx="'+b.x+'" cy="'+b.y+'" r="'+g.blankDiameter*scale/2+'"/>';
    const blankShape=oldLens?'<path d="'+oldLens+'" fill="url(#lens-tint)" stroke="var(--geometry-blank)" stroke-width="1.8" stroke-linejoin="round"/>':'<circle cx="'+b.x+'" cy="'+b.y+'" r="'+g.blankDiameter*scale/2+'" fill="url(#lens-tint)" stroke="'+(g.coverage.boundaryUncertain?'var(--geometry-target)':g.coverage.covered?'var(--geometry-blank)':'var(--danger)')+'" stroke-width="1.4"/><circle cx="'+b.x+'" cy="'+b.y+'" r="'+(g.blankDiameter*scale/2-2.5)+'" fill="none" stroke="var(--geometry-target)" stroke-opacity=".12"/>';
    const physicalLens=showingFinished()?finishedRun().snapshot.caseData.lens:state.caseData.lens;
    const halfSegment=(physicalLens.segmentWidth||28)*scale/2;
    const segmentMark=physicalLens.ex?'<g clip-path="url(#blank-clip)"><g transform="translate('+map(p).x+','+map(p).y+') rotate('+(-g.angle)+')"><path d="M '+(-g.blankDiameter*scale)+' 0 H '+(g.blankDiameter*scale)+'" fill="none" stroke="var(--geometry-reference)" stroke-width="1.3"/></g></g>':'<g transform="translate('+map(p).x+','+map(p).y+') rotate('+(-g.angle)+')"><path d="M '+(-halfSegment)+' 0 h '+(halfSegment*2)+' q 0 '+halfSegment+' '+(-halfSegment)+' '+halfSegment+' q '+(-halfSegment)+' 0 '+(-halfSegment)+' '+(-halfSegment)+'" fill="var(--geometry-reference)" fill-opacity=".06" stroke="var(--geometry-reference)" stroke-opacity=".8"/></g>';
    const reference=map(p),angle=-g.angle*Math.PI/180;
    const localMark=(x,y)=>({x:reference.x+x*Math.cos(angle)-y*Math.sin(angle),y:reference.y+x*Math.sin(angle)+y*Math.cos(angle)});
    const opticalLabel=g.referenceKind==='segment'?callout(localMark(0,physicalLens.ex?0:halfSegment),'var(--geometry-reference)',physicalLens.ex?'EX 全宽分界 · 合成台阶':'子片示意 · 非光学面形','right',200,true):g.referenceKind==='fitting'?callout(localMark(13,0),'var(--geometry-reference)','配镜十字','right',200,true):'';
    const opticalMark=(g.referenceKind==='segment'?segmentMark:g.referenceKind==='fitting'?'<g transform="translate('+reference.x+','+reference.y+') rotate('+(-g.angle)+')"><path d="M -13 0 h 26 M 0 -13 v 26" stroke="var(--geometry-reference)" stroke-width="1.6"/></g>':'')+opticalLabel;
    const guideLayer=guides?'<rect width="600" height="320" fill="url(#geometry-grid)"/><g stroke="currentColor" opacity=".16"><path d="M 300 20 V 282 M 30 150 H 570"/></g><g class="geometry-axis-labels" fill="currentColor" data-locale-verbatim><text x="550" y="143">+x</text><text x="306" y="14">+y</text></g>':'';
    const labelledPoint=(point,color,label,side,y)=>mark(point,color)+callout(map(point),color,label,side,y);
    const centerMarks=guides?geometryPointGroups(g).map(group=>{
      const label=group.labels.map(item=>item.label).join('/');
      const color=group.labels.length===1?group.labels[0].color:'currentColor';
      return '<g data-geometry-marker="'+label+'">'+mark(group.point,color)+'</g>'+callout(map(group.point),color,label,group.side,group.y);
    }).join(''):mark(p,'var(--geometry-reference)')+(g.referenceKind==='fitting'?'':callout(map(p),'var(--geometry-reference)','P','right',60))+(g.positionErrorMagnitude>.1?labelledPoint(g.target,'var(--geometry-target)','T','left',60):'');
    const fixture=guides&&fixtureFor(showingFinished()?finishedRun().snapshot:state);
    const fixtureLayer=fixture?.available?'<path d="'+linearPath(fixture.selectedPoints)+'" fill="none" stroke="'+(fixture.selectedFits?'var(--geometry-cup)':'var(--danger)')+'" stroke-width="1" stroke-dasharray="4 3" aria-label="合成夹具外廓"/>':'';
    return '<svg viewBox="0 0 '+width+' '+height+'" role="img" aria-label="连续镜片轮廓、圆形毛坯与定位关系"><defs><pattern id="geometry-grid" x="300" y="150" width="'+scale*5+'" height="'+scale*5+'" patternUnits="userSpaceOnUse"><path d="M '+scale*5+' 0 H 0 V '+scale*5+'" fill="none" stroke="currentColor" stroke-opacity=".07"/></pattern><linearGradient id="lens-tint" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--lens-glass-a,#f7d6a3)" stop-opacity=".25"/><stop offset=".5" stop-color="var(--lens-glass-b,#c48c4b)" stop-opacity=".07"/><stop offset="1" stop-color="var(--lens-glass-c,#be8b57)" stop-opacity=".19"/></linearGradient><linearGradient id="lens-edge" x1="0" y1="0" x2="1" y2="1"><stop stop-color="var(--lens-edge-a,#ffe8bd)"/><stop offset=".5" stop-color="var(--lens-edge-b,#c6975b)"/><stop offset="1" stop-color="var(--lens-edge-c,#ead3af)"/></linearGradient><clipPath id="blank-clip">'+blankClip+'</clipPath></defs>'+guideLayer+'<g id="blank-surface" opacity="'+(1-reveal*.86)+'">'+blankShape+'</g><g clip-path="url(#blank-clip)"><path id="lens-surface" d="'+output+'" fill="url(#lens-tint)" opacity="'+(.4+reveal*.6)+'" stroke="url(#lens-edge)" stroke-width="2.1" stroke-linejoin="round"/></g><path d="'+outline+'" fill="none" stroke="var(--geometry-target)" stroke-opacity=".85" stroke-width="1.15" stroke-linejoin="round"/>'+opticalMark+centerMarks+fixtureLayer+(running?'<g id="process-tool" transform="translate('+tool.x+','+tool.y+')"><circle r="9" fill="var(--tool-bg,#32281f)" stroke="var(--tool-edge,#f5cf9d)" stroke-width="2"/><path d="M -4 -4 L 4 4 M -4 4 L 4 -4" stroke="var(--tool-detail,#e9c8a2)" stroke-width="1.1"/></g>':'')+'<path d="M 476 292 h '+scale*10+' m 0 -4 v 8 m '+(-scale*10)+' 0 v -8" stroke="currentColor"/><text data-locale-verbatim x="474" y="312" fill="currentColor" font-size="11">10 mm</text></svg>'+'<div class="geometry-caption"><span>'+state.eye+' / '+(guides?'+x 佩戴者右方 · +y 上方':'连续轮廓 · 二维俯视')+'</span><span>'+(g.coverage.boundaryUncertain?'临界覆盖 · 需复核':!g.coverage.covered?'目标轮廓 · 缺料区域无法生成':cut?'已加工二维轮廓':oldLens?'旧镜片 / 新框轮廓':'圆形毛坯 / 目标轮廓')+(guides?' · 网格 5 mm':'')+'</span></div>';
  }
  // #endregion AUDIT:APP-04
  // #region AUDIT:APP-05 截面快取、LCD 和輪廓標記
  /* @audit
   * 加工中依 snapshot 快取；LCD 繪製委派 LAB.lcd，杯位與參考線讀同一份幾何。
   */
  /* @audit
   * [快取契約] 加工中依凍結 snapshot 的物件身份快取；只改顯示角度不應重新求整圈加工模型。
   */
  function currentMachining(finished=false) {
    const run = finished && showingFinished() ? finishedRun() : null;
    if (run) return run.result.machining || run.machining || null;
    const key=['running','stopped','awaiting'].includes(state.phase)&&state.snapshot?state.snapshot:state;
    if(machiningCacheState!==key){
      machiningCacheState=key;
      machiningCache=E.machiningPreview?E.machiningPreview(state):null;
    }
    return machiningCache;
  }
  function sectionIndex(model){return lcdView.sectionIndex(model);}
  function sectionSVG(section, compact=false, kind='bevel', model=null) {
    if (!section || (!section.profile?.length&&!section.profilePieces?.length&&!section.requestedProfile?.length)) return compact?'':'<p class="micro">无有效截面数据</p>';
    const pieces=(Array.isArray(section.profilePieces)?section.profilePieces:[section.profile||[]]).map(points=>points.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.z))).filter(points=>points.length>2);
    const profile = pieces.length?pieces.flat():section.requestedProfile||[];
    if (!profile.length) return compact?'':'<p class="micro">截面不在当前模型定义域内</p>';
    const width=compact?190:340,height=compact?100:190;
    const apexExtent=kind!=='flat'&&Number.isFinite(section.apex)?[section.apex]:[];
    const lo=Math.min(section.front,...profile.map(p=>p.z),...apexExtent), hi=Math.max(section.back,...profile.map(p=>p.z),...apexExtent);
    const view=!compact&&model?LAB.lcdView.detailView(model):null;
    const inner=Math.max(.8,...profile.map(p=>p.x)), scale=view?.scale??Math.min((width-64)/Math.max(hi-lo,.2),(height-64)/Math.max(inner,.2));
    const middle=view?.center??(hi+lo)/2, originY=height-36;
    const map=p=>({
      x:width/2+(p.z-middle)*scale,y:originY-p.x*scale
    });
    const polygonPath=points=>'M '+points.map(p=>{
      const q=map(p);
      return n(q.x,3)+' '+n(q.y,3);
    }).join(' L ')+' Z';
    const shape=pieces.map(points=>'<path d="'+polygonPath(points)+'" class="section-shape" fill="currentColor" fill-opacity=".08" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>').join('');
    const baseline=section.requestedProfile?.length?section.requestedProfile:section.baseProfile;
    const before=baseline?.length&&(section.sfb?.removedArea>0||section.residualRemovedArea>0)?polygonPath(baseline):null;
    const front=map({
      x:0,z:section.front
    }),rear=map({
      x:0,z:section.back
    });
    const apex=kind!=='flat'&&Number.isFinite(section.apex)?map({
      x:0,z:section.apex
    }):null;
    const rulerY=originY+9;
    let ticks='';
    for(let z=Math.ceil((view?.low??lo)/.2)*.2;z<=(view?.high??hi)+.001;z+=.2){
      const x=map({
        x:0,z
      }).x;
      ticks+='<path d="M '+n(x,2)+' '+rulerY+' v '+(Math.abs(z-Math.round(z))<.001?9:5)+'"/>';
    }
    const labels=compact?'':'<text x="'+front.x+'" y="'+(height-5)+'" text-anchor="middle">前表面</text><text x="'+rear.x+'" y="'+(height-5)+'" text-anchor="middle">后表面</text><text x="10" y="15">径向向内 ↑</text><text x="'+(width-10)+'" y="15" text-anchor="end">同一比例 · mm</text>';
    return '<svg viewBox="0 0 '+width+' '+height+'" role="img" aria-label="'+(kind==='groove'?'沟槽':kind==='flat'?'平边':'尖边')+'截面，横向前表面至后表面，纵向朝镜片内部，横纵比例相同">'+(before?'<path d="'+before+'" class="section-requested" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="1" stroke-dasharray="3 2"/>':'')+shape+'<g stroke="currentColor" stroke-width=".6"><path d="M '+front.x+' '+rulerY+' H '+rear.x+'"/>'+ticks+'</g>'+(apex?'<path d="M '+(apex.x-3)+' '+(rulerY-6)+' l 6 0 l -3 5 Z" fill="currentColor"/>':'')+labels+'</svg>';
  }
  /* @audit
   * [顯示邊界] 依當前 screen 選布局、截面或選單 SVG；幾何從共享模型取得，不在此新增設備行為。
   */
  function renderLCD(g) {
    renderedScreen=state.screen;
    $('lcd').innerHTML=lcdView.render(g);
  }
  /* [顯示契約] 動畫只改指示線和變動的截面組，不每幀重建整個 LCD。
   * 切頁、參數修改、SELECT、恢復存檔仍走完整 renderLCD；STOP 後無獨立計時器殘留。
   * 模型與狀態唯讀，重放、加工結果與示範暫停不受刷新頻率影響。 */
  function renderLCDMotion(g) {
    if(!['BEVEL','GROOVE'].includes(state.screen))return;
    const lcd=$('lcd'),line=lcd.querySelector?.('[data-lcd-mark="section-line"]'),profile=lcd.querySelector?.('[data-lcd-part="profile"]');
    if(!line||!profile){
      renderLCD(g);
      return;
    }
    const model=currentMachining(),index=sectionIndex(model),section=model?.sections?.[index];
    const points=g.outputPoints||g.points,point=LAB.lcd.scanPoint(points,state.simulation?.angle,section?.outlinePoint||section?.point);
    if(point){
      const q=LAB.lcd.viewport(points,[],155).map(point);
      line.setAttribute('d','M 100 77.5 L '+q.x+' '+q.y);
    }
    if(profile.getAttribute('data-section-index')!==String(index)){
      profile.innerHTML=LAB.lcd.embed(LAB.lcd.sectionProfile(model,section),6,8,300,150);
      profile.setAttribute('data-section-index',String(index));
    }
  }
  // #endregion AUDIT:APP-05
  // #region AUDIT:APP-06 流程按鍵狀態與教學結果
  /* @audit
   * 按鍵是否可用是 UI 提示；engine 仍需獨立校驗，不能只靠 disabled 保證狀態合法。
   */
  function renderWorkflow() {
    const steps=[['描形 / DATA SET',state.loaded],['外部定位制块',!!state.block],['装片并夹紧',state.clamped],['关闭隔音罩',state.coverClosed],['加工 / 检查',state.phase==='complete']];
    const workflowHTML=steps.map(([t,done],i)=>`<li class="${done?'done':''}"><span>${done?'✓':String(i+1).padStart(2,'0')}</span>${t}</li>`).join('');
    // 加工进度每 100ms 更新一次；步骤未变化时保留节点，避免重复构建列表。
    renderHTML($('workflow'),workflowHTML);
    const b=(act,text)=>{
      const e=document.querySelector(`[data-action="${act}"]`);
      if(e&&e.textContent!==LAB.locale.text(text))e.textContent=text;
    };
    b('cover',state.coverClosed?'打开隔音罩':'关闭隔音罩');
    b('mount',state.mounted?'取出工件':'装入工件');
    b('new-blank',state.caseData.lens.existingContour?'领取同规格旧片':'领取新毛坯');
    const keyState = (action,active,description) => {
      const key=document.querySelector(`[data-action="${action}"]`);
      if(!key)return;
      key.setAttribute('aria-pressed',String(active));
      if(description)key.setAttribute('aria-label',description);
    };
    keyState('clamp',E.isChuckClosed(state),'CHUCK · '+(state.mounted?(state.clamped?'松开镜片':'夹紧镜片'):E.isChuckClosed(state)?'张开空夹具':'合拢空夹具'));
    keyState('sfb',state.settings.sfb,'SFB 安全倒角 · '+(state.settings.sfb?'已选':'未选'));
    keyState('fc',state.settings.fc,'FC 换框模式 · '+(state.settings.fc?'已选':'未选'));
    keyState('eye',state.eye==='L','R/L · 当前'+(state.eye==='R'?'右眼':'左眼'));
    keyState('start',state.phase==='running'||state.maintenance.dressing.running,state.screen==='DRESSING'?'START · 砂轮转动／供水开关':state.phase==='awaiting'?'START · 确认截面并继续':state.phase==='stopped'?'START · 继续加工':state.cursor==='MEM'?'START · 存储当前数据':'START · 开始加工');
    const active=['running','stopped','awaiting'].includes(state.phase)||state.maintenance.dressing.running;
    $('case-select').disabled=active;
    $('practice-mode').disabled=active;
    $('practice-mode').value=practiceMode();
    $('practice-mode-note').textContent=({
      guided:'每步给出操作理由和下一步；设置从教学预填值起步。',independent:'从统一设备默认值开始。工单可查，辅助判定在提交后显示。',explore:'自由操作设备，使用独立参数沙盘探索关系。'
    })[practiceMode()];
    $('save-status').textContent=dirty?'当前练习有尚未生成保存文件的操作。':'当前没有未保存的操作。';
    ['block-dx','block-dy','block-angle','block-mode','cup-select'].forEach(id=>{
      if($(id))$(id).disabled=active;
    });
    $('fixture-select').disabled=active||state.mounted||state.clamped;
    $('fixture-select').value=state.fixture||'STANDARD';
    const fixture=fixtureFor();
    $('fixture-status').textContent=answersHidden()?'选择实际夹持附件；教学干涉判定会在提交本眼记录后显示。':fixture?.available?'夹具轮廓教学检查：'+(fixture.selectedFits?'当前夹具位于加工轮廓内':fixture.belowDocumentedVertical?'目标垂直尺寸小于该加工组合的下限':'当前夹具超出加工轮廓，存在干涉风险')+'；边界余量 '+n(fixture.selectedMargin,2)+' mm。附件外廓为合成输入，不代表真实碰撞检测。更换附件前先取出工件。':'夹具在装片前选择；尺寸检查使用独立的教学夹具几何，不预测实际夹持力。';
    $('bf-block-note').hidden=state.settings.layout!=='BF'&&$('block-mode').value!=='BF';
    $('bf-block-note').textContent='CE-1 实际杯位固定为子片顶线中心向外 5 mm、向上 5 mm。机器 BF 设置：Side '+n(state.parameters.bfChuckSide,0)+' / Height '+n(state.parameters.bfChuckHeight,0)+' mm；Side 负值表示向外。改机器参数不会移动已贴好的杯。';
    $('handling-status').textContent=(state.coverClosed?'罩已关闭':'罩已打开')+' · '+(state.mounted?(state.clamped?'已装入工件':'手扶镜片 · 待夹紧或取出'):'未装片')+' · '+(state.clamped?'已夹紧':E.isChuckClosed(state)?'夹具空载合拢':'夹具已张开');
    $('tracer-place').hidden = !state.tracer?.pendingPlacement || !!state.tracer?.placed || LAB.tracing.active(state);
    const traced = state.pendingTrace || state.trace;
    const ts=state.traceSetup||{
      scaleX:1,scaleY:1,rotation:0,fpdError:0
    };
    renderHTML($('trace-setup-status'),'<span>'+esc('已应用：水平 '+n(ts.scaleX,3)+' ×；垂直 '+n(ts.scaleY,3)+' ×；旋转 '+n(ts.rotation,1)+'°；FPD '+(ts.fpdError>=0?'+':'')+n(ts.fpdError,2)+' mm。只影响后续描形，DATA SET 后才进入加工布局。')+'</span> <span>描形器校准另行生效：标准框比例</span> '+n(LAB.tracerCalibration.factor(state,'FRAME'),6)+' × / <span>模板比例</span> '+n(LAB.tracerCalibration.factor(state,'PATTERN'),6)+' ×。<span>清除本次误差不会清除校准偏差或已有补偿。</span>');
    ['trace-scale-x','trace-scale-y','trace-rotation','trace-fpd-error'].forEach(id=>$(id).disabled=!!state.tracer?.pendingPlacement);
    document.querySelector('[data-action="custom-job"]').disabled=active;
    $('tracer-status').textContent = LAB.tracing.active(state) ? state.feedback.text : state.tracer?.pendingPlacement ? (state.tracer.placed?'测针已放入沟槽。按双眼描形键启动当前眼。':'半自动描形：测针已抬起。请先手动放针，再按双眼描形键继续。') : traced ? (traced.completed===false?'描形未完成：双眼周长差达到阈值，请改为单眼描形。':'描形器数据：'+traced.source+' / '+(traced.eyes||[]).join(' / ')+'。'+(state.pendingTrace?'待 DATA SET 调入；正在加工的轮廓保持不变。':'按 DATA SET 调入加工显示。')) : '描形后按 DATA SET 调入。衬片右眼用左键、左眼用右键；模板与镜框按同侧键。';
    if(state.settings.fc)$('tracer-status').textContent=state.fcTrace?.[state.eye]?'FC 旧片描形已完成，自动叠加到当前新框。无需 DATA SET；调整 PD / 高度后检查整个旧片边界。':state.settings.layout==='ACT'?'FC：先定位制块旧镜片，再选择 PATTERN 并按当前眼同侧键描旧片；数据自动叠合。':'FC 简易换框：PAS / BF 不叠合轮廓，操作者仍须确认旧片足够大。';
    $('panel-mode-note').textContent = panelHelpMode ? '说明模式 · 点击面板或描形器按键只查看帮助，不操作设备。' : state.workflow?.step==='SIZE_WARNING'?'尺寸不足 · 加粗亮线标出缺料区域；STOP 返回后更换镜片或调整布局。本教学不提供强行继续。':state.phase==='awaiting'&&state.screen==='LAYOUT'?'模拟中查看布局 · 当前页只接受 MENU 返回截面。':state.phase==='awaiting'&&['BEVEL','GROOVE'].includes(state.screen)?'测量完成 · ↑ ↓ 选光标；无光标时 ＋ / − 启停截面旋转，SELECT 跳转薄 / 厚点；START 确认继续。':'操作模式 · 需要说明时，请打开“查看按键说明”。'+(state.loaded&&!state.fpdMeasured?' 单眼 / 模板 / 衬片未测量 FPD，请按病例台实测值手动输入。':'');
    if(state.fpdLoadStatus==='out-of-range')$('panel-mode-note').textContent+=' 已获得 FPD，但超出设备 30–99.5 mm 输入范围，保留上次合法设置；当前工单不能据此宣称已正确定位。';
    $('lcd-model-note').textContent=LAB.lcdNote(state,currentGeometry(),['BEVEL','GROOVE'].includes(state.screen)?currentMachining():null)+'LCD 的视向与教学图的佩戴者坐标相反。MIN 按输入布局计算圆毛坯参考直径，计入曲线细分误差上界并向上取整至 1 mm。双眼轮廓不同时，布局图显示本眼采集轮廓；加工图按镜像基准眼规则显示加工轮廓。';
    $('status-eye').textContent=state.eye==='R'?'R · 右眼':'L · 左眼';
    $('status-phase').textContent=phases[state.phase]||state.phase;
    const stage=state.phase==='running'?(LAB.lcd.stageName(E.processingStage(state))||'加工'):phases[state.phase];
    $('stage-label').textContent=stage+' · '+Math.round(state.progress*100)+'%';
    renderRoughingMotion();
    $('progress-bar').style.width=(state.progress*100)+'%';
    renderWorkspace();
  }
  function renderRoughingMotion() {
    const box=$('roughing-motion'),motion=E.roughingMotion?.(state);
    box.hidden=!motion?.active;
    if(!motion?.active){
      box.textContent='';
      return;
    }
    box.setAttribute('data-direction',motion.direction||'');
    box.textContent='粗磨动作教学 · '+motion.material+' · Reverse '+(motion.enabled?'Exec':'None')+' · '+(motion.direction==='REVERSE'?'反向 ↶':'顺向 ↷')+' · '+({
      LEFT:'左侧接触',RIGHT:'右侧接触',CENTER:'中央接触'
    })[motion.contactSide]+'。相对转向与换向节奏为工程近似；不据此推算真实质量。';
  }
  // Presentation only: priorities and totals come from the frozen run result.
  function inspectionCheckHTML(items){
    const tags={pass:'通过',fail:'未通过',risk:'风险',approximation:'近似',pending:'待完成'};
    return '<div class="result-checks">'+items.map(item=>`<div class="check ${esc(item.status)}" data-result-check="${esc(item.id)}"><span class="check-tag">${tags[item.status]||esc(item.status)}</span><div><b>${esc(item.label)}</b><p>${esc(item.detail)}</p></div></div>`).join('')+'</div>';
  }
  function inspectionOverviewHTML(result){
    const priority=result.items.filter(item=>['fail','risk','pending'].includes(item.status)).sort((a,b)=>({fail:0,risk:1,pending:2})[a.status]-({fail:0,risk:1,pending:2})[b.status]);
    const failed=priority.some(item=>item.status==='fail'),status=failed?'fail':priority.length?'attention':result.knownChecksPassed?'modeled-pass':'unknown';
    const title=failed?'已建模检查存在未通过项目':priority.length?'有风险或待完成项目':result.knownChecksPassed?'已建模检查通过':'仍有项目待核实';
    return '<div class="inspection-overview" data-inspection-status="'+status+'"><strong>'+title+'</strong><p class="result-summary">'+esc(result.summary)+'</p><span class="inspection-unverified">实物质量未验证</span></div>'+(priority.length?'<section class="inspection-priority"><h3>优先检查</h3>'+inspectionCheckHTML(priority)+'</section>':'');
  }
  function renderResult() {
    const run = showingFinished() ? finishedRun() : null;
    const key = (answersHidden()?'hidden:':'visible:')+(run ? 'run:' + run.runId : 'preview:' + state.eye + ':' + !!finishedRun());
    if (renderedResult === key && (!run || renderedRun === run)) return;
    rememberDetails(renderedResult, $('result-area'));
    renderedResult = key;
    renderedRun = run;
    if (answersHidden()) {
      $('result-area').innerHTML='<div class="empty-state"><b>独立练习 · 等待提交</b><p>'+(finishedRun()?'机器已完成本眼加工。确认要检查这次记录后，点击上方提交按钮。':'依据工单完成本眼加工，提交后再查看教学检查。')+'</p></div>';
      return;
    }
    if (!run) {
      $('result-area').innerHTML = '<div class="empty-state"><b>当前设置预览</b><p>预览会随面板设置变化，不代表已加工工件。' +
      (finishedRun() ? '本眼已有加工记录，可切换「本眼成品」查看冻结的结果。' : '完成加工后，这里显示实际使用的参数与结果。') + '</p></div>';
      return;
    }
    const result = run.result;
    $('result-area').innerHTML = `<p class="result-record">本眼成品 · ${esc(run.workpieceId)} · ${esc(run.runId)}</p>${inspectionOverviewHTML(result)}<details class="inspection-unknown"><summary>未知与未验证</summary><ul>${result.unknown.map(value => `<li>${esc(value)}</li>`).join('')}</ul></details><details class="inspection-evidence"><summary>全部检查与依据</summary>${inspectionCheckHTML(result.items)}<p class="micro">${esc(result.source)}</p></details><p class="micro">成品图、检查结果和本条记录均使用加工时的快照。面板参数调整不会改写它们。</p>`;
    restoreDetails(key, $('result-area'));
  }
  // #endregion AUDIT:APP-06
  // #region AUDIT:APP-07 教材、參數說明與設備／教學回饋
  /* @audit
   * 來源已知的機器提示和中文教學解釋分開顯示；此處不新增機器報警條件。
   */
  function materialExplanation() {
    const actual = D.materials.find(item => item.code === state.caseData.lens.material);
    const selected = D.materials.find(item => item.code === state.settings.material);
    const describe = (material, label) => material ? `<section class="material-note"><h4>${label}：${esc(material.code)} · ${esc(material.name)}</h4><p>${esc(material.description)}</p>${material.principle ? `<p><b>加工原理：</b>${esc(material.principle)}</p>` : ''}${material.safety ? `<p class="material-safety"><b>安全条件：</b>${esc(material.safety)}</p>` : ''}${material.scope ? `<p class="micro">${esc(material.scope)}</p>` : ''}</section>` : '';
    return describe(actual, '当前工件材料') + (selected?.code !== actual?.code ? describe(selected, '设备材料选择') + '<p class="material-mismatch">两者不一致。改变设备材料选项不会改变镜片本身；模拟结果会记录这一设置错误。</p>' : '<p class="micro">设备材料选项与当前工件一致。此处解释材料规则，不预测真实切削质量。</p>');
  }
  function renderHelp() {
    const item = topics.find(value => value.id === topic) || topics[0], geometry = displayGeometry();
    const container = $('help-content'), scrollTop = container.scrollTop;
    const helpKey=item.id+':'+answersHidden();
    const anchor = renderedTopic === helpKey ? readingAnchor(container) : null;
    if (renderedTopic !== helpKey) {
      rememberDetails('topic:' + renderedTopic, container);
      renderedTopic = helpKey;
      const experimentHTML=answersHidden()?'':'<div class="learning-actions">'+LAB.learning.experimentFor(item.id).map(e=>'<button type="button" data-experiment="'+e.id+'" data-locale-ignore>'+esc(LAB.learning.tr(e.label))+'</button>').join('')+'</div>';
      container.innerHTML = `<h3 id="help-topic-title" tabindex="-1">${esc(item.title)}</h3><p class="help-lead">${esc(item.summary)}</p>${experimentHTML}${demoLaunchHTML(item.id)}<div id="help-context"></div><div id="material-context"></div>${item.procedure ? `<div class="operation-steps"><b>操作路径</b><ol>${item.procedure.map(step=>`<li>${esc(step)}</li>`).join('')}</ol></div>` : ''}${item.definition ? `<details open><summary>定义与用途</summary><p>${esc(item.definition)}</p></details>` : ''}${item.principle ? `<details><summary>为什么这样工作</summary><p>${esc(item.principle)}</p>${item.formula ? `<div class="formula">${esc(item.formula)}</div>` : ''}</details>` : ''}${item.impact ? `<details><summary>参数变化有什么影响</summary><p>${esc(item.impact)}</p></details>` : ''}${item.errors?.length && !answersHidden() ? `<details><summary>常见错误与修正</summary>${item.errors.map(error => `<p><b>${esc(error.mistake)}</b><br>${esc(error.consequence)}<br><span class="muted">修正：${esc(error.correction)}</span></p>`).join('')}</details>` : ''}<p class="micro">${esc(item.scope || '')}</p><div class="followups">${(answersHidden()?[]:item.followups || []).map(id => {const next = topics.find(value => value.id === id);return next ? `<button data-help="${esc(id)}">${esc(next.title)} →</button>` : '';}).join('')}</div><p class="micro">这些是本地预设问题，不是开放式 AI。未覆盖的问题可查阅相关资料与支持范围。</p>`;
      restoreDetails('topic:' + helpKey, container);
    }
    const field = ({
      FPD:'fpd',PD:'pd',HEIGHT:'height',SIZ:'siz'
    })[state.cursor];
    const spec = field ? E.parameterSpec(state,field) : null;
    const coverageText = !geometry.valid ? '当前几何不可计算，请先修正参数。不能据此判断毛坯覆盖。' : geometry.coverage?.boundaryUncertain ? '处于数值误差边界，尚不能判定覆盖。' : geometry.coverage?.covered ? '当前几何满足毛坯覆盖。' : '毛坯覆盖不足；该结果来自教学几何计算，不能替代实物检查。';
    const paramItem=state.screen==='PARAM'?E.parameterItems.find(p=>p.id===state.paramCursor):null;
    const paramNote=paramItem?'<p class="parameter-context"><b>当前机器参数：'+esc(paramItem.label)+'</b><br>'+parameterExplanation(paramItem)+'</p>':'';
    const context = `<div class="context-card"><span class="eyebrow">${showingFinished() ? '本眼成品 · 加工时几何' : '当前设置 · 教学预览'} · ${state.eye}</span><p>${esc(refNames[geometry.referenceKind] || '定位参考')}目标 <b>(${n(geometry.target.x)}, ${n(geometry.target.y)})</b> mm；设置 <b>(${n(geometry.inputReference.x)}, ${n(geometry.inputReference.y)})</b> mm。</p><p>毛坯直径 ${n(geometry.blankDiameter,1)} mm；按${geometry.hasPhysicalBlock ? '实际制块位置' : '当前预设位置'}需要 ${n(geometry.actualRequiredDiameter,2)} mm。${coverageText}</p>${spec ? `<p class="micro">面板当前光标 ${state.cursor}${spec.unavailable ? '（该 PD 线未穿过镜框）' : ''}：${n(spec.min)} ~ ${n(spec.max)} mm，步长 ${n(spec.step)} mm。${spec.evidence === 'approximation' ? '此参数处理为已标注的教学近似。' : ''}</p>` : ''}${paramNote}${showingFinished() ? '<p class="micro">此处几何来自加工记录；面板 LCD 仍显示当前设置。需要探索新参数时切换「当前预览」。</p>' : ''}</div>`;
    const shownContext=answersHidden()?'<div class="context-card"><b>独立练习</b><p>可查阅定义、原理和按键说明。当前工单的几何判定、参数匹配与错误解释在提交后开放。</p>'+paramNote+'</div>':context;
    renderHTML($('help-context'),shownContext);
    const materials = item.id === 'materials' && !answersHidden() ? materialExplanation() : '';
    renderHTML($('material-context'),materials);
    container.scrollTop = scrollTop;
    preserveReadingAnchor(anchor);
  }
  function parameterExplanation(item) {
    const entry=LAB.guidance.parameter(item.id);
    return '当前 '+esc(E.parameterValue(state,item.id))+'。'+esc(entry[1]);
  }
  // #region AUDIT:APP-GUIDE 就近说明只展示公开操作知识，不依赖病例真值
  function readingContextKey(){
    return [state.eye,state.workpieces?.[state.eye]?.id,state.screen,state.phase,state.cursor,state.paramCursor,state.menuCursor].join(':');
  }
  function currentReadingTopic(){
    if(demo)return topic;
    const station=workspaceUI?.currentStation()||'edge';
    if(station==='trace')return 'tracing';
    if(station==='block')return 'blocking';
    if(station==='inspect')return 'results';
    const candidate=operationTopicKey===readingContextKey()&&operationTopic||LAB.guidance.current(state)[2]||LAB.guidance.pageTopic(state);
    return topics.some(item=>item.id===candidate)?candidate:'panel';
  }
  function renderOperationGuide(){
    const station=workspaceUI?.currentStation()||'edge',stationTopic=!demo&&station!=='edge'?topics.find(item=>item.id===currentReadingTopic()):null;
    const entry=stationTopic?[stationTopic.title,stationTopic.summary,stationTopic.id,source(stationTopic.sourceIds?.[0]).section||'—']:LAB.guidance.current(state);
    const target=station!=='edge'?null:state.screen==='SIZE_ADJUST'?'size-study':state.screen==='BEVEL_ADJUST'?'bevel-study':LAB.maintenance.screens.includes(state.screen)?'maintenance-study':null;
    const dressing=state.screen==='DRESSING';
    const html='<strong>'+esc(entry[0])+'</strong><p>'+esc(entry[1])+'</p><div class="operation-guide-links"><button type="button" class="text-button" data-help="'+esc(entry[2])+'">用途、步骤与例子 →</button>'+(target?'<button type="button" class="text-button" data-action="'+(dressing?'dressing-tools-jump':'study-jump')+'" data-study="'+target+'">'+(dressing?'修整准备与手动动作 ↓':'前往测量与复测 ↓')+'</button>':'')+'</div>';
    const node=$('operation-guide');
    renderHTML(node,html);
  }
  // #endregion AUDIT:APP-GUIDE
  function renderFeedback() {
    localTeachingFeedback = false;
    $('machine-feedback').textContent=state.feedback.kind==='machine'?'设备提示：'+state.feedback.text:'加工机状态：'+(state.phase==='idle'?'等待轮廓数据':phases[state.phase]||state.phase)+' · '+(state.clamped?'夹紧':E.isChuckClosed(state)?'夹具空载合拢':'未夹紧')+' · '+(state.coverClosed?'罩已关闭':'罩已打开');
    $('teaching-feedback').textContent=answersHidden()&&state.feedback.classification==='evaluation'?'独立练习：机器反馈照常显示，教学评价在提交后查看。':state.feedback.kind==='teaching'?state.feedback.text:state.feedback.teaching||'请根据当前设备状态继续操作；需要帮助时可打开操作说明。';
  }
  // #endregion AUDIT:APP-07
  // #region AUDIT:APP-08 工件、截面、剩料與復盤視圖
  /* @audit
   * 當前預覽與已完成記錄分開；finished 必須使用該次加工的凍結結果。
   */
  function renderStage() {
    if(answersHidden()) {
      stageGeometry=null;
      stageTransform=null;
      $('lab-stage').innerHTML='<div class="independent-stage"><span class="eyebrow">INDEPENDENT PRACTICE</span><h3>依据工单，完成本眼加工</h3><p>设备 LCD 与按键正常工作。目标叠图、覆盖评分和教学截面在提交后显示。</p><p data-live-operation data-locale-ignore>'+esc(liveOperationText())+'</p></div>';
      $('view-description').textContent='独立练习 · 教学叠图在提交后开放';
      $('view-setup').setAttribute('aria-pressed',String(!showingFinished()));
      $('view-finished').setAttribute('aria-pressed',String(showingFinished()));
      $('view-finished').disabled=!finishedRun();
      $('geometry-guides').disabled=true;
      $('motion-note').textContent='';
      return;
    }
    $('geometry-guides').disabled=false;
    const geometry = displayGeometry();
    stageGeometry = geometry;
    const coverage=geometry.fcCoverage||geometry.coverage, margin=geometry.fcCoverage?geometry.fcCoverage.minimumMargin:geometry.coverage?.radialMargin;
    const notesOpen=$('lab-stage').querySelector('.geometry-notes')?.open||false;
    $('lab-stage').innerHTML = svgGeometry(geometry) + geometryAnnotations(geometry,notesOpen) + `<div class="geometry-stats" aria-label="${showingFinished() ? '成品加工时参数' : '当前预览参数'}"><div><small>水平偏心</small><strong>${n(geometry.inputReference.x)} <small data-locale-verbatim>mm</small></strong></div><div><small>垂直偏心</small><strong>${n(geometry.inputReference.y)} <small data-locale-verbatim>mm</small></strong></div><div><small>${geometry.oldLensPoints?.length?'旧片覆盖余量':'毛坯覆盖余量'}</small><strong class="${coverage?.boundaryUncertain ? 'uncertain' : coverage?.covered ? '' : 'negative'}">${coverage?.boundaryUncertain ? '待确认' : n(margin)} <small data-locale-verbatim>mm</small></strong></div></div>`;
    const run = finishedRun();
    $('view-description').textContent = showingFinished() ? '本眼成品 · ' + run.workpieceId + ' · 加工时快照' : '当前预览 · 面板参数尚不代表加工结果';
    $('view-setup').setAttribute('aria-pressed', String(!showingFinished()));
    $('view-finished').setAttribute('aria-pressed', String(showingFinished()));
    $('view-finished').disabled = !run;
    $('motion-note').textContent = reducedMotion ? '已减少动态效果 · 加工计时仍正常进行' : '';
  }
  function sectionPerimeter(model){return LAB.lcdView.sectionPerimeter(model);}
  function sectionChartPath(points,breaks){return LAB.lcdView.sectionChartPath(points,breaks);}
  const sectionProjections=new WeakMap();
  let sectionMotion=null;
  let sectionObservation=null,sectionOwner='';
  function inspectSection(fraction){
    if(answersHidden())return;
    sectionObservation=fraction===null?null:Math.max(0,Math.min(1,fraction));
    renderSectionMotion();
  }
  $('section-content').addEventListener('input',e=>{if(e.target.matches('[data-section-observe]'))inspectSection(Number(e.target.value)/100);});
  $('section-content').addEventListener('click',e=>{
    if(e.target.closest('[data-section-follow]')){inspectSection(null);return;}
    const svg=e.target.closest('svg[data-section-locator],svg[data-section-chart-index]');
    if(!svg)return;
    const matrix=svg.getScreenCTM();if(!matrix)return;
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
    if(svg.hasAttribute('data-section-chart-index')){inspectSection((p.x-54)/(610-54-30));return;}
    const model=inspectionModel();if(!model?.sections?.length)return;
    const {points,positions,map}=sectionProjection(model);let best=Infinity,fraction=0;
    points.forEach((a,i)=>{
      const x=map(a),y=map(points[(i+1)%points.length]),dx=y.x-x.x,dy=y.y-x.y;
      const t=Math.max(0,Math.min(1,((p.x-x.x)*dx+(p.y-x.y)*dy)/(dx*dx+dy*dy||1)));
      const d=(p.x-x.x-t*dx)**2+(p.y-x.y-t*dy)**2;
      if(d<best){best=d;fraction=positions[i]+t*(positions[i+1]-positions[i]);}
    });inspectSection(fraction);
  });
  // Retain SVG nodes through animation. Text is still authored in canonical
  // language so the existing locale observer owns all translation.
  function paintSectionProfile(node,markup){
    const template=document.createElement('template');template.innerHTML=markup;
    if(!template.content){renderHTML(node,markup);return;}
    const before=[...node.querySelectorAll('*')],after=[...template.content.querySelectorAll('*')];
    if(before.length!==after.length||before.some((n,i)=>n.tagName!==after[i].tagName)){renderHTML(node,markup);return;}
    after.forEach((n,i)=>{
      const old=before[i];
      for(const a of n.attributes)if(old.getAttribute(a.name)!==a.value)old.setAttribute(a.name,a.value);
      for(const a of [...old.attributes])if(!n.hasAttribute(a.name)&&!a.name.startsWith('data-locale'))old.removeAttribute(a.name);
      if(!n.children.length&&n.textContent&&old.textContent!==LAB.locale.displayText(n.textContent))old.textContent=n.textContent;
    });
  }
  function sectionProjection(model){
    if(sectionProjections.has(model))return sectionProjections.get(model);
    const perimeter=sectionPerimeter(model),{points,positions}=perimeter;
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y),minX=Math.min(0,...xs),maxX=Math.max(0,...xs),minY=Math.min(0,...ys),maxY=Math.max(0,...ys);
    const scale=Math.min(256/Math.max(1,maxX-minX),134/Math.max(1,maxY-minY));
    const map=p=>({x:170+(p.x-(minX+maxX)/2)*scale,y:95-(p.y-(minY+maxY)/2)*scale});
    const result={points,positions,map};sectionProjections.set(model,result);return result;
  }
  function sectionLocatorSVG(model,index,geometry,eye) {
    const {points,positions,map}=sectionProjection(model);
    const path=geometry.outputCurve?LAB.curves.path(geometry.outputCurve,map):'M '+points.map(p=>{const q=map(p);return n(q.x,3)+' '+n(q.y,3);}).join(' L ')+' Z';
    const origin=map({x:0,y:0}),chosen=map(points[index]);
    const direction=['右侧','右上','上方','左上','左侧','左下','下方','右下'][Math.round(model.sections[index].angle/45)%8];
    let markers='';
    for(let k=0;k<4;k++){
      const fraction=k/4,i=Math.max(0,positions.findIndex(v=>v>=fraction)-1),next=(i+1)%points.length;
      const t=(fraction-positions[i])/Math.max(1e-12,positions[i+1]-positions[i]),p=map({x:points[i].x+(points[next].x-points[i].x)*t,y:points[i].y+(points[next].y-points[i].y)*t}),dx=p.x-170,dy=p.y-95,length=Math.hypot(dx,dy)||1;
      markers+='<circle cx="'+n(p.x,3)+'" cy="'+n(p.y,3)+'" r="2"/><text x="'+n(p.x+dx/length*17,2)+'" y="'+n(p.y+dy/length*17+4,2)+'" text-anchor="middle">'+k*25+'%</text>';
    }
    const a=map(points[0]),b=map(points[Math.min(points.length-1,Math.max(1,positions.findIndex(p=>p>=.04)))]),angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
    return '<div class="section-locator"><h3>截面在哪里 · '+esc(eye)+' 眼俯视</h3><div class="section-screen"><svg viewBox="0 0 340 190" role="img" aria-label="镜片俯视定位，亮点对应当前截面；箭头表示沿边方向" data-section-locator="'+index+'"><path d="'+path+'" fill="var(--geometry-blank)" fill-opacity=".08" stroke="var(--geometry-target)" stroke-width="1.1"/><g class="section-locator-markers" fill="var(--screen-muted)">'+markers+'</g><path data-section-ray d="M '+n(origin.x,3)+' '+n(origin.y,3)+' L '+n(chosen.x,3)+' '+n(chosen.y,3)+'" stroke="var(--screen-ink)" stroke-width="1" stroke-dasharray="3 3"/><circle data-section-position="'+index+'" cx="'+n(chosen.x,3)+'" cy="'+n(chosen.y,3)+'" r="4" fill="var(--screen-bg)" stroke="var(--screen-ink)" stroke-width="1.7"/><path d="M -5 -3 L 1 0 L -5 3" transform="translate('+n(b.x,3)+' '+n(b.y,3)+') rotate('+n(angle,2)+')" fill="none" stroke="var(--screen-muted)" stroke-width="1.2"/></svg></div><p class="section-location-readout">亮点＝当前截面 · '+direction+' · 周边 '+n(positions[index]*100,1)+'%</p><p class="section-location-direction">左／右按佩戴者方向；上方朝镜片上缘。箭头沿镜片边缘前进，0% 与 100% 回到同一点。</p></div>';
  }
  function perimeterSectionSVG(model,index,subject) {
    if (!model?.sections?.length) return '';
    const sections=model.sections,positions=sectionPerimeter(model).positions,closed=sections.concat(sections[0]),width=610,height=124,left=54,right=30,top=18,bottom=26;
    const values=sections.flatMap(s=>[s.front,s.back,...(model.kind!=='flat'&&Number.isFinite(s.apex)?[s.apex]:[])]);
    const min=Math.min(...values),max=Math.max(...values),span=Math.max(.5,max-min);
    const x=i=>left+positions[i]*(width-left-right),y=z=>top+(z-min)*(height-top-bottom)/span;
    const surface=subject.caseData.lens.surface,spec=surface?.[subject.eye]||surface;
    const breaks=sections.map((s,i)=>!!spec?.segment&&((s.point.y<=spec.segment.boundaryY)!==(closed[i+1].point.y<=spec.segment.boundaryY)));
    const line=field=>sectionChartPath(closed.map((s,i)=>({x:x(i),y:y(s[field])})),breaks);
    const back=sectionChartPath(closed.map((s,i)=>({x:x(sections.length-i),y:y(closed[sections.length-i].back)})),breaks.slice().reverse());
    // Reverse the already generated lower curve so the fill shares its boundary.
    const area=line('front')+' L '+n(x(sections.length),4)+' '+n(y(sections[0].back),4)+back.replace(/^M [^ ]+ [^ ]+/,'')+' Z';
    const center=model.kind!=='flat'&&Number.isFinite(sections[0].apex)?'<path data-section-curve="apex" d="'+line('apex')+'" class="section-apex" fill="none" stroke="var(--section-cut)" stroke-width="1.6"/>':'';
    let grid='';
    for(let i=0;i<=4;i++){
      const px=left+i*(width-left-right)/4;
      grid+='<path d="M '+px+' '+top+' V '+(height-bottom)+'"/><text x="'+px+'" y="'+(height-12)+'" text-anchor="'+(i===4?'end':i===0?'start':'middle')+'">'+(i*25)+'%</text>';
    }
    return '<div class="section-chart"><h3>沿镜片边缘展开一圈</h3><p class="section-axis-help"><b>横轴 %：</b>从起点沿镜片边缘走过的长度占整圈的比例；50% 为半圈，100% 回到起点，不是加工进度或时间。按采样轮廓长度估算，俯视图使用相同标记。</p><p class="section-axis-help"><b>纵轴 Z（mm）：</b>相对模型共同基准的前后位置，向后为正（图中向下增大）。青线与紫线的间距才是厚度。</p><div class="section-screen"><svg viewBox="0 0 '+width+' '+height+'" role="img" aria-label="整圈边缘展开图：百分比为沿边累计长度比例，Z 为向后的毫米坐标，非加工进度" data-section-chart-index="'+index+'"><g class="section-chart-grid" stroke="currentColor" stroke-opacity=".15" fill="currentColor">'+grid+'</g><path d="'+area+'" fill="var(--section-front)" fill-opacity=".065"/><path data-section-curve="front" d="'+line('front')+'" fill="none" stroke="var(--section-front)" stroke-width="1.35"/><path data-section-curve="back" d="'+line('back')+'" fill="none" stroke="var(--section-back)" stroke-width="1.35"/>'+center+'<path data-section-current="'+index+'" d="M '+x(index)+' '+top+' V '+(height-bottom)+'" stroke="var(--screen-ink)" stroke-width="1" stroke-dasharray="3 3"/><g class="section-chart-labels" fill="currentColor"><text x="5" y="'+(top+5)+'">'+n(min,1)+'</text><text x="5" y="'+(height-bottom)+'">'+n(max,1)+'</text></g></svg></div><p class="section-axis-help">连续区域的观察读数采用误差受限的插值；加工判定仍使用原始模型。台阶、旧切口和缺料保留原始采样。</p></div>';
  }
  function geometryEvidenceHTML(trace,range) {
    const xyz=trace?.xyz,fit=trace?.frameCurve;
    const measurements=trace?.available?'<p>'+esc(trace.eye+' · '+trace.source)+' · '+(trace.independentlyAcquired?'本眼独立采集':'本眼非独立采集')+'；LCD 二维轮廓周长 '+(trace.planarPerimeterMm==null?'未知':n(trace.planarPerimeterMm,3)+' mm')+'。</p>'+(xyz?.available?'<dl class="analysis-metrics"><div><dt>XYZ 投影周长 / 空间折线长度</dt><dd>'+n(xyz.projectedPerimeterMm,3)+' / '+n(xyz.spatialPerimeterMm,3)+' mm</dd></div><div><dt>Z 最低 / 最高 / 跨度</dt><dd>'+n(xyz.heightMinMm,3)+' / '+n(xyz.heightMaxMm,3)+' / '+n(xyz.heightSpanMm,3)+' mm</dd></div></dl><p class="micro">'+esc(xyz.scope)+'</p>':'<p class="micro">'+esc(xyz?.reason)+'</p>')+'<p class="micro">'+esc(trace.provenance)+' '+esc(trace.scope)+'</p><p class="micro">'+(fit?.available?'F CRV '+n(fit.curve,1)+'；球面半径 '+n(fit.radius,2)+' mm，最大残差 '+n(fit.fitError,4)+' mm。'+esc(fit.detail):'F CRV 未提供：'+esc(fit?.reason))+' <button type="button" class="text-button" data-help="frameCurve">公式与适用范围 →</button></p>':'<p class="micro">'+esc(trace?.reason||'尚无描形数据。')+'</p>';
    const ranges=range?.available?'<ul>'+range.checks.map(c=>'<li><b>'+esc(c.label)+'</b>：'+(c.actualMm==null?'未验证':n(c.actualMm,2)+' mm')+'；'+(c.relation==='max'?'≤ ':'≥ ')+n(c.limitMm,0)+' mm。'+esc(({
      unknown:'条件不足。','within-declared-bound':'仅此尺寸在界内。','outside-declared-bound':'此尺寸越界。'
    })[c.status])+' '+esc(c.reason)+'</li>').join('')+'</ul><p class="micro">'+esc(range.source)+'。'+esc(range.scope)+'</p>':'<p class="micro">'+esc(range?.reason||'尚无加工范围数据。')+'</p>';
    return '<details class="geometry-evidence"><summary>描形量测与加工范围 · 部分验证</summary>'+measurements+'<h4>当前工序的尺寸对照</h4>'+ranges+'</details>';
  }
  function renderSectionStudy() {
    sectionMotion=null;
    workspaceUI?.rememberSection();
    $('section-panel').hidden=answersHidden();
    if(answersHidden()){
      $('section-content').innerHTML='';
      return;
    }
    const model=inspectionModel(),container=$('section-content'),record=inspectionRun(),subject=record?.snapshot||(showingFinished()?finishedRun().snapshot:state);
    const owner=[subject.caseId,subject.eye,subject.workpieceId||state.workpieces?.[state.eye]?.id,record?.runId||(showingFinished()?finishedRun().runId:'live')].join(':');
    if(owner!==sectionOwner){sectionOwner=owner;sectionObservation=null;}
    const evidence=geometryEvidenceHTML(LAB.assessment.traceGeometry(subject),LAB.assessment.processingRange(subject)).replace('<details class="geometry-evidence">','<details class="geometry-evidence"'+(container.querySelector('.geometry-evidence')?.open?' open':'')+'>');
    if (!model?.sections?.length||model.residual?.supported===false) {
      container.innerHTML=(record||showingFinished()?'<p class="micro">'+esc(model?.residual?.limitReason||'本次记录没有足够的几何输入可显示完整截面。请查看下方结果中的具体限制。')+'</p>':'<p class="micro">载入轮廓后，截面图使用本病例独立保存的前后表面和厚度数据计算。尚无足够几何数据时不生成尖边或沟槽结果。</p>')+evidence;
      return;
    }
    const index=inspectionIndex(model),section=model.sections[index],mode=inspectionRun()?.snapshot.settings||(showingFinished()?finishedRun().snapshot.settings:state.settings),m=mode.machining||{
    };
    const scope=record?'冻结加工记录 '+record.runId:showingFinished()?'加工时冻结截面':'当前参数预览';
    const kind=({
      bevel:'尖边',groove:'沟槽',flat:'平边'
    })[model.kind]||'截面';
    const geometry=record?.result.geometry||displayGeometry(),fitting=geometry.fcCoverage;
    const issues=(model.issues||[]).slice(0,4).map(issue=>'<li>'+esc(issue.message)+'</li>').join('');
    const active=!record&&state.phase==='awaiting';
    const interaction=active&&['BEVEL','GROOVE'].includes(state.screen)?'<p class="section-controls"><b>当前等待确认：</b>↑ ↓ 选择数值或关闭光标。无光标时 − / ＋ 启停截面线旋转，SELECT 切换最薄 / 最厚处；CRV 光标处 SELECT 切换曲线形式。检查后按 START 继续。MENU 暂看布局，再按返回。</p>':active?'<p class="section-controls"><b>当前等待确认：</b>'+esc(state.feedback.text)+'。动画已停止推进；跳过动画不会替你确认。</p>':'';
    const original=section.baseProfile?.length?'<p class="micro" data-section-sfb-note>截面边缘显示已选择的倒角。前后缘切除量分别为 '+n(section.sfb?.front,2)+' / '+n(section.sfb?.rear,2)+' mm。</p>':'';
    container.innerHTML='<p class="section-context"><span>'+scope+' · '+kind+'</span><span>最薄 '+n(model.minThickness,2)+' / 最厚 '+n(model.maxThickness,2)+' mm</span></p>'+interaction+'<div class="section-observation-controls"><span data-section-observation>跟随当前截面</span><label><span>观察位置</span><input data-section-observe type="range" min="0" max="100" step="0.1" value="0"></label><button type="button" data-section-follow>恢复跟随</button></div><div class="section-study-grid">'+sectionLocatorSVG(model,index,geometry,subject.eye)+'<div class="section-profile"><h3>亮点处的边缘截面</h3><div class="section-screen" data-section-profile>'+sectionSVG(section,false,model.kind,model)+'</div><p>当前截面厚度 <b data-section-thickness>'+n(section.thickness,2)+' mm</b> · 细刻度 0.2 mm</p></div><div class="section-values"><dl><div><dt>曲线参考</dt><dd>'+esc(({
      AUTO:'自动教学近似',SPHERE:'指定球面',FRNT:'跟随前表面',REAR:'跟随后表面',RATIO:'厚度比例'
    })[m.curveMode]||'平边')+'</dd></div><div><dt data-locale-key="'+(model.kind==='groove'?'groove.PNT':'profile.PNT')+'">PNT 平移</dt><dd>'+n(m.pnt||0,1)+' mm '+(m.pnt<0?'向前':m.pnt>0?'向后':'')+'</dd></div>'+(model.kind==='groove'?'<div><dt>沟深 / 沟宽</dt><dd data-section-groove>'+n(section.groove?.depth,2)+' / '+n(section.groove?.width,2)+' mm</dd></div>':'')+'<div><dt>'+(model.kind==='groove'?'前 / 后槽壁厚度':model.kind==='bevel'?'尖边距前 / 后面':'平边厚度')+'</dt><dd data-section-margin>'+(model.kind==='flat'?n(section.thickness,2):n(model.kind==='groove'?section.groove?.frontWall:section.frontMargin,2)+' / '+n(model.kind==='groove'?section.groove?.rearWall:section.rearMargin,2))+' mm</dd></div><div><dt>安全倒角</dt><dd data-section-sfb>'+(mode.sfb?'前 '+n(section.sfb?.front,2)+' / 后 '+n(section.sfb?.rear,2)+' mm':'未选择')+'</dd></div></dl><p class="micro">截面横轴向后，纵轴朝镜片内部；两轴比例相同。数值来自计算模型，轮廓线连续绘制。</p>'+original+'</div></div>'+perimeterSectionSVG(model,index,subject)+'<div class="section-legend"><span>青 · 前表面</span><span>紫 · 后表面</span><span>金 · 加工位置</span><span>竖线 · 当前截面</span></div>'+(issues?'<ul class="section-issues">'+issues+'</ul>':'')+(fitting?'<p class="micro">换框覆盖检查：'+esc(fitting.covered?'当前轮廓位于旧片内':'当前轮廓存在旧片缺料')+'。这是几何检查；移动 PD / 高度避开缺料不会自动保持原定位要求。</p>':'')+'<p class="section-evidence">教学模型：病例前后表面为明确给定的合成球面'+(subject.caseData.lens.ex?'及分区台阶':'')+'，不由处方推算。自动曲线、砂轮截面和倒角采用几何近似，不能据此判断真实装配质量。</p>';
    container.innerHTML+=evidence;
  }
  function renderSectionHistory() {
    try {
    if(answersHidden())return;
    const model=inspectionModel(),residual=model?.residual;
    if(!model?.sections?.length||model.residual?.supported===false)return;
    const section=model.sections[inspectionIndex(model)];
    if(residual?.historyCount) $('section-content').innerHTML+='<div class="residual-note"><b>同一工件的旧切口</b><p data-section-residual>'+(!residual.supported?esc(residual.limitReason):'已叠合 '+residual.historyCount+' 次既有切削记录；'+(residual.affectedSections?'旧切口仍与 '+residual.affectedSections+' 个采样截面相交。实线保留实际剩余材料，虚线表示本次设置要求的截面。当前截面因旧切口缺失 '+n(section.residualRemovedArea,3)+' mm²。':'当前所有采样截面内未发现旧切口额外缺料。'))+'</p><p class="micro">这是固定物理坐标下的截面相交近似；不会补回旧沟槽或倒角，也不代表整个真实镜片已通过装配检查。</p></div>';
    const auto=model.autoPath;
    if(auto)$('section-content').innerHTML+='<div class="auto-path-note"><b>自动边缘路径 · 公开教学优化</b><p>'+ (auto.feasible?(auto.converged?'已求得周期平滑路径；':'在迭代上限内尚未收敛；'):'局部厚度没有可容纳路径；')+'相对逐点中厚路径最大偏离 '+n(auto.maxDeviationMm,3)+' mm。平滑长度 '+n(auto.smoothingLengthMm,1)+' mm；求解容差 '+n(auto.toleranceMm,6)+' mm。</p><p class="micro">'+esc(auto.scope)+' 调整 PNT 后仍可能越出前后表面，不会替操作者自动消除错误。</p></div>';
    } finally { workspaceUI?.layoutSection();renderSectionMotion(); }
  }
  /* Presentation only: follow the engine angle on RAF, keeping the calculation
   * sample for material profiles and readings. Never interpolate EX steps or
   * residual cuts. Static charts, evidence and reading controls retain identity. */
  function renderSectionMotion(){
    const container=$('section-content'),dialog=container.closest('dialog');
    if(answersHidden()||container.closest('.workspace-layer-panel')?.hidden||(dialog&&!dialog.open))return;
    const model=inspectionModel();let index=inspectionIndex(model),section=model?.sections?.[index];
    if(!section||model.residual?.supported===false)return;
    if(!sectionMotion){
      const locator=container.querySelector('[data-section-locator]');
      if(!locator)return;
      const find=key=>container.querySelector('[data-section-'+key+']');
      sectionMotion={...sectionProjection(model),locator,dot:find('position'),ray:find('ray'),chart:find('chart-index'),marker:find('current'),
        profile:find('profile'),thickness:find('thickness'),margin:find('margin'),groove:find('groove'),sfb:find('sfb'),sfbNote:find('sfb-note'),residual:find('residual'),
        readout:container.querySelector('.section-location-readout'),index:Number(locator.getAttribute('data-section-locator'))};
    }
    const v=sectionMotion,{points,positions,map}=v;
    const attr=(node,key,value)=>{value=String(value);if(node&&node.getAttribute(key)!==value)node.setAttribute(key,value);};
    // Write canonical copy so locale-ui can reverse it even between frames.
    const text=(node,value)=>{if(node){const local=LAB.locale.displayText(value);if(node.textContent!==local)node.textContent=value;}};
    const moving=sectionObservation===null&&!reducedMotion&&!showingFinished()&&!inspectionRun()&&(state.phase==='running'||(state.phase==='awaiting'&&state.simulation?.rotation));
    let p=moving?LAB.lcd.scanPoint(points,state.simulation?.angle,points[index]):points[index];
    let fraction=positions[index];
    if(moving){
      // Locate the same ray/outline intersection on the cumulative perimeter.
      // This also handles reversed traversal and the 100% -> 0% seam.
      let distance=Infinity;
      points.forEach((a,i)=>{
        const b=points[(i+1)%points.length],dx=b.x-a.x,dy=b.y-a.y;
        const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
        const d=(p.x-a.x-t*dx)**2+(p.y-a.y-t*dy)**2;
        if(d<distance){distance=d;fraction=positions[i]+t*(positions[i+1]-positions[i]);}
      });
    }
    if(sectionObservation!==null){
      fraction=sectionObservation;const edge=Math.max(0,Math.min(points.length-1,positions.findIndex(f=>f>=fraction)-1));
      const t=(fraction-positions[edge])/(positions[edge+1]-positions[edge]||1),a=points[edge],b=points[(edge+1)%points.length];
      p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};index=t<.5?edge:(edge+1)%points.length;
    }
    if(moving||sectionObservation!==null){
      const edge=Math.max(0,Math.min(points.length-1,positions.findIndex(f=>f>=fraction)-1));
      const t=(fraction-positions[edge])/(positions[edge+1]-positions[edge]||1);
      section=LAB.lcdView.sectionAt(model,edge,t);
      // A discontinuity uses its exact sample, including its corresponding marker.
      if(model.sections.includes(section)){index=section.index;p=points[index];fraction=positions[index];}
    }
    const slider=container.querySelector('[data-section-observe]'),follow=container.querySelector('[data-section-follow]'),status=container.querySelector('[data-section-observation]');
    if(slider&&document.activeElement!==slider)slider.value=n(fraction*100,1);
    if(follow)follow.disabled=sectionObservation===null;
    text(status,sectionObservation===null?'跟随当前截面':'独立观察 · 不改变加工进度');
    const q=map(p),origin=map({x:0,y:0}),x=54+fraction*(610-54-30);
    attr(v.dot,'cx',n(q.x,3));attr(v.dot,'cy',n(q.y,3));
    attr(v.ray,'d','M '+n(origin.x,3)+' '+n(origin.y,3)+' L '+n(q.x,3)+' '+n(q.y,3));
    attr(v.marker,'d','M '+n(x,3)+' 18 V 98');
    for(const [node,key] of [[v.locator,'locator'],[v.dot,'position'],[v.chart,'chart-index'],[v.marker,'current']])attr(node,'data-section-'+key,index);
    const angle=(Math.atan2(p.y,p.x)*180/Math.PI+360)%360;
    text(v.readout,'亮点＝当前截面 · '+['右侧','右上','上方','左上','左侧','左下','下方','右下'][Math.round(angle/45)%8]+' · 周边 '+n(fraction*100,1)+'%');
    const signature=[index,n(fraction,5),sectionObservation!==null].join(':');
    if(v.signature!==signature){
      v.signature=signature;
      v.index=index;
      paintSectionProfile(v.profile,sectionSVG(section,false,model.kind,model));
      text(v.thickness,n(section.thickness,2)+' mm');
      text(v.margin,(model.kind==='flat'?n(section.thickness,2):n(model.kind==='groove'?section.groove?.frontWall:section.frontMargin,2)+' / '+n(model.kind==='groove'?section.groove?.rearWall:section.rearMargin,2))+' mm');
      text(v.groove,n(section.groove?.depth,2)+' / '+n(section.groove?.width,2)+' mm');
      const mode=inspectionRun()?.snapshot.settings||(showingFinished()?finishedRun().snapshot.settings:state.settings);
      text(v.sfb,mode.sfb?'前 '+n(section.sfb?.front,2)+' / 后 '+n(section.sfb?.rear,2)+' mm':'未选择');
      text(v.sfbNote,'截面边缘显示已选择的倒角。前后缘切除量分别为 '+n(section.sfb?.front,2)+' / '+n(section.sfb?.rear,2)+' mm。');
      if(model.residual?.affectedSections)text(v.residual,'已叠合 '+model.residual.historyCount+' 次既有切削记录；旧切口仍与 '+model.residual.affectedSections+' 个采样截面相交。实线保留实际剩余材料，虚线表示本次设置要求的截面。当前截面因旧切口缺失 '+n(section.residualRemovedArea,3)+' mm²。');
    }
  }
  function renderPractice() {
    const locked=answersHidden(),run=finishedRun(),coach=$('practice-coach');
    $('submit-review').disabled=!run||run.workpieceId!==state.workpieces?.[state.eye]?.id||['running','stopped','awaiting'].includes(state.phase)||reviewed(run);
    $('submit-review').textContent=reviewed(run)?'本眼记录已提交':'提交本眼加工记录并复盘';
    $('review-status').textContent=run?'提交对象：'+run.runId+' · '+state.eye+' · '+run.workpieceId+'。提交保存该记录的查看状态，不修改加工结果。':'先完成本眼加工。R / L 分别提交，新的加工记录需要重新提交。';
    if(practiceMode()==='guided'&&LAB.practice){
      const guide=LAB.practice.guide(state);
      renderHTML(coach,'<span class="eyebrow">GUIDED PRACTICE · 当前步骤</span><h3>'+esc(guide.title)+'</h3><p>'+esc(guide.summary)+'</p><p class="coach-reason"><b>为什么：</b>'+esc(guide.reason)+'</p><ol>'+(guide.actions||[]).map(a=>'<li><b>'+esc(a.label)+'</b> '+esc(a.detail)+'</li>').join('')+'</ol><div class="coach-conditions">'+(guide.conditions||[]).map(c=>'<span>'+ (c.met?'✓ ':'○ ')+esc(c.label)+'</span>').join('')+'</div>');
    }
    else renderHTML(coach,'<span class="eyebrow">'+esc(modeNames[practiceMode()])+'</span><p>'+ (practiceMode()==='independent'?'先读工单，再独立选择设置；随时可以查看按键说明，完成后提交结果。':'自由操作与重复练习。顶部“试验台”使用独立副本，随时可以回到工作台继续操作。')+'</p>');
    $('review-panel').hidden=locked||!run;
    document.querySelector('[data-action="export-report"]').disabled=locked;
    if(locked||!run){
      rememberDetails(renderedReviewKey,$('review-content'));
      renderedReviewKey=null;
      $('review-content').innerHTML='';
      $('comparison-content').innerHTML='';
      comparisonKey=null;
      return;
    }
    if(!LAB.practice){
      $('review-content').innerHTML='<p>当前版本未载入复盘模块。</p>';
      return;
    }
    const report=LAB.practice.review(state,run.runId);
    rememberDetails(renderedReviewKey,$('review-content'));
    renderedReviewKey='review:'+run.runId;
    if(!report.available){
      $('review-content').innerHTML='<p>'+esc(report.reason||'尚无可复盘记录。')+'</p>';
      return;
    }
    const tags={
      pass:'满足',fail:'不满足',risk:'风险',unknown:'未验证',approximation:'近似',pending:'待检查'
    };
    $('review-content').innerHTML='<h3>'+esc(report.headline)+'</h3><p class="micro">'+esc(report.runId)+' · '+esc(report.eye)+' · '+esc(report.workpieceId)+'；工序 '+esc((report.process?.stages||[]).join(' → '))+'</p><p class="micro">'+esc(report.recoveryScope||'')+(report.appliesToCurrentStock?'':'；本记录已不是当前工件的最后一次加工，不能直接作为当前修正建议。')+'</p>'+(report.dimensions||[]).map(d=>'<details class="review-dimension"><summary><span class="review-tag '+esc(d.status)+'">'+esc(tags[d.status]||d.status)+'</span>'+esc(d.label)+'</summary><p>'+esc(d.id==='frame'?d.summary.replace(/\bPNT\b/g,LAB.locale.token('frame.PNT')):d.summary)+'</p>'+ (d.details||[]).map(text=>'<p class="micro">'+esc(text)+'</p>').join('')+(d.parameters?.length?'<table class="mini-table"><thead><tr><th>参数</th><th>本次值</th><th>要求 / 参考</th></tr></thead><tbody>'+d.parameters.map(p=>'<tr><td>'+esc(p.label)+'</td><td>'+esc(valueText(p.label==='框类别'&&p.value==='PNT'?LAB.locale.token('frame.PNT'):p.value))+' '+esc(p.unit||'')+'</td><td>'+(p.expected==null?'—':esc(valueText(p.label==='框类别'&&p.expected==='PNT'?LAB.locale.token('frame.PNT'):p.expected))+' '+esc(p.unit||''))+'</td></tr>').join('')+'</tbody></table>':'')+(d.eventRefs?.length?'<p class="micro">相关操作记录（需结合冻结参数判断）：</p><ul class="review-events">'+d.eventRefs.map(e=>'<li>#'+esc(e.n)+' · '+esc(e.type)+' · '+esc(e.text)+'</li>').join('')+'</ul>':'')+(d.recovery?'<p class="recovery-note"><b>'+esc(d.recovery.label)+'</b> '+esc(d.recovery.detail)+'</p>':'')+'</details>').join('')+(report.recovery?'<p class="recovery-note"><b>'+esc(report.recovery.label)+'</b> '+esc(report.recovery.detail)+'</p>':'')+'<details><summary>仍不能由本模型确定的结果</summary><ul>'+(report.unknown||[]).map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul></details><p class="micro">'+esc(typeof report.historyCoverage==='string'?report.historyCoverage:report.historyCoverage?.detail||'')+'</p>';
    restoreDetails(renderedReviewKey,$('review-content'));
    renderComparison();
  }
  function comparableRuns(){
    return (state.runs||[]).filter(run=>run.snapshot?.caseId===state.caseId&&run.snapshot?.eye===state.eye&&(practiceMode()!=='independent'||reviewed(run)));
  }
  function renderComparison() {
    const runs=comparableRuns(),key=state.caseId+':'+state.eye+':'+runs.map(run=>run.runId).join(',');
    if(comparisonKey!==key){
      comparisonKey=key;
      const options=runs.map(run=>'<option value="'+esc(run.runId)+'">'+esc(run.runId)+' · '+esc(run.workpieceId)+'</option>').join('');
      $('compare-first').innerHTML=options;
      $('compare-second').innerHTML=options;
      $('compare-first').value=runs[Math.max(0,runs.length-2)]?.runId||'';
      $('compare-second').value=runs.at(-1)?.runId||'';
    }
    $('compare-first').disabled=runs.length<2;
    $('compare-second').disabled=runs.length<2;
    if(runs.length<2){
      $('comparison-content').innerHTML='<p class="micro">本眼至少需要两次'+(practiceMode()==='independent'?'已提交的':'')+'加工记录。可修边，或取出工件、领取新毛坯后重做；其他眼记录不会混入比较。</p>';
      return;
    }
    const comparison=LAB.practice.compareRuns(state,$('compare-first').value,$('compare-second').value);
    if(!comparison.available){
      $('comparison-content').innerHTML='<p>'+esc(comparison.reason)+'</p>';
      return;
    }
    const table=(rows,output)=>rows?.length?'<div class="table-scroll"><table class="mini-table"><thead><tr><th>'+(output?'结果':'输入参数')+'</th><th>第一次</th><th>第二次</th>'+(output?'<th>变化</th>':'')+'</tr></thead><tbody>'+rows.map(row=>'<tr><td>'+esc(row.label)+'</td><td>'+esc(valueText(row.key==='frame'&&row.first==='PNT'?LAB.locale.token('frame.PNT'):row.first))+' '+esc(row.unit||'')+'</td><td>'+esc(valueText(row.key==='frame'&&row.second==='PNT'?LAB.locale.token('frame.PNT'):row.second))+' '+esc(row.unit||'')+'</td>'+(output?'<td>'+(row.delta==null?'—':esc(valueText(row.delta))+' '+esc(row.unit||''))+'</td>':'')+'</tr>').join('')+'</tbody></table></div>':'<p class="micro">'+(output?'可比较的数值结果没有变化。':'冻结输入没有变化。')+'</p>';
    $('comparison-content').innerHTML='<p class="comparison-stock">'+esc(comparison.stock?.label)+'</p>'+table(comparison.inputs,false)+table(comparison.outputs,true)+'<p class="micro">'+esc(comparison.attribution?.detail)+'</p>';
    const links=document.createElement('div');links.className='comparison-selects';
    for(const [slot,label] of [['first','第一次'],['second','第二次']])for(const [tool,title] of [['section','截面'],['assessment','分析']]){
      const button=document.createElement('button');button.type='button';button.textContent=label+'记录 · '+title;
      button.addEventListener('click',()=>{const id=$('compare-'+slot).value;if(!comparableRuns().some(r=>r.runId===id))return;inspectionRunId=id;sectionOwner='';sectionObservation=null;renderedAssessmentRun=null;workspaceUI.open(tool);render();LAB.localeView?.refresh();});links.append(button);
    }$('comparison-content').append(links);
  }
  // #endregion AUDIT:APP-08
  // #region AUDIT:APP-09 教學實驗、總重繪與支持範圍
  /* @audit
   * render 匯集各區顯示並安排動畫；圖解的參數變化只作用於實驗副本。
   */
  function diagramChanges(){return diagramLab.mode==='combined'?diagramLab.changes:diagramExperiment?[diagramExperiment]:[];}
  function diagramUndoPoint(){
    diagramLab.undo.push({base:diagramLab.base,source:diagramLab.source,mode:diagramLab.mode,baselineId:diagramLab.baselineId,changes:JSON.parse(JSON.stringify(diagramLab.changes)),draft:diagramExperiment&&{...diagramExperiment},study:diagramLab.study,topic:$('diagram-topic').value,section:$('diagram-section').value});
    if(diagramLab.undo.length>30)diagramLab.undo.shift();
  }
  function diagramLock(){
    if(diagramLab.base)return;
    diagramLab.source=JSON.parse(JSON.stringify(state));
    diagramLab.base=LAB.diagrams.capture(state);diagramLab.baselineId=++diagramBaselineSerial;
    diagramLab.note='已锁定完整输入、实体杯与材料历史；设备后续变化不会移动本次基准。';
  }
  function diagramClear(){diagramLab.changes=[];diagramExperiment=null;diagramLab.scan=null;diagramControlsKey=null;diagramScanKey='';}
  function renderDiagramRecords(){
    const rows=diagramLab.records,key=rows.map(r=>r.id).join(',');
    if(diagramRecordKey!==key){
      diagramRecordKey=key;
      const choices=rows.map(r=>'<option value="'+r.id+'">方案 '+r.id+' · '+esc(LAB.data.cases.find(c=>c.id===r.snapshot.caseId)?.title||'自定义工单')+' / '+r.snapshot.eye+' · '+esc(r.options.topic)+'</option>').join('');
      $('diagram-record-a').innerHTML=choices;$('diagram-record-b').innerHTML=choices;
      $('diagram-record-a').value=String(rows[Math.max(0,rows.length-2)]?.id||'');$('diagram-record-b').value=String(rows.at(-1)?.id||'');
    }
    $('diagram-records').dataset.localeIgnore='';
    $('diagram-records').textContent=LAB.learning.text(rows.length?'notebookNote':'notebookEmpty');
    const a=rows.find(r=>String(r.id)===$('diagram-record-a').value),b=rows.find(r=>String(r.id)===$('diagram-record-b').value);
    if(!a||!b){$('diagram-compare').innerHTML='';return;}
    if(a.baselineId!==b.baselineId||a.snapshot.eye!==b.snapshot.eye||a.options.topic!==b.options.topic||a.options.sectionIndex!==b.options.sectionIndex){$('diagram-compare').textContent='两份记录的基准、眼别、主题或截面不同，不能把差异归因于参数改动；请选择同一基准的方案。';return;}
    const names={inputX:'输入 x',inputY:'输入 y',actualX:'实际 x',actualY:'实际 y',requiredDiameter:'所需直径下界',margin:'保守径向余量',thickness:'边厚',frontWall:'前槽壁',rearWall:'后槽壁'};
    $('diagram-compare').innerHTML='<p>同一基准的方案结果对照；Δ = B − A，单位 mm。覆盖：'+esc(a.coverage.label)+' → '+esc(b.coverage.label)+'</p><div class="table-scroll"><table><thead><tr><th>量</th><th>A</th><th>B</th><th>Δ</th></tr></thead><tbody>'+Object.keys(names).filter(k=>Number.isFinite(a.after[k])&&Number.isFinite(b.after[k])).map(k=>'<tr><td>'+names[k]+'</td><td>'+n(a.after[k],3)+'</td><td>'+n(b.after[k],3)+'</td><td>'+n(b.after[k]-a.after[k],3)+'</td></tr>').join('')+'</tbody></table></div>';
  }
  function renderDiagramScan(){
    const scan=diagramLab.scan,box=$('diagram-scan-result'),D=LAB.diagrams;
    const field=scan?.field||$('diagram-field')?.value,recommended=D.recommendedScanMetric(field);
    $('diagram-scan-auto').textContent='自动推荐 · '+D.scanMetricLabels[recommended]+'（mm）';
    box.innerHTML=D.renderScan(scan,{metric:$('diagram-scan-metric').value,viewportWidth:box.clientWidth||$('diagram-content').clientWidth||600});
  }
  function renderDiagrams() {
    const locked=answersHidden();$('diagram-panel').hidden=locked;
    $('experiment-unavailable').hidden=!locked;
    if(locked){$('diagram-content').innerHTML='';$('diagram-controls').innerHTML='';diagramControlsKey=null;diagramKey=null;return;}
    const D=LAB.diagrams;if(!D){$('diagram-content').innerHTML='<p>图解模块尚未载入。</p>';return;}
    const base=diagramLab.base||state,diagramTopic=$('diagram-topic').value||'pd',changes=diagramChanges();
    const study=LAB.learning.experiment(diagramLab.study||diagramTopic);
    renderHTML($('diagram-purpose'),'<p><strong>'+esc(LAB.learning.tr(study.question))+'</strong></p><p>'+esc(LAB.learning.tr(study.hint))+'</p><p class="micro">'+esc(LAB.learning.text('experimentNote'))+'</p>');
    const preview=changes.length?D.experiment(base,changes,{topic:'pd'}):null;
    const controlState=diagramLab.mode==='combined'?(preview?.candidate||preview?.controlState||base):base;
    const baseModel=D.model(base,{topic:'height'});
    const baseValues={...baseModel.settings,...baseModel.parameters,...baseModel.settings.machining};
    for(const field of ['height','monoPD','eyePoint'])baseValues[field]=baseModel.settings[field][baseModel.eye];
    // BF controls may become available only in the trial. Their baseline still
    // comes from the locked parameters, never from the value being typed.
    const controls=D.controls(controlState,diagramTopic).map(c=>({...c,value:baseValues[c.field]??c.value}));
    $('diagram-layers').hidden=diagramTopic==='section';$('diagram-section-control').hidden=diagramTopic!=='section';
    if(!controls.some(c=>c.field===diagramExperiment?.field))diagramExperiment=null;
    const selected=controls.find(c=>c.field===diagramExperiment?.field)||controls[0];
    $('diagram-mode').value=diagramLab.mode;$('diagram-eye').value=baseModel.eye;
    $('diagram-height-form').value=baseModel.settings.heightForm;$('diagram-height-form').disabled=baseModel.settings.fpdForm==='EYEPOINT';
    $('diagram-pd-form').value=baseModel.settings.pdForm;$('diagram-pd-form').disabled=baseModel.settings.fpdForm==='EYEPOINT';
    $('diagram-frame').value=baseModel.settings.frame;$('diagram-cut-mode').value=baseModel.settings.mode;
    for(const option of $('diagram-cut-mode').options||[]){
      option.disabled=!E.support({...baseModel.settings,mode:option.value}).allowed;
    }
    $('diagram-baseline-status').textContent=(diagramLab.base?'锁定基准 #'+diagramLab.baselineId:'跟随设备基准')+' · '+(LAB.data.cases.find(c=>c.id===base.caseId)?.title||'自定义工单')+' · '+baseModel.eye+' 眼 · '+baseModel.settings.heightForm+' · '+(baseModel.geometry.hasPhysicalBlock?'已贴实体杯':'未制块，杯位为布局假设')+'。'+(baseModel.frozenCycle?'当前读取加工冻结输入。':'')+' '+diagramLab.note;
    const controlKey=JSON.stringify([base.caseId,baseModel.eye,diagramTopic,controls,selected?.field]);
    if(diagramControlsKey!==controlKey){
      diagramControlsKey=controlKey;const revision=++diagramControlRevision;
      $('diagram-controls').innerHTML=selected?'<div class="diagram-experiment"><label for="diagram-field">试验参数<select id="diagram-field">'+controls.map(c=>'<option value="'+esc(c.field)+'">'+esc(c.label)+'</option>').join('')+'</select></label><label for="diagram-value">试验值（当前基准 '+esc(selected.value)+'）'+(selected.options?'<select id="diagram-value">'+selected.options.map(o=>'<option value="'+esc(o)+'">'+esc(o)+'</option>').join('')+'</select>':'<input id="diagram-value" type="number" min="'+esc(selected.min)+'" max="'+esc(selected.max)+'" step="'+esc(selected.step)+'" value="'+esc(selected.value)+'">')+'</label><button type="button" class="quiet-button" data-action="diagram-reset">恢复当前基准</button></div>':'<p class="micro" role="status">'+esc(D.availability(base,diagramTopic))+'</p>';
      if(selected){
        $('diagram-field').value=selected.field;
        $('diagram-value').value=diagramLab.mode==='combined'?(diagramLab.changes.find(c=>c.field===selected.field)?.value??selected.value):(diagramExperiment?.value??selected.value);
        $('diagram-field').addEventListener('change',()=>{
          const field=controls.find(c=>c.field===$('diagram-field').value);diagramUndoPoint();
          diagramExperiment=field?{field:field.field,value:diagramLab.mode==='combined'?(diagramLab.changes.find(c=>c.field===field.field)?.value??field.value):field.value}:null;
          diagramLab.scan=null;diagramControlsKey=null;renderDiagrams();
        });
        const edit=()=>{
          if(revision!==diagramControlRevision)return;const field=controls.find(c=>c.field===$('diagram-field').value);if(!field)return;
          const next={field:field.field,value:$('diagram-value').value};
          if(JSON.stringify(next)===JSON.stringify(diagramExperiment))return;
          diagramUndoPoint();diagramExperiment=next;
          if(diagramLab.mode==='combined'){const index=diagramLab.changes.findIndex(c=>c.field===next.field);if(index<0)diagramLab.changes.push(next);else diagramLab.changes[index]=next;}
          diagramLab.scan=null;renderDiagrams();
        };
        $('diagram-value').addEventListener('input',edit);$('diagram-value').addEventListener('change',edit);
      }
    }
    const evidence=selected?.evidence||'',evidenceKind=evidence.includes('manual')?'输入范围':evidence==='derived'?'几何换算范围':'教学设定';
    $('diagram-parameter-evidence').textContent=selected?(selected.options?'可选：'+selected.options.join(' / '):'输入范围 '+n(selected.min,3)+'–'+n(selected.max,3)+' mm；步长 '+selected.step+' mm。')+' '+evidenceKind:'当前无可调参数。';
    const activeChanges=diagramChanges();
    $('diagram-change-list').innerHTML=activeChanges.length?'当前改动：'+activeChanges.map(c=>esc((['pd','height','blocking','section'].flatMap(t=>D.controls(controlState,t)).find(v=>v.field===c.field)?.label||c.field)+' = '+c.value)+(diagramLab.mode==='combined'?' <button type="button" data-action="diagram-remove" data-field="'+esc(c.field)+'">移除</button>':'')).join('；'):'';
    const options={topic:diagramTopic,sectionIndex:state.simulation?.index,sectionChoice:$('diagram-section').value,viewportWidth:Math.min(680,$('diagram-content').clientWidth||600),experiment:activeChanges.length?activeChanges:undefined,fixedScale:$('diagram-fixed-scale').checked,focus:$('diagram-focus').value,layers:{target:$('diagram-target').checked,blank:$('diagram-blank').checked,cup:$('diagram-cup').checked}};
    diagramViewState=base;diagramViewOptions=options;
    const key=JSON.stringify([base.caseId,base.eye,base.phase,inputId(base.snapshot),inputId(base.trace),base.settings,base.parameters,base.block,base.fixture,base.workpieces?.[base.eye]?.id,base.materialHistory?.length,base.workpieces?.[base.eye]?.materialHistory?.length,options]);
    if(key!==diagramKey){diagramKey=key;$('diagram-content').innerHTML=D.render(base,options);}
    const scanKey=JSON.stringify([diagramLab.baselineId,diagramTopic,selected?.field,selected?.min,selected?.max]);
    if(scanKey!==diagramScanKey){diagramScanKey=scanKey;if(selected&&!selected.options){$('diagram-scan-start').value=Number((Math.ceil((selected.min-1e-8)/selected.step)*selected.step).toFixed(8));$('diagram-scan-end').value=Number((Math.floor((selected.max+1e-8)/selected.step)*selected.step).toFixed(8));}}
    renderDiagramScan();renderDiagramRecords();
  }
  function diagramAction(action,button){
    const D=LAB.diagrams;
    if(action==='diagram-remove'){diagramUndoPoint();diagramLab.changes=diagramLab.changes.filter(c=>c.field!==button.dataset.field);if(diagramExperiment?.field===button.dataset.field)diagramExperiment=null;diagramLab.scan=null;diagramControlsKey=null;renderDiagrams();return;}
    if(action==='diagram-point'){$('diagram-focus').value=button.dataset.point;renderDiagrams();return;}
    if(action==='diagram-lock'){diagramLock();renderDiagrams();return;}
    if(action==='diagram-refresh'){diagramUndoPoint();diagramLab.base=null;diagramLab.source=null;diagramLab.note='已重新读取设备输入；旧方案仍保存在记录中。';diagramClear();if(diagramLab.mode==='combined')diagramLock();renderDiagrams();return;}
    if(action==='diagram-undo'){
      const undo=diagramLab.undo.pop();if(undo){Object.assign(diagramLab,{base:undo.base,source:undo.source,mode:undo.mode,baselineId:undo.baselineId,changes:undo.changes,scan:null,study:undo.study});$('diagram-topic').value=undo.topic;$('diagram-section').value=undo.section;diagramExperiment=undo.draft;diagramControlsKey=null;diagramLab.note='已撤销上一步。';}else diagramLab.note='没有可撤销的操作。';renderDiagrams();return;
    }
    if(action==='diagram-scan'){
      const field=$('diagram-field')?.value,start=$('diagram-scan-start').value,end=$('diagram-scan-end').value,count=$('diagram-scan-count').value;
      diagramLock();renderDiagrams();$('diagram-scan-start').value=start;$('diagram-scan-end').value=end;
      diagramLab.scan=D.scan(diagramViewState,diagramChanges(),field,start,end,count,diagramViewOptions);renderDiagramScan();return;
    }
    if(action==='diagram-save'){
      diagramLock();renderDiagrams();
      if(diagramLab.records.length>=20){diagramLab.note='已达到 20 份记录上限，请先导出。';renderDiagrams();return;}
      const model=D.model(diagramViewState,diagramViewOptions),options={...diagramViewOptions,experiment:undefined,sectionChoice:null,sectionIndex:model.sectionIndex};
      const record=D.record(diagramViewState,diagramChanges(),options,diagramLab.scan);
      if(record.available){
        record.id=diagramLab.recordId+1;record.baselineId=diagramLab.baselineId;record.createdAt=new Date().toISOString();
        if(!LAB.shell?.rememberDiagram?.(record))return;
        diagramLab.recordId=record.id;diagramLab.note='';
      }else diagramLab.note=record.reason;
      renderDiagrams();return;
    }
    if(action==='diagram-export'){
      const current=D.record(diagramViewState,diagramChanges(),diagramViewOptions,diagramLab.scan);
      downloadJSON(JSON.stringify({format:'LE9000-diagram-notebook',version:1,identity:LAB.identity,createdAt:new Date().toISOString(),records:diagramLab.records,current},null,2),'AFTERIMAGE-diagram-notebook.json');return;
    }
    if(action==='diagram-csv'){
      const scan=diagramLab.scan;if(!scan?.available){diagramLab.note='先运行一次有效的参数扫描。';renderDiagrams();return;}
      const keys=['inputX','inputY','actualX','actualY','requiredDiameter','requiredDiameterUpper','margin','frontWall','rearWall'];
      const lines=[['input_mm',...keys.map(k=>k+'_mm'),'coverage'].join(',')].concat(scan.rows.map(r=>[r.value,...keys.map(k=>Number.isFinite(r.metrics?.[k])?r.metrics[k]:''),r.coverage?.status||'undefined'].join(',')));
      downloadJSON(lines.join('\r\n'),'AFTERIMAGE-diagram-scan.csv','text/csv;charset=utf-8');return;
    }
  }
  /* @audit
   * [總重繪] 匯集工作台、LCD、教學和結果區，最後安排必要動畫；不是加工計算入口。
   */
  // 尺寸维护与冻结测量记录；输入框不随 render 重建，避免打断键盘输入。
  // #region AUDIT:APP-BEVEL 维护补偿的只读截面与冻结试片对照
  let bevelStudyKey='',bevelRunKey='';
  function renderBevelStudy(){
    const A=LAB.bevelAdjustment,locked=['running','stopped','awaiting'].includes(state.phase),editing=state.screen==='BEVEL_ADJUST';
    if(editing)$('bevel-study').open=true;
    const active=locked&&state.snapshot?state.snapshot:E.makeSnapshot(state),key=JSON.stringify([active,state.bevelMeasurements,answersHidden()]);
    if(key!==bevelStudyKey){
      bevelStudyKey=key;
      $('bevel-current').textContent='Bevel constant '+n(A.value(active),2)+' mm · '+LAB.locale.token('profile.PNT')+' '+n(active.settings.machining.pnt,2)+' mm · B CRV '+active.settings.machining.curveMode+'。'+(locked?'显示冻结加工条件。':'下一新试片的理论截面，未叠加旧切口；旧成品以底下的冻结测量记录为准。');
      const model=answersHidden()?null:E.machiningPreview(locked?active:{
        ...active,materialHistory:[]
      }),s=model?.kind==='bevel'&&model.valid?model.sections[model.thinIndex]:null;
      if(s){
        const zMin=Math.min(s.front,...s.profile.map(p=>p.z)),zMax=Math.max(s.back,...s.profile.map(p=>p.z)),depths=s.profile.map(p=>p.x),dMin=Math.min(...depths),dMax=Math.max(...depths);
        const scale=Math.min(320/Math.max(.01,zMax-zMin),125/Math.max(.01,dMax-dMin)),x=z=>200+(z-(zMin+zMax)/2)*scale,y=depth=>107.5+(depth-(dMin+dMax)/2)*scale;
        const target=s.curveApex+active.settings.machining.pnt+s.tiltShift;
        const path=s.profile.map((p,i)=>(i?'L':'M')+x(p.z).toFixed(2)+','+y(p.x).toFixed(2)).join('')+'Z';
        $('bevel-profile').innerHTML='<svg viewBox="0 0 400 220" role="img" aria-label="薄处尖边截面：左前侧右后侧，虚线目标，实线校正后尖顶" style="display:block;width:100%;max-height:220px"><text x="40" y="24" fill="currentColor" font-size="14">前侧 FRONT</text><text x="360" y="24" text-anchor="end" fill="currentColor" font-size="14">后侧 REAR</text><defs><clipPath id="bevel-preview-cut"><rect x="0" y="35" width="400" height="145"/></clipPath></defs><path clip-path="url(#bevel-preview-cut)" d="'+path+'" fill="none" stroke="currentColor" stroke-width="2"/><path d="M'+x(target)+' 40V180" stroke="var(--muted)" stroke-dasharray="4 4"/><path d="M'+x(s.apex)+' 40V180" stroke="var(--paper-accent)" stroke-width="2"/><text x="200" y="208" text-anchor="middle" fill="currentColor" font-size="12">两轴同一比例 · 虚线：指定位置　实线：校正后位置</text></svg><p class="micro">薄处 '+n(s.angle,1)+'° · 边厚 '+n(s.thickness,2)+' mm · 尖顶距前 '+n(s.frontMargin,2)+' / 后 '+n(s.rearMargin,2)+' mm。'+(!model.geometryFits?'当前截面存在离边或切口冲突，请检查；不提供成品合格结论。':'截面读取与工作台相同的计算模型。')+'</p>';
      }
      else $('bevel-profile').innerHTML='<p class="micro">'+(answersHidden()?'提交本眼记录后显示教学截面对照。':model?.kind==='bevel'?'当前尖边截面超出模型边界，不能绘制可靠结果。':'平边和沟槽不应用此补偿。')+'</p>';
      $('bevel-comparison').innerHTML=answersHidden()?'<p>提交本眼记录后显示复测。</p>':state.bevelMeasurements.slice(-8).map(m=>'<article class="source-note bevel-measurement"><b>'+esc(m.runId)+' / '+m.eye+' · 薄处 '+n(m.angle,1)+'°</b><p>目标距前 '+n(m.target,2)+' · 实测 '+n(m.measured,2)+' · 目标偏差 '+n(m.error,2)+' mm</p><p>边厚中点 '+n(m.midpoint,2)+' · 居中偏差 '+n(m.centerError,2)+' mm（负偏前、正偏后）</p><p>加工时校正 '+n(m.correction,2)+' · '+LAB.locale.token('profile.PNT')+' '+n(m.pnt,2)+' mm · '+esc(m.curveMode)+'</p></article>').join('')||'<p class="micro">完成试加工并取片后记录；校正后使用新试片再次测量。</p>';
    }
    const runKey=(demo?'demo:'+demo.definition.id:'practice')+'|'+state.caseId+'|'+state.runs.map(r=>r.runId+':'+r.workpieceId).join('|');
    if(runKey!==bevelRunKey){
      bevelRunKey=runKey;
      const trials=state.runs.filter(r=>A.trial(r));
      $('bevel-run').innerHTML=trials.map(r=>'<option value="'+esc(r.runId)+'">'+esc(r.runId)+' · '+r.eye+' · '+esc(r.workpieceId)+'</option>').join('');
      $('bevel-run').value=trials.at(-1)?.runId||'';
      $('bevel-measured').value='';
    }
    const selectedRun=state.runs.find(r=>r.runId===$('bevel-run').value);
    const hidden=answersHidden()||practiceMode()==='independent'&&!reviewed(selectedRun);
    const t=hidden?null:A.trial(selectedRun),can=!!t&&!locked&&!state.mounted&&!E.isChuckClosed(state)&&!['SIZE_ADJUST','BEVEL_ADJUST'].includes(state.screen)&&(!demo||demo.status==='practice');
    $('bevel-run').disabled=locked||!!demo&&demo.status!=='practice';
    $('bevel-measured').disabled=!can;
    $('bevel-measured').max=t?String(t.thickness):'200';
    document.querySelector('[data-action="bevel-read"]').disabled=!can||!t?.available;
    document.querySelector('[data-action="bevel-measure"]').disabled=!can;
    document.querySelector('[data-action="bevel-cancel"]').disabled=!editing||!!demo&&demo.status!=='practice';
    $('bevel-measure-hint').textContent=t&&!answersHidden()?'本次试片薄处 '+n(t.angle,1)+'°，边厚 '+n(t.thickness,2)+' mm。'+(t.standard&&t.centeredTarget?'符合本例低度单光、目标居中的复测条件。':'该工单不满足本例低度单光且目标居中的条件；不可据此把所有尖边强行调到中点。')+(t.available?'可读取虚拟截面。':'缺料、旧切口或尖边不完整，仅接受人工检查记录。'):'完成尖边加工并取片后可记录薄处位置；独立练习需先提交。';
  }
  // #endregion AUDIT:APP-BEVEL
  let sizeStudyKey='',sizeRunKey='';
  function renderSizeStudy(){
    const A=LAB.sizeAdjustment,locked=['running','stopped','awaiting'].includes(state.phase),editing=state.screen==='SIZE_ADJUST';
    if(editing)$('size-study').open=true;
    const active=locked&&state.snapshot?state.snapshot:state,g=locked?E.geometry(active):currentGeometry();
    const key=JSON.stringify([g.points,g.outputPoints,active.settings.siz,A.bank(active.settings),A.value(active,'FINISH'),A.roughMargin(active),A.effectiveSize(active),state.sizeMeasurements,answersHidden()]);
    if(key!==sizeStudyKey){
      sizeStudyKey=key;
      renderHTML($('size-current'),'<span>'+esc('当前类别 '+A.bank(active.settings)+' · SIZ '+n(active.settings.siz,2)+' · Finish '+n(A.value(active,'FINISH'),2)+' · Rough '+n(A.value(active,'ROUGH'),2)+' mm。教学输入域：Finish −2～+2，Rough 0～2，步长 0.05 mm；初值 0 为教学零点。')+'</span> <span>抛光净补偿</span> '+n(LAB.polishing.net(active,'size'),2)+' mm · <span>合计尺寸补偿</span> '+n(A.effectiveSize(active),2)+' mm。');
      const rough=E.compensated(g.points,A.effectiveSize(active)+A.roughMargin(active)),wanted=E.compensated(g.points,active.settings.siz);
      const scale=140/Math.max(1,...rough.map(p=>Math.abs(p.x)),...rough.map(p=>Math.abs(p.y)));
      const path=ps=>ps.map((p,i)=>(i?'L':'M')+(180+p.x*scale).toFixed(2)+','+(150-p.y*scale).toFixed(2)).join('')+'Z';
      $('size-outline').innerHTML='<svg viewBox="0 0 360 300" role="img" aria-label="目标、粗磨终点与精磨终点轮廓" style="display:block;width:100%;max-height:180px"><path d="'+path(rough)+'" stroke="var(--muted)" stroke-dasharray="3 5" fill="none"/><path d="'+path(wanted)+'" stroke="currentColor" fill="none"/><path d="'+path(g.outputPoints)+'" stroke="var(--paper-accent)" stroke-dasharray="8 3" fill="none"/></svg><p class="micro">实线：含 SIZ 的目标；短虚线：粗磨终点；长虚线：精磨终点。粗磨余量直径 '+n(A.roughMargin(active),2)+' mm（0.50 mm 教学基准＋Rough）；图形按同一比例显示。</p>';
      $('size-comparison').innerHTML=answersHidden()?'<p>提交本眼加工记录后显示尺寸对照。</p>':state.sizeMeasurements.slice(-8).map(m=>'<article class="source-note"><b>'+esc(m.runId)+' / '+esc(m.eye)+' / '+esc(m.bank)+'</b><p>目标 '+n(m.target,2)+' · 实测 '+n(m.measured,2)+' · 偏差 '+n(m.error,2)+' mm</p><p>加工时 SIZ '+n(m.siz,2)+' · Finish '+n(m.finish,2)+' · Rough '+n(m.rough,2)+' mm</p></article>').join('')||'<p class="micro">尚无测量记录。完成一次加工，取片后记录测量，再校正并复测。</p>';
    }
    const runKey=(demo?'demo:'+demo.definition.id:'practice')+'|'+state.caseId+'|'+state.runs.map(r=>r.runId+':'+r.workpieceId).join('|');
    if(runKey!==sizeRunKey){
      sizeRunKey=runKey;
      $('size-run').innerHTML=state.runs.map(r=>'<option value="'+esc(r.runId)+'">'+esc(r.runId)+' · '+r.eye+' · '+esc(r.workpieceId)+'</option>').join('');
      $('size-run').value=state.runs.at(-1)?.runId||'';
      $('size-measured').value='';
    }
    const run=state.runs.find(r=>r.runId===$('size-run').value);
    const hidden=answersHidden()||practiceMode()==='independent'&&!reviewed(run);
    const d=hidden?null:A.dimensions(run),can=!!d&&!locked&&!state.mounted&&!E.isChuckClosed(state)&&!editing&&(!demo||demo.status==='practice');
    $('size-run').disabled=locked||!!demo&&demo.status!=='practice';
    $('size-measured').disabled=!can;
    for(const action of ['size-read','size-measure'])document.querySelector('[data-action="'+action+'"]').disabled=!can;
    document.querySelector('[data-action="size-read"]').disabled=!can||!d?.available;
    document.querySelector('[data-action="size-cancel"]').disabled=!editing||!!demo&&demo.status!=='practice';
    $('size-caliper').textContent=d&&!answersHidden()?'目标宽度 '+n(d.target,2)+' mm；'+(d.available?'点击“读取虚拟卡尺”取得此记录成品宽度。':'缺料、改框或已有切口：不能用目标外形代替成品，请输入人工测量，或换新毛坯试加工。'):'完成加工后可测量；独立练习须先提交本眼记录。';
  }
  function render() {
    renderToolControls();
    renderInspectionSelectors();
    $('device-model-label').textContent='TYPE '+LAB.identity.branding.model+(state.deviceType==='PLB-2R'?'':' · Type PC');
    document.querySelector('[data-action="pol"]').setAttribute('aria-pressed',String(LAB.polishing.enabled(state)));
    polishingStudy.render(state,{answersHidden:answersHidden(),blocked:!!demo&&demo.status!=='practice'});
    renderCase();
    renderLCD(currentGeometry());
    renderWorkflow();
    renderFeedback();
    renderResult();
    renderHelp();
    renderStage();
    renderSectionStudy();
    renderSectionHistory();
    renderPractice();
    renderDiagrams();
    renderAssessment();
    $('history-list').innerHTML = answersHidden()?'<li>独立练习的详细操作记录在提交后开放；保存练习仍保留完整操作。</li>':state.history.slice(-20).reverse().map(entry => `<li><span>${String(entry.n).padStart(2,'0')} / ${entry.eye} / ${esc(entry.type)}</span>${esc(entry.text)}</li>`).join('') || '<li>尚未进行操作。这里显示最近 20 条；保存练习可保留完整可恢复的操作记录。</li>';
    $('workpiece-status').textContent = '当前工件 ' + (state.workpieces?.[state.eye]?.id || state.eye) + ' · ' + (state.workpieces?.[state.eye]?.status === 'processed' ? '已加工' : state.caseData.lens.existingContour?'待改框旧片':'毛坯');
    renderDemo();
    renderSizeStudy();
    renderBevelStudy();
    maintenanceStudy.render(state,{
      answersHidden:answersHidden(),blocked:!!demo&&demo.status!=='practice'
    });
    renderOperationGuide();
    renderWorkspace();
    ensureAnimation();
    LAB.shell?.changed?.();
  }
  function showSupport() {
    const rows = [
    ['已验证环境','Windows 上的 Edge 无头浏览器；以 file:// 打开离线单文件','自动化覆盖启动、路由、存档与练习流程；不等同于人工实机操作验收'],
    ['待验证环境','真实文件夹授权与权限保持、其他浏览器完整流程、人工双击启动及浏览器缩放','文件夹后端已验证接口契约；真实目录权限与跨浏览器行为仍须实际验收'],
    ['显示模型','固定逻辑视框、等比缩放、杯上方向及倾斜基准标记','比例、基准标记和旋转节奏为教学显示约定。'],
    ['设备配置','IRIS PRECISION · V · FE-100，内置描形器、CE-1 外部定位教学','独立教学配置'],
    ['面板','按键分组、布局／菜单／参数、内部记忆、长按与按键说明','Size / Bevel / AXIS / PD adjustment 与 Wheel dressing 已开放；菜单预览不启动设备'],
    ['定位','ACT / PAS / BF，单眼与双眼 PD、中心 / BT / PD 高度、Eye point','已实现；部分规则为标注的近似'],
    ['病例与样本',D.cases.length + ' 个病例，'+D.frames.length+' 种独立框形，单光 / 双光 / 渐进，6 类材料','数据驱动；虚构教学样本'],
    ['加工','AUT / GUI / EX、平边、NYL 沟槽；GUI / EX 测量后等待截面确认','工序模拟；球面、曲线及截面为几何近似'],
    ['几何','连续二次曲线与有误差界限的采样；实际轮廓毛坯覆盖','SIZ 采用径向补偿近似'],
    ['工件与记录','成品与预览分开；RETOUCH 保留同件修边记录；新毛坯有独立编号','单机内存状态；可手动保存练习'],
    ['材料','按材料类别解释粗磨轮用途；实际工件与面板选项分开','不预测切削、开裂或真实加工质量'],
    ['玻璃安全','玻璃镜片的倒角与操作安全要求','截面计算不能代替实物边缘检查'],
    ['POL / SFB / SOFT','FE-100 支持非玻璃尖边／平边抛光；PC 保留无效 POL；SFB 与 GLS SOFT 保留','不预测切削质量；倒角形状为公开几何模型'],
    ['FC 换框','新框与旧片分别描形、叠合、定位和实际轮廓缺料检查','旧片为独立工件；数值近似和定位错误保留'],
    ['操作员参数','四组 SIZ 初值、Reverse PC / GLS、BF Side / Height','参数参与状态与几何；未公开的步长、时序单独标注'],
    ['半眼（浅框）夹具','附件选择、LCD 标记、START 确认与独立干涉检查','使用合成附件外廓进行二维干涉检查'],
    ['框弯与重复加工','合成三维框槽拟合 F CRV；既有沟槽 / 倒角残留截面','无三维数据保留缺值；材料只去除，不重新补齐'],
    ['尺寸维护','16 组 Finish / Rough 分类、试加工测量与前后对照','范围、零点、径向补偿和卡尺读数均由教学模型定义'],
    ['尖边维护','独立 Bevel constant、前后方向、截面联动、试片测量与复测示范','范围、零点和恒定轴向补偿为教学约定'],
    ['轴位与定位维护','六组轴位常数、PD 常数、平磨倾角；独立设备误差、冻结测量与新试片复测','TABO 与几何角反号交叉核对，PD 等分及倾角投影为教学近似'],
    ['砂轮修整','空载开罩、工具核对、供水、湿棒接触、冲洗、STOP；SFB 伸缩及 RETOUCH 清洗喷嘴','塑料粗磨禁止修整、开槽无需修整；FE-100 增加 WA4000 抛光轮流程，不预测锋利度或磨耗'],
    ['未支持','其余维修与校准、砂轮磨损、切削力、热力学和真实装配质量','不生成伪精确结果；不赋予设备额外检测能力'],
    ['学习方式','引导步骤、独立工单练习、自由探索；提交后复盘与同眼记录对照','操作提示与学习评价分别显示'],
    ['试验台','顶部第二页；锁定基准、单变量／组合试验、独立条件、参数扫描、方案记录和 A/B 对照','同一计算模型的副本；不写入设备；采样变化区间不是精确临界值；本页方案须单独导出'],
    ['练习文件','本地操作记录保存与验证重放；自定义工单随会话保存','规则 5–21 须确认重算副本；FE-100 从规则 20 起受支持；无需联网或在线账户'],
    ['布局LCD','LCD 视向、PAS 双去心、高度引线、内部记忆状态与左右周长','MIN向上取整为教学约定；PNT按平均水平宽度变化联动FPD'],
    ['自定义工单','左右PD、处方、毛坯、表面、独立轮廓、框槽及线径输入','受限JSON；工单与机器输入分离，未认证为实测数据'],
    ['描形误差实验','采集比例、旋转及 FPD 读数偏差影响下一次采集；真实工单保持不变','教学误差注入与标准件校准分别操作；改变条件不回写已载入轮廓'],
    ['描形器校准','□45 标准框／标准模板、L＋R 入口、超差确认／取消、重新描形及 Length 复验','比例补偿、标准件图形和时序为教学模型，不证明实机精度'],
    ['定量教学分析','自动平滑路径、单光近轴棱镜与轴位、外缘累计体积、装配几何','公开工程模型；未知输入保留未知，不预测真实加工质量']
    ];
    $('support-content').innerHTML = `<p>软件版本 ${esc(LAB.identity.displayVersion)}。</p><table class="support-table"><thead><tr><th>范围</th><th>内容</th><th>适用边界</th></tr></thead><tbody>${rows.map(row => '<tr>' + row.map(value => `<td>${esc(value)}</td>`).join('') + '</tr>').join('')}</tbody></table><p>面板 MIN 是输入布局的几何参考。病例真值、实际制块与操作设置分别保存；设备不会拥有额外的临床判断或错误检测能力。</p><p>二维定位教学阈值 0.10 mm 不是成镜验收标准。动画结束只代表模拟加工完成，不能证明倒角、装配、真实表面或安全质量合格。</p><p>“保存练习”生成可恢复的操作会话；“导出结果报告”分别列出当前设置与加工快照，不能用于恢复练习。</p>`;
    $('support-dialog').showModal();
  }
  // #endregion AUDIT:APP-09
  // #region AUDIT:APP-10 自訂工單表單與量化分析
  /* @audit
   * 表單輸入經 workorders.validate 轉成獨立病例；結果分析從完成 run 讀取。
   */
  let jobDraft=null,jobDraftGeneration=0;
  // 草稿的关闭、重开、人工编辑和后续导入都使旧文件读取失效。
  // close is queued by the browser. A previous dialog lifetime may deliver it
  // after a new open/read has started; openJobEditor already invalidated the
  // previous lifetime, so that delayed notification must not cancel the new one.
  $('job-dialog').addEventListener('close',()=>{if(!$('job-dialog').open)jobDraftGeneration++;});
  ['input','change'].forEach(type=>$('job-dialog').addEventListener(type,event=>{
    if(event.target.id!=='job-file')jobDraftGeneration++;
  }));
  const assessmentCache=new WeakMap();
  let renderedAssessmentRun=null;
  function plainClone(value){
    return JSON.parse(JSON.stringify(value));
  }
  function openJobEditor(){
    if(['running','stopped','awaiting'].includes(state.phase)){
      showTeaching('请先完成当前加工，再建立新工单。');
      return;
    }
    invalidateSessionRead();
    jobDraftGeneration++;
    jobDraft=plainClone(state.caseData.customWorkorderSpec||LAB.workorders.defaults());
    if(!state.caseData.customWorkorderSpec)jobDraft.title=LAB.locale.text(jobDraft.title);
    renderJobForm();
    $('job-status').textContent='编辑草稿不会改变当前设备。';
    $('job-dialog').showModal();
  }
  function renderJobForm(){
    const d=jobDraft,frame=d.frame.id?D.frames.find(f=>f.id===d.frame.id):d.frame;
    const number=(id,label,value,step='.1',extra='')=>'<label for="job-'+id+'">'+label+'<input id="job-'+id+'" type="number" step="'+step+'" value="'+esc(value??'')+'" '+extra+'></label>';
    const select=(id,label,items,value)=>'<label for="job-'+id+'">'+label+'<select id="job-'+id+'">'+items.map(([key,text])=>'<option value="'+esc(key)+'"'+(key===value?' selected':'')+'>'+esc(text)+'</option>').join('')+'</select></label>';
    const eyes=['R','L'].map(eye=>{
      const rx=d.lens.prescription[eye],s=d.lens.surface?.[eye];
      return '<fieldset class="job-eye"><legend>'+eye+' · '+(eye==='R'?'右眼':'左眼')+'</legend><div class="job-grid">'+number(eye+'-sphere','SPH 球镜 / D',rx.sphere,'.25')+number(eye+'-cylinder','CYL 柱镜 / D',rx.cylinder,'.25')+number(eye+'-axis','AXIS · TABO 轴位 / °',rx.axis,'1','min="0" max="180"')+number(eye+'-add','ADD 下加光 / D',rx.add,'.25')+number(eye+'-pd','单眼 PD / mm',d.placement.monoPD[eye],'.25')+number(eye+'-height','定位高度 / mm',d.placement.height[eye])+number(eye+'-blank','圆毛坯直径 / mm',d.lens.blankDiameter[eye])+number(eye+'-blank-x','毛坯中心相对参考点 x / mm',d.lens.blankCenterOffset[eye].x)+number(eye+'-blank-y','毛坯中心相对参考点 y / mm',d.lens.blankCenterOffset[eye].y)+'</div><label class="job-check"><input id="job-'+eye+'-surface" type="checkbox"'+(s?' checked':'')+'> 声明独立的合成球面与厚度输入</label><div class="job-grid">'+number(eye+'-front','前表面半径 / mm（留空为平面）',s?.frontRadius,'1')+number(eye+'-back','后表面半径 / mm（留空为平面）',s?.backRadius,'1')+number(eye+'-thickness','中心厚度 / mm',s?.centerThickness??3)+'</div></fieldset>';
    }).join('');
    const assembly=d.frame.assembly;
    const assemblyForm='<details class="job-assembly"><summary>声明工单装配条件（可选）</summary><p class="micro">默认未知，不自动推断真实镜框或线径。选择模型后，下方初始值仅是教学示例，请按要研究的条件修改。它们属于工单实体数据，不是磨边机菜单。</p>'+select('assembly-kind','装配几何模型',[['none','未知 · 不计算嵌合'],['bevel-slot','全框 · 三角槽与尖边'],['cord','NYL · 圆形尼龙线与沟槽']],assembly?.kind||'none')+'<div id="job-slot-fields" class="job-grid">'+number('slot-depth','框槽深度 / mm',assembly?.slotDepth??1.2)+number('slot-halfwidth','框槽半宽 / mm',assembly?.slotHalfWidth??1.2)+number('slot-center','槽轴向中心 z / mm',assembly?.axialCenter??1.5)+'</div><div id="job-cord-fields" class="job-grid">'+number('cord-diameter','尼龙线直径 / mm',assembly?.diameter??.5)+number('cord-engagement','要求最小埋入深度 / mm',assembly?.minimumEngagement??.25)+'</div><div id="job-tolerance-fields" class="job-grid">'+number('assembly-tolerance','声明最小间隙 / 轮廓容差 / mm',assembly?.tolerance??.05,'.01')+'</div><p class="micro">z 相对镜片参考点的前表面顶点、向后为正；全周同一槽中心是简化假设。几何留隙不证明夹持力或装配可靠性。</p></details>';
    $('job-form').innerHTML='<label class="job-name" for="job-name">工单名称<input id="job-name" value="'+esc(d.title)+'" maxlength="80"></label><div id="job-frame-preview"></div><div class="job-grid">'+select('frame','镜框样本',[...D.frames.map(f=>[f.id,f.name]),...(!d.frame.id?[['__custom','已导入独立左右眼轮廓']]:[])],d.frame.id||'__custom')+number('dbl','DBL 方框法鼻梁距 / mm',d.frame.dbl??frame.dbl)+select('lens-type','镜片类型',[['SV','SV 单光'],['BF','BF 平顶双光'],['PAL','PAL 渐进定位']],d.lens.type)+select('material','实体镜片材料',D.materials.map(m=>[m.code,m.code+' · '+m.name]),d.lens.material)+select('height-reference','工单高度基准',[['bottom','BT · 轮廓整体最低点'],['PD','PD · 定位点正下方边缘'],['center','CENTER · 框心水平线']],d.placement.heightReference)+number('density','声明的实际密度 / g·cm⁻³（可留空）',d.lens.densityGcm3,'.01')+'</div><p class="micro">坐标 +x 为佩戴者右方、+y 向上；左右单眼 PD 独立保存。处方与球面壳是分开的已有属性，不能用此表面宣称还原该处方光学设计。半径正负遵循截面模型，留空为平面，取消勾选则数据未知。</p><div class="job-eyes">'+eyes+'</div><div class="job-grid">'+number('segment-width','BF 子片宽度 / mm',d.lens.segmentWidth??28)+'</div>'+assemblyForm+'<p class="micro">自由轮廓和边缘截面目标可在下方完整 JSON 中输入。缺少装配数据时，装配分析明确显示未验证。</p>';
    // Set selected values explicitly: native controls and the deterministic DOM
    // harness share the same behavior without relying on option serialization.
    $('job-frame').value=d.frame.id||'__custom';
    $('job-lens-type').value=d.lens.type;
    $('job-material').value=d.lens.material;
    $('job-height-reference').value=d.placement.heightReference;
    $('job-assembly-kind').value=assembly?.kind||'none';
    const updateAssemblyFields=()=>{
      const kind=$('job-assembly-kind').value;
      $('job-slot-fields').hidden=kind!=='bevel-slot';
      $('job-cord-fields').hidden=kind!=='cord';
      $('job-tolerance-fields').hidden=kind==='none';
    };
    $('job-assembly-kind').addEventListener('change',updateAssemblyFields);
    updateAssemblyFields();
    const previewFrame=()=>{
      const selected=D.frames.find(f=>f.id===$('job-frame').value)||d.frame;
      const dbl=Number($('job-dbl').value);
      return {...selected,dbl:$('job-dbl').value.trim()!==''&&Number.isFinite(dbl)&&dbl>=0&&dbl<=40?dbl:selected.dbl};
    };
    const framePreview=LAB.frameView.mount($('job-frame-preview'),previewFrame(),{choose:id=>{
      $('job-frame').value=id;
      $('job-frame').dispatchEvent(new Event('change',{bubbles:true}));
    }});
    $('job-dbl').addEventListener('input',()=>framePreview.update(previewFrame()));
    $('job-json').value=LAB.workorders.exportJSON(d);
    $('job-frame').addEventListener('change',()=>{
      const f=D.frames.find(v=>v.id===$('job-frame').value);
      if(f)$('job-dbl').value=f.dbl;
      $('job-assembly-kind').value='none';
      updateAssemblyFields();
      framePreview.update(previewFrame());
      $('job-status').textContent='镜框已更换。原装配条件已取消，请按新框重新声明；未开始新工单。';
    });
    $('job-lens-type').addEventListener('change',()=>{
      const sv=$('job-lens-type').value==='SV';
      ['R','L'].forEach(eye=>{
        if(sv)$('job-'+eye+'-add').value=0;
        else if(Number($('job-'+eye+'-add').value)<=0)$('job-'+eye+'-add').value=2;
      });
      $('job-status').textContent='镜片类型已在草稿中改变；ADD 已设为该类型的教学起点，请核对。设备尚未改变。';
    });
  }
  function readJobForm(){
    const d=plainClone(jobDraft),num=(id,nullable=false)=>{
      const value=String($('job-'+id).value).trim();
      if(nullable&&value==='')return null;
      if(value===''||!Number.isFinite(Number(value)))throw new Error('字段 '+id+' 需要有限数值。');
      return Number(value);
    };
    d.title=$('job-name').value;
    const selected=$('job-frame').value;
    if(selected!=='__custom'&&selected!==d.frame.id){
      d.frame={
        id:selected
      };
      delete d.edgeProfile;
    }
    const assemblyKind=$('job-assembly-kind').value;
    d.frame.assembly=assemblyKind==='bevel-slot'?{
      kind:assemblyKind,slotDepth:num('slot-depth'),slotHalfWidth:num('slot-halfwidth'),axialCenter:num('slot-center'),tolerance:num('assembly-tolerance')
    }:assemblyKind==='cord'?{
      kind:assemblyKind,diameter:num('cord-diameter'),minimumEngagement:num('cord-engagement'),tolerance:num('assembly-tolerance')
    }:null;
    d.frame.dbl=num('dbl');
    d.lens.type=$('job-lens-type').value;
    d.lens.material=$('job-material').value;
    d.lens.densityGcm3=num('density',true);
    d.placement.heightReference=$('job-height-reference').value;
    d.lens.surface={
    };
    ['R','L'].forEach(eye=>{
      d.lens.prescription[eye]={
        sphere:num(eye+'-sphere'),cylinder:num(eye+'-cylinder'),axis:num(eye+'-axis'),add:num(eye+'-add')
      };
      d.placement.monoPD[eye]=num(eye+'-pd');
      d.placement.height[eye]=num(eye+'-height');
      d.lens.blankDiameter[eye]=num(eye+'-blank');
      d.lens.blankCenterOffset[eye]={
        x:num(eye+'-blank-x'),y:num(eye+'-blank-y')
      };
      d.lens.surface[eye]=$('job-'+eye+'-surface').checked?{
        frontRadius:num(eye+'-front',true),backRadius:num(eye+'-back',true),centerThickness:num(eye+'-thickness')
      }:null;
    });
    if(!d.lens.surface.R&&!d.lens.surface.L)d.lens.surface=null;
    if(d.lens.type==='BF')d.lens.segmentWidth=num('segment-width');
    else delete d.lens.segmentWidth;
    return LAB.workorders.validate(d);
  }
  function jobAction(action){
    try{
      if(action==='custom-job'){
        openJobEditor();
        return;
      }
      if(action==='close-job'){
        jobDraftGeneration++;
        $('job-dialog').close();
        return;
      }
      if(action==='import-job'){
        $('job-file').click();
        return;
      }
      if(action==='load-job-json'){
        jobDraftGeneration++;
        jobDraft=plainClone(LAB.workorders.importJSON($('job-json').value));
        renderJobForm();
        $('job-status').textContent='JSON 已校验并填入草稿。设备未改变；检查后点击“开始此工单”。';
        return;
      }
      const spec=readJobForm();
      if(action==='refresh-job-json'){
        $('job-json').value=LAB.workorders.exportJSON(spec);
        $('job-status').textContent='已用当前表单更新 JSON 草稿。';
        return;
      }
      if(action==='export-job'){
        downloadJSON(LAB.workorders.exportJSON(spec),'AFTERIMAGE-workorder.json');
        $('job-status').textContent='工单草稿已生成 JSON；它定义新工单，不包含加工操作记录。';
        return;
      }
      if(action==='apply-job'){
        const next=S.createCustom(spec,practiceMode(),state.deviceType);
        replacePractice(()=>{
        jobDraftGeneration++;
        updateState(next,true);
        dirty=true;
        viewMode='setup';
        diagramExperiment=null;
        comparisonKey=null;
        renderCaseOptions();
        syncWorkbench(false);
        $('job-dialog').close();
        render();
        showTeaching('已开始自定义工单。机器从统一默认值起步；实体工件与目标单独保存，工单不会自动填入机器，请通过面板手动设定。');
        },'开始自定义工单');
      }
    }
    catch(error){
      $('job-status').textContent='工单未应用：'+LAB.locale.errorText(error);
    }
  }
  async function importJobFile(file){
    if(!file)return;
    const generation=sessionGeneration,draftGeneration=++jobDraftGeneration;
    const current=()=>generation===sessionGeneration&&draftGeneration===jobDraftGeneration&&!demo&&$('job-dialog').open;
    try{
      if(file.size>LAB.workorders.limits.maxBytes)throw new Error('工单超过 96 KiB 导入上限。');
      const text=await file.text();
      if(!current())return;
      jobDraft=plainClone(LAB.workorders.importJSON(text));
      renderJobForm();
      $('job-status').textContent='工单已读入草稿；核对后开始新练习。';
    }
    catch(error){
      if(current())$('job-status').textContent='导入失败：'+LAB.locale.errorText(error)+' 当前工单与设备保持不变。';
    }
  }
  function traceSetupAction(reset=false){
    const ids={
      scaleX:'trace-scale-x',scaleY:'trace-scale-y',rotation:'trace-rotation',fpdError:'trace-fpd-error'
    },event={
      type:'TRACE_SETUP'
    };
    try{
      for(const [field,id]of Object.entries(ids)){
        const value=reset?(field.startsWith('scale')?1:0):String($(id).value).trim();
        if(value===''||!Number.isFinite(Number(value)))throw new Error('描形教学设置不能留空或使用非数值。');
        event[field]=Number(value);
      }
      send(event);
      syncTraceControls();
    }
    catch(error){
      showTeaching('描形设置未应用：'+LAB.locale.errorText(error));
    }
  }
  function renderCalibrationReading(){
    const input=$('tc-check-value'),value=input.value.trim()===''?NaN:Number(input.value);
    const result=LAB.tracerCalibration.judgeReading(value,$('tc-check-kind').value);
    // Keep canonical sentences separate from numerical readouts so the DOM
    // translator can reverse language changes without treating Japanese as source.
    renderHTML($('tc-check-result'),result?
      '<span>'+(result.passed?'读数在允许范围内；仍须完成其他复验。':'读数超差，请检查标准件与放置方向，重新校准后复验。')+'</span> <span>周长偏差</span> '+n(result.error,3)+' mm / ±'+n(result.tolerance,2)+' mm':'请输入有效的复验周长。');
  }
  for(const id of ['tc-check-kind','tc-check-value'])$(id).addEventListener('input',()=>{renderCalibrationReading();LAB.localeView?.refresh();});
  function syncTraceControls(){
    const t=state.traceSetup||{
      scaleX:1,scaleY:1,rotation:0,fpdError:0
    };
    $('trace-scale-x').value=t.scaleX;
    $('trace-scale-y').value=t.scaleY;
    $('trace-rotation').value=t.rotation;
    $('trace-fpd-error').value=t.fpdError;
  }
  function analysisFor(run){
    if(assessmentCache.has(run))return assessmentCache.get(run);
    const a=LAB.assessment?.evaluate(run),g=run.result.geometry,lens=run.snapshot.caseData.lens,surface=lens.surface?.[run.snapshot.eye]||lens.surface;
    let removal=null;
    if(!lens.existingContour&&surface?.centerThickness&&g.valid&&g.coverage?.covered&&!g.coverage?.boundaryUncertain){
      const localCenter=E.rotate(surface.center||{
        x:0,y:0
      },g.angle);
      removal=LAB.machining.materialRemoval({
        surface:{
          ...surface,center:{
            x:g.actualReference.x+localCenter.x,y:g.actualReference.y+localCenter.y
          }
        },blank:{
          diameter:g.blankDiameter,center:g.blankCenter
        },outlinePoints:g.outputPoints,densityGcm3:lens.densityGcm3??null
      });
    }
    const result={
      assessment:a,removal,removalUnavailable:!g.coverage?.covered||g.coverage?.boundaryUncertain?'毛坯未完整覆盖或位于数值边界，不把缺失材料计算成成品体积。':null,material:LAB.machining.materialProfile(lens.material,run.snapshot.settings,run.snapshot.parameters)
    };
    assessmentCache.set(run,result);
    return result;
  }
  function renderAssessment(){
    $('assessment-panel').hidden=answersHidden();
    const box=$('assessment-content');
    if(answersHidden()){
      box.innerHTML='';
      renderedAssessmentRun=null;
      return;
    }
    const run=inspectionRun()||finishedRun();
    if(run&&renderedAssessmentRun===run)return;
    renderedAssessmentRun=run;
    if(!run){
      box.innerHTML='<p class="micro">完成本眼加工后，使用冻结记录分别计算：单光近轴棱镜与轴位影响、实际材料的加工规则、外缘累计去除体积、目标轮廓与已声明装配条件。缺少输入的项目会保留为未知。</p>';
      return;
    }
    const data=analysisFor(run),a=data.assessment,o=a?.optics,assembly=a?.assembly,outline=assembly?.outline,engagement=assembly?.engagement,v=data.removal,m=data.material;
    const status=value=>({
      measured:'仅报告轮廓差，未设判定公差','within-model-tolerance':'轮廓差在教学容差内','outside-model-tolerance':'轮廓差超出教学容差','within-model-clearance':'满足声明的几何间隙','insufficient-model-clearance':'声明的几何间隙不足',pass:'满足声明的几何条件',fail:'不满足声明的几何条件',met:'满足声明的几何条件',unmet:'不满足声明的几何条件',unknown:'输入或模型不足',unspecified:'未声明判定条件',uncertain:'位于数值边界，待复核'
    })[value]||value;
    const list=items=>'<ul>'+(items||[]).map(item=>'<li>'+esc(item)+'</li>').join('')+'</ul>';
    const optics=o?.available?'<dl class="analysis-metrics"><div><dt>定位差 x / y</dt><dd>'+n(o.displacementMm.x,3)+' / '+n(o.displacementMm.y,3)+' mm</dd></div><div><dt>在目标参考点的诱导棱镜</dt><dd>'+n(o.prism.magnitude,3)+' Δ</dd></div><div><dt>水平 / 垂直基底</dt><dd>'+esc(o.prism.horizontalBase)+' '+n(Math.abs(o.prism.x),3)+' / '+esc(o.prism.verticalBase)+' '+n(Math.abs(o.prism.y),3)+' Δ</dd></div><div><dt>方向最大功率差</dt><dd>'+n(o.rotation.maxMeridionalDifferenceD,3)+' D</dd></div><div><dt>实际 TABO 轴位 / 轴差</dt><dd>'+(o.rotation.actualAxisTABO==null?'不适用 · 无柱镜轴位':n(o.rotation.actualAxisTABO,1)+'° / '+n(o.rotation.axisErrorDegrees,1)+'°')+'</dd></div></dl><p class="micro">BI 鼻侧、BO 颞侧；BU 上、BD 下。方向功率差来自镜片转动，不代表磨边改变镜片处方。</p><details><summary>公式、坐标和适用域</summary><p class="formula">'+esc(o.formula)+'</p><p class="micro">'+esc(o.coordinateConvention)+'</p>'+list(o.limits)+'</details>':'<p class="micro">'+esc(o?.reason||'尚无适用的光学输入。')+'</p>';
    const requirements=assembly?.sectionRequirements;
    const requirementHTML=requirements?'<details><summary>工单边缘截面要求 · '+esc(status(requirements.status))+'</summary><p class="micro">'+esc(requirements.detail)+'</p><table class="mini-table"><thead><tr><th>要求</th><th>实际 / 目标</th><th>状态</th></tr></thead><tbody>'+(requirements.checks||[]).map(c=>'<tr><td>'+esc(c.label)+'</td><td>'+n(c.actual,3)+(Number.isFinite(c.actualMaximum)?' ~ '+n(c.actualMaximum,3):'')+' / '+n(c.expected,3)+' '+esc(c.unit)+'</td><td>'+esc(({
      met:'符合',unmet:'不符合',unknown:'未知',unspecified:'未声明'
    })[c.status]||c.status)+'</td></tr>').join('')+'</tbody></table></details>':'';
    const fit=outline?.available?'<dl class="analysis-metrics"><div><dt>目标 / 成品轮廓最大偏差区间</dt><dd>'+n(outline.hausdorffLowerMm,3)+' ~ '+n(outline.hausdorffUpperMm,3)+' mm</dd></div><div><dt>周长差 / 面积差</dt><dd>'+n(outline.perimeterDifferenceMm,3)+' mm / '+n(outline.areaDifferenceMm2,2)+' mm²</dd></div></dl><p class="micro">'+esc(status(outline.status))+'；'+(Number.isFinite(outline.toleranceMm)?'当前声明教学公差 '+n(outline.toleranceMm,3)+' mm。':'未声明装配公差，不作合格判定。')+'</p>':'<p class="micro">'+esc(outline?.reason||'目标轮廓与工件数据不足。')+'</p>';
    const engage=engagement?.available?'<p><b>'+esc(engagement.kind==='bevel-slot'?'尖边 / 框槽':'沟槽 / 尼龙线')+'：</b>'+esc(status(engagement.status))+'</p><dl class="analysis-metrics">'+(engagement.kind==='bevel-slot'?'<div><dt>最小轴向 / 径向余量</dt><dd>'+n(engagement.minimumAxialClearanceMm,3)+' / '+n(engagement.radialClearanceMm,3)+' mm</dd></div>':'<div><dt>沟宽与线径差</dt><dd>'+n(engagement.diametralClearanceMm,3)+' mm</dd></div><div><dt>最小嵌入量 / 目标余量</dt><dd>'+n(engagement.minimumEngagementMm,3)+' / '+n(engagement.engagementMarginMm,3)+' mm</dd></div>')+'</dl><p class="micro">'+esc(engagement.note)+'</p><details><summary>装配模型边界</summary>'+list(engagement.limits)+'</details>':'<p class="micro">'+esc(engagement?.reason||'未提供独立框槽或尼龙线尺寸，未验证实际嵌合。')+'</p>';
    const volume=v?.valid?'<dl class="analysis-metrics"><div><dt>原毛坯 / 当前轮廓壳体积</dt><dd>'+n(v.blankVolumeMm3,1)+' / '+n(v.retainedVolumeMm3,1)+' mm³</dd></div><div><dt>累计外缘去除体积</dt><dd>'+n(v.removedVolumeMm3,1)+' mm³</dd></div><div><dt>累计外缘去除质量</dt><dd>'+(v.removedMassG==null?'未知 · 未声明密度':n(v.removedMassG,3)+' g')+'</dd></div></dl><p class="micro">从原圆毛坯到本次轮廓的累计外缘估计，不是本次追加切削量；不含尖边、沟槽、倒角和旧切口。</p><details><summary>体积积分与误差范围</summary>'+list(v.assumptions)+'<p class="micro">'+'积分粗细两级差值估计 '+n(v.quadrature?.estimatedDifferenceMm3,5)+' mm³；这是数值差值估计，不是严格误差上界。'+(v.quadrature?.maxDepthReached?'部分区域达到积分细分上限。':'')+'</p></details>':'<p class="micro">'+esc(run.snapshot.caseData.lens.existingContour?'旧片换框没有已知原圆毛坯，不计算去除体积。':data.removalUnavailable||v?.issues?.map(i=>i.message).join('；')||'缺少完整球面厚度输入，不生成体积或质量。')+'</p>';
    box.innerHTML='<p class="analysis-record">冻结加工记录 '+esc(run.runId)+' · '+esc(run.workpieceId)+' · '+run.snapshot.eye+'。面板后续修改不会改写这些计算。</p>'+inspectionOverviewHTML(run.result)+'<details class="inspection-unknown"><summary>未知与未验证</summary>'+list(run.result.unknown)+'</details><details class="inspection-analysis"><summary>详细计算、公式与来源</summary><div class="analysis-grid"><section><h3>单光近轴光学</h3>'+optics+'</section><section><h3>轮廓与装配几何</h3>' +fit+engage+requirementHTML+geometryEvidenceHTML(a?.traceGeometry,a?.processingRange)+'</section><section><h3>材料加工条件</h3><p>实体材料 <b>'+esc(m.material)+'</b>；设备选择 <b>'+esc(run.snapshot.settings.material)+'</b>。</p><p class="micro">'+(m.material!==run.snapshot.settings.material?'材料选择不一致；设备档位不会改变工件。':'工件与材料档一致。')+'</p>' +list(m.notes)+'<details class="physical-evidence"><summary>物理效果：哪些仍未建模？</summary>'+list(a?.physicalEvidence?.unmodeled)+'<p class="micro">'+esc(a?.physicalEvidence?.scope)+'</p></details>'+'<p class="micro">依据：'+esc(m.evidence)+'</p></section><section><h3>累计外缘去除量</h3>'+volume+'</section></div></details><p class="analysis-boundary">这些项目分别成立，不构成整副眼镜合格结论。真实视力、佩戴舒适度、应力、夹持力、表面质量及装配可靠性仍需实物验证。</p>';
  }
  // #endregion AUDIT:APP-10
  // #region AUDIT:APP-11 下載、報告、存檔與恢復
  /* @audit
   * Blob 下載在本機完成；結果報告不可當練習匯入；舊版遷移需明確重放副本。
   */
  function downloadJSON(text, filename, mime='application/json;charset=utf-8') {
    const blob = new Blob([text], {
      type:mime
    });
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  /* @audit
   * [報告用途] 匯出可閱讀的目前設定與凍結加工記錄；格式不同於 session 存檔，不能用來恢復練習。
   */
  function exportReport() {
    const payload = {
      schema: 'LE9000-LAB/result-report', schemaVersion: 1, software: 'AFTERIMAGE '+LAB.identity.displayVersion,
      purpose: '结果报告，仅供查看与追溯。恢复操作请使用“保存练习”生成的会话文件。',
      device: LAB.identity.branding,
      profile: LAB.polishing.profiles[state.deviceType||'PC'].title,
      currentSetup: {
        caseId:state.caseId, eye:state.eye, phase:state.phase, view:viewMode, practiceMode:practiceMode(), reviewedRunIds:state.reviewedRunIds,
        settings:state.settings, parameters:state.parameters, sizeAdjustment:state.sizeAdjustment,sizeMeasurements:state.sizeMeasurements,bevelAdjustment:state.bevelAdjustment,bevelMeasurements:state.bevelMeasurements,maintenance:state.maintenance,fixture:state.fixture, physicalBlock:state.block, workpieces:state.workpieces,
        polishing:state.polishing||null,tracerCalibration:state.tracerCalibration,traceSetup:state.traceSetup,
        trace:state.trace,pendingTrace:state.pendingTrace,traceRig:state.traceRig||null,service:state.service
      },
      processedRuns: (state.runs || []).map(run => ({
        runId:run.runId,workpieceId:run.workpieceId,
        snapshot:run.snapshot,result:run.result,teachingAnalysis:analysisFor(run)
      })),
      recentHistory: state.history,
      historyCoverage:{retentionLimit:120,retained:state.history.length,firstSequence:state.history[0]?.n??null,lastSequence:state.history.at(-1)?.n??null,completeFromStart:!state.history.length||state.history[0].n<=1}
    };
    downloadJSON(JSON.stringify(payload,null,2), 'AFTERIMAGE-report-' + state.caseId + '.json');
    showTeaching('结果报告已生成：当前设置与各次实际加工快照分别保存。它不是可恢复的练习文件。');
  }
  function saveSession() {
    try {
      downloadJSON(S.export(controller), 'AFTERIMAGE-session-' + state.caseId + '.json');
      $('save-status').textContent='JSON 下载已发起；下载不能证明文件已落盘，未保存标记保持。';
      showTeaching('练习文件已生成。通过“恢复练习”可重新载入；浏览器外观偏好不属于加工状态。');
    }
    catch(error) {
      showTeaching('未能保存练习：' + LAB.locale.errorText(error));
    }
  }
  /* @audit
   * [恢復交易] S.import 成功後才替換 state；舊規則先顯示明確重放選擇，取消不影響目前練習。
   */
  function invalidateSessionRead() {
    sessionGeneration++;
    pendingLegacyText=null;
    $('legacy-restore').hidden=true;
  }
  function applyRestoredSession(text, options) {
    try {
      const restored=S.import(text,options);
      if(replacementGuard&&!options?.confirmed){
        const generation=sessionGeneration;
        replacementGuard(()=>{if(generation===sessionGeneration)applyRestoredSession(text,{...options,confirmed:true});},'导入练习 JSON');return;
      }
      const before=controller,wasDirty=dirty,previous={payload:S.export(controller),observe(reviewedRunIds=[]){return LAB.playerProgress.observe(before.state,{started:playerStarted(before),reviewedRunIds});}};
      replacementActive=true;
      try{
        invalidateSessionRead();updateState(restored,true);dirty=true;replacementNotice?.({previous,imported:true});
      }catch(error){updateState(before,true);dirty=wasDirty;renderCaseOptions();syncWorkbench(true);throw error;}
      finally{replacementActive=false;}
      diagramExperiment=null;
      comparisonKey=null;
      pendingLegacyText=null;
      $('legacy-restore').hidden=true;
      viewMode=state.workpieces?.[state.eye]?.status==='processed'&&finishedRun()?'finished':'setup';
      renderCaseOptions();
      syncWorkbench(true);
      render();
      showTeaching(restored.migration?'已按新版规则重放旧练习副本；结果可能与旧版本不同，请重新检查并另存。原文件未改动。':'练习已恢复。若文件保存于加工中，已自动暂停；确认状态后可按 START 继续。');
    }
    catch(error) {
      if(error.code==='LEGACY_CONFIRMATION_REQUIRED') {
        pendingLegacyText=text;
        $('legacy-restore').hidden=false;
        $('legacy-restore-note').textContent=LAB.locale.errorText(error);
        showTeaching('这份旧记录需要按新版规则重新计算。请阅读保存区的说明后选择；当前练习保持不变。');
      }
      else showTeaching('恢复失败：'+LAB.locale.errorText(error)+' 当前练习保持不变。');
    }
  }
  async function restoreSession(file) {
    if(!file)return;
    invalidateSessionRead();
    const generation=sessionGeneration;
    if(file.size>1024*1024){
      showTeaching('练习文件超过 1 MiB，未读取。当前练习保持不变。');
      return;
    }
    try{
      const text=await file.text();
      if(generation===sessionGeneration&&!demo)applyRestoredSession(text);
    }
    catch(error){
      if(generation===sessionGeneration&&!demo)showTeaching('恢复失败：'+LAB.locale.errorText(error)+' 当前练习保持不变。');
    }
  }
  // #endregion AUDIT:APP-11
  // #region AUDIT:APP-12 按鍵說明與動作路由
  /* @audit
   * activate 將 data-action 轉成受限事件；幫助模式只解釋按鍵，不執行加工。
   */
  const keyHelp = {
    trace:['描形按键','L / 双眼 / R 分别启动对应的镜框描形。衬片右眼用左键、左眼用右键；模板按同侧键。镜框按住 3 秒进入半自动描形，手动放针后按双眼描形键继续。','tracing','3-5～3-6、4-5、4-9'],
    material:['LENS','短按依次选择 PLA / HPL / PC / GLS / ACR / TRX。GLS 且非 BF 时按住约 1 秒切换 SOFT，不会同时切换材料。','soft','3-7、4-58'],
    frame:['FRAME','选择 MTL / CEL / PNT / NYL；与 MODE 共同决定加工方式。改变材料选择不会改变工件本身。','materials','3-7'],
    mode:['MODE','切换当前镜框类型允许的 AUT / GUI / EX / 平边模式。GUI / EX 测量后停在截面页，调整后再 START；NYL 可进行自动或引导沟槽。','processModes','3-7'],
    pol:['POL','FE-100：加工前开启／关闭尖边或平边抛光，GLS 禁止。Type PC 上此键不工作。加工中不能改变已冻结的抛光设置。','panel','3-8'],
    fc:['FC','先描新框并 DATA SET，再启用 FC。ACT 中先保留原定位制块，再以 PATTERN 单眼键描旧片，厚线为旧片、细线为新框；比较全轮廓覆盖。FC 中 DATA SET 不起作用。','frameChanging','3-8、4-50～4-52'],
    eye:['R/L','指定加工右眼 R 或左眼 L；切换加工对象不等于重新描形，也不修改病例瞳距。','pd','3-8'],
    screen:['MENU','短按依次切换布局、MENU、参数交换页。AUT 粗磨期间可切换布局与尖边显示；其余加工阶段不切换。布局页按住 5 秒保存初始显示形式。','panel','3-8、5-7'],
    form:['SELECT','布局页切换当前输入形式；模拟页无光标时跳转最薄 / 最厚处，CRV 光标处切换数值 / FRNT / REAR / Ratio，TILT 处设置倾斜基准。AUT 粗磨中可请求进入 GUI。','panel','3-8、4-12～4-17'],
    load:['DATA SET','短按读取描形数据。在 MEM 光标处长按约 1 秒，出现确认提示后载入已存轮廓。','memory','3-8、5-9'],
    up:['▲','向上移动当前画面的光标；模拟页在无光标、CRV、PNT及当前可用项目间选择。不会直接调整数值。','panel','3-8'],down:['▼','向下移动当前画面的光标；模拟页可移到无光标位置，以便用加减键查看整圈截面。不会直接调整数值。','panel','3-8'],
    minus:['−','减小当前项目的值，MEM 中选择地址。模拟页无光标时启动逆时针截面旋转；旋转中再次按加减即停止。','panel','3-8～3-10'],plus:['＋','增大当前项目的值，MEM 中选择地址。模拟页无光标时启动顺时针截面旋转；旋转中再次按加减即停止。','panel','3-8～3-10'],
    retouch:['RETOUCH','对已完成且仍满足夹持条件的同一工件执行修边。先减小 SIZ，再按 RETOUCH；已磨掉的材料不能恢复。','retouch','3-8、4-60～4-61'],
    sfb:['SFB','切换安全倒角模式及指示灯。MENU 中 Groove & SFB 设置前后缘模式和倒角量；R 对尖边为后缘、对平边为前后两缘。截面图显示相应切除。','sfb','3-8～3-10'],
    clamp:['CHUCK','未装镜片时也可合拢或张开夹具，空载合拢不算完成装夹。已装镜片时须先开罩并扶稳镜片，再夹紧或松开。加工期间夹具锁定；空载行程为示意。','safety','3-8、4-22'],
    start:['START','开始或继续加工；GUI / EX 等待时确认截面，薄片提示时进入沟槽模拟；LAYOUT 的 MEM 光标处存储数据。当前状态决定含义。','memory','3-8、5-9'],
    stop:['STOP','停止加工；薄片提示时取消当前路径。停止不会清空参数，也不会把已经磨掉的材料还原。','panel','3-8']
  };
  function explainKey(button) {
    const action=button.dataset.action;
    const base = keyHelp[action] || ['操作说明','此项目暂无预设按键解释。','panel','3-7～3-8'];
    const context=LAB.guidance.current(state),contextual=['form','up','down','minus','plus','screen','start','stop'].includes(action)||state.screen==='DRESSING'&&['cover','sfb','retouch'].includes(action);
    const maintenanceKey=state.screen==='DRESSING'?{
      up:LAB.maintenance.dressingNavigationHint,down:LAB.maintenance.dressingNavigationHint,
      minus:LAB.maintenance.dressingNavigationHint,plus:LAB.maintenance.dressingNavigationHint,
      start:'修整模式：首次 START 启动砂轮与供水；运行中 START 切换修整供水。湿棒接触前停水，撤棒后供水冲洗；倒角轮先按 SFB 伸出。',
      stop:'修整模式：STOP 停水、停转并收回倒角轮；只记录已完成接触与冲洗的循环，不宣告真实砂轮质量合格。',
      sfb:'修整模式：先选安全倒角轮及白色 WA320K，按 SFB 伸出倒角轮并启动供水。STOP 收回；此处不会切换镜片倒角选项。',
      retouch:'修整模式：RETOUCH 关闭或恢复加工室清洗喷嘴。它和 START 控制的修整供水分开，此处不执行镜片修边。',
      form:'修整模式：先 STOP，再 SELECT 退出返回 MENU。运行中不能直接退出。',
      screen:'修整模式：先 STOP，再 MENU 返回菜单；再按两次 MENU 回布局。',
      cover:'修整前打开隔音罩、取出镜片并张开夹具。此维护模式允许开罩空载转动；先 STOP 才能关罩，正常加工仍要求关罩。'
    }
    [action]:null;
    const entry=maintenanceKey?[base[0],maintenanceKey,'wheelDressing','8-1～8-4']:contextual?[base[0],context[1]+' 按键通则：'+base[1],LAB.guidance.actionTopic(state,action)||base[2],context[3]]:base;
    const box = $('key-help');
    box.hidden = false;
    box.innerHTML = '<h3>'+esc(entry[0])+'</h3><p>'+esc(entry[1])+'</p><small>当前为说明模式，设备状态未改变。</small>';
    help(topics.some(item=>item.id===entry[2])?entry[2]:'panel');
    showTeaching(entry[0]+'：'+entry[1]+'（说明模式，未操作设备）');
    // Explicit help opens the nonmodal reference window. Returning to operation
    // restores the inspected key; help mode still intercepts device actions.
    box.tabIndex=-1;
    revealLearning('key-help',button);
  }
  /* @audit
   * [事件路由] 從固定 data-action 分派到設備事件或本地 UI 操作；panelHelpMode 啟用時先轉成說明並返回。
   */
  function activate(button,holdMs=0) {
    const action = button.dataset.action;
    if(action==='view-machine'||action==='view-tracer'){
      handlingMode=action==='view-tracer'?'tracer':'machine';
      if(workspaceUI){workspaceUI.manualView(handlingMode);return;}
      renderHandling();
      return;
    }
    if(action==='rough-compare'){
      const changed=button.getAttribute('aria-pressed')!=='true';
      button.setAttribute('aria-pressed',String(changed));
      $('rough-comparison').textContent='固定 SIZ 0、Finish 0；Rough '+(changed?'+0.20':'0.00')+' mm → 粗磨预留直径 '+(changed?'0.70':'0.50')+' mm，精磨目标仍为 50.00 mm。此对照不操作机器。';
      $('rough-comparison-plot').innerHTML='<svg viewBox="0 0 360 115" role="img" aria-label="局部余量放大对照，最终边缘不动"><path d="M80 20V80" stroke="currentColor" stroke-width="3"/><path d="M130 20V80" stroke="var(--muted)" stroke-dasharray="3 3"/><path d="M'+(changed?150:130)+' 20V80" stroke="var(--paper-accent)" stroke-width="3"/><text x="10" y="105" fill="currentColor" font-size="12">左：最终边缘　虚线：原粗磨　亮线：当前粗磨</text><text x="165" y="48" fill="currentColor" font-size="12">局部余量同尺度放大</text><text x="165" y="68" fill="currentColor" font-size="12">径向 '+(changed?'0.35':'0.25')+' mm</text></svg>';
      return;
    }
    if(action==='dressing-tools-jump'||action==='dressing-panel-jump'){
      if(state.screen!=='DRESSING')return;
      if(action==='dressing-tools-jump'){
        workspaceUI?.open('maintenance');
        $('maintenance-study').open=true;
        $('dressing-tools').focus({
          preventScroll:true
        });
        $('dressing-tools').scrollIntoView({
          behavior:'instant',block:'start'
        });
      }
      else{
        workspaceUI?.reveal(document.querySelector('[data-machine-keyboard]'));
        document.querySelector('[data-machine-keyboard]').focus({
          preventScroll:true
        });
        $('lcd').scrollIntoView({
          behavior:'instant',block:'start'
        });
      }
      return;
    }
    if(action==='study-jump'){
      const id=button.dataset.study;
      if(!['size-study','bevel-study','maintenance-study'].includes(id))return;
      const node=$(id);
      workspaceUI?.reveal(node);
      node.open=true;
      node.querySelector('summary').focus({
        preventScroll:true
      });
      node.scrollIntoView({
        behavior:'instant',block:'start'
      });
      return;
    }
    if(action?.startsWith('demo-')){
      demoAction(button);
      return;
    }
    if(demo&&demoBlockedActions.has(action))return;
    if(['custom-job','close-job','apply-job','import-job','export-job','load-job-json','refresh-job-json'].includes(action)){
      jobAction(action);
      return;
    }
    if(action==='trace-setup'||action==='trace-setup-reset'){
      traceSetupAction(action==='trace-setup-reset');
      return;
    }
    if (action === 'panel-help') {
      panelHelpMode = !panelHelpMode;
      $('panel-help-toggle').setAttribute('aria-pressed',String(panelHelpMode));
      $('panel-help-toggle').textContent=panelHelpMode?'退出说明 · 恢复操作':'查看按键说明';
      document.querySelector('.faithful-panel').setAttribute('data-help-mode',String(panelHelpMode));
      if(!panelHelpMode)$('key-help').hidden=true;
      if(!panelHelpMode)renderFeedback();
      renderWorkflow();
      if(panelHelpMode)showTeaching($('panel-mode-note').textContent);
      return;
    }
    if (panelHelpMode && (button.hasAttribute('data-device-key')||state.screen==='DRESSING'&&action==='cover')) {
      explainKey(button);
      return;
    }
    if (action === 'support') {
      showSupport();
      return;
    }
    if(action==='model-new'){
      if(demo||state.mounted||E.isChuckClosed(state)||['running','stopped','awaiting'].includes(state.phase)||state.maintenance.dressing.running||state.maintenance.dressing.coasting>0){showTeaching('先结束示范、停止并取片，再切换练习型号。');return;}
      const type='PLB-2R';
      const next=controller.workorder?S.createCustom(controller.workorder,practiceMode(),type):S.create(state.caseId,practiceMode(),type);
      replacePractice(()=>{updateState(next,true);$('settings-dialog').close();render();},'切换设备型号');return;
    }
    if (action === 'settings') {
      if(globalThis.AfterimagePreferences)globalThis.AfterimagePreferences.open(button);
      else $('settings-dialog').showModal();
      return;
    }
    if (action === 'close-support') {
      $('support-dialog').close();
      return;
    }
    if (action === 'export-report') {
      if(answersHidden()){
        showTeaching('请先提交本眼记录，再导出包含教学结果的报告。');
        return;
      }
      exportReport();
      return;
    }
    if (action === 'submit-review') {
      if(!finishedRun())return;
      send({
        type:'SUBMIT_REVIEW'
      });
      viewMode='finished';
      render();
      return;
    }
    if(action==='pol-demo'||action==='pol-practice'){startDemo('polish-calibration',action==='pol-practice');return;}
    if(action==='pol-circle'||action==='pol-square'){
      if(demo||state.mounted||E.isChuckClosed(state)||['running','stopped','awaiting'].includes(state.phase)||state.screen==='DRESSING'){showTeaching('先结束示范、停止并取片，再建立标准试片练习。');return;}
      const next=S.createCustom(LAB.polishing.standard(action==='pol-square'?'square':'circle'),practiceMode(),'PLB-2R');
      replacePractice(()=>{updateState(next,true);render();},'开始抛光标准片练习');return;
    }
    if(polishingStudy.action(action))return;
    if(maintenanceStudy.action(action))return;
    if(action==='bevel-read'||action==='bevel-measure'){
      if(button.disabled)return;
      const run=state.runs.find(r=>r.runId===$('bevel-run').value),t=LAB.bevelAdjustment.trial(run);
      if(!t)return;
      if(action==='bevel-read'){
        $('bevel-measured').value=n(t.actual,2);
        $('bevel-measure-hint').textContent='虚拟截面距前 '+n(t.actual,2)+' mm；确认后点击记录尖边测量。';
      }
      else {
        send({
          type:'BEVEL_MEASURE',runId:run.runId,value:$('bevel-measured').value
        });
        $('bevel-measure-hint').textContent=state.feedback.text;
      }
      return;
    }
    if(action==='size-read'||action==='size-measure'){
      if(button.disabled)return;
      const run=state.runs.find(r=>r.runId===$('size-run').value),measurement=LAB.sizeAdjustment.dimensions(run);
      if(!measurement)return;
      if(action==='size-read'){
        $('size-measured').value=n(measurement.actual,2);
        $('size-caliper').textContent='虚拟卡尺：'+n(measurement.actual,2)+' mm；确认后点击记录测量。';
      }
      else {
        send({
          type:'SIZE_MEASURE',runId:run.runId,value:$('size-measured').value
        });
        $('size-caliper').textContent=state.feedback.text;
      }
      return;
    }
    if(action.startsWith('diagram-')&&action!=='diagram-reset'){diagramAction(action,button);return;}
    if (action === 'diagram-reset') {
      diagramUndoPoint();diagramClear();
      diagramExperiment=null;
      diagramControlsKey=null;
      renderDiagrams();
      return;
    }
    if (action === 'save-session') {
      saveSession();
      return;
    }
    if (action === 'restore-legacy') {
      if(pendingLegacyText)applyRestoredSession(pendingLegacyText,{
        allowLegacyReplay:true
      });
      return;
    }
    if (action === 'cancel-legacy') {
      invalidateSessionRead();
      return;
    }
    if (action === 'restore-session') {
      $('session-file').click();
      return;
    }
    if (action === 'view-setup' || action === 'view-finished') {
      viewMode = action === 'view-finished' && finishedRun() ? 'finished' : 'setup';
      renderStage();
      renderResult();
      renderHelp();
      renderSectionStudy();
      renderSectionHistory();
      return;
    }
    if (action === 'toggle-learning') {
      setLearningCollapsed(!learningCollapsed, true);
      return;
    }
    let machineEvent;
    if(action==='tc-install')machineEvent={type:'TC_INSTALL',fixture:$('tc-fixture').value};
    else if(action==='tc-setup')machineEvent={type:'TC_SETUP',kind:$('tc-fixture').value==='PATTERN'?'PATTERN':'FRAME',value:$('tc-drift').value.trim()===''?NaN:Number($('tc-drift').value)};
    else if (action === 'trace') machineEvent = {
      type:'TRACE_RUN',side:button.dataset.side,source:$('trace-source').value
    };
    else if(action==='trace-install')machineEvent={
      type:'TRACE_INSTALL',source:$('trace-source').value,eye:$('tracing-eye').value,mount:$('tracing-mount').value,rigidity:$('tracing-rigidity').value
    };
    else if (action === 'block') machineEvent = {
      type:'BLOCK',mode:$('block-mode').value,dx:$('block-dx').value,dy:$('block-dy').value,angle:$('block-angle').value,cup:$('cup-select').value
    };
    else if (action === 'up' || action === 'down') machineEvent = {
      type:'CURSOR',direction:action === 'up' ? -1 : 1
    };
    else if (action === 'minus' || action === 'plus') machineEvent = {
      type:'ADJUST',direction:action === 'minus' ? -1 : 1
    };
    else if(action==='reset')machineEvent={
      type:'RESET',caseId:state.caseId,practiceMode:practiceMode()
    };
    else machineEvent = {
      type:({
        screen:'MENU',form:'SELECT',load:'DATA_SET'
      })[action] || action.replace(/-/g,'_').toUpperCase()
    };
    if(holdMs)machineEvent.holdMs=holdMs;
    send(machineEvent);
  }
  document.addEventListener('click', event => {
    const documentLink=event.target.closest?.('a[href]');
    if(documentLink&&LAB.shell?.departure?.().busy&&new URL(documentLink.href,location.href).pathname!==location.pathname){event.preventDefault();event.stopImmediatePropagation();return;}
    const pageLink=event.target.closest('[data-page]');
    if(pageLink&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey&&(!event.button||event.button===0)){
      event.preventDefault();
      if(pageLink.closest('#settings-dialog'))$('settings-dialog').close();
      navigate(pageLink.dataset.page);
      if(pageLink.dataset.returnSection)$(pageLink.dataset.returnSection)?.focus({preventScroll:true});
      return;
    }
    const helpButton = event.target.closest('[data-help]');
    if (helpButton) {
      help(helpButton.dataset.help, true);
      return;
    }
    const button = event.target.closest('[data-action]');
    if(!button)return;
    if(heldClicks.has(button)){
      heldClicks.delete(button);
      return;
    }
    activate(button);
  });
  // #endregion AUDIT:APP-12
  // #region AUDIT:APP-13 長按、指標與鍵盤事件
  /* @audit
   * 長按觸發後抑制後續 click，避免一次操作執行兩次；失焦或取消應清除定時器。
   */
  function clearHold(cancel=false) {
    if(!hold)return;
    clearTimeout(hold.timer);
    hold.button.setAttribute('data-holding','false');
    if(cancel)heldClicks.add(hold.button);
    hold=null;
  }
  function beginHold(button,kind) {
    clearHold();
    heldClicks.delete(button);
    const duration=Number(button.dataset.hold);
    if(!duration||panelHelpMode)return;
    hold={
      button,kind,fired:false,timer:null
    };
    button.setAttribute('data-holding','true');
    hold.timer=setTimeout(()=>{
      if(!hold||hold.button!==button)return;
      hold.fired=true;
      heldClicks.add(button);
      activate(button,duration);
      button.setAttribute('data-holding','false');
    },duration);
  }
  document.addEventListener('pointerdown', event => {
    const button=event.target.closest('[data-hold]');
    if(button?.dataset.action==='trace'&&button.dataset.side==='R'&&hold?.button.dataset.action==='trace'&&hold.button.dataset.side==='L'&&LAB.tracerCalibration.config(state).fixture&&!panelHelpMode){
      clearHold(true);heldClicks.add(button);send({type:'TC_ENTER'});return;
    }
    if(button&&event.button===0)beginHold(button,'pointer');
  });
  document.addEventListener('pointerup',()=>clearHold());
  document.addEventListener('pointercancel',()=>clearHold(true));
  document.addEventListener('pointerout',event=>{
    if(LAB.tracerCalibration.config(state).fixture&&hold?.button.dataset.side==='L'&&event.relatedTarget?.closest?.('[data-side="R"]'))return;
    if(hold&&hold.kind==='pointer'&&!hold.button.contains(event.relatedTarget))clearHold(true);
  });
  document.addEventListener('focusout',event=>{
    if(hold&&hold.kind==='keyboard'&&event.target===hold.button)clearHold(true);
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)clearHold(true);
  });
  document.addEventListener('keyup',event=>{
    if(!hold||hold.kind!=='keyboard'||![' ','Enter'].includes(event.key))return;
    event.preventDefault();
    const button=hold.button,fired=hold.fired;
    clearHold();
    if(!fired)activate(button);
    heldClicks.delete(button);
  });
  // #endregion AUDIT:APP-13
  // #region AUDIT:APP-14 表單事件與工作台同步
  /* @audit
   * 從控制器恢復準備工位；改病例／練習方式會送 RESET，不直接改病例資料。
   */
  function renderCaseOptions(){
    $('case-select').innerHTML=(state.caseData.custom?'<option '+(authoredWorkorder(state.caseData)?'':'data-user-content')+' value="'+esc(state.caseId)+'">'+esc(state.caseData.title)+'</option>':'')+D.cases.map((item,i)=>'<option value="'+esc(item.id)+'">'+(practiceMode()==='independent'?'工单 '+String(i+1).padStart(2,'0')+' · '+esc(item.lens.type):esc(item.title))+'</option>').join('');
    for(const option of $('case-select').options)if(D.cases.some(item=>item.id===option.value)){
      option.dataset.workorderId=option.value;if(practiceMode()==='independent')option.dataset.workorderBlind='';
    }
    $('case-select').value=state.caseId;
  }
  renderCaseOptions();
  $('case-select').value = state.caseId;
  if(D.fixtures)$('fixture-select').innerHTML=Object.entries(D.fixtures).map(([id,item])=>'<option value="'+esc(id)+'">'+esc(item.name)+' · '+n(item.footprint.width,0)+'×'+n(item.footprint.height,0)+' mm</option>').join('');
  $('case-select').addEventListener('change', () => send({
    type:'RESET',caseId:$('case-select').value,practiceMode:practiceMode()
  }));
  $('practice-mode').addEventListener('change',()=>{
    send({
      type:'RESET',caseId:state.caseId,practiceMode:$('practice-mode').value
    });
    renderCaseOptions();
  });
  $('topic-select').innerHTML = topics.map(item => `<option value="${esc(item.id)}">${esc(item.title)}</option>`).join('');
  $('topic-select').value = topic;
  $('topic-select').addEventListener('change', () => {
    help($('topic-select').value);
    revealLearning();
  });
  $('speed-select').addEventListener('change', () => {
    speed = Number($('speed-select').value) || 1;
  });
  $('fixture-select').addEventListener('change',()=>send({
    type:'FIXTURE',fixture:$('fixture-select').value
  }));
  $('trace-source').addEventListener('change',()=>{
    if(LAB.tracing.busy(state)){
      $('trace-source').value=state.scan?.source||state.tracer.source;
      return;
    }
    handlingMode='tracer';
    tracerPreview=true;
    renderHandling();
  });
  $('block-mode').addEventListener('change',renderWorkflow);
  for(const id of ['trace-source','tracing-mount','tracing-rigidity','tracing-eye','block-mode','block-dx','block-dy','block-angle','cup-select']){
    $(id)?.addEventListener('change',()=>LAB.shell?.changed?.());
  }
  $('job-file').addEventListener('change',async()=>{
    const file=$('job-file').files?.[0];
    $('job-file').value='';
    await importJobFile(file);
  });
  $('session-file').addEventListener('change', async () => {
    const file = $('session-file').files?.[0];
    $('session-file').value = '';
    await restoreSession(file);
  });
  function syncWorkbench(fromState) {
    syncTraceControls();
    const block = fromState ? state.block : null;
    $('block-mode').value = block?.mode || state.settings.layout;
    $('trace-source').value = state.trace?.source || (practiceMode()==='independent'?'FRAME':['NYL','PNT'].includes(state.caseData.frame.type) ? 'DUMMY' : 'FRAME');
    $('block-dx').value = block?.dx ?? 0;
    $('block-dy').value = block?.dy ?? 0;
    $('block-angle').value = block?.angle ?? 0;
    $('cup-select').value = block?.cup || 'lens';
    $('fixture-select').value = state.fixture || 'STANDARD';
  }
  ['compare-first','compare-second'].forEach(id=>$(id).addEventListener('change',renderComparison));
  $('size-run').addEventListener('change',()=>{
    $('size-measured').value='';
    renderSizeStudy();
  });
  $('bevel-run').addEventListener('change',()=>{
    $('bevel-measured').value='';
    renderBevelStudy();
  });
  $('diagram-topic').addEventListener('change',()=>{
    diagramLab.study=null;
    diagramExperiment=null;
    diagramLab.scan=null;
    diagramControlsKey=null;
    renderDiagrams();
  });
  $('diagram-section').addEventListener('change',()=>{diagramLab.scan=null;renderDiagrams();});
  $('diagram-mode').addEventListener('change',()=>{
    diagramUndoPoint();diagramLab.mode=$('diagram-mode').value;diagramLab.scan=null;
    if(diagramLab.mode==='combined'){diagramLock();diagramLab.changes=diagramExperiment?[diagramExperiment]:[];}
    else{diagramLab.changes=[];diagramLab.note='单变量模式仅保留当前参数；其余改动可通过撤销恢复。';}
    diagramControlsKey=null;renderDiagrams();
  });
  const diagramConfig={'diagram-height-form':'heightForm','diagram-pd-form':'pdForm','diagram-frame':'frame','diagram-cut-mode':'mode'};
  Object.entries(diagramConfig).forEach(([id,field])=>$(id).addEventListener('change',()=>{
    const value=$(id).value;diagramUndoPoint();diagramLock();
    const result=LAB.diagrams.configure(diagramLab.base,field,value,$('diagram-height-policy').value);
    if(result.available){diagramLab.base=result.state;diagramLab.baselineId=++diagramBaselineSerial;diagramClear();}
    diagramLab.note=result.reason;renderDiagrams();
  }));
  $('diagram-eye').addEventListener('change',()=>{
    const eye=$('diagram-eye').value;diagramUndoPoint();diagramLock();
    diagramLab.base=LAB.diagrams.capture(diagramLab.source,eye);diagramLab.baselineId=++diagramBaselineSerial;diagramClear();
    diagramLab.note='已读取锁定取样时 '+eye+' 眼自己的杯位和材料历史，实验条件重新以该眼为准。';renderDiagrams();
  });
  ['diagram-fixed-scale','diagram-focus'].forEach(id=>$(id).addEventListener('change',renderDiagrams));
  ['diagram-record-a','diagram-record-b'].forEach(id=>$(id).addEventListener('change',renderDiagramRecords));
  $('diagram-scan-metric').addEventListener('change',renderDiagramScan);
  if(typeof ResizeObserver!=='undefined'){
    let diagramWidth=0;
    const diagramObserver=new ResizeObserver(entries=>{
      const width=Math.round(entries[0].contentRect.width);
      if(width>0&&width!==diagramWidth){diagramWidth=width;renderDiagrams();}
    });
    diagramObserver.observe($('diagram-content'));
  }
  ['diagram-target','diagram-blank','diagram-cup'].forEach(id=>$(id).addEventListener('change',renderDiagrams));
  function syncGeometryGuides() {
    guides = !!$('geometry-guides').checked;
    renderStage();
  }
  $('geometry-guides').addEventListener('change', syncGeometryGuides);
  // Native form restoration is silent; pageshow runs after it on load/history return.
  window.addEventListener('pageshow', syncGeometryGuides);
  // #endregion AUDIT:APP-14
  // #region AUDIT:APP-15 動畫排程、鍵盤捷徑與啟動
  /* @audit
   * requestAnimationFrame 只推進 TICK／SECTION_TICK；STOP 取消排程，最後才執行第一次 render。
   */
  function ensureAnimation() {
    if(transitionLocked||!['main','experiment-page'].includes(applicationPage)){stopAnimationClock();return;}
    // 观看示范由脚本推进教学时间；暂停必须连机器时钟一起冻结。接手练习恢复普通动画。
    const active=demo&&demo.status!=='practice'?demo.status==='playing'&&!!demo.transition:
    LAB.tracerCalibration.active(state)||LAB.tracing.active(state)||state.maintenance.dressing.running||state.maintenance.dressing.coasting>0||state.phase==='running'||(state.phase==='awaiting'&&state.simulation?.rotation&&['BEVEL','GROOVE'].includes(state.screen));
    if (active && frameId == null) {
      lastTime = 0;
      frameId = requestAnimationFrame(loop);
    }
    else if (!active && frameId != null) {
      cancelAnimationFrame(frameId);
      frameId = null;
      lastTime = 0;
    }
  }
  /* @audit
   * [動畫時間] requestAnimationFrame 給出秒增量，速度只影響展示進度。結果由引擎依凍結資料計算；停止／等待確認不能靠跳動畫越過。
   */
  function loop(now) {
    frameId = null;
    const watching=demo&&demo.status!=='practice';
    if(watching&&(demo.status!=='playing'||!demo.transition)){
      lastTime=0;
      return;
    }
    const rotating=state.phase==='awaiting'&&state.simulation?.rotation&&['BEVEL','GROOVE'].includes(state.screen);
    const dressing=state.screen==='DRESSING'&&(state.maintenance.dressing.running||state.maintenance.dressing.coasting>0);
    const calibrating=LAB.tracerCalibration.active(state),calibrationStatus=LAB.tracerCalibration.config(state).status;
    const scanning=LAB.tracing.active(state),scanStatus=state.scan?.status,rigStatus=state.traceRig?.status;
    if (!watching&&state.phase !== 'running'&&!rotating&&!dressing&&!scanning&&!calibrating) {
      lastTime = 0;
      return;
    }
    const delta = lastTime ? Math.min(.1,(now-lastTime)/1000) : 0;
    lastTime = now;
    const oldPhase=state.phase,oldScreen=state.screen;
    if(delta>0&&!watching)dirty=true;
    try {
      if(watching){
        LAB.demoPlayer.advance(demo,delta*1000);
        updateState(demo.controller);
      }
      else {
        if(calibrating){
          traceElapsed+=delta*speed;
          if(traceElapsed>=.1){updateState(dispatchDevice({type:'TC_TICK',delta:traceElapsed}));traceElapsed=0;}
        }
        if(dressing||rotating||state.phase==='running')updateState(dispatchDevice(dressing?{
          type:'DRESS_TICK',delta
        }:rotating?{
          type:'SECTION_TICK',delta
        }:{
          type:'TICK',delta:delta*speed/12
        }));
        if(scanning){
          traceElapsed+=LAB.tracing.clockDelta(state,delta*speed,traceElapsed);
          if(traceElapsed>=.1){
            updateState(S.dispatch(controller,{
              type:'TRACE_TICK',delta:traceElapsed
            }));
            traceElapsed=0;
          }
        }
      }
    }
    catch(error) {
      showTeaching('加工计时未能继续：' + LAB.locale.errorText(error));
      return;
    }
    if (state.phase !== oldPhase || state.screen !== oldScreen || state.scan?.status!==scanStatus || state.traceRig?.status!==rigStatus||LAB.tracerCalibration.config(state).status!==calibrationStatus) {
      if(calibrating&&state.feedback.sound)playDeviceSignal(state.feedback.sound);
      if(watching&&state.feedback.sound)playDeviceSignal(state.feedback.sound);
      if(state.phase==='complete')viewMode = 'finished';
      render();
    }
    else {
      if (!dressing && !calibrating && !reducedMotion && !showingFinished()) {
        const tool = $('process-tool'), blank = $('blank-surface'), surface = $('lens-surface');
        if (tool && stageGeometry && stageTransform) {
          const position = stageTransform(toolPosition(stageGeometry));
          tool.setAttribute('transform','translate(' + position.x + ',' + position.y + ')');
        }
        const reveal = Math.max(0,Math.min(1,(state.progress-.18)/.65));
        if (blank) blank.setAttribute('opacity',1-reveal*.86);
        if (surface) surface.setAttribute('opacity',.4+reveal*.6);
      }
      // 正常模式跟隨 RAF；減少動態效果保留低頻必要狀態更新，沒有額外裝飾動畫。
      if(!reducedMotion){
        if(!dressing)renderLCDMotion(currentGeometry());
        renderHandling();
        renderSectionMotion();
      }
      if (now-lastDraw > 100) {
        lastDraw = now;
        renderWorkflow();
        if(renderedScreen!==state.screen)renderLCD(currentGeometry());
        else if(reducedMotion&&!dressing)renderLCDMotion(currentGeometry());
        if(reducedMotion)renderHandling();
        if(reducedMotion)renderSectionMotion();
        if(dressing)maintenanceStudy.render(state,{
          answersHidden:answersHidden(),blocked:!!demo&&demo.status!=='practice'
        });
      }
      frameId = requestAnimationFrame(loop);
    }
    if(watching&&!demo.transition){
      syncWorkbench(true);
      render();
      scheduleDemo();
    }
  }
  if (motionQuery) motionQuery.addEventListener('change', event => {
    reducedMotion = !!event.matches;
    renderStage();
    renderHandling();
  });
  document.addEventListener('keydown', event => {
    if(LAB.shell?.departure?.().busy&&(event.key==='F5'||(event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='r')){event.preventDefault();event.stopImmediatePropagation();return;}
    if (applicationPage!=='main'||document.querySelector('dialog[open]')||$('support-dialog').open||$('job-dialog').open||$('settings-dialog').open) return;
    const holdButton=event.target.closest?.('[data-hold]');
    if(holdButton&&[' ','Enter'].includes(event.key)&&!panelHelpMode){
      event.preventDefault();
      if(!event.repeat)beginHold(holdButton,'keyboard');
      return;
    }
    if (!event.target.closest?.('[data-machine-keyboard]')) return;
    if (['INPUT','SELECT','TEXTAREA','BUTTON','A','SUMMARY'].includes(event.target.tagName)) return;
    const mapping = {
      ArrowUp:{
        type:'CURSOR',direction:-1
      },ArrowDown:{
        type:'CURSOR',direction:1
      },ArrowLeft:{
        type:'ADJUST',direction:-1
      },ArrowRight:{
        type:'ADJUST',direction:1
      }
    };
    if (mapping[event.key]) {
      event.preventDefault();
      if(panelHelpMode){
        const action={
          ArrowUp:'up',ArrowDown:'down',ArrowLeft:'minus',ArrowRight:'plus'
        }
        [event.key];
        explainKey(document.querySelector('[data-action="'+action+'"]'));
      }
      else send(mapping[event.key]);
    }
  });
  let pendingImports=0;
  const trackImport=fn=>async function(...args){pendingImports++;try{return await fn(...args);}finally{pendingImports--;}};
  importJobFile=trackImport(importJobFile);
  restoreSession=trackImport(restoreSession);
  const unloadTarget=typeof window!=='undefined'?window:document;
  // Internal routes retain the live controller. Destructive document navigation
  // must wait for pending work; browser chrome remains governed by beforeunload.
  unloadTarget.addEventListener('beforeunload',event=>{
    if(globalThis.AfterimagePreferences?.allowsUnload(event))return;
    if(!dirty&&!demoBackup?.dirty&&!LAB.shell?.dirty?.()&&!LAB.shell?.departure?.().busy&&!globalThis.AfterimageNative?.preferences?.status().dirty)return;
    event.preventDefault();
    event.returnValue='';
  });
  const observationKey=()=>[state.phase,state.screen,state.menuCursor,state.mounted,state.clamped,state.coverClosed].join(':');
  function liveOperationText(){
    const operations=[],calibration=LAB.tracerCalibration.config(state),dressing=state.maintenance.dressing;
    if(calibration.fixture){
      const labels={ready:'标准件已安装',armed:'双眼键开始',confirm:'超差待确认',running:'校准采集中',calibrated:'待重新描形',verifying:'复验描形中',verified:'复验读数就绪'};
      operations.push({name:'描形器校准',label:labels[calibration.status]||'尚未安装',progress:LAB.tracerCalibration.active(state)?Math.floor(100*calibration.elapsed/calibration.duration):null});
    }else if(workspaceUI?.currentStation()==='trace'||LAB.tracing.busy(state)){
      const trace=LAB.tracingView.presentation(state);
      operations.push({name:'描形',eye:trace.eye,label:trace.label,progress:trace.hasProgress?Math.floor(trace.progress*100):null});
    }
    if(!operations.length||['running','awaiting','stopped'].includes(state.phase)||dressing.running||dressing.coasting>0){
      operations.unshift({name:dressing.running||dressing.coasting>0?'砂轮修整':'磨边',eye:state.eye,
        label:dressing.running?'转动':dressing.coasting>0?'惯性转动，禁止接触':phases[state.phase]||state.phase,
        progress:!dressing.running&&!dressing.coasting&&['running','awaiting','stopped','complete'].includes(state.phase)?Math.round(state.progress*100):null});
    }
    return operations.map(operation=>[LAB.locale.text(operation.name),operation.eye?LAB.locale.text(operation.eye==='R'?'右眼':'左眼'):null,
      LAB.locale.text(operation.label),operation.progress===null?null:operation.progress+'%'].filter(value=>value!==null).join(' · ')).join(' / ');
  }
  function renderWorkspace(){
    if(!workspaceUI)return;
    const liveText=liveOperationText(),placeholder=$('lab-stage').querySelector('[data-live-operation]');
    if(placeholder)setProperty(placeholder,'textContent',liveText);
    const c=state.caseData,r=c.truth,f=c.frame,ar=E.bounds(E.contour(f,'R')).a,al=E.bounds(E.contour(f,'L')).a;
    // Project the current workpiece, never the selected UI tab or a queued trace.
    // Removing a finished lens must not send its guidance back to edging.
    const flow=LAB.practice.readiness(state);
    workspaceUI.update({phase:state.phase,liveText,eye:state.eye,
      flow:{...flow,reviewed:flow.edgeReady&&currentRunReviewed()},
      currentTopic:currentReadingTopic(),topic,demoActive:!!demo,
      observationKey:observationKey(),
      preferredView:['running','stopped','mounted','clamped'].includes(state.phase)||LAB.maintenance.screens.includes(state.screen)||state.screen==='MENU'&&LAB.maintenance.screens.includes(state.menuCursor)?'mechanism':'geometry',
      tracing:LAB.tracing.busy(state)||LAB.tracerCalibration.active(state),calibrating:LAB.tracerCalibration.active(state),
      blocked:transitionLocked||!!demo&&demo.status!=='practice',
      stoppable:state.phase==='running'||state.phase==='awaiting'||state.maintenance.dressing.running||state.maintenance.dressing.coasting>0,
      dirty:!!(dirty||demoBackup?.dirty),answersHidden:answersHidden(),
      feedbackIsTeaching:!localTeachingFeedback&&state.feedback.kind==='teaching'&&!(answersHidden()&&state.feedback.classification==='evaluation'),
      title:c.title,caseId:c.id,custom:!!c.custom,authoredTitle:authoredWorkorder(c),caseNumber:String(D.cases.findIndex(item=>item.id===c.id)+1).padStart(2,'0'),
      targets:{eyes:['R','L'].map(eye=>{
        const p=c.lens.prescription?.[eye],power=value=>Number.isFinite(value)?(value>0?'+':'')+value.toFixed(2):'—';
        return {eye,sphere:power(p?.sphere),cylinder:power(p?.cylinder),axis:p?.cylinder===0?'—':Number.isFinite(p?.axis)?p.axis+'°':'—',add:power(p?.add),pd:n(r.monoPD[eye]),height:n(r.height[eye],1)};
      }),heightCode:({bottom:'BT',center:'↕',PD:'PD↕'})[r.heightReference]||'BT',heightLabel:({bottom:'框底高度 BT',center:'框心高度',PD:'垂足高度 PD'})[r.heightReference]||'框底高度 BT',fpd:n((ar+al)/2+Number(f.dbl))},
      practiceMode:practiceMode(),guideTitle:practiceMode()==='guided'?LAB.practice.guide(state).title:'',
      instruction:practiceMode()==='guided'?LAB.practice.guide(state).summary:''
    });
  }
  workspaceUI=LAB.workspace.create({
    navigate,
    view(mode){if(mode)handlingMode=mode;renderHandling();},
    refresh(){renderHandling();renderOperationGuide();renderWorkspace();},
    topic(id){help(id,false,false);},
    stop(action){if(!transitionLocked)send({type:action==='stop'?'STOP':LAB.tracerCalibration.active(state)?'TC_CANCEL':'TRACE_STOP'});}
  });
  // Live labels bypass DOM translation; rebuild them from the controller even
  // when changing language while every device clock is stopped.
  LAB.locale.subscribe(()=>{renderWorkspace();renderedTopic=null;renderHelp();renderDiagrams();});
  syncWorkbench(false);
  render();
  // Application routes never dispatch a device event. Old links remain valid after entering the terminal.
  const applicationPages=['boot-page','menu-page','simulations-page','new-page','saves-page','garden-page','main','experiment-page'];
  const gardenUI=LAB.gardenView.create({root:$('garden-page'),onBack:()=>navigate('menu-page'),
    onChange:()=>LAB.shell?.changed(),onSave:()=>LAB.shell?.saveGarden()});
  let entryGuard=null;
  const practicePage=page=>page==='main'||page==='experiment-page';
  function showPage(focus=false) {
    if(globalThis.AfterimageConsent?.blocked())return false;
    const hash=(window.location?.hash||'').slice(1);
    const requested=applicationPages.includes(hash)&&hash!=='boot-page'?hash:hash&&$(hash)?'main':'menu-page';
    const denied=!booting&&practicePage(requested)&&entryGuard&&!entryGuard();
    applicationPage=booting?'boot-page':denied?'new-page':requested;
    if(denied)window.history?.replaceState(null,'','#new-page');
    for(const id of applicationPages)$(id).hidden=id!==applicationPage;
    document.body?.setAttribute('data-app-page',applicationPage);
    globalThis.AfterimageBGM?.route(applicationPage);
    workspaceUI?.route(applicationPage);
    gardenUI.route(applicationPage);
    for(const link of document.querySelector('.top-nav').querySelectorAll('[data-page]')){
      const active=link.dataset.page===applicationPage;
      link.setAttribute('class',active?'active':'');
      link.setAttribute('aria-current',active?'page':'false');
    }
    const skip=document.querySelector('.skip-link');
    skip.dataset.page=applicationPage;
    skip.setAttribute('href','#'+applicationPage);
    skip.textContent=applicationPage==='experiment-page'?'跳至试验台':applicationPage==='main'?'跳至工作台':'跳至当前页面';
    clearHold(true);
    if(applicationPage!=='main'&&demo?.status==='playing'){
      demo.status='paused';cancelDemoTimer();renderDemo();
    }
    if(applicationPage==='experiment-page')renderDiagrams();
    else if(applicationPage==='main')syncLearningLayout();
    ensureAnimation();
    if(!booting&&!applicationPages.includes(hash)&&!$(hash))window.history?.replaceState(null,'','#menu-page');
    if(focus){$(applicationPage).focus({preventScroll:true});window.scrollTo?.({top:0,behavior:'instant'});}
    LAB.shell?.routeChanged?.(applicationPage);
  }
  function navigate(page) {
    if(globalThis.AfterimageConsent?.blocked())return false;
    if(!applicationPages.includes(page)||page==='boot-page')return;
    const hash='#'+page;
    if(window.location?.hash!==hash)window.history?.pushState(null,'',hash);
    showPage(true);
    return applicationPage===page;
  }
  function playerStarted(subject=controller){
    const navigation=new Set(['MENU','CURSOR','SELECT','EYE','SCREEN','SUBMIT_REVIEW']);
    return subject.events.some(event=>!navigation.has(event.type));
  }
  function playerObservation(reviewedRunIds=[]){
    return LAB.playerProgress.observe(state,{started:playerStarted(),reviewedRunIds});
  }
  function playerKey(){
    return JSON.stringify([sessionGeneration,playerStarted(),state.caseId,practiceMode(),state.deviceType,state.phase,
      ['R','L'].map(eye=>[state.completed?.[eye]?.runId,state.workpieces?.[eye]?.id,state.workpieces?.[eye]?.status]),state.reviewedRunIds]);
  }
  function guideTarget(target){
    const selectors={load:'[data-action="load"]',cover:'[data-action="cover"]',mount:'[data-action="mount"]',
      chuck:'[data-action="clamp"]',start:'[data-action="start"]',eye:'[data-action="eye"]',machine:'#lcd',review:'#submit-review',
      'trace-setup':'#trace-source','trace-install':'[data-action="trace-install"]','trace-remove':'[data-action="trace-remove"]',
      'trace-support':'[data-action="trace-support"]','trace-place':'#tracer-place',
      'trace-resume':'[data-action="trace"][data-side="BOTH"]','layout-check':'#lcd',
      'mark-check':'#block-mode','block-commit':'[data-action="block"]'};
    const rig=state.traceRig;
    const side=rig?.source==='DUMMY'?(rig.eye==='R'?'L':'R'):rig?.source==='FRAME'&&rig.mount==='standard'?'BOTH':rig?.eye||state.eye;
    selectors['trace-run']='[data-action="trace"][data-side="'+side+'"]';
    return selectors[target]?document.querySelector(selectors[target]):null;
  }
  LAB.application=Object.freeze({
    navigate,
    openExperiment(id){
      const study=LAB.learning.experiment(id);
      if(!study||(entryGuard&&!entryGuard())||answersHidden()||demo||transitionLocked)return false;
      // Capture before changing the draft. This does not dispatch a device event.
      const source=JSON.parse(JSON.stringify(state)),base=LAB.diagrams.capture(state);
      diagramUndoPoint();diagramClear();
      Object.assign(diagramLab,{source,base,baselineId:++diagramBaselineSerial,mode:'single',study:id,note:''});
      $('diagram-topic').value=study.topic;$('diagram-section').value='thin';
      return navigate('experiment-page');
    },
    learningContext(){
      const hidden=answersHidden(),c=state.caseData;
      // No target values, answer geometry or unsubmitted assessment crosses this interface.
      return {hidden,route:hidden?null:{title:authoredWorkorder(c)?LAB.locale.workorderTitle(c.title,c.id):c.title,lensType:c.lens.type,material:c.lens.material,ex:!!c.lens.ex,frameType:c.frame.type},
        faults:[]};
    },
    learningTool(id){
      if((entryGuard&&!entryGuard())||demo||transitionLocked||!LAB.learning.tools.some(t=>t[0]===id))return false;
      return !!workspaceUI?.open(id);
    },
    notebookRestore(value,ownerKey){
      const notes=LAB.learning.notebook(value),key=JSON.stringify([ownerKey,notes]);
      if(key===diagramLab.persistedKey)return;
      if(ownerKey!==diagramLab.ownerKey){diagramLab.base=null;diagramLab.source=null;diagramLab.study=null;diagramLab.undo=[];diagramClear();}
      diagramLab.ownerKey=ownerKey;diagramLab.persistedKey=key;diagramLab.records=notes.records;
      diagramLab.recordId=Math.max(0,...notes.records.map(r=>r.id));
      diagramBaselineSerial=Math.max(diagramBaselineSerial,...notes.records.map(r=>r.baselineId));
      diagramRecordKey=null;renderDiagramRecords();
    },
    garden:Object.freeze({load:(data,checkpoint)=>gardenUI.load(data,checkpoint),snapshot:()=>gardenUI.snapshot(),
      prepare:checkpoint=>gardenUI.prepare(checkpoint),restore:checkpoint=>gardenUI.restore(checkpoint),status:()=>gardenUI.status(),media:config=>gardenUI.media(config)}),
    playerObservation,playerKey,
    guideContext(){
      // Public procedure only: no work-order truth, target geometry or evaluations.
      const procedure=LAB.practice.procedure(state);
      const draft=ids=>ids.map(id=>$(id)?.value||'');
      const layout=JSON.stringify([state.eye,state.workpieces?.[state.eye]?.id,state.settings]);
      const panelTopic=operationTopicKey===readingContextKey()&&operationTopic||LAB.guidance.pageTopic(state);
      const rig=state.traceRig,traceSelectionChanged=!!rig&&['ready','released'].includes(rig.status)&&
        (rig.source!==$('trace-source').value||rig.source==='FRAME'&&(rig.mount!==$('tracing-mount').value||rig.rigidity!==$('tracing-rigidity').value)||
        (rig.source!=='FRAME'||rig.mount==='goggle')&&rig.eye!==$('tracing-eye').value);
      return Object.freeze({procedure,flow:procedure.flow,eye:state.eye,
        mode:practiceMode(),phase:state.phase,screen:state.screen,coverClosed:!!state.coverClosed,
        clamped:!!state.clamped,reviewed:currentRunReviewed(),timeout:!!state.service?.timeout,
        panelReference:Object.freeze({topic:panelTopic,demo:LAB.demos.forTopic(panelTopic)[0]?.id||null}),
        traceSelectionChanged,
        preparation:Object.freeze({trace:JSON.stringify(draft(['trace-source','tracing-mount','tracing-rigidity','tracing-eye'])),
          layout,mark:JSON.stringify([layout,...draft(['block-mode','block-dx','block-dy','block-angle','cup-select'])])}),
        feedback:guideLastFeedback?.eye===state.eye&&guideLastFeedback.gate===procedure.id?LAB.locale.displayText(guideLastFeedback.text):''});
    },
    guideDemo(id,practice=false){
      if((entryGuard&&!entryGuard())||demo||transitionLocked||!LAB.demos.definitions.some(d=>d.id===id))return false;
      startDemo(id,practice);return !!demo;
    },
    guideDemoExit(){if(demo)exitDemo();},
    guideDemoContext(){
      if(!demo)return null;
      const index=demo.transition?.index??demo.index,step=demo.definition.steps[index];
      return Object.freeze({id:demo.definition.id,index,status:demo.status,total:demo.definition.steps.length,
        title:LAB.locale.displayText(demo.definition.title),
        text:LAB.locale.displayText(demo.error||(demo.status==='practice'?demo.definition.task||'正在操作专用示例。按教材要求完成后点击“检查结果”；可随时退出，返回原练习。':step?step.title+'：'+step.text:'准备就绪。点击播放或下一步。'))});
    },
    guideDestination(target,topicId,focus=true){
      if((entryGuard&&!entryGuard())||demo||transitionLocked)return false;
      if(target==='manual'){help(topicId,true,true);return true;}
      if(target==='order')return workspaceUI?.open('order');
      if(target==='review'){
        workspaceUI?.chooseStation('inspect');
        const node=$('submit-review');workspaceUI?.reveal(node);
        node.scrollIntoView({block:'nearest'});if(focus&&!node.disabled)node.focus({preventScroll:true});return true;
      }
      if(['trace','block'].includes(target)){workspaceUI?.chooseStation(target);return true;}
      const node=guideTarget(target);
      if(!node||!workspaceUI?.reveal(node))return false;
      node.scrollIntoView({block:'nearest'});if(focus)node.focus({preventScroll:true});return true;
    },
    guideWorkspace(){return workspaceUI?.status();},
    guideCloseOrder(){if(workspaceUI?.status().layer==='order')workspaceUI.close();},
    guidePoint(target){
      document.querySelectorAll('.guide-highlight').forEach(node=>node.classList.remove('guide-highlight'));
      const node=!demo&&guideTarget(target);
      if(node&&!node.disabled&&node.getClientRects().length&&!document.querySelector('dialog[open]'))node.classList.add('guide-highlight');
    },
    reveal(selector){return (!entryGuard||entryGuard())&&(workspaceUI?.reveal(document.querySelector(selector))||false);},
    setEntryGuard(guard){entryGuard=guard;},
    setGuard(guard,onReplace){replacementGuard=guard;replacementNotice=onReplace;},
    lock(value){transitionLocked=!!value;clearHold(true);renderWorkspace();ensureAnimation();},
    invalidate(){invalidateSessionRead();return sessionGeneration;},
    capture(){if(demo)throw Error('请先退出教学示范；示范控制器不能存为正式练习。');return Object.freeze({payload:S.export(controller),revision,generation:sessionGeneration});},
    stored(capture){if(!demo&&capture.revision===revision&&capture.generation===sessionGeneration){dirty=false;renderWorkspace();return true;}return false;},
    detach(){dirty=true;invalidateSessionRead();renderWorkspace();},
    prepare(text,options={}){
      const generation=sessionGeneration,candidate=S.import(text,options);
      const migrated=!!candidate.migration&&JSON.parse(text).replayVersion!==S.replayVersion;
      const payload=S.export(candidate),normalized=payload!==text;
      return Object.freeze({payload,migration:migrated,normalized,observation(reviewedRunIds=[]){return LAB.playerProgress.observe(candidate.state,{started:playerStarted(candidate),reviewedRunIds});},commit(stored=false){
        if(demo||generation!==sessionGeneration)throw Error('读取已失效：当前练习已有新的操作。');
        invalidateSessionRead();updateState(candidate,true);dirty=!stored||migrated||normalized;
        diagramExperiment=null;comparisonKey=null;pendingLegacyText=null;
        viewMode=state.workpieces?.[state.eye]?.status==='processed'&&finishedRun()?'finished':'setup';
        renderCaseOptions();syncWorkbench(true);render();
      }});
    },
    prepareNew(caseId,mode,deviceType='PLB-2R'){
      if(demo)throw Error('请先退出教学示范。');
      return LAB.application.prepare(S.export(S.create(caseId,mode,deviceType)));
    },
    newPractice(caseId,mode,deviceType='PLB-2R'){
      if(demo)throw Error('请先退出教学示范。');
      const next=S.create(caseId,mode,deviceType);invalidateSessionRead();updateState(next,true);dirty=true;
      diagramExperiment=null;comparisonKey=null;viewMode='setup';renderCaseOptions();syncWorkbench(true);render();
    },
    finishBoot(){
      if(!booting)return;
      // A launch always enters Local Terminal; a retained hash must not bypass it.
      // Replace this entry so startup adds neither a history step nor a device reset.
      window.history.replaceState(null,'','#menu-page');
      booting=false;showPage(true);
    },
    status(){return {page:applicationPage,pendingImports,replacing:replacementActive,dirty:!!(dirty||demoBackup?.dirty),demo:!!demo,revision,generation:sessionGeneration,caseId:state.caseId,mode:practiceMode(),phase:state.phase};}
  });
  window.addEventListener('popstate',()=>showPage((window.location.hash||'').slice(1)!==applicationPage));
  window.addEventListener('hashchange',()=>showPage(true));
  globalThis.AfterimageConsent?.ready.then(()=>showPage(true));
  showPage();
})();
// #endregion AUDIT:APP-15

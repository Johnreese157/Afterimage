/* @audit
 * AUDIT:MODULE-SESSION｜可重放練習與舊版遷移
 * 維護來源：source/src/session.js；單檔 HTML 由 build.py 產生，應在來源修改後重新構建。
 * 依賴 engine、data 及自訂工單支援；輸出 LAB.session。存檔保存合法事件，匯入重放得到狀態，不信任外部序列化結果。
 * 導覽：搜尋 AUDIT:SESSION-；各區可用 VS Code 的 region 摺疊。
 * 註解標籤：[手冊]=文件明定行為；[近似]=軟體教學約定；[契約]=資料和函式責任。
 */
/* Offline practice files contain bounded actions, never serialized machine
 * state or results. Built-in cases use installed truth; custom jobs embed a
 * separately validated workorder blueprint and replay through installed rules.
 * Fingerprints detect incompatible local data, not authorship or authenticity. */
(function (global) {
  'use strict';
  var LAB = global.LAB = global.LAB || {
  };
  // #region AUDIT:SESSION-01 格式、規則版本與事件白名單
  /* @audit
   * SCHEMA 管檔案結構；REPLAY 管行為規則。改判定或事件語義時需考慮升級 REPLAY。
   */
  var FORMAT = 'LE9000-LAB-PRACTICE', SCHEMA = LAB.identity.schemaVersion, REPLAY = LAB.identity.replayVersion;
  var PRACTICE_MODES = ['guided', 'independent', 'explore'];
  var LIMITS = Object.freeze({
    bytes: 1048576, events: 5000, depth: 12, completedRuns: 32, numericMagnitude: 10000, replayWork: 20000
  });
  var SIMPLE = ['FORM', 'SELECT', 'FRAME', 'MODE', 'POL', 'SFB', 'FC', 'RETOUCH', 'TRACE_STOP', 'TRACER_PLACE', 'POWER_CYCLE', 'CLAMP', 'CHUCK', 'START', 'STOP', 'FINISH', 'NEW_BLANK', 'SUBMIT_REVIEW', 'SIZE_CANCEL', 'BEVEL_CANCEL', 'MAINT_CANCEL', 'DRESS_WET', 'DRESS_CONTACT', 'DRESS_SOAK', 'SECONDARY_CANCEL', 'TANK_CLEAN', 'SERVICE_ABORT'];
  var HOLD_KEYS = ['LOAD', 'DATA', 'DATA_SET', 'SCREEN', 'MENU', 'MATERIAL'];
  var ENUMS = {
    layout: ['ACT', 'BF', 'PAS'], material: ['PLA', 'HPL', 'PC', 'GLS', 'ACR', 'TRX'], frame: ['MTL', 'CEL', 'PNT', 'NYL'], mode: ['AUT', 'GUI', 'EX', 'FLAT'], pdForm: ['MONO', 'BIN'], heightForm: ['CENTER', 'PD', 'BT'], fpdForm: ['FPD', 'DBL', 'EYEPOINT']
  };
  var NUMERIC_FIELDS = ['fpd', 'pd', 'monoPD', 'height', 'siz', 'eyePoint'];
  function fail(code, message) {
    var error = new Error(message);
    error.name = 'SessionError';
    error.code = code;
    throw error;
  }
  function engine() {
    if (!LAB.engine || !LAB.data) fail('NOT_READY', '练习模块尚未就绪。');
    return LAB.engine;
  }
  function own(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  }
  function record(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value) && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
  }
  // #endregion AUDIT:SESSION-01
  // #region AUDIT:SESSION-02 外部事件與數值驗證
  /* @audit
   * normalizeEvent 拒絕未知鍵、未知事件與超限數值；驗證完成後才交給 engine。
   */
  function keys(object, allowed, required) {
    if (!record(object)) fail('INVALID_FORMAT', '练习文件中的对象格式不正确。');
    Object.keys(object).forEach(function (key) {
      if (allowed.indexOf(key) < 0) fail('UNKNOWN_FIELD', '练习文件含有不允许的字段：' + key.slice(0, 50));
    });
    (required || []).forEach(function (key) {
      if (!own(object, key)) fail('MISSING_FIELD', '练习文件缺少字段：' + key);
    });
  }
  function textValue(value, label) {
    if (typeof value !== 'string' || value.length > 120) fail('INVALID_VALUE', label + '必须是受限长度的文本。');
    return value;
  }
  function choice(value, choices, label) {
    if (choices.indexOf(value) < 0) fail('INVALID_VALUE', label + '不是支持的选项。');
    return value;
  }
  function finiteNumber(value, min, max, label) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) fail('INVALID_NUMBER', label + '必须是有限且处于保存格式允许范围内的数值。');
    return value;
  }
  function numericInput(value, label) {
    if (typeof value === 'string') {
      if (value.length > 32) fail('INVALID_NUMBER', label + '输入过长。');
      value = value.trim();
      // Preserve an empty invalid operator attempt; never silently turn it into 0.
      if (value === '') return '';
      if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(value)) fail('INVALID_NUMBER', label + '不是合法数字文本。');
      value = Number(value);
    }
    return finiteNumber(value, -LIMITS.numericMagnitude, LIMITS.numericMagnitude, label);
  }
  /* @audit
   * [輸入契約] 僅接受列出的事件及其允許鍵；數值校驗不是原機參數域，實際參數限制仍由 engine 負責。
   */
  function normalizeEvent(event, allowReset) {
    if (!record(event) || typeof event.type !== 'string') fail('INVALID_EVENT', '操作记录缺少有效事件类型。');
    var type = event.type, out = {
      type: type
    };
    if (SIMPLE.indexOf(type) >= 0||['TRACE_FINISH','TRACE_REMOVE','TRACE_SUPPORT','TC_ENTER','TC_RUN','TC_VERIFY','TC_FINISH','TC_CANCEL','TC_REMOVE'].includes(type)) {
      keys(event, ['type'], ['type']);
      return out;
    }
    if (HOLD_KEYS.indexOf(type) >= 0) {
      var dataKey = ['LOAD', 'DATA', 'DATA_SET'].indexOf(type) >= 0;
      keys(event, dataKey ? ['type', 'holdMs', 'longPress'] : ['type', 'holdMs'], ['type']);
      if (own(event, 'holdMs')) out.holdMs = finiteNumber(event.holdMs, 0, 60000, '按住时长');
      if (own(event, 'longPress')) {
        if (typeof event.longPress !== 'boolean') fail('INVALID_VALUE', '长按标记必须是布尔值。');
        out.longPress = event.longPress;
      }
    }
    else if (type === 'RESET' && allowReset) {
      keys(event, ['type', 'caseId', 'practiceMode'], ['type']);
      if (own(event, 'caseId')) out.caseId = textValue(event.caseId, '病例标识');
      if (own(event, 'practiceMode')) out.practiceMode = choice(event.practiceMode, PRACTICE_MODES, '练习模式');
    }
    else if(type==='TC_INSTALL'){
      keys(event,['type','fixture'],['type','fixture']);
      out.fixture=choice(event.fixture,['F45','PATTERN','OTHER'],'校准件');
    }
    else if(type==='TC_SETUP'){
      keys(event,['type','kind','value'],['type','kind','value']);
      out.kind=choice(event.kind,['FRAME','PATTERN'],'校准类型');
      out.value=finiteNumber(event.value,-3,3,'教学周长漂移');
    }
    else if(type==='TC_TICK'){
      keys(event,['type','delta'],['type','delta']);
      out.delta=finiteNumber(event.delta,0,60,'校准秒数');
    }
    else if(type==='TRACE_INSTALL'){
      keys(event,['type','source','eye','mount','rigidity'],['type','source','eye','mount','rigidity']);
      out.source=choice(event.source,['FRAME','DUMMY','PATTERN'],'描形对象');
      out.eye=choice(event.eye,['R','L'],'安装眼别');
      out.mount=choice(event.mount,['standard','goggle'],'夹持方式');
      out.rigidity=choice(event.rigidity,['normal','flexible'],'镜框刚性');
    }
    else if (type === 'TRACE'||type==='TRACE_BEGIN'||type==='TRACE_RUN') {
      keys(event, ['type', 'source', 'side', 'holdMs'], ['type']);
      if (own(event, 'source')) out.source = choice(event.source, ['FRAME', 'DUMMY', 'PATTERN'], '轮廓来源');
      if (own(event, 'side')) out.side = choice(event.side, ['R', 'L', 'BOTH'], '轮廓眼别');
      if (own(event, 'holdMs')) out.holdMs = finiteNumber(event.holdMs, 0, 60000, '描形按住时长');
    }
    else if(type==='TRACE_TICK'){
      keys(event,['type','delta'],['type','delta']);
      out.delta=finiteNumber(event.delta,0,60,'描形秒数');
    }
    else if (type === 'TRACE_SETUP') {
      keys(event, ['type','scaleX','scaleY','rotation','fpdError'], ['type']);
      ['scaleX','scaleY','rotation','fpdError'].forEach(function(key){
        if(own(event,key))out[key]=finiteNumber(event[key], key==='rotation'?-5:key==='fpdError'?-3:.95, key==='rotation'?5:key==='fpdError'?3:1.05, '描形教学设置 '+key);
      });
    }
    else if(type==='SERVICE_SETUP'){
      keys(event,['type','tank','wheel','fault'],['type','tank','wheel','fault']);
      out.tank=finiteNumber(event.tank,0,70,'水箱计数');
      out.wheel=finiteNumber(event.wheel,0,2000,'砂轮计数');
      out.fault=choice(event.fault,[null,'GLASS','FINISH'],'教学堵塞');
    }
    else if(type==='MAINT_SETUP'){
      keys(event,['type','field','value'],['type','field','value']);
      out.field=choice(event.field,['axis','pd','tilt','grooveAxis','sfbAxis',...LAB.secondaryCalibration.items.map(i=>i.id)],'教学误差');
      out.value=finiteNumber(event.value,-30,30,'教学误差');
    }
    else if(type==='POL_SELECT'){
      keys(event,['type','id'],['type','id']);out.id=choice(event.id,LAB.polishing.items.map(i=>i.id),'抛光参数');
    }
    else if(type==='POL_RIG'){
      keys(event,['type','field','value'],['type','field','value']);out.field=choice(event.field,['size','level','bevel','axis'],'抛光误差');out.value=finiteNumber(event.value,-5,5,'教学误差');
    }
    else if(type==='POL_MEASURE'){
      keys(event,['type','runId','kind','value'],['type','runId','kind','value']);out.runId=textValue(event.runId,'试片');out.kind=choice(event.kind,['size','bevel','axis','coverage'],'抛光测量');out.value=finiteNumber(event.value,-100,100,'测量');
    }
    else if(type==='DRESS_SELECT'){
      keys(event,['type','wheel','tool'],['type','wheel','tool']);
      out.wheel=choice(event.wheel,['GLASS','FINISH','SFB','POLISH'],'砂轮');
      out.tool=choice(event.tool,['WA80K','WA320K','WA4000'],'修整棒');
    }
    else if(type==='DRESS_LENGTH'){
      keys(event,['type','value'],['type','value']);out.value=finiteNumber(event.value,0,30,'修整棒长度');
    }
    else if(type==='DRESS_TICK'){
      keys(event,['type','delta'],['type','delta']);
      out.delta=finiteNumber(event.delta,0,60,'修整教学时间');
    }
    else if(type==='MAINT_MEASURE'){
      keys(event,['type','kind','runId','value'],['type','kind','runId','value']);
      out.kind=choice(event.kind,['AXIS','PD',...LAB.secondaryCalibration.kinds.map(i=>i.id)],'测量类型');
      out.runId=textValue(event.runId,'试片');
      out.value=numericInput(event.value,'测量值');
    }
    else if (type === 'SIZE_MEASURE' || type === 'BEVEL_MEASURE') {
      keys(event,['type','runId','value'],['type','runId','value']);
      out.runId=textValue(event.runId,'加工记录');
      out.value=numericInput(event.value,'实测宽度');
    }
    else if (type === 'EYE') {
      keys(event, ['type', 'eye'], ['type']);
      if (own(event, 'eye')) out.eye = choice(event.eye, ['R', 'L'], '眼别');
    }
    else if (type === 'CURSOR' || type === 'ADJUST') {
      keys(event, ['type', 'direction'], ['type']);
      if (own(event, 'direction')) out.direction = choice(event.direction, [-1, 1], '调整方向');
    }
    else if (type === 'COVER') {
      keys(event, ['type', 'closed'], ['type']);
      if (own(event, 'closed')) {
        if (typeof event.closed !== 'boolean') fail('INVALID_VALUE', '护罩状态必须是布尔值。');
        out.closed = event.closed;
      }
    }
    else if (type === 'BLOCK') {
      keys(event, ['type', 'mode', 'dx', 'dy', 'angle', 'cup'], ['type']);
      if (own(event, 'mode')) out.mode = choice(event.mode, ENUMS.layout, '制块模式');
      if (own(event, 'cup')) out.cup = choice(event.cup, ['lens', 'suction'], '吸盘');
      ['dx', 'dy', 'angle'].forEach(function (key) {
        if (own(event, key)) out[key] = numericInput(event[key], key);
      });
    }
    else if (type === 'FIXTURE') {
      keys(event, ['type', 'fixture'], ['type', 'fixture']);
      out.fixture = choice(event.fixture, ['STANDARD', 'HALF_EYE'], '夹具');
    }
    else if (type === 'MOUNT') {
      keys(event, ['type', 'angle'], ['type']);
      if (own(event, 'angle')) out.angle = finiteNumber(event.angle, -360, 360, '装夹角度');
    }
    else if (type === 'SET') {
      keys(event, ['type', 'field', 'value', 'eye'], ['type', 'field', 'value']);
      out.field = choice(event.field, Object.keys(ENUMS).concat(NUMERIC_FIELDS), '设置字段');
      out.value = own(ENUMS, out.field) ? choice(event.value, ENUMS[out.field], '设置值') : finiteNumber(event.value, -LIMITS.numericMagnitude, LIMITS.numericMagnitude, '设置值');
      if (own(event, 'eye')) {
        if (['height', 'monoPD', 'eyePoint'].indexOf(out.field) < 0) fail('INVALID_EVENT', '此设置不接受眼别字段。');
        out.eye = choice(event.eye, ['R', 'L'], '眼别');
      }
    }
    else if (type === 'SET_SECTION') {
      keys(event, ['type', 'field', 'value'], ['type', 'field', 'value']);
      out.field = choice(event.field, ['CRV', 'PNT', 'TILT', 'DEP', 'WID', 'SFB_FRONT', 'SFB_REAR', 'SFB_BVL_FRONT', 'SFB_BVL_REAR', 'SFB_FLAT_FRONT', 'SFB_FLAT_REAR'], '截面字段');
      out.value = finiteNumber(event.value, -LIMITS.numericMagnitude, LIMITS.numericMagnitude, '截面设置值');
    }
    else if (type === 'SECTION_TICK') {
      keys(event, ['type', 'delta'], ['type', 'delta']);
      out.delta = finiteNumber(event.delta, 0, 60, '截面旋转时间');
    }
    else if (type === 'TICK') {
      keys(event, ['type', 'delta'], ['type', 'delta']);
      out.delta = finiteNumber(event.delta, 0, 1, '加工进度');
    }
    else fail('UNKNOWN_EVENT', '练习文件包含不支持的操作：' + type.slice(0, 50));
    return out;
  }
  // #endregion AUDIT:SESSION-02
  // #region AUDIT:SESSION-03 資料指紋與控制器建立
  /* @audit
   * 指紋檢查本地資料版本相容性，不證明作者身份；控制器將 state 與重放事件分開保存。
   */
  function findCase(id) {
    engine();
    var cases = LAB.data.cases, found = cases.find(function (item) {
      return item.id === id;
    });
    if (!found) fail('UNKNOWN_CASE', '当前软件没有此病例，无法恢复练习。');
    return found;
  }
  function stable(value) {
    if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
    if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(function (key) {
      return JSON.stringify(key) + ':' + stable(value[key]);
    }).join(',') + '}';
    return JSON.stringify(value);
  }
  function fingerprint(value) {
    var input = stable(value), hash = 2166136261;
    for (var i = 0; i < input.length; i++) {
      hash ^= input.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return 'fnv1a32:' + (hash >>> 0).toString(16).padStart(8, '0');
  }
  // This version names the projection, not the replay rules. Keep the schema-1
  // identity shape: only the fingerprint namespace changes. Presentation paths
  // are an explicit allowlist; new fields, IDs, enum values, geometry, initial
  // settings and user-authored workorder content remain compatibility inputs.
  var IDENTITY_PREFIX = 'behavior-v1:';
  var PRESENTATION_PATHS = {
    profile: ['title', 'manualTitle', 'publication', 'tracer', 'blocker', 'disclaimer', 'sampleNotice', 'coordinateConvention', 'sourceIds'],
    case: ['title', 'description', 'difficulty', 'learningGoals', 'teachingTopicIds', 'evidence', 'sourceIds', 'limits', 'expectedTeachingOutcome',
      'frame.name', 'frame.note', 'lens.note', 'lens.fittingMark', 'lens.segmentDesign', 'lens.surfaceEvidence.description', 'lens.surfaceEvidence.sourceIds',
      'frame.curve3D.R.description', 'frame.curve3D.R.sourceIds', 'frame.curve3D.L.description', 'frame.curve3D.L.sourceIds']
  };
  // Verified against the shipped v1.0.3 catalog and schema-1 replay fixtures.
  // Each alias binds a legacy raw hash to one specific behavioral hash. Never
  // regenerate these aliases from edited data: that would bless changed rules.
  var LEGACY_IDENTITIES = {
    profile: {
      'le9000sx-pc-ce1-2006': ['32667554', '608590f1'],
      'le9000sx-plb2r-ce1-2006': ['6b2bf110', '4285dfdf']
    },
    case: {
      'first-night': ['9e5b59a5', '522dcbd4'],
      'asymmetric-pd': ['084f6c08', '13ad0e99'],
      'progressive-nylor': ['fc4897dd', '5a7afb0c'],
      'rimless-trivex': ['92b35427', 'eafd6e9f'],
      'bifocal-glass': ['d31f9df1', 'ff47f658'],
      'acrylic-outline': ['fa4351bf', '38e8eb4e'],
      'blank-too-small': ['8807f690', '7f2eb61a'],
      'wrong-pd-trial': ['e4c7e35e', '0da75376'],
      'passive-blocking': ['cdcac6f4', 'c577922c'],
      'bf-wrong-block': ['fc5a56d8', '0b6e9f71'],
      'progressive-asym': ['b372ee16', 'bb730291'],
      'guided-bevel': ['67cb3d7e', 'ddfe1e02'],
      'guided-groove': ['08acf8e3', '3157bdc2'],
      'executive-bevel': ['7fe12ef4', 'dd6fa1be'],
      'executive-groove': ['a4719ee7', '22ac3936'],
      'glass-safety-bevel': ['ae53b8c6', 'e42fd768'],
      'groove-too-thin': ['ab4454bf', '1c2bcbff'],
      'glass-groove-limit': ['9e3aa5cf', 'c623523d'],
      'frame-change-fit': ['b7a98412', 'c4da7ee8'],
      'frame-change-too-small': ['29eb90bf', '355d4b53'],
      'halfeye-centered': ['bc99a384', 'd4eaad07'],
      'halfeye-offset': ['1286c5b6', '7ef22924'],
      'bf-device-offset': ['bc085a44', 'dbaa627f'],
      'synthetic-frame-curve': ['794708fd', '498c85a8']
    }
  };
  function behavioralFingerprint(value, kind) {
    var projected = JSON.parse(JSON.stringify(value));
    PRESENTATION_PATHS[kind].forEach(function (path) {
      var parts = path.split('.'), last = parts.pop(), node = projected;
      parts.forEach(function (part) { node = node && node[part]; });
      if (node && typeof node === 'object') delete node[last];
    });
    return IDENTITY_PREFIX + fingerprint(projected);
  }
  function compatibleIdentity(saved, expected, value, kind) {
    if (saved.id !== expected.id || (kind === 'profile' && saved.revision !== expected.revision)) return false;
    if (saved.fingerprint === expected.fingerprint) return true;
    // An exact old raw identity still handles custom workorders and historical
    // data not listed above. Arbitrary unknown hashes are never accepted.
    if (saved.fingerprint === fingerprint(value)) return true;
    var alias = LEGACY_IDENTITIES[kind][saved.id];
    return !!alias && saved.fingerprint === 'fnv1a32:' + alias[0] && expected.fingerprint === IDENTITY_PREFIX + 'fnv1a32:' + alias[1];
  }
  function identity(c, deviceType) {
    var profile = LAB.polishing.profiles[deviceType||'PC'];
    return {
      profile: {
        id: profile.id, revision: profile.revision, fingerprint: behavioralFingerprint(profile, 'profile')
      }, case: {
        id: c.id, fingerprint: behavioralFingerprint(c, 'case')
      }
    };
  }
  function createController(c, practiceMode, spec, deviceType) {
    deviceType=choice(deviceType||'PC',['PC','PLB-2R'],'设备型号');
    var ids=identity(c,deviceType), mode=choice(practiceMode == null ? 'guided' : practiceMode, PRACTICE_MODES, '练习模式');
    var controller={
      state: LAB.engine.initial(spec?c:c.id,mode,deviceType), practiceMode:mode, events: [], initialCaseId: c.id, identity: ids, pendingTicks: 0, pendingBase: null, pendingSectionTicks: 0, pendingSectionBase: null, pendingDressingTicks:0, pendingDressingBase:null, resumedPaused: false, replayWork: 0
    };
    if(spec)controller.workorder=spec;
    return controller;
  }
  function create(caseId, practiceMode, deviceType) {
    engine();
    return createController(findCase(caseId == null ? LAB.data.cases[0].id : caseId),practiceMode,null,deviceType);
  }
  function createCustom(spec, practiceMode, deviceType) {
    engine();
    if(!LAB.workorders)fail('NOT_READY','自定义工单模块尚未就绪。');
    var validated,c;
    try{
      validated=LAB.workorders.validate(spec);
      c=LAB.workorders.create(validated);
    }
    catch(error){
      fail('INVALID_WORKORDER','自定义工单无效：'+String(error.message||error).slice(0,240));
    }
    return createController(c,practiceMode,validated,deviceType);
  }
  // #endregion AUDIT:SESSION-03
  // #region AUDIT:SESSION-04 重放成本與動畫壓縮
  /* @audit
   * 保留可恢復配額；flush 把待合併 TICK／SECTION_TICK 轉成受限事件記錄。
   */
  function eventLimit(count) {
    if (count > LIMITS.events) fail('EVENT_LIMIT', '练习记录超过 5000 个操作，请另存后开始新练习。');
  }
  function append(events, event) {
    eventLimit(events.length + 1);
    return events.concat([event]);
  }
  function nextWork(controller, state) {
    var total = controller.replayWork + 1 + ((state || controller.state).runs || []).length;
    if (total > LIMITS.replayWork) fail('REPLAY_LIMIT', '练习的重放工作量超过限制，请另存后开始较短的新练习。');
    return total;
  }
  function recoverable(controller) {
    var dressing=controller.state.maintenance?.dressing;
    var pending = (controller.pendingTicks ? 1 : 0) + (controller.pendingSectionTicks ? 1 : 0)+(controller.pendingDressingTicks?1:0)+(controller.pendingTraceTicks?1:0);
    var stop = (controller.state.phase === 'running'||dressing?.running ? 1 : 0)+(LAB.tracing.busy(controller.state)?(controller.state.traceRig?2:1):0);
    // Recovery also cancels active calibration and finishes polishing-wheel
    // inertia. Reserve both STOP and the subsequent DRESS_TICK while spinning.
    if(LAB.tracerCalibration.active(controller.state))stop++;
    if(dressing?.coasting>0||dressing?.running&&dressing.wheel==='POLISH')stop++;
    var runs = (controller.state.runs || []).length;
    // A running file is always restored with STOP. Reserve that action and a
    // pending compacted TICK now, rather than failing only on save or restore.
    eventLimit(controller.events.length + pending + stop);
    if (controller.replayWork + (pending + stop) * (1 + runs) > LIMITS.replayWork) fail('REPLAY_LIMIT', '练习记录已达到可恢复的工作量上限，请另存后开始新练习。');
    return controller;
  }
  /* @audit
   * [重放一致性] 將動畫中尚未入列的增量寫成有限事件；匯出與非動畫操作前都需先 flush。
   */
  function flush(controller) {
    if(controller.pendingTraceTicks)controller=Object.assign({
    },controller,{
      events:append(controller.events,{
        type:'TRACE_TICK',delta:controller.pendingTraceTicks
      }),replayWork:nextWork(controller,controller.pendingTraceBase),pendingTraceTicks:0,pendingTraceBase:null
    });
    if(controller.pendingDressingTicks)controller=Object.assign({
    },controller,{
      events:append(controller.events,{
        type:'DRESS_TICK',delta:controller.pendingDressingTicks
      }),replayWork:nextWork(controller,controller.pendingDressingBase),pendingDressingTicks:0,pendingDressingBase:null
    });
    if (controller.pendingSectionTicks) {
      var sectionWork = nextWork(controller, controller.pendingSectionBase);
      controller = Object.assign({
      }, controller, {
        events: append(controller.events, {
          type: 'SECTION_TICK', delta: controller.pendingSectionTicks
        }), pendingSectionTicks: 0, pendingSectionBase: null, replayWork: sectionWork
      });
    }
    if (!controller.pendingTicks) return controller;
    var work = nextWork(controller, controller.pendingBase);
    return Object.assign({
    }, controller, {
      events: append(controller.events, {
        type: 'TICK', delta: controller.pendingTicks
      }), pendingTicks: 0, pendingBase: null, replayWork: work
    });
  }
  function finishingAllowed(state) {
    if ((state.runs || []).length >= LIMITS.completedRuns) fail('RUN_LIMIT', '单份练习最多保存 32 次完成记录，请另存后重置练习。');
  }
  // #endregion AUDIT:SESSION-04
  // #region AUDIT:SESSION-05 對外事件入口
  /* @audit
   * 此入口負責校驗、壓縮和配額，engine.dispatch 負責設備規則；UI 應呼叫本層。
   */
  /* @audit
   * [雙層責任] 先 normalizeEvent，再做配額與動畫合併，才交 engine.dispatch；不要從 UI 繞過此層以免無法恢復操作。
   */
  /**
   * @typedef {Object} SessionController Owns state, bounded event log and compressed timing.
   * @property {State} state Read-only current device state.
   * @param {SessionController} controller Must survive validation failures unchanged.
   * @param {Event} rawEvent Untrusted public event, validated before commit.
   * @returns {SessionController} New controller; throws SessionError on invalid input/quota.
   */
  function dispatch(controller, rawEvent) {
    var event = normalizeEvent(rawEvent, true), E = engine();
    if (event.type === 'RESET') {
      var mode=event.practiceMode == null ? controller.practiceMode : event.practiceMode;
      if(controller.workorder && (event.caseId==null || event.caseId===controller.initialCaseId))return createCustom(controller.workorder,mode,controller.state.deviceType);
      return create(event.caseId == null ? controller.initialCaseId : event.caseId,mode,controller.state.deviceType);
    }
    if(event.type==='TRACE_TICK'){
      if(!LAB.tracing.active(controller.state)||!event.delta)return controller;
      if(controller.pendingTicks||controller.pendingSectionTicks||controller.pendingDressingTicks||(controller.pendingTraceTicks||0)+event.delta>60)controller=flush(controller);
      const base=controller.pendingTraceBase||controller.state,total=(controller.pendingTraceTicks||0)+event.delta;
      return recoverable(Object.assign({
      },controller,{
        state:E.dispatch(base,{
          type:'TRACE_TICK',delta:total
        }),pendingTraceBase:base,pendingTraceTicks:total
      }));
    }
    if(controller.pendingTraceTicks)controller=flush(controller);
    if(event.type==='DRESS_TICK'){
      if(controller.state.screen!=='DRESSING'||!(controller.state.maintenance.dressing.running||controller.state.maintenance.dressing.coasting>0)||!event.delta)return controller;
      if(controller.pendingTicks||controller.pendingSectionTicks||(controller.pendingDressingTicks||0)+event.delta>60)controller=flush(controller);
      const base=controller.pendingDressingBase||controller.state,total=(controller.pendingDressingTicks||0)+event.delta;
      return recoverable(Object.assign({
      },controller,{
        state:E.dispatch(base,{
          type:'DRESS_TICK',delta:total
        }),pendingDressingBase:base,pendingDressingTicks:total
      }));
    }
    if(controller.pendingDressingTicks)controller=flush(controller);
    if (event.type === 'SECTION_TICK') {
      if (controller.state.phase !== 'awaiting' || !controller.state.simulation || !controller.state.simulation.rotation || event.delta === 0) return controller;
      if (controller.pendingTicks) controller = flush(controller);
      var sectionBase = controller.pendingSectionBase || controller.state;
      // A full turn (12 seconds at 30 degrees/second) changes no machining data.
      // Re-evaluate from the base so frame rate cannot accumulate angular drift.
      var sectionTotal = (controller.pendingSectionTicks + event.delta) % 12;
      var sectionState = sectionTotal === 0 ? sectionBase : E.dispatch(sectionBase, {
        type:'SECTION_TICK', delta:sectionTotal
      });
      return recoverable(Object.assign({
      }, controller, {
        state:sectionState, pendingSectionTicks:sectionTotal, pendingSectionBase:sectionTotal ? sectionBase : null
      }));
    }
    if (event.type === 'TICK') {
      if (controller.pendingSectionTicks) controller = flush(controller);
      if (controller.state.phase !== 'running' || event.delta === 0) return controller;
      var base = controller.pendingBase || controller.state, total = controller.pendingTicks + event.delta;
      if (1 - (base.progress + total) <= Number.EPSILON) {
        // Ordinary ticks do not affect results or sequence numbers. Normalize
        // automatic completion and manual skipping to the same replay action.
        finishingAllowed(base);
        var done = {
          type: 'FINISH'
        };
        var work = nextWork(controller, base), events = append(controller.events, done);
        return recoverable(Object.assign({
        }, controller, {
          state: E.dispatch(base, done), events: events, pendingTicks: 0, pendingBase: null, replayWork: work
        }));
      }
      eventLimit(controller.events.length + 1);
      return recoverable(Object.assign({
      }, controller, {
        state: E.dispatch(base, {
          type: 'TICK', delta: total
        }), pendingTicks: total, pendingBase: base
      }));
    }
    var clean = flush(controller);
    if (event.type === 'FINISH' && clean.state.phase === 'running') finishingAllowed(clean.state);
    var work = nextWork(clean), events = append(clean.events, event);
    return recoverable(Object.assign({
    }, clean, {
      state: E.dispatch(clean.state, event), events: events, replayWork: work
    }));
  }
  // #endregion AUDIT:SESSION-05
  // #region AUDIT:SESSION-06 存檔匯出與完整輸入檢查
  /* @audit
   * 匯出只保存可重放內容；checkText 在 JSON.parse 前檢查容量和嵌套深度。
   */
  function utf8Length(text) {
    var length = 0;
    for (var i = 0; i < text.length; i++) {
      var c = text.charCodeAt(i);
      if (c < 128) length++;
      else if (c < 2048) length += 2;
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < text.length && text.charCodeAt(i + 1) >= 0xdc00 && text.charCodeAt(i + 1) <= 0xdfff) {
        length += 4;
        i++;
      }
      else length += 3;
    }
    return length;
  }
  /* @audit
   * [持久化] 只輸出標識、合法事件和必要工單；不信任外部 state/result。匯出前確保仍可恢復。
   */
  function exportSession(controller) {
    var clean = recoverable(flush(controller)), payload = {
      format: FORMAT, schemaVersion: SCHEMA, replayVersion: REPLAY, practiceMode:clean.practiceMode, profile: clean.identity.profile, case: clean.identity.case, events: clean.events
    };
    if(clean.migration)payload.migration=clean.migration;
    if(clean.workorder)payload.workorder=clean.workorder;
    var output = JSON.stringify(payload, null, 2);
    if (utf8Length(output) > LIMITS.bytes) fail('FILE_TOO_LARGE', '练习文件超过 1 MiB，无法保存。');
    return output;
  }
  function checkText(text) {
    if (typeof text !== 'string') fail('INVALID_FORMAT', '请选择 JSON 文本练习文件。');
    if (text.length > LIMITS.bytes || utf8Length(text) > LIMITS.bytes) fail('FILE_TOO_LARGE', '练习文件超过 1 MiB，已拒绝读取。');
    var depth = 0, quoted = false, escape = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (quoted) {
        if (escape) escape = false;
        else if (c === '\\') escape = true;
        else if (c === '"') quoted = false;
      }
      else if (c === '"') quoted = true;
      else if (c === '{' || c === '[') {
        if (++depth > LIMITS.depth) fail('DEPTH_LIMIT', '练习文件嵌套过深，已拒绝读取。');
      }
      else if (c === '}' || c === ']') depth--;
    }
  }
  // #endregion AUDIT:SESSION-06
  // #region AUDIT:SESSION-07 匯入、遷移確認與重放
  /* @audit
   * 舊規則需使用者明確選擇重算副本；中途存檔恢復為停止狀態，不自動啟動加工。
   */
  /* @audit
   * [原子恢復] 新控制器在本地完整重放成功後才回傳；呼叫端成功後才替換目前控制器。舊版遷移會重算結果，不改原檔。
   */
  /**
   * @param {string} text Bounded untrusted JSON; state/results are rebuilt from events.
   * @param {Object=} options Explicit migration consent, never implicit trust of old rules.
   * @returns {SessionController} Fully replayed candidate; active operations restore paused.
   * Caller must replace its current controller only after this call succeeds.
   */
  // Shared bounded preflight for imports and historical displays. No replay or
  // active controller is created by this structural validation.
  function inspectSession(text) {
    checkText(text);
    var payload;
    try {
      payload = JSON.parse(text);
    }
    catch (_) {
      fail('INVALID_JSON', '练习文件不是有效 JSON，当前练习保持不变。');
    }
    keys(payload, ['format', 'schemaVersion', 'replayVersion', 'practiceMode', 'migration', 'profile', 'case', 'events','workorder'], ['format', 'schemaVersion', 'replayVersion', 'profile', 'case', 'events']);
    if (payload.format !== FORMAT) fail('WRONG_FORMAT', '此文件不是 AFTERIMAGE 练习文件；结果报告不能当作练习存档导入。');
    var legacy = payload.schemaVersion === SCHEMA && [5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22].includes(payload.replayVersion), legacy5=legacy&&payload.replayVersion===5;
    if (payload.schemaVersion !== SCHEMA || (!legacy && payload.replayVersion !== REPLAY)) fail('UNSUPPORTED_VERSION', '此练习格式或规则版本不受当前软件支持。');
    if(legacy5 && (own(payload,'practiceMode') || own(payload,'migration')))fail('INVALID_FORMAT','旧规则存档不能声明新练习模式或迁移元数据。');
    if(legacy && payload.replayVersion<7 && own(payload,'workorder'))fail('INVALID_FORMAT','旧规则存档不能包含当时不存在的自定义工单。');
    var mode=legacy5?'guided':choice(payload.practiceMode,PRACTICE_MODES,'练习模式');
    if(own(payload,'migration')){
      keys(payload.migration,['fromReplay','toReplay','strategy'],['fromReplay','toReplay','strategy']);
      if([5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22].indexOf(payload.migration.fromReplay)<0 || payload.migration.fromReplay>=payload.replayVersion || payload.migration.toReplay!==payload.replayVersion || payload.migration.strategy!=='recomputed')fail('INVALID_FORMAT','迁移来源记录不受支持。');
    }
    keys(payload.profile, ['id', 'revision', 'fingerprint'], ['id', 'revision', 'fingerprint']);
    keys(payload.case, ['id', 'fingerprint'], ['id', 'fingerprint']);
    Object.keys(payload.profile).forEach(function (key) {
      textValue(payload.profile[key], '设备资料标识');
    });
    Object.keys(payload.case).forEach(function (key) {
      textValue(payload.case[key], '病例资料标识');
    });
    var deviceType=payload.profile.id===LAB.polishing.profiles['PLB-2R'].id?'PLB-2R':'PC';
    if(deviceType==='PLB-2R'&&payload.replayVersion<20)fail('UNSUPPORTED_VERSION','FE-100 记录需要当前规则。');
    if(own(payload,'workorder')){
      try{LAB.workorders.validate(payload.workorder);}
      catch(error){fail('INVALID_WORKORDER','自定义工单无效：'+String(error.message||error).slice(0,240));}
    }
    if (!Array.isArray(payload.events)) fail('INVALID_FORMAT', '操作记录必须是数组。');
    eventLimit(payload.events.length);
    var events = payload.events.map(function (event) {
      return normalizeEvent(event, false);
    });
    if(payload.replayVersion<20&&events.some(e=>e.type.startsWith('POL_')||['DRESS_SOAK','DRESS_LENGTH'].includes(e.type)||e.type==='DRESS_SELECT'&&(e.wheel==='POLISH'||e.tool==='WA4000')))fail('INVALID_EVENT','旧规则没有抛光维护事件。');
    if(legacy&&payload.replayVersion<19&&events.some(e=>e.type.startsWith('TC_')))fail('INVALID_EVENT','旧规则没有描形器校准事务。');
    if(legacy&&payload.replayVersion<17&&events.some(e=>['SECONDARY_CANCEL','TANK_CLEAN','SERVICE_SETUP','SERVICE_ABORT'].includes(e.type)||e.type==='MAINT_SETUP'&&!['axis','pd','tilt'].includes(e.field)||e.type==='MAINT_MEASURE'&&!['AXIS','PD'].includes(e.kind)))fail('INVALID_EVENT','旧规则没有新增校正或维护计数事件。');
    if(legacy&&payload.replayVersion<15&&events.some(function(e){
      return ['BEVEL_CANCEL','BEVEL_MEASURE'].includes(e.type);
    }))fail('INVALID_EVENT','旧规则存档包含当时不存在的尖边维护事件。');
    if(legacy&&payload.replayVersion<16&&events.some(e=>e.type.startsWith('MAINT_')||e.type.startsWith('DRESS_')))fail('INVALID_EVENT','旧规则没有这些维护事件。');
    if(legacy&&payload.replayVersion<16&&events.some(e=>['TRACE_BEGIN','TRACE_TICK','TRACE_FINISH','TRACE_INSTALL','TRACE_RUN','TRACE_REMOVE','TRACE_SUPPORT'].includes(e.type)))fail('INVALID_EVENT','旧规则没有有时序描形事件。');
    if(legacy&&payload.replayVersion<14&&events.some(function(e){
      return ['SIZE_CANCEL','SIZE_MEASURE'].includes(e.type);
    }))fail('INVALID_EVENT','旧规则存档包含当时不存在的尺寸维护事件。');
    if(legacy5 && events.some(function(e){
      return e.type==='SUBMIT_REVIEW';
    }))fail('INVALID_EVENT','旧规则存档包含当时不存在的教学提交事件。');
    if(legacy && payload.replayVersion<7 && events.some(function(e){
      return e.type==='TRACE_SETUP';
    }))fail('INVALID_EVENT','旧规则存档包含当时不存在的描形教学设置。');
    return {payload,events,legacy,legacy5,mode,deviceType};
  }
  function importSession(text, options) {
    var {payload,events,legacy,legacy5,mode,deviceType}=inspectSession(text);
    var controller = own(payload,'workorder')?createCustom(payload.workorder,mode,deviceType):create(payload.case.id,mode,deviceType), expected = controller.identity;
    var identityCase = controller.workorder ? controller.state.caseData : findCase(controller.initialCaseId);
    if (!compatibleIdentity(payload.profile, expected.profile, LAB.polishing.profiles[deviceType], 'profile') || !compatibleIdentity(payload.case, expected.case, identityCase, 'case')) fail('INCOMPATIBLE_DATA', '病例或设备资料已不同，兼容性校验失败；请使用保存此练习时的数据版本。');
    if(legacy && !(options && options.allowLegacyReplay===true))fail('LEGACY_CONFIRMATION_REQUIRED',payload.replayVersion>=19?"规则 23 不再接受未形成完整沟槽的校准读数。确认后将按当前规则重放副本，重新检查加工结果，并移除不符合条件的旧校准记录；原文件不变，请复核后另存。":'规则 19 新增测量尺寸不足停留和 90 mm 范围限制，旧记录可能不再到达原完成状态。这是 '+(legacy5?'v0.4':payload.replayVersion===6?'v0.5':payload.replayVersion===7?'v0.6':'v0.7（规则 '+payload.replayVersion+'）')+' 的练习记录。可以按新版规则重放副本，但修正后的 PD、布局预设、装夹顺序、工序与判定可能改变结果；空载 CHUCK 会动作，Size / Bevel / AXIS / PD adjustment 与 Wheel dressing 现在可以进入操作，旧记录后续按键可能产生不同状态。规则 18 修正了被拒绝重启时描形／维护事务丢失，旧文件将按修正后的准入规则重算。原文件不变，请选择“按新版规则重放副本”后继续。');
    // Bound accumulated replay work as well as file size: each archived run
    // contains geometry, so 5000 events with many full run records cost more.
    events.forEach(function (event, index) {
      try {
        // Old saved key presses must still address their old parameter/bank.
        // Expand to current legal key events, so the migrated export replays identically.
        if(legacy&&payload.replayVersion<17&&event.type==='CURSOR'){
          const st=controller.state,screen=st.screen;
          const oldIds=screen==='PARAM'?LAB.engine.parameterItems.filter(p=>!['LANGUAGE','BARCODE','DATA_TRANSFER','MAINTENANCE_MESSAGE'].includes(p.id)).map(p=>p.id):screen==='AXIS_ADJUST'?LAB.maintenance.axisItems.slice(0,6).map(p=>p.id):screen==='SFB_SETTINGS'?['DEP','WID','SFB_MODE','SFB_BVL_FRONT','SFB_BVL_REAR','SFB_FLAT_FRONT','SFB_FLAT_REAR']:null;
          const cursor=s=>screen==='PARAM'?s.paramCursor:screen==='AXIS_ADJUST'?s.maintenance.cursor:s.simulation.cursor;
          if(oldIds&&oldIds.includes(cursor(st))){
            const target=oldIds[(oldIds.indexOf(cursor(st))+(event.direction<0?-1:1)+oldIds.length)%oldIds.length];
            for(let n=0;n<32;n++){
              controller=dispatch(controller,event);
              if(cursor(controller.state)===target)break;
            }
            if(cursor(controller.state)!==target)fail('REPLAY_FAILED','旧菜单项目无法映射到当前菜单。');
            return;
          }
        }
        controller = dispatch(controller, event);
      }
      catch (error) {
        if (error && error.name === 'SessionError') throw error;
        fail('REPLAY_FAILED', '第 ' + (index + 1) + ' 条操作无法重放，当前练习保持不变。');
      }
    });
    controller = flush(controller);
    if(LAB.tracerCalibration.active(controller.state)){
      controller=dispatch(controller,{type:'TC_CANCEL'});
      controller.resumedPaused=true;
    }
    if(LAB.tracing.busy(controller.state)){
      controller=dispatch(controller,{
        type:'TRACE_STOP'
      });
      if(LAB.tracing.active(controller.state))controller=dispatch(controller,{
        type:'TRACE_FINISH'
      });
      controller.resumedPaused=true;
    }
    if (controller.state.phase === 'running'||controller.state.maintenance?.dressing.running) {
      controller = dispatch(controller, {
        type: 'STOP'
      });
      controller.resumedPaused = true;
    }
    if(controller.state.maintenance.dressing.coasting>0){controller=dispatch(controller,{type:'DRESS_TICK',delta:controller.state.maintenance.dressing.coasting});controller=flush(controller);controller.resumedPaused=true;}
    if(legacy || payload.migration)controller.migration={
      fromReplay:payload.migration?payload.migration.fromReplay:payload.replayVersion,toReplay:REPLAY,strategy:'recomputed'
    };
    return controller;
  }
  // #endregion AUDIT:SESSION-07
  // #region AUDIT:SESSION-08 公開介面
  /* @audit
   * 結果報告和練習存檔格式不同；錯誤不能覆蓋使用者目前的控制器。
   */
  LAB.session = {
    create: create, createCustom:createCustom, dispatch: dispatch, export: exportSession, import: importSession, inspect: text=>inspectSession(text).payload, limits: LIMITS, format: FORMAT, schemaVersion: SCHEMA, replayVersion: REPLAY
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = LAB.session;
})(typeof globalThis !== 'undefined' ? globalThis : this);
// #endregion AUDIT:SESSION-08

/* @audit
 * AUDIT:MODULE-GUIDANCE｜操作用途、参数说明与精确教材路由。
 * 只读 state 的页面、光标和操作者输入；不读取病例答案或生成加工事件。
 * 手册依据与教学实现分开陈述；机器规则仍由 engine 负责。
 */
(function(global){
  'use strict';
  const LAB=global.LAB=global.LAB||{};
  // #region AUDIT:GUIDE-01 参数说明：所有公开参数均须有具体语义
  const parameters={
    INITIAL_FPD:['初始框心距','设置面板启动时的 FPD 起点，不是当前镜框的测量结果。本版重新启动面板时应用；双框描形并 DATA SET 后应核对实测 FPD。','pd','5-3'],
    INITIAL_PD:['初始瞳距','设置面板启动时的双眼 PD 起点。本版重启时应用并暂按两眼平分；必须按工单分别核对单眼 PD，默认值不代表患者要求。','pd','5-3'],
    LAYOUT_PRESET:['初始中心高度','以框几何中心为零点预设参考点高度，正值向上；不是直接填写 BT。眼点布局不应用此项。本版 DATA SET 和重启按对应布局应用，读取后核对高度形式与工单。','height','5-3'],
    MEASURE_FLAT:['平边前测量','Exec：平边粗磨前测量前表面并检查尺寸是否足够；None：允许省略该测量。但开启追加倒角准备，或进行倒角／开槽时仍需测量。观察下一次加工的测量阶段，不能把 None 当作关闭所有检查。','appendProcessing','5-3'],
    MIRROR:['描形镜像基准眼','R／L 指定双框描形后的形状基准眼，不是选择加工眼。另一眼使用镜像形状，但保留各眼周长。本版下一次 DATA SET 应用；周长分配用二维等比缩放近似。左右原形不完全镜像时，选取不同基准眼会改变另一眼的轮廓；应核对目标形状并重新载入。','tracing','5-3'],
    EXT_INTERFACE:['外部通讯接口','外部通讯未启用，此行固定为 None 且不可编辑。内部 MEM 可独立使用；无需连接外部设备。练习数据请通过存档导入导出，不使用这一行传输。','memory','5-4'],
    LAYOUT_MEMORY:['MEM 调用范围','Exec：调用轮廓时同时恢复已存布局；None：不恢复那组布局字段。本版仍读取轮廓相关 FPD。它不是保存开关，也不是练习 JSON；在 MEM 调用后核对实际恢复的字段。','memory','5-4'],
    TILT:['启用尖边倾斜调整','Exec 开放引导尖边中的 TILT；None 隐藏该项目。适用于薄厚差明显时检查尖边走势。PNT 整圈平移，TILT 改变各处相对位置；启用本项本身不会自动完成倾斜。EX 的球面曲线例外见教材。','gui','5-5、4-29、4-34'],
    REMEASURE:['粗磨后重新测量','不执行：不复测；全部：除玻璃外均复测；普通塑料：只对普通／高折射率塑料复测。完全省略测量的平边流程不复测。本版只展示工序，不预测真实形变。','appendProcessing','5-6'],
    GLS_SOFT:['玻璃 SOFT 默认选择','启用后，选择玻璃时默认开启柔和粗磨；长按 LENS 约 1 秒可切换。双光布局不可用，不计算实际噪声或破裂概率。','soft','5-6、4-58'],
    LANGUAGE:["面板语言标记","此行只读，不用于切换软件语言。请在设置中选择界面语言，设备提示和教学说明会同步切换。切换语言不会改变加工参数，也不会重置正在进行的练习。",'parameters','5-2'],
    BARCODE:['条码记忆接口','本版不支持条码扫描器与设备通信协议，此行固定为不启用；内部记忆和工单导入独立使用。请从工单菜单选择或导入工单，而不是在此输入条码。','memory','5-4'],
    DATA_TRANSFER:['外部接收数据过滤','仅适用于特殊通信规格且 Ext. interface 为 DVI。NON 接收全部；VALUE、MATER、POLIS、BF、ALL 过滤相应字段。本版无 DVI 通信，此行只读 NON。','parameters','5-5'],
    MAINTENANCE_MESSAGE:['维护提醒','Tank 在 70 片后提示清理水箱／泵和更换滤网；Wheel 在 2000 片后提示修整；Both 两项启用，None 隐藏计数提醒。计数仍继续。屏外可确认清理，完成精磨轮修整才重置砂轮维护周期；总加工数保留。','maintenance','5-6'],
    ADD_SFB:['为后续追加工序保留测量','Exec 应在原加工开始前设置，使原加工保留后续补倒角／补开槽所需测量；它不会立即执行倒角。加工结束后才开启，不能补回旧记录缺少的测量。追加还要求原杯、眼别、轮廓等关系有效。','appendProcessing','5-6、4-38、4-57'],
    HALF_EYE:['浅框夹具检查提示','Exec 在需半眼附件时暂停提示；None 关闭提示，不会换上小夹具。请在准备工位选择实际附件并确认；关闭提示不能消除夹具干涉。','halfeye','5-4'],
    BF_SIDE:['BF 杯位水平约定','负值表示从子片顶线中心向外，左右眼方向相反。它表示机器预期杯位，不移动已贴杯体。使用 CE-1 应保持外 5 mm，即 −5；偏离示例用于学习定位错误。范围与整数步长为教学约定。','bifocal','5-5'],
    BF_HEIGHT:['BF 杯位垂直约定','正值表示从子片顶线中心向上。使用 CE-1 应保持 +5 mm；机器预期与实际制块必须一致。本版改参数不移动实体杯，范围与整数步长为教学约定。','bifocal','5-5'],
    REVERSE_PC:['PC 粗磨变向','启用后，在聚碳酸酯粗磨中改变转向。本版记录并显示动作，不据此提高评分或预测加工质量。此项只适用于聚碳酸酯材料，其他材料不受影响。','presets','5-5'],
    REVERSE_GLS:['玻璃粗磨变向','启用后，在玻璃粗磨中改变转向与接触侧。动作节奏用于教学，不预测实际效率或磨轮寿命。此项只适用于玻璃，不会改变镜片的工单处方。','presets','5-5']
  };
  for(const material of ['PLA','GLS'])for(const frame of ['MTL','CEL'])parameters['SIZE_'+material+'_'+frame]=[
    material+'／'+frame+' 尺寸预设',
    '此值为匹配材料与框类的 SIZ 初值，普通塑料组含高折射率、聚碳酸酯、丙烯酸树脂与 Trivex；PNT和尼龙绳框不套用。读取描形、切换类别或编辑匹配预设时应用。它不是精磨维护值；修改后须核对布局页，避免重复补偿。范围 ±9.95 mm，步长 0.05 mm。','sizeAdjustment','5-3、8-13'];
  const parameter=id=>parameters[id];
  // #endregion AUDIT:GUIDE-01
  // #region AUDIT:GUIDE-02 菜单用途及按当前页面选择教材
  const menus={
    COUNTER:['加工计数','查看虚拟设备已完成镜片的分类累计。同片修边不重复计片，追加工序各计一次为教学口径；面板重启保留，存档恢复，新练习重置，不代表实机终身计数。SELECT 进入／返回。','parameters','5-1'],
    SIZE_ADJUST:['尺寸校正','成品尺寸与预期不符时，先测量并排除工单和分类错误，再检查对应 Finish；Rough 调整留给精磨的余量。SELECT 进入。','sizeAdjustment','8-13、8-18'],
    BEVEL_ADJUST:['尖边位置校正','试片尖边偏离指定位置时检查 Bevel constant；不是每副镜片都要执行。SELECT 进入，按试片检查与复测流程操作。','bevelAdjustment','8-14～8-15'],
    SFB_SETTINGS:['沟槽与倒角初值／校正','前七项为加工初值，后六项是槽位置、轮高和前后倒角轮位置补偿。实际偏差先取片测量，再校正并用新片复测；和 GUI 当前片临时调整分开。SELECT 进入／返回。','sfb','8-26～8-35'],
    DRESSING:['砂轮修整','维护砂轮工作面。空载张开夹具后 SELECT 进入；开罩、选择正确修整棒。START 转动／切换供水，SFB 伸出倒角轮，RETOUCH 切换室内清洗喷嘴；STOP 停水停转，SELECT 退出。菜单预览不会启动机器。','wheelDressing','8-1～8-4'],
    AXIS_ADJUST:['轴位校正','纠正设备加工轴偏差，不改变处方。SELECT 进入；↑／↓ 选材料及 bevel/flat，−／＋ 调整，SELECT 保留。先试加工、取片测量，再校正并换新试片复测。','axisAdjustment','8-16～8-17'],
    PD_ADJUST:['定位校正','校正设备定位偏差，增加常数增大成品 PD；不改变患者要求。SELECT 进入，↑／↓ 选择 PD constant 或平磨镜框倾角，−／＋ 调整。先取片测量，再用新试片复测。','pdAdjustment','8-19、4-59']
  };
  const fields={FPD:'pd',PD:'pd',HEIGHT:'height',LAYOUT:'blocking',SIZ:'size',MEM:'memory'};
  function pageTopic(s){
    if(s.screen==='MENU')return (menus[s.menuCursor]||menus.COUNTER)[2];
    if(s.screen==='PARAM')return (parameter(s.paramCursor)||[])[2]||'parameters';
    return ({AXIS_ADJUST:'axisAdjustment',PD_ADJUST:'pdAdjustment',DRESSING:'wheelDressing',SIZE_ADJUST:'sizeAdjustment',BEVEL_ADJUST:'bevelAdjustment',SFB_SETTINGS:'sfb',COUNTER:'parameters',BEVEL:'gui',GROOVE:'groove',HALF_EYE:'halfeye',THICKNESS:'groove',LAYOUT:fields[s.cursor]||'panel'})[s.screen]||'panel';
  }
  function actionTopic(s,action,hold=0){
    if(s.screen==='DRESSING'&&['sfb','start','stop','cover','form','retouch'].includes(action))return 'wheelDressing';
    if(['form','up','down','minus','plus','screen'].includes(action))return pageTopic(s);
    return ({trace:'tracing','trace-install':'tracing','trace-remove':'tracing','trace-support':'tracing',block:'blocking',material:hold?'soft':'materials',frame:'materials',mode:'processModes',fc:'frameChanging',eye:'pd',cover:'safety',mount:'blocking',clamp:'blocking',sfb:'sfb',retouch:'retouch',load:s.cursor==='MEM'?'memory':'tracing',start:s.screen==='LAYOUT'&&s.cursor==='MEM'?'memory':pageTopic(s),stop:pageTopic(s),'power-cycle':'memory','new-blank':'workflow'})[action]||null;
  }
  function current(s){
    if(s.phase==='stopped'&&s.service?.timeout)return ['砂轮堵塞超时','当前为教学堵塞超时停机，START 不能继续。请在维护提醒中结束本次试片，再取片修整；换新毛坯试加工检查。','wheelDressing','8-1'];
    if(s.phase==='awaiting'&&s.screen==='LAYOUT')return ['截面确认中的布局查看','当前只查看布局，不能在此修改布局或用 START 跳过截面确认。按 MENU 回截面，检查薄厚处与整圈后再 START 继续。','gui','4-28'];
    if(s.screen==='MENU')return menus[s.menuCursor]||menus.COUNTER;
    if(s.screen==='PARAM'){
      const p=parameter(s.paramCursor);
      return p?[p[0],p[1]+' '+(LAB.engine.parameterItems.find(i=>i.id===s.paramCursor)?.readonly?'此项只读。':'↑／↓ 选项，−／＋ 修改；MENU 回布局。'),p[2],p[3]]:menus.COUNTER;
    }
    if(s.screen==='DRESSING')return ['砂轮修整 · 直接按键操作',LAB.maintenance.dressingNavigationHint+' '+LAB.maintenance.dressingContactHint(s.maintenance.dressing.wheel)+' 空载开罩核对工具；START 切换供水，SFB 启动倒角轮；撤棒冲洗后 STOP，停稳后 SELECT 退出。','wheelDressing','8-1～8-4'];
    if(['AXIS_ADJUST','PD_ADJUST'].includes(s.screen)){const e=menus[s.screen];return [e[0],s.screen==='PD_ADJUST'&&s.maintenance.cursor==='tilt'?'平磨镜框倾角：0～30°，步长 0.5°，出厂 5°；模板描形无法取得此角时输入实测值，特殊镜框完成后恢复原值。当前计算为公开 cos 投影教学近似。':e[1],e[2],e[3]];}
    if(s.screen==='SIZE_ADJUST')return ['尺寸校正：先判断成品偏差','Finish 改最终尺寸；Rough 改粗磨余量。ACR→PLA，TRX→PC；NYL／PNT→flat。↑／↓ 选分类，−／＋ 修改；SELECT 或 MENU 保留返回，退出前可撤销本次修改。新加工使用新值，旧记录不变。','sizeAdjustment','8-13、8-18'];
    if(s.screen==='BEVEL_ADJUST')return ['尖边校正：纠正实际位置偏差','使用 SPH 0～+1 D 试片检查薄处。− 向镜片前侧，＋ 向后侧；SELECT 或 MENU 保留返回，退出前可撤销。PNT 决定当前路径位置，Bevel constant 是独立维护补偿；零不一定是正确校正值。','bevelAdjustment','8-14～8-15'];
    if(s.screen==='SFB_SETTINGS'){
      const correction=LAB.secondaryCalibration.items.find(i=>i.id===s.simulation?.cursor);
      if(correction)return [correction.label+' · 设备补偿',correction.help+' ↑／↓ 选项，−／＋ 调整；SELECT 保存返回，屏外可撤销补偿。先测量，再改常数，用新试片复测。范围 ±1 mm、0.05 mm 步长为教学约定。','sfb','8-27～8-33'];
      const field={DEP:'DEP：径向切入的槽深。',WID:'WID：前后方向的槽宽。',SFB_MODE:'模式：尖边 R 仅后缘、FR 前后缘；平边 R 也处理前后缘。',SFB_BVL_FRONT:'尖边前缘倒角量：削去前侧边角，不是尖顶位置。',SFB_BVL_REAR:'尖边后缘倒角量：削去后侧边角。',SFB_FLAT_FRONT:'平边前缘倒角量：与尖边组分别保存。',SFB_FLAT_REAR:'平边后缘倒角量：与尖边组分别保存。'}[s.simulation?.cursor]||'';
      return ['沟槽／倒角初值',field+' ↑／↓ 选项，−／＋ 修改，SELECT 返回。本版同时更新当前设置并保留初值供后续使用；已完成工件不变。GUI 临时调整不覆盖这里的初值。过大倒角可能侵犯槽壁，须检查整圈。','sfb','4-57、8-31～8-32'];
    }
    if(s.screen==='COUNTER')return menus.COUNTER;
    if(s.screen==='HALF_EYE')return ['先确认实际夹具','提示不会自动更换夹具。核对准备工位的实际附件；START 确认，STOP 返回。小夹具也可能因偏心而干涉。','halfeye','4-53～4-55'];
    if(s.screen==='THICKNESS')return ['边厚不足，需要检查槽位置','START 进入沟槽模拟检查，STOP 取消当前路径。改小外形或关闭提示并不自动增加槽壁厚度。','groove','4-41～4-49'];
    if(['BEVEL','GROOVE'].includes(s.screen)){
      const c=s.simulation?.cursor||'NONE';
      const details={NONE:'当前无参数光标：−／＋ 启动截面巡览，再按停止；SELECT 跳转薄／厚处，启用 TILT 时还包括基准／对侧。',CRV:'当前曲线：SELECT 切换数值／FRNT／REAR／RATIO；−／＋ 调整可编辑值。曲线改变整圈走势，不改变镜片表面。',PNT:'当前 PNT：− 向前、＋ 向后移动整条路径；不改变厚度、槽深或槽宽。',TILT:'当前 TILT：SELECT 设置基准／清除已有倾斜，−／＋ 调倾斜量。检查基准、对侧、薄处和厚处。',DEP:'当前 DEP：−／＋ 改径向槽深。已加工的槽不能靠减小设定而变浅。',WID:'当前 WID：−／＋ 改前后方向槽宽。增宽会减少两侧剩余材料。'};
      return ['截面检查 · '+(c==='PNT'?(s.screen==='GROOVE'?'{{groove.PNT}}':'{{profile.PNT}}'):c),(details[c]||'↑／↓ 选项目，−／＋ 调整当前值。')+' '+(s.phase==='awaiting'?'检查整圈后 START 确认继续；MENU 只查看布局，不替代截面确认。':'当前是否可编辑由加工阶段决定；AUT 粗磨时 SELECT 可请求 GUI，不能把运行显示当作任意编辑页。'),pageTopic(s),'3-11～3-12、4-25～4-35'];
    }
    if(s.phase==='stopped')return ['加工已暂停','STOP 不复原已去除材料。核对当前工件和状态后 START 继续；不把重新装片当作新毛坯。','retouch','4-23、4-60'];
    if(s.screen==='LAYOUT'&&s.cursor==='MEM')return ['MEM：先确认地址与保存范围','−／＋ 选地址；START 存入并覆盖该地址原数据；长按 DATA SET 调出。Layout memory 决定是否同时恢复布局。练习 JSON 和 MENU 长按保存的初始形式是另外两种保存。','memory','5-7～5-9'];
    return ['当前布局与加工准备','↑／↓ 选输入项目，SELECT 切换当前形式，−／＋ 改值。先读工单、描形并 DATA SET，再核对布局和制块；装片后夹紧再关罩。START 启动，完成后取片检查；同片修边先核对 RETOUCH 条件。',pageTopic(s),'3-7～3-10、4-22～4-23'];
  }
  // #endregion AUDIT:GUIDE-02
  LAB.guidance={parameters,menus,parameter,pageTopic,actionTopic,current};
})(typeof globalThis!=='undefined'?globalThis:window);

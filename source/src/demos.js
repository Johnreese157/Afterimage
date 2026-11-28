/* @audit
 * AUDIT:MODULE-DEMOS｜教材示范内容。只定义专用场景、面板事件和可验证结果。
 * setup 是公开标明的示例准备；steps 使用与操作面板相同的 session 事件。
 * 不使用当前考核工单，不编造设备提示；几何差异是教学分析。
 */
(function (global) {
  'use strict';
  const LAB=global.LAB=global.LAB||{};
  // #region AUDIT:DEMO-01 示范定义与完成条件
  const pdMatch=s=>s.loaded&&s.settings.pdForm==='MONO'&&s.settings.monoPD.R===29&&s.settings.monoPD.L===34;
  const pdSteps=[
    {title:'总数正确，不代表左右正确',text:'示例要求 R 29、L 34 mm，总 PD 为 63 mm。已预置错误的等分输入；比较当前总 PD 显示与几何定位，观察总数相同但左右位置不正确的情况。',target:'#lcd',events:[],expect:s=>s.settings.pdForm==='BIN'&&s.settings.pd===63},
    {title:'SELECT：查看单眼输入',text:'光标已在 PD。按 SELECT 切换为单眼形式，看到 R 31.5 mm；应为 29 mm。仅改变输入形式不会自动纠正旧数值。',target:'[data-action="form"]',events:[{type:'SELECT'}],expect:s=>s.settings.pdForm==='MONO'&&s.settings.monoPD.R===31.5}
  ];
  for(let i=1;i<=10;i++){
    const value=31.5-i*.25;
    pdSteps.push({title:'修正右眼：'+value.toFixed(2)+' mm',text:'按一次 −，减少 0.25 mm。观察 LCD 和定位点；右眼目标为 29 mm。',repeat:{index:i,total:10,first:i===1},target:'[data-action="minus"]',events:[{type:'ADJUST',direction:-1}],expect:s=>s.eye==='R'&&s.settings.monoPD.R===value});
  }
  pdSteps.push({title:'切换到左眼',text:'按 R/L 查看左眼，当前仍为 31.5 mm，示例要求为 34 mm。切换眼别不会修改工单目标。',target:'[data-action="eye"]',events:[{type:'EYE'}],expect:s=>s.eye==='L'&&s.settings.monoPD.L===31.5});
  for(let i=1;i<=10;i++){
    const value=31.5+i*.25;
    pdSteps.push({title:'修正左眼：'+value.toFixed(2)+' mm',text:'按一次 ＋，增加 0.25 mm。观察定位变化；总数相同的两组 PD 可以有不同的单眼位置。',repeat:{index:i,total:10,first:i===1},target:'[data-action="plus"]',events:[{type:'ADJUST',direction:1}],expect:s=>s.eye==='L'&&s.settings.monoPD.L===value});
  }
  pdSteps.push({title:'对照修正结果',text:'单眼输入现在为 R 29、L 34 mm。两眼合计仍为 63 mm，但水平定位与工单一致。可以重新播放，或点击“自己试试”回到错误示例练习。',target:'#lab-stage',events:[],expect:pdMatch});
  const definitions=[
    {id:'trace-load',title:'描形 → DATA SET',topics:['workflow','tracing'],caseId:'first-night',source:'描形与动态示意共用状态；夹持、测针路径和播放时长为教学近似。',setup:[],checkpoint:0,
      steps:[
        {title:'先看未描形状态',text:'这是专用示例工单，原练习已挂起。设备还没有载入轮廓。接下来先描框，再用 DATA SET 调入。',target:'[data-action="trace"][data-side="BOTH"]',events:[],expect:s=>!s.loaded&&!s.pendingTrace},
        {title:'双眼描形：数据进入待用区',text:'完成双眼镜框描形后，轮廓数据只是等待调入，尚未载入加工布局。下一步还要按 DATA SET；观察描形反馈和工作台状态。',target:'[data-action="trace"][data-side="BOTH"]',events:[{type:'TRACE',source:'FRAME',side:'BOTH'}],expect:s=>!!s.pendingTrace&&!s.loaded},
        {title:'DATA SET：载入布局',text:'按 DATA SET，将待用描形调入设备布局。观察 LCD、眼别及轮廓；载入后仍需按工单核对 PD 和高度。',target:'[data-action="load"]',events:[{type:'DATA_SET'}],expect:s=>s.loaded&&!s.pendingTrace},
        {title:'区分获得数据与使用数据',text:'描形负责获得轮廓，DATA SET 负责载入布局。完成本示范不代表已经制块、装夹或加工。点击“自己试试”可从未描形状态练习。',target:'#lcd',events:[],expect:s=>s.loaded&&!s.mounted}
      ],
      check:s=>[{label:'已完成描形',met:!!s.trace},{label:'已用 DATA SET 载入且无待用描形',met:!!s.loaded&&!s.pendingTrace}]
    },
    {id:'mono-pd',title:'单眼 PD：错误等分 → 修正',topics:['pd'],caseId:'asymmetric-pd',source:'工单为虚构示例；单眼瞳距与定位图使用教学几何模型。',checkpoint:2,
      setup:[{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA_SET'},{type:'SET',field:'height',eye:'R',value:21},{type:'SET',field:'height',eye:'L',value:19},{type:'CURSOR',direction:1},{type:'SELECT'},{type:'ADJUST',direction:1},{type:'ADJUST',direction:-1}],
      steps:pdSteps,
      check:s=>[{label:'轮廓已载入',met:!!s.loaded},{label:'使用单眼 PD 形式',met:s.settings.pdForm==='MONO'},{label:'右眼 PD = 29 mm（当前 '+s.settings.monoPD.R+'）',met:s.settings.monoPD.R===29},{label:'左眼 PD = 34 mm（当前 '+s.settings.monoPD.L+'）',met:s.settings.monoPD.L===34}]
    }
  ];
  LAB.demos={definitions,find:id=>definitions.find(d=>d.id===id),forTopic:id=>definitions.filter(d=>d.topics.includes(id))};
  // #endregion AUDIT:DEMO-01
})(typeof globalThis!=='undefined'?globalThis:this);

/* @audit
 * AUDIT:MODULE-LCD｜設備 LCD 的純顯示層
 * 維護來源：source/src/lcd.js；單檔 HTML 由 build.py 產生，應在來源修改後重新構建。
 * 依賴 engine 提供的狀態和幾何；輸出 LAB.lcd／LAB.lcdNote。640×360 是邏輯視框，不能稱作原機解析度。
 * 導覽：搜尋 AUDIT:LCD-；各區可用 VS Code 的 region 摺疊。
 * 註解標籤：[手冊]=文件明定行為；[近似]=軟體教學約定；[契約]=資料和函式責任。
 */
/* v0.7 LCD presentation contract. Geometry and machining remain in v0.6 modules.
 * Manual 3-9..12, 4-23..31, 5-1; logical 640x360 viewport is a teaching scaling
 * convention, not a claim about native pixel resolution or physical 1:1 size. */
(function(global){
  'use strict';
  const LAB=global.LAB=global.LAB||{};
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const number=(v,p=2)=>Number.isFinite(v)?v.toFixed(p):'—';
  const signed=v=>Number.isFinite(v)?(v>0?'+':'')+v.toFixed(1):'—';
  const stageName=stage=>({MEASURE:'测量',REMEASURE:'复测',ROUGH:'粗磨',RETOUCH:'修边',FINISH:'精磨',POLISH:'抛光',GROOVE:'开槽',SFB:'安全倒角'})[stage]||'';
  function modeLabel(state){
    const s=state.settings;
    return s.mode==='FLAT'?'':s.mode==='EX'&&state.screen==='BEVEL'&&
      state.parameters.tiltEnabled==='Exec'&&['MTL','CEL'].includes(s.frame)?'GUI':s.mode;
  }
  function sfbMark(s){
    if(!s.sfb)return '';
    const both=s.machining?.sfbMode==='FR'||['NYL','PNT'].includes(s.frame);
    return `<g transform="translate(422 15) scale(1.5)" data-lcd-mark="sfb" aria-label="SFB ${both?'F & R':'R'}"><path d="${both?'M2 13V5L5 2H10L13 5V13':'M2 13V2H10L13 5V13'}" fill="none" stroke="currentColor"/></g>`;
  }
  function flowNote(state){
    if(!state.snapshot||!['running','stopped','awaiting'].includes(state.phase))return '';
    const stage=stageName(LAB.engine.processingStage(state));
    const plan=state.workflow?.plan||(state.snapshot.operation==='RETOUCH'?['RETOUCH','FINISH']:[]);
    let note='教学工序：'+plan.map(stageName).filter(Boolean).join(' → ')+'。';
    if(stage)note+='当前'+stage+(state.phase==='stopped'?'（已停止）':'')+'。';
    if(state.phase==='awaiting')note+='等待面板确认；播放与快进都不能代替 START。';
    if(state.snapshot.skippedSecondary)note+='本次 SIZ 已改变，不再追加开槽或安全倒角。';
    return note+'进度与时长为教学约定。 ';
  }
  // #region AUDIT:LCD-01 視框、單位與數值格式
  /* @audit
   * 所有畫面等比縮放；小數位、正負號和無效值符號各自有顯示規則。
   */
  function viewport(points,extras=[],height=145){
    const all=points.concat(extras).filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y));
    const x=Math.max(1,...all.map(p=>Math.abs(p.x))),y=Math.max(1,...all.map(p=>Math.abs(p.y)));
    // Layout uses one display scale for ordinary frames, not per-outline zoom.
    // Keep a five-unit outline inset; only oversized data trigger fit-to-view.
    // The 155-unit processing view retains its scale (also used by live scanning).
    const layoutView=height===145;
    const ordinary=layoutView&&x*3<=95&&y*3<=height/2-5;
    const inset=ordinary?5:12;
    // Reference/cup marks can extend 13 units (BF segment), unlike the outline.
    const marks=extras.filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y));
    const markX=Math.max(1,...marks.map(p=>Math.abs(p.x))),markY=Math.max(1,...marks.map(p=>Math.abs(p.y)));
    const markFit=layoutView?Math.min(86/markX,(height/2-14)/markY):Infinity;
    const cx=100,cy=height/2,scale=Math.min(layoutView?3:2.5,(100-inset)/x,(height/2-inset)/y,markFit);
    return {cx,cy,scale,map:p=>({x:cx-p.x*scale,y:cy-p.y*scale})};
  }
  function parameterText(item,value){
    if(typeof value!=='number')return String(value??'—');
    if(item.id.startsWith('SIZE_')||['INITIAL_FPD','INITIAL_PD'].includes(item.id))return number(value,2);
    return number(value,item.id==='LAYOUT_PRESET'?1:0);
  }
  /* [近似] 指示線依引擎角度與離散加工輪廓求交，不另開動畫時鐘。
   * 截面仍使用引擎最近的計算樣本；不插值材料邊界，避免把缺料畫回來。
   * 非星形輪廓取射線遇到的第一個正向邊界；無交點保留有效樣本位置。 */
  function scanPoint(points,angle,fallback=null){
    if(!Number.isFinite(angle)||!Array.isArray(points)||points.length<3)return fallback;
    const rad=angle*Math.PI/180,dx=Math.cos(rad),dy=Math.sin(rad);
    let nearest=Infinity;
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      if(![a?.x,a?.y,b?.x,b?.y].every(Number.isFinite))continue;
      const ex=b.x-a.x,ey=b.y-a.y,den=dx*ey-dy*ex;
      if(Math.abs(den)<1e-10)continue;
      const distance=(a.x*ey-a.y*ex)/den,t=(a.x*dy-a.y*dx)/den;
      if(distance>1e-9&&t>=-1e-9&&t<=1+1e-9)nearest=Math.min(nearest,distance);
    }
    return Number.isFinite(nearest)?{x:dx*nearest,y:dy*nearest}:fallback;
  }
  // [契約] LCD 截面只投影既有材料多邊形，不回寫加工模型或修改缺料判定。
  // [近似] 局部前後球面的平均徑向斜率作共同剪切，保留每個深度的軸向厚度。
  // 這不是兩個真實曲面與磨輪的交線；詳細材料圖仍顯示原計算座標。
  const sectionViews=new WeakMap();
  function sectionSlope(surface,section){
    const r=section.radius;
    if(!Number.isFinite(r)||!surface)return 0;
    const slopes=[surface.frontRadius,surface.backRadius].map(radius=>{
      if(radius===null)return 0;
      return Number.isFinite(radius)&&Math.abs(radius)>r?-Math.sign(radius)*r/Math.sqrt(radius*radius-r*r):NaN;
    });
    return slopes.every(Number.isFinite)?(slopes[0]+slopes[1])/2:0;
  }
  function sectionView(model){
    if(!model?.sections?.length)return null;
    if(sectionViews.has(model))return sectionViews.get(model);
    const depth=Math.max(2.4,(model.settings?.bevelDepth||0)+1),width=190,height=100;
    let low=Infinity,high=-Infinity;
    for(const s of model.sections){
      const shift=sectionSlope(model.surface,s)*depth;
      if(![s.front,s.back,shift].every(Number.isFinite))continue;
      low=Math.min(low,s.front,s.front+shift);high=Math.max(high,s.back,s.back+shift);
    }
    if(!Number.isFinite(low)||!Number.isFinite(high))return null;
    // 視窗由整圈表面決定，排除 PNT／B CRV／TILT 尖端位置與當前掃描索引。
    // 因此操作參數不會重置尺規；超出視窗的尖端顯示邊界箭頭，而非縮小材料。
    const scale=Math.min(25,56/depth,170/Math.max(high-low+.8,1));
    if(!Number.isFinite(scale)||scale<1)return null; // 有限尺規，拒絕無法辨讀的極端範圍。
    const center=(low+high)/2,view={width,height,depth,scale,center,left:10,right:180,top:10,rulerY:82};
    sectionViews.set(model,view);return view;
  }
  function sectionProfile(model,section){
    const view=sectionView(model);
    if(!view||!section||model.residual?.supported===false)return '';
    const {width,height,depth,scale,center,left,right,top,rulerY}=view,slope=sectionSlope(model.surface,section);
    const axial=z=>width/2+(z-center)*scale;
    const map=p=>({x:axial(p.z+slope*p.x),y:top+p.x*scale});
    const pieces=(Array.isArray(section.profilePieces)?section.profilePieces:[section.profile||[]]);
    // 去掉深處的人造封口，呈現原頁的開放截面輪廓；保留各段殘料與缺口。
    let paths='';
    for(const piece of pieces){
      if(piece.length<3||!piece.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)))continue;
      let d='';
      for(let i=0;i<piece.length;i++){
        const a=piece[i],b=piece[(i+1)%piece.length];
        if(Math.abs(a.x-depth)<1e-8&&Math.abs(b.x-depth)<1e-8)continue;
        const p=map(a),q=map(b);d+='M '+number(p.x,4)+' '+number(p.y,4)+' L '+number(q.x,4)+' '+number(q.y,4)+' ';
      }
      paths+='<path data-section-material="true" d="'+d+'" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"/>';
    }
    let ticks='';
    const from=Math.ceil((center+(left-width/2)/scale)/.2),to=Math.floor((center+(right-width/2)/scale)/.2);
    for(let i=from;i<=to;i++){
      const x=axial(i*.2);ticks+='<path data-section-tick="'+number(i*.2,1)+'" d="M '+number(x,4)+' '+rulerY+' v '+(i%5===0?9:5)+'"/>';
    }
    let tip='';
    if(model.kind!=='flat'&&Number.isFinite(section.apex)){
      const x=axial(section.apex),outside=x<left?'left':x>right?'right':'';
      tip=outside?'<path data-section-tip="'+outside+'" d="'+(outside==='left'?'M 16 72 L 10 76 L 16 80':'M 174 72 L 180 76 L 174 80')+'" fill="none" stroke="currentColor" stroke-width="1.3"/>':'<path data-section-tip="inside" data-tip-x="'+x+'" d="M '+(x-3)+' 74 h 6 l -3 5 Z" fill="currentColor"/>';
    }
    return '<svg viewBox="0 0 190 100" overflow="hidden" data-section-scale="'+scale+'" data-section-center="'+center+'" data-section-slope="'+slope+'" role="img" aria-label="'+(model.kind==='groove'?'沟槽':'尖边')+'截面：向下为镜片内部；尺规每格 0.2 mm，同片尺度固定；斜面为局部投影近似">'+paths+'<g data-section-ruler="true" stroke="currentColor" stroke-width=".6"><path d="M '+left+' '+rulerY+' H '+right+'"/>'+ticks+'</g>'+tip+'</svg>';
  }
  // #endregion AUDIT:LCD-01
  // #region AUDIT:LCD-02 SVG 圖元與通用欄位
  /* @audit
   * text 統一跳脫文字；field 只反白標籤；menu 處理可見範圍及目前游標。
   */
  function text(x,y,value,size=28,attributes=''){
    return `<text x="${x}" y="${y}" font-size="${size}" ${attributes}>${esc(value)}</text>`;
  }
  function screen(body,label){return `<svg class="lcd-screen" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" role="img" aria-label="${esc(label)}" fill="currentColor">${body}</svg>`;}
  function field(id,label,value,y,selected,options={}){
    const size=options.size||29,x=options.x??12,end=options.end??316;
    const w=Math.max(size*.61,Array.from(label).length*size*.61);
    const mark=selected===id?`<rect data-lcd-selection="${id}" x="${x-2}" y="${y-size+3}" width="${w+4}" height="${size+3}"/>`:'';
    const labelText=text(x,y,label,size,selected===id?'class="lcd-inverse"':'');
    const colon=value!==''?text(x+w+2,y,':',size):'';
    return `<g data-lcd-field="${id}">${mark}${labelText}${colon}${text(end,y,value,size,'text-anchor="end"')}</g>`;
  }
  function embed(svg,x,y,width,height){
    if(!svg.startsWith('<svg'))return '';
    return svg.replace('<svg ',`<svg x="${x}" y="${y}" width="${width}" height="${height}" `);
  }
  function menu(title,items,selected,value,subtitle='',count=6){
    const at=Math.max(0,items.findIndex(i=>i.id===selected));
    const start=Math.max(0,Math.min(at-count+1,items.length-count));
    let out=text(320,27,title,25,'text-anchor="middle"');
    if(subtitle)out+=text(320,55,subtitle,19,'text-anchor="middle"');
    items.slice(start,start+count).forEach((item,i)=>{
      const y=94+i*(count===5?48:42),v=value?value(item):null,active=item.id===selected;
      // 與布局游標共用深底／淺字；選單整列含數值反白，捲動後仍只有一列選中。
      const inverse=active?' class="lcd-inverse"':'';
      out+=`<g data-menu-item="${item.id}" aria-selected="${active}">`+
        (active?`<rect data-lcd-selection="${item.id}" x="8" y="${y-29}" width="624" height="40"/>`:'')+
        text(12,y,active?'→':'',23,inverse)+text(40,y,item.label,v==null?27:22,inverse)+
        (v==null?'':text(624,y,v,24,'text-anchor="end"'+inverse))+'</g>';
    });
    return screen(out,title).replace('<svg ','<svg data-lcd-menu="true" ');
  }
  // #endregion AUDIT:LCD-02
  // #region AUDIT:LCD-03 布局頁
  /* @audit
   * 顯示面板輸入、名義 MIN、杯位與 MEM 地址；反白必須依實際顯示地址。
   */
  /* @audit
   * [顯示責任] 顯示數值來自 settings；MIN 來自名義布局幾何，不得把病例真值或實物偏移偽裝成機器已知資料。
   */
  function layout(ctx){
    const {state,g,E,outline}=ctx,s=state.settings,eyePoint=s.fpdForm==='EYEPOINT';
    const frame=E.activeCase(state).frame,bR=E.bounds(E.contour(frame,'R')),bL=E.bounds(E.contour(frame,'L'));
    const direction=(v,h=false)=>!Number.isFinite(v)?'—':(Math.abs(v)<.00001?'':h?(v>0?'← ':'→ '):(v>0?'↑ ':'↓ '))+number(Math.abs(v),1);
    const height=s.heightForm==='CENTER'&&!eyePoint?direction(s.height[state.eye]):number(s.height[state.eye],1);
    const rows=eyePoint?[['FPD','↔',number(s.eyePoint[state.eye],1)],['HEIGHT','PD↕',height],['SIZ','SIZ',number(s.siz)]]:[['FPD',s.fpdForm,number(s.fpdForm==='DBL'?s.fpd-(bR.a+bL.a)/2-(s.frame==='PNT'?E.pntWidthDelta(state,s.siz):0):s.fpd)],['PD',s.pdForm==='MONO'?'½PD':'PD',number(s.pdForm==='MONO'?s.monoPD[state.eye]:s.pd)],['HEIGHT',s.heightForm==='CENTER'?'↕':s.heightForm+'↕',height],['SIZ','SIZ',number(s.siz)]];
    if(s.layout==='PAS')rows.push(['LAYOUT','PAS↔',state.loaded?direction(g.inputReference.x,true):'—'],['PAS_HEIGHT','↕',state.loaded?direction(g.inputReference.y):'—']);
    else rows.push(['LAYOUT',s.layout,'']);
    let out=rows.map(([id,label,value],i)=>field(id,label,value,36+i*41,state.cursor)).join('');
    const address=state.memoryDisplayAddress==null?'':String(state.memoryDisplayAddress).padStart(3,'0');
    const occupied=!!address&&!!state.memory[state.memoryDisplayAddress];
    out+=field('MEM','MEM','',290,state.cursor)+text(66,290,':',29);
    if(occupied)out+='<rect data-lcd-mark="occupied-memory" x="252" y="264" width="67" height="32"/>';
    out+=text(316,290,address,29,'text-anchor="end"'+(occupied?' class="lcd-inverse"':''));
    const min=state.loaded&&(g.layoutValid??g.valid)&&Number.isFinite(g.nominalCoverage?.requiredDiameterUpper)?String(Math.ceil(g.nominalCoverage.requiredDiameterUpper-1e-9)):'—';
    out+=text(624,36,'MIN '+min,23,'text-anchor="end"');
    if(s.soft)out+=text(338,36,'SOFT',18);
    out+=sfbMark(s);
    if(state.loaded)out+=embed(outline,314,48,320,270);
    const conditions=[s.material,s.frame,s.mode==='FLAT'?'':s.mode,LAB.polishing.enabled(state)?'POL':'',s.fc?'FC':''].filter(Boolean).join(' ');
    out+=text(12,341,conditions,30,'data-lcd-conditions="true"')+text(624,341,state.eye,30,'text-anchor="end"');
    return screen(out,'镜片布局与加工条件');
  }
  // #endregion AUDIT:LCD-03
  // #region AUDIT:LCD-04 尖邊／溝槽頁
  /* @audit
   * 讀取同一份截面模型顯示 B/G CRV、PNT、TILT、DEP/WID，不在此修改加工參數。
   */
  function section(ctx){
    const {state,model,profile,outline,E}=ctx,m=state.settings.machining,cursor=state.simulation?.cursor||'NONE';
    if(state.workflow?.step==='SIZE_WARNING')return screen(embed(outline,150,16,340,308),'镜片尺寸不足：缺料轮廓警示');
    const groove=state.screen==='GROOVE'||model?.kind==='groove';
    const curve=m.curveMode==='FRNT'?'FRNT':m.curveMode==='REAR'?'REAR':m.curveMode==='RATIO'?number((m.ratio??.5)*10,1)+':'+number((1-(m.ratio??.5))*10,1):(m.curveMode==='AUTO'?'A':'')+number(m.curveMode==='AUTO'?model?.effectiveCurve:m.curve,1);
    const rows=[['CRV',groove?'G CRV':'B CRV',curve],['PNT','PNT',(m.pnt<0?'← ':m.pnt>0?'→ ':'')+number(Math.abs(m.pnt||0),1)]];
    if(E.simulationCursors(state).includes('TILT'))rows.push(['TILT','TILT',signed(m.tilt||0)]);
    if(groove)rows.push(['DEP','DEP',number(m.depth,1)],['WID','WID',number(m.width,1)]);
    let out='<g data-lcd-part="profile" data-section-index="'+(state.simulation?.index||0)+'">'+embed(profile,6,8,300,150)+'</g>'+embed(outline,328,18,300,290);
    out+=rows.map(([id,label,value],i)=>field(id,label,value,187+i*40,cursor,{size:26})).join('');
    const frame=E.frameCurve(state);
    if(!groove)out+=text(12,341,'F CRV: '+number(frame?.available?frame.curve:null,1),26);
    out+=text(500,341,modeLabel(state),26)+text(624,341,state.eye,30,'text-anchor="end"');
    return screen(out,groove?'沟槽模拟':'尖边模拟').replace('<svg ','<svg data-section-kind="'+(groove?'groove':'bevel')+'" ');
  }
  // #endregion AUDIT:LCD-04
  // #region AUDIT:LCD-05 選單、計數、預設與設備提示頁
  /* @audit
   * 統一返回同一邏輯尺寸的 SVG；具來源的設備提示與外部教學解釋分開。
   */
  function menuFor(state,E){
    if(state.screen==='AXIS_ADJUST')return menu('AXIS adjustment',LAB.polishing.rows(state,'AXIS_ADJUST',LAB.maintenance.axisItems),state.maintenance.cursor,i=>number(i.id.startsWith('POL_')?LAB.polishing.value(state,i.id):state.maintenance.axis[i.id])+'°','EXIT: Press SELECT');
    if(state.screen==='PD_ADJUST')return menu('PD adjustment',LAB.maintenance.pdItems,state.maintenance.cursor,i=>number(state.maintenance[i.id],i.id==='tilt'?1:2)+(i.id==='tilt'?'°':' mm'),'EXIT: Press SELECT');
    if(state.screen==='DRESSING')return menu('Wheel dressing',[{id:'start',label:'START  Dress / water on/off'},{id:'sfb',label:'SFB    Safety Bevel Wheel'},{id:'stop',label:'STOP   PAUSE'},{id:'select',label:'SELECT EXIT'}],null,null,'Press a following SW when not chucking.');
    if(state.screen==='BEVEL_ADJUST')return menu('Bevel adjustment',LAB.polishing.rows(state,'BEVEL_ADJUST',[LAB.bevelAdjustment.spec]),state.polishing?.cursor||'BEVEL_CONSTANT',item=>{const v=item.id==='POL_BEVEL'?LAB.polishing.value(state,item.id):LAB.bevelAdjustment.value(state);return item.id==='POL_BEVEL'?number(v)+' mm':(v<0?'← ':v>0?'→ ':'')+number(Math.abs(v))+' mm';},'EXIT: Press SELECT');
    if(state.screen==='SIZE_ADJUST')return menu('Size adjustment',LAB.polishing.rows(state,'SIZE_ADJUST',LAB.sizeAdjustment.items),state.sizeAdjustment.cursor,item=>item.readonly?'—':number(item.id.startsWith('POL_')?LAB.polishing.value(state,item.id):state.sizeAdjustment.values[item.id])+' mm','EXIT: Press SELECT');
    if(state.screen==='MENU'){const l=E.traceLengths(state);return menu('MENU',E.menuItems,state.menuCursor,null,'Length R: '+number(l.R)+'  L: '+number(l.L));}
    if(state.screen==='PARAM')return menu('Parameter exchange mode',E.parameterItems,state.paramCursor,item=>parameterText(item,E.parameterValue(state,item.id)),'TYPE '+(state.deviceType||'PC'));
    if(state.screen==='COUNTER'){
      const names={GLS:'Glass',PLA:'Plastic',PC:'Polyca',POL:'Polish',GROOVE:'Groove',SFB_FRONT:'SFB Front',SFB_REAR:'SFB Rear',TOTAL:'Total'},counts=E.processCounts(state);
      return menu('Process counter',Object.entries(names).map(([id,label])=>({id,label:label+' :'})),state.counterCursor,item=>String(counts[item.id]||0).padStart(6,'0')+' PCS','EXIT: Press SELECT',5);
    }
    if(state.screen==='SFB_SETTINGS'){
      const m=state.machiningPresets||state.settings.machining,items=[['DEP','Groove Depth','depth'],['WID','Groove Width','width'],['SFB_MODE','Safety Bevel Mode','sfbMode'],['SFB_BVL_FRONT','SFB Width (bvl,front)','sfbBevelFront'],['SFB_BVL_REAR','SFB Width (bvl,rear)','sfbBevelRear'],['SFB_FLAT_FRONT','SFB Width (flat,front)','sfbFlatFront'],['SFB_FLAT_REAR','SFB Width (flat,rear)','sfbFlatRear']].map(([id,label,key])=>({id,label,key}));
      return menu('Groove & SFB',items.concat(LAB.secondaryCalibration.items),state.simulation.cursor,item=>item.key?(item.id==='SFB_MODE'?(m.sfbMode==='FR'?'F & R':'R'):number(m[item.key],1)+' mm'):number(state.maintenance.secondary[item.id])+' mm');
    }
    if(['THICKNESS','HALF_EYE'].includes(state.screen))return screen(text(320,180,state.screen==='THICKNESS'?'Lacked lens thickness':'Use chuck for half-eye lens',26,'text-anchor="middle" data-lcd-message="true"'),'设备提示');
    return null;
  }
  // #endregion AUDIT:LCD-05
  // #region AUDIT:LCD-06 LCD 外部說明與公開介面
  /* @audit
   * 比例、近似與未驗證能力放在 LCD 外；不冒充原機訊息。
   */
  LAB.lcdNote=function(state,g,model){
    let note='v'+LAB.identity.displayVersion+' · LCD 按固定逻辑比例缩放，轮廓为连续矢量；不表示屏幕上的物理 1:1 尺寸。';
    if(state.screen==='MENU')note+=' ↑ / ↓ 选择，SELECT 进入；七个菜单项目均有对应操作，硬件接口限制另见参数说明。';
    if(state.screen==='SIZE_ADJUST')note+=' ↑ / ↓ 选择，− / ＋ 调整，SELECT 保留并返回。Finish 改变成品尺寸；Rough 增加精磨余量。零点与输入范围由教学模型定义：Finish ±2 mm、Rough 0–2 mm、步长 0.05 mm。屏外“尺寸校正与复测”可撤销本次修改。';
    if(state.screen==='BEVEL_ADJUST')note+=' 尖边常数：负值向前，正值向后。按 SELECT 保留并返回，按两次 MENU 回布局。用球镜 0～+1.0 D 的试片检查薄处居中，再调整复测。范围 ±2 mm，步长 0.05 mm，零点为教学设置。';
    const polCursor=state.screen==='SIZE_ADJUST'?state.sizeAdjustment.cursor:state.screen==='AXIS_ADJUST'?state.maintenance.cursor:state.polishing?.cursor,polItem=LAB.polishing.items.find(x=>x.id===polCursor&&x.screen===state.screen);
    if(polItem)note+=' 当前抛光项：'+polItem.help;
    if(state.screen==='PARAM')note+=' 参数页用上下键选择、加减键调整、MENU 返回。条码与通信参数只读；软件语言在设置中切换。';
    if(state.screen==='COUNTER')note+=' 这里统计此虚拟设备的已完成镜片，同一工件修边不重复计片；面板重启保留、练习存档可恢复，新建练习重置，不是实机终身计数；SELECT 返回。';
    if(state.screen==='SFB_SETTINGS')note+=' 沟槽与安全倒角初值；− / ＋ 调整，SELECT 返回。';
    if(state.screen==='HALF_EYE')note+=' 请确认使用半眼附件；START 继续，STOP 返回。';
    if(state.screen==='THICKNESS')note+=' 边厚不足；START 查看沟槽模拟，STOP 取消。';
    if(!state.loaded&&state.screen==='LAYOUT')note+=' 尚未载入轮廓；先描形，再按 DATA SET。';
    else if(state.screen==='LAYOUT'&&!(g.layoutValid??g.valid))note+=' 当前模型无法求出布局参考点，轮廓区留空；检查 PD 与高度。这是模型限制，不是真机报错。';
    if(['BEVEL','GROOVE'].includes(state.screen)){
      const s=model?.sections?.[state.simulation?.index];
      if(s&&model.residual?.supported!==false)note='当前截面：边厚 '+number(s.thickness)+' mm；'+(model.kind==='groove'?'槽中心':'尖端')+'距前表面 '+number(s.frontMargin)+' mm、后表面 '+number(s.rearMargin)+' mm（负值表示离边）。 '+note;
      if(s?.groove&&model.residual?.supported!==false)note='沟槽：DEP '+number(model.settings.depth,1)+' / WID '+number(model.settings.width,1)+' mm；实际前壁 '+number(s.groove.frontWall)+' / 后壁 '+number(s.groove.rearWall)+' mm（负值表示穿出）。 '+note;
      if(model&&!sectionView(model))note+=' 当前截面范围超出尺规显示能力，请查看详细截面数值。';
      note+=' 截面尖端朝上，尺规每格 0.2 mm；同片扫描和参数调整保持尺度与原点，超出尺规的尖端用边界箭头表示。斜面按局部平均表面斜率投影，详细材料图保留原计算模型。扫描线连续移动，截面取最近样本；速度、相位与刷新率为教学约定。TILT 基准为空心方框（4-29）。';
    }
    return flowNote(state)+note+' ';
  };
  LAB.lcd={stageName,modeLabel,sfbMark,flowNote,viewport,number,signed,parameterText,scanPoint,sectionSlope,sectionView,sectionProfile,embed,screen,field,layout,section,menuFor};
})(typeof globalThis!=='undefined'?globalThis:this);

// #endregion AUDIT:LCD-06

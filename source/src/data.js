/* @audit
 * AUDIT:MODULE-DATA｜設備資料、來源與虛構病例
 * 維護來源：source/src/data.js；單檔 HTML 由 build.py 產生，應在來源修改後重新構建。
 * 依賴 LAB.curves；輸出唯讀 LAB.data。病例真值與操作者設定分開，不能以面板改動回寫答案。
 * 導覽：搜尋 AUDIT:DATA-；各區可用 VS Code 的 region 摺疊。
 * 註解標籤：[手冊]=文件明定行為；[近似]=軟體教學約定；[契約]=資料和函式責任。
 */
(function (global) {
  'use strict';
  const LAB = global.LAB = global.LAB || {};
  const curves = LAB.curves || (typeof require === 'function' ? require('./curves.js') : null);
  if (!curves) throw new Error('Load curves.js before data.js.');
  const polygon = (pairs) => pairs.map(([x, y]) => ({ x, y }));
  const clone = (value) => JSON.parse(JSON.stringify(value));
  // #region AUDIT:DATA-01 固定設備配置
  /* @audit
   * FE-100 Type PC、外部 CE-1；本配置沒有抛光能力。
   */
  const profile = {
    // Historical reference identity used only by the numerical/session contract.
    // Public manufacturer, series and model are LAB.identity.branding.
    id: 'le9000sx-pc-ce1-2006', manufacturer: 'NIDEK', model: 'LE-9000SX', type: 'PC',
    title: 'FE-100 · Type PC', manual: 'LE9000SX-OME-K.pdf',
    manualTitle: "",
    revision: '40341-P902K', publication: 'September 2006',
    tracer: '机身内置描形器；教学轮廓导入', blocker: '外部 CE-1 定位制块；教学操作简化',
    bfBlocking: { up: 5, out: 5, unit: 'mm' },
    polishing: false,
    disclaimer: '独立制作的离线教学模拟器。采用虚构设备品牌，不代表真实设备的认证或加工精度。',
    sampleNotice: '病例、处方与镜框轮廓均为虚构教学样本，不含真实患者资料或加工质量实测数据。',
    coordinateConvention: '毫米；每片轮廓的 boxing 几何中心为局部原点；x 正方向为佩戴者右侧，y 正方向为上；正视佩戴者的显示中，R 在画面左。',
    sourceIds: ['manual', 'configuration', 'blocking']
  };

  // #endregion AUDIT:DATA-01
  // #region AUDIT:DATA-02 證據來源索引
  /* @audit
   * sourceIds 的對照表；原廠手冊、工程近似、虛構樣本的來源身份不可混用。
   */
  const sources = {
    manual: { id: 'manual', title: '', section: '', kind: 'teaching' },
    capabilities: { id: 'capabilities', title: '', section: '', kind: 'teaching' },
    configuration: { id: 'configuration', title: '', section: '', kind: 'teaching' },
    panel: { id: 'panel', title: '', section: '', kind: 'teaching' },
    eyePoint: { id: 'eyePoint', title: '', section: '', kind: 'teaching' },
    soft: { id: 'soft', title: '', section: '', kind: 'teaching' },
    retouch: { id: 'retouch', title: '', section: '', kind: 'teaching' },
    frameChanging: { id: 'frameChanging', title: '', section: '', kind: 'teaching' },
    mirror: { id: 'mirror', title: '', section: '', kind: 'teaching' },
    initialDisplay: { id: 'initialDisplay', title: '', section: '', kind: 'teaching' },
    operatorParameters: { id: 'operatorParameters', title: '', section: '', kind: 'teaching' },
    halfeye: { id: 'halfeye', title: '', section: '', kind: 'teaching' },
    frameCurve: { id: 'frameCurve', title: '', section: '', kind: 'teaching' },
    memory: { id: 'memory', title: '', section: '', kind: 'teaching' },
    wheels: { id: 'wheels', title: '', section: '', kind: 'teaching' },
    glassSafety: { id: 'glassSafety', title: '', section: '', kind: 'teaching' },
    tracing: { id: 'tracing', title: '', section: '', kind: 'teaching' },
    layout: { id: 'layout', title: '', section: '', kind: 'teaching' },
    pntSize: { id: 'pntSize', title: '', section: '', kind: 'teaching' },
    bifocal: { id: 'bifocal', title: '', section: '', kind: 'teaching' },
    progressive: { id: 'progressive', title: '', section: '', kind: 'teaching' },
    blocking: { id: 'blocking', title: '', section: '', kind: 'teaching' },
    process: { id: 'process', title: '', section: '', kind: 'teaching' },
    sections: { id: 'sections', title: '', section: '', kind: 'teaching' },
    exLens: { id: 'exLens', title: '', section: '', kind: 'teaching' },
    grooving: { id: 'grooving', title: '', section: '', kind: 'teaching' },
    sfb: { id: 'sfb', title: '', section: '', kind: 'teaching' },
    limits: { id: 'limits', title: '', section: '', kind: 'teaching' },
    safety: { id: 'safety', title: '', section: '', kind: 'teaching' },
    engineering: { id: 'engineering', title: '本模拟器公开计算模型', printedPages: '不适用', pdfPages: '不适用', section: 'docs/SOURCE-NOTES.md：坐标、包围盒、圆形毛坯覆盖与适用边界', kind: 'engineering' },
    ophthalmicOptics: { id: 'ophthalmicOptics', title: 'Carl Zeiss Vision：Introduction to Ophthalmic Optics', printedPages: '§5.5 p34；§8.3 pp54–55；§9.2 pp62–66', pdfPages: '依原资料章节', section: 'Meister／Sheedy，第六次印刷2008：球柱镜功率、轴位、Prentice关系及近似限制、单眼PD与boxing；二维矩阵推广为本项目推导。https://opticampus.opti.vision/files/introduction_to_ophthalmic_optics.pdf', kind: 'reference' },
    principalPrentice: { id: 'principalPrentice', title: 'US4149344A：主子午线与 Prentice 关系', printedPages: '说明书主轴变换段', pdfPages: '在线专利正文', section: 'https://patents.google.com/patent/US4149344A/en；分别沿两个主轴计算，再转换回统一坐标；本版矩阵实现独立推导。', kind: 'reference' },
    materialDensity: { id: 'materialDensity', title: 'HOYA／PPG：Phoenix Trivex White Paper', printedPages: '6–7，Figure3–4', pdfPages: '4', section: '082025；由PPG官方Trivex页面链接。密度随具体材料，不按PLA/HPL代码自动猜值；运行无需联网。https://www.ppg.com/en-US/optical/trivex-lens-material', kind: 'reference' },
    practice: { id: 'practice', title: '本项目离线教学设计', printedPages: '不适用', pdfPages: '不适用', section: 'src/practice.js 与 src/diagrams.js：练习引导、基于加工快照的复盘、同病例同眼对照与只读图解试验；属于学习工具', kind: 'engineering' },
    fictional: { id: 'fictional', title: '本项目自编教学数据', printedPages: '不适用', pdfPages: '不适用', section: 'src/data.js：所有病例、处方、独立左右眼曲线与练习设定；src/curves.js：曲线重建及有误差界的细分', kind: 'fictional' }
  };

  // #endregion AUDIT:DATA-02
  // #region AUDIT:DATA-03 材料與鏡框樣本
  /* @audit
   * 材料標籤不等於材料力學模型；frames 保存輪廓與獨立邊型要求。
   */
  const materials = [
    { code: 'PLA', name: '普通塑料', description: 'PLA 表示普通塑料，与 HPL、PC、ACR、TRX 分开选择，不能因为都属于塑料就互换标签。',
      principle: '普通塑料使用塑料类粗磨轮，与玻璃粗磨轮分开。面板选择改变加工条件，不会改变工件材料或处方。',
      safety: '应按实际镜片选择材料。选错可能损坏镜片或缩短磨轮寿命；本版解释风险，不预测损伤概率。',
      scope: '已实现材料核对和轮系职责教学；未模拟树脂牌号、切削力、温升或加工速度。', sourceIds: ['configuration', 'wheels', 'safety'] },
    { code: 'HPL', name: '高折射率塑料', description: 'HPL 是独立于 PLA 的 high index plastic 菜单类别。实际高折射率镜片仍须按材料识别，不能只看处方度数选择。',
      principle: '菜单类别只确认工艺选择名称；本病例的表面半径和中心厚度来自明确标注的虚构教学工件，独立于 HPL 标签和处方。不能从 HPL 标签推算镜片一定有多薄。',
      safety: '面板材料应与工件一致；高折射率标签本身不构成抗冲击、开槽或钻孔适用性证明。',
      scope: '本版实现标签核对、合成工件边厚和截面几何；HPL 特有切削参数及真实性能预测未支持。', sourceIds: ['configuration', 'safety', 'engineering'] },
    { code: 'PC', name: '聚碳酸酯', description: 'PC 表示聚碳酸酯。加工时使用粘贴式定位杯，以减少杯体移动的风险。',
      principle: '聚碳酸酯使用塑料类粗磨轮，并有独立的杯型要求。粗磨轮类别相同，不代表制块要求相同。',
      safety: '选择 lens cup 并核对杯体上方标记。使用 suction cup 会记录为教学风险；这不是新增的真机自动识别能力。',
      scope: '已实现 PC 杯型风险检查；不模拟材料变形、真实滑移或破裂概率。', sourceIds: ['configuration', 'wheels', 'blocking'] },
    { code: 'GLS', name: '玻璃', description: 'GLS 是玻璃类别。当前 FE-100 可选择玻璃；玻璃的加工限制须按本机的材料与工艺组合判断。',
      principle: '玻璃粗磨轮与塑料类粗磨轮分开。玻璃加工完成后，还须处理边缘安全问题。',
      safety: '玻璃加工后须处理前后缘，避免细小毛刺伤及皮肤。尖边时 R 仅处理后缘，FR 处理前后缘；平边时 R 也处理前后缘。完成模拟倒角后仍须实物检查。玻璃不可开槽。',
      scope: '已实现材料核对、玻璃开槽限制及合成截面的 SFB 教学；不预测毛刺消失、崩边或实物交付安全性。', sourceIds: ['configuration', 'wheels', 'glassSafety', 'capabilities', 'grooving', 'sfb'] },
    { code: 'ACR', name: '丙烯酸树脂', description: 'ACR 表示丙烯酸树脂，与 PLA、PC 等材料分开选择。',
      principle: '丙烯酸树脂使用塑料类粗磨轮；这不代表所有塑料都采用相同的加工参数。',
      safety: '选择与工件一致的 ACR。当前资料不足以判断具体牌号的装配强度或使用适合性。',
      scope: '已实现类别核对与轮系说明；不输出 ACR 特有加工速度、强度或真实装框结论。', sourceIds: ['configuration', 'wheels', 'engineering'] },
    { code: 'TRX', name: 'Trivex', description: 'TRX 表示 Trivex，与 PC 分开选择。当前PNT工单用于练习平边和辨认支持范围。',
      principle: 'Trivex 使用塑料类粗磨轮；平边操作并不包含无框眼镜所需的全部后续工艺。',
      safety: 'TRX 标签不是孔位、孔径、连接强度或钻孔完成的证明。平边完成后仍需独立的真实装配评估。',
      scope: '已实现类别核对和轮系职责教学；未实现钻孔、连接或材料强度计算。', sourceIds: ['configuration', 'wheels', 'engineering'] }
  ];

  // Independent coarse design polygons, reconstructed below into smooth fictional
  // teaching contours. These are not measurements from an actual IRIS PRECISION tracer.
  const frames = [
    { id: 'metal-oval', name: '夜班 · 金属椭圆全框', type: 'MTL', material: '金属全框（虚构）', dbl: 18,
      contours: {
        R: polygon([[-25,0],[-24,-7],[-20,-13],[-13,-17],[-5,-18],[4,-18],[13,-16],[20,-12],[24,-6],[25,0],[24,7],[20,13],[12,17],[4,18],[-5,18],[-14,16],[-21,12],[-24,6]]),
        L: polygon([[-25,0],[-24,-6],[-20,-12],[-12,-17],[-4,-18],[5,-18],[14,-16],[21,-11],[24,-5],[25,1],[24,7],[20,13],[13,17],[5,18],[-4,18],[-13,16],[-20,12],[-24,6]])
      }, tracingMethod: 'frame', edgeRequirement: 'bevel' },
    { id: 'acetate-rect', name: '终端 · 塑料方形全框', type: 'CEL', material: '塑料全框（虚构）', dbl: 18,
      contours: {
        R: polygon([[-26,0],[-25,-10],[-22,-15],[-16,-18],[15,-18],[22,-15],[25,-9],[26,2],[24,13],[20,17],[8,18],[-15,18],[-22,15],[-25,9]]),
        L: polygon([[-26,1],[-25,-9],[-22,-15],[-15,-18],[16,-18],[23,-14],[25,-8],[26,2],[25,9],[22,15],[15,18],[-8,18],[-20,17],[-24,13]])
      }, tracingMethod: 'frame', edgeRequirement: 'bevel' },
    { id: 'nylor-brow', name: '天际线 · 尼龙绳半框', type: 'NYL', material: '金属上框＋尼龙绳（虚构）', dbl: 18,
      contours: {
        R: polygon([[-27,2],[-25,-7],[-20,-13],[-12,-16],[-3,-17],[7,-16],[17,-12],[24,-5],[27,3],[26,12],[20,16],[7,17],[-8,17],[-21,14],[-26,10]]),
        L: polygon([[-27,3],[-24,-5],[-17,-12],[-7,-16],[3,-17],[12,-16],[20,-13],[25,-7],[27,2],[26,10],[21,14],[8,17],[-7,17],[-20,16],[-26,12]])
      }, tracingMethod: 'dummy', edgeRequirement: 'groove', note: '本样本以衬片描形；平边是中间步骤，须完成开槽并检查合成截面。真实尼龙绳装配和强度仍须实物检验。' },
    { id: 'rimless-drop', name: '讯号 · 无框水滴形', type: 'PNT', material: '两点式无框（虚构）', dbl: 18,
      contours: {
        R: polygon([[-26,2],[-24,-7],[-19,-13],[-11,-16],[-2,-17],[7,-15],[17,-10],[24,-2],[26,6],[23,12],[15,16],[4,17],[-8,16],[-19,12],[-25,7]]),
        L: polygon([[-26,6],[-24,-2],[-17,-10],[-7,-15],[2,-17],[11,-16],[19,-13],[24,-7],[26,2],[25,7],[19,12],[8,16],[-4,17],[-15,16],[-23,12]])
      }, tracingMethod: 'dummy', edgeRequirement: 'flat', note: '平边完成不包含钻孔、开槽、螺丝装配及强度验证。' },
    { id: 'metal-round', name: '旧唱片 · 金属圆框', type: 'MTL', material: '金属全框（虚构）', dbl: 20,
      contours: {
        R: polygon([[-24,0],[-23,-7],[-19,-14],[-12,-20],[-4,-22],[5,-22],[13,-19],[20,-13],[23,-6],[24,1],[22,9],[18,16],[11,20],[3,22],[-6,21],[-14,18],[-20,12],[-23,6]]),
        L: polygon([[-24,1],[-23,-6],[-20,-13],[-13,-19],[-5,-22],[4,-22],[12,-20],[19,-14],[23,-7],[24,0],[23,6],[20,12],[14,18],[6,21],[-3,22],[-11,20],[-18,16],[-22,9]])
      }, tracingMethod: 'frame', edgeRequirement: 'bevel' },
    { id: 'acetate-cat', name: '霓虹 · 塑料上挑全框', type: 'CEL', material: '塑料全框（虚构）', dbl: 17,
      contours: {
        R: polygon([[-28,4],[-25,-6],[-20,-14],[-12,-19],[-3,-20],[7,-18],[17,-12],[23,-4],[28,20],[18,18],[6,17],[-8,18],[-21,16],[-27,11]]),
        L: polygon([[-28,20],[-23,-4],[-17,-12],[-7,-18],[3,-20],[12,-19],[20,-14],[25,-6],[28,4],[27,11],[21,16],[8,18],[-6,17],[-18,18]])
      }, tracingMethod: 'frame', edgeRequirement: 'bevel' },
    { id: 'metal-wide', name: '宽频 · 大尺寸金属全框', type: 'MTL', material: '金属全框（虚构）', dbl: 20,
      contours: {
        R: polygon([[-30,0],[-29,-11],[-24,-17],[-15,-20],[14,-20],[24,-17],[29,-10],[30,0],[28,12],[22,18],[10,20],[-14,20],[-24,16],[-29,9]]),
        L: polygon([[-30,1],[-29,-10],[-24,-17],[-14,-20],[15,-20],[24,-17],[29,-11],[30,0],[29,9],[24,16],[14,20],[-10,20],[-22,18],[-28,12]])
      }, tracingMethod: 'frame', edgeRequirement: 'bevel' }
  ];

  // These independent fictional fixture footprints are teaching geometry only.
  // Manual minimum processable dimensions are NOT adapter dimensions.
  // #endregion AUDIT:DATA-03
  // #region AUDIT:DATA-04 夾具與特殊鏡框幾何
  /* @audit
   * 夾具外廓和框彎是合成輸入；可供干涉教學，不能宣稱真機安全判定。
   */
  const fixtures = {
    STANDARD: { id: 'STANDARD', name: '标准夹具（教学外廓）', footprint: { shape: 'ellipse', width: 30, height: 30 },
      evidence: { kind: 'engineering', unit: 'mm', description: '合成的 30×30 mm 椭圆投影，不代表真实零件尺寸或安全认证。', sourceIds: ['halfeye', 'engineering', 'fictional'] } },
    HALF_EYE: { id: 'HALF_EYE', name: '半眼夹具（教学外廓）', footprint: { shape: 'ellipse', width: 22, height: 20 },
      evidence: { kind: 'engineering', unit: 'mm', description: '合成的 22×20 mm 椭圆投影；加工下限不等于夹具外形。', sourceIds: ['halfeye', 'engineering', 'fictional'] } }
  };

  frames.push({ id: 'metal-shallow', name: '窄窗 · 浅高度金属全框', type: 'MTL', material: '金属全框（虚构）', dbl: 18,
    contours: Object.fromEntries(['R', 'L'].map((eye) => [eye, polygon(Array.from({ length: 24 }, (_, i) => {
      const angle = (i / 24) * Math.PI * 2;
      return [21 * Math.cos(angle), 12 * Math.sin(angle)];
    }))])), tracingMethod: 'frame', edgeRequirement: 'bevel',
    note: 'A42/B24 的教学浅框；用独立夹具投影检查杯心偏心后的余量，不能用框高单一数值保证夹具安全。' });
  const wrapFrame = clone(frames.find((frame) => frame.id === 'metal-oval'));
  Object.assign(wrapFrame, { id: 'metal-wrap', name: '弧光 · 三维框弯教学样本',
    note: '具有独立的虚构三维描形点：右球面半径 110 mm，左 90 mm；非实测镜框，不从镜片或处方推算。' });
  frames.push(wrapFrame);

  // Reconstruct continuous curves once. Preserve each eye's original A/B and
  // boxing origin using analytic extrema, then include those extrema in the
  // certified fine polygon used by the geometry engine. The renderer uses these
  // SAME curve models; it must not independently smooth contours again.
  frames.forEach((frame) => {
    // Independent fictional design requirements. Changing panel dimensions never
    // changes this target. These are NOT real frame groove measurements.
    frame.edgeProfile = frame.edgeRequirement === 'groove'
      ? { groove: { width: 0.6, depth: 0.3, minFrontWall: 0.2, minRearWall: 0.2 }, synthetic: true }
      : frame.edgeRequirement === 'bevel'
        ? { bevel: { depth: 0.8, halfWidth: 0.6 }, synthetic: true }
        : { flat: true, synthetic: true };
    frame.contourCurves = {};
    ['R', 'L'].forEach((eye) => {
      const model = curves.fromPolygon(frame.contours[eye], { tolerance: 0.002 });
      frame.contourCurves[eye] = model;
      frame.contours[eye] = curves.flatten(model).points;
    });
    if (frame.id === 'metal-wrap') {
      frame.curve3D = {};
      ['R', 'L'].forEach((eye) => {
        const radius = eye === 'R' ? 110 : 90;
        frame.curve3D[eye] = { kind: 'synthetic-spherical', unit: 'mm', referenceIndex: 1.523,
          coordinateConvention: 'x/y 与该眼 boxing 轮廓相同；球面顶点 z=0，z 向后为正。',
          points: frame.contours[eye].map(({ x, y }) => ({ x, y, z: radius - Math.sqrt(radius * radius - x * x - y * y) })),
          description: '独立生成的虚构三维框线。F CRV 由这些坐标点拟合，再以 523/R 作教学换算。',
          sourceIds: ['frameCurve', 'engineering', 'fictional'] };
      });
    }
  });

  // #endregion AUDIT:DATA-04
  // #region AUDIT:DATA-05 鏡片、處方與獨立表面
  /* @audit
   * 處方是既有光學屬性；surfaceSamples 的球面殼另行指定，不能由它反推真實處方。
   */
  const lensTypes = [
    { code: 'SV', name: '单光', referenceKind: 'optical', recommendedLayout: 'ACT', note: '定位教学使用已由焦度计标记的光学参考点；磨边不生成处方。' },
    { code: 'PAL', name: '渐进', referenceKind: 'fitting', recommendedLayout: 'ACT', note: '使用镜片印刷的远用眼点／配镜定位点制块；不得用一个通用光心取代渐进定位体系。' },
    { code: 'BF', name: '双光', referenceKind: 'segment', recommendedLayout: 'BF', note: '使用近用子片顶线中心与近用 PD；本配置 CE-1 制块点向上 5 mm、向颞侧 5 mm。' }
  ];
  const makeLens = (id, type, material, diameter, r, l, extra) => Object.assign({
    id, type, material, blankDiameter: { R: diameter, L: diameter },
    prescription: { R: r, L: l }, blankShape: 'circle', fictional: true,
    note: '处方是加工前已有属性。合成表面半径和中心厚度为独立输入，只供截面教学，不由处方反算，不代表该处方的真实镜片设计。'
  }, extra || {});
  const lenses = [
    makeLens('sv-pla', 'SV', 'PLA', 70, { sphere: -2, cylinder: -0.75, axis: 180, add: 0 }, { sphere: -1.75, cylinder: -0.5, axis: 175, add: 0 }),
    makeLens('sv-hpl', 'SV', 'HPL', 70, { sphere: -5, cylinder: -1, axis: 175, add: 0 }, { sphere: -4.5, cylinder: -0.75, axis: 10, add: 0 }),
    makeLens('pal-pc', 'PAL', 'PC', 75, { sphere: 1.25, cylinder: -0.5, axis: 90, add: 2 }, { sphere: 1, cylinder: -0.5, axis: 85, add: 2 }, { fittingMark: '远用眼点', corridor: null }),
    makeLens('sv-trx', 'SV', 'TRX', 70, { sphere: -1, cylinder: -0.5, axis: 180, add: 0 }, { sphere: -1.25, cylinder: -0.5, axis: 5, add: 0 }),
    makeLens('bf-gls', 'BF', 'GLS', 70, { sphere: 1, cylinder: 0, axis: 0, add: 2 }, { sphere: 0.75, cylinder: 0, axis: 0, add: 2 }, { segmentWidth: 28, segmentDesign: '平顶双光（教学示意）' }),
    makeLens('sv-acr', 'SV', 'ACR', 80, { sphere: 0, cylinder: 0, axis: 0, add: 0 }, { sphere: 0, cylinder: 0, axis: 0, add: 0 }),
    makeLens('sv-small', 'SV', 'PLA', 65, { sphere: -3, cylinder: -0.5, axis: 180, add: 0 }, { sphere: -2.75, cylinder: -0.5, axis: 175, add: 0 }),
    makeLens('bf-pla', 'BF', 'PLA', 75, { sphere: -1, cylinder: -0.5, axis: 180, add: 1.75 }, { sphere: -1.25, cylinder: -0.5, axis: 175, add: 1.75 }, { segmentWidth: 28, segmentDesign: '平顶双光（教学示意）' }),
    makeLens('pal-hpl', 'PAL', 'HPL', 80, { sphere: -3.5, cylinder: -0.5, axis: 170, add: 1.5 }, { sphere: -3, cylinder: -0.75, axis: 10, add: 1.5 }, { fittingMark: '远用眼点', corridor: null }),
    makeLens('bf-ex-pla', 'BF', 'PLA', 75, { sphere: -1, cylinder: 0, axis: 0, add: 2 }, { sphere: -1, cylinder: 0, axis: 0, add: 2 }, { ex: true, segmentWidth: 75, segmentDesign: 'EX 全宽子片；合成阶跃几何，不是实际双光光学面形' }),
    makeLens('sv-gls', 'SV', 'GLS', 75, { sphere: -1, cylinder: 0, axis: 0, add: 0 }, { sphere: -1, cylinder: 0, axis: 0, add: 0 }),
    makeLens('sv-thin', 'SV', 'PLA', 75, { sphere: 0, cylinder: 0, axis: 0, add: 0 }, { sphere: 0, cylinder: 0, axis: 0, add: 0 }),
    makeLens('old-pla-wide', 'SV', 'PLA', 75, { sphere: -2, cylinder: -0.75, axis: 180, add: 0 }, { sphere: -1.75, cylinder: -0.5, axis: 175, add: 0 }),
    makeLens('old-pla-small', 'SV', 'PLA', 75, { sphere: -2, cylinder: -0.75, axis: 180, add: 0 }, { sphere: -1.75, cylinder: -0.5, axis: 175, add: 0 })
  ];
  const surfaceSamples = {
    'sv-pla': [120, 110, 3], 'sv-hpl': [120, 80, 2], 'pal-pc': [70, 120, 8],
    'sv-trx': [120, 110, 3], 'bf-gls': [70, 120, 8], 'sv-acr': [120, 120, 3],
    'sv-small': [120, 80, 2], 'bf-pla': [120, 110, 3], 'pal-hpl': [120, 80, 2],
    'bf-ex-pla': [120, 100, 5], 'sv-gls': [120, 110, 3], 'sv-thin': [120, 120, 0.7],
    'old-pla-wide': [120, 110, 3], 'old-pla-small': [120, 110, 3]
  };
  lenses.forEach((lens) => {
    const [frontRadius, backRadius, centerThickness] = surfaceSamples[lens.id];
    const surface = { frontRadius, backRadius, centerThickness, center: { x: 0, y: 0 } };
    if (lens.ex) surface.segment = { boundaryY: 0, frontStep: 1 };
    lens.surface = { R: clone(surface), L: clone(surface) };
    lens.surfaceEvidence = { kind: 'synthetic', units: 'mm', zPositive: 'rearward', origin: 'physical lens reference',
      description: '两球面壳教学输入；与处方独立，不计算焦度、像差或真实材料性能。EX 另加前表面阶跃示意。', sourceIds: ['fictional', 'engineering'] };
    if (lens.id.startsWith('old-pla-')) {
      const oldScale = lens.id === 'old-pla-wide' ? 1.15 : 0.80;
      const base = frames.find((frame) => frame.id === 'metal-oval');
      lens.existingContour = {};
      ['R', 'L'].forEach((eye) => {
        // FC cases: true reference is R(-3,2), L(3,2) in frame coordinates.
        // Old outlines are stored in the physical reference coordinate system.
        lens.existingContour[eye] = base.contours[eye].map((p) => ({ x: p.x * oldScale + (eye === 'R' ? 3 : -3), y: p.y * oldScale - 2 }));
      });
      lens.note += ' 工件已有非圆形边界；不能按名义毛坯直径判断换框覆盖。';
    }
  });
  // #endregion AUDIT:DATA-05
  // #region AUDIT:DATA-06 病例組裝與練習目標
  /* @audit
   * 把框、片、PD、高度和初始教學條件組成病例；truth 是評估依據，不是機器感測資料。
   */
  function makeCase(id, title, description, frameId, lensId, pd, height, options) {
    const frame = clone(frames.find((item) => item.id === frameId));
    const lens = clone(lenses.find((item) => item.id === lensId));
    const kind = lens.type === 'PAL' ? 'fitting' : lens.type === 'BF' ? 'segment' : 'optical';
    return Object.assign({
      id, title, description, frame, lens,
      truth: { monoPD: { R: pd[0], L: pd[1] }, height: { R: height[0], L: height[1] }, heightReference: 'bottom', referenceKind: kind,
        blankCenterOffset: { R: { x: 0, y: 0 }, L: { x: 0, y: 0 } } },
      initialSettings: {}, initialFixture: 'STANDARD', difficulty: '基础', fictional: true,
      learningGoals: ['读懂真实数据与输入设置的区别', '完成左右眼独立操作', '区分加工结束与几何验证'],
      teachingTopicIds: ['workflow', 'pd', 'height', 'coverage', 'results'],
      evidence: '病例、连续曲线与球面壳截面为合成教学样本。显示与轮廓计算使用同一数据，细分弦偏差不超过 0.002 mm。曲面与处方独立，结果不能证明真实加工质量。',
      sourceIds: ['fictional', 'layout', 'engineering']
    }, options || {});
  }
  const cases = [
    makeCase('first-night', '01 · 第一副眼镜', '金属全框、普通塑料单光。先描形，再核对单眼 PD、BT 高度、ACT 制块与 R/L。', 'metal-oval', 'sv-pla', [31, 31], [20, 20],
      { learningGoals: ['ACT 在光学参考点制块', '理解 FPD 与 PD 的区别', '用完整教学轮廓与采样误差界判断毛坯覆盖'], teachingTopicIds: ['workflow', 'act', 'pd', 'height', 'coverage'] }),
    makeCase('asymmetric-pd', '02 · 两眼不是各一半', '右 29 mm、左 34 mm。双眼总 PD 63 mm 并不意味着两边都是 31.5 mm。', 'acetate-rect', 'sv-hpl', [29, 34], [21, 19],
      { difficulty: '定位', learningGoals: ['输入独立单眼 PD', '辨认两眼不同高度', '识别总 PD 相同但定位错误'], challenge: { kind: 'asymmetric-pd', equalSplit: 31.5 }, teachingTopicIds: ['pd', 'coordinates', 'height', 'errors'] }),
    makeCase('progressive-nylor', '03 · 渐进与半框', 'PC 渐进片按远用眼点定位。若先平边再补开槽，首次加工前须设 To add safety bevel=Exec，并保留原杯、原眼及 SIZ。截面为合成球面壳，不代表渐进真实光学表面。', 'nylor-brow', 'pal-pc', [31, 32], [22, 22],
      { difficulty: '进阶', initialSettings: { mode: 'FLAT' }, learningGoals: ['按远用眼点进行 ACT 制块', '先平边再补开槽', '区分沟槽几何与尼龙绳实物适配'], teachingTopicIds: ['progressive', 'sections', 'nylor', 'results'], limits: ['无渐进光度分布与通道模型', '合成截面不代表渐进设计', '无真实绳槽装配强度模型'] }),
    makeCase('rimless-trivex', '04 · 平边完成以后', 'TRX 单光片与 PNT 无框轮廓；平边结束后，钻孔和完整装配仍不在当前模型内。', 'rimless-drop', 'sv-trx', [32, 32], [19, 19],
      { difficulty: '范围辨认', learningGoals: ['选择 PNT 平边模式', '理解衬片描形的职责', '不把二维合格当作无框装配合格'], teachingTopicIds: ['tracing', 'rimless', 'materials', 'results'], limits: ['不模拟钻孔、螺丝、孔位应力与装配'] }),
    makeCase('bifocal-glass', '05 · 双光子片的顶线', 'GLS 平顶双光片。PD 是近用子片 PD，高度是子片顶线中心高度，BF 制块使用 CE-1 固定偏移。加工后须倒前后缘；可另练 SFB 的 FR，但真实毛刺仍须检查。', 'metal-round', 'bf-gls', [29, 30], [20, 20],
      { difficulty: '进阶', learningGoals: ['区分近用子片参考与单光光心', '理解 5 mm UP／5 mm OUT', '核对玻璃材料设置', '区分 SFB 的 R 与 FR'], teachingTopicIds: ['bifocal', 'coordinates', 'materials', 'blocking', 'sfb'], limits: ['合成球面壳未模拟双光光学面形', '无真实毛刺或崩边检验'], sourceIds: ['fictional', 'bifocal', 'blocking', 'glassSafety', 'engineering'] }),
    makeCase('acrylic-outline', '06 · 上挑轮廓的最远角', 'ACR 教学片。宽度看似足够时，上挑角与偏心仍可能提高所需毛坯直径。', 'acetate-cat', 'sv-acr', [31, 32], [22, 22],
      { difficulty: '几何', learningGoals: ['检查完整曲线及其细分轮廓，不只看 A 尺寸', '理解最远位置与采样误差界共同决定覆盖结论', '区分材料类别与处方'], teachingTopicIds: ['coverage', 'size', 'materials'] }),
    makeCase('blank-too-small', '07 · 毛坯真的够大吗', '60 mm 宽大框配 65 mm 毛坯，单眼 PD 较小造成大幅鼻侧偏心。用计算找到缺料，而不是看动画猜。', 'metal-wide', 'sv-small', [27, 28], [22, 22],
      { difficulty: '错误练习', challenge: { kind: 'blank-coverage', expectedIssue: 'blank-insufficient' }, learningGoals: ['定位正确也可能缺料', '计算最远轮廓到毛坯中心距离', '认识设备完成与材料可实现性不同'], teachingTopicIds: ['coverage', 'errors', 'results'], expectedTeachingOutcome: '二维模型应能识别至少一侧毛坯无法覆盖；这是几何检查。' }),
    makeCase('wrong-pd-trial', '08 · 看起来对称的错误', '仍需右 29／左 34 mm。先试 31.5／31.5，再比较两侧定位误差；修改面板不应改写病例答案。', 'acetate-rect', 'sv-hpl', [29, 34], [21, 19],
      { difficulty: '错误练习', initialSettings: { monoPD: { R: 31.5, L: 31.5 }, pdForm: 'MONO' }, challenge: { kind: 'wrong-pd', suggestedInput: { R: 31.5, L: 31.5 } }, learningGoals: ['用错误输入观察结果', '不以总 PD 相等替代双眼正确', '读取操作记录找出误差来源'], teachingTopicIds: ['pd', 'errors', 'results'] }),
    makeCase('passive-blocking', '09 · 杯心不在光心上', '选择 PAS，让杯心落在框几何中心；光学标记仍按病例偏心，不能把光学标记也移到框心。', 'metal-oval', 'sv-pla', [30, 32], [22, 21],
      { difficulty: '进阶', preferredLayout: 'PAS', initialSettings: { layout: 'PAS' }, learningGoals: ['比较 ACT 与 PAS 的制块中心', '分开框心、光学参考点和杯心', '验证两种正确制块方法的几何目标一致'], teachingTopicIds: ['pas', 'act', 'blocking', 'coordinates'] }),
    makeCase('bf-wrong-block', '10 · 双光的 5＋5', 'PLA 双光片。比较正确 BF 制块和误在子片顶线中心直接制块，观察错误装夹如何影响定位。', 'acetate-rect', 'bf-pla', [29, 30], [18, 18],
      { difficulty: '错误练习', challenge: { kind: 'bf-blocking', suggestedError: 'block-at-segment-top' }, learningGoals: ['外侧随 R/L 改变方向', '理解设备预期与实际装夹不一致', '把教学提示与设备检测能力分开'], teachingTopicIds: ['bifocal', 'blocking', 'coordinates', 'errors'] }),
    makeCase('progressive-asym', '11 · 渐进的左右定位', 'HPL 渐进片，独立的左右 PD 与配镜高度。定位几何可以检查，通道适用性与真实视觉质量不能由本模型推断。', 'acetate-cat', 'pal-hpl', [30, 33], [25, 23],
      { difficulty: '进阶', learningGoals: ['分别读取左右配镜定位点', '不混用单光参考模型', '明确渐进视觉验证边界'], teachingTopicIds: ['progressive', 'pd', 'height', 'results'], limits: ['不计算通道长度、视区宽度、棱镜减薄或佩戴适应'] }),
    makeCase('guided-bevel', '12 · 尖边放在哪一侧', 'HPL 单光片的合成前后表面提供真实数值输入。在 GUI 测量暂停页检查最薄与最厚处，再改变曲线、PNT 或倾斜。', 'acetate-rect', 'sv-hpl', [31, 32], [20, 20],
      { difficulty: '截面', initialSettings: { mode: 'GUI' }, learningGoals: ['GUI 测量后暂停再启动', '区分曲线形状和整体前后移动', '检查整圈截面而非单点'], teachingTopicIds: ['sections', 'gui', 'size', 'results'], sourceIds: ['fictional', 'sections', 'engineering'] }),
    makeCase('guided-groove', '13 · 槽宽正确，位置也要正确', 'NYL 普通塑料片。目标槽宽 0.6 mm、深 0.3 mm 是固定虚构框要求；把 PNT 移向一侧可能使槽口越过镜片表面。', 'nylor-brow', 'sv-pla', [31, 32], [20, 20],
      { difficulty: '截面', initialSettings: { mode: 'GUI' }, learningGoals: ['调整 DEP 与 WID', '检查前后残余壁厚', '参数不能改写框槽目标'], teachingTopicIds: ['sections', 'groove', 'nylor', 'errors'], sourceIds: ['fictional', 'grooving', 'engineering'] }),
    makeCase('executive-bevel', '14 · EX 前表面台阶', '全宽双光 EX 教学片。前表面有明确的 1 mm 合成台阶，必须使用 EX 路径与 lens cup；台阶不代表真实双光光度模型。', 'metal-round', 'bf-ex-pla', [29, 30], [20, 20],
      { difficulty: 'EX', initialSettings: { mode: 'EX', layout: 'BF' }, learningGoals: ['辨认 EX 与普通 BF 的工艺差别', '使用 lens cup', '在 EX 截面页确认前后位置'], teachingTopicIds: ['ex', 'sections', 'bifocal', 'blocking'], sourceIds: ['fictional', 'exLens', 'bifocal', 'engineering'] }),
    makeCase('executive-groove', '15 · EX 沟槽跟随后表面', '尼龙绳框与合成全宽双光片。检查台阶两侧边厚，开槽保持后表面曲线，并核对PNT、深度和宽度。', 'nylor-brow', 'bf-ex-pla', [29, 30], [19, 19],
      { difficulty: 'EX', initialSettings: { mode: 'EX', layout: 'BF', machining: { curveMode: 'REAR' } }, learningGoals: ['EX 开槽保持 REAR', '台阶两侧截面分别检查', '区分真实双光处方与合成表面'], teachingTopicIds: ['ex', 'groove', 'sections', 'results'], sourceIds: ['fictional', 'exLens', 'grooving', 'engineering'] }),
    makeCase('glass-safety-bevel', '16 · 倒后缘还是前后缘', 'GLS 单光片，练习 SFB 的 R 与 FR。FR 教学倒角表示去除两侧边角；不能由此推断真实毛刺已经消失。', 'metal-oval', 'sv-gls', [31, 31], [20, 20],
      { difficulty: '安全操作', initialSettings: { sfb: true, machining: { sfbMode: 'FR', sfbFront: 0.2, sfbRear: 0.3 } }, learningGoals: ['区分 R 和 FR', '调整倒角量并观察截面', '保留实物毛刺检查'], teachingTopicIds: ['sfb', 'safety', 'materials', 'results'], sourceIds: ['fictional', 'sfb', 'glassSafety', 'engineering'] }),
    makeCase('groove-too-thin', '17 · 轮廓够大，边厚不够', '合成壳厚仅 0.7 mm，毛坯直径足够。开槽必须面对边厚限制；减小外形尺寸不能自动解决前后槽壁不足。', 'nylor-brow', 'sv-thin', [31, 32], [20, 20],
      { difficulty: '错误练习', initialSettings: { mode: 'AUT' }, challenge: { kind: 'edge-thickness', expectedIssue: 'lacked-lens-thickness' }, learningGoals: ['分开平面覆盖与边厚', '理解测量后厚度提示', '改为平边只得到中间工件'], teachingTopicIds: ['sections', 'groove', 'errors', 'results'], sourceIds: ['fictional', 'grooving', 'engineering'] }),
    makeCase('glass-groove-limit', '18 · 设备明确不支持的组合', '玻璃镜片配尼龙绳框。即使合成边厚与毛坯覆盖足够，也不能将此组合判为可开槽。', 'nylor-brow', 'sv-gls', [31, 32], [20, 20],
      { difficulty: '错误练习', initialSettings: { mode: 'AUT' }, challenge: { kind: 'device-combination', expectedIssue: 'glass-grooving' }, learningGoals: ['区分设备不支持与物理缺料', '材料选择不能改写实际玻璃工件', '平边结束不完成半框'], teachingTopicIds: ['materials', 'groove', 'errors'], sourceIds: ['fictional', 'grooving', 'engineering'] }),
    makeCase('frame-change-fit', '19 · 旧片能不能换进新框', '先描新框并 DATA SET，再按 FC、制块、以 PATTERN 描旧片，最后装夹加工。旧片是独立非圆形工件；改变 PD 不能移动原片光学标记。', 'metal-oval', 'old-pla-wide', [31, 31], [20, 20],
      { difficulty: '换框', initialSettings: { fc: false, layout: 'ACT' }, learningGoals: ['FC 分开新框和旧片两次描形', '用实际旧片边界判断覆盖', '保留原处方定位要求'], teachingTopicIds: ['frameChanging', 'coverage', 'blocking', 'results'], sourceIds: ['fictional', 'frameChanging', 'engineering'] }),
    makeCase('frame-change-too-small', '20 · 旧片缺料不能磨回来', '与上一病例相同的新框及定位要求，但旧片真实轮廓更小。名义原始毛坯直径仍是 75 mm，不能用它遮蔽已经失去的材料。', 'metal-oval', 'old-pla-small', [31, 31], [20, 20],
      { difficulty: '错误练习', initialSettings: { fc: false, layout: 'ACT' }, challenge: { kind: 'old-lens-coverage', expectedIssue: 'existing-lens-insufficient' }, learningGoals: ['先读新框再开 FC 和描旧片', '识别旧片覆盖失败', '不靠改 PD 或高度篡改答案', '区分新毛坯与旧片的工件身份'], teachingTopicIds: ['frameChanging', 'coverage', 'errors', 'results'], sourceIds: ['fictional', 'frameChanging', 'engineering'] }),
    makeCase('halfeye-centered', '21 · 浅框与半眼夹具', 'A42/B24 浅框，正确参考点在框心。标准教学外廓超出目标，小型半眼教学外廓可容纳；关闭 Halfeye check 不会改变已安装夹具。', 'metal-shallow', 'sv-pla', [30, 30], [12, 12],
      { difficulty: '夹具', learningGoals: ['区分提示参数与实体夹具', '换夹具后检查完整外廓', '区分加工下限与夹具几何'], teachingTopicIds: ['halfeye', 'blocking', 'safety', 'results'], sourceIds: ['fictional', 'halfeye', 'engineering'] }),
    makeCase('halfeye-offset', '22 · 小夹具仍会越界', '仍为 A42/B24，但参考点高于框心 4 mm。半眼教学外廓随实体杯心偏移后也会越界；更换小夹具不是无条件通过。可比较正确 PAS 制块与 ACT。', 'metal-shallow', 'sv-pla', [30, 30], [16, 16],
      { difficulty: '错误练习', initialFixture: 'HALF_EYE', challenge: { kind: 'fixture-clearance', expectedIssue: 'fixture-overhang' }, learningGoals: ['完整外廓检查包含偏心', '参数不能移动已贴杯体', '比较 ACT 与 PAS 的杯心'], teachingTopicIds: ['halfeye', 'pas', 'blocking', 'errors'], sourceIds: ['fictional', 'halfeye', 'engineering'] }),
    makeCase('bf-device-offset', '23 · 参数改了，杯子没动', '实体制块仍使用 CE-1 的外5/上5，设备 BF 参数却错设为 side −3/height +3。正确物理制块也会因机器预期不一致而偏位；恢复 −5/+5 不会改写处方或已贴杯。', 'acetate-rect', 'bf-pla', [29, 30], [18, 18],
      { difficulty: '错误练习', initialParameters: { bfChuckSide: -3, bfChuckHeight: 3 }, challenge: { kind: 'bf-device-offset', expectedIssue: 'position-error' }, learningGoals: ['分开物理 CE-1 偏移与设备参数', '理解 side 负值向外及左右镜像', '读取结果中的具体定位误差'], teachingTopicIds: ['bifocal', 'blocking', 'coordinates', 'errors'], sourceIds: ['fictional', 'operatorParameters', 'bifocal', 'engineering'] }),
    makeCase('synthetic-frame-curve', '24 · 框弯来自描形', '同一副框独立右/左三维教学数据由球面生成：半径110/90 mm。描框后看 F CRV 随眼别读取，修改镜片处方或 PNT 不应改变框弯。', 'metal-wrap', 'sv-hpl', [31, 31], [20, 20],
      { difficulty: '三维数据', initialSettings: { mode: 'GUI' }, learningGoals: ['区分框弯与镜片前曲率', '读取三维描形的来源和拟合误差', '由操作者选择尖边曲线而不自动篡改镜片'], teachingTopicIds: ['frameCurve', 'sections', 'tracing', 'results'], sourceIds: ['fictional', 'frameCurve', 'engineering'] })
  ];

  // #endregion AUDIT:DATA-06
  // #region AUDIT:DATA-07 教材內容與操作依據
  /* @audit
   * 供右側說明與幫助模式查詢；教材文字不是設備事件，也不應執行控制操作。
   */
  const topics = [
    { id: 'panel', title: '按键由当前页面与状态决定', summary: '上下键移动光标，＋／−改值，SELECT 改输入形式，MENU 切换页面。DATA SET 读描形数据；它们不能互相代替。',
      definition: '面板按键包括 LENS、FRAME、MODE、POL、FC、R/L、MENU、上下、＋／−、SELECT、DATA SET、RETOUCH、SFB、CHUCK、START 和 STOP。放入镜片及开合隔音罩属于手动操作。',
      principle: '同一按钮先看当前上下文：LAYOUT 的 START 通常启动加工，但光标在 MEM 时负责存入；MENU 在空闲时切换 LAYOUT→MENU→参数页，加工中通常不作用，仅尖边粗磨期间可在布局与尖边模拟显示间切换。',
      impact: '在 PD 行按 SELECT 切换双眼／单眼输入，在高度行切换中心／PD／BT 高度，在 FPD 行选择 FPD／DBL／眼点布局。先确认行名与基准，再用＋／−调整。当前状态不支持的按键操作不会改变隐藏参数。',
      errors: [{ mistake: '把 SELECT 当成确认，或把上下键当作改数值', consequence: '改变了输入形式或光标，却没有输入所需数值。', correction: '观察光标与行名：上下选项，SELECT 变形式，＋／−改值。' }, { mistake: '为看说明而直接点击操作键', consequence: '会执行设备操作。', correction: '先进入“查看按键说明”，再点目标键；退出说明后才恢复正常操作。' }],
      sourceIds: ['panel', 'layout', 'eyePoint', 'memory', 'process'], scope: '面板与截面采用独立教学模型；截面由合成曲面计算。', status: 'documented', followups: ['tracing', 'memory', 'retouch', 'sections'] },
    { id: 'retouch', title: 'RETOUCH：保留原制块继续减材', summary: '成品过大时可保持原杯、原眼别与原框数据，减小 SIZ 后按 RETOUCH 修边。修边不能补回已经磨掉的材料。',
      definition: '先试装检查尺寸并保留杯体，再调整 SIZ，将杯与适配器的上方标记对齐，夹紧、关罩后按 RETOUCH。修边时不要改动其他布局数值。',
      principle: '修边依赖前次加工关系。移除杯体、切换 R/L 或读入其他框数据会使原修边条件失效；单纯松夹取下检查并不等于移除杯体。',
      impact: '本软件没有真实框口间隙或装框弹性模型，不能从轮廓重合动画推算应减小的尺寸。明显缩小时还须复查垂直尺寸，并根据实际试装结果决定是否重新粗磨。',
      errors: [{ mistake: '修边时增大 SIZ，期待镜片长回去', consequence: '目标可能超出现存材料。', correction: '只在现存材料范围内减材；需要更大轮廓时更换工件。' }, { mistake: '切眼后切回来，以为前次修边关系自动恢复', consequence: '继续修边的条件已不满足。', correction: '重新核对工艺；不要把重新描形或重新粗磨当作无条件安全的修边替代。' }],
      sourceIds: ['retouch', 'grooving', 'sfb', 'engineering'], scope: '继续加工仍使用现存材料。沟槽再加工只允许加深、加宽；补开槽不能同时改 SIZ。真实装框松紧及修边后的机械差异未计算，0.5 mm 警告不是软件可保证的安全界线。', status: 'approximation', followups: ['size', 'groove', 'sfb', 'results'] },
    { id: 'memory', title: 'MEM 与初始显示是两种保存', summary: 'MEM 保存轮廓与布局；MENU 长按 5 秒保存初始显示形式。初始形式保存不保存 FPD、PD 或高度的数值。',
      definition: '标准机 MEM 地址为 001–100：上下移到 MEM，＋／−选地址；START 存入；长按 DATA SET 到两声提示调出。已有数据的地址反白显示。普通布局可不显示地址；MEM 空白不能解释成没有轮廓。',
      principle: '存入已占用地址会覆盖该地址原数据。调用时是否读取布局由 Layout memory 参数决定；只调出轮廓与同时调出布局不是同一操作。标准记忆功能要求 Ext. interface 为 None；本配置不包含可扩展至 500 组的条码扫描器。',
      impact: '菜单中的初始显示保存涉及输入形式、布局、材料、框类别、模式、首先显示的眼别和 SFB；不是把当前病例的正确参数设为以后所有病例的答案。Groove & SFB 菜单的 DEP、WID 和倒角初值另行保存；测量后 GUI 的临时调整不会覆盖初值。本版可先取出工件，再使用教学区“重新启动面板”应用初始形式及独立数值预设；这不模拟机械断电。软件“保存练习 JSON”还保存操作事件，用途又不同。',
      errors: [{ mistake: '光标停在 MEM 时按 START，以为一定开始磨边', consequence: '实际进入存储动作，可能覆盖该地址。', correction: '先检查光标和地址；要加工时将光标移离 MEM 并检查工件条件。' }, { mistake: '只保存初始形式，就以为数字和练习会被永久保留', consequence: '混淆了不同保存功能的用途。', correction: '按用途选择形状记忆、初始显示设置或软件练习存档。关闭前确认练习存档保存成功，也可导出文件保留独立副本。' }],
      sourceIds: ['memory', 'initialDisplay'], scope: '虚拟形状记忆不模拟电池和存储硬件。关闭后继续练习，须成功保存到选定的存储位置，或保留导出的练习文件。本版不提供条码接口或外部设备存储文件兼容。', status: 'documented', followups: ['panel', 'tracing', 'limits'] },
    { id: 'soft', title: 'LENS 长按与普通点按不同', summary: '普通按 LENS 选择材料；选择 GLS 且不是 BF 时，长按约 1 秒切换 SOFT，布局屏显示 SOFT 标记。',
      definition: 'SOFT 是玻璃柔和粗磨选项，可通过参数设为默认启用。它不适用于其他材料或 BF 布局。',
      principle: '这是有明确条件的长按功能，不能把一次长按再额外算成切换材料的普通点按。MENU 的 5 秒保存、描形键的 3 秒半自动启动也各有独立语义。',
      impact: '本版只展示玻璃柔和粗磨的选择条件与指示，不计算应力、实际加工速度或破裂概率。',
      errors: [{ mistake: '在 BF 玻璃病例按 LENS，却期待 SOFT 一定出现', consequence: '当前布局不支持此选项。', correction: '按当前镜片与布局理解限制，不为开启 SOFT 随意改变正确的镜片定位方式。' }],
      sourceIds: ['soft', 'initialDisplay', 'tracing'], scope: '已实现按键操作与条件检查，未模拟材料的物理变化。', status: 'documented', followups: ['materials', 'bifocal', 'safety'] },
    { id: 'frameChanging', title: 'FC：换框需要旧镜片轮廓', summary: 'FC 是把已有镜片加工到新框的换框模式。只有新框轮廓，不能判断旧镜片是否足够覆盖。',
      definition: 'ACT 换框先读取新框，开启 FC，制块并描形旧镜片，再叠合比较新旧轮廓。PAS／BF 使用简易换框流程。',
      principle: '原有镜片已经失去部分材料，覆盖判断须以它的真实轮廓为边界，不能再当作完整圆形毛坯。改变 PD 或高度可能让轮廓挤得进去，却偏离原处方定位。',
      impact: '本版将旧片物理轮廓单独保存，在 FC 取得旧片描形后与新框加工轮廓叠加。当前布局改变的是新轮廓相对原片的位置，不改变旧片材料、参考标记或病例要求。缺料区域不能靠继续磨削填回。',
      errors: [{ mistake: '按了 FC 后照常使用原始圆形毛坯直径', consequence: '漏掉已经去除的材料，错误判定旧片可用。', correction: '按 FC 顺序取得现有旧片轮廓，再检查整条新框边界。' }, { mistake: '为让新轮廓塞进旧片而随意改 PD', consequence: '覆盖可能改善，但原定位要求不再满足。', correction: '分别核对覆盖与独立定位真值。' }],
      sourceIds: ['frameChanging', 'engineering'], scope: '实现二维旧片边界包含检查与合成截面；真实框弯、旧片损伤、剩余光学性能和实物换框可用性未验收。', status: 'approximation', followups: ['coverage', 'retouch', 'sections', 'results'] },
    { id: 'sections', title: '从曲面到边厚与截面', summary: '前表面位置、后表面位置和两者距离分别决定截面。显示中的厚度来自病例独立输入的合成曲面，改变面板不会改写曲面。',
      definition: '坐标长度为 mm；z 向镜片后方。曲面中心相对镜片实际参考点固定。前表面 z_f=sag(R_f,r)，后表面 z_b=中心厚度+sag(R_b,r)，局部厚度 t=z_b−z_f。',
      principle: '有符号球面弧矢 sag(R,r)=sgn(R)×[|R|−√(R²−r²)]；平面半径用 null 表示且 sag=0。仅在 r<|R|、局部厚度为正时有几何意义。例：R_f=120、R_b=80、中心厚度 2，在 r=0 厚 2；在 r=30 时厚约 4.028 mm。',
      impact: '定位偏心改变轮廓经过曲面的哪一部分，因此边厚会变化。SIZ 改变采样轮廓，PNT 只移动尖边或槽位置，不会把镜片变厚。最薄点和最厚点来自整圈采样，不能只看当前截面。',
      errors: [{ mistake: '由 −5.00 D 直接猜出边厚', consequence: '缺少面形、材料和中心厚度时答案不唯一。', correction: '读取独立曲面输入；本版处方不会参与合成球面壳反算。' }, { mistake: '厚度显示有三位小数，就当成实机测量精度', consequence: '把数值计算误认为制造或测量保证。', correction: '区分模型数值、采样误差与真实设备误差。' }],
      sourceIds: ['sections', 'fictional', 'engineering'], scope: '球面壳是截面教学输入，不代表散光、双光或渐进真实光学表面；采样结果不保证采样之间的全局壁厚极值。', status: 'approximation', followups: ['gui', 'groove', 'ex', 'sfb'] },
    { id: 'gui', title: 'GUI：先看截面，再继续加工', summary: 'GUI 在测量后进入截面模拟并暂停。先检查最薄、最厚和整圈位置，再调整 B CRV／G CRV、PNT，并按 START 继续。',
      definition: '曲线控制尖边或槽底沿轮廓的轴向走势；PNT 平移整条路径。FRNT 跟随前表面，REAR 跟随后表面，RATIO 按前后边厚比例定义位置。TILT 倾斜与整体平移是不同操作。',
      principle: 'AUTO 在曲面与槽根允许的区间内计算周期平滑路径，并尽量靠近中线；SPHERE 使用合成球面路径。两者均为教学计算模型。',
      impact: '改变曲线会改变不同厚度处的尖边位置；改变 PNT 会使整条路径前后移动。一处合适不代表整圈都合适，仍须检查其他截面。',
      errors: [{ mistake: 'GUI 暂停时不断按 START，不检查截面', consequence: '跳过了此模式需要操作者判断的步骤。', correction: '用截面巡览和最薄／最厚跳转检查后再继续。' }, { mistake: '把 PNT 当成槽深或镜片厚度', consequence: '移动位置却没有改变想改的尺寸。', correction: '区分轴向位置 PNT、径向深度 DEP 和轴向宽度 WID。' }],
      sourceIds: ['sections', 'grooving', 'engineering'], scope: '曲面、固定尖边工具截面与自动基准为工程近似；不预测真实框槽接触和装框松紧。', status: 'approximation', followups: ['sections', 'groove', 'results'] },
    { id: 'groove', title: 'DEP、WID 与槽两侧剩余材料', summary: 'DEP 是向镜片内部切入的槽深，WID 是沿前后方向的槽宽；PNT 决定槽在前后边缘之间的位置。',
      definition: '本版尼龙绳框的独立工单目标为槽宽 0.6 mm、槽深 0.3 mm、前后壁厚各 0.2 mm。这些是练习目标，不是通用安全标准。',
      principle: '同一宽度的槽，居中或偏向一面时留下的前后壁厚不同。槽深范围为 0.0–0.8 mm，槽宽为 0.6–1.2 mm，步长均为 0.1 mm。玻璃不可开槽。',
      impact: '增大槽宽会减少前后壁厚；PNT偏移过大可能超出镜片边缘。边厚不足会在测量后提示，几何分析还会指出局部风险。已经切出的槽不能缩窄或变浅。',
      errors: [{ mistake: '槽宽数值等于目标，就认为尼龙绳一定牢固', consequence: '忽略深度、位置、剩余壁厚和绳材实物条件。', correction: '分别比较固定目标和整圈合成截面；真实绳槽配合另行检查。' }, { mistake: '把材料改成 PLA 后加工真实玻璃', consequence: '工件仍然是玻璃，设备限制没有消失。', correction: '按实际工件材料选择，不改写病例真值。' }],
      sourceIds: ['grooving', 'fictional', 'engineering'], scope: '槽以矩形截面简化。计算不包含真实槽底圆角、刀具磨损、尼龙绳弹性或装配强度。', status: 'approximation', followups: ['sections', 'nylor', 'retouch', 'results'] },
    { id: 'ex', title: 'EX：前表面台阶需要专门流程', summary: '全宽双光片的前表面有台阶，不能视为连续曲面。使用粘贴式定位杯，开槽时保持后表面曲线。',
      definition: '本版 EX 样本在 y≤0 的区域将前表面向后移 1 mm，形成明确的合成台阶；后表面连续。这个模型用于观察测量与截面差别，不计算近用 ADD。',
      principle: '前表面阶跃会使台阶两侧局部厚度不同。REAR 跟随后表面能避免直接把前表面阶跃复制进槽路径。普通 AUT／GUI 不能冒充 EX 的测量方式。',
      impact: '切换 EX 不会生成双光处方，也不会自动更换杯型。前表面有台阶的真实片仍需要正确制块及专门流程；二维轮廓完全一样，截面工艺也可能不同。',
      errors: [{ mistake: '所有 BF 都选 EX', consequence: '混淆平顶子片布局和 EX 镜片结构。', correction: '查病例的实际镜片结构；BF 是布局参考，EX 是加工路径，两者不同。' }, { mistake: 'EX 开槽随意换 FRNT', consequence: '未保持所需的后表面曲线。', correction: '保持 REAR，检查 PNT、槽深及槽宽。' }],
      sourceIds: ['exLens', 'bifocal', 'fictional', 'engineering'], scope: '台阶是工程示意；不模拟 EX 实物接缝、曲率突变完整测量、双光焦度与跳像。', status: 'approximation', followups: ['bifocal', 'sections', 'groove', 'blocking'] },
    { id: 'sfb', title: 'SFB：R／FR 还要看加工类型', summary: '尖边时 R 仅后缘、FR 为前后缘；平边时 R 也倒前后缘。菜单前七项设置加工初值；后六项校正槽位置、轮高和倒角轮位置。宽度初值不是设备补偿。教学示范提供各补偿项的试片、测量和新片复测。',
      definition: '本版用直线切角表示倒角量，分别记录尖边／平边的前后缘。45° 切角为教学几何约定，不代表真实磨轮刃形。',
      principle: '削去边角会改变局部截面，但不会增厚镜片或改变处方。过大的前后切角可能互相重叠或侵犯沟槽壁；必须一起查看整圈截面。',
      impact: 'GLS 尖边的前后缘要求不能只用 R 代替；平边 R 则包含前后缘。完成教学倒角只表示指定去料步骤完成，真实毛刺、崩裂和触感仍需实物检查。已有倒角不能凭设置改小而恢复材料。',
      errors: [{ mistake: 'SFB 灯亮就等于前后缘都处理完', consequence: '尖边可能仍在 R 模式，或流程尚未执行。', correction: '同时核对尖边／平边、R／FR、前后量和成品快照。' }, { mistake: '倒角越大越安全', consequence: '可能削弱局部槽壁或改变边缘支撑。', correction: '结合独立工件厚度检查几何，不将本例数值当作真实安全标准。' }],
      sourceIds: ['sfb', 'glassSafety', 'fictional', 'engineering'], scope: '倒角截面为工程近似；本模拟器不鉴定毛刺是否消失，也不提供实物安全认证。', status: 'approximation', followups: ['sections', 'groove', 'safety', 'results'] },
    { id: 'workflow', title: '从工单到加工结果', summary: '练习工单给出目标要求；操作者输入定位参数、完成制块并装夹镜片；设备按当前设置加工，最后对照工单检查结果。',
      definition: '磨边改变镜片边缘轮廓。处方、镜框目标、定位要求在开始操作前就已经存在。',
      principle: '描形器负责取得形状；焦度计或镜片印刷标记提供定位参考；CE-1 等设备负责制块；磨边机执行加工。它们不能混为一种自动检测能力。',
      impact: '漏读描形数据、选错眼、输入不正确或制块位置错误，会使机器按错误条件工作；教学系统可在结果阶段与病例真值比较。',
      errors: [{ mistake: '把默认数值当作病例答案', consequence: '流程能够结束，定位仍可能错误。', correction: '逐项对照病例中的单眼 PD、参考点类型与高度。' }, { mistake: '把加工后的工件重新装入，就当成未加工毛坯', consequence: '已去除的材料不会自动恢复。', correction: '需要继续减小尺寸时，先检查 RETOUCH 条件；需要完整毛坯重新练习时，松夹取出并明确领取新毛坯，再制块。' }],
      sourceIds: ['tracing', 'layout', 'blocking', 'process', 'engineering'], scope: '操作流程教学；领取新毛坯是练习工具，不是虚构的真机复原按钮。操作不代替真实设备培训与安全规程。', status: 'documented', followups: ['practiceModes', 'workOrder', 'tracing', 'blocking', 'results'] },
    { id: 'tracing', title: '描形与读入不是同一步', summary: '描形获得轮廓；DATA SET 才把描形数据调入布局。描框时 L／双眼／R 选择范围；样板与衬片按单眼处理。衬片装夹有方向差异：右片按 L、左片按 R，不能照抄描框按键。',
      definition: '内置描形器与加工单元承担不同职责。选择来源只预览，先安装并定位对象，再按描形键。镜框须打开描形罩、拉开下滑座、放上沿、缓慢松开夹住下沿并居中；模板须按白钮装到底、松钮锁定，再以定位销对孔、磁吸固定。衬片先标记中心与轴向、凸面制块并对齐吸盘槽，再装夹；这是外部准备演示，不替代加工机镜片的制块。完成前不能 DATA SET。扫描中按双框键中止；模板／衬片中止后先取下夹具，描形销再收回。',
      principle: '描形采用独立左右眼的连续二次曲线。显示直接绘制曲线，计算使用同源采样并保留解析极值，细分弦偏差不超过 0.002 mm。双眼加工轮廓按镜像基准眼生成，再等比缩放以保留各眼周长；派生曲线的误差界随比例变化。',
      impact: '双框描形可取得 FPD；单框、模板、衬片与高弯单边描形没有测得双框 FPD，须手动核对。薄软框可能受压变形，应改用衬片；高弯框只夹待测侧并保持水平，另一侧不入夹具，须持续手扶镜腿。半自动长按 3 秒后测针先移到起点，手动入槽再按双框键继续，每眼分别确认。双框周长差达到 1 mm 时展示重描与灯号，失败数据不能调入，应改为单框。本版采用二维周长教学近似。描形可与加工并行，新缓冲不改变正在加工的快照。',
      errors: [{ mistake: '认为读取病例等同于完成装夹、描形和 DATA SET', consequence: '设备仍可能没有有效轮廓。', correction: '先装夹，再按正确眼别描形，完成后 DATA SET；取出原对象后才能更换来源。' },{mistake:'用普通双边装夹处理高弯框，或直接描薄软框',consequence:'测针可能脱槽，或框形受压变形。',correction:'高弯框单边水平夹持并持续手扶；薄软框使用衬片。教学条件由操作者声明，不模拟真机自动识别。'}], sourceIds: ['configuration', 'tracing', 'mirror', 'frameCurve', 'fictional'], scope: '夹具接触由轮廓与 DBL 驱动；针路、装卸路径、各阶段时长、一次重描展示及 R → L 顺序均为教学约定。外部误差只改变采集数据，不扭曲夹具中的框形。可导入逐点对应的 XYZ 框线观察姿态；二维数据不自动生成三维曲率。', status: 'approximation', followups: ['pd', 'coverage', 'frameCurve'] },
    { id: 'pd', title: 'FPD、PD 与单眼 PD', summary: 'FPD 是两框几何中心距离；PD 是眼点间距。左右单眼 PD 可以不同，不能默认各占总 PD 一半。',
      definition: '单眼 PD 是鼻梁中心到该眼视线的水平距离，应按工单区分远用与近用。设备中的定位参考另随镜片类型区分：单光光学参考点、双光子片顶线中心、渐进配镜定位点，三者不能互换。本版框心按 boxing 包围盒确定。',
      principle: '左右轮廓同宽 A 时，FPD = A + DBL。采用佩戴者坐标，R 的鼻侧偏心为负 x，L 的鼻侧偏心为正 x。',
      formula: 'R: x = PD_R − (A_R + DBL)/2；L: x = (A_L + DBL)/2 − PD_L。相同宽度时，单眼鼻侧偏心量 = FPD/2 − 单眼 PD。',
      impact: '例：FPD 70 mm，右 PD 29、左 PD 34，目标分别为 x = −6 mm、+1 mm。总 PD 63 平分为 31.5 后，会形成两眼各 2.5 mm 的水平定位误差。',
      errors: [{ mistake: '把 29＋34 改成 31.5＋31.5', consequence: '总 PD 不变，左右眼位置都错。', correction: '切换单眼 PD，按 R／L 分别输入。' }], sourceIds: ['layout', 'limits', 'ophthalmicOptics', 'engineering'], scope: '二维 boxing 与位置关系；不从 PD 单独推断双眼视觉症状。', status: 'documented', followups: ['coordinates', 'height', 'errors'] },
    { id: 'height', title: '高度的基准必须相同', summary: '框心高度、最低点高度与垂直下缘高度采用不同基准。最低点高度从整个轮廓的最低水平线量起；垂直下缘高度从参考点正下方的轮廓量起。高度栏中的 PD 标记不表示水平瞳距。',
      definition: '固定样本库使用 BT：从该眼轮廓最低点水平线到参考点；自定义工单另可明确 CENTER 或 PD 基准，不能只读数值。',
      principle: 'BT 转中心坐标：y = BT − B/2。PD 高度要在参考点的 x 位置求轮廓下缘交点，不能总用 B/2 换算。',
      formula: 'BT = y参考 − y最低；PD高度 = y参考 − y下缘(x参考)。',
      impact: '上挑框或不规则轮廓中，同一点的 BT 与 PD 高度通常不同。切换形式时按 0.1 mm 网格量化，垂直变化不超过 0.05 mm；若超出可用中心高度范围则拒绝转换。',
      errors: [{ mistake: '只抄数值，不看高度符号', consequence: '位置可能升高或降低。', correction: '先确认中心／BT／PD 基准，再换算或重新测量。' }], sourceIds: ['layout', 'bifocal', 'progressive', 'engineering'], scope: '固定样本用 BT 保存目标高度，自定义工单保留所选高度基准。显示的小数位数不代表设备精度。', status: 'documented', followups: ['coordinates', 'bifocal', 'progressive'] },
    { id: 'coordinates', title: '五种中心，不要混在一起', summary: '框几何中心、光学参考点、配镜定位点、毛坯中心与制块杯心可能处在不同位置。',
      definition: '本版长度为 mm；x 向佩戴者右，y 向上；每眼框心是局部原点。R/L 均以佩戴者为准。',
      principle: '框心由轮廓确定；镜片参考点由镜片类型确定；杯心由制块模式确定；圆形毛坯中心由工件数据确定。',
      impact: 'ACT 与 PAS 可以使用不同杯心完成同一目标布局；BF 的 OUT 对 R 为 +x，对 L 为 −x。LCD 采用原图观看方向，画面横向与工程+x相反；R／L、轮廓、光学标记和PAS箭头共用这一转换。',
      errors: [{ mistake: '把画面右边直接当成右眼', consequence: '眼别、鼻颞方向或 BF 偏移方向可能相反。', correction: '先看 R／L 标识与佩戴者方向箭头。' }], sourceIds: ['blocking', 'engineering'], scope: '坐标采用本项目的统一约定。', status: 'approximation', followups: ['act', 'pas', 'bifocal'] },
    { id: 'act', title: 'ACT：在参考点制块', summary: '单光通常按已标记的光学中心制块，渐进按印刷的远用定位点制块。',
      definition: 'ACT 是 Active layout mode。设备利用输入布局处理框心与制块中心的偏心。',
      principle: '单光先依据处方轴位做焦度计标记，再在镜片凸面按杯体上方标记定位；渐进使用其专用远用眼点。',
      impact: '改变 PD 或高度会改变目标轮廓相对杯心的位置。不能通过修改 PD 自动移动已经贴上的杯体。',
      errors: [{ mistake: '杯已贴好后随意改布局，认为真实贴杯位置也跟着变', consequence: '设备预期与实际装夹可能不一致。', correction: '核对工件标记及制块位置，必要时重新制块。' }], sourceIds: ['blocking', 'progressive'], scope: '不模拟胶垫黏附力、滑移、镜片弹性或杯具公差。', status: 'documented', followups: ['pas', 'progressive', 'blocking'] },
    { id: 'pas', title: 'PAS：在框几何中心制块', summary: 'PAS 让杯心位于框几何中心，而光学参考点按计算偏心。两个点通常不重合。',
      definition: 'PAS 为被动布局模式：按屏幕给出的方向和偏心量移动光学标记，再制块。',
      principle: '目标光学点保持病例所需位置，杯心回到框心；不是把患者需要的光学点也改成框心。',
      impact: '同一病例使用正确 ACT 或 PAS，最终目标轮廓与参考点关系应一致；不同的是杯心及制块操作。PAS 两行箭头表示光学标记相对框心的偏心，不是吸盘相对光学点的位置。例：L、FPD70、单眼PD31.5、上移1.5，在LCD为←3.5／↑1.5；反过来找吸盘则方向相反。',
      errors: [{ mistake: '选 PAS 却仍把光学点放在杯心', consequence: '实体制块方式和设备布局模式不匹配。', correction: '根据 PAS 的偏心指示重新摆放光学标记。' }], sourceIds: ['blocking'], scope: '本版的 PAS 练习用于单光；渐进使用 ACT 流程。', status: 'documented', followups: ['act', 'coordinates', 'errors'] },
    { id: 'bifocal', title: 'BF：子片顶线＋5 mm UP／OUT', summary: '双光输入近用子片 PD 与子片顶线中心高度。CE-1 基准制块点位于顶线中心上方 5 mm、外侧 5 mm。',
      definition: '本配置的 BF 是 Bifocal mode；参考是近用子片顶线中心，不是通用单光光心。',
      principle: '外部制块器默认向外偏移 5 mm、向上偏移 5 mm。设备参数改变的是机器预期位置，不会移动已经贴好的杯。',
      formula: '实体 CE-1 杯心 = 子片顶线中心 + (R: +5, L: −5; y: +5) mm；设备预期偏移 = (R: −side, L: side; y: height)。',
      impact: '改为 side −3、height +3 时，实体杯仍外5/上5，设备预期却外3/上3，定位会出现左右方向相反的水平偏差及同向垂直偏差。选择 BF 不会自动纠正。',
      errors: [{ mistake: '把远用 PD 用作子片 PD', consequence: '近用子片的水平位置会偏离病例要求。', correction: '读取病例给出的近用子片单眼 PD。' }, { mistake: 'R／L 都向画面同一方向偏 5 mm', consequence: '其中一眼可能把 OUT 做成 IN。', correction: '以佩戴者的颞侧为外侧。' }, { mistake: '使用 CE-1 却修改 BF 偏移参数', consequence: '机器预期与实体贴杯位置不匹配。', correction: 'CE-1 恢复 side −5、height +5，并核对实体制块；禁止用参数改写物理杯位。' }], sourceIds: ['bifocal', 'blocking', 'operatorParameters'], scope: '当前只模拟一种外部制块器配置。平顶子片仅用于定位示意，不计算真实双光面形或像跳。', status: 'documented', followups: ['coordinates', 'height', 'blocking'] },
    { id: 'progressive', title: '渐进：使用配镜定位点', summary: '选择 ACT，按印刷的远用定位点制块，并输入对应的瞳距和高度。不要将整片渐进镜片视为只有一个光学中心。',
      definition: '本版的 fitting reference 表示用于配镜和制块的远用眼点；它不等同于所有测量用途下的光学参考点。',
      principle: '渐进片有不同用途的参考标记与不同区域的光度分布；目前只模型化定位参考点与轮廓关系。',
      impact: '调整配镜高度改变定位点相对框轮廓的关系；不会重新设计渐进通道或改变 ADD。',
      errors: [{ mistake: '用框心或一个假设的光心替代远用眼点', consequence: '配镜定位失去正确基准。', correction: '识别印刷远用眼点及镜片对应定位标记。' }], sourceIds: ['progressive', 'engineering'], scope: '不计算通道适用性、视区宽度、光度分布、佩戴姿态补偿与视觉适应。', status: 'documented', followups: ['act', 'height', 'results'] },
    { id: 'blocking', title: '制块与装夹方向', summary: '核对杯心、杯体和适配器的上方标记；聚碳酸酯镜片使用粘贴式定位杯。',
      definition: '制块在外部 CE-1 教学步骤进行；装夹是把已制块镜片正确装入磨边机。',
      principle: '杯体与适配器的上方标记须对齐，并充分插入。方向错误会影响装夹，不能只当成图标差异。',
      impact: '制块角度和杯体装入适配器的角度分别记录，合计旋转用于实际定位。单光散光轴具有180°周期，双光和渐进有上下方向；无散光、无方向约束的单光处方不会因旋转本身失去光学方向匹配，但仍须遵守杯体标记与装夹要求。位置、覆盖和截面分别检查，不据此编造视力或像差。制块后改面板不会移动杯体；无效数值或杯心落在圆形毛坯外会被拒绝。',
      errors: [{ mistake: '把镜片上下颠倒后仍期待相同定位', consequence: '参考点与轴位方向可能错误。', correction: '按上方标记重新核对、装夹。' }, { mistake: '杯心在毛坯内，就认为整只夹具都能可靠工作', consequence: '夹具外廓可能越出加工轮廓；真实粘贴和机械净空也尚未验证。', correction: '查看二维教学外廓和半眼提示；即使模型内能容纳，也不能替代真实夹具与装夹检查。' }], sourceIds: ['blocking', 'process', 'safety', 'halfeye', 'engineering'], scope: '杯心圆内、角度 ±360° 与虚构椭圆夹具外廓属于教学边界。二维外廓检查不等于真实三维碰撞、胶垫接触面积、刚度、夹持力或打滑验收。', status: 'documented', followups: ['act', 'pas', 'bifocal', 'halfeye', 'safety'] },
    { id: 'coverage', title: '毛坯覆盖看整个轮廓', summary: '目标轮廓所有点都必须落在现有毛坯内。只比较镜框宽度和毛坯直径会漏掉偏心与上挑角。',
      definition: '本版显示与计算来自同一连续教学曲线。样本源曲线与取得数据按弦偏差不超过 0.002 mm 细分；镜像周长缩放的派生轮廓使用随缩放变化的实际误差界，再与圆形毛坯比较。材料已经缺失的区域不能由磨边补出来。',
      principle: '对圆形毛坯和细分后的直线段多边形，圆是凸集；全部顶点在圆内即可保证各直线边也在圆内。但连续曲线可能稍微伸出采样弦，必须再计入已验证的弦误差界。临界带内显示“临界覆盖·需复核”，不宣称确定覆盖或确定缺料。',
      formula: 'D采样 = 2 × max_i √((x_i − c_x)² + (y_i − c_y)²)；连续曲线所需直径位于 [D采样, D采样 + 2ε]；ε 为当前轮廓实际的最大弦偏差，镜像缩放时同步缩放。',
      impact: '偏心增加时，某个外侧角可能离毛坯中心更远；减小 SIZ 可能改善覆盖，却改变成品尺寸要求。',
      errors: [{ mistake: '65 mm 毛坯一定能做 60 mm 宽的框', consequence: '若偏心或斜角使所需直径超过 65 mm，仍会缺料。', correction: '结合偏心、完整轮廓与采样误差界检查覆盖；临界结果需复核，不能把小数显示的四舍五入当成安全余量。' }], sourceIds: ['layout', 'engineering'], scope: 'MIN 使用几何计算。SIZ 为零时计入连续曲线的误差上界；非零时使用径向补偿后的采样顶点与线段。不含加工余量、倒角、夹具干涉或真实曲面。', status: 'approximation', followups: ['size', 'pd', 'results'] },
    { id: 'size', title: 'SIZ 是尺寸补偿', summary: 'SIZ 表示直径补偿量，例如 +1.00 表示直径增加 1 mm；它不改变处方。',
      definition: 'SIZ 范围为 −9.95 至 +9.95 mm，步长 0.05 mm；几何计算采用径向近似。',
      principle: '公开二维模型对轮廓实施尺寸变化，但真实非圆轮廓补偿算法和机台校正未公开。',
      impact: 'SIZ 同时影响外形、毛坯覆盖和目标尺寸，不能将缩小后覆盖判为完全合格。PNT模式下，FPD 随两眼补偿轮廓的平均宽度变化，保持模型中的鼻梁距。',
      errors: [{ mistake: '为让毛坯够大而缩小 SIZ，并宣布原框适配成功', consequence: '毛坯覆盖改善，成品尺寸却可能不再符合原框。', correction: '分别检查覆盖与尺寸补偿，不混为一个通过指标。' }], sourceIds: ['limits', 'layout', 'pntSize', 'engineering'], scope: '实际补偿实现见源码与 SOURCE-NOTES；不预测真实装框松紧。', status: 'approximation', followups: ['coverage', 'results'] },
    { id: 'materials', title: '镜片材料与镜框结构是两件事', summary: 'PLA／HPL／PC／GLS／ACR／TRX 是镜片材料；MTL／CEL／NYL／PNT 是框架相关选项。',
      definition: '材料选择影响设备加工条件类别；框架相关选项决定尖边、平边或开槽流程。',
      principle: '虚拟工件真实材料与面板设置分开保存；把 PC 错设成 PLA 不会把工件变成塑料样本。',
      impact: '帮助同时显示当前工件材料和面板选择材料，二者不一致时不能互相替代。PC 需核对 lens cup；GLS 须保留加工后前后缘安全倒角待办。教学检查能读取病例真值，不代表真机自动知道材料是否选对。',
      errors: [{ mistake: '为了通过检查直接改掉工件材料', consequence: '等于改写问题，未纠正实际设置。', correction: '保留病例真值，只修正面板加工条件。' }, { mistake: '认为同属塑料就能共用材料标签', consequence: '会忽略独立材料类别及聚碳酸酯等材料的特定操作要求。', correction: '依据实际材料选择，并阅读当前工件说明。' }], sourceIds: ['configuration', 'wheels', 'glassSafety', 'capabilities', 'engineering'], scope: '类别核对、轮系职责、PC杯型与GLS倒角／开槽限制有实际差异；新增去料体积与声明密度质量模型，但无真实切削、热、湿加工、滑移与破裂预测。', status: 'documented', followups: ['materialRemoval', 'safety', 'nylor', 'rimless', 'results'] },
    { id: 'nylor', title: 'NYL：平边之后仍需要开槽', summary: 'NYL 可选择 AUT／GUI／EX 开槽，也可先平边再补开槽。平边结束只是中间工件。',
      definition: 'NYL 为尼龙绳框设置；可选择自动、引导或全宽双光开槽流程。',
      principle: '本版用独立合成曲面求边厚，按指定位置、深度和宽度生成沟槽截面；病例槽要求独立保存。没有提供真实绳材和框槽测量，因此只检查当前几何模型。',
      impact: '尼龙绳框完成平边后仍是待开槽工件。要追加开槽，原加工前须将追加加工参数设为执行，并保留原杯、眼别、轮廓与尺寸补偿。模型不验证真实尼龙绳装配质量。',
      errors: [{ mistake: '看到平边结束就认为半框可以装配', consequence: '缺少开槽以及边厚与绳槽适配检查。', correction: '查看结果中已验证与模型外的条件。' }], sourceIds: ['configuration', 'grooving', 'engineering'], scope: '实现合成槽截面与工艺流程；不预测真实绳槽配合、磨削质量和装配强度。', status: 'approximation', followups: ['groove', 'sections', 'materials', 'results'] },
    { id: 'rimless', title: 'PNT：平边不包含钻孔', summary: 'PNT 无框平边流程只完成当前磨边范围。孔位、孔径和镜架连接强度是额外问题。',
      definition: 'PNT 为无框眼镜相关设置，可使用普通平边或全宽双光平边模式。',
      principle: '不要把当前设备未提供的功能归到本体；本模拟器也不把钻孔隐藏在加工完成动画内。',
      impact: '即便轮廓、定位和覆盖正确，完整无框眼镜仍不能在本模型内判定全部合格。',
      errors: [{ mistake: '把 PNT 平边完成当成无框眼镜完工', consequence: '缺少后续工艺与装配验证。', correction: '把结果限定在平边轮廓与定位的已验证项。' }], sourceIds: ['configuration', 'process', 'engineering'], scope: '钻孔与装配不支持。', status: 'documented', followups: ['tracing', 'results'] },
    { id: 'safety', title: '防护盖与必要安全条件', summary: '启动前先关闭防护盖，运行中开盖不会自动停止。玻璃镜片加工后还须倒前后缘，避免细小毛刺伤及皮肤。',
      definition: '启动联锁不等于运行中开盖会自动停机。模拟器必须把这个差别说清楚。',
      principle: '加工时保持隔音罩关闭，避免飞溅物伤眼；装夹时注意夹伤风险。玻璃加工后须处理前后缘，这是需要完成的后续操作。',
      impact: '软件教学可以提示危险操作，但不能凭空增加真实机台不存在的自动停机能力。',
      errors: [{ mistake: '以为掀盖就是急停', consequence: '真实设备可能仍继续运动和飞溅。', correction: '先停止设备并确认完全停转，在此之前保持隔音罩关闭。' }, { mistake: '玻璃平边或尖边流程结束便直接交付', consequence: '前后缘可能有伤及皮肤的细小毛刺。', correction: '完成前后缘安全倒角后检查实物；模拟过程不能代替毛刺检查。' }], sourceIds: ['safety', 'glassSafety', 'process', 'sfb'], scope: 'SFB 有流程与合成截面，软件不验收实际毛刺和边缘安全。仅解释当前操作相关条件，不开展维修和安全认证。', status: 'documented', followups: ['sfb', 'materials', 'blocking', 'workflow'] },
    { id: 'errors', title: '错误能加工，不代表正确', summary: '设备只知道它能读取或测量的输入。教学系统能对照病例真值，不意味着真实机器也能知道患者所需 PD。',
      definition: '必须分开设备提示、教学解释、物理不可实现、设备不支持和模拟未覆盖。',
      principle: '错误 PD、材料类别或制块可能仍允许流程进行；结果检查应解释误差来自哪次操作。',
      impact: '修正应修改错误设置或重新制块；病例真值不随操作改变。重复相同操作应产生相同结果。',
      errors: [{ mistake: '用笼统的报错阻止所有错误输入', consequence: '会误教真实设备的检测能力。', correction: '使用明确标注的教学提示，并只按有依据的设备限制拦截。' }], sourceIds: ['layout', 'blocking', 'engineering'], scope: '无官方完整错误代码模拟、故障注入与维修诊断。', status: 'approximation', followups: ['pd', 'blocking', 'results'] },
    { id: 'results', title: '加工结束与四层结果检查', summary: '分别看：设备流程是否结束、几何定位是否匹配、哪些适配条件已检查、哪些真实结果没有模型。',
      definition: '本版检查二维轮廓、定位、毛坯覆盖及操作者设置；真实加工质量仍需要实体检验。',
      principle: '动画只表现状态，不决定答案；快进、跳过或重复播放不应改变最终计算。每次完成保留启动时设置和装夹快照；当前预览与本眼成品应清楚区分。',
      impact: '改面板、切眼、重新读入或卸下装回都不能改变既有成品或补回材料。领取新毛坯会建立新工件身份，旧加工快照保留。合成截面可检查局部边厚、槽宽槽深及位置；仍不包含真实尖边框槽接触、尼龙绳可靠性、边缘崩裂、应力、表面质量、装配强度或真实光学验收。',
      errors: [{ mistake: '动画结束即显示“全部合格”', consequence: '把未验证项目伪装成已通过。', correction: '分别阅读已计算指标与未覆盖列表；保留具体误差及关键参数。' }], sourceIds: ['process', 'engineering'], scope: '所有精确数值只针对公开的教学计算模型。', status: 'approximation', followups: ['reviewComparison', 'coverage', 'errors', 'nylor', 'rimless'] },
    { id: 'halfeye', title: '半眼检查不是自动更换夹具', summary: 'Halfeye check 决定是否执行相关检查提示，实际安装的是标准还是半眼夹具，必须由独立装夹操作记录。',
      definition: '浅高度镜片可能需要较小的适配器和夹头。本版只提供二维附件外廓，不计算完整的三维夹具与磨轮干涉。',
      principle: '标准与半眼附件分别采用 30×30 mm 和 22×20 mm 的合成椭圆投影，相对实际杯心检查目标轮廓。加工尺寸下限另行检查，不等同于夹具尺寸。',
      impact: '关闭提示不会缩小夹具；换小夹具也不保证偏心后仍有余量。浅框病例21的框心制块可容纳半眼外廓，病例22的上偏4 mm会使它再次越界。',
      errors: [{ mistake: '把 Halfeye check 设为 None，当成已装小夹具', consequence: '提示改变了，但实体夹具状态和几何余量没有改变。', correction: '松开夹具、更换适配器与夹头，并记录实际使用的附件。' }, { mistake: '只看框高足够，忽略杯心偏移', consequence: '夹具边缘仍可能越出目标轮廓。', correction: '检查完整外廓，必要时重新核对允许的制块方式和实际夹具。' }],
      sourceIds: ['halfeye', 'blocking', 'engineering', 'fictional'], scope: '二维附件检查不等于三维碰撞检测，也不构成实机安全认证。', status: 'approximation', followups: ['blocking', 'pas', 'safety', 'results'] },
    { id: 'frameCurve', title: 'F CRV：框弯来自描形数据', summary: '框弯是镜框数据，镜片前曲率是镜片数据。修改处方、PNT 或镜片曲面不能凭空改变 F CRV。',
      definition: 'F CRV 表示框弯；仅凭二维轮廓不能确定镜框在空间中的弯曲程度。',
      principle: '病例 24 的右眼三维点由半径 110 mm 的球面生成，左眼为 90 mm。软件拟合这些坐标的曲率，再按参考折射率 1.523 换算。',
      formula: '顶点固定在z=0时，x²+y²+z²=2Rz；最小二乘 R=Σ[z(x²+y²+z²)]/(2Σz²)，教学曲线值=523/R。',
      impact: '切换 R/L 会读取各眼描形数据。框弯只提供操作者选择尖边曲线的参考，不自动改变处方、PD、镜片前后表面或成品合格判断。只有二维数据的病例继续显示缺值。',
      errors: [{ mistake: '把镜片前表面曲率填进 F CRV', consequence: '把两个不同对象混为一个数据来源。', correction: '检查描形来源；无三维框数据时显示缺值。' }, { mistake: '看到相同框弯和尖边曲线就宣布装框合格', consequence: '未验证真实槽型、周长、局部接触和框架弹性。', correction: '将数值限定为教学拟合参考，保留实物适配检查。' }],
      sourceIds: ['frameCurve', 'engineering', 'fictional'], scope: '采用虚构球面框线及固定顶点的最小二乘近似，不适用于任意三维框形。', status: 'approximation', followups: ['tracing', 'sections', 'results'] },
    { id: 'presets', title: 'SIZ 初值与粗磨转向参数', summary: '四组尺寸预设与当前 SIZ 分开保存；按本版公开触发规则应用。Reverse 参数改变粗磨转向记录，不会改写镜片材料、处方或几何答案。',
      definition: '四组 SIZ 初值均为 0，范围 ±9.95 mm；普通塑料组包含高折射率塑料、聚碳酸酯、丙烯酸树脂与 Trivex。两种粗磨变向参数默认不执行。',
      principle: '载入、类别变化或编辑当前匹配预设时应用初值，步长为 0.05 mm。PNT与尼龙绳框不套用尖边初值。粗磨变向只展示动作与接触侧的变化，不预测轴位改善、碎屑、粗糙度或实际耗时。',
      impact: '编辑当前匹配银行会应用到当前未加工设置；载入或切换材料/框类别也按教学规则应用。已完成工件不会跟着变大变小。粗磨转向反映在方向、接触侧与记录，二维轮廓和定位不做无依据联动。',
      errors: [{ mistake: '把材料预设当作对所有镜架都正确的配合补偿', consequence: '自动带入了不合适的尺寸值。', correction: '核对当前 SIZ 与具体工件，实际装框须单独检查。' }, { mistake: '认为 Reverse 开启就能提高合格率', consequence: '把未经建模的加工物理效果当成已证明。', correction: '只解释参数方向，不预测温升、崩边或实际加工质量。' }],
      sourceIds: ['operatorParameters', 'layout', 'engineering'], scope: '菜单与状态可操作，SIZ 使用径向几何近似；不模拟传动、力、热、寿命或材料损伤。', status: 'documented', followups: ['size', 'materials', 'results'] },
    { id: 'practiceModes', title: '选择怎样练习', summary: '引导练习给出当前步骤；独立练习先看工单、自行设置，提交后复盘；自由探索可随时查看当前解释。三种模式使用同一台设备规则。',
      definition: '练习模式改变引导时机与开始方式，不改变工件、参数含义、加工条件或答案。',
      principle: '独立练习从固定设备默认值开始，不从病例正确 PD、高度或材料复制预填答案。工单、定义、原理与按键说明始终可读；当前答案相关的动态解释与图解在提交后开放。',
      impact: '引导只说明下一步的操作条件和原因，不替操作者描形、输入或确认。加工结果只依据实际操作与工件计算；帮助或图解不会偷偷执行按键。',
      errors: [{ mistake: '默认值出现了，就认为已设置为当前工单要求', consequence: '流程可能完成，定位或材料仍然错误。', correction: '逐项读取工单，并核对面板中实际采用的值和形式。' }, { mistake: '把独立练习当成职业资格认证', consequence: '把有限模型和可编辑练习记录当成能力认证。', correction: '将结果用于复习具体操作；真实培训和实物检验仍独立进行。' }],
      sourceIds: ['practice', 'engineering'], scope: '离线、预设规则的教学辅助；没有 AI 评测、身份认证、云端监考或实物能力认证。', status: 'approximation', followups: ['workOrder', 'workflow', 'reviewComparison', 'diagramLab'] },
    { id: 'workOrder', title: '读工单，再输入设备', summary: '先确定左右眼、参考点类型、单眼 PD、高度基准、镜片材料和框结构，再核对设备设置。读取要求与修改机器是两个动作。',
      definition: '工单记录本病例已有的镜框、处方与定位要求；面板记录操作者希望机器执行的条件。修改面板不更改工单。',
      principle: '左右单眼 PD 不必相等；同一个高度数字在 BT、CENTER 和 PD 形式下含义不同。双光子片顶线、渐进远用眼点与单光光学参考点也不能直接互换。',
      impact: '在独立练习中，固定默认值可能刚好等于某一项要求，也可能完全不同。应比较值和基准，而不是依赖出现次序或数字外观。材料与框结构分别选择，处方是加工前属性。',
      errors: [{ mistake: '总 PD 正确，就把它平均分给两眼', consequence: '非对称工单可能产生相反方向的单眼定位误差。', correction: '读取并输入各眼单眼 PD，再检查本眼结果。' }, { mistake: '将 BT 高度数字直接填入 CENTER', consequence: '相同数字对应不同定位位置。', correction: '先选正确输入形式；需要换算时查看高度图解及对应轮廓。' }],
      sourceIds: ['layout', 'bifocal', 'progressive', 'practice', 'engineering'], scope: '仅训练既有工单的读取、设置与定位关系；不诊断视力、不修改处方、不生成临床配镜方案。', status: 'approximation', followups: ['pd', 'height', 'materials', 'bifocal', 'progressive'] },
    { id: 'reviewComparison', title: '按真实加工记录复盘与对照', summary: '复盘读取已完成加工的快照；两次对照要求同病例、同一眼。先看哪些输入与材料历史变了，再解释结果差异。',
      definition: '成品快照包含当次设置、制块、眼别、工件身份和计算结果。当前面板后来改过的数值不应替换过去的输入。',
      principle: '一次对照若同时改了 PD、杯位和 SIZ，就不能把所有改善归因于其中一个。沿用旧片与领取新毛坯也不具有相同材料条件；已去掉的材料不能由改参数补回。',
      impact: '复盘分别解释流程与操作遵从、模型内的定位和几何、已计算截面及真实未验项目。只有模型确实支持时，才提示可继续减材；缺料时须新工件，证据不足则说明还不能判断。',
      errors: [{ mistake: '改好 PD 后继续磨，就期待旧定位错误自动消失', consequence: '新的目标可能落在已去除的材料内，无法恢复。', correction: '先检查目标与现存材料关系；不能把重新输入正确数值当成材料可恢复的证明。' }, { mistake: '两次结果不同，就认定唯一改动生效', consequence: '可能同时换了工件、制块、眼别或其他参数。', correction: '选择同病例同眼，查看全部输入及材料历史差异；多因素变化只作关联解释。' }],
      sourceIds: ['retouch', 'practice', 'engineering'], scope: '解释限定在已记录操作和公开模型内；无总分、AI 诊断、实物适配预测或不可篡改考试凭证。', status: 'approximation', followups: ['results', 'errors', 'retouch', 'coverage', 'diagramLab'] },
    { id: 'diagramLab', title: '试验台：比较参数与结果', summary: '从顶部“试验台”进入第二页，在副本中进行单变量或组合试验、参数扫描与 A/B 对照。试验不操作机器。',
      definition: '从设备取样并锁定基准，使用当时的镜框、工件、已贴杯位和材料历史；加工中取当前眼的冻结输入。单变量每次从基准开始，组合模式保留各项改动。可独立选择眼别、参考形式及框型／加工模式；改变条件会清除当前参数改动，可撤销。处方、病例要求与已完成加工保持原样。',
      principle: '水平偏心取决于 FPD 与单眼 PD；高度须声明参考边界；ACT／PAS／BF 的设备预期杯位和已贴实体杯位必须分开；DEP、WID、PNT 分别改变径向深度、轴向宽度和轴向位置。',
      impact: '图解给出基准、试验与差值；修改设备预期不会移动实体杯，也不会补回已去除材料。扫描只改变选中的数值参数，其他组合改动保持；截面扫描固定基准的同一截面。组合结果不能单独归因于一个参数。方案仅在本页保留，刷新前需导出 JSON／扫描 CSV；采用试验值仍须回工作台正常输入。',
      errors: [{ mistake: '在图解中调好了，就以为机器也已经更新', consequence: '实际加工仍使用原设备设置。', correction: '回工作台检查面板，手动完成设置。' }, { mistake: '扫描曲线水平，就认为扫描失败或所有量都不变', consequence: '可能只是选中的纵轴量与该参数无关，其他位置或覆盖仍在变化。', correction: '先看横纵轴名称、数值与单位。例：BT／CENTER 高度固定时改变 FPD，输入 y 不变而 x 改变；PD 下缘高度形式下 y 也可能变化。可选自动推荐纵轴，再查看全部采样数据。' }, { mistake: '局部截面或相邻采样点通过，就认定整圈、整个区间或实物合格', consequence: '遗漏其他角度、采样之间的变化和未建模条件。', correction: '检查整圈模型结果；扫描标记仅为相邻样本的状态变化区间，不是精确临界值或连续区间证明。' }],
      sourceIds: ['practice', 'layout', 'blocking', 'grooving', 'engineering'], scope: '只读教学试验；所有数值来自当前公开几何模型，不能用作实机参数推荐、加工质量或装框安全保证。', status: 'approximation', followups: ['pd', 'height', 'blocking', 'sections', 'groove'] },
    { id: 'autoPath', title: 'AUTO 怎样改变整圈路径', summary: 'AUTO 根据局部可行区间与周期平滑目标计算路径，并非每处都机械地取边厚中点。',
      definition: '输入是已声明的前后表面、整圈轮廓和当前槽宽／槽深。缺少表面时不能生成可信截面；没有可行区间时保持失败。',
      principle: '以局部中线为目标，同时惩罚相邻位置的轴向突变。沟槽区间同时考虑槽口与槽根表面；3 mm平滑长度和迭代方法属于公开教学选择。',
      formula: '最小化 Σw(z−中线)²＋L²Σ(相邻z差)²/ds；L=3 mm。PNT在求解后叠加。',
      impact: '曲率、偏心、轮廓和WID/DEP改变时，整圈路径及可行性可以改变；错误PNT仍能造成出边。单个B CRV参考值不能完整表示这条非球面路径。',
      errors: [{ mistake: 'AUT结束就认定尖边与实物框槽完全吻合', consequence: '把合成截面求解当成装配验收。', correction: '分别查看截面、独立框槽目标和模型外待验项目。' }],
      sourceIds: ['process', 'sections', 'grooving', 'engineering'], scope: '离散曲面路径模型，不计算机械进给、力、热或装框保持力。', status: 'approximation', followups: ['gui', 'groove', 'assembly', 'results'] },
    { id: 'materialRemoval', title: '去掉多少材料，能说明什么', summary: '由给定球面壳与圆毛坯计算投影轮廓之外的累计去料体积；另有明确密度时才换算质量。',
      definition: '体积单位mm³，密度g/cm³，质量g。PLA/HPL是加工类别，不是足以唯一确定密度的具体化学配方。',
      principle: '对局部厚度在区域内积分，原毛坯体积减去目标投影保留体积；数值积分差为估计，不是严格误差保证。',
      formula: 'V=∫(后表面−前表面)dA；m=ρV/1000。',
      impact: '改变轮廓、毛坯尺寸、偏心或独立表面会影响体积；仅改变声明密度影响质量，不改变轮廓、处方或加工时间。没有密度则质量未知。',
      errors: [{ mistake: '同一成品反复修边后，把累计去料再算成每次新增去料', consequence: '重复计算已不存在的材料。', correction: '辨认从原圆毛坯到当前投影的累计量；本模型不量化每次历史切削体积。' }],
      sourceIds: ['materialDensity', 'wheels', 'engineering'], scope: '不含尖边／沟槽／倒角切口、EX阶跃、旧片及凹轮廓体积；不预测切削力、温升、湿磨废料或破裂概率。', status: 'approximation', followups: ['materials', 'sections', 'results'] },
    { id: 'traceErrors', title: '描得的数据也可能与目标不同', summary: '外部描形教学条件只影响下一次取得的轮廓与双框FPD；病例真实目标、已贴杯和旧加工记录保持不变。',
      definition: '可声明x/y比例、转角和FPD偏差。比例与转角作用于轮廓，之后重新按boxing居中；FPD偏差独立输入。',
      principle: '描形、DATA SET和加工是三个状态步骤。改变获取条件不会回写已载入数据；机器也不会自动知道病例真实轮廓。',
      impact: '同样正确的PD和制块，在读入尺寸或方向有误的轮廓时仍可能加工出错误外形。复盘用独立目标比较两条完整轮廓，并显示距离区间。',
      errors: [{ mistake: '只改获取条件，没有重新描形和DATA SET，却期待当前轮廓立即变动', consequence: '混淆外部条件与当前加工数据。', correction: '重新取得数据并明确载入；观察待传入缓冲与当前轮廓的区别。' }],
      sourceIds: ['tracing', 'engineering'], scope: '比例0.95–1.05、转角±5°、FPD偏差±3mm均为合成教学域，不是机器精度、校准界限或真实误差分布。', status: 'approximation', followups: ['tracing', 'pd', 'assembly', 'results'] },
    { id: 'opticalResidual', title: '定位偏差与单光棱镜效应', summary: '对薄、近轴单光球柱镜，用已有处方与实际光心偏位估计棱镜基底向量，并单独列轴位旋转的方向功率差。',
      definition: '误差e=实际光心−目标点，以mm表示；球柱镜功率矩阵F以D表示。x向佩戴者右、y向上；处方轴位采用正面TABO约定。',
      principle: 'Prentice关系分别作用于两个主子午线，再旋转回统一坐标；有散光时不能简单把所有方向都乘球镜度数。',
      formula: 'P=F实际·e/10，单位Δ；轴位影响另看F实际−F目标。',
      impact: '相同偏心在不同处方和方向下可产生不同棱镜分量；纯轴位旋转可以在光心处棱镜为零，同时仍有方向功率差。处方本身不会被磨边修改。',
      errors: [{ mistake: '渐进配适点或双光子片顶线都当成单光光心代入', consequence: '缺少各区光学设计却得到伪精确结果。', correction: '本版这些类型保留定位判断，棱镜与完整光学质量标为未覆盖。' }],
      sourceIds: ['ophthalmicOptics', 'principalPrentice', 'engineering'], scope: '输入域不代表已验证精度；高光度或很低光度下 Prentice 近似的准确性也会下降。不含处方棱镜、双光／渐进各区、非球面离轴像差、镜眼距、佩戴倾角或视力预测；无临床合格阈值。', status: 'approximation', followups: ['pd', 'blocking', 'progressive', 'results'] },
    { id: 'assembly', title: '轮廓相同，还要检查哪些接合条件', summary: '成品检查分别比较完整外形、局部边型和显式输入的框槽／尼龙线尺寸；缺少尺寸就保留未知。',
      definition: '完整外形比较给双向边界距离区间、周长和面积差。可选框槽为根部对齐的三角截面，尼龙线为落在矩形槽底的刚性圆截面。',
      principle: '尖边与三角槽要同时容纳径向深度和轴向宽度／位置；尼龙线要比较槽宽、线径与声明的埋入要求。几何有空隙不等于具有可靠保持力。',
      impact: '同一二维外形，PNT或槽宽／槽深变化仍会改变局部接合余量。现存旧切口、截面截断或缺失输入可能使简化模型不可用。',
      errors: [{ mistake: '轮廓距离很小或沟槽宽度正确就宣布装配合格', consequence: '遗漏框槽、壁厚、张力、摩擦及材料条件。', correction: '逐层检查已提供的模型条件，并保留真实装配未验项。' }],
      sourceIds: ['engineering', 'grooving', 'sections'], scope: '局部合成刚体几何；用户容差不是制造标准。没有框槽弹性、压配力、应力、尼龙线张力、毛刺或完整三维接触验证。', status: 'approximation', followups: ['groove', 'gui', 'results', 'customOrders'] },
    { id: 'customOrders', title: '自定义工单与面板输入分开', summary: '工单先定义独立的框形、镜片、处方、毛坯与定位要求，再按正常流程描形、制块和输入设备。',
      definition: '可选已有连续样本框，或导入左右独立的闭合凸多边形。左右单眼PD、三种高度基准、毛坯中心偏移、独立表面和可选接合尺寸均保存为工单数据。',
      principle: '处方、表面和材料类别分别声明；表面缺失时不猜边厚。单光、双光、渐进保留不同定位参考。导入后真值冻结，面板改值不回写它。',
      impact: '自定义左右眼、毛坯偏心和处方可用于新的正常或错误练习。导入多边形保留原边界，不用显示专用平滑偷偷改变覆盖；已有样本仍保持连续曲线。',
      errors: [{ mistake: '把修改工单真值当成修正当前加工设置', consequence: '换了题目，不能说明原错误已解决。', correction: '建立新的工单练习，并在同一工单中比较输入与固定要求。' }],
      sourceIds: ['fictional', 'engineering', 'layout'], scope: 'LE9000-LAB-WORKORDER/schema1，最大96KiB，每眼3–256点凸多边形；拒绝凹形、自交与未知字段。导入域不是设备行程；不保证数据对应实物或处方设计。', status: 'approximation', followups: ['workOrder', 'traceErrors', 'opticalResidual', 'assembly'] },
    { id: 'limits', title: '面板范围与本版支持范围', summary: '输入范围不等于完整的物理加工能力；未建模的项目须另行判断。',
      definition: 'FPD／双眼 PD：30.00–99.50 mm，0.50 mm 步长；单眼 1/2PD：15.00–49.75 mm，0.25 mm；中心高度：−15.0–＋15.0 mm，0.1 mm；SIZ：−9.95–＋9.95 mm，0.05 mm。',
      principle: '单眼瞳距有独立的输入范围，步长为 0.25 mm，不能直接将双眼范围减半。',
      impact: '兼容配置 Type PC 不支持抛光。菜单入口的存在不代表相关的物理加工过程已完整建模。',
      errors: [{ mistake: '把所有列出的菜单都标成已完成', consequence: '掩盖仅有入口或未验证的行为。', correction: '按支持矩阵区分实现、测试、近似与未支持。' }], sourceIds: ['limits', 'panel', 'layout'], scope: '以随包 SUPPORT-MATRIX 与测试报告的实际记录为准。', status: 'documented', followups: ['size', 'height', 'results'] }
  ];

  // #endregion AUDIT:DATA-07
  // #region AUDIT:DATA-08 未驗證範圍與資料凍結
  /* @audit
   * 統一列出模型邊界，deepFreeze 防止執行中意外修改共用樣本。
   */
  const commonUnverified = ['真实三维尖边位置与框槽吻合', '真实沟槽截面和尼龙绳适配', '无框钻孔、连接与装配强度', '崩边、应力、抛光质量、夹持打滑', '真实光学质量及渐进通道性能'];
  // #region AUDIT:DATA-09 操作任务说明：先用途和步骤，再展开原理
  sources.sizeMaintenance={id:'sizeMaintenance',title:'',section:'',kind:'teaching'};
  sources.bevelMaintenance={id:'bevelMaintenance',title:'',section:'',kind:'teaching'};
  topics.push(
    {id:'sizeAdjustment',title:'Size adjustment：尺寸校正与粗磨余量',summary:'成品尺寸偏离预期时，先查输入与测量，再选对应分类校正。Finish 改最终尺寸，Rough 改留给精磨的余量。',
      definition:'SIZ 是当前工件的尺寸补偿；Size preset 是按材料／框类带入 SIZ 的起点；Finish size 是独立的成品尺寸维护补偿；Rough size 是粗磨后额外保留的精磨余量。不能把四项重复叠加来掩盖同一个误差。',
      procedure:['先核对工单、描形、SIZ 和分类，完成试加工，开罩、手扶松夹、取片。','在“尺寸校正与复测”选该次记录，填写测量或读取虚拟卡尺，再记录；读数为二维最大水平宽度。','MENU → Size adjustment → SELECT；↑／↓ 选 Finish 或 Rough、材质及边型，−／＋ 修改。ACR 属 PLA，TRX 属 PC；NYL／PNT 属 flat。','成品过大时检查是否应减小对应 Finish，过小时反向；教学例：目标 50.00、读数 50.30，误差 +0.30，维持 SIZ 后减少 Finish 0.30，再复测。真实装框接头缝隙不是这个宽度读数。','SELECT 或 MENU 保留返回；返回菜单后 MENU 两次回布局。本版领取新毛坯、制块装夹、重新试加工，再比较两次记录。'],
      principle:'尺寸校正应区分框口间隙与卡尺测得的宽度误差，不能把两者直接等同。增加粗磨余量会增加留给精磨的材料。',
      impact:'本版最终轮廓使用 SIZ＋对应 Finish；Rough 作用于粗磨终点，精磨仍回到相同最终目标。独立分类：PLA／PC／GLS／HPL × bevel／flat。校正值用于后续新加工，旧成品记录冻结；重启保留，重置练习／新病例重新初始化，保存练习 JSON 可恢复。',
      errors:[{mistake:'看到误差就把所有值归零',consequence:'零只是本模型起点，不是通用正确值。',correction:'判断测量来源、偏差方向和分类，改一个因素后复测。'},{mistake:'用 Rough 修正最终尺寸',consequence:'改变了中间余量，却没有改变最终目标。',correction:'先分清中间工序与成品偏差。'}],sourceIds:['sizeMaintenance','engineering'],scope:'虚拟卡尺来自成品模型，不是独立检测仪器。Finish ±2、Rough 0～2、步长 0.05 mm、初值 0 和基准余量 0.50 mm 都是教学约定；不证明实际装框合格。',status:'approximation',followups:['size','presets','retouch','bevelAdjustment']},
    {id:'bevelAdjustment',title:'Bevel adjustment：尖边位置校正',summary:'当试片加工出的尖边偏离指定位置时，检查尖边维护补偿。先检查薄处，再按偏差方向校正并试加工复测。',
      definition:'B CRV 控制尖边整圈走势；PNT 设置当前路径的前后位置；Bevel constant 纠正实际尖边相对指定位置的维护偏差。本版为一项跨材质、跨左右眼的尖边补偿，不作用于平边或沟槽。普通工单需要偏前／偏后的位置，不应一律强行居中。',
      procedure:['描形并加工球镜 0～+1.0 D 的试片，检查边缘较薄处的尖顶是否居中。','开罩、手扶松夹并取片，在“尖边校正与复测”选该次记录，测量前表面到尖顶的距离并记录。','目标偏差是实测位置减指定位置，居中偏差是实测位置减边厚中点。试片的薄处居中检查不能直接用于非居中的普通工单。','MENU → Bevel adjustment → SELECT；偏后需要向前修正时用 −，偏前需要向后修正时用 ＋。教学例：目标距前 1.50、实测 1.80，偏后 0.30，减少补偿后复测；不是一律调成零。','SELECT 或 MENU 保留返回，再 MENU 两次回布局。本版用新毛坯再加工，保持原 PNT／曲线，取片比较两次记录。'],
      principle:'先检查合适试片，再调整常数并重新试加工。合成曲面与自动路径的目标可能略偏离数学中点，两种偏差分别显示。',
      impact:'− 向前，＋ 向后；本版校正值用于下一次新加工，不改旧片、不移动杯、不改 PNT／B CRV／SIZ。改变维护值后不能把旧尖边直接当作新试片追加加工。重启保留；重置练习／新病例重新初始化；练习 JSON 包含该值。退出前可撤销本次维护编辑，退出后撤销按钮不可用。',
      errors:[{mistake:'为修正维护偏差，随意改 PNT 抵消',consequence:'混淆工单指定位置和维护补偿。',correction:'保持试片工艺一致，先查测量再修改对应维护值。'},{mistake:'把虚拟截面当作另一台真实测量仪',consequence:'同源计算不能独立验证实际机器。',correction:'用它学习读数与复测流程，真实设备仍需实物测量。'}],sourceIds:['bevelMaintenance','sections','engineering'],scope:'±2 mm 范围、0.05 mm 步长、初值 0、曲面与虚拟读数均为教学设置。缺料、旧切口或尖边不完整时不提供虚拟读数。',status:'approximation',followups:['gui','sections','sizeAdjustment']},
    {id:'processModes',title:'MODE：选择加工路径',summary:'AUT 自动加工；GUI 测量后等待人工检查截面；EX 用于指定结构的全宽双光片。可选模式取决于框类别与材料。',
      definition:'MTL／CEL 对应尖边，PNT 对应平边，NYL 还涉及沟槽。EX 是镜片结构对应的工艺，不等同于 BF 制块布局；引导练习／独立练习是教学方式，和 MODE 无关。',procedure:['按真实工件选择 LENS 和 FRAME。','用 MODE 选允许的加工路径；普通片不要仅因双光布局就选 EX。','GUI／EX 测量后会暂停，检查薄厚处及整圈截面，再 START 确认；暂停不表示按钮失灵。'],impact:'切换模式改变工序与人工确认点，不改变物理材料或患者要求。平边完成可能只是半框的中间工件。',sourceIds:['process','exLens','grooving'],scope:'FE-100 可选择非玻璃尖边／平边 POL 抛光；兼容型号 Type PC 不支持。模式组合由同一设备状态机检查。',status:'documented',followups:['gui','ex','nylor','materials']},
    {id:'parameters',title:'MENU 参数：用途、应用时机与保存',summary:'MENU 短按依次到菜单与参数交换页。参数页每个选项都有中文用途、条件和观察方法；它们不是当前患者答案。',
      definition:'↑／↓ 选项目，−／＋ 修改，MENU 回布局。None／Exec 通常表示不执行／执行，必须结合具体参数；All 和 PLA 也可能有材料例外。Ext. interface 在本离线配置固定 None。',procedure:['先读选中项下方的用途与生效条件，判断是否与当前任务有关。','只改需要的项目，再按所述触发方式读取数据或试加工。','核对当前设置及新加工记录，不用已完成的冻结记录判断新参数是否生效。'],impact:'本版重启保留操作参数和维护值，应用初始数值与显示形式；不会把当前片恢复成新毛坯。重置练习／换病例会重新初始化。跨会话保留完整练习，请成功写入软件练习存档，或导出练习文件；设备记忆只保留轮廓及规定布局字段。加工计数只统计本次练习，不是机台终身记录。',sourceIds:['operatorParameters','memory','initialDisplay'],scope:'参数可调范围、触发时机和真实物理效果的模拟边界分别在当前选项说明。',status:'documented',followups:['memory','presets','sizeAdjustment','appendProcessing']},
    {id:'appendProcessing',title:'追加倒角／开槽：先保留测量',summary:'想在原加工后追加倒角或开槽，必须在原加工开始前设置 To add safety bevel = Exec，保留所需测量。',
      definition:'该参数准备后续数据，不立即倒角；名称虽写 safety bevel，也关系补开槽。Measure in flat edge 控制普通平边前测量；Meas. after roughing 控制粗磨后复测，三者用途不同。',procedure:['原加工前设置 To add safety bevel = Exec，再完成原加工。','保持原杯、原眼、原轮廓等加工关系；不要把取片检查误解为可以移除杯体后任意继续。','按所需工序选择倒角／沟槽，再按 START 或符合条件的 RETOUCH 流程继续；补开槽不能同时改 SIZ，已有槽只能加深／加宽。','若缺少原测量或关系失效，本版拒绝追加；加工后才开 Exec 不能补回原数据。需要完整重试时明确领取新毛坯。'],impact:'All 粗磨后复测排除 GLS，PLA 仅含 PLA／HPL。完全不测量的平边条件下也不会凭复测选项产生测量。模型表示阶段和几何，不计算粗磨形变。',sourceIds:['operatorParameters','grooving','sfb','retouch'],scope:'实体材料不可恢复；加工完成不等于真实槽配合、毛刺及装框质量合格。',status:'documented',followups:['retouch','groove','sfb','parameters']},
    {id:'maintenance',title:'维护操作：试片、校正与砂轮修整',summary:'维护按用途分开：Size 校正尺寸、Bevel 校正尖边位置、AXIS 校正轴位、PD 校正定位、Wheel dressing 维护砂轮工作面。',
      definition:'MENU 选中项目时上方只显示预览；SELECT 进入操作。各校正项只影响新试片，冻结成品不随设置改变。',procedure:['先确认工单、材料、装夹与测量来源。','完成试加工、取片测量，按对应偏差修改常数，换新试片复测。','砂轮修整单独空载进行，完成后仍需试加工检查；不能用修整代替错误输入或校正。'],impact:'各页面提供就近说明、教材示范和结果记录。保存练习可重放维护事件，正在修整的存档恢复为停止状态。',sourceIds:['maintenanceCalibration','wheelMaintenance'],scope:'设备误差、补偿、患者目标独立；校正几何与修整时间有明确教学约定。',status:'approximation',followups:['sizeAdjustment','bevelAdjustment','axisAdjustment','pdAdjustment','wheelDressing']},
    {id:'axisAdjustment',title:'AXIS adjustment：轴位校正',summary:'成品轴位与指定角度不符，排除刻线、制块和装夹错误后，检查对应设备轴位常数。',
      definition:'PC（含 TRX）、GLS、PLA（含 HPL/ACR）各有 bevel／flat 两组常数。它不是修改处方轴位，也不会移动已粘好的杯体。',
      procedure:['按相同材料与加工方式加工散光试片，开罩扶片松夹并取出测量。','在维护复测区记录目标与实测轴位；轴位按 180° 周期比较。','MENU → AXIS adjustment → SELECT；↑／↓ 选择对应材料与边型。','目标 180°、实测 1° 时给原常数加 1.00；实测 179° 时减 1.00。−／＋ 调整，SELECT 保留，退出前可撤销。','MENU 两次回布局，领取新毛坯、重新制块装夹并加工；取片记录第二次测量，比较剩余偏差。'],
      impact:'常数进入加工快照，改变成品轴向几何及相关光学评估；旧成品、处方和装夹误差不被改写。',
      errors:[{mistake:'1° 减 180° 得到 −179°',consequence:'把跨周期的小误差误判为巨大偏差。',correction:'按 180° 周期计算本例 +1°。'},{mistake:'所有材质一起归零',consequence:'可能破坏其他组已正确的补偿。',correction:'只改对应组，并用新片复测；正确常数可能非零。'}],sourceIds:['maintenanceCalibration','engineering'],scope:'±5°、0.05° 步长与零点是教学约定；虚拟读数不能替代真实测量，±90° 的方向歧义须人工判断。Type PC 不包含抛光轴位校正；FE-100 另有 POL AXS const，需 □45 试片复测，不改处方轴位。',status:'approximation',followups:['blocking','maintenance','pdAdjustment']},
    {id:'pdAdjustment',title:'PD adjustment：定位常数与平磨倾角',summary:'用于校正设备定位偏差，不是替患者重新填写瞳距。这一页同时有 PD constant 和 Frame Tilt Angle(flat)。',
      definition:'增大瞳距常数会增大成品总瞳距。例如输入 66.0 mm、成品 65.5 mm，可将原常数增加 0.50 mm。平磨倾角用于模板描形无法取得框倾角的情况。',
      procedure:['先核对左右单眼 PD、FPD、制块与实际装夹；同一条件完成试片并取出测量。','分别记录左右单眼距，判断误差是否共同来自设备，不能将一个单眼读数直接当总距补偿。','MENU → PD adjustment → SELECT；↑／↓ 选择常数或平磨倾角，−／＋ 修改。','倾角范围 0～30°，步长 0.5°，出厂 5°；特殊镜框加工后恢复原值。','SELECT 保留，MENU 两次回布局。校正常数后用新试片复测，旧记录保持不变。'],
      impact:'患者目标保持，常数以总距补偿等分到左右眼；不对称单眼输入仍保留。平磨倾角只作用于 flat 类别，尖边不套用。',
      errors:[{mistake:'为使结果通过而修改患者 PD',consequence:'掩盖了设备或装夹偏差。',correction:'保持目标，排除输入与装夹问题后再校正。'},{mistake:'把单眼小 0.25 当总距小 0.25',consequence:'可能补偿不足或方向判断错误。',correction:'分别量两眼；本示范两眼各小 0.25，才对应总距 −0.50。'}],sourceIds:['maintenanceCalibration','engineering'],scope:'瞳距常数范围为 ±3 mm，步长 0.05 mm。总距等分与余弦投影采用教学近似，虚拟读数不能证明实物精度。',status:'approximation',followups:['pd','blocking','maintenance','axisAdjustment']},
    {id:'wheelDressing',title:'Wheel dressing：砂轮修整',summary:'砂轮工作面堵塞会延长加工时间并影响尺寸。修整是独立空载维护，不能通过修改患者参数代替。',
      definition:'进入后的 LCD 是实体按键说明页，没有方向光标或可调数值；直接使用 START、SFB、STOP、SELECT，RETOUCH 切换清洗喷嘴。网页中的「修整准备与手动动作」提供选工具、润湿、接触和撤棒。玻璃粗磨轮用橙色 WA80K；精磨轮和安全倒角轮用白色 WA320K。塑料粗磨轮禁止修整，开槽轮不需要修整；Type PC 不提供抛光轮流程；FE-100 使用浅蓝 WA4000 RH20，先浸泡十分钟，长度至少 5 cm，轻触并冲洗四至五轮，STOP 后等惯性停稳。',
      procedure:['取出镜片并张开夹具。MENU → Wheel dressing → SELECT；打开隔音罩并确认砂轮、修整棒，佩戴护目镜。抛光棒须提前浸泡 10 分钟，短于 5 cm 更换。','玻璃粗磨／精磨及抛光按 START；倒角轮按 SFB 伸出并启动，砂轮转动供水后润湿修整棒。','按 START 停水，双手持湿棒，以端面接触，勿用棱角，手指距端部 2～3 cm。玻璃粗磨／精磨稍加压力，倒角轮与抛光轮轻触，避免划伤。本版接触时间统一为教学计时 5 秒。','撤棒后 START 供水冲洗；玻璃粗磨／精磨重复数次，抛光重复四至五轮。RETOUCH 单独切换加工室清洗喷嘴，不执行镜片修边。','STOP 停水停转并收回已伸出的倒角轮；抛光轮仍可能惯性转动，此时禁止接触。停稳后 SELECT 返回，MENU 两次回布局；试加工检查尺寸与表面。'],
      impact:'转动、供水、湿棒、接触、冲洗和停止状态共用同一引擎；只有完成接触与冲洗才记录流程。维护开罩转动是专用例外，普通加工仍要求关罩。',
      errors:[{mistake:'进入菜单便认为已在修整',consequence:'混淆预览、准备和实际运行。',correction:'确认 START／SFB 后的旋转及供水状态。'},{mistake:'所有砂轮使用同一修整棒',consequence:'工具与工作面不匹配。',correction:'按轮型和 WA 编号核对，不能修整塑料粗磨轮。'}],sourceIds:['wheelMaintenance','engineering'],scope:'示意速度、接触计时和完成记录仅用于流程教学；不计算磨耗、锋利度、寿命或真实水流。不自动清零任何校正常数。',status:'approximation',followups:['maintenance','sizeAdjustment','safety']}

  );
  sources.maintenanceCalibration={id:'maintenanceCalibration',title:'',section:'',kind:'teaching'};
  sources.wheelMaintenance={id:'wheelMaintenance',title:'',section:'',kind:'teaching'};
  const procedures={
    tracing:['按对象选镜框／衬片／模板，再选描形眼别；衬片右片按 L、左片按 R。','描形完成后 DATA SET 才读入加工单元；单眼／模板没有测得双框 FPD，须人工核对。'],
    blocking:['先确认工单参考点与面板布局，再选择外部 ACT／PAS／BF 制块方法。','偏移输入表示制块误差，确认后改面板不会移动杯体；PC／EX 按要求用 lens cup。','开罩装片、手扶并 CHUCK 夹紧，手离开后再关罩。空夹具可合拢，但不等于已装片。'],
    gui:['↑／↓ 选择无光标／曲线／PNT 等当前可用项。','无光标时 −／＋ 巡览，SELECT 跳薄厚处；有参数光标时才调整该项。','先在参数页启用倾斜，用 SELECT 设置基准，再检查对侧及厚薄处。全宽双光启用倾斜后可使用球面曲线。','检查整圈后 START 继续；MENU 查看布局后需返回截面确认。'],
    sfb:['SFB 选择是否倒角；MENU → Groove & SFB 设置初值。','核对尖边／平边、R／FR 以及前后量，不能只看灯。','本版菜单初值保留供后续工序使用；测量后的 GUI 临时调整不覆盖初值。需要追加时先读“追加倒角／开槽”。'],
    memory:['MEM：选地址，START 存入（覆盖已有地址），长按 DATA SET 调出；Layout memory 控制布局恢复。','MENU 在布局长按 5 秒：保存初始显示形式，不保存 FPD／PD／高度／SIZ 的当前数值。','保存练习 JSON：包含练习事件、维护值及记录；恢复练习用于继续该练习，不是向真机发送数据。','重新启动面板需先取出工件，应用初始形式与数值预设；重置练习另会重新初始化，不能互相替代。'],
    retouch:['完成后先取片检查，保留杯体、眼别和轮廓关系。','成品过大时减小 SIZ，再按 RETOUCH；不能靠增大设置补回材料。','换眼、换轮廓或移除杯体等使条件失效时先检查原因；追加工序另需原测量。'],
    frameChanging:['先描新框并 DATA SET，随后启用 FC。','保留正确定位、制块，再用 PATTERN 单眼键描现有旧片；FC 中 DATA SET 不起作用。','比较旧片粗线与新框细线的完整覆盖，再装夹加工；不要改变 PD 来掩盖旧片缺料。']
  };
  for(const item of topics)if(procedures[item.id])item.procedure=procedures[item.id];
  topics.find(t=>t.id==='panel').errors[0]={mistake:'不看页面就把 SELECT 当作同一种操作',consequence:'布局中切换输入形式，菜单中进入项目，校正页中保留并返回，含义不同。',correction:'先看当前页面及光标，再读当前操作提示。'};
  topics.find(t=>t.id==='errors').scope='支持玻璃粗磨／精磨堵塞的教学场景和材料不足反馈，不模拟其他硬件故障或维修诊断。';
  topics.find(t=>t.id==='tracing').impact+=' 描形器校准在准备工位展开“标准件与复验”：安装 □45 标准框或 A 面朝夹具的标准模板，L＋R 进入、双眼开始，超 ±1 mm 核对标准件后确认，L/R 可取消。完成后重新描形，DATA SET → MENU 检查 Length；标准框 162.83±0.05 mm，模板 162.83±0.10 mm。统一比例补偿与标准件图形为教学模型，不替代实机校准。';
  topics.find(t=>t.id==='maintenance').impact+=' 日常检查、半眼杯与胶垫、取杯、换水滤网、收工及耗材按工作台下方“日常检查、附件与收工”核对。页面勾选仅为阅读自查，不操作硬件或存作维修凭证。';
  topics.find(t=>t.id==='coverage').impact+=' 测量确认缺料时，LCD 闪烁不足轮廓；按 STOP 返回后更换镜片或调整布局，不能强行继续。完全省略测量且无追加准备、开槽或倒角的平边流程例外，事后仍会报告缺料。直径超过 90 mm 的毛坯只可分析，不执行普通加工。';
  // #endregion AUDIT:DATA-09
  const data = { profile, sources, materials, lensTypes, fixtures, frames, lenses, cases, topics, commonUnverified };
  function deepFreeze(object) {
    Object.values(object).forEach((value) => { if (value && typeof value === 'object' && !Object.isFrozen(value)) deepFreeze(value); });
    return Object.freeze(object);
  }
  LAB.data = deepFreeze(data);
})(typeof globalThis !== 'undefined' ? globalThis : window);

// #endregion AUDIT:DATA-08

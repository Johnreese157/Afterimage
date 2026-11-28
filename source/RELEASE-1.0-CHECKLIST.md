# AFTERIMAGE / LE-9000 LAB 1.0 发布审查清单

> 当前正式版本：**1.0.0**（2026-10-31）。当前功能、协议与验收入口见 [正式版说明](RELEASE-1.0.0.md)。下文带历史日期、版本或哈希的阶段记录保留原值，不代表当前构建验收。

审查开始：2026-10-24。基线：`8981dc18`；回退分支：`backup/pre-1.0-audit-20261024`。本文件是本轮执行与验收依据，结果在检查完成后填写。版本更新不能代替问题修复或实际验证。

## 发布定位与判定

1.0 的目标是帮助学员熟悉 LE-9000SX 的面板、描形、定位制块、装夹、加工、检查和维护步骤。设备依据为 40341-P902K（2006-09）英文原厂手册，默认 PLB-2R，保留 Type PC 教学兼容。模型不代替实机训练、加工质量检测、处方判断或操作资格考核。

阻止发布：损坏/丢失存档、过期请求替换当前练习、错误安全或设备操作指令、翻译改变条件或物理意义、主要操作不可达、当前构建验证失败、包无法重建。允许明确列出的范围外能力：真实设备、未提供的日文原厂手册、独立母语审稿、真实目录权限持久性及未测试浏览器。无法通过有限测试证明所有代码和组合绝对无误；不把检查覆盖率描述成这种保证。

状态：`待核`、`通过`、`修复并验证`、`边界已说明`。每行必须关联实际证据；自动套件名称是证据入口，不表示完成了人工操作。

## 逐项检查

| 编号 | 检查与合格条件 | 状态 / 证据 |
|---|---|---|
| B01 | Git 无混入改动；创建可恢复的审查前分支 | 通过：8981dc18与backup/pre-1.0-audit-20261024；本轮起始工作树干净 |
| B02 | 运行模块登记完整、加载顺序正确、无重复活动控制器 | 通过：modules.py登记38模块；构建拒绝重复/缺失；application单活动控制器；静态、shell、lifecycle |
| B03 | 模块职责与状态所有权清楚；显示层不改加工事实 | 通过：ARCHITECTURE逐模块表及下文源码审查；diagram/assessment只读；ui-integration、diagrams |
| B04 | 源码语法、Python工具和Node运行环境可执行 | 通过：全部源码语法检查；21项Python工具测试（内含5项握手场景）；精确环境见execution记录 |
| B05 | 单文件可离线启动，无外部脚本或运行网络依赖 | 通过：真实Edge file://首载前断网，安全/CSP及外部资源断言；browser、security |
| B06 | 构建确定性、CSP、入口与维护版字节一致 | 通过：build.py候选字节及入口同步；package候选门禁；干净解包重建另见R05 |
| B07 | 检查结果绑定当前源码、断言和HTML，不接受旧证据 | 通过：execution绑定HTML、全部源码/测试及报告SHA；release工具拒绝过期、缺失、失败证据 |
| B08 | 打包排除临时配置；交付包可干净解压重建 | 通过：预先剪枝browser-profile目录；打包与安全解包负向测试；最终交付复验见R05 |
| B09 | 版本与存档schema/重放规则分开；历史记录不篡改 | 通过：显示1.0.0、入口0.7.0、schema1、replay21独立；历史编号保留日期身份 |
| S01 | 六秒启动、双击跳过、刷新后进入本地终端 | 通过：shell、power-cycle-browser；6秒动画/双击事件/刷新强制终端；人工双击未另测 |
| S02 | Hash、前进后退、覆盖层返回和焦点恢复一致 | 修复并验证：新练习延迟偏好写入不再夺回页面；shell41组含3项真实IDB竞态；workspace |
| S03 | 新建、重置、切换操作员、读取均处理未保存更改 | 通过：shell/save-system/async-state；取消、保存、放弃分支均保留原协议 |
| S04 | 保存以真实存储完成为准；保存中继续操作保持dirty | 通过：IDB事务/目录关闭并回读成功才确认；保存期间新修改保留dirty；shell/save-system |
| S05 | 多操作员、多存档、重命名、删除与继续上次存档 | 修复并验证：操作员创建/删除异步上下文；多Slot、重名、删除恢复、继续上次；shell41/save-system19 |
| S06 | 读取/导入过期取消；完整验证候选后才替换控制器 | 通过：request/sessionGeneration及候选完整校验；async-state、async-browser、shell |
| S07 | IndexedDB失败/容量/并发边界；目录能力如实显示 | 边界已说明：真实IDB及错误注入；目录权限/close用合同替身，未实测原生授权与长期权限 |
| S08 | 原JSON导入导出及旧重放规则兼容；运行态安全恢复 | 修复并验证：校准及惯性恢复配额；PLB规则20显式迁移、PC19/20直接恢复；save-system19 |
| S09 | 外部名称、JSON和工单经过验证/转义；不执行注入内容 | 通过：security、security-browser、workorder契约与畸形输入；标识不从显示名称生成路径 |
| S10 | 示范退出、页面离开、暂停与RAF生命周期无状态泄漏 | 通过：lifecycle、async-browser、demos-browser、render-efficiency；示范快照退出与动画暂停 |
| M01 | 手册身份、版本、页码与来源可核对 | 通过：40341-P902K/2006-09，168页；PDF哈希及9页原图见下文；非逐页重审声明 |
| M02 | FPD、水平PD、高度PD、BT、CENTER分义准确 | 修复并验证：PD高度与瞳距动态翻译混淆；4-14原页、manual-audit、locale、regression |
| M03 | ACT/PAS/BF制块、眼别与渐进/双光基准准确 | 通过：4-18～4-20原页；ACT/PAS/BF布局/实物杯分离；manual-audit、geometry-evidence |
| M04 | 框/模板/衬片/高弯描形装夹、入槽、收针与中止 | 通过：4-4～4-10；tracing25、tracing-browser18；机械投影仍为教学示意 |
| M05 | DATA SET/MEM与参数保留/重置时机符合手册 | 通过：DATA/MEM及参数重读；lcd-flow、menu-completion、manual-audit；三语旅程实际重读镜像 |
| M06 | 罩盖、持片、CHUCK、撤手的操作次序及联锁声明 | 通过：handling-order/handling-process；4-21后步骤，开罩风险未伪造成真机自动停机联锁 |
| M07 | 材料、框型、型号和抛光支持组合一致 | 通过：PLB2R/PC隔离、玻璃禁抛光/开槽；polishing、lcd-profile、manual-audit |
| M08 | AUT/GUI/EX与PNT/B CRV/TILT意义、单位和暂停时机 | 通过：4-25～4-49；TILT用毫米而非角度；lcd-processes、regression、demos-advanced |
| M09 | 开槽/安全倒角/柔和加工及追加加工前置条件 | 通过：SFB/槽/追加工序及SOFT条件；manual-audit、lcd-processes、rc-closure |
| M10 | 测量不足、最大毛坯、半眼夹具与未知机械边界 | 通过：尺寸不足警示/90mm门禁/半眼夹具；rc-closure、handling-order；未认证完整机械碰撞 |
| M11 | RETOUCH/FC/新毛坯不恢复已去除材料；历史冻结 | 通过：history冻结、旧切口和减材约束；regression、geometry-evidence、size/bevel-adjustment |
| M12 | STOP、继续、重启、加工中修改限制保持一致 | 修复并验证：堵塞超时不再指导START继续；menu-completion、power-cycle、guidance；普通STOP保留 |
| M13 | Size/Bevel/AXIS/PD/Groove/SFB校正含义与方向 | 通过：8-13～8-35；size/bevel/maintenance/polishing；轴位、PD等分与校准范围近似已说明 |
| M14 | 砂轮修整按轮型区分湿棒接触、时间、惯性与冲洗 | 修复并验证：惯性期间水箱清理禁止；polishing/maintenance；原页8-1～8-4；时间近似保留 |
| M15 | □45/标准模板校准、确认/取消与独立复验 | 修复并验证：8-35原图□45及按住L再按R/双眼开始；rc-closure、locale；内部F45枚举兼容 |
| M16 | 日常检查、附件、错误码资料与实际仿真范围一致 | 通过：日常/附件/故障范围与支持矩阵；guidance、menu-completion；不是所有硬件故障模拟 |
| M17 | 光学/体积/装配分析的假设、单位、不确定性完整 | 边界已说明：薄单光/近轴及合成球面、刚体装配、误差界；geometry-evidence；不作临床或实物认证 |
| M18 | 试验台副本隔离、扫描坐标/常量结果/无效样本表达 | 通过：diagrams24、diagrams-browser17；副本隔离/常量曲线/无效样本及同截面 |
| M19 | 示范共用引擎；35组示范无伪造完成状态 | 通过：35示范共用session；demos、demos-advanced及维护/抛光示范组；不靠改phase伪造完成 |
| L01 | 三语目录完整性、重复键冲突、动态片段与fallback | 修复并验证：4371唯一文案、451术语、26语境；最长完整短语优先；locale16/browser20 |
| L02 | 中文语法、术语及设备缩写；保留品牌/原机按键 | 通过：保留AFTERIMAGE/铭牌/原机缩写/用户数据；中文MiB分义及手册数码页码纠正 |
| L03 | 英文自然表达、术语/单位/否定/时机准确 | 修复并验证：高度PD/完整标题/格式ID、镜片指代与preset group；全量作者译文不被再次展开 |
| L04 | 日文行业术语、助词和操作语气；不误称官方译本 | 修复并验证：25项日文润色及后续关键动作；原厂行业词辅助核对；未做母语教师逐句终审 |
| L05 | 三语同一数值、条件、警示和模型边界无语义分叉 | 通过：145项数值差异候选逐项核对；否定/材料限制/校准方向/超时/镜像跨语同步；非厂商认证 |
| L06 | 用户内容、JSON字段与设备标记不被翻译修改 | 通过：locale-ui豁免用户内容、格式字段、品牌/原机标记；locale/browser与security |
| L07 | 动态错误、SVG、图例、ARIA与菜单随语言一致更新 | 通过：locale-browser20；动态错误、菜单、SVG/ARIA更新及缺译检测 |
| L08 | 语言切换不重置练习、读写状态或原机字体/图标 | 通过：三语切换设备payload不变；workspace、locale、visual-layout；未改原机键帽字体 |
| U01 | 主工位只展示当前必需内容；工具一键覆盖原页面 | 通过：workspace16及release-journey5；19辅助入口覆盖原场景，不推动LCD或派发设备事件 |
| U02 | 四工位、全部工具和教学入口可达，无孤立旧控件 | 通过：四工位、19辅助页面实际指针进入；workspace/release-journey；非仅查询隐藏节点 |
| U03 | 桌面/窄屏三语无横向溢出、裁切或重叠 | 通过：visual-layout10、themes18、workorder/panel/learning-layout；见测试视口，不宣称所有设备 |
| U04 | 原机LCD/按键/铭牌保持比例、字体和手册标签 | 通过：LCD比例640×360、MENU等原机键帽、铭牌；visual-layout、lcd系列及repair-style |
| U05 | 图形与动画同源；观察/放大/切站不改变设备状态 | 通过：投影来自状态/冻结快照；切站/放大/读工具不改payload；handling、tracing、render-projections |
| U06 | 覆盖层内滚动、键盘、Escape、焦点与返回位置 | 通过：workspace/learning-layout/workflow-sticky；覆盖层焦点、Escape、滚动与返回 |
| U07 | 状态、错误、停止入口及GUI确认在需要时可见 | 通过：可见START/STOP/GUI确认；release-journey信任指针暂停再继续；handling-process |
| U08 | 三种配色对比度、字体一致性、缩放与减少动态偏好 | 边界已说明：三主题对比度、字体、减少动态与模拟视口通过；浏览器工具栏实际缩放未测 |
| U09 | 无结果/加载失败/未提交/不支持状态可理解可恢复 | 修复并验证：未提交所选run读数禁止；存储失败/加载过期/空结果在各维护套件测试 |
| U10 | 新学员能找到工单、当前步骤、原因、示范与实操入口 | 通过：工单/步骤/教材/示范可达；README补镜像区别；学员完成时间及迁移效果未实证 |
| U11 | 完整右眼/左眼操作、检查、保存、重载有实际覆盖 | 通过：三语左右眼可见操作及定位/轮廓/已建模判定；会话往返；shell另测真实多Slot写入重载 |
| U12 | 独立练习隐藏答案；提交后显示冻结结果及复盘 | 修复并验证：尺寸/尖边/维护按所选run提交门禁；ui-integration12、maintenance-browser12 |
| R01 | 全部维护套件重跑且通过；新增回归保留有效断言 | 通过：最终全部64个发布检查门通过（25逻辑+38浏览器+1静态）；组数与子断言见TEST-RESULTS |
| R02 | 实际截图审阅；测试没有只截主页面冒充目标面板 | 通过：最终三语旅程、桌面/窄屏、实际目标覆盖层截图人工核对；各JSON绑定当前HTML |
| R03 | 当前文档链接、数字、版本、入口和支持矩阵一致 | 通过：当前版本文档与两份维护镜像同步；历史数据标明时点；入口保留旧名避免存储来源变更 |
| R04 | 1.0发布说明列修复、验收、未验证环境和模型限制 | 通过：RELEASE-1.0列修复、实际环境、原厂/模型/母语/学员效果边界 |
| R05 | 正式包哈希、解包重建证据、Git提交和回退路径 | 独立交付记录：包后HANDOFF-VALIDATION.json必须passed=true且匹配ZIP哈希，含字节重建与12命令；Git提交见仓库历史，回退分支见B01 |

## 修复台账

修复项目见 RELEASE-1.0.md 的问题表，根因、文件与回归在下列分项记录中列出。该表涵盖存档恢复配额、3类异步完成、维护惯性、未提交读数、超时指导、校准框/按键、动态翻译及完整旅程判定。

## 教学目标验收

按可执行任务核对：读懂工单 → 选描形来源并采集 → 调入数据并输入布局 → 制块与装夹 → 选择材料/模式并加工 → 检查冻结成品 → 保存/恢复 → 借助教材解释结果。软件是否具备这些路径可以实际测试；学员学习速度、知识迁移和真实设备熟练度需要真实学员试用，不能由代码审查替代。

## 最终构建证据

发布HTML SHA-256：`ff52515b82d99de6b4cb9636cbec8304ee016a1ed0e780c47f930d105db4644c`；2,860,990字节。当前验收64/64门通过；不是64个功能或所有输入组合的证明。精确命令、断言组、源码哈希和环境保存在TEST-RESULTS.md及各execution.json。

R05的权威记录放在交付ZIP外：source/deliverables/HANDOFF-VALIDATION.json、package-size.json及RELEASE-1.0-IDENTITY.json。包不能在自身内容中记录自身最终哈希；若外部记录缺失或passed不是true，不得把R05视为通过。初轮旧字节比较回归的失败与中间记录保存在tmp/release-1.0-earlier-evidence；最终回归使用真实归档模块做行为对照，保留其他路径一致性断言。

补充呈现层与工具审阅：主流程核对app的路由/恢复/独立练习显示，workspace的原节点迁移/覆盖层/焦点与滚动，lcd、handling-view、maintenance-view、polishing-study、tracing-view、diagrams的只读投影和循环生命周期，shell.html/styles.css的显示与原机豁免；构建、模块登记、current_facts、verification、package、handoff及测试工具的候选字节、来源绑定与解包边界。结合下文领域/存储/语言审阅，38个运行模块均有职责和验证登记；大文件采取风险路径审查，不声称逐行数学证明。

## 分项审查原始记录

以下记录写于最终全量验收之前；其中“待主流程验证”、旧候选哈希与定向组数保留当时事实。是否通过以本清单上方及最终TEST-RESULTS为准，不能把定向测试当作全量测试。

### 1.0 发布前：原手册与设备／教学逻辑审查

审查日期：2026-10-24。开始基线：`8981dc18`；回退分支由主线程建立为 `backup/pre-1.0-audit-20261024`。本记录仅覆盖设备与教学分工；最终构建、浏览器全量验证、存档迁移及提交状态由主线程汇总。

#### 证据与方法

- 原始资料：`C:/Users/USER/Downloads/LE9000SX-OME-K.pdf`，168 页，SHA-256 `a52a8b4c1fba1142d6cdc6d278238876080e489ef5e545c523ee07f791e2aff7`。
- 本轮重新读取原 PDF，输出 `tmp/release-manual-extracted.txt`；不是只采信旧的 MANUAL-AUDIT 文档。
- 新渲染并实际查看 PDF 页 48、49、52、54、115、117、128、148、149，输出 `tmp/release-manual-pages/page-N.png`。其中 PDF 148 页直接证实标准框为 **□45**，抽取文字的 F45 为字形识别错误。PDF 115、117、128 页用于核实修整动作、按键和补偿方向。
- PDF 文本存在嵌入字体符号丢失／误识，因此本轮没有拿抽取结果中失真的按键图标推断操作。以下页码同时区分印刷页与 PDF 页。
- 相关源码约 24 个模块、七千行量级。小型领域模块逐段阅读；`engine.js`、`machining.js`、`data.js`以入口守卫、加工快照、追加工序、几何有效性和与手册有关的教学路径为重点。**不是每一行、每一种输入组合都已独立证明无误。**

#### 确认问题与修复

|级别|问题与证据|处理|验证|
|---|---|---|---|
|P1|抛光轮 STOP 后 `coasting=1.5` 时，`TANK_CLEAN` 仍将水箱周期从 70 清到 0；同一状态的重启、退出和接触已被禁止。手册 8-3 要求等待抛光轮停稳；水箱操作不应表现为运转期间可确认完成。|`service.js` 增加惯性停转守卫；`maintenance-study.js` 同步禁用运行／惯性中的清理按钮。保留既有警告，不更改实际加工算法。|实际事件序列复现后修复；`polishing.cjs` 既有惯性组新增运行中、惯性中、停稳后三阶段断言，证明计数和累计保持一致。源码探针通过。|
|P1|维护测量面板只看当前眼的 `answersHidden`；当前眼已提交时，可选择另一个未提交 run 并读取目标／虚拟测量，历史对照也缺少逐 run 过滤。`MAINT_MEASURE` 领域层已有正确逐 run 门禁，泄露发生在显示／读取层。|按所选 `runId` 的提交状态显示目标、禁用读取／记录并清空残留读数；动作再次检查 run；历史对照只显示已提交记录。没有改变重放领域规则。|源模块 DOM adapter 通过；`maintenance-browser.cjs` 新增独立浏览器组，测试未提交隐藏、已提交可读、随后提交解锁与当前整体隐藏。最终真实浏览器运行待主线程。|
|P2|堵塞超时把 phase 置 stopped 且 `START` 被领域层禁止；`practice.guide` 与 `guidance.current` 却仍可能提示按 START 继续，形成教学与功能矛盾。手册 8-1／PDF 114 描述堵塞导致超时停止并需修整。|增加超时优先提示：这是教学堵塞场景，先在维护提醒中结束未完成试片，取片修整，再用新毛坯检查；普通 STOP 的继续路径保持。|`menu-completion.cjs` 既有超时组新增指导内容、只读性和普通暂停分支断言；源码探针通过。三条新增中文已交翻译分工并同步英日。|
|P2|校准标准框显示 F45，原 PDF 148／印刷8-35 实际为 □45。|六处用户显示改为 □45：校准消息／状态、工位说明／选项、教材、支持矩阵；英日词库同步。内部 `fixture:'F45'` 与选项 value 保留，旧文件格式不变。|源码安装事件断言显示□45、内部仍F45；`rc-closure.cjs` 和 `guidance-browser.cjs` 加／改相关断言。|

规则影响：只有 TANK_CLEAN 惯性守卫改变可重放事件含义，已与存档分工协调采用 replay 21，旧 20 需显式迁移；PC 规则19兼容由存档分工负责。本人未修改 `identity.py` 或 `session.js`，也未对其最终结果作独立完成声明。

#### 逐模块覆盖记录

|模块|本轮核对内容|原手册依据／判定|
|---|---|---|
|`engine.js`|PD／BT／CENTER 转换，ACT/PAS/BF 独立杯位，模式材料组合，开罩／装夹入口，冻结快照，GUI/EX 人工确认，追加槽/SFB与修边条件，SOFT与再测量。|4-14～4-20／PDF48～54；4-21～4-49／55～83；4-53～4-61／87～95；5-3～5-6／103～106。本轮重点路径未发现新的已证实领域错误。运行中开罩继续运转并警告，未错误模拟为自动停机。|
|`tracing.js`|FRAME／DUMMY／PATTERN、单双眼、机械安装过程、采集完成才可 DATA SET、来源不能测FPD时的提示。|4-4～4-10／PDF38～44。动画时长与机械示意明确为教学近似；未把模板／衬片当作双框距测量。|
|`tracer-calibration.js`|校准件、L按住再按R入口、中间双眼键启动、超±1mm确认与取消、完成后重新描形和Length复验。|8-35～8-36／PDF148～149。□45显示已修；标准框162.83±0.05mm、模板162.83±0.10mm与原页一致。内部F45枚举保留。|
|`curves.js`|连续样本采样、弦误差界、边界不确定性与凸轮廓范围。|工程教学数学，不属于原厂公开算法。代码中的数值误差界不能解释为实机精度认证；本轮不改求解。|
|`machining.js`|显式球面／EX台阶、AUTO约束路径、PNT/TILT、槽深槽宽与槽壁、倒角裁切、旧切口保留／超支持域处理。|原厂流程参照4-25～4-49／PDF59～83；球面壳、平面切口和AUTO平滑求解是已声明的教学模型。存在连续加工认证=false与实物装配未验证标识。未用几何通过冒称真实质量通过。|
|`maintenance.js`|六组普通轴位、总PD补偿、平磨倾角、测量冻结、修整工具与动作顺序、惯性守卫。|4-59／PDF93；8-1～8-4／114～117；8-16～8-19／129～132。+1°／−1°轴位示例、PD65.5→66加0.5方向一致；两眼平分补偿注明教学约定。|
|`polishing.js`|PLB-2R与PC配置隔离、GLS禁抛光、材料银行、抛光校准项目与限值、独立设备偏差、冻结读数、标准试片。|4-56／PDF90，8-3／116，8-20～8-25／133～138。数值接触覆盖不等于光泽预测；未确认的 PC differential 保持只读且注明待核。|
|`secondary-calibration.js`|开槽位置／深度、前后倒角及轴位独立补偿与冻结试片读数。|8-26～8-35／PDF139～148。方向按原页操作描述；±1mm、0.05mm步长标明教学域，不冒充设备规格。|
|`size-adjustment.js`|Finish与Rough独立，材料／边型银行，最终尺寸和粗磨余量分开，冻结卡尺／缺料不提供完整名义读数。|8-13、8-18／PDF126、131；4-14／48。宽度测量与真实框接头缝隙区分，径向近似公开。|
|`bevel-adjustment.js`|−向前／+向后、低度SPH试片、薄处检查、目标偏差与居中偏差区分、不能以旧片恢复材料。|8-14～8-15／PDF127～128。PDF128实际图像核对了按键和方向。|
|`service.js`|材料计数、70／2000提醒、清理确认、故障注入、超时退出与部分工件。|5-1／PDF101、5-6／106、8-1／114。**TRX计入Plastic是手册5-1脚注原意**，不能因其加工银行使用PC就改成PC计数。已修惯性清理缺口。|
|`practice.js`|当前步骤、冻结加工复盘、历史不完整说明、修复可行性保守推断、同工件后续切口、单参数归因限制。|操作依据同engine；因果归因和剩料推断属公开教学模型。已修超时误提示START；比较结果不作为实物合格证。|
|`assessment.js`|薄单光Prentice／柱镜矩阵范围、镜像坐标、缺资料不评估、装配槽／圆线刚体模型、fullyVerified=false、加工能力与物理质量边界。|手册只支持操作与名义尺寸依据，不提供本模型的临床验收认证。本轮审查数学接口／限制声明；未作医疗验收或真实镜片光学校准。|
|`workorders.js`|96KiB输入域、有限数值、凸轮廓与中心、处方和表面独立、球面正厚度、用户声明装配条件、导入／导出契约。|教学工单数据格式，不是原机协议或真实处方设计。没有为本轮显示修订更改JSON字段。|
|`data.js`|关键来源索引、布局／制块／BF、EX／NYL／SFB／SOFT、维护教材与示例数值、虚构病例／合成表面范围声明。|4-14～4-61、5-1～5-9、8-1～8-36所涉片段抽查；□45校准教材修订。未宣称51个主题每句已做独立语言或科学证明，英日自然度由翻译分工负责。|
|`guidance.js`|24参数说明、菜单与活动页面路由、启动初值与当前值区分、追加测量、维护动作、超时当前指导。|5-1～5-9／PDF101～109及相关加工／维护章节。已修超时优先指导，其余关键模式条件与原页一致。|
|`demos.js`|描形→DATA SET区分、非对称单眼PD示例、检查点与真实事件。|4-4～4-14／PDF38～48。没有把示范当作原工单加工或自动保存。|
|`demos-advanced.js`|高度基准、ACT/PAS、缺料、GUI确认、槽壁、修边、MEM／MENU、SOFT、护罩、EX、SFB、尺寸／尖边复测步骤。|4-14～4-61、5-7～5-9、8-13～8-15。重点读取操作／完成条件及解释；教学输入、合成几何、快进均有边界。|
|`maintenance-demos.js`|轴位／PD及次级校准均使用两块新试片、记录冻结测量，修整重复循环、倾角恢复5°。|8-1～8-4、8-16～8-19、8-27～8-35；4-59。PD对称总误差是假设明确的教学例，不从一眼测量推断两眼。|
|`polishing-demos.js`|四类校准与抛光修整，浸泡10分钟确认、工具≥5cm、四轮冲洗、STOP后1.5秒教学惯性。|8-3、8-20～8-25／PDF116、133～138。5秒与1.5秒注明教学时序，未声称为原机工时。|
|`demo-player.js`|经session操作、步骤事务失败回到已验证状态、帧投影与正式事件分离、人工确认关卡、接手检查点。|软件契约检查；动画时长不等于设备生产时长。未引入第二套活动设备状态。|
|`maintenance-study.js`／相关显示入口|实测值选择、提交后的答案可见性、维护按钮、原手册标准框标签。|显示与领域边界交叉检查；修复所选run读取、history过滤和惯性按钮。|

#### 已实际运行与尚未运行

已运行：

1. 原 PDF 重新提取、页数与SHA-256核验、上述九页新渲染与人工视觉核对。
2. `node --check`：变更的维护UI、练习指导、抛光／维护浏览器／菜单专用测试，均通过语法检查。
3. `node tmp/manual-audit-probe.cjs`：**4/4** 定向检查通过。该脚本以现有发布版载入基础模块，再加载本轮变更源模块，运行实际事件序列与维护DOM adapter；不写正式全量验证报告，也不是新发布版的构建测试。
4. 测试源已补：`polishing.cjs`、`menu-completion.cjs`、`rc-closure.cjs` 既有组追加断言；`maintenance-browser.cjs` 从11组增为12组；维护现行版本断言20→21、支持矩阵□45断言同步。完整测试计数需主线程最终运行核验。

边界：

- 本分工没有构建、发布、打包、提交，也没有运行最终浏览器全套；维护新增真实DOM浏览器组仍需最终构建后执行。
- 未测试真实LE-9000SX设备、控制板、光学测量、磨轮或临床镜片；所有模拟器通过项都不证明实际配镜安全、表面质量或装框强度。
- 本轮未扩大凸轮廓／球面模型支持范围，也未把未验证PC differential变成可操作校准。
- 追加核验：初始 `first-night` 的原始左右框形并非完全镜像。默认 Mirror=R 时，实际事件序列证明右眼 `knownChecksPassed=true`、轮廓偏差0；左眼定位误差0但轮廓偏差0.660792mm、已建模检查不通过。这来自已声明的镜像加工模型与独立原形对照，不是PD／BT设置错误。左眼加工前，在参数9将Mirror改L并短按DATA SET重读，实际两眼完成记录均通过且右眼冻结记录不变；主线程将以可见操作强化发布旅程断言。MIRROR参数说明增加非完全镜像轮廓的核对和重读提醒，未修改病例／存档指纹，也未放宽0.10mm教学容差。
- 工作树并行修改期间 `git diff --check` 提示多处CRLF新增行被视作 trailing whitespace；已告知主线程统一最终换行策略。本记录不把该检查列为通过。


### 1.0 infrastructure, persistence and replay audit

Audit baseline: Git `8981dc18`; final targeted race verification used release SHA-256 `47abee34381533a7e7f28fb628c75039f9c20bdf5523805720e554a569ce9b67`. This is a source and targeted regression audit, not a claim that all browsers or native folder authorization were tested. No Git commit, release build, package creation or full verification was performed by this auditor; the coordinating agent owns those actions.

#### Source coverage

Read all of `src/app-shell.js`, `src/storage.js`, `src/save-manager.js`, `src/session.js` and `src/locale-ui.js`; cross-checked application serialization/replacement APIs and routing in `src/app.js`, service/calibration recovery paths, save-system tests, shell/async browser tests and the browser launcher. No repository AGENTS.md was found. Existing model labels, keycap typography and device display geometry were not changed.

#### Findings and repairs

##### I-01 — A saved practice could exhaust the capacity required to restore safely

**Actual pre-fix reproduction:** a running tracer calibration accepted operations up to 5,000 events. `session.export()` then produced a 175,364-byte valid-looking file, but importing that same file threw `EVENT_LIMIT` when recovery appended `TC_CANCEL`. The previous reservation handled processing STOP and tracing, but omitted calibration cancellation and polishing-wheel inertia completion.

**Repair:** `session.recoverable()` now reserves the calibration cancellation, polishing STOP plus one compacted inertia-completion tick, or the completion tick for an already-coasting wheel. It applies the existing event and replay-work limits before accepting another operation; export/import remains the sole practice contract. No second state model or schema change was introduced.

**Regression:** two new save-system groups exercise the maximum accepted boundary, rejected additional operations leaving the export unchanged, and successful restore at exactly 5,000 events for active calibration, a spinning polishing wheel and a wheel already coasting.

##### I-02 — Rule-changing safety fix required explicit PLB replay migration

The domain audit found that `TANK_CLEAN` could clear the tank counter while the polishing wheel was coasting. The service guard repair changes replay semantics, so pretending that all rule-20 files replay identically would be incorrect.

**Repair:** replay rule 21 is coordinated with project identity. Rule-20 PLB-2R files require explicit confirmation and are restored as recomputed copies; warning text describes the possible maintenance-counter and downstream-message changes. Rule-19 and rule-20 Type PC files remain directly compatible because that profile has no polishing-wheel inertia. Schema remains 1. Rule-20 calibration events are not incorrectly rejected as pre-calibration events. Migration metadata accepts source rule 20 and survives a subsequent current-rule round-trip.

**Regression:** one new save-system group checks consent rejection, explicit PLB copy migration, unchanged original JSON, calibration-event acceptance, migration provenance round-trip and unchanged Type PC compatibility. The existing `app.js` preparation interface was checked: it distinguishes historical migration provenance from a newly required migration when a current-rule copy is subsequently loaded.

##### I-03 — Delayed profile creation or deletion could target a newer UI context

**Actual pre-fix reproduction:** real offline Edge and real IndexedDB transactions were used. Only the transaction-completion notification was deliberately held. While a create was pending, the user selected another operator; completing the old create opened a stale unsaved-practice dialog. While a delete was pending, the user selected another operator; completing the old delete cleared the newer `operatorId` to null and incremented its practice generation.

**Repair:** `app-shell.js` captures the originating save manager, context and operator. A completed deletion detaches only that still-current identity. A completed creation switches only if its original backend, context and practice generation still match. The record operation itself remains committed; a stale callback may refresh the inventory, but cannot replace the newer practice or ask a stale replacement question.

**Regression:** `tests/shell-profile-race-browser.cjs` contributes two checks to the existing `--shell` suite. Both failed against the pre-fix release and passed against the rebuilt release above. The test intentionally exercises true IndexedDB storage while controlling asynchronous completion; it does not replace the application controller or save manager.

##### I-05 — A delayed preference write could undo the user's newer navigation

**Actual reproduction:** start a new practice while holding the IndexedDB `last-operator` completion, then use the visible return link to enter Local Terminal. Completing the preference write redirected the user back to the workbench. The practice data was not lost, but the pending callback overrode an intentional later navigation.

**Repair:** navigate into the newly created practice synchronously with its creation, before awaiting storage of the operator preference. The completion no longer performs navigation. A third check in the same shell race module reproduced the old redirect and passed after repair: the user-selected terminal route remains after completion, with identical practice data.

##### I-04 — Browser verification raced Chromium's connection-file publication

The supplied prior failure was Windows `EBUSY` while reading `DevToolsActivePort`. Source inspection confirmed both initial launch and restart checked existence once and immediately read/fetched, although the file contents and page target can still be unpublished.

**Repair:** `tests/browser-handshake.cjs` performs bounded endpoint discovery: transient missing/busy/denied reads, incomplete ports, connection refusal, partial endpoint JSON and absent page targets retry within one deadline. Accepted targets must be a page on the published loopback port. Fatal filesystem errors and exited browser processes fail immediately. Application navigation, CDP assertions and application exceptions remain outside this retry and still fail normally.

**Regression:** deterministic 5-case Node helper checks cover successful eventual publication, HTTP/JSON readiness, permanent failure timeout, immediate fatal failures, and wrong-port target rejection. `tests/test_browser_handshake.py` adds one test to the existing Python tooling suite and invokes all five cases.

#### Executed verification

- `node tests/browser-handshake-test.cjs`: 5/5.
- `python -m unittest tests/test_browser_handshake.py`: 1/1, running the five Node cases.
- `node tests/save-system.cjs`: 19/19 against the coordinator's rebuilt rule-21 release; prior groups retained, three substantive groups added.
- Isolated actual offline Edge profile-race runner: all three failures reproduced before their repairs; final combined run passed 3/3 against release SHA-256 `47abee34381533a7e7f28fb628c75039f9c20bdf5523805720e554a569ce9b67`. Three checks are integrated into `--shell`, bringing that suite to 41 groups; no separate browser flag was added.
- Two initial sandboxed diagnostic launches failed at `CDP timeout Page.enable` before application navigation. Running the same isolated browser test with the approved browser-launch environment reached the application and reproduced the defects. Those startup failures were not silently classified as passing application tests.

The full `--shell`, browser-restart suite and final all-gates run remain the coordinating agent's final verification responsibility. Only the targeted executions above are claimed here.

#### Verified architectural invariants and limits

- The controller remains in `app.js`; Save Manager stores metadata plus authoritative serialized practice text. It does not mutate machining internals.
- Storage success is acknowledged only after IndexedDB transaction completion or folder stream close followed by readback. JSON download initiation does not clear dirty state. Saving an earlier revision cannot clear changes made since capture.
- Session validation rejects unknown fields/events, unsupported identities and versions, non-finite/out-of-range values and oversized/deep input. Existing bounds remain: 1 MiB practice text, depth 12, 5,000 events, 20,000 replay-work units and 32 completed runs.
- Candidate import fully validates before controller replacement; generation/request checks protect asynchronous practice imports and loads. Restored running operations stop/cancel rather than silently resuming machinery.
- Browser slot write/backup and profile existence checks share a transaction. Slot revision checks and profile compare-and-swap reject stale writes; folder operations use same-origin Web Locks and backups before replacement.
- Folder paths come from validated generated IDs. Display names are escaped/text-rendered, not used as filesystem paths. Existing JSON import/export is retained.
- Boot performs capability checks without automatic folder authorization. Unavailable or unconfigured storage is not presented as ready. Application routing uses the existing single controller and cold launch enters Local Terminal instead of replaying a retained workbench hash.
- Locale UI operates on display text and preserves user content/format fields; no algorithm/serialization keys were translated by this patch.

Additional async assessment: profile rename samples its manager and operator arguments before its storage await; its later action is inventory refresh rather than controller replacement. Native modal dialogs prevent ordinary same-document operator/backend changes while the confirmation is open. Export may legitimately finish its already-authorized snapshot download after navigation and does not mutate the controller. Slot rename/delete callbacks compare the current Slot ID, not a global backend generation; a contrived switch to a separately cloned backend containing the identical Slot ID is not covered by the targeted tests. No ordinary user reproduction of that cross-backend scenario was established here, and this audit does not claim universal asynchronous safety.

**Residual platform boundaries:** native File System Access folder-picker authorization was not exercised in this audit; its path/permission/close-failure behavior is covered by contract doubles. IndexedDB persistence and file-origin identity remain browser/profile/startup-path dependent. Clearing browser storage or changing browser/profile may make that backend's saves unavailable. Web Locks coordinate same-origin browser contexts, not arbitrary external editors or other origins. Folder backup-plus-save is not a multi-file filesystem transaction. No Windows executable was built or tested. These limits must remain explicit in release claims.


### 1.0 三语呈现与术语审查

审查日期：2026-10-24。基线：`8981dc18`。本文件是主审查的分项证据，不替代最终构建和浏览器执行记录。

#### 覆盖与方法

- 完整读取 `source/src/locale.js`（语言偏好、语境、词组/型号匹配、缺译反馈、异常文字）和 `locale-ui.js`（DOM文本/属性、原文缓存、用户内容豁免、原机标记、SVG适配、语言切换观察器）。后者未改。
- 清点两份目录：基线 4,367 个唯一文案/片段，451 个术语、26 个语境标签、71 项中文修订。加入规则 21 的恢复说明和堵塞超时流程纠正后为 4,371 个唯一文案；英文实际行 4,381、日文 4,379，因为保留了历史的最后定义覆盖项。
- 全量检查所有英文文案没有汉字、编码损坏或空译；对所有唯一英文文案逐条核对运行时输出等于作者译文，防止再次把缩写/公式扩展。
- 全量检查所有日文源键、451 个术语和26个语境标签有非空对应；所有日文文案运行时输出逐条等于作者译文。
- 对451个术语在中英日三个运行时逐个比较；剩余唯一差异是既有 `LE—9000` 的显示连字符规范化，语义不变。
- 数字差异筛查产生145项候选，逐项比对原文/英文/日文，核对范围、步长、符号、分眼、页码、次数、时间和材料型号。绝大部分是数字写成单词、重复数字省略、千位逗号或源字符串含SVG属性；没有据此机械地修改数值。
- 人工重点核对：三种高度基准、瞳距与单眼瞳距、框心与光学参考点、ACT/PAS/BF、PNT三种语境、TILT、玻璃禁开槽、SFB前/后缘、软加工条件、夹持与开罩、追加加工、旧片换框、校准正负方向、维护轮型/工具/时间、手动保存与旧版恢复、模型近似/实机规则边界。
- 检查重复源键：英10、日8；均为目录后追加的标题/缩写/语言设置显示覆盖。运行时按最后定义统一，两语最终源键集合一致。为避免本轮无关大规模目录重排，没有改变其加载契约。

#### 已修复的问题

| 编号 | 可复现问题 | 修复与证据 |
|---|---|---|
| L10N-01 | 英日回退先替换短词“高度”，把 `PD 高度` 拆成 `Pupillary distance Height` / `瞳孔間距離 高さ`，BT出现高度重复。目录本身正确但运行时错误。 | 原文文案与术语统一按最长词组匹配，替换结果保持不透明；正确区分瞳距和下缘高度。覆盖完整及组合短语。 |
| L10N-02 | 型号先被保护，完整原厂手册标题被拆开；中/日残留 `PATTERNLESS EDGER Model...`、`OPERATOR’S MANUAL`，`OPERATOR`还误变“操作者”。 | 型号与术语在同一遍匹配；完整标题先于其中型号。中/日两种手册标题均有回归。 |
| L10N-03 | 英文完整 `LE9000-LAB-WORKORDER/schema1` 被拆成 `LE9000 -LAB...`，在标识符内部插空格。 | 完整目录术语作为不透明单元保留；不改用户内容或序列化数据字段。 |
| L10N-04 | 日文把校准 `L＋R入口` 概览译成“両眼キーでの開始”，混淆左右组合键和中间双眼键；长英日文案写成同时按，未体现先按住L再按R。 | 根据手册印刷8-35图文：按住L后按R进入校准，再按中间双眼描形键开始。英日两步明确分开；单测检查两个步骤。 |
| L10N-05 | 校准标准框 `F45` 来自PDF特殊字体抽取错误。 | 与设备逻辑审查同步改6条源文案及对应英日译文为 `□45`；亲自查看新渲染 `tmp/release-manual-pages/page-148.png`。内部F45枚举仍保留，旧档兼容不变。 |
| L10N-06 | 中/日部分手册页码写成“八·七”或“八の十六”，难以与手册编号对照。 | 保留原数码页/节编号：8.7、8-16〜8-19、2-2、5.5等；语言只翻译标题及连接词。 |
| L10N-07 | 中文MiB与MB都写“兆字节”，掩盖二进制/十进制区别。 | MiB改“兆二进制字节”，MB仍“兆字节”；KiB语义保留，存储数值/单位计算未改。 |
| L10N-08 | 日文多处保留汉语指代“本眼”；英文“Complete this eye”“This eye was acquired”把加工或采集对象写成眼本身。 | 日文25条初步润色（包括21条眼别指代及4条引用）；重点操作进一步明确“这只眼的镜片/轮廓”。英文5条对应明确lens/outline对象。 |
| L10N-09 | 英文预设组在bank/preset bank/group之间切换，手册标题出现“Manufacturer's operator's manual”累赘。 | 预设组统一preset group，手册标题为“Manufacturer's operating manual”。 |
| L10N-10 | 规则21新增旧档重放确认需要三语同步。 | 完整英文、日文对应添加并验证通过errorText路径；保留原文件不变、按副本恢复和后续计数可能改变的含义。 |
| L10N-11 | 堵塞超时停机的源提示修正必须同步，避免英日旧译还引导直接继续。 | 对应3条新源文字添加完整英日译文，明确教学故障、不能用开始键继续、结束试片后取片修整并换新片复测。 |

#### 依据

主要行为依据是本地原厂英语操作手册 `C:/Users/USER/Downloads/LE9000SX-OME-K.pdf`，SHA-256 `A52A8B4C1FBA1142D6CDC6D278238876080E489EF5E545C523EE07F791E2AFF7`。

- 印刷4-14 / PDF48：高度PD从定位点直下轮廓量起；BT从轮廓最低水平线量起，不能译成水平瞳距或互换。
- 印刷4-18〜4-20 / PDF52〜54：ACT光学/远用眼点，PAS框心制块与光学标记偏心，BF子片顶线中心；聚碳酸酯须使用lens cup。目录语义保持相互区分。
- 印刷3-12 / PDF33：PNT前后平移、TILT基准/对侧位移、槽宽0.6–1.2毫米和槽深0.0–0.8毫米，0.1毫米步长；翻译不把毫米倾斜量写成角度。
- 印刷8-35 / PDF148：□45标准框、L/R组合入口、中间双眼键开始；本轮查看原页图而非相信抽取文字。
- 日文术语另用原厂现行页面核对行业写法（仅核对名词，不用新机功能推断LE-9000行为）：[ME-1500](https://www.nidek.co.jp/items/lensedging_me-1500/)确认ヤゲン、面取り、溝掘り、コバ厚等；[ICE-1500](https://www.nidek.co.jp/items/lensedging_ice-1500/)确认型板、デモレンズ等。原厂的[ICE-2发布稿](https://prtimes.jp/main/html/rd/p/000000072.000037877.html)说明軸打/ブロッキング及枠心加工名词。

#### 实际验证与边界

- 已执行 `node tests/locale.cjs`，16/16组通过；新增一组具体问题回归，既有英文作者文案检查扩大为全部唯一源键。
- 仍须由主流程在所有源文件冻结、重建最终HTML后运行 `node tests/browser.cjs edge --locale` 与全套验证；本分项没有自行构建，避免并行修改时产生过期发行物。
- 词库与DOM为呈现层，未访问控制器、存档或session变更接口；原机键帽、铭牌、AFTERIMAGE标志、标识符、用户输入豁免规则保留。
- 没有获得该版本官方日文原厂手册，也没有日文母语眼镜加工培训师独立审稿。本轮是英语原手册驱动的跨语言语义与术语复核，不能写成“官方日文逐字认证”。
- 4,371个条目含拼接片段、旧界面措辞和代码派生文本。全量程序约束不等于每一句都经过母语终审；实际页面组合、三语排版和辅助技术仍应以主流程的最终浏览器报告为准。
- 教学目的：可以支持识别原机按键、读工单、选择输入形式、区分描形/制块/装夹/加工/维护和复盘错误。文本持续明确工程近似及实物检验边界。没有学员对照试验、上机迁移测试或独立教师验收，不能宣称已证明培训成效或可替代真实设备培训。

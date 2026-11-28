# 光学实验室 / Optics Laboratory / 光学実験室

2026-11-11：图片与 JSON 导入共用可失效请求代次，过期成功／失败不再覆盖新操作；文件输入在读取前复位，支持失败后重新选择同一文件。数学、场景与外镜参数契约不变。浏览器回归、数值组合与主程序导航的实际证据见 [最终模块核对](../source/audits/20261111-final-module-review/README.md)。

2026-11-10：观察指引的姓名、入口和自我介绍统一为伊莉丝 / Iris / イリス，与花园及加工模拟器一致。保留全部教学正文、观察任务、设置恢复和数学计算；下文波莱特名称只描述历史版本。三语改名与验证记录见 [引导姓名统一](../source/audits/20261110-guide-iris/README.md)。

2026-11-04：修复局部光路与视网膜光斑的 A/B 数据来源、主方向定义、离轴标记及尺度跳变。自动调节提供带标识的实时交互预览，最终值仍由完整求解得到；隐藏的场景延后计算。小光斑可手动适配尺度。三语说明、定向验证与实际性能边界见 [修复记录](audits/20261104-focus-spot-fix/README.md)。

## 2026-11-03：独立眼结构与组合观察

在「自定义眼睛」中选择「结构实验」，可独立调整眼轴、角膜和晶状体；原来的参考眼与九个裸眼预设仍然保留。选择旧预设会明确返回参考眼。待用结构参数保留，但不参与参考眼的计算；摘戴外部镜片不改变眼睛。

结构实验的基础 SPH/CYL/AXIS 是只读计算结果，定义为裸眼、无穷远、轴上、调节放松，参考面在角膜前 12 mm。它不是患者处方，也不表示能够由一副眼镜反推出唯一的眼结构。角膜和晶状体各有两条主曲率及轴位；曲面实际参与追迹，二维与三维从同一曲面采样。

波莱特的观察任务新增 13 组受控实验，与原有六项共存：三种近视方向机制、不同来源的规则散光、有限调节、近用附加、远视补偿、极近目标、昼夜/入瞳分离对照及镜片位置。任务以已接受的计算结果判定，保存包含基底、每步条件与数值摘要；结束恢复原实验。实际验收见 `audits/20261103-structural-eye-upgrade/`，历史记录不代表当前构建的验证结论。

Choose **Structural experiment** in the custom-eye editor to vary axial length, the cornea and the crystalline lens independently. The reference eye and its nine unaided presets remain available. Baseline refraction is a calculated model result at a specified reference plane, not a clinical prescription. Thirteen new controlled observations share the existing guide, snapshots and experiment files. The central surfaces are traced; surrounding tissues remain schematic.

「眼を設定」から「構造実験」を選ぶと、眼軸長、角膜、水晶体を個別に変更できます。参照眼と九つの裸眼プリセットも引き続き利用できます。基礎屈折値は指定した基準面でのモデル計算値であり、臨床の処方ではありません。新しい十三の比較観察は、既存のガイド、スナップショット、実験ファイルを利用します。中央の曲面で光線を追跡し、周辺組織は模式的に表示します。

### 模型来源、范围及数值定义

- 静态基底与既有 `data/models.json` 一致，采用已有 Navarro 参考模型；角膜折射率继续为 **1.376**。原论文网页表格的 1.367 与 MathWorks 实现的差异保留在原来源记录中，本轮没有暗改旧模型。
- 来源：[Navarro 模型构建](https://www.mathworks.com/help/images/create-human-eye-model-schematic.html)、[屈光与调节示例](https://www.mathworks.com/help/images/model-human-eye-diopters-accommodation-and-refractive-errors.html)、[原论文](https://doi.org/10.1364/JOSAA.2.001273)。独立结构扩展、双主曲率组合、输入范围和将调节增量叠加到自定义基底，均为本项目声明的教学扩展，不能冒称原论文验证了所有组合。
- `data/structural-eye.json` 登记每个字段的 `[默认值, 最小值, 最大值, 步长]`；内部使用米、弧度和屈光度。这些是支持范围，不是人体正常值。单字段在范围内，也可能因曲面相交或口径无实数矢高而被拒绝。
- 中央有效半口径：角膜 5.5 mm，晶状体 4 mm。用解析双主曲率曲面计算矢高、法线和逐面 Snell 折射；全口径层间分离采用保守区间检查，不能证明分离时拒绝。外围封闭组织不参与折射。
- `eye-refraction.js` 使用四维约化角传递矩阵。全眼屈光力不是各部件数字直接相加。仅在各传递分块可按共同方向解耦时给出两方向标量主平面；交叉散光不能解耦时显示完整屈折分块，基础屈光仍由完整矩阵求得。柱镜绝对值低于 0.01 D 时轴位显示「—」。
- 调节对自定义静态基底施加既有参考变化量；A=0 精确返回基底。有效上限取能力与结构支持范围的较小值。几何上限采用从零开始的数值搜索（0.25 D 扫描、边界二分），每个实际候选仍单独校验几何；不是任意生理状态的连续有效性证明。自动调节对支持域粗采样，细化候选局部极小值和端点附近，再选择最小 RMS；同值优先较小响应。
- 仍是单色几何光学、均匀等效晶状体、虚拟入瞳与局部平面接收器；没有新增梯度折射率、衍射、眼病、散射或神经视觉。有限孔径最佳 RMS 面不必等于近轴共轭面。

### 状态、依赖和兼容

`domain → eye-model / eye-refraction → optics → 已接受结果 → 几何显示 / 场景 / 引导`。眼模型不依赖 UI 或完整 `solve()`；外部镜片仍由原 `spectacle` 系统管理。只有一个 Store。静态结构、调节能力、响应、外镜与观察条件有独立归属；非活动参数不进入当前光学缓存键。

新结构使用 `eyeModel: structural-v2` 与状态 schema 4；图片池文件容器继续 schema 3。外镜 `traceVersion` 保持原含义。旧 schema 1/2/3 恢复为 `reference-v1`；新的结构文件不能用旧程序无损读取。混合眼模型的 A/B、撤销、教程退出和学习摘要使用同一契约。无效候选不会替换当前状态，过期异步任务不能提交结果。

模型编辑与场景更新分阶段显示。结构模式的自动调节搜索分片让出主线程，A/B、导入、恢复和教程入口也使用同一可失效的异步路径。关闭外镜真正移除其作用；查看原图是另外一个显示操作。

新增和本轮修改的功能文案采用自然三语；英文采用 sentence case，保留 SPH/CYL/AXIS/ADD 等标识。下方旧日期段落中的逐词大写规则及早期六任务数量属于历史记录，不是此次升级的标准。

2026-11-02 三维辅助线：圆环与中心线增加固定像素线宽、衬色轮廓和三语名称，引线随旋转及A/B同步；明确区分计算面与真实组织。只检查相关显示，8/8通过，数学与二维图不变。[修改和验收记录](audits/20261102-guide-labels/README.md)。

2026-11-02 显示与教学一致性：统一当前实验、A/B所选侧、原素材及裸眼/戴镜的结果归属，区分眼球就绪、场景预览和最终成像。无效或过期结果不再生成当前小结；曲面/等效模型的能力说明、材料解释和练习前提已统一，三语同步。原有模块浏览器42/42及相关专项通过；真人新手理解测试尚未开展。详细执行、旧测试修复及交付哈希见[本轮验收](audits/20261102-display-contract/README.md)。

The display and guide now distinguish the current experiment, the selected A/B side, source artwork and unaided or corrected results. Eye readings, scene previews and finished images have separate readiness states. Invalid or stale results cannot produce a current summary. Surface and equivalent-model explanations and exercise prerequisites are consistent across all three languages. Module checks passed; the novice-user study remains pending.

現在の実験・選択中のA/B側・素材画像・裸眼／矯正後の結果を、表示と案内で一致させました。眼の計算完了、場面のプレビュー、最終画像を区別し、無効または古い結果から現在の実験のまとめを生成しないようにしました。曲面方式と等価方式の説明・練習条件も三言語で統一しています。モジュールの検証は通過しましたが、初めて使う方による理解度の確認は未実施です。

2026-11-02 数字输入焦点修复：计算结果更新时不再重复移动已处于正确位置的参数面板，修复滚轮第一步之后输入框失焦的问题。保留原生滚轮、键盘、步长和边界行为。仅针对本模块的实测见 [滚轮修复记录](audits/20261102-number-wheel/README.md)。

2026-11-02 专注观察：点击眼球标题栏的 `＋`，收起场景图，将空间用于眼球、视网膜附近光路及光斑；距离与调节控件仍可直接操作。点击 `−` 或“显示场景与距离”恢复原布局。复用原控件与计算结果，保留 A/B、三维视角、参数编辑和观察引导；三语与主题同步。实际检查、截图、回退点和交付范围见 [专注观察记录](audits/20261102-eye-focus/README.md)。

Select `＋` in the eye panel to hide the scene and give more space to the eye, retinal ray detail and spot diagram. Distance and accommodation controls remain available. Select `−` or “Show Scene And Distance” to restore the layout. The view reuses the existing controls and results, preserving A/B comparisons, the 3D camera, parameter editing and guidance.

眼球パネルの `＋` を押すとシーンを折りたたみ、眼球・網膜付近の光路・光斑を大きく表示します。距離と調節の設定は引き続き操作できます。`−` または「シーンと距離を表示」で元の配置に戻ります。既存の操作部品と計算結果を利用し、A/B比較、3Dの視点、パラメーター編集、観察ガイドを維持しています。

2026-11-02 观察引导与实验记录：完成结果联动解释、无效输入恢复、20 步撤销／重做、A/B 同位置切换和同步局部放大、六项可恢复观察任务、实验小结与笔记导出。首次进入可选择波莱特指引，也可自行探索后手动展开。引导读取现有计算结果，不另建眼睛模型；中文、英文和日文同步。入口、验收范围、旧测试遗留项和 Git 回退点见 [实施与验证记录](audits/20261102-guided-learning/README.md)。

Paulette’s optional guide now follows accepted results and offers six reversible observations. Recovery, up to 20 undo/redo actions, same-position A/B viewing, synchronised detail views and exportable experiment notes use the existing experiment and calculation interfaces. The guide can be declined and reopened at any time. It introduces no separate eye model or user-save system.

ポーレットの任意ガイドが有効な計算結果に合わせて案内し、元の設定に戻れる六つの観察を提供します。入力の復旧、最大20回の取り消し・やり直し、同じ位置でのA/B切替えと拡大比較、実験メモのエクスポートは、既存の実験・計算機能を利用します。案内を断っても、後からいつでも開けます。別の眼モデルやユーザー保存システムは追加していません。

2026-11-02 英文界面大小写统一：每个单词的首字母大写，覆盖标题、控件、教学说明、错误提示、三维标注及无障碍名称。单位、公式符号、品牌、文献原题和用户数据保留原文。中文、日文及计算逻辑不变。规则与专项验证见 [本轮记录](audits/20261102-english-case/README.md)。

2026-11-02 操作体验整理：眼睛预设标签不再被距离、调节响应或摘戴镜片误改为“自定义”；距离控件与画面相邻。常用操作集中，学习主题与进阶说明按需展开。窄窗口的参数面板提供实时预览并在关闭后恢复原位置。原素材、裸眼／戴镜和实验快照分别标明用途；局部重置明确作用范围。三语同步，计算和文件格式未改。实现、验证与回退见 [本轮记录](audits/20261102-usability/README.md)。

Eye presets now retain their identity when viewing distance, accommodation response or lens use changes. Distance controls sit beside the image, with advanced options and learning topics available on demand. Narrow windows use an editor with a live preview and restore the previous position on closing. Source images, unaided/corrected comparisons and experiment snapshots have distinct labels. Local resets state their scope. Calculations and file formats are unchanged.

観察距離・調節応答・レンズの着脱を変えても、眼のプリセットが「カスタム」に変わらないようにしました。距離の操作は画像のすぐ下にまとめ、詳しい設定と学習テーマは必要なときに開けます。狭い画面では設定パネルにプレビューを表示し、閉じると元の位置に戻ります。素材画像・裸眼／矯正比較・実験スナップショットの用途と、リセットする対象も明示しました。計算とファイル形式は変更していません。

2026-11-02 场景恢复：修复无效镜片组合引发的换图冻结及距离小数验证冲突，补齐注视距离／调节的三语说明。固定调节时场景可以保持不变；这与换图卡住是两个问题。详见 [复现与修复](audits/20261102-scene-recovery/README.md)。

Invalid lens combinations no longer prevent scene changes. Distance inputs accept the ruler's precision, and guidance distinguishes fixation distance from accommodation. A fixed accommodation setting can legitimately leave scene sharpness unchanged.

無効なレンズ設定が場面の切替えを妨げる問題と、距離入力の小数精度の不整合を修正しました。注視距離と調節の違いも説明しています。調節量を固定した場合、場面のぼけが変わらないこと自体は正常です。

2026-11-02 调参响应修复：眼球、光路和数值先更新，场景先显示预览，再恢复完整采样精度；连续调整会取消过期结果。三语提示与最终精度检查见 [响应记录](audits/20261102-live-response/README.md)。

The eye, rays and readings now update before the scene finishes rendering. A labelled scene preview is refined at the existing final sampling quality; further edits cancel outdated work.

眼球・光路・数値を先に更新し、場面はプレビューの後に従来のサンプリング精度で描画します。続けて設定を変更した場合、古い結果は反映しません。

2026-11-02 曲面成像：新实验默认使用实际单光镜片前后曲面追迹，二维／三维显示复用同一几何。在镜片设置的“视场与佩戴位置”中调整视场、整片位移与倾斜；场景读数下可查看光路原因、影像偏移及当前曲面尺寸。旧实验及双光／渐进教材保留明确标示的等效模式。三语、兼容性、异常处理、实测结果与未通过的历史守卫见 [专项验收](audits/20261102-surface-optics/README.md)。以下记录按各自日期和任务保留。

New experiments now trace both physical surfaces of single-vision lenses, using the same geometry in the 2D and 3D views. Lens settings include field angle, lens displacement and tilt; the scene readings link to explanations, image displacement and current surface dimensions. Older experiments and bifocal/progressive demonstrations retain the explicitly labelled equivalent model. See the linked report for tested scope and remaining historical test failures.

新しい実験では単焦点レンズの前後面を追跡し、2D・3D表示にも同じ形状を使います。レンズ設定から視野角・装用位置・傾きを変更でき、場面の数値欄から光路の説明、像の移動量、現在の曲面寸法を確認できます。旧実験と二重焦点・累進の教材は、明示した従来の等価モデルで動作します。検証範囲と未解消の旧テストについては、上記の検証記録をご覧ください。

2026-11-02 镜片学习功能：在“设置矫正镜片”中查看实际作用度数、分区/主子午线示意与原因解释；复用快照 A/B 比较同一眼睛下的镜片方案；提供轴位、ADD 和镜眼距三个可恢复的小实验。中英日文同步，数学及存档引擎不变。使用位置、依赖边界、实际验证和限制见[镜片功能记录](audits/20261102-lens-learning/README.md)。

Lens settings now explain the effective powers and offer an interactive zone/meridian diagram. Compare lens schemes on the same eye using existing A/B snapshots, or try three reversible exercises on axis, ADD and vertex distance. The optical and file-format engines are unchanged.

レンズ設定に実効度数の説明と、領域・主経線を操作できる図を追加しました。既存のA/Bスナップショットを使って同じ眼でレンズ案を比較でき、軸・ADD・頂点間距離の三つの練習からは元の実験に戻れます。光学計算とファイル形式のエンジンは変更していません。

2026-11-02 工作区整理：五个学习主题统一打开相应参数组。宽屏将参数、眼球和场景并排放置，中等宽度的高窗口将参数放在下方，紧凑窗口可切换眼球／场景实时预览。重置按钮明确标示眼睛、调节或镜片设置；ADD 固定属于镜片。详细说明与光斑折叠保留，主要读数移至场景下方，并显示本次调整前后的模型输出变化。依赖边界、实际检查和回退点见 [工作区修复记录](audits/20261102-workspace-layout/README.md)。

All five learning topics now open the relevant parameter group. Wide windows place the editor beside the eye and scene; taller, medium-width windows place it below them. Compact windows offer live eye and scene previews. Reset buttons identify their scope, and ADD remains with the lens settings. Detailed notes and spot diagrams remain available in an expandable section. Key readings sit beneath the scene, with a comparison of model results before and after an adjustment.

五つの学習テーマから、それぞれに対応する設定を開けるようにしました。横幅の広い画面では眼球・シーン・設定を並べ、中程度の幅で高さに余裕がある画面では設定を下部に配置します。小さい画面では眼球とシーンのプレビューを切り替えられます。リセットする対象をボタンに明示し、ADDは常にレンズ設定にまとめました。詳しい説明とスポット図は必要なときに開けます。主要な数値をシーン直下に置き、変更前後のモデル計算結果も表示します。

2026-11-02 镜片设置修复：入口直接打开参数侧栏，保留眼球观察；ADD、启用开关及输入方式集中显示，材料和设计可在同一侧栏展开。补充几何模式的编辑限制说明，镜片重置不改变眼睛参数。三语同步，详见 [专项记录](audits/20261102-correction-settings/README.md)。

Lens settings now open in the parameter panel while the eye remains in view. ADD, the correction switch and the input method are available together, with material and design settings in expandable sections. Geometry-based editing restrictions are explained, and resetting the lens leaves the eye unchanged.

矯正レンズの設定をパラメーターパネルで開き、眼球を見ながら調整できるようにしました。ADD、矯正レンズの有効・無効、入力方法をまとめ、素材と設計も同じパネル内で開けます。形状指定時の編集制限を説明し、レンズ設定をリセットしても眼の設定は変わらないようにしました。

2026-11-02 视网膜与结构复核：视网膜改为有前缘标记的半透明薄曲面，单独查看结构时保留眼球位置参照；修复三维前缘接缝和窄屏长标签。补齐三语的前房/后房、合并眼球壁及未建模结构说明。当前 HTML 的专项证据见 [结构复核记录](audits/20261102-retinal-anatomy/README.md)。本次只更新维护源码与两处离线 HTML，现有源码 ZIP 仍对应前一轮构建。

The latest HTML presents the retina as a translucent lining with its anterior boundary marked. Isolated structures retain faint reference outlines of the eye. The retinal junction and wrapping of long labels have been corrected. Explanations now distinguish the aqueous chambers and identify structures omitted or combined in the model. The existing source ZIP remains the previous build.

最新のHTMLでは網膜を半透明の薄い内層として示し、前縁を明示しました。構造を単独で表示しても眼球の位置関係を確認できる輪郭を残しています。網膜前縁の接続と長いラベルの折り返しを修正し、前房・後房の違い、簡略化または省略した構造の説明を補いました。既存のソースZIPは前回のビルドです。

2026-11-02 三维显示修整：组织断面、透明材质、柔和照明、外围引线和遮挡标注已统一；默认显示少量代表光路，可展开全部光路与计算辅助线。三维观察区加宽，视角按钮并入顶部工具条。原计算、二维图和文件格式保持不变。修正项、实测截图及交付记录见 [三维美术修整](audits/20261102-eye-art/README.md)。

The 3D view now has tissue-specific materials, finished cut surfaces and labels that respect occlusion. A selection of calculated rays is shown by default; all rays and reference planes remain available. The wider observation panel and compact camera controls leave more room for the eye. Calculations, the 2D view and experiment files are unchanged.

3D表示の組織別の質感と切断面を整え、他の構造に隠れた名称は表示しないようにしました。初期表示では代表的な光路を示し、全光線や基準面も切り替えて確認できます。観察領域を広げ、視点操作を上部にまとめました。計算、2D表示、実験ファイルの形式は変更していません。

2026-11-01 三维观察：眼球区可切换二维／三维，旋转、缩放、平移、剖切并选择结构；A/B 可在同一视角下切换。三维读取原有结果，不改实验条件、求解器或文件格式。操作、依赖边界和验收目标见 [三维观察说明](EYE-3D.md)，实际检查见 [本轮记录](audits/20261101-eye-3d/README.md)。

2026-11-01 最新增量：白昼工作室 5.0、同平面散光观察视标及夜间道路。新增高密度光源成像、固定亮度映射、2 / 5 毫米瞳孔对照和可取消的 CPU 后备运算。使用方法、工程顺序、模型边界与验收条件见 [昼夜观察说明](DAY-NIGHT-OBSERVATION.md)，实际结果见 [交付记录](audits/20261101-day-night/README.md)。以下旧记录按对应版本保留。

2026-11-01 工作室距离更新：默认场景升级为 4.0，沿用 3.0 的原始画面，为整幅图像分配表面距离，并为桌面、地面等斜面加入连续纵深。植物空隙保留后方距离，未标记区域也参与成像。旧版 1.0、2.0、3.0 场景及 A/B 快照保持原貌。实现与实测范围见 [本轮交付记录](audits/20261101-scene-depth-v4/README.md)；此前的 [3.0 美术记录](audits/20261101-scene-art-v3/README.md) 保留供追溯。

2026-11-01 数学专项修复：矩形角点最小厚度、有效求根区间、眼睛处方范围、场景角度换算与双光分区加权采样。修复结果、依赖检查和实际验证范围见 [数学修复记录](audits/20261101-math-repair/README.md)。

2026-11-01 三语专项审校：用词、操作前提、材料及资料说明的修改和验证见 [LANGUAGE-REVIEW-20261101.md](LANGUAGE-REVIEW-20261101.md)。审校仅针对本实验室，计算模型与数据格式不变。

独立于 LE-9000 设备模拟器的离线教学应用。双击 `dist/OPTICS-LAB.html` 即可使用；不需要账户、原应用、服务器、网络或安装依赖。原应用主菜单 **06** 在当前标签页打开它；浏览器返回可回到主菜单，离开前沿用原有未保存内容提示。

从主菜单06进入时，顶部提供“返回主菜单”，刷新也返回该主菜单；独立打开HTML时仍独立运行。导航修复及专项验证见 [返回与刷新记录](audits/20261101-navigation-return/README.md)。

观察区右上角使用 `＋`／`−` 展开、收缩；眼球和毫米尺在两种布局中保持同轴、等比例。显示修复及六组专项验证见 [观察区显示记录](audits/20261101-observation-view/README.md)。

## 使用

“自定义眼睛”集中管理眼睛自身的条件；顶部按钮和预设列表中的“自定义眼睛…”均可打开参数面板，重新打开直接定位到相应设置。“当前自定义参数”仅表示当前状态。度数与眼轴输入切换会保留同一模型眼。眼球下方毫米尺支持正视参考眼或快照A，显示当前长度和差值。修改预设后标为自定义，调节需求、能力与实际响应分别显示。详见 [实现和验收](EYE-CONTROLS-20261101.md) 及 [入口修复记录](audits/20261101-eye-entry/README.md)。

- **OL01 眼球与屈光**：默认从正视裸眼开始；九个可调裸眼预设覆盖近视、远视、散光与老花组合，均有解释、重置和对照。
- **OL02 调节与年龄**：比较放松、手动和理想自动调节；年龄曲线是群体参考，71–75 岁明确标为外推。
- **OL03 矫正与散光**：调整球镜、柱镜、轴位和镜眼距；图上的矫正镜片可拖动。
- **OL04 材料与厚度**：比较六种具名材料，在相同后顶点度数和几何约束下计算厚度、体积、质量；展开查看轮廓厚度。
- **OL05 设计与机制**：操作单光、简化双光、渐进概念、非球面几何、理想减反射膜、变色示意、偏振和短波过滤。

点击场景标记改变注视距离；距离尺只改变注视，不移动物体。无穷远需单独勾选。主题与语言只改变界面。

新建工作室使用 `sceneVersion: "5.0"`，观察图为 1440×900。母版原生尺寸为 1586×992，等比例裁去上下合计不足一个像素后缩小使用。版本 1.0（含缺少版本字段的旧档）、2.0、3.0 和 4.0 保留各自的图像、距离及渲染规则。新版距离图包含整幅画面的 69 个表面区域；桌面、地面等斜面的逆距离在图像坐标中线性变化。植物使用限定区域内的叶片掩膜，空隙保持后方表面的距离。距离均为教学设定，不是实测房间；字形和纹理也不是标准视力表。点击小圆点选择目标；鼠标悬停、键盘聚焦及选中时显示名称和距离。触屏可直接点选。标记只控制观察入口，不决定哪些像素参与成像。

默认不启用外部镜片；“设置待用镜片”保留参数，勾选“使用矫正镜片”才参与成像。裸眼／戴镜对照固定眼睛、瞳孔、场景、距离和裸眼侧调节响应；也可明确选择各自理想自动调节。任意条件快照另在折叠区，默认锁定场景、距离和调节。导出的 schema 3 JSON 对共享图片去重，包含参数、场景及快照；继续兼容旧 schema 1/2。文件上限为 80 MB，超限时明确拒绝。存储偏好失败时仍可计算和导出。

“独立极近测试目标”支持 5–20 厘米距离和实体尺寸输入，保留办公室深度原样；“查看原图”与摘戴镜片独立。完整流程、九预设条件及模型参考面见 [NAKED-EYE.md](NAKED-EYE.md)。

“深度映射”可替换本地 PNG/JPEG/WebP 图片、设置连续模板，或导入配对场景 JSON。照片本身不会被修改。未标定图片使用**人为指定的虚拟距离**；不是自动识别照片里的真实空间。

## English

The eye panel now offers a rotatable 3D view with cutaway and structure selection. A/B uses the same viewpoint for both sides. It reads the existing optical results without changing conditions or experiment files. The default 2D view remains available for measurement, and is restored if 3D rendering fails. See [3D viewing](EYE-3D.md) for controls and model boundaries.

Choose the daylight workshop, the astigmatism targets or the night road from the scene menu. The targets share one adjustable plane and keep their angular size fixed; light and dark backgrounds are available. The night road uses separately authored light sources, floating-point image formation and a fixed display curve. It does not automatically enlarge the pupil or alter accommodation. The 2 / 5 mm pupil comparison holds all other conditions fixed and normalises light flux to compare blur shape. It does not model tear film, scatter, diffraction, dark adaptation or driving safety. Older scenes retain their original rendering. CPU fallback yields during calculation and discards obsolete results.

New workshop scenes use version 5.0, with denser image sampling and the full version 4.0 depth map, retaining the version 3.0 artwork while assigning depth throughout the image. There are 69 surface regions; inverse distance varies linearly across sloping surfaces such as the desktop and floor. Bounded foliage masks preserve the distance of the surface visible through gaps. These distances are teaching assumptions, not surveyed geometry. The native 1586×992 master is cropped uniformly and reduced to 1440×900. Version 1.0, 2.0, 3.0 and 4.0 scenes and snapshots retain their original artwork and depth rules. Names and distances appear on hover, focus or selection. Markers select observation targets; unmarked areas also undergo image formation. The patterns are illustrative, not a standard visual-acuity chart. The artwork is embedded in the offline HTML and is decoded once per page session.

When opened from main-menu entry 06, the laboratory provides a “Return to main menu” button. Reloading also returns to that menu. A directly opened standalone HTML remains independent.

Eye settings now share one panel. Switching between refraction and axial-length input preserves the same model eye. The aligned millimetre ruler compares the current eye with the emmetropic reference or snapshot A. Edited presets are marked as custom; optimum accommodation, available capacity and actual response are shown separately.

The laboratory opens with an emmetropic naked eye. Choose from nine editable presets before adding an external lens. The naked/corrected comparison holds the eye and accommodation response fixed by default; separate ideal automatic responses are an explicit alternative. A separate 5–20 cm target retains the workshop depth map. Showing the original image is independent of wearing a lens.

Open `dist/OPTICS-LAB.html` directly. No server, account or parent application is required. Choose a language and experiment, adjust a parameter, and compare the eye section, retinal spot and scene. Capture A and B to hold a comparison; export the experiment to keep it. Changing the language or theme does not change the optics.

Imported images can use an assigned continuous depth template or a paired greyscale depth image. Assigned depths are educational settings, not measurements recovered from a photograph. The simulation uses geometric optics and an axial approximation; it is not a refraction or diagnostic tool.

## 日本語

眼球の表示領域に、回転・断面表示・構造の選択ができる3D表示を追加しました。A/Bは同じ視点で比較できます。既存の光学計算結果を使い、実験条件やファイル形式は変更しません。初期表示は計測にも使える2Dのままで、3D描画に問題が生じた場合も2Dに戻ります。操作方法とモデルの範囲は[3D表示の説明](EYE-3D.md)をご覧ください。

場面メニューから、昼の作業室・乱視の観察用視標・夜の道路を選べます。視標は同一平面上にあり、距離を変えても角度寸法は一定です。背景の明暗も切り替えられます。夜景では主要な光源を別に設定し、浮動小数点で像を計算した後、共通の明るさ変換を行います。場面の切り替えだけで瞳孔や調節量は変わりません。瞳孔径2 / 5 mmの比較では他の条件と正規化した光量を固定し、光斑の形状を比べます。涙液、散乱、回折、暗順応や運転の安全性は扱いません。旧バージョンの場面は元の描画を保持します。CPUによる代替計算は処理を分割し、古くなった結果を表示しません。

新しい作業室はバージョン5.0です。背景の光線サンプル数を増やし、4.0の画像全体の距離設定を引き継いでいます。3.0の画像をそのまま使い、画像全体を69の表面領域に分けて距離を設定しています。机の天板や床などの傾斜面では、画像座標に対して距離の逆数が連続的に変化します。植物の領域内では葉のマスクを使い、隙間には後方の表面までの距離を保持します。これらの距離は学習用の設定であり、実測値ではありません。原画は1586×992ピクセルで、縦横比を保ってわずかにトリミングした後、1440×900に縮小します。バージョン1.0・2.0・3.0・4.0のシーンとスナップショットは、元の画像と距離設定を保持します。名称と距離は、ポインターを重ねたとき、フォーカスしたとき、選択したときに表示します。マーカーは観察対象を選ぶためのもので、マーカーのない部分も像の計算に含まれます。図柄は説明用であり、規格に準拠した視力表ではありません。画像はオフラインHTMLに埋め込み、ページを開いている間は一度だけ読み込んで展開します。

メインメニューの06から開いた場合は、「メインメニューに戻る」ボタンを表示します。再読み込みした場合も、そのメインメニューに戻ります。HTMLを単独で開いた場合は、引き続き単独で動作します。

眼の設定を一つのパネルにまとめました。屈折度数と眼軸長の入力を切り替えても、同じモデル眼が保持されます。眼球図に位置を合わせたミリメートル目盛りで、正視の基準眼またはスナップショットAと比較できます。変更したプリセットはカスタマイズ済みとして表示し、最適調節量・調節力・実際の応答を分けて示します。

最初は正視の裸眼で開始します。9種類の調整可能なプリセットを観察してから、外部レンズを追加できます。裸眼と矯正の比較では、初期設定で眼と調節応答を固定します。各側で個別に理想的な自動調節を行うモードも選べます。独立した5～20 cmのターゲットは、作業室の奥行きを変えません。元画像の表示とレンズの着脱は別の操作です。

`dist/OPTICS-LAB.html` を直接開いてください。サーバー、アカウント、元のアプリは不要です。言語と実験を選び、条件を変えながら眼の断面、網膜上のスポット、シーンを比較します。AとBを記録して比較し、実験を書き出せば保存できます。言語やテーマの変更で光学条件は変わりません。

読み込んだ画像には連続奥行きテンプレートを割り当てるか、対応するグレースケール奥行き画像を使用できます。手動で割り当てた距離は教材用の設定で、写真から求めた実測値ではありません。幾何光学と軸上近似を用いる教材であり、検眼・診断用ではありません。

## 维护

Python 3.12+ 标准库、Node 22+。常规离线构建与验证无需安装 npm 包；Three.js 的固定版本运行文件已经随源码交付。只有升级该依赖时才使用 `vendor` 的锁文件和开发构建工具。

```text
python tools/build.py
node tests/numeric.cjs
node tests/browser.cjs
node tests/day-night-numeric.cjs
node tests/observation-view.cjs --day-night
node tests/eye-3d-numeric.cjs
node tests/eye-3d-browser.cjs
python tools/package.py
python tools/check_package.py
```

浏览器检查需要 Windows 和已安装的 Edge，可通过 `AFTERIMAGE_EDGE_PATH` 指定。源码包自带 `test-support`，只包含受管测试资源工具；它不参与产品运行。在维护仓库内复用 `../source` 的同一工具。`check_package.py` 仅用于交付时，在受管空目录解包、重建并核验该源码包；不需要每次调参都执行。配置、下载和临时文件属于每轮测试，完成后回收；持久证据在 `evidence`。正式实验 JSON 是用户资料，测试清理不会接触它。

`data/models.json` 是权威模型注册表；`data/materials.json` 是材料注册表。`DECISIONS.txt` 记录符号与近似；`VALIDATION_REPORT.md` 区分实际测试、未测试环境和模型限制。

## 眼球图

眼球图支持直接点击结构查看当前数值；“更多光路”和“详细曲面名称”用于展开观察。下方局部图显示最小光斑平面与视网膜的相对位置，两轴缩尺独立，不能用图上的夹角代替数值判断。默认裸眼使用更紧凑的构图，戴镜后保留镜眼距空间。

Select a structure in the eye diagram to inspect its current values. “More ray paths” and “Surface names” reveal additional detail. The inset shows the minimum RMS spot plane relative to the retina. Its axes scale independently, so use the numerical values rather than the apparent ray angles. The unaided view fits the eye more closely; the corrected view also accommodates the external lens.

眼球図の構造を選ぶと、現在の数値を確認できます。「光路を増やす」と「各屈折面の名称」で表示を詳しくできます。拡大図は、RMSスポット最小面と網膜の位置関係を示します。縦横の縮尺が異なるため、図の角度ではなく数値で判断してください。裸眼では眼を大きく表示し、矯正時には眼鏡レンズの配置に必要な範囲も表示します。

## 场景 JSON

用“导出场景”取得 schema 1 模板。`asset` 可为内置程序场景或嵌入的 PNG/JPEG/WebP data URL。配对深度在 `depth.image` 中使用同尺寸、不透明灰度 PNG，`encoding` 为 `metric` 或 `inverse`。灰度 0 对应 `nearM`，255 对应 `farM`；距离以角膜前顶点为参考、单位为米。未提供校准元数据的灰度图不接受为绝对距离。

连续模板支持近远端、方向和距离锚点。更换图片时保留已有模板；切换为无对应深度的新照片时明确改用虚拟模板。完整场景包原子替换图像和深度。原始本地图片上限：8 MB、400 万像素、单边 4096；实验包上限：80 MB，最多六份嵌入图片，每份 data URL 不超过 1200 万字符。所有外部 URL 均拒绝，导入内容不执行脚本。

## 素材与来源

默认工作室 5.0 沿用 3.0 的母版及 4.0 的全画面深度数据；该母版使用内置 image_gen 根据本项目提示词生成，原文件和提示词保存在 `src/media/workshop-v3/`。矢量观察图案、距离轮廓、视标和眼球图由本项目代码绘制。新距离数据在 `data/office-depth.json`，其可复现生成器为 `tools/author_office_depth.py`；它只生成逻辑掩膜，不修改画面，也不从颜色推断真实距离。版本 1.0、2.0 仍使用原程序绘图。所有运行素材内嵌在 HTML 中，不下载图片或字体。科学数据来源见应用内“来源与限制”和 `data/sources.json`。引用资料不等于获得其原图再发布许可；发行包不包含论文截图或全文。用户自行导入的图片保留原有权利归属。

## 2026-11-01 探索审计修复

18 项问题的代码位置、三语修订、回归证据及限制见 [REPAIRS-20261101.md](REPAIRS-20261101.md)。预设、摘戴和观察距离入口已移至主操作区；撤销恢复完整实验；切换语言保留 A/B。

Experiment files now use schema 3 with deduplicated images (80 MB limit). Schemas 1 and 2 remain readable. Undo restores the whole experiment, including its scene and snapshots; language changes preserve the A/B comparison.

実験ファイルは画像を重複保存しないschema 3になりました（上限80 MB）。schema 1・2も読み込めます。「元に戻す」はシーンとスナップショットを含む実験全体を復元し、言語を変更してもA/B比較は保持されます。

## 自定义度数与成像反馈

“自定义眼睛”首先显示 SPH、CYL 和 AXIS，并提供近用附加度数（ADD）的设置入口。ADD 控件固定在镜片组内，不随面板切换移动。有效数值输入后立即更新；球镜与柱镜统一以角膜前 12 mm 平面表达。ADD 属于外部近用矫正，裸眼时只保留参数，不影响成像；老花的调节能力另行设置。在眼球下方展开“光斑、详细读数与显示设置”，可以查看焦点局部图与有刻度的视网膜光斑。

Customise eye opens directly to SPH, CYL and AXIS, with a shortcut to near addition (ADD). The ADD control always belongs to the lens settings. Valid entries update the image immediately. Sphere and cylinder share a reference plane 12 mm in front of the cornea. ADD has no optical effect while correction is off; the eye’s accommodation is set separately. Expand ‘Spot, detailed readings and display settings’ beneath the eye to inspect the focal detail and calibrated retinal spot.

「眼をカスタマイズ」ではSPH・CYL・AXISを最初に表示し、近用加入度数（ADD）の設定を開くボタンも用意しています。ADDの入力欄は常にレンズ設定にあります。有効な値を入力すると像がすぐに更新されます。球面度数と乱視度数は、どちらも角膜の12 mm前方を基準にしています。ADDは矯正レンズが無効な間は像に影響せず、眼の調節力は別に設定します。眼球の下にある「スポット・詳細な数値・表示設定」を開くと、焦点付近の拡大図と網膜上のスケール付きスポット図を確認できます。

兼容性、范围限制、实际验收及回退见 [自定义反馈修复记录](audits/20261101-custom-feedback/README.md)。


## 2026-11-02 场景与交互修复

新建场景默认使用“局部观察”：各处仍按自身距离成像，但共用同一设定的局部光路，适合比较屈光和调节。“视场分析”另行显示场景各处的离轴变化；其读数只对应设定的中心光路，平面接收模型不能用于预测真实周边视力。旧文件缺少 `projection.eyeField` 时保留原视场模式；该可选字段随现有场景、实验和 A/B 保存，无需另建存档格式。

“调节方式”位于图像上方。调节放松或手动固定时，距离尺改变注视距离和读数，不移动物体，也不会自动重新对焦。选择自动调节后，眼睛在调节能力范围内响应。原图只供核对素材细节，独立于摘戴镜片。

New scenes use **Local observation**: each area retains its own depth but shares the configured local ray field. **Field analysis** adds off-axis effects; its numerical readings refer only to the configured central field. The planar receiver is not a validated model of peripheral human vision. Older files without `projection.eyeField` retain field analysis. The existing scene, experiment and snapshot formats preserve the optional setting.

新規シーンは「局所観察」を使い、各部分の距離を保ちながら設定した局所光路を共通に適用します。「視野解析」では軸外の変化も計算しますが、数値は設定した中心光路のみを示します。平面受像モデルは実際の周辺視力を検証したものではありません。`projection.eyeField` のない旧ファイルは従来の視野解析を維持します。設定は既存のシーン・実験・スナップショット形式で保存されます。

问题对应、回归结果、回退点及尚存模型限制见 [场景显示修复记录](audits/20261102-scene-display-repair/REPORT.md)。

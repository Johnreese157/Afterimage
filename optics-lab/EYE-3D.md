# 三维眼球观察

本轮在既有光学实验室内加入可旋转的三维观察。二维仍是首次入口、尺寸测量和固定截面的基准；三维用于理解结构、光线在空间中的方向及散光的两个主方向。它不改变眼球模型、处方算法、调节算法、成像模型或文件格式。

## 操作

在眼球观察区选择“三维”。拖动旋转，滚轮缩放，Shift 加左键拖动平移；触屏支持单指旋转、双指缩放和平移。侧视、正视、斜侧视和恢复视角提供确定的观察方向。获得画面焦点后，也可用方向键、＋／−及 Home 操作。

“剖切”及剖切角度只改变显示。选择结构可复用现有的结构说明；结构名称、详细曲面名称、光线数量及计算辅助线沿用原控制项。房水和玻璃体的透明包络仅在选中对应结构时显示，避免同一边界重复绘制引起条纹。

进入 A/B 后，眼球区明确标出 A 或 B，用按钮切换同一个三维视口；相机和显示范围保持不变，右侧仍保留原有双画面对照。切换视角、语言、主题或显示方式不会更改快照、撤销记录和导出文件。

默认没有自动旋转。静止、标签页隐藏或退出三维时不持续绘制。显示初始化失败或图形上下文丢失时自动返回二维，保留实验和结果；用户可再次选择三维重试。

## English

Select **3D** in the eye panel. Drag to rotate, use the wheel to zoom, or hold Shift while dragging to pan. On a touch screen, drag with one finger to rotate; use two fingers to zoom or pan. Side, front and oblique views provide repeatable viewpoints. With the view focused, use the arrow keys, +/− and Home.

The cutaway and its angle affect the display only. Select a structure to read its existing explanation. In A/B comparisons, the eye panel identifies the displayed side and lets you switch between A and B without moving the camera. The scene comparison remains alongside it. Camera movements and display preferences do not alter optical conditions or saved experiments.

The central corneal and crystalline-lens surfaces and ray paths use the current calculation. The globe, iris and peripheral connections are schematic. Ocular astigmatism and external correction remain equivalent optical effects, not reconstructed physical surface shapes. Spots are calculated on a local retinal plane; the curved retinal outline does not imply curved-surface image formation. Dashed lines represent reference planes or geometric continuations. Use numerical readings or the 2D view for distances. If 3D rendering is unavailable, the laboratory returns to 2D without discarding the experiment.

## 日本語

眼球の表示領域で「3D」を選びます。ドラッグで回転、ホイールで拡大・縮小、Shiftを押しながらドラッグすると平行移動できます。タッチ画面では、1本指で回転、2本指で拡大・縮小や平行移動ができます。側面・正面・斜めの表示ボタンから、決まった視点に戻せます。画面にフォーカスがあるときは、矢印キー、＋／−、Homeでも操作できます。

断面表示とその角度は、表示だけを変更します。構造を選ぶと、既存の説明を確認できます。A/B比較では眼球の表示側を明示し、視点を動かさずにAとBを切り替えられます。場面の比較画面はそのまま利用できます。視点や表示設定を変更しても、光学条件や保存する実験データは変わりません。

角膜と水晶体の中央部の曲面、光路は現在の計算結果に基づきます。眼球外壁、虹彩、周辺の接続部分は模式図です。眼の乱視と外部矯正は、実際の曲面形状を再現するのではなく、等価的な光学作用として扱います。スポットは網膜の局所的な平面上で計算しており、湾曲した輪郭上の結像を表すものではありません。破線は基準面や幾何学的な延長を表します。距離は数値または2D表示で確認してください。3D表示を利用できない場合は、実験を保持したまま2D表示に戻ります。

## 依赖与数据边界

```mermaid
flowchart LR
    S[既有实验状态] --> P[既有光学求解器]
    P --> R[同一结果与光线坐标]
    R --> G[共用眼球截面几何]
    R --> A[只读三维数据适配]
    G --> A
    G --> V2[原二维图]
    A --> V3[可回收三维视图]
    C[独立相机与显示偏好] --> V3
    R --> I[原场景成像与数值]
```

- `src/eye-geometry.js`：原 `ui.js/eyeGeometry()` 的提取，共用结构示意；二维输出与修改前逐字对比。
- `src/eye-view-data.js`：读取结果，生成三维曲面、光线路径及视网膜实际截点。输入以米计，显示以毫米计；映射为 `(X,Y,Z)=(z,y,-x)×1000`，保持右手坐标系和等比例。
- `src/eye-view-3d.js`：网格、相机、剖切、选择、标签和资源释放。不得调用求解器或写实验状态。显示曲面加密只提高网格精度，不重新定义模型。
- `src/ui.js`：使用同一已接受结果；A/B 从同一对照计算取得两份结果。异步旧结果仍由既有请求失效机制处理。
- `vendor/`：固定 Three.js 0.180.0 与 OrbitControls；开发打包工具 esbuild 0.25.11。运行文件、许可证、锁文件和构建来源都有哈希清单。离线 Python 构建只读取已提交的运行文件，不安装依赖、不联网。
- 三维相机仅存在于本页面的视图状态，不添加设备、玩家或实验存档字段。关闭页面后从原默认视角开始。

## 工程顺序与验收

| 阶段 | 交付 | 验收门槛 |
|---|---|---|
| 0 | Git 回退点与数值/二维基线 | 保留当前工作树；记录九个预设完整计算结果与二维 SVG；固定核心源码哈希 |
| 1 | 共用几何、只读适配、离线依赖 | 坐标往返误差不超过 10⁻⁹ 米；中央曲面的网格采样误差不超过 5 微米；物理参数不改 |
| 2 | 三维观察和输入 | 旋转、缩放、平移、预设视角、结构选择、剖切、键盘、触屏；相机不触发求解、不写实验 |
| 3 | 参数、摘戴与 A/B 联动 | 九预设和快速连续调参显示最终结果；摘镜复现裸眼；同一相机查看 A/B；保存格式不变 |
| 4 | 画面与降级 | 三语、三主题、窄屏/平板/桌面不横向溢出；展开/收缩适配；初始 WebGL 失败和上下文丢失安全返回二维 |
| 5 | 回收与成本 | 二维/三维切换 20 轮、语言 20 轮、主题 20 轮后最多一个活跃三维视图；静止无持续帧；旋转绘制 p95 ≤33.3 毫秒 |
| 6 | 模块回归和交付 | 原 53 数值、42 浏览器及昼夜 8 数值、11 浏览器检查；新增 6 数值、16 浏览器检查；独立解包构建一致；主菜单进入、返回及刷新验证 |

夜景端到端更新已知比单独旋转昂贵。三维增量标准为同一浏览器、同一条件交替测试：三维 p95 不得超过二维 p95 加 `max(20 ms, 15%)`。这不等于宣称整个夜景已达到 100 ms，实际数值必须同时报告。帧成本和功能检查只代表记录中的测试环境。

## 维护与回退

2026-11-04 蓝色虹膜：前表面采用本地生成的灰蓝细纤维纹理，后表面保留深色；薄闭合组织使剖切边缘可见，中央瞳孔不封面。二维配色同步，计算用等效入瞳和光束通行范围不变。每视图两张纹理，参数更新复用、退出释放，无外部媒体依赖。中英日说明同步；[专项记录与模型边界](audits/20261104-blue-iris/README.md)。本轮实际通过 6 组数值、9 组虹膜/美术和 16 组三维交互检查，不代表宿主重新全量认证。

2026-11-02 视网膜结构复核：视网膜以半透明薄曲面表示，单独查看各结构时保留淡色眼球参照轮廓。视网膜前缘与内壁、睫状体示意端点对齐，前缘环仅在选中视网膜时显示。三语说明明确合并眼球壁、前房/后房及未建模结构。前缘仍是旋转对称的教学约定，不是个人解剖校准；详见 [本轮结构复核](audits/20261102-retinal-anatomy/README.md)。专项入口：`node tests/retinal-anatomy-numeric.cjs` 和 `node tests/eye-3d-browser.cjs --anatomy`。

2026-11-02 显示修整：三维用独立的材质色板，不改变二维配色。剖切断面由当前组织轮廓三角化；房水、玻璃体空腔不填成实体断面。视网膜替换重合的内壁三角形，避免深度偏移在掠射角产生闪点。默认光路从已计算光线中选取中心及八个方向的边缘样本；“更多光路”仍显示全部。相机不改变这些光线的三维位置。

文字标注使用轻量的、仅供可见性判断的代理网格，实际点击结构仍与显示网格相交；代理不参与测量、光线追迹和绘制。标注与组织隐藏规则一致，标签按钮在旋转中保留 DOM 身份。正面关闭剖切后不透过前部组织显示视网膜标注。相机按钮移至二维/三维工具条，剖切控件留在画面下方。

专项入口：`node tests/eye-3d-browser.cjs --art`。在原有数值与三维回归外，检查断面不填入空腔、旋转共面、标签遮挡与选择、三主题三语布局以及回收。实际结果见 `audits/20261102-eye-art/`。修整前回退点：`refs/backup/20261102-before-eye-art`。

正常离线构建：`python tools/build.py`。仅升级第三方库时，才在 `vendor` 使用锁文件安装依赖并运行 `node build.cjs`；重新生成、审查许可与哈希清单。`node_modules` 与下载缓存不是发行内容。

新增验证入口：`node tests/eye-3d-numeric.cjs`、`node tests/eye-3d-browser.cjs`。浏览器测试继续使用现有受管配置和下载目录，退出后回收，不使用用户浏览器资料。

本轮前的完整相关源文件回退点：`refs/backup/20261101-before-eye-3d`（`b51a2ee14a1104dc7afdbcca88c734cf9647db0b`）。回退时只恢复本模块改动，再重建模块与父应用的发布副本；不要对整个工作树执行硬重置。实际验证记录见 `audits/20261101-eye-3d/README.md`。

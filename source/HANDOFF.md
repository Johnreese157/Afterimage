# 离线交接

2026-11-11 最终模块核对：当前仍交付 FE-100 主 HTML 与相对路径 `optics-lab/dist/OPTICS-LAB.html` 两个运行文件。修复独立实验室导入竞争与重试，保留主设备、存档和教学状态边界。以 [模块核对记录](audits/20261111-final-module-review/README.md) 和根目录 `DELIVERY-CURRENT.json` 的当前哈希为准；历史验收只对应其原日期，Tauri 与 BGM 尚未开发或验证。

2026-11-11 收尾修复：光学实验室新增离开与刷新保护；当前 FE-100 材料及三语操作说明已对齐；修复测试资源统计竞态并校准旧验收预期。正式验收、限制和回退依据见 [本轮修复记录](audits/20261111-pre-tauri-repairs/README.md)。下文有明确日期的旧结果属于历史记录。

2026-11-10 系统修复：构建改为可恢复发布；历史开发检查点支持显式无损归档；Optical Lab 导入撤销与学习记录同步；存档管理加入保留原件的损坏记录隔离；保存复用已校验的不可变历史。本轮专项验收、完整检查的失败项及回退快照见 [系统修复记录](audits/20261110-system-review/REPAIRS.md)。不得将专项通过理解为全套发布检查全部通过。

2026-11-10 当前定位：IRIS PRECISION / V / FE-100 独立教学模拟器。前台原设备手册引用已移除，原手册阅读区现为知识库。历史证据、兼容标识和 Git 未清除；本轮没有重新签发全套发布认证。交付与验证范围见[本轮记录](audits/20261110-independent-teaching/README.md)。


2026-11-10 日文整合：花园三语现统一为伊莉丝 `2.0.2-zh-20261110`；日文直接译自中文，不经英文转译。三语切换继续同一句，旧伊莉丝档案另存而不套用新图。当前交付、回退点与实际验证见[日文交付记录](audits/20261110-iris-japanese/README.md)。下文保留各自阶段的历史状态。


2026-11-09：当前入口仍为 `FE-100-LAB-v1.0.0.html`，session schema 1 / replay 23。沟槽校准证据检查变严，旧规则 22 玩家档案需确认迁移、复核并另存；不会覆盖原 Slot。另修复过期 A/B 失败干扰新结果与复盘镜像字段缺失。回退标签 `backup/targeted-repairs-20261109`。实际验证与未处理边界见[专项记录](audits/20261109-targeted-repair/README.md)，下面旧版哈希和规则号仅对应原日期。

2026-11-05 工具台关联修复：修复复盘字段缺失、尺寸图未随抛光变化、维护事务切换、历史截面／分析对应关系和报告完整性说明；校准工具内的操作复用原控制器。新增复验读数练习独立于设备状态，三语同步。回退点为 `backup/pre-tools-repair-20261105`。实际验收、构建哈希及剩余模型边界见 [工具台修复记录](audits/20261105-tools-repair/README.md)；以下旧记录仅对应各自版本。

2026-11-04 DATA SET 衔接与几何标注：读取轮廓后，未制块的当前眼可由原引导区直接返回 02；伊莉丝三语说明同步。G/T/B/P/C 与配镜／子片／EX 说明改为镜片外侧小字和细引线，保留真实定位关系。根 HTML 与 release 同步为 `cb397b91…`；专项、工作台和最终 74/74 门禁通过，存档浏览器两次中断及单独复跑如实记录在 [本轮说明](audits/20261104-layout-guidance/README.md)。

2026-11-04 镜框精修：独立塑形厚框外缘，补充玳瑁纹理、鼻梁、鼻托、铰链和无框固定件。镜片开口与核心算法保持。当前变更及验证见 [专项记录](audits/20261104-frame-detail/README.md)。

2026-11-03 镜框展示升级：工单完整预览、9 款缩略图选择、框型材质区分与描形外圈已接入；加工核心与存档契约未变。回退点 `backup/frame-art-20261103`。HTML 已同步为 `803bb112…`，镜框专项 10/10、最终回归 74/74 门禁通过。边界、修复经过及真实验证见 [镜框记录](audits/20261103-frame-art/README.md)；本轮没有重新发行 ZIP／EXE，也没有覆盖独立 AfterImage 副本。

2026-11-03：发布入口统一为 `FE-100-LAB-v1.0.0.html`，构建、活动测试与当前说明同步。安全清理与实际验证范围见 [清理与版本记录](RELEASE-CLEANUP-2026-11-03.md)。以下带日期的旧入口和哈希保留为历史事实。

2026-10-31 正式版：显示版本1.0.0，session 1 / replay 22，玩家封装2 / progress 4，数据库2。当前来源见 RELEASE-1.0.0.md；原1.0.0交付包保留为 `AFTERIMAGE-FE-100-LAB-v1.0.0-legacy-20261023.zip`，旧标签不移动。最终包与解包验证以当前 package-size.json 和 HANDOFF-VALIDATION.json 的哈希为准。

> 当前正式版本：**1.0.0**（2026-10-31）。当前功能、协议与验收入口见 [正式版说明](RELEASE-1.0.0.md)。下文带历史日期、版本或哈希的阶段记录保留原值，不代表当前构建验收。

2026-10-31 花园之外三语审校：统一英国英语拼写、日语机械术语，润色伊莉丝操作引导，纠正试验记录保存说明和部分按键引用。新增回退点 `backup/pre-ui-language-review-20261031`（`80ab09fa`）。原机标记、花园、设备算法及存档契约保持；范围见 [三语界面说明](BILINGUAL-INTERFACE.md)。最终完整回归 74/74 门禁、85 项工具自测通过，三语引导名称与窄屏布局已实际检查。当前入口 SHA-256：`587d9511685f82bcf0ccf83358e1db62f16ca5969b854c8d02dd333e3c61921f`，根目录与 release 一致；测试临时目录已回收。当前构建与实际验证以 TEST-RESULTS.md 为准，下段学习工具哈希为本次审校之前的记录。

2026-10-31 学习工具增补：按结算补练、分项记录、统一检索、持久试验笔记、工艺路线、检验返修练习的顺序接入。顶部新增“查找教材与工具”，结算与玩家总览连接现有教材和隔离示范；新文字具备中英日三语。玩家进度 schema 4 自动兼容旧版 1–3，设备 session、重放和评分不变。试验笔记随当前玩家存档保存，上限 20 份／4 MiB；记录后需成功保存才算写入，换工单保留，换存档隔离。最终完整回归 74/74 门禁通过，静态工具自测 85 项；已实际检查三语窄屏截图与数字对齐。入口 SHA-256：`8f4fff3befff4800840c5b9b667d115f94e8f2120ce5344fc3dca5d320cb606c`，根目录与 release 一致。详情与兼容限制见 [LEARNING-TOOLS.md](LEARNING-TOOLS.md)。代码回退点 `backup/pre-learning-tools-20261031`（`0c6baa75`）；旧代码不一定能读取升级后的玩家存档，请保留升级前备份。本轮没有新 ZIP／EXE。

2026-10-30 花园三语语义审校 1.2.1：修正错义、直译、人物立场和前后衔接，产品仅三份剧本变化；节点、回访、设备及存储不变。章节逻辑和离线 Edge 各 8/8 通过，入口 HTML 已同步。具体修订和实际验证见 GARDEN-LANGUAGE-REVIEW.md、GARDEN-VALIDATION.md。旧 1.2.0 位置按既有内容迁移回到话题列表，保留有效已聊话题。回退点 backup/pre-garden-language-20261030（8fc6274a）。无新 ZIP／EXE 或全项目认证。

2026-10-30 花园人物修订 1.2.0：三语完整场景已重写，新增按实际完成分支触发的回访与对应续谈。根入口与 release 已同步；原设备会话、评分及存储字段不变。旧内容阅读位置按既有迁移策略回到话题列表，不自动覆盖存档。章节逻辑、离线 Edge 及七套接入检查通过，实际范围、失败重跑和限制见 GARDEN-VALIDATION.md，人物与审读记录见 GARDEN-CHARACTER-REVISION.md。回退点 backup/pre-garden-character-20261030（e6d22c7b）。没有新 ZIP／EXE 或全项目发布认证。

2026-10-30 花园对白修订 1.1.1：三语开场、个人交流、铁路与开发故事逐项自然化，当前 149 拍、32 选项，原有对话图不变；产品改动仅三份剧本。实际 HTML 已更新，章节逻辑与离线 Edge 各 8/8 通过。编辑与验证见 GARDEN-NATURAL-REVIEW.md、GARDEN-VALIDATION.md。旧版阅读位置按既有内容迁移处理，回退点 backup/pre-garden-natural-20261030（241f8df8）。未生成新 ZIP／EXE，以下版本记录不代表当前全项目认证。

2026-10-30 花园场景重编 1.1.0：三语完整故事改为连续场景和有内容的回应，183 拍、32 个选项；常驻话题入口与手动存档保留。逐项整改见 GARDEN-SCENE-REVIEW.md，实际验证见 GARDEN-VALIDATION.md 顶部。根入口 FE-100-LAB-v0.7.0.html 已重建，与最终浏览器被测构建哈希一致。旧档保留已聊话题并回到话题列表；运行时只改姿势映射，设备与存储不变。回退点 backup/pre-garden-scenes-20261030（e1ef80a1）。未重新生成 ZIP／EXE；以下版本段落及完整测试证据是历史记录。

2026-10-30 花园对话修订 1.0.1：按用户授权同步改进中文、英文、日文的开场和分支衔接，原稿保留在 a56cea77；说明见 source/GARDEN-COPY-REVIEW.md（维护副本中为 GARDEN-COPY-REVIEW.md），本轮实际验证见 source/GARDEN-VALIDATION.md 顶部。旧档保留已聊话题并返回话题列表；设备与存储实现未改。回退点 backup/pre-garden-copy-20261030。

2026-10-30 花园完整章节：本地终端「08 花园」可阅读全部中文原稿及英文／日文译稿，通过当前玩家档案手动保存章节进度。说明见 source/GARDEN.md（维护副本中为 GARDEN.md），实际局部验证见 GARDEN-VALIDATION.md。回退点 backup/pre-garden-story-20261030（929d455f）。本轮不生成新的交付 ZIP／EXE，也不将下文旧完整测试证据视为本次构建的完整认证。

2026-10-28 玩家持续进度位于 `feature/player-progress-20261027`，源码回退点 `backup/pre-player-progress-20261027`（`e3408294`）。同槽多工单／模式、当前存档总览、完整历史及双眼主动结算见 PLAYER-PROGRESS.md。新外层存档 schema 2，原 session schema 1／重放规则 22 不变；旧代码无法读取新玩家封装，回退必须保留原档与完整玩家备份。下文日期段落是历史交付记录；本轮状态以当前 TEST-RESULTS.md 和包外 HANDOFF-VALIDATION.json 为准。

2026-10-26 同屏说明更新位于 `feature/contextual-guidance-20261026`，回退点为 `backup/pre-contextual-guidance-20261026`（`a68a76b9`）。左侧观察／当前说明／手册与右侧原机操作台共用固定布局；深层工具仍使用覆盖页。具体入口、依赖边界、实际验收与未测范围见 UI-REORGANIZATION-PLAN.md。显示版本仍为 1.0.3，本轮交付身份以当前 release-manifest.json、package-size.json 和包外 HANDOFF-VALIDATION.json 的哈希为准；旧 `v1.0.3` Git 标签及其 RELEASE-1.0.3-IDENTITY.json 是历史发布记录，不移动旧标签。


2026-10-24 工作台整理位于 `feature/workspace-ui-reorganization`，迁移前检查点为 `backup/pre-ui-reorganization-20261024`（`eda669fb`），仓库旁的 `backups/FE-100-pre-ui-reorganization-20261024.bundle` 保留独立完整历史备份。工位、覆盖层、原功能去向及回退步骤见 UI-REORGANIZATION-PLAN.md。新增工作台专项也进入解包验证；最终通过与否仍以匹配交付包哈希的 `source/deliverables/HANDOFF-VALIDATION.json` 为准。

2026-10-23 三语更新位于 `feature/bilingual-interface`。本地终端的“设置 → 系统语言”可选择中文、英文或日文；教材核对、同名参数的上下文处理及用户内容保护见 BILINGUAL-INTERFACE.md。当前验证数量与发布哈希以 TEST-RESULTS.md 为准；下文数量为阶段记录。

Phase II 已完成局部基础设施加固。依赖地图、状态所有权见 ARCHITECTURE.md；故障复现、实际修改、保留项和后续建议见 PHASE-II-AUDIT.md。该阶段分支为 `hardening/afterimage-phase-ii`；Phase II 检查点验证为 59/59 门禁、656 组逻辑／浏览器断言及 20 项 Python 工具测试。后续修改的当前验证以 TEST-RESULTS.md 为准。

启动路由已修正：每次新开或刷新都先播放 Boot，再进入 LOCAL TERMINAL；保留在地址栏的工作台／试验台 Hash 不再绕过菜单。完成时替换当前历史记录；进入菜单后仍可正常导航、前进和后退，不发送 RESET。

启动场景保持：每次打开先显示覆盖完整可视区域的 3 秒动画，快速双击鼠标左键可跳过；也可按 Enter／Space／Escape，返回主页不重播。诊断文字逐字逐行输出；LOCAL TERMINAL 同样全屏覆盖并持续呈现轨道与光束动画。两个场景均不露出其他页面；源码、发布入口和执行证据的哈希已绑定。

2026-10-23：已接入 AFTERIMAGE shell v0.1。原入口先显示 Boot／Main Menu；建立操作员后可手动 Save／Load 多个 Slot。默认 BROWSER LOCAL 已在真实离线 Edge 中验证完整关闭／重开恢复；普通目录选择、授权持久化与重连仍需交互验收，不可与浏览器后端的成功混为一谈。来源和当前发布哈希见 TEST-RESULTS.md；应用边界、数据格式及限制见 SYSTEM-SHELL.md、SAVE-SYSTEM.md。Phase I 检查点为 `ea4af20`；Phase II 不改写设备引擎和 session 契约。

2026-10-21 更新：第二页“试验台”现有组合试验、锁定基准、参数扫描、A/B 和导出；描形与维护动画、棱镜光束及教学说明的累计修改一并进入本地 Git。先读 CHANGELOG.md、TEACHING-AUDIT-2026-10-21.md；AUDIT-2026-10-21.md 保留软件一致性审计的阶段证据。当前 HTML 与测试状态仍以 CURRENT-FACTS.md、TEST-RESULTS.md 和 release-manifest.json 为准。

历史FE-100阶段进入维护来源与离线入口时为规则20／显示0.9.0。先读 PLB2R-ROADMAP 获取操作入口、手册依据及未确认项。打开「抛光操作、校准与复测」可运行校准示范，Wheel dressing 选抛光轮可走 WA4000 流程；切换型号会建立新练习，先保存旧记录。

普通使用：直接打开包根目录的 `FE-100-LAB-v1.0.0.html`，无需安装或服务器。当前自动验证采用 Windows Edge 156 的真实 file:// 离线首载；本轮没有人工双击或工具栏缩放记录。

维护工具：已验证 Python 3.14.2、Node 24.12.0、Windows Edge 156.0.4314.42。无 npm 安装。格式化工具依赖该 Node 自带 Acorn，仅开发时使用；其他 Node 版本内嵌解析器可能不同，不自动下载替代品。

在 `source` 目录执行：

```powershell
python build.py --sync-entry
python verify.py --jobs 3 --timeout 600
python package.py
python handoff.py
```

build 从 `project.json` 和 `src/` 组装独立 HTML、CSP、CURRENT-FACTS 和 CODE-MAP；同一来源可逐字节重建。verify 实际执行注册套件，先检查语法和发布工具负测，再并行最多三组，结果逐项记录命令、目标哈希、测试/源码哈希、时间、退出码。失败、缺工具、没运行分别为 FAILED/BLOCKED/NOT_RUN；旧证据保留在 test-results/history。static-only 不能制造运行时通过。

package 拒绝未构建源码、不同入口、损坏基线、缺失/过期/失败结果。`--metadata-only` 只整理既有证据，不执行测试。不要编辑 JSON 的 passed、预期断言数或测试答案来发布。verificationComplete 的范围明确是维护中的自动套件；人工和真实设备范围另列未验证。

定位：先读 CURRENT-FACTS、CODE-MAP、CONTRACTS；问题/验证状态见 REPAIR-STATUS 和 repair-issues.json。源文件是 `src/`，不要只修改根 HTML。规则 17 失败原件与真实旧存档保持在 baseline/repair-rule17 和 tests/fixtures；旧规则 5–18 迁移须明确确认。

规则 19 整合提交为 `a0e1526`；文档一致性修正单独提交，沿当前修复分支继续维护。当前教学功能、未实现范围与 RC 未验收项以 RC-CLOSURE.md 为准。当前文件名v0.7.0、显示1.0.2、存档schema1和replay21 是不同身份，不能只为了让编号看起来一致而改名或迁移存档。

仓库根目录和维护目录保留双份说明，便于直接使用与独立维护交接。普通说明应内容相同；根 CODE-MAP 的源码链接加 `source/`，根 TEST-RESULTS 的证据链接加 `source/`，这两处是有意差异。生成文件由 build/package 更新，不手填通过结果。只修改说明时需检查文档副本、链接、源码事实与现存执行证据仍匹配，再重新封包、解包验证；不把读取旧套件结果说成重新执行了全套测试。

Git 的验证输入路径保留原字节，详见 `.gitattributes` 与 GIT-WORKFLOW.md。交接不仅比较工作目录，还比较提交对象和 sourceHashes；不要通过自动换行转换改变已验收输入，再继续沿用旧执行记录。ZIP 维护工程保留源码原字节，不依赖 Git 才能重建。

回退：本地修复分支保留拆分提交，不重写旧历史。包内 `changes-repair.patch` 供审查，原样 17 HTML 供复现；正常使用应打开包根修复后的入口。不要把历史 HTML 的旧测试当作当前通过。

解包验证记录在外部 deliverables/HANDOFF-VALIDATION.json，绑定 ZIP 与 HTML 哈希，避免 ZIP 内记录自身哈希的循环。交接包包含当前日志、截图、源码、夹具及基线，不包含个人浏览器配置。重新执行浏览器套件会生成新的独立配置；不得复用个人浏览器数据。

包内 `test-results/clean-unpack.json` 保留此前一次实际解包重建和关键流程记录；HTML 与 ZIP 哈希只对应该次验证包，不作为新发布的通过凭据。最终 ZIP 哈希以外部 HANDOFF-VALIDATION.json 为准。审查差异 `changes-repair.patch` 排除单独随包保留的基线、原始结果及带运行时间的生成报告，便于集中审查代码和说明。

已知剩余范围：原审计附件缺失，完整旧审计证据不能重建；Firefox/Safari/Chrome 与人工缩放需在对应环境独立验收。教学轨迹和补偿模型不能作为真实设备校准或成品质检凭证。


Test artifact ownership, output paths, retention and cleanup commands: [ARTIFACT-LIFECYCLE.md](ARTIFACT-LIFECYCLE.md).

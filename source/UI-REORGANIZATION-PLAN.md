# AFTERIMAGE workspace reorganization

> 当前正式版本：**1.0.0**（2026-10-31）。当前功能、协议与验收入口见 [正式版说明](RELEASE-1.0.0.md)。下文带历史日期、版本或哈希的阶段记录保留原值，不代表当前构建验收。


## 2026-10-31 · Tool navigation update

Tool overlays now keep one browser-history entry for each distinct panel. Esc
and right-click outside editable fields return one level. The visible return
button is removed; focus starts on the tool heading. The last step returns to the original page, including
its scroll position and entry focus. Browser Back/Forward follow the same path.
Panel nodes and unsent form values are retained. Long-held Escape cannot skip
levels; nested native dialogs close before the tools layer. Input fields keep
their native editing context menu. Navigation never resets the device session.
Programmatic exits used by teaching/reveal still return to the workbench.

Rollback checkpoint: `backup/pre-tool-navigation-20261031` identifies the prior
committed base; it does not include unrelated pending Garden edits. Focused
navigation evidence: `test-results/workspace-navigation/20261031T132944Z/`.
The remaining verification scope follows the repository selection policy.

## Scope and rollback

Authorized on 2026-10-24. The workstation keeps observation and controls together.
Auxiliary material opens above it in a modal layer, rather than extending its layout.
Original device legends, branding, simulation, session format and storage contracts stay intact.

Baseline: `eda669fbc57eadb607172cbeab087d4f54e37524`.
Git checkpoint: `backup/pre-ui-reorganization-20261024`.
Independent, verified complete-history bundle: `../backups/LE-9000-pre-ui-reorganization-20261024.bundle`.
Implementation branch: `feature/workspace-ui-reorganization`.
To return to the baseline, preserve any uncommitted work first, then switch to the backup branch.
No reset or history rewrite is needed.

## Delivery path

| Phase | Work | Status / evidence |
| --- | --- | --- |
| P0 | Verify repository; backup; function inventory | Complete: clean baseline; bundle verified by Git |
| P1 | Workspace, workstation navigation and modal layer | Implemented; dedicated browser interaction checks passed |
| P2 | Move existing controls; retain unique nodes and listeners | Implemented; unique IDs and migrated controls checked in browser |
| P3 | State-driven observation, pinning, status, simultaneous operations | Implemented; concurrent tracing/machining, pinning and both stop paths passed |
| P4 | Teaching and tools, all three languages, focus and navigation | Implemented; three-language layout, focus, history and demo restoration passed |
| P5 | Browser interaction, layout and simulation regressions | Complete: 62/62 gates, including the 20 Python release-tool tests |
| P6 | Rebuild, evidence, offline package, handoff and commits | Completion record: external `source/deliverables/HANDOFF-VALIDATION.json` and the implementation branch commit |

## Function migration inventory

| Existing feature | Destination | Preservation requirement |
| --- | --- | --- |
| Case/mode selection, custom job, reset | Work order layer | Existing dirty-state guard |
| Target values and current eye | Compact persistent reference card | Targets never copied into device inputs |
| Full prescription and sample properties | Work order layer | User content and all reference data retained |
| Save, save as, status | Persistent workspace toolbar | Actual storage completion clears dirty state |
| JSON import/export and old-format recovery | Work order layer | Existing session contract and async guards |
| Profiles and slots | Existing saves page | Inventory and delete/recovery behavior retained |
| Trace source, installation, original L/both/R keys | Tracing station | Original controls; tracing independent of machining |
| Blocking, cup, attachment and new blank | Blocking station | Existing validation; no automatic parameter changes |
| LCD, original keypad, handling controls | Edging station | Original legends/fonts; LCD and keys adjacent |
| Tracer/mechanical animation and geometry | Left observation area | Follow operation or pin view; source labels retained |
| Enlarged preview | Modal layer | Move the same view; close restores position and focus |
| Current instruction and device feedback | Persistent workspace feedback | Errors, waiting and stop conditions remain visible |
| Workflow and full practice coach | Teaching layer | No answers revealed in independent practice |
| Section and machining geometry | Section layer | Required confirmation remains available while awaiting |
| Inspection and review submission | Inspection station | Existing answer locking and frozen records |
| Optical/material assessment, comparison, history/report | Inspection layers | Historical results distinguished from current preview |
| Polishing, maintenance, daily care, faults, size/bevel tools | Categorized tools layer | Every former control remains accessible |
| Tracing-error experiments and calibration | Tools layer | Calibration can still use original tracing keys |
| Topics, key help and demos | Teaching layer / existing demo bar | No unintended device actions; demo exit restores practice |
| Settings, support, parameter experiment | Existing dialogs/page | Routes, language, offline operation retained |

## Implementation boundaries

- The workspace owns only station, view, pin and overlay state. The app closure owns the sole active controller.
- Moving/opening/closing views must not dispatch RESET, mutate parameters or create device snapshots.
- Modal content reuses the original DOM nodes; no duplicate IDs, handlers or parallel controls.
- Overlay visibility never gates simulation ticks. Navigation away from the workbench retains existing pause rules.
- Keep STOP reachable in a layer while processing; preserve the original device validation and help/demo policy.
- Awaiting confirmation, stopped/coasting and completed states remain meaningful without animation.
- Manual inspection must not be stolen by background tracing or machining. Both activities remain visible in status.
- Modal close restores focus, scroll and draft inputs. Browser Back closes the layer before leaving the workstation.
- New application labels support Chinese, English and Japanese; native device legends remain unchanged.

## Verification requirements

Test desktop content viewports 1366×768, 1440×900 and 1920×1080; effective 125%/150% zoom and narrow reflow.
Check trusted pointer/keyboard access, focus return, Escape/Back, nested dialogs, original keypad and typography.
Exercise tracing, blocking, mounting, processing, awaiting confirmation, STOP/resume, completion and inspection;
also simultaneous tracing, demos, dirty saves and legacy import. Compare authoritative payloads for paused UI-only
actions and deterministic event sequences for running operations. Adapt obsolete layout assertions explicitly;
do not remove behavioral or session checks to make a suite pass.

Only report environments and APIs actually tested. Performance claims need measurements. Final deliverables
must share the built release hash and pass the maintained verification and extracted-package handoff.

## Review notes

Follow-up visual audit on 2026-10-24: the current candidate passes 63/63 gates,
including a new 10-group visual suite. The issue list and verified boundaries are
in [UI-VISUAL-AUDIT.md](source/UI-VISUAL-AUDIT.md). The pre-fix checkpoint is
`backup/pre-visual-layout-fix-20261024` (`b651fd8e`).

- `source/src/workspace.js` composes the existing controls and owns presentation state only.
  `LAB.application.reveal(selector)` exposes the relevant station or layer without a device event.
- The original DOM adapter does not implement browser layout or native dialogs. Its device tests
  explicitly substitute the workspace composition root with a null adapter; the actual module is
  tested in the offline Edge release, including trusted pointer/keyboard interaction.
- The former workorder, panel alignment, learning-layout and sticky-sidebar checks now verify the
  new destinations. Their case coverage, device workflows, native-key checks and state invariants
  remain; old requirements to keep every column visible are intentionally replaced.
- Initial regression exposed real integration issues: native history focus restoration, scrollbar
  reflow, a missing preview placeholder, hidden SVG typography fitting, and demo restoration of
  details now outside `main`. These were corrected in their owning presentation/lifecycle code.
- Desktop test viewports are CSS content dimensions. Smaller effective viewports exercise zoom-like
  reflow; they do not certify native browser zoom or browsers other than those recorded in evidence.

- Additional visual review caught a stale translated case title and inherited cross-axis alignment
  that narrowed the workspace after station changes; both were corrected and given regressions.
- Compact operation feedback uses a bounded scroll area; expanded feedback grows to show all text.
  Narrow layouts may grow vertically as instructions wrap, while retaining viewport width.

- Final integration checks also corrected modal-dismissal auto-follow overriding an explicit
  preview destination, and moved mechanical height limits to the aspect-ratio container rather
  than clamping its SVG. Inspection badges reserve space for all three language labels.

## Final candidate evidence

- Release SHA-256: `2c7e8d50471ce6d7d31df566a414b47d874b86002adb72272d2380d694801780`.
- `python verify.py`: 62/62 maintained gates passed (25 logic, 36 browser, one static/tool gate).
  The tool gate includes 20 passing Python tests. Runtime evidence is bound to the source and test hashes.
- Windows Edge offline `file://`, with headless browser interaction and trusted CDP pointer/keyboard input.
  Desktop content sizes include 1366x768, 1440x900 and 1920x1080; narrow and effective zoom reflow
  are also checked. Chinese, English and Japanese preserve original device legends.
- Visual review covered the desktop workstation, three-language compact desktop, enlarged preview,
  long work order, concurrent stopped operations, pending section confirmation and inspection.
- Source-to-package verification runs `python handoff.py`: fresh extraction, byte-identical rebuild,
  metadata checks and nine selected browser suites including the new workspace suite. Its actual result
  is stored outside the ZIP in `source/deliverables/HANDOFF-VALIDATION.json`, bound to that ZIP hash.
- No certification of other browsers, native toolbar zoom, real-directory permission UI, Windows EXE
  or physical device behavior is implied. No performance improvement is claimed.

---

## 2026-10-26：同屏说明与交互整合工程顺序单

**状态：已实施，本机完整自动验收通过。** 以下保留审阅时确定的工程顺序与验收标准；本轮实际结果与交付身份见本节末尾的实施记录。上文的历史哈希与通过数量不代表本轮通过。

审阅时仓库基点：`2481fef6bf7347112a341879f3d47e9907ce4807`；整理前工作树干净。审阅稿提交为 `a68a76b9f0bc79aeb8b6dee6a7ab32b5c06e336a`。实施从该点建立 `backup/pre-contextual-guidance-20261026` 与 `feature/contextual-guidance-20261026`；没有修改产品版本。

### 一、目标与范围

目标：让学员在稳定的工作台上完成“看要求 → 查当前说明 → 操作 → 理解反馈 → 继续”，减少寻找入口、关闭说明后重新定位机器和上下滚动页面的次数。

本轮调整一个现有设计约定：日常步骤、面板说明和教材查阅进入左侧非模态内容窗口，允许边读边操作；完整资料、大图、记录和复杂工具仍使用覆盖层。左右主布局不会因打开日常说明而重新排列。

保留原厂按键、铭牌、LCD 字样与字体；保留 AFTERIMAGE 品牌、三种语言、三种主题及现有机器行为。原厂界面与应用说明各自遵循现有字体角色，不再施加全局字体替换。用户内容、JSON 字段、存档格式与现有兼容规则不变。

本轮不扩展设备能力、不重写加工算法、不增加角色对话系统，也不顺带重构启动、存储后端或版本号。若发现阻断 UI 的核心缺陷，单独记录根因、影响和修复范围，再按验证政策处理。

### 二、目标界面与功能归属

| 区域 | 常驻内容／访问方式 | 约束 |
| --- | --- | --- |
| 顶部工单与状态 | 当前练习、眼别、关键要求、保存状态；完整工单按需打开 | 工单值不自动填入机器，不把要求值与实际输入混淆 |
| 左侧：观察 | 几何预览、机械动作、当前／已完成工件 | 复用现有视图；观察固定与阅读固定是不同偏好 |
| 左侧：当前说明 | 当前任务、相关操作、必要条件、原因、手册出处 | 可边读边操作；内容依据实际状态，不能只依据最后一次点击 |
| 左侧：手册 | 现有教材按任务、参数／按键、原厂章节组织 | 手选章节进入固定阅读；保留阅读位置，提供返回当前说明入口 |
| 右侧：操作台 | 原厂 LCD、按键和当前工位必要操作 | 操作位置稳定；设备原有校验与按键行为保留 |
| 底部：即时反馈 | 当前状态、最近操作结果；引导模式下的下一步 | 机器反馈与教学解释分清；长说明在左侧展开 |
| 深层覆盖页 | 完整资料、大图、工具、记录与复盘 | 不挤开主页；关闭恢复焦点、位置和草稿；运行时 STOP 可达 |

迁移表必须逐项登记现有入口及新目的地：步骤说明、面板说明、教材、按键帮助、示范、截面、工单、工具、检查／复盘、记录。未完成迁移的入口继续可用；新入口验证后才移除重复入口。按键帮助与示范的操作限制保留，不能把“普通说明可边看边做”扩展成所有特殊模式均可操机。

桌面先验证 1366×768、1440×900、1920×1080 的浏览器内容区。窄屏采用明确的“说明／操作”页面切换，保留状态与停止入口；不承诺在手机宽度同时塞入两列。只在必要容器内滚动，避免正文、外框和整页形成多层竞争滚动。

### 三、先固定交互契约

| 编号 | 契约 | 必须验证的结果 |
| --- | --- | --- |
| C01 | 唯一活动控制器 | 阅读、切页、固定、展开不发送设备事件，不改变参数、工件、历史、dirty 或加工快照 |
| C02 | 跟随当前操作 | 同一实际状态下，鼠标按钮、键盘和既有导航入口得到一致说明；被拒绝的操作不推进教学阶段 |
| C03 | 固定阅读本页 | 手选主题后后续按键、后台描形和加工进度不替换正文；状态栏继续更新，一次操作可返回当前说明 |
| C04 | 分离观察与阅读偏好 | 固定几何图不等于固定教材；更新教材不擅自切换观察画面，不自动抢占当前主栏目 |
| C05 | 事件优先级 | 设备阻碍／待确认状态持续可见；当前工位说明、所选参数说明与后台任务分清，不能相互覆盖或漏报 |
| C06 | 连续运行 | 阅读和展开不暂停加工；运行、减速、停止、等待与完成分别呈现，不能把动画结束当作设备确认 |
| C07 | 阅读与键盘 | 自动更新不抢焦点；正文的滚动键、输入框按键不会误操机器；机器区域保留现有快捷键约定 |
| C08 | 独立练习 | 当前眼、当前工件及对应已提交记录共同决定可见内容；新容器、摘要、推荐与历史入口均沿用答案限制 |
| C09 | 会话替换与恢复 | 换眼、换工单、载入存档、RESET、示范进入／退出重新绑定上下文；过期结果不得写回当前阅读与状态 |
| C10 | 三语三主题 | 应用文案完整翻译、术语按原厂资料核对；原厂标记保留，主题不会改变交互含义或遮蔽状态 |

建议的生命周期默认值：

- 同一练习内切换栏目，保留各页阅读位置、折叠状态和草稿；后台进度只更新必要读数，不重新渲染整篇正文。
- 切换语言或主题保留逻辑主题、跟随／固定偏好及阅读锚点；旧锚点失效时回到对应章节标题，不保留错误像素位置。
- 新建／载入／重置练习后重新计算当前说明，清除旧练习专属解释；用户主动固定的通用手册章节可保留，并明确区分“手册”与“当前练习”。观察仍遵守原有新会话规则。
- 示范使用临时上下文，退出恢复用户的阅读偏好与位置；恢复后以真实设备状态更新状态栏。
- 普通栏目切换不不断增加浏览器历史；保留既有页面路由、旧地址、Escape／Back 关闭覆盖层及焦点返回语义。实现前列出旧入口到新栏目／覆盖页的映射。

### 四、工程执行顺序

各阶段按表中依赖推进；每一阶段只在对应产出和验收有真实证据后标为完成。内容整理、测试映射和视觉草图可以并行，设备上下文接线与集成验收依次执行。

| 阶段 | 前置 | 要做的工作 | 可审查产出与完成条件 | 审阅时状态 |
| --- | --- | --- | --- | --- |
| P0 基线与回退 | 审阅完成 | 核对实际源码、Git、构建及证据；保存现有工作；从实施当日 HEAD 建立回退引用和独立 Git bundle，并验证 bundle；记录 HTML 哈希与存档导出方式 | 回退引用、bundle 路径／校验、源码与入口清单；不会回退到依赖修复之前 | 待实施 |
| P1 功能与交互映射 | P0 | 完成入口迁移清单、上下文优先级、阅读生命周期、桌面／窄屏草图；登记教学文本出处及旧测试契约 | 每个旧入口均有目的地；C01–C10 有对应验收场景；旧方案变化明确 | 待实施 |
| P2 只读上下文与阅读状态 | P1 | 复用 guidance／practice／现有反馈，统一当前说明投影；加入跟随、手动主题与阅读锚点等 UI 状态；复用会话失效机制 | 鼠标与键盘结果一致；无第二套设备状态、教学规则或并行文案；失败动作不推进步骤；独立练习过滤从此阶段生效 | 待实施 |
| P3 固定窗口与入口接线 | P2 | 建立左侧三个栏目、固定右侧操作台与简短反馈；移动现有节点；接通教学入口、按键帮助、示范、焦点和覆盖页返回 | 阅读时可正常操机；无重复 ID／监听器／控制项；自动更新不抢焦点；首次可操作候选可构建 | 待实施 |
| P4 一条完整操作流程 | P3 | 走通描形 → DATA SET → 定位制块 → 装夹 → 启动 → 确认／停止恢复 → 完成检查；同时验证引导与独立练习 | 关键步骤不需关闭说明才能操作；状态、错误原因和下一步一致；主布局稳定；形成第一个可回退的完整候选 | 待实施 |
| P5 扩展与生命周期 | P4 | 接入其他描形来源、参数页、维护／校准、修边、示范、复盘；验证双任务、左右眼、工单／存档替换 | 无旧入口失联；后台任务不抢阅读；旧记录不能解锁新工件答案；保存及恢复契约不变 | 待实施 |
| P6 美术、语言与响应式 | P5；基础尺寸在 P1/P3 已约束 | 统一间距、边框、正文层级和状态颜色；处理三语长文本、窄屏与减少动态效果；实际检查原厂字样、主题、读数和动画 | 三语×三主题的主界面及关键状态均有截图和人工记录；无截断、重叠、拉伸或操作位移；原机字体无回归 | 待实施 |
| P7 集成与使用验证 | P6 | 按变化范围执行相关／完整检查；复测旧行为、真实指针键盘、导航和存档；对照基线走相同操作任务 | 自动结果与手工观察分开记录；严重问题关闭；没有把未测试环境或学习效果写成已验证 | 待实施 |
| P8 构建与交付 | P7 | 同步维护源码与单文件入口；完整发布验收、离线打包与解包验证；更新使用说明、迁移表和真实证据；提交阶段记录 | 交付字节与验收哈希对应；回退说明可执行；版本按届时发布安排处理，不在本计划中提前升级 | 待实施 |

P4 是第一轮可用性检查点：先验证主要操作是否顺畅，再扩展所有工具。若发现左右区域分配或跟随规则仍让用户频繁找说明，应在此修正，避免先全面换美术再返工。实施期间每个可构建阶段形成独立提交；审阅稿本身不创建实现提交。

### 五、模块责任与改动边界

以下源码路径均相对仓库根目录；具体新函数或文件名由 P1 的接口清单确定，不预先假定尚不存在的模块。

| 位置 | 本轮责任 | 禁止混入的责任 |
| --- | --- | --- |
| `source/src/workspace.js` | 布局、栏目、阅读偏好、导航与焦点 | 设备判定、加工计时、存档序列化 |
| `source/src/app.js` | 唯一 controller/state 到界面的受控接线、会话与示范生命周期 | 在按钮点击处各自新增一套自动翻页逻辑 |
| `source/src/guidance.js`、`practice.js` | 复用现有状态说明、步骤与出处；必要时补齐只读上下文表达 | 因显示需要放宽设备校验，或按翻译后的字符串判断状态 |
| `source/src/shell.html`、`styles.css`、现有语言资源 | 容器与语义结构、响应式、主题及翻译 | 全局覆盖原厂字体、复制原机控制项或为每种语言做独立规则 |
| 现有教学内容、手册审计资料 | 把同一知识组织成摘要、原因、操作和出处 | 凭空增加原厂规则或把教学近似写成设备实测 |
| `source/tests/` 中相关套件 | 迁移旧布局契约，补充上下文、阅读与可操作性证据 | 删除旧行为检查来适应新布局，或用静态截图代替实际交互 |

### 六、验收清单

以下为审阅时的验收清单；最终完成状态、对应证据和未验证边界统一记录在末尾，避免将历史清单误当成当前认证。

- [ ] 正常流程：描形完成与 DATA SET 载入明确区分；当前说明与实际眼别、来源、工件和阶段一致。
- [ ] 受阻流程：实际设备拒绝启动时，显示正确原因；点击 START 本身不被计为已经开始。
- [ ] 等待流程：截面确认和 STOP／恢复继续使用原设备校验，阅读和动画加速不能跳过确认。
- [ ] 同时运行：描形与加工各有准确状态及停止入口；固定阅读不被后台任务抢走。
- [ ] 阅读流程：手选主题、返回当前说明、切换栏目、语言／主题变化均保留约定的阅读状态。
- [ ] 键盘与指针：真实点击、Tab、机器快捷键、正文滚动、输入草稿、Escape／Back 和焦点返回均符合契约。
- [ ] 生命周期：新练习、换眼、新工件、载入旧档、切操作员、RESET、示范进入／退出无过期说明残留；原 dirty guard 保留。
- [ ] 独立练习：提交前、只提交另一眼、提交旧工件、加工中／停止／待确认时，所有新入口均不越过答案限制。
- [ ] 数据不变性：静止状态比较 UI 操作前后的权威会话数据；运行状态比较相同设备事件／tick 序列，避免把自然进度误判为 UI 修改。
- [ ] 布局与美术：三语×三主题；桌面内容尺寸、窄屏、长文本、减少动态效果；原厂按键与 LCD 字体不变，必要状态不靠颜色单独表达。
- [ ] 兼容入口：全部旧教学链接、工具入口、示范定位和真实覆盖页均可达；不重复挂载节点或事件。
- [ ] 交付：构建、发布验收及解包检查针对同一份交付字节；未执行项、人工判断和环境限制单独列出。

可用性比较使用相同病例、起始状态与操作任务，记录：为查基本说明离开操作区的次数、开关覆盖页次数、整页滚动次数、找不到下一步的位置、误操作及完成时间。先建立基线，再报告候选数据，不预设“提升百分比”。开发者走查只能证明所测任务可完成；新手学习效果需实际新学员观察，未开展时明确列为未验证。

### 七、验证调度与交付要求

遵循 `AGENTS.md` 与 `VERIFICATION-POLICY.md`，不调整现有检测项目和通过含义：

1. 实施中执行验证前，先在 `source/` 执行 `python verify_changed.py --plan`，核对累计变更、范围与理由；再调试并定向复测受影响行为，专项通过后执行计划要求的完整范围。输入发生变化时重新查看计划。
2. `related` 执行 `python verify_changed.py`；`none` 才按政策免于重复软件检查；`full` 按政策执行完整验证。共享模块、新输入或策略变化不能自报低风险而跳过。
3. 旧测试中“教材必须位于 dialog”的断言要登记为“旧布局要求 → 新交互要求”，保留会话不变性、唯一节点、键盘、示范恢复、三语及原机行为验收。任何断言数量变化必须显式说明并依维护规则处理，不能静默删减。
4. 样式必须实际检查页面；改动教学含义必须核对手册与原有审计资料。有效视口缩小的检查与真实浏览器缩放分别报告。
5. 正式交付时使用现有入口：`python build.py --sync-entry`、`python verify.py --jobs 3 --timeout 600`、`python package.py`、`python handoff.py`。若需正式完整验收，避免先在开发副本执行同一轮全量再重复一次仅为生成报告；修复导致输入变化时按政策复验。
6. 局部通过、历史报告和截图不能拼成当前版本的完整发布认证；不提前写固定门禁数量或“全部通过”。

审阅阶段只更新了计划文档，没有实施产品修改或宣称发布认证。实施阶段重新运行规划器；两份 `UI-REORGANIZATION-PLAN.md` 不属于当前政策的精确文档豁免，仍按实际选择的全量范围验证，没有修改白名单。

### 八、回退与风险处理

- P0 从实施当日最新状态建立回退点，不能用旧的 2026-10-24 回退点覆盖后续依赖与存档修复。
- P4、P6、P8 保存对应的阶段提交、截图与验证记录。回退时保持源码、构建入口和测试契约配套；需要交付旧候选时使用其匹配证据，不能沿用新候选报告。
- 回退前保留未提交工作及用户存档；使用备份分支／独立检出，避免破坏性重置。Git bundle 不包含浏览器存档和未跟踪文件，二者分别保留。
- 本轮不改变存档或数据库版本；若实施中发现必须变更，则作为独立议题重新评估兼容、迁移和回退限制，不混入 UI 阶段。
- 主要风险：自动跟随打断阅读、输入焦点误触机器、独立练习泄露答案、并行任务显示串线、长文本挤压操作台、DOM 迁移造成重复事件。对应措施分别是 C02–C09 与上面的真实交互验收，不以整体换皮代替解决。

### 九、参考依据与适用边界

借鉴的是固定工作场景、参考与控制项对应、操作后的相关反馈；不把像素风或霓虹配色当作教学效果保证。

- [Christopher Ortiz 美术访谈，Siliconera，2014](https://www.siliconera.com/va-11-hall-designer-japanese-cyberpunk-influenced-game/)：确认 PC-98 美术影响；不作为具体布局经过可用性实验的证据。
- [Fernando Damas 调酒机制访谈，Game Developer，2016](https://www.gamedeveloper.com/design/a-breakdown-of-the-drink-choice-mechanic-in-sukeban-games-i-va-11-hall-a-i-)：操作结果承载回应；不将游戏的隐藏选择规则照搬成教学规则。
- [PS4 评测，PlayStation Universe，2019](https://www.psu.com/reviews/va-11-hall-a-cyberpunk-bartender-review-ps4/) 与 [Switch 评测，Vooks，2019](https://www.vooks.net/va-11-hall-a-cyberpunk-bartender-action-switch-review/)：分类查阅有优点，教程说明与焦点操作仍有缺点；分平台评价不等同于所有版本的行为。
- 用户提供的配方截图证明参考与操作可以同屏；不能据静态截图认定原作具备逐步自动跟随。本计划的状态驱动说明是针对 LE-9000 的工程建议。

**已获授权的重点：** 日常说明同屏、深层资料覆盖；先打通完整操作流程，再扩展工具与统一美术。

### 十、实施记录（2026-10-26）

回退引用为 `backup/pre-contextual-guidance-20261026`（`a68a76b9`）。独立完整历史备份位于工作区的 `../backups/LE-9000-pre-contextual-guidance-20261026.bundle`，已执行 `git bundle verify`。备份不包含浏览器存档；存档仍使用原有导出入口。产品版本 1.0.3、session schema 1、replay 22 保持。

| 旧入口 | 当前目的地与行为 |
| --- | --- |
| 教学、步骤说明、当前步骤 | 左侧“当前说明”；显式步骤入口定位到步骤区 |
| 面板说明 | 左侧“当前说明”的当前面板区 |
| 教材、用途／步骤／例子、主题选择 | 左侧“手册”；手选章节固定阅读，可返回跟随当前操作 |
| 原机按键帮助 | 左侧手册中的按键说明；原有只读说明模式继续生效，返回操作恢复焦点 |
| 示范 | 复用原有临时会话与示范控制栏；退出恢复阅读主题、位置、跟随状态及操作焦点 |
| 工单、工具、截面、大图、记录／复盘 | 原生覆盖层；关闭恢复原位置、焦点和草稿 |
| 窄屏 | 显式切换“说明与观察／操作台”，保留同一组状态与停止入口 |

产品源码仅修改 `app.js`、`workspace.js`、`styles.css`。没有新增运行时模块、外部依赖、活动控制器或设备存档字段：

- `app.js` 从同一个实际 controller/state 投影当前工位、参数和操作说明，复用 guidance、practice 与原有教材；按键与键盘统一经过现有 send 路径。会话替换清理过期按键说明。
- `workspace.js` 只管理现有 DOM 的位置、阅读偏好、章节书签和焦点。`currentStation()` 不读取 DOM；示范临时 UI 快照通过 `status()/restore()` 保存，绝不进入 session 格式。
- 阅读恢复采用可失效的双帧事务，避免隐藏页的零尺寸覆盖书签，或较早恢复覆盖较新的阅读选择；真实滚轮／触摸／滚动键立即接管。自动跟随不抢占手选章节。
- 保留独立练习答案限制与特殊按键帮助模式。普通阅读不打开 dialog、不派发设备事件、不暂停加工，也不追加浏览器历史。

旧测试中“日常教学必须位于 dialog”的布局要求已迁移为非模态阅读要求；原有唯一节点、会话不变、示范恢复、键盘、原厂字体与计数组保持。窄屏测试明确切到被测页面后再测量，避免用隐藏节点的零尺寸假通过；浏览器公共驱动、验证注册表及策略没有修改。

最终完整验收为 **65/65**（26 个逻辑套件、38 个浏览器套件和静态检查），静态阶段的 **59 项工具自检**通过。最终 HTML SHA-256 为 `3ed6038762dd2d9128027afc0d4632d85126753e267714e9181cdd2a9b37d2e5`，根目录与 source/release 入口字节一致；正式命令、输入哈希和结果见 TEST-RESULTS.md、release-manifest.json 及各 execution.json。

| 阶段 | 实际结果与证据 |
| --- | --- |
| P0 基线与回退 | 完成；审阅稿检查点、回退分支、独立 bundle 均已建立，旧离线包另存备份 |
| P1 功能与交互映射 | 完成；本节入口表、C01–C10 和 ARCHITECTURE.md 记录现有节点及职责 |
| P2 只读上下文与阅读状态 | 完成；统一实际状态投影、手选固定、书签恢复、示范恢复与失效处理 |
| P3 固定窗口与入口接线 | 完成；普通阅读非模态、复杂工具覆盖；workspace 与 guidance 检查覆盖实际指针／键盘、焦点、历史及唯一节点 |
| P4 完整操作流程 | 完成；release-journey 检查三语双眼流程、STOP／恢复和冻结检查结果；独立练习限制保留 |
| P5 扩展与生命周期 | 完成；描形来源、参数、维护、示范、并行任务、存档和恢复均纳入现有完整验收 |
| P6 美术、语言与响应式 | 完成所列环境范围；三语三主题检查与代表性截图审查，原机字样／字体保留，低高度与窄屏检查通过 |
| P7 集成与使用验证 | 自动回归与开发者流程走查完成；未进行新学员对照实验，不宣称缩短学习时间或量化效率提升 |
| P8 构建与交付 | 单文件及维护来源已同步；离线 ZIP、独立目录重建与重测的最终身份由包外 `source/deliverables/HANDOFF-VALIDATION.json` 绑定，不用本表替代交接通过判定 |

本轮实际环境：Windows Edge 156.0.4314.42、Node 24.12.0、Python 3.14.2，独立浏览器配置、file:// 离线页面、CDP 真实指针／键盘。没有验证 Chrome／Firefox／Safari、原生工具栏缩放、真实设备或新学员学习效果。手册规则复用了现有已审计内容，没有声称重新逐页审阅整本手册。

验收期间的失败记录保留在 history：受限环境的浏览器初始化超时、旧可见性契约、两处实际布局变化、存档测试输入与启动采样竞态均分别处理；当前通过结果来自最终冻结输入的完整执行，不由历史或局部通过拼接。

实施中另修正两处可复现问题：当前菜单说明曾排在完整通用流程之后，已静态置顶，并用三语首屏可见断言复查；1180×720 内容区中控制台被固定高度挤压，已将固定桌面布局的高度门槛设为 760 CSS 像素，较矮窗口自然纵向滚动，保留全部按键。

存档浏览器测试也修正了准备时序：返回列表后等待异步刷新完成，在同一个浏览器任务内设置查询并派发 input，点击前检查唯一结果的准确 Slot ID。原测试将赋值与事件分成两个调用，刷新可在中间替换输入节点；这不是产品错误地删除另一 Slot 的证明。全部原有确认、取消、单档删除、恢复副本和内存不变断言保留。

全量检查补齐了描形、装夹、校准、LCD 示范、主题和教材测试的可见性契约：窄屏必须先显示对应面板，不能测隐藏 LCD 的 0×0；章节重访恢复书签，显式标题链接仍须定位标题；低高度自然页流中的吸顶示范栏在页首核对文档顺序。所有原检查组数保持，新增可见正尺寸与会话不变检查。

启动动画测试在并行执行时可能已进入第二阶段，原“等待第二阶段”会立即返回并再次采到同一个整数进度。现同时等待下一进度帧，保留三秒时长、光束／Logo 运动、逐字更新数量和单击不跳过的原有断言；没有延长产品动画或放宽验收阈值。

严格几何回归另发现真实布局问题，未归为测试例外：底部反馈自然换行会挤压观察区，描形状态由空白变成有字时，视图切换行又从 18.1875 增为 21 像素。现为固定桌面反馈保留 80 像素，并为切换行预留文字高度；几何证据的尺寸相等与一像素阈值原样保留，定向复测已通过。

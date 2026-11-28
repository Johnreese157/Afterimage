# AFTERIMAGE Phase II 工程审计与局部加固

> 当前正式版本：**1.0.0**（2026-10-31）。当前功能、协议与验收入口见 [正式版说明](RELEASE-1.0.0.md)。下文带历史日期、版本或哈希的阶段记录保留原值，不代表当前构建验收。


日期：2026-10-23。起点提交 `ea4af20`，起点分支 `feature/afterimage-shell-v01`，开始时 Git 工作区干净。整改在 `hardening/afterimage-phase-ii`，没有合并主分支或推送。审计依据是实际维护源码、构建产物、测试执行与故障复现，不以发布 HTML 行数判断架构质量。

## 工程基线

- `source/src/`：33 个运行 JavaScript 模块、1 个 HTML 模板、1 个 CSS 文件；发布为根目录和 `source/release/` 两份相同的单文件 HTML。
- 显示版本 0.9.0，历史入口 0.7.0，shell 0.1，练习 schema 1 / replay 20，AFTERIMAGE 外层存档 schema 1；本次均不改变。
- 实际构建入口 `source/build.py`；测试注册入口 `verification.py`；完整执行器 `verify.py`；交付门禁 `package.py`。
- 修改前执行 `python verify.py`，**59/59 门禁通过**：24 套逻辑 / DOM、34 套实际 Edge 浏览器套件、1 项静态 / 工具门禁。包含 650 组逻辑 / 浏览器断言和 17 项 Python 工具测试。
- 基线重建 HTML：1,208,152 bytes，SHA-256 `8ebe3f0e68177e5c10c429a2896acf2b9efee3d89a1d50c91f206a15fb04a5a5`，与起点发布物逐字节一致。
- 改为统一模块清单后，另在临时目录使用 `ea4af20` 的所有原始运行源码重新构建，仍得到同一基线哈希，证明清单改造未改变模块加载次序或打包语义。

模块输入、输出、所有权、生命周期、依赖和测试对应表见 [ARCHITECTURE.md](ARCHITECTURE.md)。更新后的 [CODE-MAP.md](CODE-MAP.md) 给出构建对应的真实源码及发布行号。

## 发现及实际整改

### F01 · P0 · 延迟改名覆盖新资料或复活已删除操作员 · 已修复

- **位置**：`source/src/save-manager.js:30`，`source/src/storage.js:69`、`:165`。
- **事实**：原 renameProfile 先 await read，再无条件 put。基线定向复现中，另一请求删除后，旧改名重新创建同一 ID；真实 Edge 的两个 IndexedDB 连接也复现了新名称被 `Stale` 覆盖，以及删除后记录重新出现。
- **影响**：操作员身份资料与用户最后的删除 / 改名操作不一致。此次未发现设备计算或已有练习 payload 因此改变。
- **修复**：添加实际有调用者的 adapter.updateProfile。IndexedDB 在同一 readwrite 事务内检查原档案字段并写入；目录在共同写锁内读、比较、写。候选与当前不一致或已删除则返回 CONFLICT；Manager 同时检查读取路径与记录 operatorId 一致。
- **风险**：并发改名现在可能要求重新读取，属于明确冲突处理；不增加 schema 字段，不迁移旧档案，Slot ID 和 payload 不变。
- **验证**：先观察新增回归失败，再运行 save-system 的延迟删除 / 改名测试；shell-browser 使用两个真实 IndexedDB 连接验证原子比较。目录覆盖使用契约替身，不能冒充原生授权文件夹测试。

### F02 · P1 · 缺少 Web Locks 时目录后端仍报告可写 · 已修复

- **位置**：`source/src/storage.js:130–146`。
- **事实**：原 exclusive 在没有 navigator.locks 时直接执行 fn；busy 只属于单个 adapter 实例。两个实例不共享 busy，比较旧 revision 和写入不构成跨页面原子操作。新增无 Web Locks 测试在基线上得到 READY，与安全写入前提冲突。
- **影响**：在这种能力缺失环境中，代码不能阻止两个页面同时通过旧 revision 检查。这是代码与契约测试确认的边界，未宣称在原生目录中实际制造了文件丢失。
- **修复**：目录 init 在创建目录前实际取得 Web Locks，再执行读写探测；每次排他写入也通过写锁。缺少接口或实际加锁失败都明确 UNAVAILABLE，不悄悄退化。
- **风险**：不支持 Web Locks 的环境不再启用目录模式；默认 IndexedDB 保留。Web Locks 只协调同源参与者，不保护跨浏览器或其他程序直接写文件。
- **验证**：save-system 覆盖无接口、接口存在但拒绝加锁、无目录创建、无自动授权，以及有锁时写入、覆盖备份、关闭流失败和权限撤回。仅检查 API 存在的候选也被新增拒绝分支测试检出，最终实现必须实际取得锁。

### F03 · P1 · 存储重检可重复初始化连接 · 已修复

- **位置**：`source/src/app-shell.js:149`。
- **事实**：RECHECK STORAGE 原先检查 storageBusy 却未设置它；真实 Edge 延迟连接测试中连续点击两次，实际发出了两次 indexedDB.open。
- **影响**：多个初始化过程共享 adapter 的 db/status，旧过程可能与新连接交错；重复重检没有协调所有权。
- **修复**：重检从 init 到 refresh 全程持有既有 storageBusy，finally 释放；不增加延时，不新建控制器，不重新初始化设备 UI。
- **风险**：第二次点击收到等待提示；失败仍可再次重试，当前内存练习保留。
- **验证**：shell-browser 先复现 `2 !== 1`，修复后检查只初始化一次并保持 capture payload 一致。

### F04 · P1 · 示范业务成功依赖中文文案 · 已修复

- **位置**：`source/src/demos-advanced.js:99`、`:131`、`:136`。
- **事实**：尺寸不可回生、开罩启动和开罩恢复三处 expect 用正则匹配 feedback.text。只替换反馈文字、保持全部结构化状态，基线 size-retouch / cover-safety 示范进入 error。
- **影响**：正确设备行为可能因教学说明润色而停止，违背 UI 文案不充当业务事实的边界。
- **修复**：使用 phase、coverClosed、snapshot、runs 和当前 / 冻结 SIZ 判断；设备引擎和提示文案本身未改。
- **风险**：不再验证某句具体中文；增加结构化后置条件，并保留原来的“错误状态停止 / 回滚”测试防止放宽真正失败。
- **验证**：demos 新增所有已注册示范的反馈替换运行；原有逐步后置条件、故障回滚和成品检查继续执行。

### F05 · P1 · 构建清单与审计索引漂移 · 已修复

- **位置**：`source/build.py:10`，`source/modules.py:7`、`:20`，`source/audit_map.py:24`。
- **事实**：构建从历史 baseline.modules 反复插入当前模块，索引另写一份清单；storage、save-manager、app-shell 已进入发布物，却没有完整模块索引。测试在 src 增加一个未登记 JS 后，旧构建静默忽略它。
- **影响**：新增源码可能没有进入交付物，审计人员又无法凭索引确认全部运行来源。
- **修复**：单一有序 MODULES 清单；构建检查遗漏 / 额外 / 重复模块，索引复用清单，所有 JS 都有完整 bundle 定位。baseline.json 保留原历史含义，不再作为当前模块名单。
- **风险**：暂存的非运行 JS 应放 tests 或 tmp；放入 src 必须登记。未改为 ES Modules，不增加运行时注册框架。
- **验证**：工具测试先复现未登记源码未被拒绝、索引缺 app-shell；修复后检验缺失 / 重复 / 未登记拒绝和全模块索引。用旧源码在新构建器逐字节重建原 HTML。

### F06 · P2 · 维护包遗漏外壳说明，README 当前数量陈旧 · 已修复

- **位置**：`source/package.py:100`、`:111`，`README.md` 构建说明。
- **事实**：打包文档名单没有 SYSTEM-SHELL / SAVE-SYSTEM，README 仍写 23+33 套 / 57 项，而注册器实际是 24+34 套 / 59 项。
- **影响**：接手者得到不完整存储限制和错误当前检查数量；新增构建清单若遗漏打包也会破坏独立重建。
- **修复**：打包包含两份外壳说明、本次两份审计 / 架构文档及 modules.py；当前数量与验证注册器一致。历史阶段记录保留其日期和旧编号。
- **风险**：只影响工程文档及交付内容，不改变运行行为。
- **验证**：最终 ZIP 检查这些真实条目，解包后从维护源码重建与根入口一致；当前验证状态按执行台账核对，不依赖 README 声明。

### F07 · P1 · 打包先遍历全部临时浏览器配置，造成不必要资源占用 · 已修复

- **位置**：`source/package.py:11` 的 result_files 与测试结果打包循环；`source/tests/test_release_tools.py` 的 test_packaging_never_descends_into_private_browser_profiles。
- **事实**：首次真实打包时，test-results 下有 2,388 个被 Git 忽略的 browser-profile 目录。旧代码先 sorted(rglob('*'))，之后才按路径过滤；该进程一次采样 WorkingSet64 为 3,537,965,056 bytes，随后完成约 46.7 MB 的 ZIP。没有把这些配置写入 ZIP，但确实先遍历并物化了不需要的路径。
- **影响**：测试积累会增加交付构建的遍历和内存负担，与最终交付内容无关；这次没有观察到内存耗尽或发布数据损坏。
- **修复**：用 os.walk 在下降到子目录前剪除 browser-profile-*；保留原 JSON / LOG / PNG 白名单及同前缀文件排除。没有删除或移动任何现有浏览器配置。
- **风险**：ZIP 内结果文件顺序可能改变，不影响内容与程序；源码、当前及历史正式验证结果继续打包。
- **验证**：新增测试拦截 os.scandir，旧枚举遇到私有配置目录即失败；修复后验证根目录和 history 中的配置均不被遍历，正式报告 / 日志 / 截图仍收录。工具测试增加至 20 项；由于工具来源改变，重新执行全部门禁，而非沿用上一轮已通过台账。不声称受控性能基准或固定性能提升比例。

修复后的实际枚举单次观察：10,851 个正式证据文件，耗时 0.124 秒，没有 browser-profile 路径；这仅是当前目录的枚举观察，不是完整打包时间或跨环境性能承诺。

## 保留的设计与审计结论

实际改动按用途区分：

| 用途 | 文件 |
|---|---|
| 修复缺陷 | `source/src/storage.js`、`save-manager.js`、`app-shell.js`、`demos-advanced.js`：分别修复写入并发、档案更新入口、重检生命周期和示范判定。 |
| 改善接口 / 降低耦合 | 新增 `source/modules.py`；`build.py`、`audit_map.py` 共用清单；`adapter.updateProfile` 是唯一新增运行接口，有现存改名调用者。 |
| 增加验证 | `source/tests/save-system.cjs`、`demos.cjs`、`shell-browser.cjs`、`test_release_tools.py`；`test_verification.py` 的构建夹具复用实际清单，`verification.py` 更新真实断言组数。 |
| 交付 | `source/package.py` 包含新构建模块及遗漏文档，并在遍历前排除临时浏览器配置；根 / release HTML、CSP、索引、事实、差异文件和报告均由既有工具生成。 |
| 仅文档 | 本报告、ARCHITECTURE、README、CONTRACTS、CHANGELOG、SYSTEM-SHELL、SAVE-SYSTEM、HANDOFF、GIT-WORKFLOW 及 source 镜像；保留历史快照的原哈希。 |

1. **单一活动设备控制器**：app.updateState 同步 controller / state 引用；外壳经冻结的 application 接口捕获、校验、提交和确认。示范控制器属于显式隔离事务，原练习保存在 demoBackup，不能由 Save Manager 保存成正式练习。
2. **权威序列化**：Save Manager 存储原 session JSON 与元数据，session.import 校验后重放候选；外部 JSON 的 state / result 不作为真值。schema 与 replay 职责清楚，不为外壳改旧事件含义。
3. **导航与设备分离**：showPage / navigate 不 RESET；浏览器历史、旧锚点、焦点和完整视口均已有真实浏览器回归。示范离页暂停，设备时钟离开工作页停止调度。
4. **未保存保护**：RESET、新练习、操作员切换、加载 / 导入经过 dirty 决策；只有实际存储完成且 revision / generation 匹配才清除 dirty。失败、取消、延迟写回、JSON 下载均有既有验证。
5. **不可变业务事实**：工单真值、START 快照、完成结果、实体剩料与试验副本分开；当前参数不回写历史。保留已有 geometry-evidence / lifecycle / diagrams 回归。
6. **安全边界**：运行核心未发现新增 eval / Function、任意系统命令或网络访问。外来名称经文本转义，路径使用受限 ID；工单 96 KiB、练习 1 MiB、外层文件 2 MiB 等原有输入边界保留。CSP 仍由真实内嵌脚本哈希生成，connect-src 仍禁止联网。
7. **构建证据**：静态检查、执行返回码、来源哈希、发布哈希和结果哈希共同决定是否通过，旧证据不能代替新执行。最终 HTML、根入口和源码必须一致才能打包。

`engine.js`、`session.js`、`machining.js`、`assessment.js`、`styles.css`、`shell.html` 与 `ea4af20` 逐字节相同。没有改 Boot 视觉、Logo、菜单排版、设备面板、计算与教学规则，未引入依赖、自动保存或游戏系统。

## 保留项及触发条件

| 级别 | 具体证据与当前决定 | 触发后续工作的条件 / 验证 |
|---|---|---|
| P2 | `engine ↔ tracing/maintenance/assessment`、`handling-view ↔ maintenance-view` 有调用期环；目前初始化与测试有效。为消除箭头而拆类会扩大回归，保留。 | 第二设备确实需要共享同一计算、或加载次序开始失效时，再抽取实际共享纯函数，先做行为对照。 |
| P2 | app.js 协调 UI、路由、实验与示范，但 active controller 私有，shell 已隔离。文件长不是缺陷，不继续按行数拆分。 | 新增独立宿主且需要复用生命周期时，围绕真实调用者抽取协调接口。 |
| P2 | 当前是页面级实例，study / view 对象没有通用卸载重挂接口；监听只注册一次，短暂视图动画本身有界。 | 实现设备页面卸载或多实例前，补实际 dispose 契约并测试重复挂载和动画清理。现在不宣称支持热装卸。 |
| P2 | `storage.js` IndexedDB list 使用 getAll，shell.refresh 读取记录并为 Continue 重放候选；单个输入有界，总存档量没有分页。未测得当前性能故障。 | 在实际大存档库出现响应问题前，用代表性库测量，再考虑元数据索引、分页和按需校验，不预先复制存档模型。 |
| P2 | folder 的备份、关闭流和读回已实现，但多文件不是断电级事务；外部编辑器 / 不同浏览器不参与同源锁。 | 目录模式正式推广前做原生授权、撤权、崩溃与断电恢复测试，再决定临时文件 / 恢复协议。 |
| P2 | Save Manager / application 目前明确依赖 LE-9000 session，并非多设备通用档案协议。 | 第二台仪器落地时再设计白名单路由和兼容封装；不创建空设备父类或空插件 API。 |
| P3 | 命名、排版和减少行数。 | 本次不处理；只在局部功能维护确有收益时调整。 |

## 验证记录

实际命令均在 `source/`，临时对照脚本在 repo/tmp，不改变交付运行源码：

```text
python verify.py                         # 修改前完整基线
node tests/save-system.cjs               # 新失败复现，再验证存储修复
node tests/demos.cjs                     # 文案耦合失败，再验证结构化判断
python -m unittest discover -s tests -p test_release_tools.py
python -m unittest discover -s tests -p test_*.py
node tests/browser.cjs edge --shell      # 实际 IDB 并发失败、重检失败及后续回归
python build.py --sync-entry
python verify.py                         # 最终完整回归，结果见 TEST-RESULTS
python repair_report.py
python package.py                       # 全部证据通过后打包
```

**最终完整回归：59/59 门禁通过**（24 套逻辑 / DOM + 34 套实际 Edge 浏览器 + 1 项静态 / 工具门禁），包含 **656 组逻辑 / 浏览器断言、20 项 Python 工具测试**。save-system 16 组、shell-browser 30 组。最终 HTML 为 1,209,584 bytes，SHA-256 `4d1c2661024d3a7662b17eaacb704a758575e7a19ea45f741fdc3aa2e3f948b9`，根入口与 release 相同。早期完整候选曾通过 19 项工具测试；补齐 F07 和实际锁能力检查后，中间执行被主动停止且不计为通过，最终已重新完整执行并绑定全部新来源。

真实 Edge 版本 `155.0.4283.62`。最终 Boot 自动退出实测 6,065.9 ms、130 次顺序文本更新；就绪后双击退出 10 ms，菜单轨道和光束仍运动。数值是本次观察，不是实时保证。完整结果及所有输入 / 报告哈希见 TEST-RESULTS.md 和各 `.execution.json`。新增回归修复前的失败与最终通过明确区分。

**ZIP 解包核对通过**：CRC 正常，全部当前验证输入逐字节相同，外壳 / 存储 / 架构文档及 modules.py 均包含；在新解包目录执行 `python build.py --sync-entry` 得到同一 HTML 哈希，`python package.py --metadata-only` 核对 59/59 执行台账。打包与解包记录为仓库中的 `source/test-results/phase-ii-package.json`（包外验证凭据，不是第 60 项注册门禁）。解包检查复用了已执行的同源回归证据，没有宣称在解包目录另跑一遍浏览器套件。

环境边界：实际运行 Windows、Node.js 24.12.0、本机无头 Edge、file:// 且导航前禁用页面网络。IndexedDB 的刷新和浏览器完整关闭 / 重开恢复有实测；原生目录选择器、真实文件夹权限持久化与原生目录灾难恢复没有交互实测，目录测试主要是契约替身。没有测试其他浏览器、构建 Windows EXE、引入云服务或宣称性能提升。

## 下一阶段建议（按优先级）

1. **P1：完成原生目录交互验收**。覆盖选择、重开、撤权、锁能力和故障恢复；在此之前继续以已验证 IndexedDB 为默认后端。
2. **P1：以第二台真实设备验证接入边界**。先实现其独立规则 / Session，再决定外层设备标识和存档兼容；避免凭空设计插件系统。
3. **P2：建立代表性大存档库测量**。量化 getAll / Continue 校验成本，再决定是否需要分页和轻量元数据读取。
4. **P2：需要卸载重挂时补生命周期协议**。用真实页面或设备切换测试监听、动画和缓存销毁；当前不为页面级实例增加空管理器。
5. **P2：有 Windows CI 执行环境后复用 verify.py**。当前本地命令与严格打包门禁已可重复，不额外维护一份云测试名单。

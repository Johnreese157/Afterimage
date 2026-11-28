# 本地 Git 版本管理

2026-10-31 正式版：显示版本1.0.0，session 1 / replay 22，玩家封装2 / progress 4，数据库2。当前来源见 RELEASE-1.0.0.md；原1.0.0交付包保留为 `AFTERIMAGE-LE-9000-LAB-v1.0.0-legacy-20261023.zip`，旧标签不移动。最终包与解包验证以当前 package-size.json 和 HANDOFF-VALIDATION.json 的哈希为准。

> 当前正式版本：**1.0.0**（2026-10-31）。当前功能、协议与验收入口见 [正式版说明](RELEASE-1.0.0.md)。下文带历史日期、版本或哈希的阶段记录保留原值，不代表当前构建验收。

2026-10-26 同屏说明整理：审阅稿 `a68a76b9` 保存在回退分支 `backup/pre-contextual-guidance-20261026`；独立完整历史备份为仓库旁 `backups/LE-9000-pre-contextual-guidance-20261026.bundle`。当前分支 `feature/contextual-guidance-20261026` 的功能候选、当前说明优先级、几何稳定性与测试采样分别提交为 `5456609d`、`b6a611c9`、`04b024e7`、`7a4d958b`，最终执行证据另行归档。没有新增运行时依赖、修改 session 格式、合并 main 或移动旧发布标签。


2026-10-23 Phase II：从干净的 `ea4af20` 建立 `hardening/afterimage-phase-ii`。先完整验证基线，再复现并局部修复并发档案更新、重检生命周期、文案耦合与构建清单漂移。最终 59/59 门禁，656 组逻辑／浏览器断言与 20 项工具测试通过。详见 PHASE-II-AUDIT.md 和 ARCHITECTURE.md；继续保留历史验证，不合并 main、不推送远程、不改写旧提交。

2026-10-23：AFTERIMAGE shell v0.1 在 `feature/afterimage-shell-v01` 分阶段维护：`921901e` 为 Boot／路由检查点，`94b51c9` 为操作员与手动 IndexedDB 存档检查点，第三阶段补齐目录权限／备份路径、视觉及完整验证。最终 59/59 门禁通过；完整功能和实际环境限制见 SYSTEM-SHELL.md、SAVE-SYSTEM.md。本轮不合并 main，不推送远程，不改写旧提交。

仓库根目录为 `LE-9000`，主分支 `main`。2026-10-19 开始记录真实提交，未补造之前各轮的历史。当前没有配置远程仓库；本地 Git 历史不能代替异机备份。

2026-10-21 累计修改收尾：按用户授权，沿 `repair/audit-2026-10-20` 分两次本地提交历次验证归档，以及描形／维护动画、光束动效、第二页试验台、扫描图表和教学复核的正式来源与发布证据。历史成功与失败记录完整保留；当前构建已有 57/57 项有效门禁证据，提交前重新核对来源、报告、入口及 Git 对象字节。具体功能见 CHANGELOG.md，当前验证见 TEST-RESULTS.md；旧审计里的阶段数量与哈希不作为当前通过依据。

本轮从 eecda7b 创建本地分支 `repair/audit-2026-10-20`。正确性、安全/性能、格式化分别提交，未推送、移动标签或改写主分支历史。审查记录见 REPAIR-REVIEW.md。

2026-10-20 整合：`a0e1526` 已提交此前全部可读性、布局、规则 19 修复、离线 HTML、文档和测试证据；后续文档一致性修正另作提交，便于区分业务修改与说明修正。继续在上述修复分支维护，本轮没有合并到 main、创建 RC 标签或推送远程。当前完整状态见 RC-CLOSURE.md，`git status --short` 应在交付提交后为空。

- `lcd-baseline-2026-10-19`：本轮 LCD 修改之前的基线（`e9cf148`）。包含入口、来源、既有测试与文档。
- `lcd-aut-gui-2026-10-19`：完成 LCD 对照表、AUT／GUI 显示优化和回归后的版本。
- `lcd-section-readability-2026-10-19`：截面方向、局部斜面投影、同片固定尺规及 PNT／B CRV 判读检查完成的版本。
- `lcd-process-demos-2026-10-19`：开槽／EX／SFB／RETOUCH 对照、统一 LCD 与全部教材共用动态，重放规则 11。
- 修改来源在 `source/src`，构建会同时同步入口 HTML、release、差异文件与 CODE-MAP。
- 临时工具、浏览器用户配置、Python 缓存、交付 ZIP 已忽略；正式测试报告、必要截图及显式归档在 history／rc-preflight 的历史成功与失败证据纳入版本。历史失败不是当前失败，也不能删除后冒充从未发生。
- HTML、JSON，以及执行台账 sourceHashes 覆盖的维护脚本、运行来源、测试和夹具保留原字节，避免 Git 换行转换使测试 SHA-256 失效；其余普通文档统一 LF。若要清理这些输入的换行，单独修改、完整验证后提交。

本次核对发现整合提交中有 29 个验证输入被 Git 仅转换了换行，内容无其他差异；`4527a67` 已单独提交 `.gitattributes` 的字节保护和这 29 个文件的实际已验证字节。发布工具另有一行实际修复，已完整重跑门禁。交付前逐个比较暂存区／提交对象与执行台账的 sourceHashes，不能只比较工作目录文件。

日常检查，在仓库根目录运行：

```powershell
git status --short
git log --oneline --decorate -8
git diff
git diff lcd-baseline-2026-10-19..lcd-aut-gui-2026-10-19 -- source/src
```

继续开发建议先建立任务分支：`git switch -c feature/下一项任务`。完成来源修改后，先构建、运行相关回归、刷新测试清单，再检查差异并提交。测试结果必须对应本次 HTML 哈希；不可只更新日志而遗漏生成入口。

正式显示版本为 `1.0.0`（2026-10-31）；2026-11-03 起，发布入口统一为 `LE-9000-LAB-v1.0.0.html`，当前重放规则仍为 22。唯一身份来源见 source/project.json。历史标签、基线与存档格式保留原值。

Windows 下部分历史证据路径较长，本仓库启用 `git config core.longpaths true`。新克隆可使用 `git -c core.longpaths=true clone <仓库地址>`；无需修改全局 Git 设置。

完整回归：在 `source` 目录运行 `python verify.py`。它同步生成入口、执行全部维护中的套件并刷新当前哈希报告；失败时返回非零状态。只运行部分套件不能在日志中宣称全面通过。`python package.py` 会阻止缺失当前证据、源码未构建或入口未同步的交付。

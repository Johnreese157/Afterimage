# AFTERIMAGE / LE-9000 LAB 1.0.0 正式版

> 2026-10-31 天数更正：作者确认按日历包含首尾计算，2026年10月17日至31日共15天，累计50亿 tokens。先前的「实际开发13天」解释已撤回。当前三语台词已修正；下文及旧发布回执中的13天属于更正前的历史记录，不作为当前口径。

发布日期：2026年10月31日。产品以 **1.0.0** 正式定位；历史开发版编号保留在原始 Git 标签和审计记录中，不覆写，也不借显示版号降低数据协议。

## 交付内容

- 三语离线模拟器：描形、定位制块、装夹、加工、维护与检查；原机标记保留，提示和教材本地化。
- 同一玩家存档承接多工单、多模式、当前总览、历史与整单结算；自由探索无分数和速度评价。
- 可选波莱特引导连接现有教材、功能示范和实际流程；统一检索、结算补练、分项复习与持久试验笔记。
- 花园背景、NPC 图片和中英日剧本内嵌。指定记录已改为 2026年10月17日至31日、实际开发13天、50亿 tokens；统计由作者提供，不是程序测量。

## 本轮确认并修复

1. 测试浏览器 Job 句柄转交后、租约写入失败可能遗留所属测试进程：补齐异常回收，旧代码故障注入已复现，新代码通过。
2. Windows 租约文件短暂占用：增加有限次数的原子替换重试；永久失败仍返回错误并保留原记录。
3. `core-boundaries.cjs --source` 没有展开花园素材占位符：改用实际构建器生成测试输入，不改写发布物。
4. 交付包手工文档清单漏收花园、引导及近期审校说明：自动收齐维护文档，保留代码索引的专用路径处理。解包抽验另修复同名逻辑／浏览器日志相互覆盖的问题，按执行序号区分，并在通过前核对每份日志哈希。
5. README、架构、保存说明和版本资料落后于当前实现：同步首次命名流程、48模块、玩家进度 schema 4、持久试验笔记及当前发布身份。

本轮没有发现需要重新定义的加工公式；这只表示源码审阅和已执行算例范围内的结论，不保证所有现实条件或输入组合无缺陷。具体源码位置、依赖分析和验证结果见 [RELEASE-1.0.0-AUDIT.md](RELEASE-1.0.0-AUDIT.md)。

## 身份与兼容

| 项目 | 正式版 |
| --- | --- |
| 显示版本 / ZIP | 1.0.0 / AFTERIMAGE-LE-9000-LAB-v1.0.0.zip |
| 发布入口 | LE-9000-LAB-v1.0.0.html |
| 设备 session / replay | 1 / 22 |
| 玩家封装 / progress | 2 / 4 |
| IndexedDB / 花园内容 | 2 / 1.3.0 |

保留旧入口名是为了延续已有本地地址；不是漏改版本。换路径、浏览器或清理本地数据仍可能影响存档可见性。不要把代码回退视为存档降级。原有 `v1.0.0`–`v1.0.3` 标签不动，本次使用 `release/v1.0.0-20261031`。发布前完整工作树快照为 `backup/pre-official-1.0.0-20261031`（`6f1fface0626c354a0634bd58ee26e15dd1243c3`）。

## 验收依据

当前 HTML 哈希与所有门禁由 [TEST-RESULTS.md](TEST-RESULTS.md)、`release-manifest.json` 和 `current-facts.json` 生成。ZIP 哈希在包外 `source/deliverables/package-size.json`；干净解包、重建与实际执行结果在包外 `source/deliverables/HANDOFF-VALIDATION.json`。这些记录须与实际文件字节一致，旧报告不能替代当前验收。

实际环境是 Windows Edge 的隔离 file:// 离线启动。未宣称已验证 Chrome、Firefox、Safari、人工双击、浏览器工具栏缩放、原生目录长期授权、Windows EXE 或真实设备。三语已作项目内语义和界面复核，不宣称外部母语专家认证。模型的教学近似与原厂依据仍见 SOURCES-AND-APPROXIMATIONS.md 和 MANUAL-AUDIT.md。

## English release summary

AFTERIMAGE / LE-9000 LAB 1.0.0 is the offline teaching release dated 31 October 2026. It brings together the simulator, persistent player records, optional guidance, revision tools, saved experiment notes and the garden. The legacy HTML filename remains unchanged to preserve the existing launch path. Device replay and save-format versions have not been downgraded. Test-process cleanup, direct source verification, packaged documentation and outdated guides have been corrected. See the hash-bound reports for the checks actually performed and their limits.

## 日本語版の概要

AFTERIMAGE / LE-9000 LAB 1.0.0 は、2026年10月31日付のオフライン学習用正式版です。シミュレーター、継続して使えるプレイヤー記録、任意の操作ガイド、復習機能、保存できる実験ノート、花園をまとめています。従来の起動先を維持するため、HTML のファイル名は変更していません。装置の再現処理や保存形式のバージョンも引き下げていません。テスト用プロセスの後処理、ソースからの検証、配布資料の収録漏れ、古くなった説明を修正しました。実施済みの検証とその範囲は、ファイルのハッシュに対応する報告書で確認できます。

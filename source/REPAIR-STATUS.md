# 历史修复台账与当前发行入口

> 当前正式版本：**1.0.0**（2026-10-31）。当前功能、协议与验收入口见 [正式版说明](RELEASE-1.0.0.md)。下文带历史日期、版本或哈希的阶段记录保留原值，不代表当前构建验收。


显示 1.0.0；发布入口 LE-9000-LAB-v1.0.0.html；schema 1；重放规则 22。
下表所对应的历史修复批次HTML：1209584字节；SHA-256 `4d1c2661024d3a7662b17eaacb704a758575e7a19ea45f741fdc3aa2e3f948b9`。它不是当前1.0的文件身份；当前字节与哈希见CURRENT-FACTS.md，本轮修复见RELEASE-1.0-CHECKLIST.md。

基线：eecda7b，955099 字节，SHA-256 `456fc9963ce29ab1ebd21c917fdf267c8e91947adb63d6d97afff0c77e82e176`。本地分支 repair/audit-2026-10-20；任务书未修改。旧上传审计身份不匹配原因未知，未覆盖更新功能。

| 问题 | 是否修复 | 是否实际验证 | 证据套件 |
|---|---|---|---|
| FIX-01 身份和原样基线 | 已修复／已实施 | 已实际验证 | static-checks |
| FIX-02 重启原子性 | 已修复／已实施 | 已实际验证 | power-cycle, power-cycle-browser |
| FIX-03 关联生命周期 | 已修复／已实施 | 已实际验证 | lifecycle, async-state, async-browser, tracing, demos, demos-advanced |
| FIX-04 历史规则显式迁移（含真实 17/18 样本） | 已修复／已实施 | 已实际验证 | power-cycle, regression |
| FIX-05 输入及 CSP 安全加固 | 已修复／已实施 | 已实际验证 | security, security-browser, static-checks |
| FIX-06 限定控件差量渲染 | 已修复／已实施 | 已实际验证 | render-projections, render-efficiency, handling-process-browser, tracing-browser |
| FIX-07 格式化、契约及有限解耦 | 已修复／已实施 | 已实际验证 | ui-integration, regression, static-checks |
| FIX-08 语义颜色和减少动态效果 | 已修复／已实施 | 已实际验证 | repair-style, themes-browser, panel-alignment, workorder-layout |
| FIX-09 自动事实及可验证索引 | 已修复／已实施 | 已实际验证 | static-checks |
| FIX-10 最终构建、全套验证和交接（含 RC-03） | 已修复／已实施 | 尚未完整验证 | save-system, polishing, diagrams, security, lifecycle, power-cycle, geometry-evidence, menu-completion, tracing, maintenance, guidance, regression, ui-integration, manual-audit, demos, demos-advanced, async-state, lcd-flow, lcd-profile, lcd-processes, handling-order, size-adjustment, bevel-adjustment, rc-closure, shell-browser, polishing-browser, diagrams-browser, rc-closure-browser, readability, render-projections, repair-style, security-browser, power-cycle-browser, geometry-evidence-browser, menu-completion-browser, tracing-browser, maintenance-browser, guidance-browser, edge-browser, themes-browser, handling-browser, handling-order-browser, handling-process-browser, workorder-layout, panel-alignment, learning, learning-layout, demos-browser, demos-advanced-browser, async-browser, lcd-flow-browser, lcd-profile-browser, lcd-processes-browser, lcd-menu-browser, render-efficiency, workflow-sticky, size-adjustment-browser, bevel-adjustment-browser, static-checks |
| RC-01 测量阶段毛坯不足警示 | 已修复／已实施 | 已实际验证 | rc-closure, rc-closure-browser, lcd-processes |
| RC-02 90 mm 普通加工边界 | 已修复／已实施 | 已实际验证 | rc-closure, geometry-evidence |
| RC-04 键盘滚动前置条件和有界等待（旧偶发根因仍待观察） | 已修复／已实施 | 已实际验证 | workorder-layout |
| RC-05 有限故障教学范围说明 | 已修复／已实施 | 已实际验证 | guidance, guidance-browser |
| RC-06 标准件校准、复验与独立补偿 | 已修复／已实施 | 已实际验证 | rc-closure, rc-closure-browser, tracing, maintenance |

自动验收及解包：仍有待执行项。跨环境完整人工验收：未完成。人工双击、工具栏缩放、Chrome/Firefox/Safari、真实设备均未宣称通过；缺少旧独立审计附件，未继承其测试结果。

修复根因、安全与性能边界见 REPAIR-REVIEW.md；原始结果/命令/退出码见 test-results 中 JSON、execution.json 和日志。当前套件结果见 TEST-RESULTS.md；干净目录构建及启动见 deliverables/HANDOFF-VALIDATION.json。所有权见 CONTRACTS.md，接手见 HANDOFF.md。

后续手册核对修复和未实现范围见 RC-CLOSURE.md。已增加规则 19 的测量边界与标准件校准教学模型，不等于实机固件或完整手册功能。format-equivalence.json 是独立格式化阶段的 AST 证明，不能用于宣称后续功能字节不变。

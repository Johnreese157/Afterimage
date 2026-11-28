# 当前版本代码审计结果

生成时间（UTC）：2026-10-20T04:28:04.836702+00:00。显示版本 V 0.8.0；入口文件名保留 v0.7.0；重放规则 17。

发布 HTML：955,099 字节。SHA-256：`456fc9963ce29ab1ebd21c917fdf267c8e91947adb63d6d97afff0c77e82e176`。

审计状态：全部维护中的检查通过。

| 检查 | 预期组数 | 当前发布结果 |
| --- | ---: | --- |
| [geometry-evidence](source/test-results/geometry-evidence.json) | 12 | 通过 |
| [menu-completion](source/test-results/menu-completion.json) | 10 | 通过 |
| [tracing](source/test-results/tracing.json) | 20 | 通过 |
| [maintenance](source/test-results/maintenance.json) | 17 | 通过 |
| [guidance](source/test-results/guidance.json) | 8 | 通过 |
| [regression](source/test-results/regression.json) | 28 | 通过 |
| [ui-integration](source/test-results/ui-integration.json) | 10 | 通过 |
| [manual-audit](source/test-results/manual-audit.json) | 17 | 通过 |
| [demos](source/test-results/demos.json) | 6 | 通过 |
| [demos-advanced](source/test-results/demos-advanced.json) | 11 | 通过 |
| [async-state](source/test-results/async-state.json) | 8 | 通过 |
| [lcd-flow](source/test-results/lcd-flow.json) | 8 | 通过 |
| [lcd-profile](source/test-results/lcd-profile.json) | 6 | 通过 |
| [lcd-processes](source/test-results/lcd-processes.json) | 9 | 通过 |
| [handling-order](source/test-results/handling-order.json) | 10 | 通过 |
| [size-adjustment](source/test-results/size-adjustment.json) | 12 | 通过 |
| [bevel-adjustment](source/test-results/bevel-adjustment.json) | 12 | 通过 |
| [geometry-evidence-browser](source/test-results/geometry-evidence-browser.json) | 5 | 通过 |
| [menu-completion-browser](source/test-results/menu-completion-browser.json) | 6 | 通过 |
| [tracing-browser](source/test-results/tracing-browser.json) | 14 | 通过 |
| [maintenance-browser](source/test-results/maintenance-browser.json) | 11 | 通过 |
| [guidance-browser](source/test-results/guidance-browser.json) | 8 | 通过 |
| [edge-browser](source/test-results/edge-browser.json) | 9 | 通过 |
| [themes-browser](source/test-results/themes-browser.json) | 18 | 通过 |
| [handling-browser](source/test-results/handling-browser.json) | 9 | 通过 |
| [handling-order-browser](source/test-results/handling-order-browser.json) | 7 | 通过 |
| [handling-process-browser](source/test-results/handling-process-browser.json) | 8 | 通过 |
| [workorder-layout](source/test-results/workorder-layout.json) | 22 | 通过 |
| [panel-alignment](source/test-results/panel-alignment.json) | 22 | 通过 |
| [learning](source/test-results/learning.json) | 3 | 通过 |
| [learning-layout](source/test-results/learning-layout.json) | 27 | 通过 |
| [demos-browser](source/test-results/demos-browser.json) | 7 | 通过 |
| [demos-advanced-browser](source/test-results/demos-advanced-browser.json) | 22 | 通过 |
| [async-browser](source/test-results/async-browser.json) | 7 | 通过 |
| [lcd-flow-browser](source/test-results/lcd-flow-browser.json) | 8 | 通过 |
| [lcd-profile-browser](source/test-results/lcd-profile-browser.json) | 5 | 通过 |
| [lcd-processes-browser](source/test-results/lcd-processes-browser.json) | 8 | 通过 |
| [lcd-menu-browser](source/test-results/lcd-menu-browser.json) | 6 | 通过 |
| [render-efficiency](source/test-results/render-efficiency.json) | 4 | 通过 |
| [workflow-sticky](source/test-results/workflow-sticky.json) | 5 | 通过 |
| [size-adjustment-browser](source/test-results/size-adjustment-browser.json) | 7 | 通过 |
| [bevel-adjustment-browser](source/test-results/bevel-adjustment-browser.json) | 7 | 通过 |
| [static-checks](source/test-results/static-checks.json) | — | 通过 |

所有通过结果必须匹配上方 HTML 哈希、完整断言数量及无失败记录。静态检查另绑定 JS、测试及 Python 脚本的来源哈希。失败重跑会移除旧通过结果；缺失、损坏和过期报告都不会计为通过。

覆盖加工与截面流程、30 组教材示范、存档与异步恢复、装夹顺序、真实浏览器动画、51 个教材主题、响应式布局、三套主题、WORKFLOW 吸顶与键盘滚动，以及重复帧的 DOM 写入。每项详细断言见对应 JSON；组数不等于所有参数组合。

渲染效率检查比较相同状态连续刷新 60 次的 DOM 变更，并验证加工期间列表节点稳定。测得的写入减少不代表整页帧率或 CPU 提升百分比；它不修改加工计算、事件记录或动画节奏。

本次优化前的实测见 [render-efficiency-before.json](source/test-results/render-efficiency-before.json)：重复帧 DOM 写入 1,260 次，其中替换文字 300 次；加工列表在 500ms 观察期间替换 4 次。优化后对应写入与替换均为 0，见上表 render-efficiency。前后报告分别绑定各自 HTML 哈希，旧报告标记为 measurementOnly，不计入通过套件。

浏览器检查使用独立 Edge 无头配置及真实 file:// HTML，并在首载前禁用页面网络。主题检查包含 18 种主题／宽度组合与代表性文字对比度；布局专项覆盖桌面和窄屏。自动截图由相应套件生成，截图文件本身不等于人工验收。

历史 annotations、styles、lcd-alignment 和 workorder-baseline 报告保留各自原始哈希，不计入本次通过项。旧 CSS 等价夹具不能用于判定有意改版后的布局；当前以主题、工单、面板及教材布局检查为准。

维护功能对应手册页的定向原图核对见 MANUAL-AUDIT.md；本报告不宣称重新逐页核验整本手册，manual-audit 运行的是已建立的规则回归。机械运动与材料渐变仍属教学近似。真实设备、真实扬声器音色、浏览器工具栏缩放、人工双击离线使用和 Chrome／Firefox／Safari 未在本报告中宣称验证。

在 source 目录运行 `python verify.py` 可构建、同步入口、检查语法及审计工具、执行全部维护中的套件并刷新本报告。`python package.py --metadata-only` 只读取证据和同步报告；缺失当前证据时以非零状态退出。`python package.py` 只有全部检查通过才生成 ZIP。

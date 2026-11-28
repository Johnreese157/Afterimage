# 首次使用确认与默认黑色主题

<!-- current-release-status -->
**当前状态（2026-11-25）：已获用户 L3 授权并封装。** 产品源码 `f025125f`，正式验证基线 `30c0de90`。本轮完成真实 Release savedat 重启、写入失败、重复确认、保存中关闭保护、单实例、首帧窗口与安全专项；实际 ZIP 解压运行通过。详见[交付结果](../source/test-results/first-use-release-20261122/RESULTS.md)。下文记录 11 月 22 日源码阶段的范围和当时边界，不代表当前仍未封装；真实系统 DPI、跨屏及其他设备仍待人工验收。


2026-11-22，L2。基线 `db583aa8`；回退分支 `backup/pre-first-use-consent-20261122`。
本次不更新正式 HTML、EXE、ZIP、安装包或 DELIVERY-CURRENT.json。现有交付仍按原索引识别。

## 启动与保存

- 两份 HTML 壳初始带 `data-first-use="pending"`；独立于启动动画，预先隐藏并锁定业务界面。共用 `optics-lab/src/first-use.js` 在偏好初始化完成后检查确认版本，使用原生 modal、inert、捕获阶段事件与主应用路由守卫阻断未确认访问。
- 法律正文唯一维护来源为 `optics-lab/src/disclaimer-data.js`，从 Credits 原样迁出。确认版本 `2026-11-22` 与产品版本独立；仅明确改变确认版本才要求重读。原三语七段内容用摘要夹具锁定。
- 复选框默认未勾选。勾选不保存；点击确认后才提交 `{version, accepted:true}`。没有计时、滚动或关闭即同意行为，也不声称能技术证明用户读完。
- 原生使用现有 `savedat/settings.json` 的可选 `values.disclaimer` 字段；桥接键为 `afterimage.disclaimer.v1`，通过现有 CAS 和原子存储提交。浏览器使用原有 localStorage。字段不属于设置预览/取消事务，不修改练习、Garden 或实验档案。
- 原生不从浏览器镜像推断同意；读写失败保持关卡并提供重试。只有明确选择“仅本次会话继续”才在当前文档放行，并尝试以 sessionStorage 维持当前窗口会话。若两种浏览器存储都不可用，跨文档导航可能再次要求确认；界面明确不承诺永久保存。
- 保存期间禁用重复确认，沿用原生偏好 busy 与已有关闭保护。普通关闭不等于确认；中断时以实际落盘记录为准。Settings 可重读，不清除确认，也不丢弃设置草稿。
- 首次在主文档确认后进入主菜单。带原有 `home` 参数的 Optical Lab 在确认后通过原返回路径回主菜单；单独分发的 Optical HTML 没有主菜单，确认后开放其自身界面。

## 配色与构建

`prepaint.js` 在首帧读取已有合法配色，无有效值使用原黑色主题。主应用、Optical Lab 与原生默认值同步；已有暖白/中灰/黑色不变。独立 Optical HTML 的旧模块偏好继续使用原有迁移规则。新增“恢复默认配色”仅预览黑色，继续受确认/取消控制，不改变窗口、音量等默认值。

两套离线 builder 共用确认组件及首帧脚本，CSP 对实际内联脚本计算摘要；主工程保留生成的共享源码输入，供独立 source 快照使用。本轮仅在受管隔离副本生成 HTML，未运行维护目录的发布 builder。

## 验证边界

新增 `first-use-browser` 通过 `test_first_use.py` 纳入原完整开发验证入口，原 73 个运行套件及其断言计数不变。原业务测试通过测试专用辅助完成真实确认控件操作，不预填同意存储。旧默认暖白的回退断言改为黑色；其他三主题、存档及业务断言保留。Credits 旧免责声明断言随正文迁到 Settings 的阅读入口，音乐与滚动断言保留。请通过隔离验证入口运行，不在当前发行 HTML 上执行这些新源码测试。

独立 Optical Lab 直接入口、异步确认和拒绝访问另用受管离线浏览器专项；原生偏好 JS 使用明确的 IPC 夹具。Rust 存储新增测试源码，但本轮禁止编译任何 Windows EXE，因此 Rust/native runtime、真实关闭/Alt+F4、系统 DPI 和跨屏均不冒充已验收。

实际运行结果、失败记录、复测和发行文件不变核对见 `source/test-results/first-use-20261122/RESULTS.md`。

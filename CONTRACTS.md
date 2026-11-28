# 状态与公开接口契约

> 当前正式版本：**1.0.0**（2026-10-31）。当前功能、协议与验收入口见 [正式版说明](source/RELEASE-1.0.0.md)。下文带历史日期、版本或哈希的阶段记录保留原值，不代表当前构建验收。

2026-10-28 玩家层：`LAB.application.playerObservation(reviewedRunIds)` 仅返回当前单一控制器的只读事实，`playerKey()` 供呈现缓存失效；不暴露控制器可变引用。`prepare()` 返回校验后的规范 payload，并标记恢复过程中追加安全停止事件的 `normalized` 状态，尚未写回时保持 dirty。工作台替换若被玩家容量／身份校验拒绝，恢复原控制器。

`LAB.playerProgress` 仅管理 attempt ID、当前记录和封存历史；计分来源是冻结结果中的适用已知检查。`LAB.saves` schema 2 在一个受修订保护的记录中保存 current payload 和 progress，两者的当前 payload 必须相同。旧 schema 1 仍可读取。`LAB.shell.playerStatus()` 返回复制的玩家观察数据，`playerOverview()` 打开汇总层；新视图不重算设备算法、不接触 adapter。独立提交权限按本轮 run ID 记录，自由模式的 score／accuracy 必须为 null。完整容量与兼容边界见 SAVE-SYSTEM.md。


Phase II：运行模块和数据流见 ARCHITECTURE.md。`adapter.updateProfile(next, expected)` 必须在同一事务／同源目录写锁内比较原档案，已删除或已改变时拒绝，不能退回通用 put。目录模式要求 Web Locks；缺少该能力不报告 READY。示范 expect 读取结构化设备事实，不匹配教学反馈文案。具体复现与验证见 PHASE-II-AUDIT.md。

AFTERIMAGE 外壳：`LAB.application` 仅暴露页面生命周期、只读状态摘要、session 导出的 JSON 捕获、已验证候选的提交与成功存储后的同版本确认。Save Manager 管理外层操作员／Slot，不持有活动设备状态。导航不发 RESET；dirty 由实际存储完成与捕获版本核对清除，JSON 下载不能清除。完整存储及失效请求契约见 SAVE-SYSTEM.md。

`deviceType` 只在 FE-100 状态显式存在；原 PC 状态形状不变。`session.create/createCustom` 第三参数选择型号，省略保持 PC（旧调用兼容），app 首次启动明确传 FE-100。`polishing.values` 是补偿、`rig` 是独立教学误差；START 冻结两者。补偿仅改变后续新试片；改补偿拒绝旧片 RETOUCH。抛光轴位只影响接触解释，不改变处方；接触覆盖不认证光泽。

本文件描述现有 JavaScript 边界；类型注释用于维护，不把运行时输入校验替换成静态类型。

| 类型 | 所有权、单位与约束 |
|---|---|
| `State` | engine 返回的新设备状态；调用方视为只读。settings/parameters 是指令，caseData.truth 是独立真值。共享历史、病例或快照不得原地改写。 |
| `Event` | session 白名单事件；数值、字段和配额先校验再入 engine。未知或超域抛 SessionError；调用方必须保留旧 controller。 |
| `SessionController` | state、合法事件和计时压缩由 session 管理。dispatch 返回新控制器；导入先在候选中校验和重放，成功后 app 才替换当前练习。 |
| `Workpiece` | 每眼实体身份、原毛坯和累积切口。只有 NEW_BLANK 建立新材料；装入、取出、改眼别、重启不能回生。 |
| `Snapshot` | START 冻结的工单、描形、制块、设置与维护值。后续采集和当前面板不得覆盖。 |
| `CompletedRun` | 已完成加工及 result 的历史事实；预览、维护补偿和复盘只能读取。 |
| `TraceRig` | 独立描形装夹事务；安装、手扶、拆卸与加工机装片是不同锁。 |
| `TracerCalibration` | 标准件校准独立事务；drift 与 factor 分开保存，candidate 只在完整校准完成时提交。复验 readings 与工单 trace 分开，移除标准件后恢复普通 Length；已有工单、快照和成品不回写。 |
| `Scan` | 采集进度、停止和完成轮廓。DATA SET 才将待调入轮廓提交加工机。被拒绝采集可按已有契约记录 error 尝试，但不能毁掉已载入轮廓或运行快照。 |
| `Maintenance` | 独立设备误差、补偿、冻结试片测量及修整状态。调整补偿不修改误差来源或历史试片。取消恢复进入事务的值；合法重启清理临时运行。 |
| `WorkOrder` | 经过有界 JSON/白名单/几何验证的蓝图；名称是不可信文本。create 建立独立病例，不能直接信任输入中的结果或状态。 |

`engine.dispatch(State, Event) → State`：无 DOM、网络和墙钟副作用。按事件复制可写字段，历史共享只读。领域拒绝允许反馈、sequence、history 更新，实体和已存在事务保持。`powerCycleAdmission(State)` 是无副作用准入，先于任何描形或维护删除。接受重启才提交清理。

`tracing.dispatch/mechanics`：在 engine 提供的候选状态内处理描形事件；返回状态表示已处理，空值表示主引擎继续处理。部分兼容描形路径会将转换后的既有事件委派 engine；不以递归或删状态绕过 POWER_CYCLE 准入。maintenance 的布尔 handled 同样不等于“操作成功”，是否接受看明确状态转移契约，不能搜索反馈文字判断。

`session.create/createCustom/dispatch/import/export`：唯一 UI 设备事件入口，先验证再记录；export 导出事件而非信任序列化结果。当前 session schema 为 1、replay 为 23。规则5–22须经兼容性校验并明确同意后按规则23重算副本；规则22的校准迁移另有受检验的用户历史恢复路径；FE-100支持其规则20起的记录。槽形判定按实际截面重新计算；旧PC记录保留PC身份，不能把旧POL无效按键解释为开启抛光。恢复运行中加工、描形和修整按既有契约暂停；标准件校准／复验取消当前运动，未完成candidate不提交。恢复配额必须包含取消校准和抛光惯性停稳动作，满额文件也须可安全恢复。

`tracerCalibration.dispatch`：无 DOM 状态转移；只允许已安装的已知类型，不从患者目标估算校准。`TC_TICK` 有界且不使用墙钟，app 复用单一动画循环。正常采集在新轮廓生成时应用该来源的比例因子，不修改已采集数据。view 只读投影，图形保持 480×224。

`handlingView/tracingView/maintenanceView.update`：只读投影，不可写设备。插值只修改本地候选显示状态；比较具体 DOM 属性避免同值写入。描形几何缓存仅依赖 frame、contours 引用及 source；新病例/新轮廓引用失效。主 app 的 geometry 缓存以当前状态或冻结 snapshot 身份失效；fixture 缓存包含实际输入身份、制块、参数与设置，最多 16 项。主题不影响物理几何，历史选择使用冻结结果而非当前预览。

几何毫米与 SVG 像素不可互换。佩戴者坐标 +x 向右、+y 向上，截面 +z 向后；屏幕 y 向下。处方轴位为正面 TABO 的 180° 周期，不能直接当成几何弧度。显示转换负责 mm→px 和角度转换；加工计算保持模型单位。

回归定位：power-cycle/lifecycle/async-state/async-browser 检查事务和陈旧回调；regression/geometry-evidence 保护独立真值、切口与冻结结果；render-projections/render-efficiency 检查只读投影与节点稳定；security 检查输入契约。

实验台契约：`diagrams.experiment` 在设备或冻结快照的副本中改变一个参数，不 dispatch、不回写已贴杯、工件或历史结果；切换参数重新取基准。截面选择是视图偏好，试验使用基准选中的同一个采样截面，禁止分别取两份模型各自最薄处后声称是同点差值。输入控件替换前使旧监听失效；数字输入的 input/change 不得重建同字段节点。

语言层契约：`locale`／`locale-ui` 不依赖 session、engine、application、saves 或 storage，不派发设备事件。中文、英文和日文共享同一控制器及序列化字段；用户内容、目录名及 JSON 数据不翻译。语言偏好单独存储，不标记练习为已保存；模板缓存不得以已翻译 DOM 作为原始输入判据。

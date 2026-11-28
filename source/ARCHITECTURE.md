# AFTERIMAGE 1.0.0 — 架构与扩展边界

更新：2026-11-11。主模拟器维护来源为 `source/src/`，交付为内嵌脚本、样式、素材和剧本的 `FE-100-LAB-v1.0.0.html`。光学实验室独立维护于 `optics-lab/src/`，完整运行还需保留 `optics-lab/dist/OPTICS-LAB.html` 的相对路径。两份 HTML 均可离线运行，不依赖 CDN 或在线媒体。光学实验室的 Three.js 代码已内嵌，版本与来源由 `optics-lab/vendor/manifest.json` 锁定。历史 Phase II 记录保留在 PHASE-II-AUDIT.md；当前契约以下文及构建清单为准。

## 模块和依赖

当前主模拟器有 **49 个 JavaScript 模块**；光学实验室另有 **32 个独立 JavaScript 模块**。`modules.py` 是构建顺序、LAB 导出所有权、初始化依赖及允许调用依赖的唯一清单；构建拒绝遗漏、重复、未登记模块及顺序错误。完整逐模块入口和源码位置由 [CODE-MAP.md](CODE-MAP.md) 生成。

| 责任 | 模块 |
| --- | --- |
| 三语与 DOM 本地化 | locale-data、locale-ja、locale、locale-ui |
| 资料与几何 | curves、data、machining、workorders、state-access |
| 设备规则与事件 | size-adjustment、bevel-adjustment、secondary-calibration、polishing、maintenance、service、tracing、tracer-calibration、engine、session、assessment |
| 只读解释与屏幕 | practice、diagrams、lcd、lcd-view、handling-view、guidance、maintenance-view、maintenance-study、polishing-study、tracing-view |
| 隔离示范 | demos、demos-advanced、maintenance-demos、polishing-demos、demo-player |
| 保存与用户记录 | storage、player-progress、save-manager、player-view |
| 教学与导航 | learning、learning-view、workspace、step-guide、step-guide-view |
| 花园 | garden、garden-view |
| 应用协调 | app、app-shell |

初始化依赖图无循环。调用期有三个强连通分量：① assessment、engine、maintenance、service、size-adjustment、tracer-calibration、tracing；② handling-view、maintenance-view；③ app、app-shell。它们不在注册时沿环执行。保留现有状态所有权和受控调用，通过边界测试检查重入与共享引用；不能仅凭有环就推断无限递归，也不能据此声称任意新调用都安全。

源码直读验证也调用实际构建器展开花园 JSON／图片，再按清单加载到隔离 VM，不写正式 HTML。它不复制另一套素材替换或模块装配逻辑。

## 状态所有权

```mermaid
flowchart TD
  UI[设备控件] --> App[app：唯一活动 controller]
  App --> Session[session.dispatch / import / export]
  Session --> Engine[设备规则与领域模块]
  Engine --> State[候选状态与冻结结果]
  State --> App
  App --> Views[LCD / 动画 / 教材 / 试验副本]
  Shell[app-shell：路由、存档身份与请求代次] --> API[application 受控接口]
  API --> App
  Shell --> Saves[save-manager：元数据与经校验的封装]
  Saves --> Storage[IndexedDB / 授权目录]
  Saves --> Session
  State --> Progress[player-progress：历史、复习与笔记]
  Progress --> Shell
```

| 数据 | 所有者与边界 |
| --- | --- |
| 活动设备 | app 闭包中的 controller；state 随 controller 一起更新。外壳和 Save Manager 不直接修改加工内部状态。 |
| 设备事件 | session 是导出、校验、重放与恢复权威。engine 和领域模块只处理候选，不依赖 DOM、磁盘或页面导航。 |
| 冻结结果 | START 冻结加工快照；后续设置不能反写已完成结果。新毛坯创建新工件，重新装片不能还原已去除材料。 |
| 外部工单 | workorders 校验并复制蓝图，工单真值与面板输入分开；用户名字不参与物理计算。 |
| 示范 | demo-player 临时控制器，进入前保留原练习，退出恢复；示范不能保存成当前正式设备练习。 |
| 试验台 | 独立副本计算，不回写设备。记录按钮保存冻结试验方案到用户笔记；切换存档清理旧实时试验。 |
| 用户进度 | player-progress 保存当前尝试、历史、名字、引导偏好与笔记；花园阅读另存于用户存档封装的可选 garden 字段。评分消费冻结结果，不向设备注入第二份真值。 |
| 引导 | step-guide 读取当前公开流程；step-guide-view 负责展示；app-shell 协调模态优先级和保存。阅读或点下一步不等于实际设备动作完成。 |
| 检索与补练 | learning 读取既有教材和已公开结果；learning-view 只渲染与发出动作。独立练习提交前不暴露隐藏答案。 |
| 花园 | garden 管理纯阅读状态，garden-view 管理对话与图片；不调用设备加工、评分或修改工单。 |
| 导航与阅读 | workspace 管理工位、观察／阅读选择、焦点和覆盖层。普通路由不派发 RESET。 |
| 身份与存储 | shell 持有 Slot 和内部操作员 ID；storage 负责持久化。新用户只建立用户存档并命名，兼容操作员管理仍存在。 |

## 保存和异步边界

设备 session schema **1**、replay **23**；新用户存档外层 schema **2**、用户进度 schema **4**；IndexedDB version **3**。显示版 **1.0.0** 与这些独立协议无数值推导关系。旧用户进度 1–3 接入时补全笔记；旧外层 schema 1 继续按其原契约校验。

`application.capture()` 返回序列化内容与 revision/generation。只有实际写入成功且仍是同一代、同一版本，`stored(capture)` 才清除 dirty。保存期间继续操作，较新修改保持未保存。下载事件不代表持久化成功。

导入先完整校验并重放候选，commit 再检查请求代次。载入、切槽、切操作员及新练习使过期结果失效。保存列表读取摘要，不为了列出名字重放每份设备档案；实际载入仍执行完整验证。文案身份与行为指纹分开，不能因翻译变化拒绝旧存档。

用户历史有条数与整体 32 MiB 边界；试验笔记最多 20 条、4 MiB，达到上限拒绝新增，不自动删除证据。自由探索 score/accuracy 为空；时间戳用于排序，不作为速度评分。独立练习须当前双眼结果都提交才公开整单结果。旧评分版本分组，不把未检查或未知项当作通过。

## 生命周期和权限

应用是页面级单实例。页面切换调整视图和动画调度，不重建第二个活动设备。离开工作台暂停示范；不需要动画的页面停止设备 RAF，返回按现有规则继续。启动视觉序列为 3 秒；真实存储探测独立进行，不伪造 READY，不自动弹目录授权。

IndexedDB 成功以事务完成为准；目录模式需明确授权、同源 Web Locks，并以关闭流和读回核验确认。此机制不保证其他程序直接编辑、跨浏览器竞争或断电级多文件原子事务安全。Git 回退不自动回退数据库。

## 测试资源与发布

测试配置、下载和工作目录由 artifacts 管理，以租约、进程身份和所属 Job 识别资源。正常结束等待自己的浏览器退出并回收；句柄转交后登记失败也关闭自己的 Job。Windows 临时占用可有界重试，永久失败仍报错。下次启动按归属回收陈旧资源，不只凭年龄或 PID 删除。

`build.py --sync-entry` 按同一清单构建，注入身份与 CSP 哈希，更新事实和代码索引。`verify.py` 的完整门禁绑定源码、测试和发布字节；`package.py` 拒绝过期证据，并自动收入维护目录的 Markdown 文档。`handoff.py` 在新受管目录解包、逐字节重建，运行设备、保存、用户进度、花园、引导和学习工具的实际离线抽验。报告及截图保留，临时配置回收。

完整回归检查维护中的数学算例和手册规则，不是对任意参数组合的证明，也不等于厂家算法、实机或学员能力认证。当前实际验收见 [正式发布审计](RELEASE-1.0.0-AUDIT.md) 和 [TEST-RESULTS.md](TEST-RESULTS.md)。新增模块须登记所有权和依赖；新增设备须自带校验与 session 边界，不把故事、角色或菜单状态塞进 engine。

# Phase II Rev.2：桌面设置与生命周期

当前维护分支 `repair/desktop-close-instance-20261112`，基于菜单修复与 L1/L2/L3 流程提交 `6f1c0c80`。本说明描述当前桌面适配；原 PoC 文档和测试记录仍作为历史证据保留。产品实现验收、真实 GUI 和发行验收是三个不同门槛。

## 页面与数据

主菜单的三个同级入口是 **Simulations / Optical Lab / Garden**。菜单修复提交 `32763246` 已撤去主页重复的“Simulations 工具与公共快捷入口”区域；原有工具位于对应的 Simulations 页面，公共设置与退出仍可用。没有活动练习时，Simulations 进入原有新建/准入流程。

| 路径 | 保留规则 | 离开或恢复 |
| --- | --- | --- |
| Simulations ↔ 主菜单 ↔ Garden | 同一主 HTML、同一控制器；内存练习、Garden 游标与历史保留 | 页面切换本身不承诺保存；沿用原手动 Save |
| 主 HTML → Optical Lab | 顶层导航到独立 Optical HTML；同一原生窗口和 WebView | 忙操作阻止离开；脏数据沿用 beforeunload 确认；放弃意味着内存改动不会保存 |
| Optical → 主菜单 | 现有 home 校验及 replace 导航 | 先结束异步操作；有改动时提供保留/导出/放弃；导出发起不等于文件已落盘，不据此清 dirty |
| 重新进入 Optical | 新的实验页面实例 | 临时实验不跨卸载保留；需要现有 JSON 导入恢复 |
| 刷新 | 主页面回菜单；Optical 沿用回主菜单行为 | F5/Ctrl+R 在异步替换/存储忙期间阻止；浏览器工具栏强制刷新仍遵循浏览器自身确认机制 |
| 异常进程终止 | 仅承诺最后完成的事务记录 | 未提交事务/未保存游标不可当作成功；启动后从原有存档与 recovery 副本恢复 |

浏览器与 Tauri 的 localStorage/IndexedDB 容器不同。identifier 保持 `app.afterimage.windows-poc`；正常启动新 EXE 与旧 PoC 使用相同身份，**测试前先导出已有记录**。自动测试用隔离 profile，没有迁移或访问真实用户存档。没有改变 schema、replay、存储版本或序列化格式。

## 关闭协议

`LAB.shell.departure()` 和 `OpticsLab.departure()` 向宿主提供 ready/busy/dirty 的现有状态视图；不是新的业务状态机。主系统 busy 覆盖实际 save/new/storage/load/player 操作、shell 异步任务和 File 导入。Optical 覆盖可替换/提交实验的异步操作，并保留原请求世代防止晚到结果覆盖有效状态。

原生 `CloseRequested` 阻止默认销毁，然后执行当前文档的 guard：`0` 忙/未就绪，`1` 可关闭，`2` 用户取消。忙时不提供丢弃选项；只有 `1` 销毁。用户确认后再检查一次 busy。重复请求合并；页面加载世代改变后忽略旧回调。eval 失败留在窗口，不存在固定超时强制销毁。保存成功仍由原存储适配器的事务完成及复核决定。

忙时显示三语非模态提示，不抢焦点、不遮断输入。当前 guard 连续五秒没有响应时，本次退出失效，并用独立于 renderer 的 Windows 提示说明应用仍保持打开。提示只有确认按钮，不提供强制丢弃；恢复后先保存，再重新关闭。请求序号与页面世代共同拒绝过期回调；已过期但尚未执行的 guard 不再打开旧确认框。

现有“是否放弃未保存更改”确认框通过当前请求票据暂停计时，用户思考时间不算卡死；原生文件对话框禁用 owner 时也暂停计时。超时从不授予关闭许可，也不宣称保存成功。**永久卡死或进程崩溃仍不能保证未提交内容恢复**，本次仅修复可反馈、可恢复重试的关闭路径。

## 原生显示设置

三个 Section 都可进入“显示与音频”。Windowed、Maximized、Fullscreen 使用 Tauri 的原生窗口 API；没有改变 Windows 分辨率，也没有新增独占全屏模式。窗口化预设为 1280×720、1600×900、1920×1080 **客户端逻辑像素**，实际值按当前 monitor 的物理工作区 / DPI 夹限，保留边框余量。

页面显示 monitor 物理像素、可用工作区、实际 Windows scale、客户端逻辑/物理尺寸、CSS viewport 和实际 3D canvas 像素。它们不是同一个量。较小显示器上不能保证选中预设等于最终实际尺寸，UI 回读实际状态。

偏好键 `afterimage.desktop.display.v1`：mode/width/height，仅保存在 localStorage，不进入业务存档。记录最后有效窗口化尺寸；全屏/最大化不替换该尺寸；最小化不写偏好。启动验证非法值并回退默认 1440×900（随后夹限）。不保存屏幕坐标；恢复时居中于当前可用 monitor。Moved/Resized/ScaleFactorChanged 事件触发去抖回读，monitor/work area/DPI 签名改变时重新检查夹限与可见性。实际跨显示器和 125/150/200% 系统缩放尚需人工签收。

本轮未添加 F11 或 Alt+Enter，避免覆盖设备既有键盘控制；通过设置 UI 切换全屏。纯 HTML 中原生显示控件明确禁用，其他能力保留。

## 音频偏好与边界

唯一共享适配源码为 `optics-lab/src/desktop-preferences.js`，由两个现有构建器嵌入，不复制业务模块。`afterimage.audio.preferences.v1` 仅保存 `{volume:0..100, muted:boolean}`，默认 60 / false。0 音量与显式静音独立；取消静音不擅自改变数值。三个 Section 读取同一偏好，独立于加工事件、实验数据、Garden 记录。

当前未发现可纳入正式发行的 BGM 曲目，播放按钮禁用并显示“尚未提供曲目”。内部测试使用自生成 PCM WAV，验证真实 HTMLAudioElement 的播放时间、音量、静音、拒绝播放、解码失败和释放。此测试音频不装入产品。

控制器只接收内嵌 audio data URL 或本地 blob URL；不会请求网络音乐。新曲目替换旧实例时先释放；pagehide 时 pause、去 src、load 并清引用。跨 HTML 不提供无缝播放。同主 HTML 的 Section 路由不会复制音频实例。设备原有提示音与 Garden 原有剧情/占位控制未改动。

主构建会在发布事务内生成 `source/src/media/desktop-preferences.js` 镜像输入，供独立源码快照与原有纯构建测试使用；禁止手工维护该副本。正式主构建读取唯一 Optical 源，纯构建在源可见时校验镜像一致性。显式模板 token 声明依赖，缺少镜像会失败；原有不使用该 token 的最小构建仍可运行。镜像由现有 media 哈希清单覆盖。两个 HTML 的结果字节在此兼容修正前后完全一致。

## 权限与构建

只创建配置中的 main WebView window，内部导航白名单仅允许两个本地 HTML，所有新窗口请求拒绝。用户主动点击外部参考链接可通过受限 `desktop_reference` 打开系统浏览器；内部业务不走此通道。官方 `tauri-plugin-single-instance` 固定为 2.5.5，最先注册：重复启动只显示、还原及聚焦已有 main 窗口，忽略启动参数，不导航、不导入、不修改当前数据。保持原 identifier；同一 Windows 会话中使用相同标识的新版构建共享实例锁。官方插件的隐藏消息窗口与系统提示框不承载任何 Section 或第二个 WebView。

原 PoC EXE 没有该插件，不能追溯阻止旧 EXE 同时启动。原生自动测试必须串行，并先关闭同标识的正常运行实例；测试使用隔离 profile，不能为了测试改动正常用户的数据或 app identifier。

`withGlobalTauri=false`，使用精确版本的官方 Tauri API bundle 在私有闭包中提供冻结的 `AfterimageNative`：display / close / reference。Capabilities 仅允许 main 使用显示、关闭、参考链接及两项私有握手（提示语言、当前关闭确认等待）；命令再次验证来源与窗口标签。两项握手不能修改存档或授予关闭许可；没有开放通用 fs、process、shell 或 create-window 权限。音频 CSP 仅新增 `media-src data: blob:`，`connect-src 'none'` 和脚本哈希限制保留。

独立 HTML：先 `python optics-lab/tools/build.py`，再在 source 执行 `python build.py --sync-entry`。日常只改主界面可用 `python desktop/build.py --html-only --frontend main`。L2 Windows 默认使用 `python desktop/build.py --frontend main --offline` 的 Debug 构建；`AFTERIMAGE_CARGO_HOME` 可指向已验证的离线缓存。纯宿主改动且嵌入 HTML 已核对未变时，可直接执行相同 target/cache 下的 `cargo build --locked --offline`。Release 与 `desktop/package-phase2.py` 仅按明确 L3 要求执行，不能将旧哈希校验当作新版本验收。

开发验证仍是 source 下 `python verify_changed.py --plan` → 按计划执行 `python verify_changed.py --jobs 3 --timeout 600`；独立 Optical 数值/浏览器和原 `source/package.py` 门槛不变。新增关闭与单实例专项位于 `desktop/tests/`。测试入口通过既有 artifacts 管理器运行，数据、下载、进程均隔离。旧 evidence-final 仅证明其绑定版本；当前 L2 证据和剩余人工范围另行记录，不能冒充正式发行验收。

# AFTERIMAGE 人工審計導覽

构建 SHA-256：`1269ef97671abe450a626343aba7bb447ac0f092f3912a66478c8e94bded6094`。当前事实见 [CURRENT-FACTS.md](CURRENT-FACTS.md)，所有权与接口契约见 [CONTRACTS.md](CONTRACTS.md)。

此索引由 `build.py` 依當前來源及發布 HTML 產生，行號對應同次構建。穩定標記 `AUDIT:…` 可用 Ctrl+F 搜尋；VS Code 的 region 可摺疊。

## 從哪裡開始

先讀 `app.js` 的 APP-12／APP-02，再讀 SESSION-05 與 ENG-12。一次設備操作的路徑為：

```text
shell.html 的 data-action
  → app.activate（分辨設備鍵、教學操作與幫助）
  → app.send → session.dispatch（校驗／記錄／動畫壓縮）
  → engine.dispatch（狀態限制、加工規則與快照）
  → app.render → lcd／各教學視圖
```

幾何問題沿 ENG-06 → CUT-04 → ASSESS-05；存檔問題沿 SESSION-06／07；顯示問題沿 APP-05 → LCD-03／04 → CSS-19。

| 起點標記 | 責任 | 維護來源 | 單檔 HTML 行號 |
|---|---|---|---:|
| `AUDIT:BUNDLE-LOCALE` | 三语文本、上下文术语与本地语言偏好；不接触设备或存档状态 | [locale.js](src/locale.js) | [29689](release/FE-100-LAB-v1.0.0.html#L29689) |
| `AUDIT:BUNDLE-LOCALE-UI` | 界面翻译、用户文本保护及确定性 SVG 排版 | [locale-ui.js](src/locale-ui.js) | [47574](release/FE-100-LAB-v1.0.0.html#L47574) |
| `AUDIT:BUNDLE-LOCALE-JA` | 完整日文教材、设备术语与上下文标签 | [locale-ja.js](src/locale-ja.js) | [12245](release/FE-100-LAB-v1.0.0.html#L12245) |
| `AUDIT:LOCALE-MESSAGES` | 经操作手册核对的中文与英文教材目录 | [locale-data.js](src/locale-data.js) | [7135](release/FE-100-LAB-v1.0.0.html#L7135) |
| `AUDIT:BUNDLE-APP-SHELL` | Boot、操作员与 Slot 协调；只经 application 访问活动练习 | [app-shell.js](src/app-shell.js) | [46589](release/FE-100-LAB-v1.0.0.html#L46589) |
| `AUDIT:BUNDLE-STORAGE` | 实际事务、目录权限和并发写入保护 | [storage.js](src/storage.js) | [40187](release/FE-100-LAB-v1.0.0.html#L40187) |
| `AUDIT:BUNDLE-SAVE-MANAGER` | 外层元数据与 session 权威保存契约 | [save-manager.js](src/save-manager.js) | [41154](release/FE-100-LAB-v1.0.0.html#L41154) |
| `AUDIT:HTML-03` | 病例、準備工位及 DOM 掛載點 | [shell.html](src/shell.html) | [5612](release/FE-100-LAB-v1.0.0.html#L5612) |
| `AUDIT:CSS-19` | LCD 容器與 SVG 視框；螢幕斷點集中於 CSS-10，列印見 CSS-14 | [styles.css](src/styles.css) | [3880](release/FE-100-LAB-v1.0.0.html#L3880) |
| `AUDIT:CURVE-02` | 連續曲線採樣與誤差界 | [curves.js](src/curves.js) | [29894](release/FE-100-LAB-v1.0.0.html#L29894) |
| `AUDIT:DATA-01` | 設備配置、證據、虛構病例與教材 | [data.js](src/data.js) | [30035](release/FE-100-LAB-v1.0.0.html#L30035) |
| `AUDIT:GUIDE-01` | 操作参数用途、条件与结果说明；GUIDE-02 为精确教材路由 | [guidance.js](src/guidance.js) | [39208](release/FE-100-LAB-v1.0.0.html#L39208) |
| `AUDIT:MAINT-STATE` | 轴位与定位校正、试片测量及空载砂轮修整状态 | [maintenance.js](src/maintenance.js) | [31986](release/FE-100-LAB-v1.0.0.html#L31986) |
| `AUDIT:BUNDLE-SECONDARY-CALIBRATION` | Groove and SFB calibration, independent offsets and trial measurements | [secondary-calibration.js](src/secondary-calibration.js) | [31782](release/FE-100-LAB-v1.0.0.html#L31782) |
| `AUDIT:BUNDLE-POLISHING` | PLB-2R 型号、抛光校准、独立误差与冻结测量 | [polishing.js](src/polishing.js) | [31836](release/FE-100-LAB-v1.0.0.html#L31836) |
| `AUDIT:BUNDLE-POLISHING-STUDY` | 屏外抛光操作、标准试片与复测面板 | [polishing-study.js](src/polishing-study.js) | [39582](release/FE-100-LAB-v1.0.0.html#L39582) |
| `AUDIT:BUNDLE-POLISHING-DEMOS` | 四组抛光校准及抛光轮修整示范 | [polishing-demos.js](src/polishing-demos.js) | [38582](release/FE-100-LAB-v1.0.0.html#L38582) |
| `AUDIT:BUNDLE-SERVICE` | Virtual counters, maintenance reminders and injected timeout recovery | [service.js](src/service.js) | [32094](release/FE-100-LAB-v1.0.0.html#L32094) |
| `AUDIT:CUT-04` | 球面、尖邊、槽、SFB 與不可逆切口 | [machining.js](src/machining.js) | [30875](release/FE-100-LAB-v1.0.0.html#L30875) |
| `AUDIT:JOB-05` | 自訂工單白名單、幾何及輸入域校驗 | [workorders.js](src/workorders.js) | [31646](release/FE-100-LAB-v1.0.0.html#L31646) |
| `AUDIT:ENG-12` | 設備事件與狀態轉移主入口 | [engine.js](src/engine.js) | [34099](release/FE-100-LAB-v1.0.0.html#L34099) |
| `AUDIT:SESSION-05` | 合法事件、動畫壓縮、存檔及舊版重放 | [session.js](src/session.js) | [36328](release/FE-100-LAB-v1.0.0.html#L36328) |
| `AUDIT:TEACH-03` | 只讀復盤與操作原因解釋 | [practice.js](src/practice.js) | [36753](release/FE-100-LAB-v1.0.0.html#L36753) |
| `AUDIT:DIAGRAM-02` | 只修改副本的教學圖解實驗 | [diagrams.js](src/diagrams.js) | [36923](release/FE-100-LAB-v1.0.0.html#L36923) |
| `AUDIT:ASSESS-05` | 完成記錄的光學、輪廓和裝配分析 | [assessment.js](src/assessment.js) | [37518](release/FE-100-LAB-v1.0.0.html#L37518) |
| `AUDIT:LCD-03` | 設備畫面 SVG 與數值格式 | [lcd.js](src/lcd.js) | [37771](release/FE-100-LAB-v1.0.0.html#L37771) |
| `AUDIT:DEMO-01` | 专用示例、步骤与设备结果断言 | [demos.js](src/demos.js) | [38246](release/FE-100-LAB-v1.0.0.html#L38246) |
| `AUDIT:DEMO-03` | 高度、制块、覆盖、GUI、槽壁及修边示范；DEMO-04 为短操作 | [demos-advanced.js](src/demos-advanced.js) | [38336](release/FE-100-LAB-v1.0.0.html#L38336) |
| `AUDIT:DEMO-05` | EX 后曲线及 SFB 顺序示范；共用动态播放器 | [demos-advanced.js](src/demos-advanced.js) | [38445](release/FE-100-LAB-v1.0.0.html#L38445) |
| `AUDIT:PLAYER-01` | 示范事务、失败停止与接手检查点 | [demo-player.js](src/demo-player.js) | [38658](release/FE-100-LAB-v1.0.0.html#L38658) |
| `AUDIT:APP-DEMO` | 示范与原练习隔离、计时器清理和完整恢复 | [app.js](src/app.js) | [43989](release/FE-100-LAB-v1.0.0.html#L43989) |
| `AUDIT:HANDLING-02` | 琥珀色辅助显示器：只读手动状态与可中断动画 | [handling-view.js](src/handling-view.js) | [38943](release/FE-100-LAB-v1.0.0.html#L38943) |
| `AUDIT:TRACING-01` | 独立描形事务、停止与完成后提交 | [tracing.js](src/tracing.js) | [32144](release/FE-100-LAB-v1.0.0.html#L32144) |
| `AUDIT:TRACING-VIEW-01` | 固定描形场景与测针、轮廓和场景切换 | [tracing-view.js](src/tracing-view.js) | [39664](release/FE-100-LAB-v1.0.0.html#L39664) |
| `AUDIT:APP-12` | 按鍵路由、DOM、下載、動畫與第一次啟動 | [app.js](src/app.js) | [45684](release/FE-100-LAB-v1.0.0.html#L45684) |

## 審計時要分清的資料

| 欄位／層 | 意義與變動邊界 |
|---|---|
| `caseData.truth` | 獨立病例需求；面板操作不能改答案。 |
| `settings`／`parameters` | 目前操作員輸入／設備操作參數；不是物理工件本身。 |
| `trace`／`pendingTrace` | 已載入／待載入描形；下一次采集不可改正在加工的快照。 |
| `block`／`workpieces`／`mountedEye` | 真實制塊位置、物件 ID／剩料與實際裝入眼別；改顯示眼別不等於換片。 |
| `snapshot`／`workflow` | 啟動時凍結的加工輸入／本次工序及確認流程。 |
| `simulation` | 顯示截面角度、索引、游標與旋轉，不能直接當作新的加工結果。 |
| `runs`／`completed`／`result` | 已完成的凍結記錄與評估；後續面板值不能覆蓋過去結果。 |
| UI 偏好與圖解副本 | topic、速度、viewMode、圖解實驗只控制教學與顯示；設備動作應走 session。 |

座標使用 mm，+x 為佩戴者右、+y 向上、截面 +z 向後。處方軸位另用正面 TABO 約定，換算見 ASSESS-02。

## 狀態與審計關卡

通常操作順序為 idle → traced → loaded → blocked → mounted → clamped → running → complete。running 可 STOP 成 stopped，再 START 繼續；GUI／EX、薄片或夾具提示可進 awaiting，需明確確認。這是典型路徑，實際分支以 ENG-12／EVT-08 為準。

1. 查 UI 事件是否經過 session 的欄位白名單，未繞過引擎寫 state。
2. 查 running／stopped／awaiting／processed 的操作限制及物件身份。
3. 查 snapshot 是否在正確時間建立，完成後是否只追加歷史、只減材。
4. 查手冊行為與教學近似的註解、參數 evidence 和來源頁碼。
5. 查無解、超域、缺資料與不確定結果是否被保留，沒有改成假成功。
6. 查畫面是否讀正確的當前或凍結資料，LCD 未洩漏隱藏答案或教學評分。

## 分區索引

每列提供來源行號與發布 HTML 行號。ID 比行號穩定；編輯後重新構建即可更新本表。

### shell.html

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:HTML-01` | 頁面資訊與離線限制 | [12](src/shell.html#L12) | [12](release/FE-100-LAB-v1.0.0.html#L12) |
| `AUDIT:HTML-02` | 頁首與主導航 | [30](src/shell.html#L30) | [5431](release/FE-100-LAB-v1.0.0.html#L5431) |
| `AUDIT:HTML-03` | 病例、存檔與外部準備工位 | [211](src/shell.html#L211) | [5612](release/FE-100-LAB-v1.0.0.html#L5612) |
| `AUDIT:HTML-04` | 設備工作台與原廠按鍵 | [263](src/shell.html#L263) | [5664](release/FE-100-LAB-v1.0.0.html#L5664) |
| `AUDIT:HTML-05` | LCD 與鍵盤事件掛載點 | [311](src/shell.html#L311) | [5712](release/FE-100-LAB-v1.0.0.html#L5712) |
| `AUDIT:HTML-06` | 教學、截面、量化評估與結果 | [364](src/shell.html#L364) | [5765](release/FE-100-LAB-v1.0.0.html#L5765) |
| `AUDIT:HTML-07` | 右側上下文教材 | [428](src/shell.html#L428) | [5829](release/FE-100-LAB-v1.0.0.html#L5829) |
| `AUDIT:HTML-08` | 頁尾、對話框與檔案輸入 | [437](src/shell.html#L437) | [5838](release/FE-100-LAB-v1.0.0.html#L5838) |
| `AUDIT:HTML-09` | 離線腳本組裝入口 | [488](src/shell.html#L488) | [5889](release/FE-100-LAB-v1.0.0.html#L5889) |

### styles.css

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:CSS-01` | 色票、字型與基礎重設 | [7](src/styles.css#L7) | [45](release/FE-100-LAB-v1.0.0.html#L45) |
| `AUDIT:CSS-02` | 背景、品牌與頁首導航 | [326](src/styles.css#L326) | [364](release/FE-100-LAB-v1.0.0.html#L364) |
| `AUDIT:CSS-03` | 三欄工作台與共用標題 | [475](src/styles.css#L475) | [513](release/FE-100-LAB-v1.0.0.html#L513) |
| `AUDIT:CSS-04` | 病例、表單與一般按鈕 | [529](src/styles.css#L529) | [567](release/FE-100-LAB-v1.0.0.html#L567) |
| `AUDIT:CSS-05` | 加工路徑與外部準備工位 | [749](src/styles.css#L749) | [787](release/FE-100-LAB-v1.0.0.html#L787) |
| `AUDIT:CSS-06` | 設備外殼與加工窗口 | [943](src/styles.css#L943) | [981](release/FE-100-LAB-v1.0.0.html#L981) |
| `AUDIT:CSS-07` | 操作面板、LCD 容器與共用按鍵 | [1225](src/styles.css#L1225) | [1263](release/FE-100-LAB-v1.0.0.html#L1263) |
| `AUDIT:CSS-08` | 結果、歷史與教材欄 | [1449](src/styles.css#L1449) | [1487](release/FE-100-LAB-v1.0.0.html#L1487) |
| `AUDIT:CSS-09` | 頁尾、對話框與無障礙輔助 | [1837](src/styles.css#L1837) | [1875](release/FE-100-LAB-v1.0.0.html#L1875) |
| `AUDIT:CSS-11` | 動態圖層、結果與教材內容 | [2012](src/styles.css#L2012) | [2050](release/FE-100-LAB-v1.0.0.html#L2050) |
| `AUDIT:CSS-13` | 會話存檔與完成／預覽區別 | [2431](src/styles.css#L2431) | [2469](release/FE-100-LAB-v1.0.0.html#L2469) |
| `AUDIT:CSS-15` | 原廠鍵盤分組與手動操作區 | [2562](src/styles.css#L2562) | [2600](release/FE-100-LAB-v1.0.0.html#L2600) |
| `AUDIT:CSS-GUIDE` | 操作辅助不改变 LCD 字体、比例与按键网格 | [2566](src/styles.css#L2566) | [2604](release/FE-100-LAB-v1.0.0.html#L2604) |
| `AUDIT:CSS-16` | 獨立教學控制與比較視圖 | [3196](src/styles.css#L3196) | [3234](release/FE-100-LAB-v1.0.0.html#L3234) |
| `AUDIT:CSS-18` | 自訂工單與量化評估表單 | [3562](src/styles.css#L3562) | [3600](release/FE-100-LAB-v1.0.0.html#L3600) |
| `AUDIT:CSS-19` | SVG LCD 視框與外部說明 | [3842](src/styles.css#L3842) | [3880](release/FE-100-LAB-v1.0.0.html#L3880) |
| `AUDIT:CSS-DEMO` | 教材示范、控制条与目标高亮 | [3885](src/styles.css#L3885) | [3923](release/FE-100-LAB-v1.0.0.html#L3923) |
| `AUDIT:CSS-10` | 集中響應式斷點與減少動畫 | [3954](src/styles.css#L3954) | [3992](release/FE-100-LAB-v1.0.0.html#L3992) |
| `AUDIT:CSS-14` | 列印輸出 | [4490](src/styles.css#L4490) | [4528](release/FE-100-LAB-v1.0.0.html#L4528) |
| `AUDIT:CSS-PLAYER` | Player overview and immutable practice results | [5091](src/styles.css#L5091) | [5129](release/FE-100-LAB-v1.0.0.html#L5129) |
| `AUDIT:CSS-STEP-GUIDE` | Optional conversation, outside the device panel | [5219](src/styles.css#L5219) | [5257](release/FE-100-LAB-v1.0.0.html#L5257) |
| `AUDIT:CSS-GARDEN` | Independent narrative stage | [5255](src/styles.css#L5255) | [5293](release/FE-100-LAB-v1.0.0.html#L5293) |

### locale-data.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-LOCALE-DATA` | 完整模块 | [来源](src/locale-data.js) | [6708](release/FE-100-LAB-v1.0.0.html#L6708) |
| `AUDIT:LOCALE-MESSAGES` | Authored English messages | [427](src/locale-data.js#L427) | [7135](release/FE-100-LAB-v1.0.0.html#L7135) |

### locale-ja.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-LOCALE-JA` | 完整模块 | [来源](src/locale-ja.js) | [12245](release/FE-100-LAB-v1.0.0.html#L12245) |

### locale.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-LOCALE` | 完整模块 | [来源](src/locale.js) | [29689](release/FE-100-LAB-v1.0.0.html#L29689) |

### curves.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-CURVES` | 完整模块 | [来源](src/curves.js) | [29836](release/FE-100-LAB-v1.0.0.html#L29836) |
| `AUDIT:CURVE-01` | 曲線原語與數值誤差 | [18](src/curves.js#L18) | [29854](release/FE-100-LAB-v1.0.0.html#L29854) |
| `AUDIT:CURVE-02` | 細分與採樣誤差界 | [58](src/curves.js#L58) | [29894](release/FE-100-LAB-v1.0.0.html#L29894) |
| `AUDIT:CURVE-03` | 樣本輪廓重建與 SVG 路徑 | [100](src/curves.js#L100) | [29936](release/FE-100-LAB-v1.0.0.html#L29936) |
| `AUDIT:CURVE-04` | 高度參考求交 | [143](src/curves.js#L143) | [29979](release/FE-100-LAB-v1.0.0.html#L29979) |
| `AUDIT:CURVE-05` | 公開介面 | [172](src/curves.js#L172) | [30008](release/FE-100-LAB-v1.0.0.html#L30008) |

### data.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-DATA` | 完整模块 | [来源](src/data.js) | [30020](release/FE-100-LAB-v1.0.0.html#L30020) |
| `AUDIT:DATA-01` | 固定設備配置 | [15](src/data.js#L15) | [30035](release/FE-100-LAB-v1.0.0.html#L30035) |
| `AUDIT:DATA-02` | 證據來源索引 | [36](src/data.js#L36) | [30056](release/FE-100-LAB-v1.0.0.html#L30056) |
| `AUDIT:DATA-03` | 材料與鏡框樣本 | [79](src/data.js#L79) | [30099](release/FE-100-LAB-v1.0.0.html#L30099) |
| `AUDIT:DATA-04` | 夾具與特殊鏡框幾何 | [153](src/data.js#L153) | [30173](release/FE-100-LAB-v1.0.0.html#L30173) |
| `AUDIT:DATA-05` | 鏡片、處方與獨立表面 | [207](src/data.js#L207) | [30227](release/FE-100-LAB-v1.0.0.html#L30227) |
| `AUDIT:DATA-06` | 病例組裝與練習目標 | [264](src/data.js#L264) | [30284](release/FE-100-LAB-v1.0.0.html#L30284) |
| `AUDIT:DATA-07` | 教材內容與操作依據 | [335](src/data.js#L335) | [30355](release/FE-100-LAB-v1.0.0.html#L30355) |
| `AUDIT:DATA-08` | 未驗證範圍與資料凍結 | [585](src/data.js#L585) | [30605](release/FE-100-LAB-v1.0.0.html#L30605) |
| `AUDIT:DATA-09` | 操作任务说明：先用途和步骤，再展开原理 | [590](src/data.js#L590) | [30610](release/FE-100-LAB-v1.0.0.html#L30610) |

### machining.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-MACHINING` | 完整模块 | [来源](src/machining.js) | [30679](release/FE-100-LAB-v1.0.0.html#L30679) |
| `AUDIT:CUT-01` | 參數域與預設值 | [26](src/machining.js#L26) | [30705](release/FE-100-LAB-v1.0.0.html#L30705) |
| `AUDIT:CUT-02` | 球面與局部截面原語 | [47](src/machining.js#L47) | [30726](release/FE-100-LAB-v1.0.0.html#L30726) |
| `AUDIT:CUT-03` | 自動路徑求解 | [113](src/machining.js#L113) | [30792](release/FE-100-LAB-v1.0.0.html#L30792) |
| `AUDIT:CUT-04` | 主要截面計算入口 | [196](src/machining.js#L196) | [30875](release/FE-100-LAB-v1.0.0.html#L30875) |
| `AUDIT:CUT-05` | 輪廓方向、射線與剩料覆蓋 | [396](src/machining.js#L396) | [31075](release/FE-100-LAB-v1.0.0.html#L31075) |
| `AUDIT:CUT-06` | 材料操作特性與去除量估算 | [463](src/machining.js#L463) | [31142](release/FE-100-LAB-v1.0.0.html#L31142) |
| `AUDIT:CUT-07` | 歷次切口保存與幾何交集 | [580](src/machining.js#L580) | [31259](release/FE-100-LAB-v1.0.0.html#L31259) |
| `AUDIT:CUT-08` | 公開介面 | [766](src/machining.js#L766) | [31445](release/FE-100-LAB-v1.0.0.html#L31445) |

### workorders.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-WORKORDERS` | 完整模块 | [来源](src/workorders.js) | [31457](release/FE-100-LAB-v1.0.0.html#L31457) |
| `AUDIT:JOB-01` | 格式版本、容量與錯誤 | [20](src/workorders.js#L20) | [31477](release/FE-100-LAB-v1.0.0.html#L31477) |
| `AUDIT:JOB-02` | 物件與數值結構檢查 | [35](src/workorders.js#L35) | [31492](release/FE-100-LAB-v1.0.0.html#L31492) |
| `AUDIT:JOB-03` | 輪廓、鏡框和裝配幾何 | [84](src/workorders.js#L84) | [31541](release/FE-100-LAB-v1.0.0.html#L31541) |
| `AUDIT:JOB-04` | 鏡片表面與邊型需求 | [147](src/workorders.js#L147) | [31604](release/FE-100-LAB-v1.0.0.html#L31604) |
| `AUDIT:JOB-05` | 校驗與標準化入口 | [189](src/workorders.js#L189) | [31646](release/FE-100-LAB-v1.0.0.html#L31646) |
| `AUDIT:JOB-06` | 穩定識別與病例生成 | [210](src/workorders.js#L210) | [31667](release/FE-100-LAB-v1.0.0.html#L31667) |
| `AUDIT:JOB-07` | 範本、匯入匯出與公開介面 | [236](src/workorders.js#L236) | [31693](release/FE-100-LAB-v1.0.0.html#L31693) |

### state-access.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-STATE-ACCESS` | 完整模块 | [来源](src/state-access.js) | [31706](release/FE-100-LAB-v1.0.0.html#L31706) |

### size-adjustment.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-SIZE-ADJUSTMENT` | 完整模块 | [来源](src/size-adjustment.js) | [31720](release/FE-100-LAB-v1.0.0.html#L31720) |
| `AUDIT:SIZE-01` | 独立分类与教学补偿 | [9](src/size-adjustment.js#L9) | [31729](release/FE-100-LAB-v1.0.0.html#L31729) |

### bevel-adjustment.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-BEVEL-ADJUSTMENT` | 完整模块 | [来源](src/bevel-adjustment.js) | [31754](release/FE-100-LAB-v1.0.0.html#L31754) |
| `AUDIT:BEVEL-01` | 参数、冻结记录与复测边界 | [9](src/bevel-adjustment.js#L9) | [31763](release/FE-100-LAB-v1.0.0.html#L31763) |

### secondary-calibration.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-SECONDARY-CALIBRATION` | 完整模块 | [来源](src/secondary-calibration.js) | [31782](release/FE-100-LAB-v1.0.0.html#L31782) |
| `AUDIT:SECONDARY-CALIBRATION-API` | secondary-calibration state and public interface | [1](src/secondary-calibration.js#L1) | [31783](release/FE-100-LAB-v1.0.0.html#L31783) |

### polishing.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-POLISHING` | 完整模块 | [来源](src/polishing.js) | [31836](release/FE-100-LAB-v1.0.0.html#L31836) |

### maintenance.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-MAINTENANCE` | 完整模块 | [来源](src/maintenance.js) | [31929](release/FE-100-LAB-v1.0.0.html#L31929) |
| `AUDIT:MAINT-STATE` | 唯一状态处理器；DOM 禁用不是验证边界 | [57](src/maintenance.js#L57) | [31986](release/FE-100-LAB-v1.0.0.html#L31986) |

### service.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-SERVICE` | 完整模块 | [来源](src/service.js) | [32094](release/FE-100-LAB-v1.0.0.html#L32094) |
| `AUDIT:SERVICE-API` | service state and public interface | [1](src/service.js#L1) | [32095](release/FE-100-LAB-v1.0.0.html#L32095) |

### tracing.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-TRACING` | 完整模块 | [来源](src/tracing.js) | [32139](release/FE-100-LAB-v1.0.0.html#L32139) |
| `AUDIT:TRACING-01` | 描形事务、计时、取消与数据提交 | [5](src/tracing.js#L5) | [32144](release/FE-100-LAB-v1.0.0.html#L32144) |

### tracer-calibration.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-TRACER-CALIBRATION` | 完整模块 | [来源](src/tracer-calibration.js) | [32457](release/FE-100-LAB-v1.0.0.html#L32457) |
| `AUDIT:TRACER-CALIBRATION-01` | 标准件校准事务、计量教学模型及固定比例场景 | [6](src/tracer-calibration.js#L6) | [32463](release/FE-100-LAB-v1.0.0.html#L32463) |

### engine.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-ENGINE` | 完整模块 | [来源](src/engine.js) | [32587](release/FE-100-LAB-v1.0.0.html#L32587) |
| `AUDIT:ENG-01` | 設備枚舉、MEM 欄位和操作員參數 | [44](src/engine.js#L44) | [32631](release/FE-100-LAB-v1.0.0.html#L32631) |
| `AUDIT:ENG-02` | 加工階段與描形資料 | [180](src/engine.js#L180) | [32767](release/FE-100-LAB-v1.0.0.html#L32767) |
| `AUDIT:ENG-03` | PNT 尺寸聯動與眼點求解 | [341](src/engine.js#L341) | [32928](release/FE-100-LAB-v1.0.0.html#L32928) |
| `AUDIT:ENG-04` | 數值校驗與二維幾何原語 | [441](src/engine.js#L441) | [33028](release/FE-100-LAB-v1.0.0.html#L33028) |
| `AUDIT:ENG-05` | 目標、輸入、杯位和加工快照 | [617](src/engine.js#L617) | [33204](release/FE-100-LAB-v1.0.0.html#L33204) |
| `AUDIT:ENG-06` | 布局與實際工件幾何 | [716](src/engine.js#L716) | [33303](release/FE-100-LAB-v1.0.0.html#L33303) |
| `AUDIT:ENG-07` | 模式相容、截面預設與截面預覽 | [809](src/engine.js#L809) | [33396](release/FE-100-LAB-v1.0.0.html#L33396) |
| `AUDIT:ENG-08` | 不可逆材料限制與結果評估 | [966](src/engine.js#L966) | [33553](release/FE-100-LAB-v1.0.0.html#L33553) |
| `AUDIT:ENG-09` | 尺寸預設、夾具與框彎 | [1172](src/engine.js#L1172) | [33759](release/FE-100-LAB-v1.0.0.html#L33759) |
| `AUDIT:ENG-10` | 初始狀態與欄位範圍 | [1260](src/engine.js#L1260) | [33847](release/FE-100-LAB-v1.0.0.html#L33847) |
| `AUDIT:ENG-11` | 狀態複製、視圖恢復與高度換算 | [1396](src/engine.js#L1396) | [33983](release/FE-100-LAB-v1.0.0.html#L33983) |
| `AUDIT:ENG-12` | 事件分派與加工生命週期 | [1512](src/engine.js#L1512) | [34099](release/FE-100-LAB-v1.0.0.html#L34099) |
| `AUDIT:EVT-01` | 提交、重啟與換新毛坯 | [1951](src/engine.js#L1951) | [34538](release/FE-100-LAB-v1.0.0.html#L34538) |
| `AUDIT:EVT-02` | 描形準備與獨立采集 | [2046](src/engine.js#L2046) | [34633](release/FE-100-LAB-v1.0.0.html#L34633) |
| `AUDIT:EVT-03` | DATA SET 與 MEM 調用 | [2206](src/engine.js#L2206) | [34793](release/FE-100-LAB-v1.0.0.html#L34793) |
| `AUDIT:EVT-04` | 眼別、游標、畫面與 SELECT | [2293](src/engine.js#L2293) | [34880](release/FE-100-LAB-v1.0.0.html#L34880) |
| `AUDIT:EVT-05` | 數值調整與直接輔助輸入 | [2564](src/engine.js#L2564) | [35151](release/FE-100-LAB-v1.0.0.html#L35151) |
| `AUDIT:EVT-06` | 材料、模式與功能開關 | [2757](src/engine.js#L2757) | [35344](release/FE-100-LAB-v1.0.0.html#L35344) |
| `AUDIT:EVT-07` | 夾具、制塊、裝片、夾緊與隔音罩 | [2797](src/engine.js#L2797) | [35384](release/FE-100-LAB-v1.0.0.html#L35384) |
| `AUDIT:EVT-08` | START 的狀態相依入口 | [2934](src/engine.js#L2934) | [35521](release/FE-100-LAB-v1.0.0.html#L35521) |
| `AUDIT:EVT-09` | 修邊與追加工序 | [3138](src/engine.js#L3138) | [35725](release/FE-100-LAB-v1.0.0.html#L35725) |
| `AUDIT:EVT-10` | 停止、截面旋轉與加工進度 | [3186](src/engine.js#L3186) | [35773](release/FE-100-LAB-v1.0.0.html#L35773) |
| `AUDIT:ENG-13` | 公開介面 | [3278](src/engine.js#L3278) | [35865](release/FE-100-LAB-v1.0.0.html#L35865) |

### session.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-SESSION` | 完整模块 | [来源](src/session.js) | [35885](release/FE-100-LAB-v1.0.0.html#L35885) |
| `AUDIT:SESSION-01` | 格式、規則版本與事件白名單 | [16](src/session.js#L16) | [35901](release/FE-100-LAB-v1.0.0.html#L35901) |
| `AUDIT:SESSION-02` | 外部事件與數值驗證 | [48](src/session.js#L48) | [35933](release/FE-100-LAB-v1.0.0.html#L35933) |
| `AUDIT:SESSION-03` | 資料指紋與控制器建立 | [246](src/session.js#L246) | [36131](release/FE-100-LAB-v1.0.0.html#L36131) |
| `AUDIT:SESSION-04` | 重放成本與動畫壓縮 | [374](src/session.js#L374) | [36259](release/FE-100-LAB-v1.0.0.html#L36259) |
| `AUDIT:SESSION-05` | 對外事件入口 | [443](src/session.js#L443) | [36328](release/FE-100-LAB-v1.0.0.html#L36328) |
| `AUDIT:SESSION-06` | 存檔匯出與完整輸入檢查 | [537](src/session.js#L537) | [36422](release/FE-100-LAB-v1.0.0.html#L36422) |
| `AUDIT:SESSION-07` | 匯入、遷移確認與重放 | [587](src/session.js#L587) | [36472](release/FE-100-LAB-v1.0.0.html#L36472) |
| `AUDIT:SESSION-08` | 公開介面 | [720](src/session.js#L720) | [36605](release/FE-100-LAB-v1.0.0.html#L36605) |

### practice.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-PRACTICE` | 完整模块 | [来源](src/practice.js) | [36616](release/FE-100-LAB-v1.0.0.html#L36616) |
| `AUDIT:TEACH-01` | 操作階段指導 | [19](src/practice.js#L19) | [36635](release/FE-100-LAB-v1.0.0.html#L36635) |
| `AUDIT:TEACH-02` | 凍結記錄與相關事件擷取 | [81](src/practice.js#L81) | [36697](release/FE-100-LAB-v1.0.0.html#L36697) |
| `AUDIT:TEACH-03` | 錯因證據與修正說明 | [137](src/practice.js#L137) | [36753](release/FE-100-LAB-v1.0.0.html#L36753) |
| `AUDIT:TEACH-04` | 兩次加工比較與公開介面 | [205](src/practice.js#L205) | [36821](release/FE-100-LAB-v1.0.0.html#L36821) |

### diagrams.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-DIAGRAMS` | 完整模块 | [来源](src/diagrams.js) | [36861](release/FE-100-LAB-v1.0.0.html#L36861) |
| `AUDIT:DIAGRAM-01` | 圖解資料來源與模型 | [22](src/diagrams.js#L22) | [36883](release/FE-100-LAB-v1.0.0.html#L36883) |
| `AUDIT:DIAGRAM-02` | 圖解控制與副本實驗 | [62](src/diagrams.js#L62) | [36923](release/FE-100-LAB-v1.0.0.html#L36923) |
| `AUDIT:DIAGRAM-03` | 有限座標與 SVG 基礎圖元 | [285](src/diagrams.js#L285) | [37146](release/FE-100-LAB-v1.0.0.html#L37146) |
| `AUDIT:DIAGRAM-04` | 平面與截面對照 | [302](src/diagrams.js#L302) | [37163](release/FE-100-LAB-v1.0.0.html#L37163) |
| `AUDIT:DIAGRAM-05` | 量化差異說明與公開介面 | [393](src/diagrams.js#L393) | [37254](release/FE-100-LAB-v1.0.0.html#L37254) |

### assessment.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-ASSESSMENT` | 完整模块 | [来源](src/assessment.js) | [37321](release/FE-100-LAB-v1.0.0.html#L37321) |
| `AUDIT:ASSESS-01` | 光學域與方向約定 | [26](src/assessment.js#L26) | [37347](release/FE-100-LAB-v1.0.0.html#L37347) |
| `AUDIT:ASSESS-02` | 球柱鏡功率矩陣與棱鏡估算 | [40](src/assessment.js#L40) | [37361](release/FE-100-LAB-v1.0.0.html#L37361) |
| `AUDIT:ASSESS-03` | 輪廓差異的上下界 | [79](src/assessment.js#L79) | [37400](release/FE-100-LAB-v1.0.0.html#L37400) |
| `AUDIT:ASSESS-04` | 截面要求與合成裝配檢查 | [121](src/assessment.js#L121) | [37442](release/FE-100-LAB-v1.0.0.html#L37442) |
| `AUDIT:ASSESS-05` | 結果匯總與公開介面 | [197](src/assessment.js#L197) | [37518](release/FE-100-LAB-v1.0.0.html#L37518) |
| `AUDIT:ASSESS-06` | 描形量测与加工能力证据 | [220](src/assessment.js#L220) | [37541](release/FE-100-LAB-v1.0.0.html#L37541) |

### lcd.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-LCD` | 完整模块 | [来源](src/lcd.js) | [37591](release/FE-100-LAB-v1.0.0.html#L37591) |
| `AUDIT:LCD-01` | 視框、單位與數值格式 | [38](src/lcd.js#L38) | [37629](release/FE-100-LAB-v1.0.0.html#L37629) |
| `AUDIT:LCD-02` | SVG 圖元與通用欄位 | [143](src/lcd.js#L143) | [37734](release/FE-100-LAB-v1.0.0.html#L37734) |
| `AUDIT:LCD-03` | 布局頁 | [180](src/lcd.js#L180) | [37771](release/FE-100-LAB-v1.0.0.html#L37771) |
| `AUDIT:LCD-04` | 尖邊／溝槽頁 | [211](src/lcd.js#L211) | [37802](release/FE-100-LAB-v1.0.0.html#L37802) |
| `AUDIT:LCD-05` | 選單、計數、預設與設備提示頁 | [231](src/lcd.js#L231) | [37822](release/FE-100-LAB-v1.0.0.html#L37822) |
| `AUDIT:LCD-06` | LCD 外部說明與公開介面 | [255](src/lcd.js#L255) | [37846](release/FE-100-LAB-v1.0.0.html#L37846) |

### lcd-view.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-LCD-VIEW` | 完整模块 | [来源](src/lcd-view.js) | [37878](release/FE-100-LAB-v1.0.0.html#L37878) |

### frame-view.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-FRAME-VIEW` | 完整模块 | [来源](src/frame-view.js) | [38080](release/FE-100-LAB-v1.0.0.html#L38080) |

### demos.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-DEMOS` | 完整模块 | [来源](src/demos.js) | [38237](release/FE-100-LAB-v1.0.0.html#L38237) |
| `AUDIT:DEMO-01` | 示范定义与完成条件 | [9](src/demos.js#L9) | [38246](release/FE-100-LAB-v1.0.0.html#L38246) |

### demos-advanced.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-DEMOS-ADVANCED` | 完整模块 | [来源](src/demos-advanced.js) | [38282](release/FE-100-LAB-v1.0.0.html#L38282) |
| `AUDIT:DEMO-02` | 公共准备、面板游标与只读观察 | [9](src/demos-advanced.js#L9) | [38291](release/FE-100-LAB-v1.0.0.html#L38291) |
| `AUDIT:DEMO-03` | 六组完整工作台示范 | [54](src/demos-advanced.js#L54) | [38336](release/FE-100-LAB-v1.0.0.html#L38336) |
| `AUDIT:DEMO-04` | 三组短操作示范 | [127](src/demos-advanced.js#L127) | [38409](release/FE-100-LAB-v1.0.0.html#L38409) |
| `AUDIT:DEMO-05` | EX 與安全倒角的工序觀察 | [163](src/demos-advanced.js#L163) | [38445](release/FE-100-LAB-v1.0.0.html#L38445) |

### maintenance-demos.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-MAINTENANCE-DEMOS` | 完整模块 | [来源](src/maintenance-demos.js) | [38508](release/FE-100-LAB-v1.0.0.html#L38508) |

### polishing-demos.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-POLISHING-DEMOS` | 完整模块 | [来源](src/polishing-demos.js) | [38582](release/FE-100-LAB-v1.0.0.html#L38582) |

### demo-player.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-DEMO-PLAYER` | 完整模块 | [来源](src/demo-player.js) | [38645](release/FE-100-LAB-v1.0.0.html#L38645) |
| `AUDIT:PLAYER-01` | 会话、步骤事务与接手检查点 | [13](src/demo-player.js#L13) | [38658](release/FE-100-LAB-v1.0.0.html#L38658) |

### handling-view.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-HANDLING-VIEW` | 完整模块 | [来源](src/handling-view.js) | [38756](release/FE-100-LAB-v1.0.0.html#L38756) |
| `AUDIT:HANDLING-01` | 状态投影与固定图形 | [12](src/handling-view.js#L12) | [38768](release/FE-100-LAB-v1.0.0.html#L38768) |
| `AUDIT:HANDLING-02` | 可中断运动与示范隔离 | [187](src/handling-view.js#L187) | [38943](release/FE-100-LAB-v1.0.0.html#L38943) |

### guidance.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-GUIDANCE` | 完整模块 | [来源](src/guidance.js) | [39199](release/FE-100-LAB-v1.0.0.html#L39199) |
| `AUDIT:GUIDE-01` | 参数说明：所有公开参数均须有具体语义 | [9](src/guidance.js#L9) | [39208](release/FE-100-LAB-v1.0.0.html#L39208) |
| `AUDIT:GUIDE-02` | 菜单用途及按当前页面选择教材 | [37](src/guidance.js#L37) | [39236](release/FE-100-LAB-v1.0.0.html#L39236) |

### maintenance-view.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-MAINTENANCE-VIEW` | 完整模块 | [来源](src/maintenance-view.js) | [39291](release/FE-100-LAB-v1.0.0.html#L39291) |
| `AUDIT:MAINTENANCE-VIEW-API` | maintenance-view state and public interface | [1](src/maintenance-view.js#L1) | [39292](release/FE-100-LAB-v1.0.0.html#L39292) |

### maintenance-study.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-MAINTENANCE-STUDY` | 完整模块 | [来源](src/maintenance-study.js) | [39497](release/FE-100-LAB-v1.0.0.html#L39497) |

### polishing-study.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-POLISHING-STUDY` | 完整模块 | [来源](src/polishing-study.js) | [39582](release/FE-100-LAB-v1.0.0.html#L39582) |

### tracing-view.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-TRACING-VIEW` | 完整模块 | [来源](src/tracing-view.js) | [39661](release/FE-100-LAB-v1.0.0.html#L39661) |
| `AUDIT:TRACING-VIEW-01` | 描形装夹、针路与局部教学图 | [3](src/tracing-view.js#L3) | [39664](release/FE-100-LAB-v1.0.0.html#L39664) |

### storage.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-STORAGE` | 完整模块 | [来源](src/storage.js) | [40187](release/FE-100-LAB-v1.0.0.html#L40187) |

### learning.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-LEARNING` | 完整模块 | [来源](src/learning.js) | [40577](release/FE-100-LAB-v1.0.0.html#L40577) |

### learning-view.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-LEARNING-VIEW` | 完整模块 | [来源](src/learning-view.js) | [40750](release/FE-100-LAB-v1.0.0.html#L40750) |

### player-progress.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-PLAYER-PROGRESS` | 完整模块 | [来源](src/player-progress.js) | [40834](release/FE-100-LAB-v1.0.0.html#L40834) |

### save-manager.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-SAVE-MANAGER` | 完整模块 | [来源](src/save-manager.js) | [41154](release/FE-100-LAB-v1.0.0.html#L41154) |

### workspace.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-WORKSPACE` | 完整模块 | [来源](src/workspace.js) | [41257](release/FE-100-LAB-v1.0.0.html#L41257) |

### player-view.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-PLAYER-VIEW` | 完整模块 | [来源](src/player-view.js) | [42002](release/FE-100-LAB-v1.0.0.html#L42002) |

### step-guide.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-STEP-GUIDE` | 完整模块 | [来源](src/step-guide.js) | [42500](release/FE-100-LAB-v1.0.0.html#L42500) |

### step-guide-view.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-STEP-GUIDE-VIEW` | 完整模块 | [来源](src/step-guide-view.js) | [42630](release/FE-100-LAB-v1.0.0.html#L42630) |

### garden.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-GARDEN` | 完整模块 | [来源](src/garden.js) | [42753](release/FE-100-LAB-v1.0.0.html#L42753) |

### garden-view.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-GARDEN-VIEW` | 完整模块 | [来源](src/garden-view.js) | [43100](release/FE-100-LAB-v1.0.0.html#L43100) |

### app.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-APP` | 完整模块 | [来源](src/app.js) | [43413](release/FE-100-LAB-v1.0.0.html#L43413) |
| `AUDIT:APP-01` | 控制器、介面偏好與資料快取 | [10](src/app.js#L10) | [43423](release/FE-100-LAB-v1.0.0.html#L43423) |
| `AUDIT:APP-02` | 狀態更新與單次音效 | [273](src/app.js#L273) | [43686](release/FE-100-LAB-v1.0.0.html#L43686) |
| `AUDIT:APP-03` | 閱讀位置、說明查找與病例區 | [434](src/app.js#L434) | [43847](release/FE-100-LAB-v1.0.0.html#L43847) |
| `AUDIT:APP-DEMO` | 示范隔离、播放器桥接与原练习恢复 | [576](src/app.js#L576) | [43989](release/FE-100-LAB-v1.0.0.html#L43989) |
| `AUDIT:APP-04` | 工件動畫與平面幾何 | [909](src/app.js#L909) | [44322](release/FE-100-LAB-v1.0.0.html#L44322) |
| `AUDIT:APP-05` | 截面快取、LCD 和輪廓標記 | [1014](src/app.js#L1014) | [44427](release/FE-100-LAB-v1.0.0.html#L44427) |
| `AUDIT:APP-06` | 流程按鍵狀態與教學結果 | [1101](src/app.js#L1101) | [44514](release/FE-100-LAB-v1.0.0.html#L44514) |
| `AUDIT:APP-07` | 教材、參數說明與設備／教學回饋 | [1211](src/app.js#L1211) | [44624](release/FE-100-LAB-v1.0.0.html#L44624) |
| `AUDIT:APP-GUIDE` | 就近说明只展示公开操作知识，不依赖病例真值 | [1252](src/app.js#L1252) | [44665](release/FE-100-LAB-v1.0.0.html#L44665) |
| `AUDIT:APP-08` | 工件、截面、剩料與復盤視圖 | [1281](src/app.js#L1281) | [44694](release/FE-100-LAB-v1.0.0.html#L44694) |
| `AUDIT:APP-09` | 教學實驗、總重繪與支持範圍 | [1587](src/app.js#L1587) | [45000](release/FE-100-LAB-v1.0.0.html#L45000) |
| `AUDIT:APP-BEVEL` | 维护补偿的只读截面与冻结试片对照 | [1728](src/app.js#L1728) | [45141](release/FE-100-LAB-v1.0.0.html#L45141) |
| `AUDIT:APP-10` | 自訂工單表單與量化分析 | [1870](src/app.js#L1870) | [45283](release/FE-100-LAB-v1.0.0.html#L45283) |
| `AUDIT:APP-11` | 下載、報告、存檔與恢復 | [2164](src/app.js#L2164) | [45577](release/FE-100-LAB-v1.0.0.html#L45577) |
| `AUDIT:APP-12` | 按鍵說明與動作路由 | [2271](src/app.js#L2271) | [45684](release/FE-100-LAB-v1.0.0.html#L45684) |
| `AUDIT:APP-13` | 長按、指標與鍵盤事件 | [2573](src/app.js#L2573) | [45986](release/FE-100-LAB-v1.0.0.html#L45986) |
| `AUDIT:APP-14` | 表單事件與工作台同步 | [2629](src/app.js#L2629) | [46042](release/FE-100-LAB-v1.0.0.html#L46042) |
| `AUDIT:APP-15` | 動畫排程、鍵盤捷徑與啟動 | [2753](src/app.js#L2753) | [46166](release/FE-100-LAB-v1.0.0.html#L46166) |

### app-shell.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-APP-SHELL` | 完整模块 | [来源](src/app-shell.js) | [46589](release/FE-100-LAB-v1.0.0.html#L46589) |

### credits.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-CREDITS` | 完整模块 | [来源](src/credits.js) | [47491](release/FE-100-LAB-v1.0.0.html#L47491) |

### locale-ui.js

| 搜尋標記 | 內容 | 來源行 | HTML 行 |
|---|---|---:|---:|
| `AUDIT:BUNDLE-LOCALE-UI` | 完整模块 | [来源](src/locale-ui.js) | [47574](release/FE-100-LAB-v1.0.0.html#L47574) |

## 維護與驗證

維護來源是 `source/src/`。在維護工程目錄執行 `python build.py --sync-entry`，會同步頂層入口及本索引；避免只改單檔發布版。

來源註解與摺疊標記使用 `@audit`／`#region AUDIT:`；目前重放規則為 23。`test-results/annotations.json` 保存只加註解時的歷史核對，不代表後續修復仍是原碼逐字不變。

樣式維護：組件基本規則 → CSS-19 LCD → CSS-10 集中斷點 → CSS-14 列印。CSS-12 已併入 CSS-10；CSS-17 舊 HTML 游標樣式已移除，外部說明移入 CSS-19。同一條件內修改既有規則，避免在檔尾追加覆寫。共用選擇器群組及不同斷點的重用會保留。

当前样式验证：themes、repair-style、panel-alignment、workorder-layout；styles 是早期样式等价历史证据，不适用于后续有意改版。

行為回歸：`node tests/regression.cjs`、`node tests/ui-integration.cjs`、`node tests/manual-audit.cjs`。結果及當前發布檔哈希見 TEST-RESULTS.md；本文件不是原廠算法認證。

## 维修入口与修改风险

| 用户动作／事件族 | 依赖与公开入口 | 可写边界／风险 | 回归 |
|---|---|---|---|
| 重启 POWER_CYCLE | app.send → session.dispatch → engine.powerCycleAdmission → engine.dispatch | 准入纯函数先执行；拒绝不能清空 tracer / maintenance；接受才提交清理 | power-cycle、power-cycle-browser |
| 安装／描形／取消 | engine → tracing.mechanics/dispatch；兼容事件委派回 engine | 只处理独立描形事务；不能覆盖加工 snapshot | tracing、lifecycle |
| 维护菜单／补偿 | engine → maintenance.handle、secondaryCalibration、service | 临时编辑、补偿和误差分开；不能重写历史试片 | maintenance、menu-completion |
| 存档导入／恢复 | app → session.import → workorders / engine | 候选验证完成再替换 controller，显式迁移，运行恢复暂停 | security、async-state、power-cycle |
| 动画／视图切换 | app.renderHandling → tracingView / handlingView → maintenanceView.update | DOM 只读投影；单属性差量，无新的计时器或全状态缓存 | render-projections、render-efficiency、async-browser |
| 构建／交接 | project.json → build.render_html → facts / audit_map → verify → verification.collect → package | 同一 HTML、测试来源与执行记录绑定；旧通过不可沿用 | test_verification、test_release_tools |

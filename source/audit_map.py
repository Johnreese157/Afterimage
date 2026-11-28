"""從實際構建產生人工審計索引，避免文檔行號隨註解增補而過期。"""
from pathlib import Path
import re, hashlib, json
from modules import module_names


def regions(text):
    """只讀取正式 region 起點；說明文字中引用的 ID 不算新分區。"""
    found = []
    for line_number, line in enumerate(text.splitlines(), 1):
        match = re.match(r'\s*(?://|/\*|<!--) #region AUDIT:(\S+) (.*)', line)
        if match:
            title = re.sub(r' (?:\*/|-->)$', '', match[2])
            found.append((match[1], title, line_number))
    return found


def write_code_map(root, release, sync_entry=False, outputs=None):
    """同一份分區 ID 對應維護來源及單檔 HTML 的實際行號。"""
    html = release.read_text(encoding='utf-8')
    identity=json.loads((root/'project.json').read_text(encoding='utf-8'))
    html_lines = {key: line for key, _, line in regions(html)}
    source = root / 'src'
    paths = [source/'shell.html', source/'styles.css'] + [source/(name+'.js') for name in module_names(root)]
    overview = [
        ('BUNDLE-LOCALE', '三语文本、上下文术语与本地语言偏好；不接触设备或存档状态', 'locale.js'),
        ('BUNDLE-LOCALE-UI', '界面翻译、用户文本保护及确定性 SVG 排版', 'locale-ui.js'),
        ('BUNDLE-LOCALE-JA', '完整日文教材、设备术语与上下文标签', 'locale-ja.js'),
        ('LOCALE-MESSAGES', '经操作手册核对的中文与英文教材目录', 'locale-data.js'),
        ('BUNDLE-APP-SHELL', 'Boot、操作员与 Slot 协调；只经 application 访问活动练习', 'app-shell.js'),
        ('BUNDLE-STORAGE', '实际事务、目录权限和并发写入保护', 'storage.js'),
        ('BUNDLE-SAVE-MANAGER', '外层元数据与 session 权威保存契约', 'save-manager.js'),
        ('HTML-03', '病例、準備工位及 DOM 掛載點', 'shell.html'),
        ('CSS-19', 'LCD 容器與 SVG 視框；螢幕斷點集中於 CSS-10，列印見 CSS-14', 'styles.css'),
        ('CURVE-02', '連續曲線採樣與誤差界', 'curves.js'),
        ('DATA-01', '設備配置、證據、虛構病例與教材', 'data.js'),
        ('GUIDE-01', '操作参数用途、条件与结果说明；GUIDE-02 为精确教材路由', 'guidance.js'),
        ('MAINT-STATE', '轴位与定位校正、试片测量及空载砂轮修整状态', 'maintenance.js'),
        ('BUNDLE-SECONDARY-CALIBRATION', 'Groove and SFB calibration, independent offsets and trial measurements', 'secondary-calibration.js'),
        ('BUNDLE-POLISHING', 'PLB-2R 型号、抛光校准、独立误差与冻结测量', 'polishing.js'),
        ('BUNDLE-POLISHING-STUDY', '屏外抛光操作、标准试片与复测面板', 'polishing-study.js'),
        ('BUNDLE-POLISHING-DEMOS', '四组抛光校准及抛光轮修整示范', 'polishing-demos.js'),
        ('BUNDLE-SERVICE', 'Virtual counters, maintenance reminders and injected timeout recovery', 'service.js'),
        ('CUT-04', '球面、尖邊、槽、SFB 與不可逆切口', 'machining.js'),
        ('JOB-05', '自訂工單白名單、幾何及輸入域校驗', 'workorders.js'),
        ('ENG-12', '設備事件與狀態轉移主入口', 'engine.js'),
        ('SESSION-05', '合法事件、動畫壓縮、存檔及舊版重放', 'session.js'),
        ('TEACH-03', '只讀復盤與操作原因解釋', 'practice.js'),
        ('DIAGRAM-02', '只修改副本的教學圖解實驗', 'diagrams.js'),
        ('ASSESS-05', '完成記錄的光學、輪廓和裝配分析', 'assessment.js'),
        ('LCD-03', '設備畫面 SVG 與數值格式', 'lcd.js'),
        ('DEMO-01', '专用示例、步骤与设备结果断言', 'demos.js'),
        ('DEMO-03', '高度、制块、覆盖、GUI、槽壁及修边示范；DEMO-04 为短操作', 'demos-advanced.js'),
        ('DEMO-05', 'EX 后曲线及 SFB 顺序示范；共用动态播放器', 'demos-advanced.js'),
        ('PLAYER-01', '示范事务、失败停止与接手检查点', 'demo-player.js'),
        ('APP-DEMO', '示范与原练习隔离、计时器清理和完整恢复', 'app.js'),
        ('HANDLING-02', '琥珀色辅助显示器：只读手动状态与可中断动画', 'handling-view.js'),
        ('TRACING-01', '独立描形事务、停止与完成后提交', 'tracing.js'),
        ('TRACING-VIEW-01', '固定描形场景与测针、轮廓和场景切换', 'tracing-view.js'),
        ('APP-12', '按鍵路由、DOM、下載、動畫與第一次啟動', 'app.js'),
    ]
    for destination in [root] + ([root.parent] if sync_entry else []):
        prefix = '' if destination == root else 'source/'
        html_path = 'release/'+release.name if destination == root else release.name
        text = ['# AFTERIMAGE 人工審計導覽', '',
            '构建 SHA-256：`'+hashlib.sha256(release.read_bytes()).hexdigest()+'`。当前事实见 [CURRENT-FACTS.md](CURRENT-FACTS.md)，所有权与接口契约见 [CONTRACTS.md](CONTRACTS.md)。', '',
            '此索引由 `build.py` 依當前來源及發布 HTML 產生，行號對應同次構建。穩定標記 `AUDIT:…` 可用 Ctrl+F 搜尋；VS Code 的 region 可摺疊。', '',
            '## 從哪裡開始', '',
            '先讀 `app.js` 的 APP-12／APP-02，再讀 SESSION-05 與 ENG-12。一次設備操作的路徑為：', '',
            '```text',
            'shell.html 的 data-action',
            '  → app.activate（分辨設備鍵、教學操作與幫助）',
            '  → app.send → session.dispatch（校驗／記錄／動畫壓縮）',
            '  → engine.dispatch（狀態限制、加工規則與快照）',
            '  → app.render → lcd／各教學視圖',
            '```', '',
            '幾何問題沿 ENG-06 → CUT-04 → ASSESS-05；存檔問題沿 SESSION-06／07；顯示問題沿 APP-05 → LCD-03／04 → CSS-19。', '',
            '| 起點標記 | 責任 | 維護來源 | 單檔 HTML 行號 |',
            '|---|---|---|---:|']
        for key, why, filename in overview:
            text.append(f'| `AUDIT:{key}` | {why} | [{filename}]({prefix}src/{filename}) | [{html_lines[key]}]({html_path}#L{html_lines[key]}) |')
        text += ['', '## 審計時要分清的資料', '',
            '| 欄位／層 | 意義與變動邊界 |', '|---|---|',
            '| `caseData.truth` | 獨立病例需求；面板操作不能改答案。 |',
            '| `settings`／`parameters` | 目前操作員輸入／設備操作參數；不是物理工件本身。 |',
            '| `trace`／`pendingTrace` | 已載入／待載入描形；下一次采集不可改正在加工的快照。 |',
            '| `block`／`workpieces`／`mountedEye` | 真實制塊位置、物件 ID／剩料與實際裝入眼別；改顯示眼別不等於換片。 |',
            '| `snapshot`／`workflow` | 啟動時凍結的加工輸入／本次工序及確認流程。 |',
            '| `simulation` | 顯示截面角度、索引、游標與旋轉，不能直接當作新的加工結果。 |',
            '| `runs`／`completed`／`result` | 已完成的凍結記錄與評估；後續面板值不能覆蓋過去結果。 |',
            '| UI 偏好與圖解副本 | topic、速度、viewMode、圖解實驗只控制教學與顯示；設備動作應走 session。 |', '',
            '座標使用 mm，+x 為佩戴者右、+y 向上、截面 +z 向後。處方軸位另用正面 TABO 約定，換算見 ASSESS-02。', '',
            '## 狀態與審計關卡', '',
            '通常操作順序為 idle → traced → loaded → blocked → mounted → clamped → running → complete。running 可 STOP 成 stopped，再 START 繼續；GUI／EX、薄片或夾具提示可進 awaiting，需明確確認。這是典型路徑，實際分支以 ENG-12／EVT-08 為準。', '',
            '1. 查 UI 事件是否經過 session 的欄位白名單，未繞過引擎寫 state。',
            '2. 查 running／stopped／awaiting／processed 的操作限制及物件身份。',
            '3. 查 snapshot 是否在正確時間建立，完成後是否只追加歷史、只減材。',
            '4. 查手冊行為與教學近似的註解、參數 evidence 和來源頁碼。',
            '5. 查無解、超域、缺資料與不確定結果是否被保留，沒有改成假成功。',
            '6. 查畫面是否讀正確的當前或凍結資料，LCD 未洩漏隱藏答案或教學評分。', '',
            '## 分區索引', '', '每列提供來源行號與發布 HTML 行號。ID 比行號穩定；編輯後重新構建即可更新本表。']
        for path in paths:
            text += ['', f'### {path.name}', '', '| 搜尋標記 | 內容 | 來源行 | HTML 行 |', '|---|---|---:|---:|']
            if path.suffix == '.js':
                key='BUNDLE-'+path.stem.upper()
                text.append(f'| `AUDIT:{key}` | 完整模块 | [来源]({prefix}src/{path.name}) | [{html_lines[key]}]({html_path}#L{html_lines[key]}) |')
            for key, title, line in regions(path.read_text(encoding='utf-8')):
                assert key in html_lines, f'Missing compiled region {key}'
                text.append(f'| `AUDIT:{key}` | {title} | [{line}]({prefix}src/{path.name}#L{line}) | [{html_lines[key]}]({html_path}#L{html_lines[key]}) |')
        text += ['', '## 維護與驗證', '',
            '維護來源是 `source/src/`。在維護工程目錄執行 `python build.py --sync-entry`，會同步頂層入口及本索引；避免只改單檔發布版。', '',
            f'來源註解與摺疊標記使用 `@audit`／`#region AUDIT:`；目前重放規則為 {identity["replayVersion"]}。`{prefix}test-results/annotations.json` 保存只加註解時的歷史核對，不代表後續修復仍是原碼逐字不變。', '',
            f'樣式維護：組件基本規則 → CSS-19 LCD → CSS-10 集中斷點 → CSS-14 列印。CSS-12 已併入 CSS-10；CSS-17 舊 HTML 游標樣式已移除，外部說明移入 CSS-19。同一條件內修改既有規則，避免在檔尾追加覆寫。共用選擇器群組及不同斷點的重用會保留。', '',
            '当前样式验证：themes、repair-style、panel-alignment、workorder-layout；styles 是早期样式等价历史证据，不适用于后续有意改版。', '',
            '行為回歸：`node tests/regression.cjs`、`node tests/ui-integration.cjs`、`node tests/manual-audit.cjs`。結果及當前發布檔哈希見 TEST-RESULTS.md；本文件不是原廠算法認證。', '']
        text += ['## 维修入口与修改风险', '',
            '| 用户动作／事件族 | 依赖与公开入口 | 可写边界／风险 | 回归 |',
            '|---|---|---|---|',
            '| 重启 POWER_CYCLE | app.send → session.dispatch → engine.powerCycleAdmission → engine.dispatch | 准入纯函数先执行；拒绝不能清空 tracer / maintenance；接受才提交清理 | power-cycle、power-cycle-browser |',
            '| 安装／描形／取消 | engine → tracing.mechanics/dispatch；兼容事件委派回 engine | 只处理独立描形事务；不能覆盖加工 snapshot | tracing、lifecycle |',
            '| 维护菜单／补偿 | engine → maintenance.handle、secondaryCalibration、service | 临时编辑、补偿和误差分开；不能重写历史试片 | maintenance、menu-completion |',
            '| 存档导入／恢复 | app → session.import → workorders / engine | 候选验证完成再替换 controller，显式迁移，运行恢复暂停 | security、async-state、power-cycle |',
            '| 动画／视图切换 | app.renderHandling → tracingView / handlingView → maintenanceView.update | DOM 只读投影；单属性差量，无新的计时器或全状态缓存 | render-projections、render-efficiency、async-browser |',
            '| 构建／交接 | project.json → build.render_html → facts / audit_map → verify → verification.collect → package | 同一 HTML、测试来源与执行记录绑定；旧通过不可沿用 | test_verification、test_release_tools |', '']
        map_file=destination/'CODE-MAP.md'
        if outputs is None: map_file.write_text('\n'.join(text),encoding='utf-8')
        else: outputs[map_file]='\n'.join(text).encode('utf-8')
        validate_code_map(map_file, release, outputs)


def validate_code_map(map_file, release, outputs=None):
    """Resolve every emitted line link and check its actual region marker."""
    def read(path):
        return outputs[path].decode('utf-8') if outputs is not None and path in outputs else path.read_text(encoding='utf-8')
    text=read(map_file)
    assert hashlib.sha256(release.read_bytes()).hexdigest() in text, 'Wrong map build hash'
    keys=[key for key,_,_ in regions(release.read_text(encoding='utf-8'))]
    assert len(keys)==len(set(keys)), 'Duplicate compiled region IDs'
    checked=0
    for row in text.splitlines():
        marker=re.search(r'`AUDIT:([^`]+)`',row)
        if not marker: continue
        for link,number in re.findall(r'\]\(([^)]+)#L(\d+)\)',row):
            lines=read(map_file.parent/link).splitlines()
            line=lines[int(number)-1]
            assert '#region AUDIT:'+marker[1]+' ' in line, f'Incorrect line: {link}:{number}'
            checked+=1
    assert checked>100, 'Incomplete code map'
    return checked

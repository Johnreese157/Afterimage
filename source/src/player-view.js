/* User progress presentation only. No controller, persistence or scoring rules. */
(() => {
  'use strict';
  const words={
    overviewTitle:['用户存档总览','User save overview','ユーザーデータの概要'],
    settlementTitle:['本轮练习结果','Practice results','今回の練習結果'],
    recordTitle:['练习记录','Practice record','練習記録'],
    close:['关闭','Close','閉じる'],
    player:['用户','User','ユーザー'],
    newSave:['新用户存档','New user save','新しいセーブデータ'],
    entryTitle:["创建存档，开始练习","Create a save to begin","セーブデータを作成して始める"],
    entryNote:["创建存档后，输入你的名字，再选择是否需要伊莉丝引导。也可以继续已有的存档。","Create a save, enter your name, then choose whether you’d like Iris’s help. You can also continue an existing save.","セーブデータを作成したら、名前を入力し、イリスのガイドを使うか選びます。保存済みのデータから続けることもできます。"],
    archiveTitle:['用户存档','User saves','セーブデータ'],
    archiveHint:['查看、载入和管理已有存档','Browse, load and manage your saves','セーブの閲覧・読み込み・管理'],
    noRecentSave:["还没有可继续的存档","No saved progress yet","続きから始められるデータはありません"],
    playerSaveName:["存档名称","Save name","セーブデータ名"],
    currentPractice:['当前练习','Current practice','現在の練習'],
    continuePractice:['继续练习','Continue practice','練習を続ける'],
    menuContinue:['继续练习','Continue Practice','練習を続ける'],
    resumeCurrent:['继续当前练习','Resume Current Practice','現在の練習を再開'],
    continueSaved:['继续上次存档','Continue from Last Save','前回のセーブから再開'],
    startFirstPractice:['请先新建练习','Start a new practice first','先に新しい練習を始めてください'],
    menuNewPractice:['新建练习','New Practice','新しい練習'],
    manageSaves:['存档管理','Manage Saves','セーブデータ管理'],
    menuExperiment:['试验台','Experiment Lab','実験室'],
    experimentHint:['比较参数与加工结果','Compare parameters and processing results','パラメーターと加工結果を比較'],
    menuBusy:['正在处理，请稍候','Working, please wait','処理中です。しばらくお待ちください'],
    menuStorageError:['存档暂不可用，请打开存档管理检查。','Saves are unavailable. Open Manage Saves to check.','保存データを利用できません。セーブデータ管理で確認してください。'],
    savedPracticeCount:['已保存的练习：{count}','Saved practices: {count}','保存済みの練習：{count}'],
    choosePractice:['选择工单与模式','Choose a work order and mode','作業指示書とモードを選ぶ'],
    newPractice:['开始另一轮练习','Start another practice','次の練習を始める'],
    nextPractice:['选择下一张工单','Choose the next work order','次の作業指示書を選ぶ'],
    sameSaveNote:["更换工单或模式后，继续使用这份存档，过往记录也会保留。","You’ll keep the same save and history when you change work orders or modes.","作業指示書やモードを変えても、同じセーブデータを使います。これまでの記録も残ります。"],
    intro:["用同一份存档练习不同工单，三种模式的记录都会保留。","Keep your progress across work orders and all three practice modes in one save.","1つのセーブデータに、さまざまな作業指示書と3つの練習モードの記録を残せます。"],
    createNote:["创建存档后，伊莉丝会问你的名字，以及是否需要引导。之后更换工单或模式，都可以继续使用这份存档。","Once you’ve created a save, Iris will ask your name and whether you’d like some guidance. You can keep using this save when you change work orders or modes.","セーブデータを作成すると、イリスが名前を尋ね、ガイドが必要かお聞きします。その後は、作業指示書やモードを変えても同じデータで続けられます。"],
    newNote:["开始前会先保存进度。更换工单继续使用当前存档。","Your progress is saved before the next practice begins. You’ll keep the same save when you change work orders.","次の練習を始める前に進捗を保存します。作業指示書を変えても、同じセーブデータを使います。"],
    invalidProgress:['用户进度未通过验证，当前存档未被替换。','User progress could not be validated. The current save has not been replaced.','ユーザーの進捗を検証できませんでした。現在のセーブは置き換えていません。'],
    legacyJSON:['仅导出本轮练习，不包含用户的历史记录。','Exports only the current practice, without the user’s history.','今回の練習のみをエクスポートします。ユーザーの過去の記録は含まれません。'],
    createPlayerSave:["创建存档并开始","Create save and begin","セーブデータを作成して始める"],
    save:['保存进度','Save progress','進捗を保存'],
    exportPlayer:['导出用户备份','Export user backup','ユーザーデータをエクスポート'],
    savingResult:['正在保存结果…','Saving results…','結果を保存中…'],
    resultSaveFailed:["结果未能保存，请重试。当前结果还在，可以继续查看。","The results could not be saved. Please try again. You can still view the current results.","結果を保存できませんでした。もう一度お試しください。現在の結果は引き続き確認できます。"],
    archivedLegacy:["旧练习已加入用户进度，原存档仍然保留。","The older practice has been added to your progress. The original save has been kept.","以前の練習を進捗に追加しました。元のセーブデータも残っています。"],
    scoringUpdated:['评分规则已更新，当前练习已重新评估。历史结果保留原评分版本，原文件尚未改写。','The scoring rules have changed. The current practice has been reassessed; historical results retain their original scoring version. The stored file has not been changed.','採点基準を更新し、現在の練習を再評価しました。履歴は当時の採点基準で残しています。保存済みのファイルはまだ変更していません。'],
    legacyScoring:['旧版评分','Earlier scoring rules','旧採点基準'],
    legacyScoreNote:["旧版结果保留原分数，仅计入练习次数；不计入新版平均分、准确率和通过数。","Earlier results retain their original scores and count towards practice totals, but not current averages, accuracy or pass counts.","旧基準の結果は当時のスコアを保持し、練習回数に含めます。現行基準の平均点・正答率・合格数には含めません。"],
    sectionCheckNote:['核对本次合成截面是否可求解，以及是否存在几何干涉；不代表实物装框验证。','Checks whether the simulated section can be calculated and is free of geometric interference. This does not verify physical frame fit.','今回の合成断面が計算可能か、幾何学的な干渉がないかを確認します。実物の枠入れを保証するものではありません。'],
    assemblyCheckNote:['按工单明确给出的装配尺寸核对本次截面，不代替实物试装。','Compares the recorded section with the assembly dimensions specified in the work order. Physical fitting is still required.','今回の断面を作業指示書に指定された組み付け寸法と照合します。実物の試し入れは別途必要です。'],
    glassMissing:["本次记录尚未确认前后两侧均已完成安全倒角。请核对倒角设置与加工记录；外部处理仍需实物确认。","The record does not confirm safety bevelling on both front and rear edges. Check the settings and processing record; any work performed externally still needs physical confirmation.","前後両面の安全面取りが完了したことを記録から確認できません。設定と加工記録を確認してください。外部で行った処理は実物での確認が必要です。"],
    glassComplete:["记录确认已模拟前后两侧安全倒角；真实毛刺与表面质量仍需实物检查。","The record confirms simulated safety bevelling on both front and rear edges. Burrs and surface quality still require physical inspection.","前後両面の安全面取りをシミュレーションで実施した記録があります。実際のバリと表面品質は実物で確認してください。"],
    historyFull:['进度文件已达到容量限制。请在存档管理中备份已保存的用户档案，并单独导出当前练习。已有记录不会自动删除。','This progress file has reached its size limit. Back up the saved user archive in save management and export the current practice separately. Existing records will not be deleted automatically.','進捗ファイルが容量上限に達しました。セーブ管理で保存済みのユーザーデータをバックアップし、現在の練習を別途エクスポートしてください。既存の記録が自動で削除されることはありません。'],
    saving:['正在保存','Saving','保存中'],
    unsaved:['有未保存修改','Unsaved changes','未保存の変更あり'],
    saved:['已保存','Saved','保存済み'],
    local:['浏览器本地存储','Browser storage','ブラウザー内の保存領域'],
    desktop:['本机存档（savedat）','Local saves (savedat)','本体の保存データ（savedat）'],
    folder:["授权文件夹","Authorised folder","アクセスを許可したフォルダー"],
    unavailable:['存储暂不可用','Storage unavailable','保存領域を利用できません'],
    storage:['保存位置','Storage','保存先'],
    saveName:['当前存档','Current save','現在のセーブ'],
    noProgress:['尚未载入用户进度。请先创建或载入存档。','No user progress is loaded. Create or load a save first.','ユーザーの進捗が読み込まれていません。セーブを作成するか、読み込んでください。'],
    unnamed:['未命名','Untitled','名称未設定'],
    guided:['引导练习','Guided practice','ガイド付き練習'],
    independent:['独立练习','Independent practice','自主練習'],
    explore:['自由探索','Free exploration','自由探索'],
    ready:['尚未开始操作','Ready to begin','操作開始前'],
    active:['进行中','In progress','進行中'],
    completed:['已结算','Results available','結果あり'],
    abandoned:["未完成","Unfinished","未完了"],
    mode:['练习模式','Practice mode','練習モード'],
    custom:['自定义工单','Custom work order','カスタム作業指示書'],
    builtIn:["内置工单","Built-in work order","用意された作業指示書"],
    modeSummary:['各模式累计记录','Progress by mode','モード別の記録'],
    attempts:['已开始','Started','開始した練習'],
    completedCount:['已结算','With results','結果あり'],
    passedCount:["已判定项目全部通过","All assessed checks passed","判定済みの項目はすべて合格"],
    unfinished:["未完成","Unfinished","未完了"],
    averageScore:['平均教学得分','Average learning score','平均学習スコア'],
    noScoredResults:['暂无已计分结果','No scored results yet','採点済みの結果はまだありません'],
    explorationNote:['记录结果与原因，不计分。','Results and explanations are recorded without scores.','結果と理由を記録します。採点は行いません。'],
    guidedNote:['使用教学预设，成绩与独立练习分开统计。','Uses guided presets. Scores are kept separate from independent practice.','学習用の初期設定を使用します。スコアは自主練習と分けて集計します。'],
    independentNote:['按独立练习的已判定结果统计。','Based on assessed results from independent practice.','自主練習で判定された結果に基づいて集計します。'],
    history:['历史记录','Practice history','練習履歴'],
    search:['查找工单','Find a work order','作業指示書を検索'],
    allModes:['所有模式','All modes','すべてのモード'],
    allStates:['所有状态','All statuses','すべての状態'],
    emptyHistory:["开始操作后，练习记录会显示在这里。","Your practice history will appear here once you start using the device.","装置の操作を始めると、ここに練習記録が表示されます。"],
    noMatches:['没有符合筛选条件的记录。','No records match these filters.','条件に一致する記録はありません。'],
    viewRecord:['查看记录','View record','記録を見る'],
    viewResults:['查看结果','View results','結果を見る'],
    startFromRecord:["按此工单重新练习","Practise this work order again","この指示書でもう一度練習する"],
    retry:['重新尝试','Try again','もう一度練習する'],
    previous:['上一页','Previous','前へ'],
    next:['下一页','Next','次へ'],
    page:['页','Page','ページ'],
    date:['记录日期','Recorded','記録日'],
    unknownDate:['日期未记录','Date not recorded','日付の記録なし'],
    backToWorkbench:['返回工作台','Return to workbench','作業台に戻る'],
    submitReview:["提交检查并查看结果","Submit for review and view results","提出して結果を見る"],
    reviewReady:['双眼加工已完成','Both lenses have been processed','両眼の加工が完了しました'],
    reviewNote:["提交检查后即可查看本轮结果。提交前，也可以返回工作台继续核对。","Submit your work to see the results. You can return to the workbench to check it first.","提出すると今回の結果を確認できます。提出前に作業台へ戻って、もう一度確かめることもできます。"],
    resultScope:["教学得分只统计本次适用、且模拟器能够判断是否符合要求的项目。风险、未判定项和实物检查单独列出，不计为通过。","The learning score includes only applicable checks that the simulator can assess as passed or failed. Risks, unassessed items and physical inspections are listed separately and do not count as passes.","学習スコアの対象は、今回の練習に該当し、シミュレーターで合否を判定できる項目だけです。リスク、未判定の項目、実物の確認は別に表示し、合格には数えません。"],
    physicalScope:['结果反映本次模拟记录，不代替实物检查。','These results describe this simulation and do not replace physical inspection.','この結果は今回のシミュレーションに基づくもので、実物の確認に代わるものではありません。'],
    score:['教学得分','Learning score','学習スコア'],
    notScored:['未计分','Not scored','採点対象外'],
    passed:['符合','Passed','適合'],
    failed:['不符合','Not met','不適合'],
    unknown:['未判定','Not assessed','未判定'],
    passVerdict:['已判定项目符合要求','Assessed checks meet the requirements','判定済みの項目は要件を満たしています'],
    failVerdict:['有项目需要改进','Some checks need attention','改善が必要な項目があります'],
    unverifiedVerdict:['仍有项目无法判定','Some results remain unverified','判定できない項目があります'],
    incompleteVerdict:['工序尚未完成','Processing steps remain unfinished','未完了の加工工程があります'],
    incomplete:['工序未完成','Processing unfinished','加工工程が未完了'],
    rightEye:['右眼','Right eye','右眼'],
    leftEye:['左眼','Left eye','左眼'],
    checks:['逐项结果','Check results','項目別の結果'],
    explanation:['原因与改善建议','Explanation and next steps','理由と改善のヒント'],
    remaining:['待办与实物检查','Outstanding and physical checks','残りの作業と実物の確認'],
    noResult:["这次练习还没有完整结果，已有的操作记录仍可查看。","Complete results are not available for this practice yet. You can still view the recorded actions.","この練習の結果はまだ揃っていません。これまでの操作記録は確認できます。"],
    olderRecord:["来自旧存档，历史信息可能不完整。这里只显示已有记录。","This record comes from an older save, so some history may be missing. Only recorded information is shown.","以前のセーブデータから読み込んだため、一部の履歴が残っていない場合があります。記録のある情報だけを表示しています。"],
    historical:["历史结果，保留练习当时的判定。","Past results are shown as assessed at the time.","過去の結果は、練習当時の判定を表示しています。"],
    unrecorded:['未记录','Not recorded','記録なし'],
    rules:["评分规则","Scoring rules","採点基準"],
    reason:["结束原因","Reason for ending","終了理由"],
    dateOnlyNote:['按记录日期排序；查看历史不会增加练习次数。','Sorted by recorded date. Viewing history does not add an attempt.','記録日順に表示します。履歴を見ても練習回数は増えません。'],
    progressSummary:['进度摘要','Progress summary','進捗の概要'],
    saveRetry:['重试保存','Retry save','もう一度保存'],
    changePractice:['更换工单或模式','Change work order or mode','作業指示書・モードを変更'],
    noDetails:['没有可显示的检查详情。','No check details are available.','表示できる確認内容はありません。'],
    operationHistory:['完整操作记录','Recorded operations','操作記録'],
    operationNote:["按顺序显示你的操作，不列出动画的自动更新。设备未接受的操作也会记录；是否符合要求，请查看本轮结果。","Your actions are listed in order, including any the device rejected. Automatic animation updates are omitted. See the practice results to check whether your work met the requirements.","操作を順番に表示します。装置が受け付けなかった操作も含まれますが、自動アニメーションの更新は省略します。要件を満たしているかは、今回の結果で確認してください。"],
    noOperations:['没有已记录的操作。','No operations were recorded.','操作の記録はありません。'],
    unavailableOperations:['此记录的操作数据暂时无法读取，原始存档未作更改。','The operation data could not be read. The original save has not been changed.','操作データを読み取れませんでした。元のセーブは変更していません。'],
    rawFields:['查看原始字段（不含时间）','View original fields (excluding time data)','元のフィールドを表示（時間情報を除く）'],
    otherOperation:['其他设备操作','Other device operation','その他の装置操作'],
    keyOperation:['按键操作','Key press','キー操作'],
    longPress:['长按操作','Long press','長押し'],
    value:['数值','Value','値'],
    field:['参数','Parameter','項目'],
    direction:['方向','Direction','方向'],
    eye:['眼别','Eye','眼'],
    bothEyes:['双眼','Both eyes','両眼'],
    source:['轮廓来源','Contour source','形状データの取得元'],
    frameSource:['镜框','Frame','フレーム'],
    dummySource:["衬片","Dummy lens","ダミーレンズ"],
    patternSource:['模板','Pattern','型板'],
    mount:['夹持方式','Mounting method','保持方法'],
    standardMount:["普通双边夹持","Standard two-sided mounting","通常の両側保持"],
    goggleMount:['高弯框夹持','High-wrap frame mounting','ハイカーブフレームの保持'],
    rigidity:['镜框刚性','Frame rigidity','フレームの剛性'],
    normalRigidity:["普通刚性","Standard rigidity","通常の剛性"],
    flexibleRigidity:['柔性镜框','Flexible frame','柔軟なフレーム'],
    fixture:['夹具','Fixture','治具'],
    standardFixture:['标准夹具','Standard fixture','標準治具'],
    halfEyeFixture:["半眼夹具","Half-eye fixture","ハーフアイ用治具"],
    cup:['定位杯','Blocking cup','ブロックカップ'],
    lensCup:["镜片定位杯","Lens blocking cup","粘着式カップ"],
    suctionCup:['吸盘','Suction cup','吸盤'],
    dx:['水平偏移','Horizontal offset','水平ずれ'],
    dy:['垂直偏移','Vertical offset','垂直ずれ'],
    angle:['角度','Angle','角度'],
    scaleX:['水平比例','Horizontal scale','水平方向の倍率'],
    scaleY:['垂直比例','Vertical scale','垂直方向の倍率'],
    rotation:['旋转角度','Rotation','回転角度'],
    fpdError:["镜框中心距误差","Frame centre distance error","フレーム中心間距離の誤差"],
    heightParameter:['定位高度','Fitting height','フィッティング高さ'],
    eyePointParameter:['眼点距离','Eye-point distance','アイポイント距離'],
    layoutParameter:['定位方式','Blocking method','ブロッキング方法'],
    materialParameter:['镜片材料','Lens material','レンズ材質'],
    frameParameter:['镜框类型','Frame type','フレーム種別'],
    modeParameter:['加工模式','Processing mode','加工モード'],
    pdFormParameter:['瞳距输入形式','PD entry format','PD入力形式'],
    heightFormParameter:['高度输入形式','Height entry format','高さの入力形式'],
    fpdFormParameter:["镜框中心距输入形式","FPD input format","FPD入力形式"],
    axisParameter:['轴位','Axis','軸'],
    tiltParameter:['倾斜','Tilt','傾斜'],
    grooveAxisParameter:['沟槽轴位','Groove axis','溝の軸'],
    sfbAxisParameter:['安全倒角轴位','Safety-bevel axis','安全面取りの軸'],
    sizeParameter:['尺寸','Size','寸法'],
    levelParameter:['所需接触量','Required contact depth','必要接触量'],
    bevelParameter:['尖边','Bevel','ヤゲン'],
    coverageParameter:['覆盖范围','Coverage','被覆範囲'],
    wheel:['砂轮','Wheel','砥石'],
    tool:['工具','Tool','工具'],
    kind:['类别','Category','種類'],
    runId:['加工记录编号','Run reference','加工記録番号'],
    tank:['水箱计数','Tank counter','タンクカウンター'],
    fault:['教学故障','Simulated fault','学習用の故障設定'],
    noFault:['无','None','なし'],
    resetReason:['重置练习','Practice reset','練習をリセット'],
    newWorkorderReason:['切换工单','Work order changed','作業指示書を変更'],
    modeChangeReason:['切换练习模式','Practice mode changed','練習モードを変更'],
    customWorkorderReason:['切换至自定义工单','Custom work order selected','カスタム作業指示書を選択'],
    importReason:['载入其他练习','Another practice loaded','別の練習を読み込み'],
    abandonedReason:['结束当前练习','Practice ended','練習を終了'],
    operatorChangeReason:['切换操作员','Operator changed','操作者を変更'],
    newPracticeReason:['开始另一轮练习','Another practice started','別の練習を開始']
  };
  const operationNames={
    RESET:['重置练习','Reset practice','練習をリセット'],
    TRACE:["请求描形","Request tracing","トレースを指示"],
    TRACE_BEGIN:['开始描形','Begin tracing','トレースを開始'],
    TRACE_RUN:["描形已安装的对象","Trace the mounted object","取り付けた対象をトレース"],
    TRACE_STOP:['停止描形','Stop tracing','トレースを停止'],
    TRACE_FINISH:['结束描形动画','Finish the tracing animation','トレースのアニメーションを終了'],
    TRACE_INSTALL:['安装描形对象','Mount tracing object','トレース対象を取り付け'],
    TRACE_REMOVE:['取出描形对象','Remove tracing object','トレース対象を取り外し'],
    TRACE_SUPPORT:["手扶描形对象","Support the tracing object by hand","トレース対象を手で支える"],
    TRACE_SETUP:['设置描形教学误差','Set simulated tracing errors','トレースの学習用誤差を設定'],
    TRACER_PLACE:["放入描形测针","Position the tracing stylus","測定子をセット"],
    POWER_CYCLE:['重新启动面板','Restart control panel','操作パネルを再起動'],
    COVER:['切换隔音罩状态','Toggle soundproof cover','防音カバーの開閉を切り替え'],
    COVER_OPEN:['打开隔音罩','Open soundproof cover','防音カバーを開く'],
    COVER_CLOSE:['关闭隔音罩','Close soundproof cover','防音カバーを閉じる'],
    BLOCK:['定位制块','Block the lens','レンズをブロッキング'],
    FIXTURE:['选择夹具','Select fixture','治具を選択'],
    MOUNT:["装入工件","Mount the lens","レンズを取り付ける"],
    NEW_BLANK:['领取新毛坯','Take a new lens blank','新しい生地レンズを用意'],
    SUBMIT_REVIEW:["提交检查","Submit for review","加工結果を提出"],
    FINISH:["完成加工","Finish processing","加工完了"],
    SET:['设置参数','Set parameter','パラメーターを設定'],
    SET_SECTION:['设置截面参数','Set section parameter','断面パラメーターを設定'],
    SIZE_MEASURE:['输入尺寸实测值','Enter measured size','寸法の実測値を入力'],
    BEVEL_MEASURE:['输入尖边实测值','Enter bevel measurement','ヤゲンの実測値を入力'],
    SIZE_CANCEL:['取消尺寸校正','Cancel size adjustment','寸法調整をキャンセル'],
    BEVEL_CANCEL:['取消尖边校正','Cancel bevel adjustment','ヤゲン調整をキャンセル'],
    MAINT_SETUP:['设置校正教学误差','Set simulated calibration errors','校正の学習用誤差を設定'],
    MAINT_MEASURE:['输入校正实测值','Enter calibration measurement','校正用の実測値を入力'],
    MAINT_CANCEL:['取消校正','Cancel calibration','校正をキャンセル'],
    SECONDARY_CANCEL:['取消后续工序校正','Cancel secondary-operation calibration','後工程の校正をキャンセル'],
    SERVICE_SETUP:['设置维护教学条件','Set simulated maintenance conditions','保守の学習用条件を設定'],
    SERVICE_ABORT:['中止维护操作','Abort maintenance operation','保守操作を中止'],
    TANK_CLEAN:['确认水箱清洁','Confirm tank cleaning','タンク清掃を確認'],
    DRESS_SELECT:["选择修整砂轮与工具","Select the wheel and dressing tool","修整する砥石と工具を選択"],
    DRESS_LENGTH:["输入修整棒长度","Enter the dressing-stick length","修整棒の長さを入力"],
    DRESS_SOAK:["确认修整棒已浸泡","Confirm that the dressing stick has been soaked","修整棒を浸したことを確認"],
    DRESS_WET:["切换修整棒湿润状态","Change the dressing stick’s wetness setting","修整棒の湿潤状態を切り替え"],
    DRESS_CONTACT:["切换修整棒接触状态","Change the dressing stick’s contact setting","修整棒の接触状態を切り替え"],
    POL_SELECT:['选择抛光参数','Select polishing parameter','鏡面加工の項目を選択'],
    POL_RIG:['设置抛光教学误差','Set simulated polishing errors','鏡面加工の学習用誤差を設定'],
    POL_MEASURE:['输入抛光实测值','Enter polishing measurement','鏡面加工の実測値を入力'],
    TC_ENTER:['进入描形器校准','Enter tracer calibration','トレーサー校正を開始'],
    TC_INSTALL:['安装描形校准件','Install tracer calibration fixture','トレーサー校正用治具を取り付け'],
    TC_REMOVE:['取出描形校准件','Remove tracer calibration fixture','トレーサー校正用治具を取り外し'],
    TC_SETUP:['设置描形校准教学误差','Set simulated tracer calibration error','トレーサー校正の学習用誤差を設定'],
    TC_RUN:['运行描形器校准','Run tracer calibration','トレーサー校正を実行'],
    TC_FINISH:['结束描形校准动画','Finish tracer calibration animation','トレーサー校正のアニメーションを終了'],
    TC_VERIFY:['复核描形器校准','Verify tracer calibration','トレーサー校正を検証'],
    TC_CANCEL:['取消描形器校准','Cancel tracer calibration','トレーサー校正をキャンセル']
  };
  const printedKeys={MATERIAL:'LENS',FRAME:'FRAME',MODE:'MODE',POL:'POL',SFB:'SFB',FC:'FC',RETOUCH:'RETOUCH',CLAMP:'CHUCK',CHUCK:'CHUCK',START:'START',STOP:'STOP',SCREEN:'MENU',MENU:'MENU',FORM:'SELECT',SELECT:'SELECT',LOAD:'DATA SET',DATA:'DATA SET',DATA_SET:'DATA SET',EYE:'R/L'};
  const checkNames={
    workpiece:["镜片与制块记录是否对应","Lens and blocking record match","レンズとカップ取り付け記録の対応"],
    outline:['目标轮廓','Target contour','目標形状'],
    position:['定位参考点','Positioning reference point','位置決め基準点'],
    coverage:['毛坯覆盖','Blank coverage','生地レンズの被覆範囲'],
    'orientation-mark':['杯体上方标记操作','Cup-top mark alignment','カップ上部マークの位置合わせ'],
    'orientation-block':['制块方向操作','Blocking orientation','ブロッキングの向き'],
    orientation:['光学方向','Optical orientation','光学的な向き'],
    material:['材料选择','Material selection','材質の選択'],
    frame:['镜框类别','Frame type','フレーム種別'],
    reference:['定位方式','Blocking method','ブロッキング方法'],
    fixture:['夹具几何范围','Fixture geometry limits','治具の幾何学的な範囲'],
    'required-cup':['规定杯型','Required cup type','指定カップの種類'],
    'ex-mode':['EX 镜片加工模式','Processing mode for EX lenses','EXレンズの加工モード'],
    'section-target':['目标截面','Target section','目標断面'],
    'section-model':['合成截面几何','Simulated section geometry','合成断面の幾何形状'],
    'assembly-declared':['工单装配几何','Specified assembly geometry','指示書の組み付け形状'],
    'required-glass-chamfer':["玻璃双面安全倒角","Front and rear safety bevelling for glass","ガラスレンズの前後両面の安全面取り"],
    'old-lens':['旧镜片限制','Existing-lens limitations','既存レンズの制約'],
    'required-groove':['必要沟槽工序','Required grooving operation','必要な溝掘り工程']
  };
  const checkDetails={
    '本次加工記錄沒有可判定資料。':['本次加工记录没有可判定的数据。','This processing record does not contain enough information for an assessment.','今回の加工記録には判定に必要な情報がありません。'],
    'PC 與 EX 鏡片使用 lens cup；本項只核對已記錄的杯型，不宣稱已驗證實物粘貼強度。':['PC 与 EX 镜片使用镜片定位杯；本项仅核对已记录的杯型，不代表已验证实物粘贴强度。','PC and EX lenses require a lens cup for processing. This check covers the recorded cup type, not the physical bond strength.','PCおよびEXレンズにはレンズカップを使用します。この項目では記録されたカップの種類のみを確認し、実物の接着強度は判定しません。'],
    '目前僅完成平邊，工單要求的溝槽工序尚未完成。':['目前仅完成平边，工单要求的沟槽工序尚未完成。','Only flat edging is complete. The grooving operation required by the work order has not been completed.','平加工のみが完了しています。作業指示書で指定された溝掘り工程は未完了です。'],
    '依本次實際加工截面判定是否完成溝槽工序；槽尺寸與實物張力另行檢查。':['根据本次实际加工截面判定沟槽工序是否完成；槽尺寸与实物张力需另行检查。','Grooving completion is assessed from the recorded machined section. Groove dimensions and physical tension require separate checks.','今回の加工断面に基づいて溝掘り工程の完了を判定します。溝の寸法と実物の張力は別途確認が必要です。']
  };
  const reasonKeys={'new-workorder':'newWorkorderReason','mode-change':'modeChangeReason',reset:'resetReason','custom-workorder':'customWorkorderReason',import:'importReason',abandoned:'abandonedReason','operator-change':'operatorChangeReason','new-practice':'newPracticeReason'};
  const locale=()=>LAB.locale.get();
  const translated=values=>LAB.locale.englishCase(values[locale()==='en'?1:locale()==='ja'?2:0]);
  const text=key=>translated(words[key]||[key,key,key]);
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const authored=value=>esc(LAB.locale.displayText(String(value??'')));
  function checkDescription(check){
    if(check.id==='section-model')return esc(text('sectionCheckNote'));
    if(check.id==='assembly-declared')return esc(text('assemblyCheckNote'));
    if(check.id==='required-glass-chamfer')return esc(text(check.status==='pass'?'glassComplete':'glassMissing'));
    if(checkDetails[check.detail])return esc(translated(checkDetails[check.detail]));
    const rendered=LAB.locale.displayText(String(check.detail??'')),lang=locale();
    if(lang==='en'&&/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(rendered)||lang==='ja'&&rendered===check.detail&&/\p{Script=Han}/u.test(rendered))return esc(text(check.status==='pass'?'passed':check.status==='fail'?'failed':'unknown'));
    return esc(rendered);
  }
  const workorderTitle=record=>record?.custom?esc(record.title):esc(LAB.locale.workorderTitle(record?.title,record?.caseId));
  const number=value=>new Intl.NumberFormat(locale(),{maximumFractionDigits:1}).format(Number.isFinite(value)?value:0);
  const date=value=>{
    const parsed=new Date(value);return value&&Number.isFinite(parsed.getTime())?new Intl.DateTimeFormat(locale(),{dateStyle:'medium'}).format(parsed):text('unknownDate');
  };
  // This is a presentation of the authoritative session log, not a second replay engine.
  const animationEvents=new Set(['TICK','SECTION_TICK','TRACE_TICK','DRESS_TICK','DRESSING_TICK','TC_TICK']);
  const temporalField=/^(?:delta|duration(?:ms)?|elapsed(?:ms)?|holdms|timestamp|time(?:ms)?|createdat|updatedat|startedat|endedat|at)$/i;
  function withoutTime(value){
    if(Array.isArray(value))return value.map(withoutTime);
    if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([key])=>!temporalField.test(key)).map(([key,item])=>[key,withoutTime(item)]));
    return value;
  }
  function operationLabel(event){
    if(printedKeys[event.type])return esc(text('keyOperation'))+' · <b>'+esc(printedKeys[event.type])+'</b>';
    if(event.type==='CURSOR'||event.type==='ADJUST')return esc(text('keyOperation'))+' · <b>'+esc(event.type==='CURSOR'?'▲ / ▼':'− / +')+'</b>';
    const name=event.type==='COVER'&&typeof event.closed==='boolean'?(event.closed?'COVER_CLOSE':'COVER_OPEN'):event.type;
    return esc(operationNames[name]?translated(operationNames[name]):text('otherOperation'));
  }
  function operationParameters(event){
    const known=!!(operationNames[event.type]||printedKeys[event.type]||['CURSOR','ADJUST'].includes(event.type));
    const params=[],handled=new Set(['type','closed','longPress']);
    const add=(key,value)=>{handled.add(key);if(value!==undefined)params.push('<span><span class="player-parameter-label">'+esc(text(key))+'</span> '+value+'</span>');};
    const fields={fpd:'FPD',pd:'PD',monoPD:'½PD',siz:'SIZ',height:text('heightParameter'),eyePoint:text('eyePointParameter'),layout:text('layoutParameter'),material:text('materialParameter'),frame:text('frameParameter'),mode:text('modeParameter'),pdForm:text('pdFormParameter'),heightForm:text('heightFormParameter'),fpdForm:text('fpdFormParameter'),axis:text('axisParameter'),AXIS:text('axisParameter'),tilt:text('tiltParameter'),grooveAxis:text('grooveAxisParameter'),sfbAxis:text('sfbAxisParameter'),size:text('sizeParameter'),level:text('levelParameter'),bevel:text('bevelParameter'),coverage:text('coverageParameter')};
    const enumValue=(key,value)=>{
      const map={eye:{R:'rightEye',L:'leftEye',BOTH:'bothEyes'},source:{FRAME:'frameSource',DUMMY:'dummySource',PATTERN:'patternSource'},mount:{standard:'standardMount',goggle:'goggleMount'},rigidity:{normal:'normalRigidity',flexible:'flexibleRigidity'},fixture:{STANDARD:'standardFixture',HALF_EYE:'halfEyeFixture'},cup:{lens:'lensCup',suction:'suctionCup'}};
      return esc(map[key]?.[value]?text(map[key][value]):String(value??text('noFault')));
    };
    if(known){
      if(Object.hasOwn(event,'field'))add('field',esc(fields[event.field]||event.field));
      if(Object.hasOwn(event,'value'))add('value',esc(event.value));
      if(Object.hasOwn(event,'eye'))add('eye',enumValue('eye',event.eye));
      if(Object.hasOwn(event,'side')){handled.add('side');if(!Object.hasOwn(event,'eye'))add('eye',enumValue('eye',event.side));}
      if(Object.hasOwn(event,'direction'))add('direction',esc(event.type==='CURSOR'?(event.direction<0?'▲':'▼'):event.type==='ADJUST'?(event.direction<0?'−':'+'):String(event.direction)));
      ['source','mount','rigidity','fixture','cup'].forEach(key=>{if(Object.hasOwn(event,key))add(key,enumValue(key,event[key]));});
      ['dx','dy','angle','scaleX','scaleY','rotation','fpdError','wheel','tool','kind','runId','tank','fault'].forEach(key=>{if(Object.hasOwn(event,key))add(key,esc(key==='kind'?(fields[event[key]]||event[key]):event[key]??text('noFault')));});
      if(Object.hasOwn(event,'mode')){handled.add('mode');add(event.type==='BLOCK'?'layoutParameter':'modeParameter',esc(event.mode));}
      if(Object.hasOwn(event,'practiceMode')){handled.add('practiceMode');add('mode',esc(text(event.practiceMode)));}
      if(event.longPress===true)params.push('<span>'+esc(text('longPress'))+'</span>');
    }
    const raw=withoutTime(event),extra=Object.keys(raw).filter(key=>!handled.has(key));
    return (params.length?'<div class="player-operation-params">'+params.join('')+'</div>':'')+(!known||extra.length?'<details class="player-raw-operation"><summary>'+esc(text('rawFields'))+'</summary><pre data-user-content>'+esc(JSON.stringify(raw,null,2))+'</pre></details>':'');
  }
  function create({onAction=()=>{},scoringVersion}={}){
    let context={},page=0,modeFilter='',statusFilter='',query='',lastOverview='',lastSettlement='',settlement=null;
    let operationPage=0,operationAttempt=null,operationCache={payload:null,entries:[],error:false};
    let overviewFocus=null,settlementFocus=null;
    const pageSize=8;
    function makeDialog(id,title){
      const node=document.createElement('dialog');node.id=id;node.className='player-dialog';node.dataset.localeIgnore='';
      node.setAttribute('aria-labelledby',title);document.body.append(node);return node;
    }
    const overview=makeDialog('player-overview','player-overview-title'),results=makeDialog('player-settlement','player-settlement-title');
    const busy=()=>!!(context.saving||context.blocked);
    const button=(action,label,{id='',primary=false,disabled=false}={})=>'<button type="button" data-player-action="'+action+'"'+(id?' data-attempt="'+esc(id)+'"':'')+(primary?' class="player-primary"':'')+(disabled?' disabled':'')+'>'+esc(text(label))+'</button>';
    const badge=(status,label)=>'<span class="player-badge" data-status="'+esc(status)+'">'+esc(label)+'</span>';
    const stateLabel=status=>text(['ready','active','completed','abandoned'].includes(status)?status:'unrecorded');
    const recordBadge=record=>record.result?.verdict==='incomplete'?badge('pending',text('incomplete')):badge(record.status,stateLabel(record.status));
    const records=()=>[...(context.progress?.history||[]),...(context.progress?.current&&context.progress.current.status!=='ready'?[context.progress.current]:[])].sort((a,b)=>String(b.endedAt||b.updatedAt).localeCompare(String(a.endedAt||a.updatedAt)));
    const findRecord=id=>context.progress?.current?.attemptId===id?context.progress.current:context.progress?.history?.find(record=>record.attemptId===id);
    function restoreFocus(target){
      const modal=document.querySelector('dialog[open]'),host=target?.closest('dialog');
      if(target?.isConnected&&!target.closest('[hidden]')&&(!host||host.open)&&(!modal||modal.contains(target)))target.focus({preventScroll:true});
    }
    function dispatch(action,detail={}){onAction(action,detail);}
    function closeOverview(){if(overview.open){overview.close();restoreFocus(overviewFocus);}}
    function finishSettlement(notify=true){
      const closed=settlement;settlement=null;restoreFocus(settlementFocus);
      if(notify&&closed?.record?.attemptId&&!closed.historical&&!closed.requiresReview)dispatch('settlement-seen',{attemptId:closed.record.attemptId});
    }
    function closeSettlement({notify=true}={}){if(results.open){results.close();finishSettlement(notify);}}
    function storageLabel(){const backend=context.backend||context.storage?.kind;return context.storage==='READY'||context.storage?.status==='READY'?text(backend==='desktop'?'desktop':backend==='folder'?'folder':'local'):text('unavailable');}
    function currentCard(){
      const current=context.progress?.current;
      if(!current)return '<section class="player-current"><p>'+esc(text('noProgress'))+'</p>'+button('change-practice','choosePractice',{primary:true,disabled:busy()})+'</section>';
      const reviewReady=!!context.observation?.readyForReview;
      return '<section class="player-current" aria-labelledby="player-current-title"><div class="player-section-heading"><h3 id="player-current-title">'+esc(text('currentPractice'))+'</h3>'+recordBadge(current)+'</div><h4 data-user-content>'+workorderTitle(current)+'</h4><p class="player-meta">'+esc(text(current.mode))+' · '+esc(text(current.custom?'custom':'builtIn'))+'</p><p class="player-caption">'+esc(text('sameSaveNote'))+'</p><div class="player-actions">'+(reviewReady?button('submit-review','submitReview',{id:current.attemptId,primary:true,disabled:busy()}):'')+button('continue','continuePractice',{primary:!reviewReady,disabled:busy()})+button('change-practice','changePractice',{disabled:busy()})+(current.result?button('view-history','viewResults',{id:current.attemptId}):'')+'</div></section>';
    }
    function modeCards(){
      return ['guided','independent','explore'].map(mode=>{
        const s=context.summary?.byMode?.[mode]||{};
        return '<article class="player-mode-card"><h4>'+esc(text(mode))+'</h4><dl class="player-counts player-mode-counts"><div><dt>'+esc(text('attempts'))+'</dt><dd>'+number(s.attempts)+'</dd></div><div><dt>'+esc(text('completedCount'))+'</dt><dd>'+number(s.completed)+'</dd></div><div><dt>'+esc(text('passedCount'))+'</dt><dd>'+number(s.passed)+'</dd></div><div><dt>'+esc(text('unfinished'))+'</dt><dd>'+number(s.abandoned)+'</dd></div></dl>'+(mode==='explore'?'<p class="player-caption">'+esc(text('explorationNote'))+'</p>':'<p class="player-average">'+(Number.isFinite(s.score)?esc(text('averageScore'))+' <strong>'+number(s.score)+' / 100</strong>':esc(text('noScoredResults')))+'</p><p class="player-caption">'+esc(text(mode==='guided'?'guidedNote':'independentNote'))+'</p>')+(s.legacy?'<p class="player-caption">'+esc(text('legacyScoreNote'))+' ('+number(s.legacy)+')</p>':'')+'</article>';
      }).join('');
    }
    function historyHTML(){
      const all=records(),filtered=all.filter(record=>(!modeFilter||record.mode===modeFilter)&&(!statusFilter||record.status===statusFilter)&&(!query||(record.title+' '+record.caseId+' '+(record.custom?'':LAB.locale.workorderTitle(record.title,record.caseId))).toLocaleLowerCase(locale()).includes(query.toLocaleLowerCase(locale()))));
      const pages=Math.max(1,Math.ceil(filtered.length/pageSize));page=Math.min(page,pages-1);
      const options=(keys,selected)=>keys.map(key=>'<option value="'+key+'"'+(key===selected?' selected':'')+'>'+esc(text(key))+'</option>').join('');
      const rows=filtered.slice(page*pageSize,(page+1)*pageSize).map(record=>'<article class="player-history-card" data-attempt="'+esc(record.attemptId)+'"><div class="player-section-heading"><h4 data-user-content>'+workorderTitle(record)+'</h4>'+recordBadge(record)+'</div><p class="player-meta">'+esc(text(record.mode))+' · <time datetime="'+esc(record.endedAt||record.updatedAt)+'">'+esc(date(record.endedAt||record.updatedAt))+'</time>'+(record.mode!=='explore'&&Number.isFinite(record.result?.score)?' · '+esc(text('score'))+' '+number(record.result.score)+' / 100':'')+(record.result&&record.result.scoringVersion!==scoringVersion?' &#183; '+esc(text('legacyScoring')):'')+'</p><div class="player-actions">'+button('view-history',record.result?'viewResults':'viewRecord',{id:record.attemptId})+(record.attemptId===context.progress?.current?.attemptId&&record.status==='active'?button('continue','continuePractice',{disabled:busy()}):button('resume-history','startFromRecord',{id:record.attemptId,disabled:busy()}))+'</div></article>').join('');
      return '<section class="player-history" aria-labelledby="player-history-title"><div class="player-section-heading"><h3 id="player-history-title">'+esc(text('history'))+'</h3><span class="player-caption">'+number(filtered.length)+'</span></div><p class="player-caption">'+esc(text('dateOnlyNote'))+'</p><div class="player-filters"><label>'+esc(text('search'))+'<input id="player-history-query" type="search" maxlength="120" value="'+esc(query)+'"></label><label>'+esc(text('mode'))+'<select id="player-history-mode"><option value="">'+esc(text('allModes'))+'</option>'+options(['guided','independent','explore'],modeFilter)+'</select></label><label>'+esc(text('progressSummary'))+'<select id="player-history-status"><option value="">'+esc(text('allStates'))+'</option>'+options(['active','completed','abandoned'],statusFilter)+'</select></label></div><div class="player-history-list">'+(rows||'<p class="player-empty">'+esc(text(all.length?'noMatches':'emptyHistory'))+'</p>')+'</div><nav class="player-pagination" aria-label="'+esc(text('history'))+'">'+button('previous','previous',{disabled:page===0})+'<span>'+esc(text('page'))+' '+number(page+1)+' / '+number(pages)+'</span>'+button('next','next',{disabled:page>=pages-1})+'</nav></section>';
    }
    const closeButton=action=>'<button type="button" class="dialog-close afterimage-close" data-player-action="'+action+'" title="'+esc(text('close'))+'">'+esc(text('close'))+'</button>';
    function overviewHTML(){
      const status=context.saving?'saving':context.dirty?'unsaved':'saved';
      return '<header class="player-dialog-heading"><div><p class="player-eyebrow">AFTERIMAGE</p><h2 id="player-overview-title">'+esc(text('overviewTitle'))+'</h2></div>'+closeButton('close-overview')+'</header><div class="player-dialog-body"><section class="player-identity"><div><span class="player-caption">'+esc(text('player'))+'</span><strong data-user-content>'+esc(context.owner?.displayName||text('unnamed'))+'</strong></div><div><span class="player-caption">'+esc(text('saveName'))+'</span><strong data-user-content>'+esc(context.slot?.displayName||text('unnamed'))+'</strong></div><div><span class="player-caption">'+esc(text('storage'))+'</span><strong>'+esc(storageLabel())+'</strong></div>'+badge(status,text(status))+'</section>'+(context.notice?'<p class="player-notice" role="status">'+authored(context.notice)+'</p>':'')+currentCard()+'<section aria-labelledby="player-modes-title"><h3 id="player-modes-title">'+esc(text('modeSummary'))+'</h3><div class="player-mode-grid">'+modeCards()+'</div></section>'+LAB.learningView.reviewHTML(context.progress)+historyHTML()+'</div><footer class="player-dialog-footer"><span class="player-caption">'+esc(text('sameSaveNote'))+'</span><div class="player-actions">'+button('save','save',{disabled:busy()||!context.progress})+button('export-player','exportPlayer',{disabled:busy()||!context.progress})+'</div></footer>';
    }
    function eyeHTML(eye){
      const checks=eye.checks||[],review=eye.review?.available?eye.review.dimensions||[]:[];
      const explanations=review.filter(item=>item.status!=='pass').map(item=>'<li><strong>'+authored(item.label)+'</strong><p>'+authored(item.summary)+'</p>'+(item.recovery?.detail?'<p>'+authored(item.recovery.detail)+'</p>':'')+'</li>').join('');
      const remaining=[...(eye.pending||[]).map(item=>item.id==='glass-chamfer-pending'?{...item,label:translated(checkNames['required-glass-chamfer']),detail:text('glassMissing')}:item),...(eye.unknown||[])].map(item=>'<li>'+(typeof item==='string'?authored(item):'<strong>'+authored(item.label||'')+'</strong> '+authored(item.detail||item.message||''))+'</li>').join('');
      return '<section class="player-eye"><h3>'+esc(text(eye.eye==='R'?'rightEye':'leftEye'))+'</h3><ul class="player-checks">'+(checks.map(check=>'<li><div class="player-section-heading"><strong>'+(checkNames[check.id]?esc(translated(checkNames[check.id])):authored(check.label))+'</strong>'+badge(check.status,text(check.status==='pass'?'passed':check.status==='fail'?'failed':'unknown'))+'</div>'+(check.detail?'<p>'+checkDescription(check)+'</p>':'')+'</li>').join('')||'<li>'+esc(text('noDetails'))+'</li>')+'</ul>'+(explanations?'<details class="player-explanations" open><summary>'+esc(text('explanation'))+'</summary><ul>'+explanations+'</ul></details>':'')+(remaining?'<details class="player-explanations"><summary>'+esc(text('remaining'))+'</summary><ul>'+remaining+'</ul></details>':'')+'</section>';
    }
    function operationsHTML(record){
      if(operationAttempt!==record.attemptId){operationAttempt=record.attemptId;operationPage=0;}
      if(operationCache.payload!==record.payload){
        try{
          const payload=LAB.session.inspect(record.payload);
          if(!Array.isArray(payload.events))throw Error('Missing session events');
          operationCache={payload:record.payload,entries:payload.events.filter(event=>event&&typeof event==='object'&&typeof event.type==='string'&&!animationEvents.has(event.type)),error:false};
        }catch(_){operationCache={payload:record.payload,entries:[],error:true};}
      }
      const entries=operationCache.entries,pages=Math.max(1,Math.ceil(entries.length/30));operationPage=Math.min(operationPage,pages-1);
      const rows=entries.slice(operationPage*30,(operationPage+1)*30).map((event,index)=>'<li class="player-operation"><span class="player-operation-number">'+number(operationPage*30+index+1)+'</span><div><strong>'+operationLabel(event)+'</strong>'+operationParameters(event)+'</div></li>').join('');
      return '<details class="player-operation-history" data-player-detail="operations"><summary>'+esc(text('operationHistory'))+' <span>'+number(entries.length)+'</span></summary><p class="player-caption">'+esc(text('operationNote'))+'</p>'+(operationCache.error?'<p class="player-notice">'+esc(text('unavailableOperations'))+'</p>':rows?'<ol class="player-operations" start="'+(operationPage*30+1)+'">'+rows+'</ol>':'<p class="player-empty">'+esc(text('noOperations'))+'</p>')+(pages>1?'<nav class="player-pagination" aria-label="'+esc(text('operationHistory'))+'">'+button('operations-previous','previous',{disabled:operationPage===0})+'<span>'+esc(text('page'))+' '+number(operationPage+1)+' / '+number(pages)+'</span>'+button('operations-next','next',{disabled:operationPage>=pages-1})+'</nav>':'')+'</details>';
    }
    function settlementHTML(){
      const record=settlement?.record||{},result=record.result;
      const title=settlement?.requiresReview?'reviewReady':result?'settlementTitle':'recordTitle';
      const header='<header class="player-dialog-heading"><div><p class="player-eyebrow">'+esc(text(record.mode||'guided'))+'</p><h2 id="player-settlement-title">'+esc(text(title))+'</h2></div>'+closeButton('close-settlement')+'</header>';
      const intro='<h3 class="player-result-workorder" data-user-content>'+workorderTitle({...record,title:record.title||text('unnamed')})+'</h3>';
      if(settlement?.requiresReview)return header+'<div class="player-dialog-body">'+intro+'<p>'+esc(text('reviewNote'))+'</p></div><footer class="player-dialog-footer"><div class="player-actions">'+button('submit-review','submitReview',{primary:true,disabled:busy()})+button('continue','backToWorkbench')+'</div></footer>';
      // Initial open metadata is only a fallback. The current render owns save
      // status, so a successful retry clears a prior saved:false indication.
      const saved=!!settlement?.historical||(context.progress?.current?.attemptId===record.attemptId?!context.dirty&&!context.saving:settlement?.saved!==false);
      let body=intro+'<p class="player-meta">'+recordBadge(record)+' <time datetime="'+esc(record.endedAt||record.updatedAt||'')+'">'+esc(date(record.endedAt||record.updatedAt))+'</time></p>';
      if(settlement?.historical)body+='<p class="player-caption">'+esc(text('historical'))+'</p>';
      else if(!saved||context.saving)body+='<p class="player-notice" role="status">'+esc(text(context.saving?'savingResult':'resultSaveFailed'))+'</p>';
      if(record.origin==='legacy')body+='<p class="player-caption">'+esc(text('olderRecord'))+'</p>';
      if(!result)body+='<p>'+esc(text('noResult'))+'</p>'+(record.reason?'<p>'+esc(text('reason'))+' · '+(reasonKeys[record.reason]?esc(text(reasonKeys[record.reason])):authored(record.reason))+'</p>':'');
      else{
        if(result.scoringVersion!==scoringVersion)body+='<p class="player-notice">'+esc(text('legacyScoring'))+' · '+esc(text('legacyScoreNote'))+'</p>';
        body+='<section class="player-result-summary"><div><h3>'+esc(text(result.verdict==='pass'?'passVerdict':result.verdict==='fail'?'failVerdict':result.verdict==='incomplete'?'incompleteVerdict':'unverifiedVerdict'))+'</h3><p class="player-caption">'+esc(text('physicalScope'))+'</p></div>'+(record.mode==='explore'?'<p>'+esc(text('explorationNote'))+'</p>':'<div class="player-score"><span>'+esc(text('score'))+'</span><strong>'+ (Number.isFinite(result.score)?number(result.score)+'<small> / 100</small>':esc(text('notScored')))+'</strong></div>')+'<dl class="player-counts"><div><dt>'+esc(text('passed'))+'</dt><dd>'+number(result.passed)+'</dd></div><div><dt>'+esc(text('failed'))+'</dt><dd>'+number(result.failed)+'</dd></div><div><dt>'+esc(text('unknown'))+'</dt><dd>'+number(result.unknown)+'</dd></div></dl></section>';
        if(record.mode!=='explore')body+='<p class="player-caption">'+esc(text('resultScope'))+'</p>';
        body+='<div class="player-eye-grid">'+(result.eyes||[]).map(eyeHTML).join('')+'</div>';
      }
      if(result)body+=LAB.learningView.needsHTML(record);
      body+=operationsHTML(record);
      return header+'<div class="player-dialog-body">'+body+'</div><footer class="player-dialog-footer"><div class="player-actions">'+(!settlement?.historical&&!saved?button('save','saveRetry',{disabled:busy()}):'')+button('retry','retry',{id:record.attemptId,disabled:busy()})+button('next-practice','nextPractice',{primary:true,disabled:busy()})+button('continue','backToWorkbench')+'</div></footer>';
    }
    function replaceContent(node,html,previous){
      if(html===previous)return html;
      const focus=node.contains(document.activeElement)?document.activeElement:null,id=focus?.id,action=focus?.dataset.playerAction,attempt=focus?.dataset.attempt;
      const start=focus?.selectionStart,end=focus?.selectionEnd,scroll=node.querySelector('.player-dialog-body')?.scrollTop||0;
      const details=Array.from(node.querySelectorAll('details[data-player-detail]')).filter(item=>item.open).map(item=>item.dataset.playerDetail);
      node.innerHTML=html;const body=node.querySelector('.player-dialog-body');if(body)body.scrollTop=scroll;
      node.querySelectorAll('details[data-player-detail]').forEach(item=>{item.open=details.includes(item.dataset.playerDetail);});
      const next=id?node.querySelector('#'+id):action?Array.from(node.querySelectorAll('[data-player-action]')).find(button=>button.dataset.playerAction===action&&button.dataset.attempt===attempt):null;
      if(next&&!next.disabled){next.focus({preventScroll:true});if(typeof start==='number'&&next.setSelectionRange)next.setSelectionRange(start,end);}
      return html;
    }
    function paint(){
      if(overview.open)lastOverview=replaceContent(overview,overviewHTML(),lastOverview);
      if(results.open&&settlement){
        if(!settlement.historical){const current=findRecord(settlement.record?.attemptId);if(current)settlement={...settlement,record:current};}
        lastSettlement=replaceContent(results,settlementHTML(),lastSettlement);
      }
    }
    function render(next){context=next||{};paint();}
    function openOverview(){
      if(results.open)closeSettlement();overviewFocus=document.activeElement;lastOverview=overviewHTML();overview.innerHTML=lastOverview;
      if(!overview.open)overview.showModal();overview.querySelector('button')?.focus({preventScroll:true});
    }
    function openSettlement(value){
      if(!value?.record)return;settlement=value;if(overview.open)closeOverview();settlementFocus=document.activeElement;
      lastSettlement=settlementHTML();results.innerHTML=lastSettlement;if(!results.open)results.showModal();results.querySelector('button')?.focus({preventScroll:true});
    }
    overview.addEventListener('close',()=>{if(!overview.open)restoreFocus(overviewFocus);});
    // Native close events are queued. A newly opened result must not be cleared
    // by the close event of the preceding submission prompt.
    results.addEventListener('close',()=>{if(!results.open&&settlement)finishSettlement();});
    function action(event){
      const b=event.target.closest('[data-player-action]');if(!b||b.disabled)return;
      const name=b.dataset.playerAction,id=b.dataset.attempt;
      if(name==='revision'){
        const skill=b.dataset.skill;
        closeOverview();closeSettlement();dispatch('revision',{skill});return;
      }
      if(name==='close-overview'){closeOverview();return;}
      if(name==='close-settlement'){closeSettlement();return;}
      if(name==='previous'||name==='next'){page=Math.max(0,page+(name==='next'?1:-1));paint();return;}
      if(name==='operations-previous'||name==='operations-next'){operationPage=Math.max(0,operationPage+(name==='operations-next'?1:-1));paint();return;}
      if(name==='view-history'){const record=findRecord(id);if(record)openSettlement({record,historical:record.attemptId!==context.progress?.current?.attemptId||record.status!=='completed',saved:!context.dirty});return;}
      if(name==='submit-review')closeOverview();
      const attemptId=id||settlement?.record?.attemptId||context.progress?.current?.attemptId;
      let dismissedAttemptId;
      if(['continue','change-practice','next-practice','retry','resume-history'].includes(name)){
        if(results.open&&settlement?.record?.status==='completed'&&!settlement.historical&&!settlement.requiresReview)dismissedAttemptId=settlement.record.attemptId;
        closeOverview();closeSettlement({notify:false});
      }
      dispatch(name,{attemptId,...(dismissedAttemptId?{dismissedAttemptId}:{})});
    }
    overview.addEventListener('click',action);results.addEventListener('click',action);
    overview.addEventListener('input',event=>{if(event.target.id==='player-history-query'){query=event.target.value;page=0;paint();}});
    overview.addEventListener('change',event=>{
      if(event.target.id==='player-history-mode')modeFilter=event.target.value;
      else if(event.target.id==='player-history-status')statusFilter=event.target.value;else return;
      page=0;paint();
    });
    return Object.freeze({render,openOverview,openSettlement,closeOverview,closeSettlement,status:()=>({overview:overview.open,settlement:results.open,attemptId:settlement?.record?.attemptId||null})});
  }
  LAB.playerView=Object.freeze({create,text});
})();

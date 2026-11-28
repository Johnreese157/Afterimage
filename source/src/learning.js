/* Read-only learning projections. No device dispatch, storage or score mutation. */
(() => {
  'use strict';
  const words={
    title:['学习工具','Learning tools','学習ツール'],search:['查找教材与工具','Find lessons and tools','教材・ツールを探す'],
    query:['输入术语、参数或错误码','Enter a term, parameter or error code','用語・パラメーター・エラーコードを入力'],
    empty:['没有找到相关内容，请换个关键词。','No matches. Try another keyword.','該当する項目がありません。別の語句で検索してください。'],
    more:['结果较多，请添加关键词缩小范围。','Add another keyword to narrow the results.','キーワードを追加すると絞り込めます。'],
    topic:['教材','Lesson','解説'],demo:['示范与练习','Demonstration and practice','実演・練習'],tool:['工具','Tool','ツール'],fault:['错误码参考','Error-code reference','エラーコード資料'],
    open:['打开','Open','開く'],close:['关闭','Close','閉じる'],back:['返回','Back','戻る'],
    review:['分项复习记录','Review by skill','項目別の振り返り'],revision:['针对性补练','Focused revision','項目別の復習'],
    lesson:['阅读对应说明','Read the explanation','関連する解説を読む'],watch:['观看示范','Watch demonstration','実演を見る'],try:['练习这一项','Practise this skill','この項目を練習する'],
    returnNote:['示范使用专用工单；退出后返回原练习，不覆盖本轮结果。','Demonstrations use a separate work order. Leaving returns you to your practice without changing its results.','実演では専用の指示書を使います。終了すると元の練習に戻り、その結果は変更されません。'],
    reviewNote:['每项显示该模式、该评价版本最近 5 次有记录的已完成练习。双眼中有一项未通过，本次记为需复习；未知单列，不算错误。','Each skill shows up to five recent completed practices for that mode and assessment version. A failed check in either eye marks that practice for review. Unknown results are counted separately.','モードと評価基準の版ごとに、各項目の直近5回までの完了済み練習を表示します。片眼でも不合格の項目があれば、その回は要復習です。判定不能は誤りに含めません。'],
    noHistory:['完成并提交练习后，这里会显示分项记录。','Complete and submit a practice to see your skill records here.','練習を完了して提出すると、項目別の記録が表示されます。'],
    noFailures:["已判定项目没有发现未通过项。仍需查看未知项和实物检查要求。","No assessed checks failed. Review any unknown results and requirements for physical inspection.","判定できた項目に不合格はありません。判定できなかった項目と、実物での確認が必要な項目も見ておきましょう。"],
    passed:['通过','Passed','合格'],failed:['需复习','Needs review','要復習'],unknown:['未能判定','Unknown','判定不能'],samples:['有记录的练习','Recorded practices','記録のある練習'],
    recommended:['建议先复习','Suggested starting point','おすすめの復習項目'],
    guided:['引导练习','Guided practice','ガイド付き練習'],independent:['独立练习','Independent practice','自主練習'],explore:['自由探索','Free exploration','自由探索'],
    version:['评价版本','Assessment version','評価基準の版'],exploreNote:['自由探索只记录检查结果，不计分。','Exploration records checks without awarding a score.','自由探索では確認結果のみを記録し、採点しません。'],
    route:['工艺路线助手','Process-route guide','加工手順ガイド'],inspection:['检验与返修练习','Inspection and retouch practice','検査・修正加工の練習'],
    hidden:['独立练习提交后，才能查看当前工单的路线建议与结果补练。通用教材仍可手动查阅。','Submit independent practice before viewing route suggestions and revision for this work order. General lessons remain available.','自主練習では、提出後に現在の指示書に対応した手順と復習を確認できます。一般的な教材はいつでも読めます。'],
    noSave:['请先创建或载入用户存档。','Create or load a user save first.','先にセーブデータを作成するか、読み込んでください。'],
    unavailable:['请先结束当前示范或等待存档操作完成。','Finish the current demonstration or wait for the save operation to complete.','実演を終了するか、保存処理が完了するまでお待ちください。'],
    routeNote:['根据当前工单条件组织检查顺序；不会替你修改参数，也不表示实物已检查合格。','This guide organises checks for the current work order. It does not change settings or certify the physical lens.','現在の指示書に合わせて確認手順を整理します。設定を自動変更したり、実物の合格を保証したりするものではありません。'],
    routeTrace:['先确认手中的对象是镜框、衬片还是模板，选匹配的描形来源。高弯框与薄软框应先阅读特殊装夹要求；描形后仍须核对布局数据。','Identify whether you have a frame, dummy lens or pattern and select the corresponding tracing source. Check the special mounting instructions for high-wrap or flexible frames. Verify the layout data after tracing.','フレーム、ダミーレンズ、型板のどれを使うか確認し、対応するトレース元を選びます。ハイカーブや柔らかいフレームでは専用の取り付け手順を先に確認し、トレース後にレイアウト値を照合します。'],
    routeLayout:["逐眼核对工单的瞳距和高度基准。总瞳距相同，不代表左右眼可以等分；高度数值必须与输入形式一起核对。","Check the PD and height reference for each eye against the work order. A matching total PD does not mean the two monocular values are equal. Check both the height value and the reference from which it is measured.","左右それぞれのPDと高さの基準を確認します。合計PDが同じでも等分できるとは限りません。高さは数値と入力形式を合わせて確認してください。"],
    routeBF:['双光镜片先核对子片参考与制块方式；查阅 BF 布局和杯位要求，不把子片位置当作普通单光光心。','For bifocals, check the segment reference and blocking method. Read the BF layout and cup-position requirements rather than treating the segment reference as a single-vision optical centre.','二重焦点レンズでは、小玉の基準とカップ取り付け方法を確認します。BFレイアウトとカップ位置の指定を読み、小玉の基準を単焦点レンズの光学中心と混同しないでください。'],
    routePAL:['渐进镜片按工单配镜参考及镜片标记定位，先核对渐进布局说明；配镜十字不应被当作通用光学中心。','For progressive lenses, use the fitting reference and lens markings specified for the order. Check the progressive layout instructions; the fitting cross is not a universal optical centre.','累進レンズでは、指示書のフィッティング基準とレンズの印点に合わせます。累進レイアウトの説明を確認し、フィッティングクロスを一般的な光学中心として扱わないでください。'],
    routeBlock:['先区分 ACT 的定位参考与 PAS 的框心制块，再检查实际杯位、杯型和方向。改面板参数不会移动已贴好的杯。','Distinguish ACT reference-point blocking from PAS frame-centre blocking, then check the actual cup position, type and orientation. Changing panel settings does not move an attached cup.','ACTの基準点への取り付けとPASのフレーム中心への取り付けを区別し、実際のカップ位置・種類・向きを確認します。パネルの設定を変えても、貼り付けたカップは移動しません。'],
    routeNyl:["尼龙半框需要核对沟槽工序及截面；只有平边结果不能当作开槽完成。玻璃镜片不支持开槽。","For a nylon-cord frame, check the grooving operation and section. A flat-edged result alone does not mean the groove is complete. Glass lenses cannot be grooved.","ナイロールでは、溝掘りの工程と断面を確認します。平加工が終わっていても、溝掘りが済んでいるとは限りません。ガラスレンズの溝掘りは禁止です。"],
    routeFrame:['按工单框型选择加工形式；需要检查并调整截面时，查阅 GUI 流程。加工模式与教学模式是两件事。','Choose the edge form for the specified frame. Consult the GUI procedure when the section needs inspection and adjustment. Processing mode and learning mode are separate choices.','指示書のフレーム種類に合わせて加工形式を選びます。断面を確認・調整する場合はGUIの手順を参照してください。加工モードと練習モードは別の設定です。'],
    routeGlass:['玻璃镜片还需核对前后缘安全倒角；软件记录不替代实物毛刺和边缘检查。','For glass lenses, also check safety bevels on both edges. Software records do not replace inspection for burrs and edge defects.','ガラスレンズでは前後両側の面取りも確認します。ソフトの記録だけで、実物のバリや縁の検査を済ませることはできません。'],
    routeEX:['全宽双光镜片还需查阅 EX 加工流程及规定杯型。','For full-width bifocals, also consult the EX processing procedure and required cup type.','全幅二重焦点レンズでは、EX加工手順と指定カップも確認してください。'],
    routeInspect:['加工后先检查结果与尺寸，再决定是否返修。返修结束后重新检查；未知的装配条件仍须实物确认。','Inspect the result and size before deciding whether to retouch. Inspect again afterwards; unknown fitting conditions still require physical checks.','加工後に結果とサイズを確認してから、修正加工の要否を判断します。修正後は再検査し、判定できない組み付け条件は実物で確認してください。'],
    source:["参考依据","References","参照資料"],
    notebook:['试验笔记','Experiment notebook','実験ノート'],notebookNote:["试验笔记随当前用户存档保存。记录方案后，请点击“保存用户存档”写入存储。最多保留 20 份，合计不超过 4 MiB；不会自动删除旧记录。","Experiment notes are kept with your current user save. After recording a setup, select Save user progress to write the changes to storage. The limit is 20 notes and 4 MiB in total; existing notes are never deleted automatically.","実験ノートは現在のセーブデータと一緒に保存されます。条件を記録したら、「ユーザーデータを保存」で保存先に書き込んでください。上限は20件、合計4 MiBです。古い記録が自動的に削除されることはありません。"],
    notebookEmpty:['还没有试验笔记。在试验台记录方案后，可在这里查看。','No experiment notes yet. Record a setup on the experiment bench to view it here.','実験ノートはまだありません。実験台で条件を記録すると、ここで確認できます。'],
    notebookFull:['试验笔记已达到数量或容量上限。请先导出，再选择不再需要的记录删除。','The notebook has reached its record or size limit. Export it, then choose any records you no longer need to delete.','実験ノートの件数または容量が上限に達しました。書き出したうえで、不要な記録を選んで削除してください。'],
    notebookInvalid:['试验笔记格式无效，原记录未被替换。','Invalid experiment notes. Existing records have not been replaced.','実験ノートの形式が正しくありません。既存の記録は変更されていません。'],
    notebookSaved:["方案已记入试验笔记，尚未写入存储。请点击“保存用户存档”。","The setup has been recorded in your notebook but has not yet been saved to storage. Select Save user progress.","条件を実験ノートに記録しました。保存先にはまだ書き込まれていません。「ユーザーデータを保存」を選んでください。"],
    save:['保存用户存档','Save user progress','ユーザーデータを保存'],saved:['已保存','Saved','保存済み'],unsaved:['有未保存的更改','Unsaved changes','未保存の変更があります'],
    delete:['删除这份笔记','Delete this note','この記録を削除'],confirmDelete:["确认删除？保存后才会从存档中移除。","Delete this note? Save your progress afterwards to update the stored archive.","この記録を削除しますか？保存済みのデータにも反映するには、その後で進捗を保存してください。"],cancel:['取消','Cancel','キャンセル'],
    export:['导出试验笔记','Export notebook','実験ノートを書き出す'],before:['基准','Baseline','基準'],after:['试验','Trial','変更後'],changes:['改动参数','Changed parameters','変更したパラメーター'],
    synthetic:['以下是独立的教学情景，观察条件已明确给出；不读取或判定当前工单，不计分。','These are separate teaching scenarios with stated observations. They do not assess the current work order or award a score.','以下は観察条件を明示した独立した練習です。現在の指示書の判定や採点は行いません。'],
    decision:['接下来怎么做？','What would you do next?','次にどうしますか。'],correct:['这个判断符合本情景。','That decision fits this scenario.','この状況に合った判断です。'],reconsider:['再核对一下依据。','Check the evidence again.','判断の根拠をもう一度確認しましょう。'],
    choose:['选择情景','Choose a scenario','状況を選ぶ'],again:['重新判断','Try the decision again','もう一度考える'],
    inspectChoice:['先检查尺寸、边缘与装配条件','Check size, edges and fitting conditions','サイズ・縁・組み付け条件を確認する'],
    acceptChoice:['直接判定合格','Accept without further checks','追加の確認をせず合格にする'],
    retouchChoice:['保留杯位，返修后复查','Keep the cup in place, retouch as instructed, then inspect again','カップを外さず、手順に従って修正加工して再検査する'],
    replaceChoice:['换新毛坯，核对原因后重新加工','Use a new blank after checking the cause','原因を確認し、新しい生地レンズで加工し直す'],
    increaseChoice:['把尺寸参数调大后继续磨','Increase the size setting and keep edging','サイズ設定を大きくして削り続ける'],
    removeCupChoice:['先拆杯再决定是否返修','Remove the cup before deciding whether to retouch','先にカップを外してから修正加工を判断する'],
    finishGrooveChoice:['按兼容流程完成沟槽，再检查','Complete the groove using a supported procedure, then inspect','対応する手順で溝掘りを行い、検査する'],
    inspectScenario:['加工结束，还未检查','Cycle finished; inspection pending','加工完了、検査はこれから'],
    inspectSituation:['机器已经完成加工，但尚未检查镜片尺寸、边缘或实际装配。屏幕没有报警。','Processing has finished, but lens size, edges and physical fit have not been checked. No alarm is shown.','加工は終了し、警報もありません。ただし、レンズのサイズ・縁・実際の組み付けはまだ確認していません。'],
    inspectWhy:["加工完成只说明工序结束。检查尺寸，并保留模型无法判断的实物检查；没有报警不能代替验收。","A completed cycle means only that processing has ended. Check the size as instructed and carry out the physical checks the model cannot assess. The absence of an alarm does not replace inspection.","加工完了は、工程が終わったことを示すだけです。サイズを確認し、モデルで判断できない項目は実物で検査してください。警報が出ていなくても、検査は必要です。"],
    oversizeScenario:['镜片偏大，杯仍保留','Oversized lens; cup still attached','レンズが大きく、カップは取り付けたまま'],
    oversizeSituation:['已实际检查：普通尖边镜片略大于镜框，其他条件符合要求。定位杯仍在原位，尚未切换眼别或载入其他轮廓。','Physical inspection confirms that a standard bevelled lens is slightly too large for the frame; the other requirements are met. The cup remains in place, and neither the selected eye nor the loaded outline has changed.','実物を確認したところ、通常のヤゲン加工レンズがフレームより少し大きく、他の条件は満たしています。カップは元の位置にあり、左右の切り替えや別の輪郭の読み込みもしていません。'],
    oversizeWhy:['保留原杯位，核对尺寸修正、重新装夹和返修条件，返修后再次检查。不要直接把测得间隙当成通用的尺寸补偿量。','Keep the original cup position and check the size-correction, remounting and retouch requirements. Inspect again afterwards. Do not treat a measured gap as a universal size correction.','元のカップ位置を保ち、サイズ修正・再取り付け・修正加工条件を確認します。加工後は再検査してください。測った隙間をそのまま汎用のサイズ補正値にはできません。'],
    undersizeScenario:['材料已经磨小','Too much material removed','削り過ぎて小さくなった'],
    undersizeSituation:['实物检查已经确认：镜片轮廓小于所需尺寸，缺少的材料无法靠重新定位补救。','Physical inspection confirms that the lens is smaller than required. Repositioning cannot compensate for the missing material.','実物検査で、必要なサイズより小さいことが確認されました。位置を変えても、失われた材料は補えません。'],
    undersizeWhy:['继续磨削只能减材。调大面板尺寸不会把已磨掉的材料补回来；先查明原因，再使用新毛坯。','Further edging only removes material. Increasing the size setting cannot replace what has already been removed. Check the cause before using a new blank.','研削では材料を減らすことしかできません。サイズ設定を大きくしても、削った部分は戻りません。原因を確認してから新しい生地レンズを使います。'],
    grooveScenario:["尼龙半框只完成平边","Nylon-cord frame; flat edging only","ナイロール用レンズの平加工だけが完了"],
    grooveSituation:["工单要求尼龙半框。塑料镜片目前只完成平边；尚无沟槽，设备型号支持开槽。","The order specifies a nylon-cord frame. The plastic lens has only been flat-edged; no groove has been cut. The device type supports grooving.","指示書ではナイロールが指定されています。プラスチックレンズの平加工は終わっていますが、溝はまだありません。使用する機種は溝掘りに対応しています。"],
    grooveWhy:['先按兼容流程完成必要沟槽，再检查截面及装配要求。软件中完成沟槽仍不等于实际张力与装配已经合格。','Complete the required groove using a supported procedure, then inspect the section and fitting requirements. A modelled groove does not verify real cord tension or fit.','対応する手順で必要な溝を加工し、断面と組み付け条件を確認します。モデル上で溝が完成しても、実際の糸の張力や組み付けまで合格とはいえません。']
  };
  const skills=[
    {id:'outline',label:['轮廓与描形','Outline and tracing','輪郭とトレース'],checks:['outline'],topic:'tracing',demo:'trace-load',aliases:'FRAME DUMMY PATTERN 描形 トレース'},
    {id:'position',label:['瞳距与高度定位','PD and height positioning','PDと高さの位置合わせ'],checks:['position'],topic:'pd',demo:'mono-pd',extra:'height-reference',aliases:'PD FPD BT 单眼瞳距 最低点高度 瞳孔間距離 高さ'},
    {id:'blocking',label:['制块与参考方式','Blocking and reference selection','カップ取り付けと基準'],checks:['workpiece','reference','required-cup'],topic:'blocking',demo:'blocking-centers',aliases:'ACT PAS BF 制块 カップ'},
    {id:'orientation',label:['标记与方向','Marking and orientation','印点と向き'],checks:['orientation-mark','orientation-block','orientation'],topic:'blocking',demo:'blocking-centers',aliases:'AXIS 轴位 軸'},
    {id:'coverage',label:['毛坯覆盖','Blank coverage','生地レンズの径'],checks:['coverage'],topic:'coverage',demo:'blank-coverage',aliases:'MIN 毛坯不足 生地径'},
    {id:'material',label:['材料选择','Material selection','素材の選択'],checks:['material'],topic:'materials',demo:'lens-soft',aliases:'LENS PLA HPL PC GLS 材料 素材'},
    {id:'process',label:['框型与加工形式','Frame and processing selection','フレームと加工形式'],checks:['frame','ex-mode'],topic:'processModes',demo:'gui-confirm',aliases:'FRAME MODE MTL NYL PNT AUT GUI EX'},
    {id:'fixture',label:['夹具选择','Fixture selection','治具の選択'],checks:['fixture'],topic:'halfeye',demo:null,aliases:'CHUCK half-eye 半眼 ハーフアイ'},
    {id:'section',label:['截面与装配条件','Section and fitting conditions','断面と組み付け条件'],checks:['section-target','section-model','assembly-declared'],topic:'sections',demo:'gui-confirm',aliases:'B CRV PNT DEP WID 尖边 槽壁 ヤゲン 溝'},
    {id:'retouch',label:['尺寸与材料历史','Size and material history','サイズと加工履歴'],checks:['old-lens'],topic:'retouch',demo:'size-retouch',aliases:'SIZ RETOUCH 返修 修正加工'},
    {id:'groove',label:['沟槽工序','Grooving','溝掘り'],checks:['required-groove'],topic:'groove',demo:'groove-walls',aliases:'NYL DEP WID PNT 开槽 溝掘り'},
    {id:'chamfer',label:['安全倒角','Safety bevelling','面取り'],checks:['required-glass-chamfer'],topic:'sfb',demo:'sfb-cycle',aliases:'SFB 安全倒角 面取り'}
  ];
  const tools=[['section','sections',['截面观察','Section viewer','断面表示']],['assessment','results',['结果检查','Result inspection','結果の検査']],['review','results',['加工复盘','Processing review','加工の振り返り']],['history','workflow',['操作记录','Operation history','操作履歴']],['polishing','polishing',['抛光','Polishing','鏡面加工']],['maintenance','maintenance',['维护校正','Maintenance adjustments','保守調整']],['size','sizeAdjustment',['尺寸校正','Size adjustment','サイズ調整']],['bevel','bevelAdjustment',['尖边校正','Bevel adjustment','ヤゲン調整']],['daily','maintenance',['日常检查','Daily checks','日常点検']],['faults','errors',['故障处理与操作边界','Troubleshooting and operator actions','トラブル対処と操作範囲']],['traceError','tracing',['描形误差','Tracing errors','トレース誤差']],['calibration','tracing',['描形器校准','Tracer calibration','トレーサー校正']]];
  // These links select a question, never a device setting or a saved answer.
  const experiments=[
    {id:'pd',topic:'pd',lessons:['pd'],label:['比较瞳距变化','Compare PD changes','PDの変化を比較'],question:['瞳距改变后，参考点和毛坯覆盖会怎样变化？','How does changing PD affect the reference points and blank coverage?','PDを変えると、基準点と生地レンズの余裕はどう変わる？'],hint:['先锁定基准，只改一个瞳距参数。对照输入参考点、实际参考点和覆盖余量；已有实体杯不会随输入移动。','Lock the baseline, then change one PD parameter. Compare the input and actual reference points and the coverage margin. An attached cup does not move when an input changes.','基準を固定し、PDに関するパラメーターを一つだけ変えてみましょう。入力基準点、実際の基準点、生地径の余裕を比べます。入力値を変えても、取り付け済みのカップは動きません。']},
    {id:'height',topic:'height',lessons:['height'],label:['比较高度参考','Compare height references','高さの基準を比較'],question:['为什么相同的高度数值，会对应不同的位置？','Why can the same height value give different positions?','同じ高さの数値なのに、位置が変わるのはなぜ？'],hint:['在“独立实验条件与参考形式”中比较高度参考。分别尝试等效换算和保留数值，观察参考点的位置，再对照下方的高度读数。','Compare height references under Independent conditions and reference formats. Try converting the value to preserve the position, then retaining the value. Observe the reference point and compare the height readings below.','「独立実験の条件と基準形式」で高さの基準を比べます。位置を保つ換算と、数値をそのまま使う切り替えを試し、基準点の位置と下の高さ表示を確認しましょう。']},
    {id:'blocking',topic:'blocking',lessons:['blocking'],label:['比较布局与杯位','Compare layout and cup position','レイアウトとカップ位置を比較'],question:['更改机器布局后，已贴杯的位置会跟着变吗？','Does an attached cup move when the machine layout changes?','レイアウト設定を変えると、取り付けたカップも動く？'],hint:['比较 ACT、PAS 或 BF，观察输入参考点与实际参考点。这里保留已贴杯的位置；试验不会替你重新制块。','Compare ACT, PAS or BF and observe the input and actual reference points. The attached cup stays in place; the experiment does not reblock the lens.','ACT・PAS・BFを比較し、入力基準点と実際の基準点を見てみましょう。取り付け済みのカップ位置は保持され、実験によってカップが付け直されることはありません。']},
    {id:'coverage',topic:'pd',lessons:['coverage'],label:['比较毛坯覆盖','Compare blank coverage','生地径の余裕を比較'],question:['为什么只看镜框宽度，还不能判断毛坯够不够？','Why is frame width alone not enough to judge blank coverage?','フレーム幅だけでは、生地径が足りるか分からないのはなぜ？'],hint:['保持毛坯不变，调整镜框中心距或瞳距，观察整个轮廓、所需直径和覆盖余量。先逐项比较，再用参数扫描查看变化范围。','Keep the blank unchanged and adjust the frame centre distance or PD. Observe the whole outline, required diameter and coverage margin. Compare one parameter at a time, then scan a range of values.','生地レンズはそのままに、フレーム中心間距離やPDを変えます。輪郭全体、必要径、生地径の余裕を確認しましょう。一項目ずつ比較してから、パラメータースキャンで変化の範囲を調べられます。']},
    {id:'section',topic:'section',lessons:['sections','bevelAdjustment'],label:['比较截面变化','Compare section changes','断面の変化を比較'],question:['位置参数改变后，同一截面的形状会怎样变化？','How does a position adjustment change the same section?','位置の設定を変えると、同じ断面はどう変わる？'],hint:['选择一个截面，再调整当前工艺可用的位置参数。基准与试验比较同一处；已有切口不会恢复。平边模式下可能没有可调参数。','Choose a section, then adjust the position parameter available for the current process. Both views compare the same section; existing cuts remain. Flat edging may offer no adjustable parameter.','断面を選び、現在の加工で使える位置パラメーターを調整します。基準と変更後は同じ箇所を比較し、すでに削った部分は元に戻りません。平加工では調整できる項目がない場合があります。']},
    {id:'groove',topic:'section',lessons:['groove'],label:['观察槽壁变化','Explore groove wall changes','溝の壁厚の変化を見る'],question:['槽变宽、变深或前后移动，会留下多少材料？','How much material remains when a groove is widened, deepened or moved?','溝を広げる・深くする・前後に動かすと、材料はどれだけ残る？'],hint:['在开槽条件下，逐项比较深度、宽度和槽位置，观察前后槽壁。当前不是开槽条件时，可在独立实验条件中自行选择；不会自动改动机器。','With grooving selected, compare depth, width and position one at a time and observe the front and rear walls. If the current conditions do not enable grooving, choose suitable independent conditions yourself; the machine is not changed automatically.','溝掘りの条件で、深さ・幅・位置を一つずつ変え、前後の壁厚を確認します。現在の条件で溝掘りができない場合は、独立実験の条件を選び直してください。機械の設定が自動で変わることはありません。']}
  ];
  const experiment=id=>experiments.find(e=>e.id===id);
  const experimentFor=topic=>experiments.filter(e=>e.lessons.includes(topic));
  Object.assign(words,{
    experimentNote:['从当前工作台条件开始比较，不会载入历史记录。调整只在副本中计算；返回工作台后可继续原练习。','Compare the current workbench conditions; historical records are not loaded. Changes are calculated in a copy, so you can return to the workbench and continue your practice.','現在の作業台の条件で比較します。過去の記録は読み込みません。変更はコピー内だけで計算されるので、作業台に戻れば元の練習を続けられます。'],
    experimentReview:['以下比较使用当前工作台条件，不会重放这条历史记录。','These comparisons use the current workbench conditions, not a replay of this record.','以下の比較には現在の作業台の条件を使います。この記録の再現ではありません。']
  });
  const scenarios=[
    {id:'inspection',title:'inspectScenario',situation:'inspectSituation',choices:['inspectChoice','acceptChoice','removeCupChoice'],answer:'inspectChoice',why:'inspectWhy',topic:'results'},
    {id:'oversize',title:'oversizeScenario',situation:'oversizeSituation',choices:['removeCupChoice','retouchChoice','acceptChoice'],answer:'retouchChoice',why:'oversizeWhy',topic:'retouch'},
    {id:'undersize',title:'undersizeScenario',situation:'undersizeSituation',choices:['increaseChoice','retouchChoice','replaceChoice'],answer:'replaceChoice',why:'undersizeWhy',topic:'retouch'},
    {id:'groove',title:'grooveScenario',situation:'grooveSituation',choices:['acceptChoice','finishGrooveChoice','removeCupChoice'],answer:'finishGrooveChoice',why:'grooveWhy',topic:'groove'}
  ];
  const tr=(values,language=LAB.locale.get())=>values[language==='en'?1:language==='ja'?2:0];
  const text=(key,language)=>tr(words[key]||[key,key,key],language);
  const skill=id=>skills.find(s=>s.id===id);
  function needs(record){
    if(record?.status!=='completed'||!record.result)return [];
    return skills.filter(s=>record.result.eyes.some(e=>e.checks.some(c=>s.checks.includes(c.id)&&c.status==='fail')));
  }
  function review(progress){
    const records=[...(progress?.history||[]),...(progress?.current?[progress.current]:[])].filter(r=>r.status==='completed'&&r.result);
    const versions=[...new Set(records.map(r=>r.result.scoringVersion))];
    return ['guided','independent','explore'].flatMap(mode=>versions.flatMap(version=>{
      const group=records.filter(r=>r.mode===mode&&r.result.scoringVersion===version).sort((a,b)=>String(b.endedAt).localeCompare(String(a.endedAt)));
      return skills.map(s=>{
        const samples=[];
        for(const r of group){
          const checks=r.result.eyes.flatMap(e=>e.checks).filter(c=>s.checks.includes(c.id));
          if(checks.length)samples.push({id:r.attemptId,status:checks.some(c=>c.status==='fail')?'fail':checks.some(c=>c.status==='unknown')?'unknown':'pass'});
          if(samples.length===5)break;
        }
        return {skill:s.id,mode,version,samples,passed:samples.filter(r=>r.status==='pass').length,failed:samples.filter(r=>r.status==='fail').length,unknown:samples.filter(r=>r.status==='unknown').length};
      }).filter(row=>row.samples.length);
    }));
  }
  const flatten=value=>typeof value==='string'?value:Array.isArray(value)?value.map(flatten).join(' '):value&&typeof value==='object'?Object.values(value).map(flatten).join(' '):'';
  const normal=value=>String(value).normalize('NFKC').toLocaleLowerCase().replace(/[\u200b-\u200d]/g,'');
  function catalog(faults=[]){
    const display=LAB.locale.displayText;
    return [...LAB.data.topics.map(t=>({id:'topic:'+t.id,kind:'topic',target:t.id,title:display(t.title),description:display(t.summary||t.definition||''),terms:normal(flatten(t)+' '+[t.definition,t.principle,t.impact].filter(Boolean).map(display).join(' ')+' '+skills.filter(s=>s.topic===t.id||s.extra==='height-reference'&&t.id==='height').map(s=>s.aliases+' '+s.label.join(' ')).join(' '))})),
      ...LAB.demos.definitions.map(d=>({id:'demo:'+d.id,kind:'demo',target:d.id,title:display(d.title),description:display(d.source),terms:normal(d.title+' '+display(d.title)+' '+d.topics.join(' '))})),
      ...tools.map(([id,topic,label])=>({id:'tool:'+id,kind:'tool',target:id,title:tr(label),description:display(LAB.data.topics.find(t=>t.id===topic)?.title||''),terms:normal(id+' '+label.join(' '))})),
      ...faults.map(f=>({id:'fault:'+f.code,kind:'fault',target:'faults',title:f.code,description:f.text,terms:normal(f.code+' '+f.text)}))];
  }
  function search(query,entries){
    const tokens=normal(query).trim().split(/\s+/).filter(Boolean).slice(0,12);
    const ranked=entries.map(entry=>({entry,score:tokens.reduce((sum,t)=>sum+(normal(entry.title)===t?10:normal(entry.title).includes(t)?5:1),0)})).filter(({entry})=>tokens.every(t=>(normal(entry.title+' '+entry.description)+' '+entry.terms).includes(t))).sort((a,b)=>b.score-a.score||a.entry.id.localeCompare(b.entry.id));
    return {total:ranked.length,items:ranked.slice(0,40).map(r=>r.entry)};
  }
  function route(context){
    if(!context||context.hidden)return [];
    const {lensType,frameType,material,ex}=context;
    return [{text:'routeTrace',topic:'tracing'},
      {text:'routeLayout',topic:'height'},
      {text:lensType==='BF'?'routeBF':lensType==='PAL'?'routePAL':'routeBlock',topic:lensType==='BF'?'bifocal':lensType==='PAL'?'progressive':'blocking'},
      {text:frameType==='NYL'?'routeNyl':'routeFrame',topic:frameType==='NYL'?'groove':'processModes'},
      ...(ex?[{text:'routeEX',topic:'ex'}]:[]),
      ...(material==='GLS'?[{text:'routeGlass',topic:'sfb'}]:[]),
      {text:'routeInspect',topic:'retouch'}];
  }
  function judge(id,choice){const s=scenarios.find(s=>s.id===id);return s&&s.choices.includes(choice)?{correct:choice===s.answer,explanation:s.why,topic:s.topic}:null;}
  const notebookLimits={count:20,bytes:4*1024*1024};
  function notebookError(key){return Object.assign(Error(text(key)),{code:'LEARNING_NOTEBOOK_'+(key==='notebookFull'?'CAPACITY':'INVALID')});}
  function notebook(value){
    if(value===undefined)return {version:1,records:[]};
    const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
    if(!plain(value)||value.version!==1||Object.keys(value).sort().join(',')!=='records,version'||!Array.isArray(value.records))throw notebookError('notebookInvalid');
    if(value.records.length>notebookLimits.count)throw notebookError('notebookFull');
    let budget=0;const walk=(v,depth=0)=>{budget+=typeof v==='string'?v.length:8;if(budget>notebookLimits.bytes)throw notebookError('notebookFull');if(depth>30||typeof v==='number'&&!Number.isFinite(v)||!['object','string','number','boolean'].includes(typeof v))throw notebookError('notebookInvalid');if(v&&typeof v==='object')for(const [k,x] of Object.entries(v)){if(['__proto__','constructor','prototype'].includes(k))throw notebookError('notebookInvalid');walk(x,depth+1);}};
    walk(value);const encoded=JSON.stringify(value);if(new TextEncoder().encode(encoded).length>notebookLimits.bytes)throw notebookError('notebookFull');
    const ids=new Set();
    for(const r of value.records){
      if(!plain(r)||r.format!=='LE9000-diagram-experiment'||r.version!==1||r.available!==true||!Number.isSafeInteger(r.id)||r.id<1||ids.has(r.id)||!Number.isSafeInteger(r.baselineId)||r.baselineId<1||typeof r.createdAt!=='string'||!Number.isFinite(Date.parse(r.createdAt))||!plain(r.snapshot)||!['R','L'].includes(r.snapshot.eye)||typeof r.snapshot.caseId!=='string'||!plain(r.options)||!['pd','height','blocking','section'].includes(r.options.topic)||!Array.isArray(r.changes)||r.changes.length>40||r.changes.some(c=>!plain(c)||typeof c.field!=='string'||c.field.length>60||!['string','number'].includes(typeof c.value))||!plain(r.before)||!plain(r.after)||!plain(r.coverage)||typeof r.coverage.label!=='string')throw notebookError('notebookInvalid');
      for(const metrics of [r.before,r.after])if(Object.values(metrics).some(v=>v!==null&&typeof v!=='number'))throw notebookError('notebookInvalid');
      ids.add(r.id);
    }
    return JSON.parse(encoded);
  }
  LAB.learning=Object.freeze({words,skills,tools,experiments,experiment,experimentFor,scenarios,tr,text,skill,needs,review,catalog,search,route,judge,notebook,notebookLimits});
})();

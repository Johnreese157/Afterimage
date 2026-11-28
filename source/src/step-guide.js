/* Optional lesson selection. Input is a public, read-only projection, never a
 * controller or an answer key. Reading acknowledgement cannot advance a device.
 * Procedural guidance; current speaker and history recorded in STEP-GUIDE.md.
 */
(() => {
  'use strict';
  const words={
    speaker:['伊莉丝','Iris','イリス'],
    nameTitle:["初次见面","Welcome","はじめまして"],
    nameIntro:["你好，我是伊莉丝。欢迎来到 AFTERIMAGE！这是一套以 FE-100 为参考的眼镜片磨边模拟器，你可以在这里练习从读工单到检查加工结果的流程。","Hi, I’m Iris. Welcome to AFTERIMAGE! This simulator is based on the FE-100 lens edger. Here, you can practise each stage, from reading a work order to checking the finished lenses.","こんにちは、イリスです。AFTERIMAGEへようこそ！ここは、FE-100を参考にした眼鏡レンズの加工シミュレーターです。作業指示書を読むところから、仕上がったレンズの検査まで練習できます。"],
    nameLabel:['你的名字','Your name','お名前'],nameConfirm:["保存并继续","Save and continue","保存して進む"],
    nameLater:['返回主页','Return to main menu','メインメニューに戻る'],
    nameInvalid:['请输入 1–60 个字符的名字。','Please enter a name between 1 and 60 characters.','1～60文字で名前を入力してください。'],
    nameFailed:["名字没能保存，请再试一次。已创建的存档还在。","Your name could not be saved. Please try again. The save you created is still available.","名前を保存できませんでした。もう一度お試しください。作成したセーブデータは残っています。"],
    greeting:["好的，{name}。先看看实际配镜加工的基本流程，我们也会按这个顺序来练习：","All right, {name}. Let’s go through the main stages of preparing and edging spectacle lenses. We’ll follow the same order here:","{name}さんですね。よろしくお願いします。まず、実際のレンズ加工がどんな順序で進むのか、一緒に見てみましょう。ここでも、この流れに沿って練習していきます。"],
    invitation:["你好，我是伊莉丝。欢迎来到 AFTERIMAGE！这是一套以 FE-100 为参考的眼镜片磨边模拟器。先看看实际配镜加工的基本流程，我们也会按这个顺序来练习：","Hi, I’m Iris. Welcome to AFTERIMAGE, a spectacle lens edging simulator based on the FE-100. Here are the main steps of preparing and edging lenses. We’ll follow the same sequence here:","こんにちは、イリスです。AFTERIMAGEへようこそ！ここでは、FE-100を参考にした眼鏡レンズ加工シミュレーターで練習できます。まずは実際の作業の流れを見てみましょう。"],
    inviteTitle:["从工单到成品","From work order to finished lenses","指示書の確認から仕上がりまで"],
    overviewOrder:["读工单与备料：核对左右眼的度数、瞳距和高度要求，准备对应的镜片与镜框。","Read the order and prepare: check each eye’s prescription, PD and fitting height, then select the lenses and frame.","指示書の確認と準備：左右の度数、PD、高さの指定を確認し、対応するレンズとフレームを用意します。"],
    overviewTrace:["描形与读入：选择镜框、衬片或模板，按要求装好并描形，再把轮廓读入加工机。","Trace and load: select and mount the frame, dummy lens or pattern, trace it, then load the outline into the edger.","トレースと読み込み：フレーム、ダミーレンズ、型板から対象を選んで取り付け、輪郭を測って加工機に読み込みます。"],
    overviewBlock:["定位制块：按工单设置瞳距和高度，核对镜片标记，再固定定位杯。","Set the layout and block: enter the PD and height from the order, check the lens markings and attach the blocking cup.","レイアウトとカップ取り付け：指示書に合わせてPDと高さを設定し、レンズの印を確認してカップを取り付けます。"],
    overviewMount:["装片与核对：停机后开罩装片并夹紧，核对眼别、材料和加工模式，再关罩。","Mount and check: with the machine stopped, open the cover and clamp the lens. Check the eye, material and processing mode, then close the cover.","取り付けと確認：停止を確認してカバーを開け、レンズを取り付けてクランプします。左右、素材、加工モードを確認し、カバーを閉じます。"],
    overviewProcess:["磨边加工：启动机器，按设备提示完成加工，等磨轮停稳后再取片。","Edge the lens: start the machine and follow its prompts. Wait for the wheels to stop before removing the lens.","レンズ加工：加工を開始し、装置の案内に従います。砥石が完全に止まってからレンズを取り外します。"],
    overviewInspect:["检查与完成：检查尺寸、定位和边缘，需要时修正；完成另一眼后，一起查看本轮结果。","Inspect and finish: check the size, layout and edge, and correct any problems. Complete the other lens, then review the practice results.","検査と仕上げ：サイズ、レイアウト、縁の仕上がりを確認し、必要なら修正します。反対側も仕上げたら、今回の練習結果を振り返りましょう。"],
    inviteChoice:["要不要我陪你走一遍？我们先从读工单开始，一步一步来。想自己试试也可以，分步引导和知识库随时都能打开。","Would you like me to walk you through it? We’ll start with the work order and take it one step at a time. If you’d rather try on your own, you can open the guide or learning library whenever you need them.","よければ、一緒に進めてみませんか？まずは指示書を読むところから、ひとつずつ確認していきましょう。ご自分で試してみたい場合も、ガイドや学習資料はいつでも開けますよ。"],
    independent:["独立练习中，我会告诉你在哪里操作、步骤怎么走，具体参数需要你根据工单自己判断。提交检查后才能看到评价，教材随时可以查阅。","In independent practice, I can show you the controls and explain the steps. You’ll choose the settings yourself using the work order. Feedback is available after you submit your work, and you can consult the learning library at any time.","自主練習では、操作する場所と手順をご案内します。設定値は作業指示書を見て、ご自分で判断してくださいね。評価は提出後に確認できます。学習資料はいつでも読めますよ。"],
    explore:["自由探索不计分，也不限时。你可以按自己的想法试试，需要帮助时再打开引导，我会从你当前这一步接着说明。","Free exploration has no scores or time limits. Try things at your own pace. Whenever you open the guide, I’ll help you with the step you’re on.","自由探索には採点も時間制限もありません。ご自分のペースで試してみてください。ガイドを開けば、そのときの手順からお手伝いしますね。"],
    enable:['开始引导','Start guidance','ガイドを始める'],off:['直接开始','Start on my own','自分で始める'],
    guide:['分步引导','Step-by-step guide','手順ガイド'],pause:['暂停引导','Pause guidance','ガイドを休止'],resume:['继续引导','Resume guidance','ガイドを再開'],
    locate:['前往操作位置','Show the controls','操作場所へ'],manual:["查看相关教材与示范","Read more or watch a demo","教材・実演を見る"],
    acknowledge:["看过工单了，继续","I’ve read the work order","指示書を確認したので進む"],
    orderLink:['查看完整工单','Open work order','作業指示書を開く'],
    return:['返回操作','Return to controls','操作に戻る'],
    details:['展开说明','Show details','説明を開く'],minimize:['收起说明','Collapse details','説明を折りたたむ'],
    unsaved:["引导设置还未保存。可到用户存档总览中保存进度。","Your guide settings have not been saved yet. Save your progress from the user save overview.","ガイドの設定はまだ保存されていません。「ユーザーデータの概要」から進捗を保存できます。"],
    saved:["引导设置已保存。","Guide settings saved.","ガイドの設定を保存しました。"],
    context:["当前眼别","Selected eye","対象の眼"],
    watch:['看看示范','Watch a demonstration','実演を見る'],tryDemo:['在示例里试试','Try the example','例題で試す'],demoReturn:['返回我的工单','Return to my work order','自分の指示書に戻る'],
    checked:['我已核对，继续','I’ve checked; continue','確認したので進む'],feedback:['刚才的操作反馈','Feedback from your last action','直前の操作へのメッセージ'],
    demo:['跟着示范看一遍','Let’s watch the example','実演を見てみましょう'],
    demoText:['我们先在专用示例里看一遍。你的工单已暂时放好；看完后，我们回到刚才那一步。','We’ll use a separate example. Your work order is waiting for you; when we finish, we’ll pick up where you left off.','専用の例題で見てみましょう。作業中の指示書はそのまま残しています。終わったら、元の続きに戻りましょう。'],
    demoPracticeText:["现在可以在这个示例里自己试试了。操作后点“检查结果”，看看效果；准备好继续自己的练习时，再点“返回我的工单”。","You can try the example yourself now. Use Check results to see how it went, then return to your own work order when you’re ready.","今度は、この例題で実際に操作してみましょう。「結果を確認」で確かめたら、「自分の指示書に戻る」から元の練習を続けられます。"],
    'trace-setup':['选择描形对象','Choose what to trace','トレース対象を選ぶ'],
    'trace-setupText':['先看手里的对象：镜框、衬片，还是模板？在“轮廓来源”选好，再核对夹持方式和安装眼别。选好后告诉我，我们再安装。','First, identify what you have: a frame, dummy lens or pattern. Choose the outline source, then check the mounting method and eye. Once you’ve checked those, we’ll mount it.','手元にあるのはフレーム、ダミーレンズ、型板のどれでしょうか。輪郭の取得元を選び、固定方法と左右を確認してください。確認できたら、取り付けに進みましょう。'],
    'trace-install':['安装描形对象','Mount the tracing object','トレース対象を取り付ける'],
    'trace-installText':["设置核对过了，那就点“安装并定位描形对象”，看看对象怎样固定到描形器上。等安装完成后，我们再按描形键。","Once you’ve checked the setup, select Mount and position tracing object and watch how it is secured in the tracer. Wait until it is in place before pressing a tracing key.","設定を確認したら、トレース対象を取り付けるボタンを選びましょう。どのように固定されるか見てみてください。取り付けが終わってから、トレースキーを押します。"],
    'trace-positioning':['正在安装定位','Mounting and positioning','取り付け・位置合わせ中'],
    'trace-positioningText':['对象正在安装定位，先看一看固定的过程。等它就位后，我们再选眼别描形。','The object is being mounted and positioned. Watch how it is secured; once it is ready, we’ll choose the eye and start tracing.','対象を取り付けて位置を合わせています。固定の様子を見て、準備ができたら左右を選んでトレースしましょう。'],
    'trace-removing':['正在取出对象','Removing the object','対象を取り外し中'],
    'trace-removingText':['正在取出描形对象。等测针收回、对象取出后，再安装下一件。','The tracing object is being removed. Wait for the stylus to retract and the object to be removed before mounting the next one.','トレース対象を取り外しています。測定子が戻り、対象の取り外しが終わってから、次のものを取り付けましょう。'],
    'trace-run':['选择眼别并描形','Choose the eye and trace','左右を選んでトレース'],
    'trace-runText':['对象装好了。现在按对应的描形键：普通镜框可选单眼或双眼；模板用同侧键，衬片用反侧键，高弯框只描已夹持的一眼。','The object is mounted. Use the appropriate tracing key: either or both eyes for a standard frame, the same-side key for a pattern, and the opposite-side key for a dummy lens. Trace only the mounted side of a high-wrap frame.','取り付けができました。通常のフレームは片眼または両眼、型板は同じ側、ダミーレンズは反対側のキーを使います。ハイカーブフレームは固定した側だけをトレースしてください。'],
    'trace-support':['先扶稳镜框','Support the frame first','フレームを支える'],
    'trace-supportText':["这个镜框只夹住了一侧。先用手扶控制扶稳另一侧镜腿，让待测侧保持水平，再开始描形。","This frame is clamped on one side only. Use the hand-support control to support the other temple and keep the side being traced level. Then we can begin tracing.","このフレームは片側だけを固定しています。手で支えるための操作を使って反対側のテンプルを支え、測定する側を水平に保ちましょう。それからトレースを始めます。"],
    'trace-place':['把测针放入框槽','Place the stylus in the groove','測定子を溝に入れる'],
    'trace-placeText':['测针已经到起点了。现在按“手动放针”，把测针放进框槽；放好后还需要按双眼描形键继续。','The stylus is at the starting point. Use the manual placement control to put it in the frame groove. Then use the both-eye tracing key to continue.','測定子が開始位置に来ました。手動セットの操作でフレーム溝に入れましょう。そのあと、両眼トレースキーで続けます。'],
    'trace-resume':['继续描形','Continue tracing','トレースを続ける'],
    'trace-resumeText':['测针放好了。按双眼描形键，继续当前眼的描形。','The stylus is in place. Press the both-eye tracing key to continue tracing this eye.','測定子をセットできました。両眼トレースキーで、今の側のトレースを続けましょう。'],
    'trace-remove':['取下描形对象','Remove the tracing object','トレース対象を外す'],
    'trace-removeText':['先取下当前描形对象，再按新选择重新安装。已经读入加工机的轮廓不会因此被替换。','Remove the current object before mounting the newly selected one. This does not replace the outline already loaded into the edger.','今の対象を外してから、選び直した対象を取り付けましょう。加工機に読み込んだ輪郭が、この操作で置き換わることはありません。'],
    'layout-check':['对照工单设置面板','Set the panel from the order','指示書に合わせて設定する'],
    'layout-checkText':['轮廓已经读进来了。对照工单，核对面板上当前眼的瞳距、高度数值与基准、材料和加工方式。确认好了，我们再去制块。','The outline is loaded. Check this eye’s PD, height value and reference, material and processing mode on the panel against the work order. Once those are checked, we’ll move to blocking.','輪郭を読み込めました。指示書と照らし合わせて、今の側のPD、高さの数値と基準、素材、加工方法をパネルで確認しましょう。確認できたら、カップ取り付けに進みます。'],
    'mark-check':['核对制块位置和方向','Check the blocking position and direction','カップの位置と向きを確認する'],
    'mark-checkText':['再看制块工位：定位方式、镜片标记、偏移、杯型和方向，都核对好了吗？先检查这些，再按工位上的“确认定位与制块”固定杯位。','Now check the blocking station. Are the layout method, lens markings, offsets, cup type and orientation right? Check those first, then use Confirm positioning and blocking to set the cup position.','次はカップ取り付けの作業台です。位置決め方式、レンズの印、偏心量、カップの種類と向きを確認できましたか？確認してから、作業台のボタンで取り付け位置を確定しましょう。'],
    'block-commit':['确认定位与制块','Confirm the blocking','カップ取り付けを確定する'],
    'block-commitText':["准备好了就按“确认定位与制块”。这样会记录这片镜片的定位杯位置；之后即使修改面板数值，已经贴好的定位杯也不会移动。","When you’re ready, select Confirm positioning and blocking. This records the cup position for this lens. Changing the panel values later won’t move a cup that is already attached.","準備ができたら、位置合わせとカップ取り付けを確定しましょう。このレンズのカップ位置が記録されます。あとからパネルの数値を変えても、貼り付けたカップは動きません。"],
    release:['先张开夹具','Open the chuck first','チャックを開く'],
    releaseText:['夹具现在是合拢的，里面没有镜片。先按 CHUCK 张开，再装片。','The chuck is closed with no lens inside. Press CHUCK to open it before mounting the lens.','レンズが入っていない状態でチャックが閉じています。CHUCKで開いてから、レンズを入れましょう。'],
    'other-open':['打开隔音罩','Open the cover','防音カバーを開く'],'other-openText':['这片已经检查过了。机器停稳后，先打开隔音罩，我们再取片。','This lens has been reviewed. With the machine stopped, open the cover so we can remove it.','このレンズは確認できました。装置が止まったら、防音カバーを開けて取り出す準備をしましょう。'],
    'other-release':['扶稳并松夹','Support and release the lens','支えてクランプを解除する'],'other-releaseText':["先扶稳镜片，再按 CHUCK 松夹。松夹后还需要把镜片取出来。","Support the lens, then press CHUCK to release it. Once the chuck is open, you can take the lens out.","レンズを支えてから、CHUCKでクランプを解除しましょう。そのあとでレンズを取り出します。"],
    'other-remove':['取出镜片','Remove the lens','レンズを取り出す'],'other-removeText':['已经松夹了。现在取出镜片，再切换到另一眼。','The chuck is released. Remove the lens before switching to the other eye.','クランプを解除できました。レンズを取り出してから、反対側に切り替えましょう。'],
    'other-eye':['切换到另一眼','Select the other eye','反対側を選ぶ'],'other-eyeText':['镜片取出来了。按 R/L 切换到另一眼，我们再核对那一眼的轮廓和定位。','The lens is out. Use R/L to select the other eye, then we’ll check its outline and layout.','レンズを取り出せました。R/Lで反対側を選び、その側の輪郭と位置決めを確認しましょう。'],
    order:['先看工单','Read the work order','作業指示書の確認'],trace:['取得轮廓','Acquire the outline','輪郭の取得'],scanning:['正在描形','Tracing in progress','トレース中'],load:['读入轮廓','Load the outline','輪郭の読み込み'],
    block:['定位与制块','Layout and blocking','レイアウトとカップ取り付け'],open:['打开隔音罩','Open the cover','防音カバーを開く'],mount:["装入镜片","Mount the lens","レンズを取り付ける"],clamp:['夹紧工件','Clamp the lens','レンズをクランプ'],cover:['关闭隔音罩','Close the cover','防音カバーを閉じる'],start:['核对并启动','Check and start','確認して加工開始'],
    processing:['加工进行中','Processing','加工中'],confirm:["查看设备提示","Check the device prompt","装置の表示を確認"],stopped:['加工已暂停','Processing paused','加工一時停止'],timeout:["检查停机原因","Check why the machine stopped","停止原因を確認"],
    review:["检查本眼镜片","Inspect this lens","このレンズを確認"],other:['继续另一眼','Continue with the other eye','反対側のレンズへ'],settlement:['本轮结果','Practice results','今回の練習結果'],
    orderText:["我们先看看工单。分别核对左右眼的度数、单眼瞳距和高度基准，再看材料、镜框和加工要求。先弄清这些要求，稍后设置机器时再逐项对照；接下来先去描形。","Let’s look at the work order first. Check the prescription, monocular PD and height reference for each eye, then the material, frame and processing requirements. Keep these requirements in mind when we set up the machine later. Our next step is tracing.","まず作業指示書を見ましょう。左右それぞれの度数、単眼PD、高さの基準を確かめてから、素材やフレーム、加工の指定を確認します。あとで装置を設定するときに、ひとつずつ照らし合わせましょう。次はトレースに進みます。"],
    traceText:["接下来描形。选好镜框、衬片或模板，装好后选择要描形的眼别。这里采集的是轮廓，不会测出配镜瞳距或镜片度数。如果是高弯框，或需要特殊装夹，先看看对应的安装说明。","Next, trace the outline. Select a frame, dummy lens or pattern, mount it, then choose which eye to trace. This captures the shape, not the fitting PD or lens power. For high-wrap frames or special mounting, check the relevant instructions first.","次はトレースです。フレーム、ダミーレンズ、型板から対象を選んで取り付け、トレースする側を選びましょう。ここで測るのは輪郭だけで、装用PDやレンズ度数は測定しません。ハイカーブフレームなど、取り付け方が特殊なものは、先に説明を確認してくださいね。"],
    scanningText:["正在描形，稍等一下。如果提示需要手扶镜框或放入测针，就按提示操作。需要中断时，按“停止描形”；完成后才能读入轮廓数据。","Tracing is under way. If you’re prompted to support the frame or position the stylus, follow the instructions. Use Stop tracing if you need to interrupt it. You can load the outline data once tracing is complete.","トレース中です。フレームを手で支えたり、測定子をセットしたりするよう表示されたら、その案内に従ってください。中断するときは「トレース停止」を使います。輪郭データは、トレースが終わってから読み込めます。"],
    loadText:["轮廓描好了。先按加工面板上的 DATA SET 读取轮廓，确认左右眼，再按工单核对瞳距和高度。接下来还有 02 定位制块，我们还没到磨边这一步。","The outline is ready. Press DATA SET on the edger to load it, check which eye is selected, then check the PD and height against the work order. We still need to complete 02 Blocking before we start edging.","輪郭が取れました。まず加工機の DATA SET で読み込み、左右の選択と、指示書のPD・高さを確認しましょう。そのあとに 02 軸打ちが待っています。玉摺りを始めるのは、それが済んでからです。"],
    blockText:["接下来核对定位设置，再制块。按工单检查瞳距、高度基准、材料、镜框和加工模式，然后核对这片镜片的标记、杯型和方向。改动面板参数不会移动已经贴好的定位杯，这两处都要检查。","Next, check the layout settings and block the lens. Compare the PD, height reference, material, frame and processing mode with the work order, then check the lens markings, cup type and orientation. Changing a panel setting won’t move a cup that is already attached, so check both.","次はレイアウトの設定とカップ取り付けです。指示書に合わせてPD、高さの基準、素材、フレーム、加工モードを確かめ、レンズの印とカップの種類・向きも確認しましょう。パネルの設定を変えても、貼り付けたカップは動きません。両方の確認が必要です。"],
    openText:["先确认机器已经停稳，再打开隔音罩，准备装片。","Make sure the machine has stopped, then open the cover to mount the lens.","装置が完全に停止したことを確かめてから、防音カバーを開けてレンズを入れる準備をしましょう。"],
    mountText:["现在可以装片了。先核对镜片、定位杯方向和夹具。需要用半眼夹具时，要先换好实际附件；屏幕上的提示不代表夹具已经换好了。","You can mount the lens now. First, check the lens, cup orientation and fixture. If a half-eye fixture is needed, fit the correct attachments first. A message on the screen doesn’t mean the fixture has been changed.","レンズを取り付けましょう。その前に、レンズとカップの向き、治具を確認してください。ハーフアイ用の治具が必要な場合は、先に実際の部品を交換します。画面に案内が出ても、治具が自動で替わるわけではありません。"],
    clampText:["镜片装进去了，还需要夹紧。请按 CHUCK，然后确认夹紧状态。","The lens is in place. Press CHUCK to clamp it, then check that it is clamped.","レンズが入りましたね。次は CHUCK を押してクランプし、きちんと固定されたか確認しましょう。"],
    coverText:["已经夹紧了。把隔音罩关好，我们再做启动前的最后核对。","The lens is clamped. Close the cover, then we’ll make one last check before starting.","クランプできました。防音カバーを閉じて、加工前の最終確認をしましょう。"],
    startText:["启动前再核对一次：左右眼、定位设置和加工方式，都符合工单要求吗？确认后按 START。机器没有报警，也不代表设置一定符合这张工单。","Before you press START, check the selected eye, layout settings and processing mode against the work order once more. A setting can be accepted by the machine and still be wrong for this order.","START を押す前に、左右の選択、レイアウト、加工モードが指示書と合っているか、もう一度確かめましょう。装置に警告が出なくても、指示書に合った設定とは限りません。"],
    processingText:["开始加工了，机器会沿用按下 START 时的设置。你可以先观察它的动作，需要暂停时按 STOP。也可以加快动画，计算结果不会因此改变。","Processing has started with the settings in place when you pressed START. Take a moment to watch the machine. Press STOP if you need to pause; speeding up the animation won’t change the calculated result.","START を押したときの設定で加工が始まりました。ここからは装置の動きを見てみましょう。止めたいときは STOP を押してください。アニメーションを速くしても、計算結果は変わりません。"],
    confirmText:["机器正在等你确认。先读一读屏幕提示，按要求检查截面或夹具，确认合适后再继续。跳过动画不能代替这一步。","The machine needs your confirmation. Read the screen message and check the section or fixture as instructed before continuing. Skipping the animation won’t skip this check.","装置が確認を待っています。画面の案内を読み、必要な断面や治具の確認を済ませてから続けましょう。アニメーションをスキップしても、この確認は必要です。"],
    stoppedText:["加工暂停了。先核对工件和当前状态，确认可以继续后，再按 START。已经磨掉的材料不会因为暂停而恢复。","Processing is paused. Check the lens and the machine’s current state before pressing START to continue. Pausing does not restore material that has already been removed.","加工が一時停止しています。レンズと装置の状態を確かめ、続けてよければ START を押しましょう。一時停止しても、削った部分は元に戻りません。"],
    timeoutText:["这次是砂轮堵塞超时，不能直接按 START 继续。先按维护说明结束试加工、取出镜片，再修整砂轮，之后用新毛坯复核。我们先把停机原因处理好。","The machine stopped because of a wheel-clogging timeout. START won’t resume this run. Follow the maintenance instructions to end the trial, remove the lens and dress the wheel, then check again with a new blank.","今回は砥石の目詰まりによるタイムアウトです。START では再開できません。保守手順に従って試加工を終了し、レンズを取り出して砥石を修整してから、新しい生地レンズで再確認しましょう。"],
    reviewText:["这片镜片加工结束了。打开检查结果，看看哪些项目通过了、哪些需要修正，还有哪些必须检查实物才能判断。加工结束不代表整副眼镜已经合格，我们还要把这些逐项核对。","This lens has finished processing. Open the inspection results to see what passed, what needs correcting and what still needs a physical check. Finishing the cycle doesn’t mean the whole pair of glasses meets the requirements.","このレンズの加工が終わりました。検査結果を開いて、合格した項目、修正が必要な項目、実物で確かめる項目を見てみましょう。加工が終わっただけでは、眼鏡全体が合格とはいえません。一つずつ確認していきましょう。"],
    otherText:["这片镜片检查过了。确认机器停稳后，打开隔音罩、松夹并取片，再用 R/L 切换到另一眼。另一眼的轮廓、定位和制块也要分别核对。","You’ve reviewed this lens. Make sure the machine has stopped, then open the cover, release the chuck and remove the lens. Use R/L to select the other eye, and check its outline, layout and blocking separately.","このレンズの確認は済みました。装置が停止していることを確かめ、カバーを開いてクランプを解除し、レンズを取り出しましょう。R/L で反対側に切り替えたら、そちらの輪郭、レイアウト、カップ取り付けも個別に確認してくださいね。"],
    settlementText:["两片镜片都加工过了，我们来看看这一轮的结果。独立练习要先提交检查，才能看到评价；其他模式可以直接查看。先弄清哪些地方需要改进，再决定是修正，还是开始下一张工单。","Both lenses have been processed. Let’s review this practice. In independent practice, submit your work first to see the feedback; in the other modes, you can view the results now. Check what needs attention before deciding whether to make corrections or start another work order.","両方のレンズを加工できましたね。今回の結果を見てみましょう。自主練習では提出後に評価が表示されます。他のモードでは、そのまま結果を確認できます。改善点を確かめてから、修正するか、次の指示書へ進むかを決めましょう。"]
  };
  const destinations={order:['workOrder','order'],trace:['tracing','trace'],scanning:['tracing','trace'],load:['tracing','load'],block:['blocking','block'],open:['safety','cover'],mount:['halfeye','mount'],clamp:['safety','chuck'],cover:['safety','cover'],start:['workflow','start'],processing:['workflow','machine'],confirm:['sections','machine'],stopped:['errors','machine'],timeout:['wheelDressing','machine'],review:['results','review'],other:['workflow','eye'],settlement:['results','settlement']};
  destinations.release=['safety','chuck'];
  const demonstrations={trace:'trace-load',scanning:'trace-load',load:'trace-load',block:'blocking-centers',
    open:'cover-safety',release:'cover-safety',mount:'cover-safety',clamp:'cover-safety',cover:'cover-safety',other:'cover-safety',confirm:'gui-confirm'};
  function select(context,preference,reading={}){
    const c=context,next=c.procedure,f=next.flow;
    // Device gates are resolved once, in practice.procedure. These are reading
    // choices only; neither an acknowledgement nor a demo completes an operation.
    const live=['processing','confirm','stopped','timeout','scanning'].includes(next.id);
    const id=c.complete||c.readyForReview?'settlement':live?next.id:!preference.orderRead?'order':next.id==='review'&&c.reviewed?'other':next.id;
    let [topic,target]=destinations[id],cue=id,ack=id==='order'?'order':null;
    if(id==='trace'||id==='scanning'){
      cue=id==='trace'&&c.traceSelectionChanged?'trace-remove':next.action;
      if(cue==='trace-setup'){
        cue=reading.trace?'trace-install':'trace-setup';ack=reading.trace?null:'trace';
      }
      target=cue==='scanning'?'trace':cue;
    }
    if(id==='block'){
      cue=!reading.layout?'layout-check':!reading.mark?'mark-check':'block-commit';
      target=cue;ack=!reading.layout?'layout':!reading.mark?'mark':null;
      if(cue==='layout-check')topic='pd';
    }
    if(id==='other'){
      cue=c.coverClosed?'other-open':c.clamped?'other-release':f.mounted?'other-remove':'other-eye';
      target=({ 'other-open':'cover','other-release':'chuck','other-remove':'mount','other-eye':'eye'})[cue];
    }
    if(id==='confirm'&&c.screen==='HALF_EYE')topic='halfeye';
    const panel=cue==='layout-check'&&['pd','height','blocking','materials','processModes','size','memory','soft','frameChanging','parameters'].includes(c.panelReference?.topic);
    if(panel)topic=c.panelReference.topic;
    return Object.freeze({id,cue,ack,topic,target,eye:c.eye,mode:c.mode,
      demo:panel?c.panelReference.demo:cue==='layout-check'?'mono-pd':topic==='halfeye'&&id==='confirm'?null:demonstrations[id]||null});
  }
  LAB.stepGuide=Object.freeze({words,select,ids:Object.freeze(Object.keys(destinations))});
})();

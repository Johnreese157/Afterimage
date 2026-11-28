Afterimage 1.0.0
Windows x64 | V | 2026

简体中文 / English / 日本語

======================================================================
简体中文
======================================================================

1. 关于 Afterimage

Afterimage 将虚构的镜片加工、光学实验和花园互动整合在同一个桌面窗口中
，提供中文、英文、日文界面及三种主题。全部内容仅供娱乐、叙事及软件内体验，不具备
可供现实使用的模拟准确性、操作指导、医学应用或专业参考价值。完整免责声明见本节第
9 项，并可在软件“04 设置 → 免责声明”查阅。

2. 运行要求与启动

需要 Windows x64 环境及已安装的 Microsoft Edge WebView2 Runtime。
WebView2 Runtime 不随本包提供。程序、音乐和实验资源可离线使用。

将压缩包解压到本地文件夹，再双击 Afterimage.exe。首次正常启动时会自动
创建本地存储目录，无需手动建立 savedat 文件夹。

首次使用需要阅读免责声明，主动勾选并点击“确认并继续”。确认记录保存成功后，
后续启动不会重复提示同一版本。保存失败时可重试，或明确选择仅本次会话继续；
下次启动可能需要重新确认。新用户默认采用黑色主题，已有主题选择会保留。

文件说明：
  Afterimage.exe           主程序
  README.txt               本说明
  LICENSE.txt              原创软件的 MIT 许可证
  THIRD_PARTY_NOTICES.txt   第三方署名与授权资料

3. 主菜单

  01 模拟练习     镜片加工练习、工单和参数实验
  02 光学实验室   眼球、镜片与成像实验，包含三维视图
  03 花园         伊莉丝·林登的温室与互动故事
  04 设置         显示、声音、语言与存档管理
  05 致谢         音乐与创作者信息
  06 退出         结束当前会话

4. 开始使用与保存

可先在“设置”中选择语言、主题、窗口显示方式和声音偏好，确认更改后保存。
取消设置更改会恢复本次打开设置前的偏好。

进入“模拟练习”，建立练习存档或载入已有存档，再选择工单与模式。
练习记录与花园进度由用户存档保存；更改后请使用软件内的保存操作，并留意
离开或关闭时的未保存提示。普通保存更新当前存档，另存为会建立独立存档。
存档管理还提供练习 JSON 的导入与导出；导入后请确认内容并保存，导出后
请确认文件已写出。

光学实验室的实验内容需要通过其导出功能保留，并可用导入功能重新载入；
实验没有自动存档功能。系统设置记忆与用户存档相互独立。

5. 存储、备份与迁移

设置和用户存档保存在当前 Windows 用户的以下目录：

  %LOCALAPPDATA%\AFTERIMAGE\savedat

首次启动后，可将此路径粘贴到文件资源管理器地址栏打开。数据保存在本机，
不会随着复制 EXE 自动搬到另一台电脑。

备份时先正常关闭 Afterimage，再复制整个 savedat 文件夹。恢复到新设备时，
先启动软件一次并关闭；备份目标设备已有的 savedat，再用备份副本替换该
目录。请勿在程序运行时覆盖数据。光学实验室导出的实验文件需另外备份。

6. 更新与移除

更新前备份存档，关闭软件后再替换 EXE，并遵循新版本附带的更新说明。
移动或替换 EXE 不会改变上述存储位置。仅删除 EXE 不会删除设置和存档；
若要同时清除这些数据，请先备份，再删除上述 savedat 目录。

7. 常见问题

无法启动：确认已解压程序，且电脑已安装 Microsoft Edge WebView2 Runtime。
没有音乐：检查 Windows 输出设备、系统音量，以及设置中音乐的音量、静音
          和播放/暂停状态；可在播放器中点击播放。
保存失败：查看错误提示，检查可用磁盘空间与目录写入权限；不要把失败提示
          当作保存成功，也不要直接删除原存档。
安全提示：本版本未做数字签名；遇到系统安全提示时，请先核对文件来源。

8. 授权与反馈

Copyright (c) 2026 V
原创软件及文档采用 MIT 许可证，完整条款见 LICENSE.txt。第三方组件和音乐
继续适用各自的许可；音乐署名资料见 THIRD_PARTY_NOTICES.txt 和主菜单“致谢”。

反馈问题时，请提供软件版本、Windows 版本、复现步骤和错误提示；显示问题
可附窗口大小、系统缩放比例与截图。提交前请遮盖姓名和个人文件路径等信息。

9. 免责声明

AFTERIMAGE 是独立制作的虚构互动软件，仅供娱乐、叙事及软件内体验。本声
明适用于本软件及其随附文档的全部内容，包括模拟练习、光学实验室、花园、说明文字、
操作流程、模型、参数、数值、图像、动画、评分、剧情以及导入导出结果。

本软件不具备可供现实使用的模拟准确性、操作指导或专业参考价值。任何看似真实的设备
、医学或科学术语、计算与演示，都只描述软件内部设定和行为，不代表现实情况或经过验
证的精度、安全性与有效性。“模拟”“实验”“教学”“练习”等用语不构成相关能力承
诺。

本软件不提供医疗建议、诊断、治疗、处方、验光配镜方案、视力评估或健康服务，也并非
为医疗器械用途设计或验证，不能替代医生、验光师或其他具备资质专业人员的判断。请勿
将任何内容作为医疗或健康决定的依据。

本软件不提供真实设备操作、维修、校准、加工、检验或安全培训。软件中的流程、可用操
作、结果、提示与限制不能用于指导或验证现实操作，也不能证明使用者具备任何资质，或
真实设备、产品、服务符合任何标准。

请勿将软件中的文字、数值、图像、评分或导出文件当作现实测量、技术规格、行业规范、
科研结论或专业意见。现实操作、医学与其他专业事项，应以适用法律、正式标准、设备厂
商文件和具备资质专业人员的意见为依据。

本软件及其内容按“现状”和“可用状态”提供。在适用法律允许的最大范围内，作者 V
及贡献者不就准确性、完整性、可靠性、安全性或特定用途适用性作任何保证，亦不对因使
用、无法使用或依赖本软件内容而导致的损失或损害承担责任。本声明不排除或限制适用法
律规定不得排除或限制的责任，也不影响法定权利。

本声明用于说明用途、内容局限与责任边界，不改变源代码的 MIT
许可授权，也不替代第三方组件及音乐各自适用的许可。

======================================================================
English
======================================================================

1. About Afterimage

Afterimage brings fictional lens-processing, optical experiments and Garden
interactions into one desktop window, with Chinese, English and Japanese
interfaces and three themes. All content is solely for entertainment,
storytelling and experiences within the software. It provides no simulation
accuracy, operational guidance, medical applicability or professional
reference value suitable for real-world use. Read the full disclaimer in
section 9 below or in the software under 04 Settings > Disclaimer.

2. Requirements and launch

A Windows x64 environment with Microsoft Edge WebView2 Runtime installed is
required. WebView2 Runtime is not included. The application, music and experiment
resources work offline.

Extract the ZIP to a local folder, then double-click Afterimage.exe. The local
storage directory is created automatically on the first successful launch; you
do not need to create a savedat folder manually.

On first use, read the disclaimer, select the acknowledgement checkbox and
choose Confirm and continue. Once saved, the same version is not shown again
on normal launches. If saving fails, retry or explicitly continue for this
session only; acknowledgement may be required next time. New users start with
the black theme; existing theme preferences are preserved.

Files:
  Afterimage.exe           Application
  README.txt               This guide
  LICENSE.txt              MIT licence for the original software
  THIRD_PARTY_NOTICES.txt   Third-party attribution and licensing information

3. Main menu

  01 Simulations   Lens-processing practice, work orders and experiments
  02 Optical Lab   Eye, lens and imaging experiments, including a 3D view
  03 Garden        Iris Linden's greenhouse and interactive story
  04 Settings      Display, audio, language and save management
  05 Credit        Music and creator information
  06 Exit          End the current session

4. Getting started and saving

In Settings, choose your language, theme, window display options and audio
preferences, then confirm the changes to save them. Cancelling changes restores
the preferences that were active when you opened Settings.

Open Simulations, create a practice save or load an existing one, then choose
a work order and mode. User saves contain practice records and Garden progress.
Use the application's save controls after making changes, and pay attention to
unsaved-change prompts when leaving or closing. Save updates the current save;
Save As creates a separate save.
Save management also supports practice JSON import and export. After importing,
check the loaded content and save it; after exporting, check that the file exists.

Optical Lab experiments must be exported to keep them and can be imported again
later; experiments are not automatically saved. System preferences and user
saves are independent.

5. Storage, backup and transfer

Settings and user saves are stored under the current Windows account at:

  %LOCALAPPDATA%\AFTERIMAGE\savedat

After the first launch, paste this path into the File Explorer address bar to
open it. Data is stored locally; copying the EXE to another computer does not
transfer your data.

To back up, close Afterimage normally and copy the entire savedat folder. To
restore on another device, launch the application once and close it. Back up
the destination's existing savedat folder, then replace it with your backup.
Do not overwrite data while the application is running. Back up exported
Optical Lab experiment files separately.

6. Updating and removal

Back up your saves before updating. Close the application before replacing the
EXE, and follow any update instructions supplied with the new version. Moving
or replacing the EXE does not change the storage location above. Deleting only
the EXE keeps your settings and saves. To remove those as well, back them up
first, then delete the savedat directory above.

7. Common issues

Cannot launch: Check that the application is extracted and Microsoft Edge
              WebView2 Runtime is installed.
No music: Check the Windows output device and volume, plus the music volume,
          mute and play/pause controls in Settings. Try the player's Play button.
Save failed: Read the error message and check free disk space and folder write
             permissions. Do not treat a failed save as successful or delete
             the original save files to dismiss the error.
Security prompt: This version is not digitally signed. Verify the file's source
                 if Windows displays a security prompt.

8. Licence and feedback

Copyright (c) 2026 V
The original software and documentation use the MIT License; see LICENSE.txt
for the full terms. Third-party components and music retain their own licences.
Music attribution is provided in THIRD_PARTY_NOTICES.txt and the main menu's
Credit screen.

When reporting an issue, include the application version, Windows version,
steps to reproduce it and any error message. For display issues, include the
window size, Windows scaling and a screenshot if helpful. Redact names and
personal file paths before sharing.

9. Disclaimer

AFTERIMAGE is an independently created fictional interactive work intended
solely for entertainment, storytelling and experiences within the software.
This notice applies to all content in the software and its accompanying
documentation, including Simulations, Optical Lab, Garden, explanatory text,
procedures, models, parameters, numerical values, images, animations, scores,
narrative content and imported or exported results.

The software provides no simulation accuracy, operational guidance or
professional reference value suitable for real-world use. Apparently realistic
equipment, medical or scientific terminology, calculations and demonstrations
describe only the software's internal settings and behaviour. They do not
establish real-world conditions or validated accuracy, safety or
effectiveness. Terms such as simulation, experiment, teaching and practice do
not promise such capabilities.

The software provides no medical advice, diagnosis, treatment, prescriptions,
optometric or dispensing plans, vision assessments or health services. It is
not designed or validated for use as a medical device and cannot replace the
judgement of a doctor, optometrist or other qualified professional. Do not
rely on any content for medical or health decisions.

The software does not provide training for operating, repairing, calibrating,
processing with or inspecting real equipment, or for workplace safety. Its
procedures, available actions, results, prompts and limits cannot guide or
validate real-world operations. They do not establish any user's
qualifications or demonstrate that real equipment, products or services comply
with any standard.

Do not treat text, numerical values, images, scores or exported files as
real-world measurements, technical specifications, industry standards,
research findings or professional advice. Real-world operations, medical
matters and other professional decisions require applicable laws, formal
standards, manufacturers' documentation and advice from appropriately
qualified professionals.

The software and its content are provided as is and as available. To the
maximum extent permitted by applicable law, the author V and contributors make
no warranties concerning accuracy, completeness, reliability, safety or
fitness for a particular purpose, and disclaim liability for loss or damage
arising from use, inability to use or reliance on the software's content.
Nothing in this notice excludes or limits liability that applicable law does
not allow to be excluded or limited, or affects statutory rights.

This notice explains intended use, content limitations and liability
boundaries. It does not change the rights granted under the source code's MIT
licence or replace the respective licences for third-party components and
music.

======================================================================
日本語
======================================================================

1. Afterimage について

Afterimage は、架空のレンズ加工、光学実験、庭園での交流を一つのデスク
トップウィンドウにまとめています。中国語・英語・日本語と3種類のテーマに対応して
います。すべての内容は娯楽、物語およびソフトウェア内での体験のみを目的とし、現実
で利用できるシミュレーション精度、操作指導能力、医学的な適用性、専門的な参考価値
を備えるものではありません。免責事項の全文は、本節の第9項およびソフトウェアの「
04 設定 → 免責事項」で確認できます。

2. 動作条件と起動方法

Windows x64 環境と、インストール済みの Microsoft Edge WebView2 Runtime
が必要です。WebView2 Runtime は同梱していません。アプリ、音楽、実験用の
リソースはオフラインで利用できます。

ZIP をローカルフォルダーに展開してから Afterimage.exe をダブルクリック
してください。初回の正常起動時に保存先が自動作成されるため、savedat
フォルダーを手動で作成する必要はありません。

初回は免責事項を読み、確認のチェックボックスを選択して「確認して続ける」を
押してください。記録の保存後、同じ版への確認は通常の起動時に繰り返しません。
保存できない場合は再試行するか、今回のセッションのみ続行できます。その場合、
次回は再確認が必要になることがあります。初期テーマは黒色です。既存のテーマ
設定は維持されます。

ファイル構成：
  Afterimage.exe           アプリ本体
  README.txt               本書
  LICENSE.txt              オリジナルソフトウェアの MIT ライセンス
  THIRD_PARTY_NOTICES.txt   第三者の著作物のクレジット・ライセンス情報

3. メインメニュー

  01 シミュレーション   レンズ加工の練習、作業指示書、パラメーター実験
  02 光学実験室         眼球・レンズ・結像の実験、3D 表示
  03 庭園               イリス・リンデンの温室と対話型ストーリー
  04 設定               表示・音声・言語・保存データの管理
  05 クレジット         音楽とクリエイターの情報
  06 終了               現在のセッションを終了

4. 使い始め方と保存

「設定」で言語、テーマ、ウィンドウ表示、音声の設定を選び、変更を確定して
保存します。変更を取り消すと、設定画面を開いた時点の設定に戻ります。

「シミュレーション」で練習用の保存データを作成するか、既存の保存データを
読み込み、作業指示書とモードを選択します。練習記録と庭園の進行状況は
ユーザーの保存データに含まれます。変更後はアプリ内の保存操作を行い、
画面を離れるときや終了時に表示される未保存の確認に注意してください。
通常の保存は現在のデータを更新し、別名で保存すると独立したデータを作成します。
保存データの管理では練習用 JSON のインポート・エクスポートも利用できます。
読み込み後は内容を確認して保存し、書き出し後はファイルの作成を確認してください。

光学実験室の実験内容を残すにはエクスポートが必要です。後でインポートして
再び読み込めます。実験内容は自動保存されません。システム設定とユーザーの
保存データは、それぞれ独立しています。

5. 保存先・バックアップ・移行

設定と保存データは、現在の Windows ユーザーの次の場所に保存されます。

  %LOCALAPPDATA%\AFTERIMAGE\savedat

初回起動後、このパスをエクスプローラーのアドレスバーに貼り付けると
保存先を開けます。データは端末内に保存されるため、EXE を別のパソコンに
コピーするだけでは移行されません。

バックアップは Afterimage を正常に終了してから、savedat フォルダー全体を
コピーしてください。別の端末へ復元する場合は、一度アプリを起動して終了し、
移行先にある savedat を先にバックアップしたうえで、保存しておいたコピーに
置き換えます。アプリの動作中にデータを上書きしないでください。光学実験室
からエクスポートした実験ファイルは、別途バックアップしてください。

6. 更新と削除

更新前に保存データをバックアップし、アプリを終了してから EXE を置き換えて
ください。新しい版に更新手順が付属する場合は、その説明に従ってください。
EXE の移動や置き換えで、上記の保存先は変わりません。EXE だけを削除しても
設定や保存データは残ります。それらも削除する場合は、先にバックアップし、
上記の savedat フォルダーを削除してください。

7. よくある問題

起動できない：ZIP を展開済みか、Microsoft Edge WebView2 Runtime が
              インストールされているかを確認してください。
音楽が鳴らない：Windows の出力先と音量、設定内の音楽の音量・ミュート・
                再生／一時停止を確認し、プレーヤーの再生ボタンを試してください。
保存に失敗する：エラー内容、ディスクの空き容量、保存先への書き込み権限を
                確認してください。失敗を保存成功と見なしたり、エラーを消すために
                元の保存データを削除したりしないでください。
セキュリティの通知：本版にはデジタル署名がありません。Windows に通知が
                    表示された場合は、ファイルの入手元を確認してください。

8. ライセンスとフィードバック

Copyright (c) 2026 V
オリジナルソフトウェアと文書には MIT ライセンスを適用します。全文は
LICENSE.txt を参照してください。第三者のコンポーネントと音楽には各々の
ライセンスが適用されます。音楽のクレジットは THIRD_PARTY_NOTICES.txt と
メインメニューの「クレジット」に掲載しています。

不具合を報告する際は、アプリのバージョン、Windows のバージョン、再現手順、
エラーメッセージを添えてください。表示の問題では、ウィンドウサイズ、Windows
の拡大率、必要に応じてスクリーンショットも役立ちます。共有前に氏名や個人の
ファイルパスなどを隠してください。

9. 免責事項

AFTERIMAGE は、娯楽、物語およびソフトウェア内での体験のみを目的として
独自に制作された、架空のインタラクティブ作品です。本声明は、シミュレーション、光
学実験室、庭園、説明文、操作手順、モデル、パラメーター、数値、画像、アニメーショ
ン、評価、物語、読み込み・書き出し結果など、本ソフトウェアおよび付属文書のすべて
の内容に適用されます。

本ソフトウェアは、現実で利用できるシミュレーション精度、操作指導能力、専門的な参
考価値を備えるものではありません。実在するものに見える機器、医学・科学用語、計算
、実演も、ソフトウェア内部の設定と動作を示すだけであり、現実の状態や、検証済みの
精度・安全性・有効性を示すものではありません。「シミュレーション」「実験」「学習
」「練習」などの表現も、そのような能力を保証するものではありません。

本ソフトウェアは、医療上の助言、診断、治療、処方、検眼・眼鏡調製の計画、視機能評
価、健康サービスを提供しません。医療機器としての使用を目的に設計・検証されたもの
ではなく、医師、検眼や眼鏡調製の専門家など、適切な資格を持つ専門家の判断に代わる
ものでもありません。内容を医療や健康上の判断の根拠にしないでください。

本ソフトウェアは、実際の機器の操作、修理、校正、加工、検査、安全に関する訓練を提
供しません。ソフトウェア内の手順、可能な操作、結果、表示、制限は、現実の作業を指
導・検証するために利用できません。利用者の資格や、実際の機器・製品・サービスの規
格適合性を証明するものでもありません。

文章、数値、画像、評価、書き出したファイルを、現実の測定値、技術仕様、業界規格、
研究成果、専門的な助言として扱わないでください。現実の操作、医療その他の専門的事
項は、適用法令、正式な規格、機器メーカーの文書、適切な資格を持つ専門家の助言に基
づいて判断する必要があります。

本ソフトウェアおよびその内容は、現状かつ提供可能な状態で提供されます。適用法令で
認められる最大限の範囲において、作者 V および貢献者は、正確性、完全性、信頼性
、安全性、特定目的への適合性を保証せず、利用、利用不能または内容への依拠から生じ
る損失・損害について責任を負いません。ただし、本声明は、適用法令により除外・制限
できない責任を除外・制限するものではなく、法定の権利を妨げるものでもありません。

本声明は、用途、内容の限界および責任の範囲を説明するものです。ソースコードの
MIT ライセンスによる許諾を変更せず、第三者のコンポーネントや音楽にそれぞれ適
用されるライセンスを置き換えるものでもありません。


# Afterimage

A quiet world of lenses and light. Step into an interactive optical workshop, explore how light behaves, and work at your own pace.

**Windows x64 · Offline · 中文 / English / 日本語**

### [↓ Download for Windows — 下载 Windows 版 — Windows 版をダウンロード](https://github.com/Johnreese157/Afterimage/releases)

[中文快速开始](#中文) · [Quick start](#english) · [クイックスタート](#日本語) · [Complete user guide / 完整说明 / 詳しい説明](README.txt)

> **Release status / 发布状态 / 公開状況:** Version 1.0.0 is currently a draft. Public downloads will be available after publication. / 1.0.0 目前为草稿，正式发布后开放公众下载。/ 1.0.0 は現在ドラフトです。正式公開後に一般向けダウンロードが可能になります。

Choose **`Afterimage-1.0.0-windows-x64.zip`** under **Assets** on the release page. GitHub's **Code → Download ZIP** and **Source code (zip)** contain source code, not the ready-to-run Windows application.

## English

1. Download the Windows ZIP from **[Releases](https://github.com/Johnreese157/Afterimage/releases)**.
2. Extract the ZIP to a local folder, then run **`Afterimage.exe`**.
3. On first use, read the disclaimer, actively check the acknowledgement box and confirm to continue.

Microsoft Edge WebView2 Runtime must already be installed. It is not bundled. The executable is unsigned. The application and its music work offline.

New users start with the black theme; existing theme preferences are preserved. Settings and user saves are created automatically under `%LOCALAPPDATA%/AFTERIMAGE/savedat` and are not included in the download. You do not need to create this folder.

## 中文

1. 前往 **[Releases 下载页](https://github.com/Johnreese157/Afterimage/releases)**，选择 `Afterimage-1.0.0-windows-x64.zip`。
2. 将 ZIP 解压到本地文件夹，双击 **`Afterimage.exe`**。
3. 首次使用时阅读免责声明，主动勾选确认框，再点击确认继续。

需要 **Windows x64** 和已安装的 **Microsoft Edge WebView2 Runtime**。本包不包含 WebView2，程序未做数字签名。软件、音乐和随附资源均可离线使用。

设置和用户存档会自动创建在 `%LOCALAPPDATA%/AFTERIMAGE/savedat`，无需手动建立文件夹。新用户默认使用黑色主题，已有用户的主题选择会保留。

请下载发行页 **Assets** 中的 Windows 包；**Code → Download ZIP** 和 **Source code (zip)** 是供开发者使用的源码包。

## 日本語

1. **[Releases のダウンロードページ](https://github.com/Johnreese157/Afterimage/releases)**で `Afterimage-1.0.0-windows-x64.zip` を選びます。
2. ZIP をローカルフォルダーに展開し、**`Afterimage.exe`** を実行します。
3. 初回使用時に免責事項を読み、自分で確認欄にチェックを入れてから、確認して続行します。

**Windows x64** と、あらかじめインストールされた **Microsoft Edge WebView2 Runtime** が必要です。WebView2 は同梱しておらず、実行ファイルにはデジタル署名がありません。ソフトウェア、音楽、同梱リソースはオフラインで利用できます。

設定とユーザーのセーブデータは `%LOCALAPPDATA%/AFTERIMAGE/savedat` に自動作成されます。フォルダーを手動で作成する必要はありません。新規ユーザーの既定テーマは黒で、既存のテーマ設定は維持されます。

リリースページの **Assets** から Windows 用 ZIP を選んでください。**Code → Download ZIP** と **Source code (zip)** は開発者向けのソースコードです。

## Package and download verification

The Windows ZIP contains four files: `Afterimage.exe`, `README.txt`, `LICENSE.txt` and `THIRD_PARTY_NOTICES.txt`. User saves are stored separately and are not included in the package.

<details>
<summary>Verify SHA-256 / 校验下载文件 / ダウンロードファイルの検証</summary>

Download `SHA256SUMS.txt` from the same release. In PowerShell, run:

```powershell
Get-FileHash .\Afterimage-1.0.0-windows-x64.zip -Algorithm SHA256
```

Compare the result with the ZIP entry in the checksum file. The `Afterimage.exe` entry applies to the executable after extraction. Hashes establish byte identity, not a guarantee of safety or a Windows code signature.

将结果与同一发行版本 `SHA256SUMS.txt` 中 ZIP 的哈希比较。`Afterimage.exe` 的哈希对应解压后的主程序。哈希用于核对文件一致性，不等于安全认证或数字签名。

結果を同じリリースの `SHA256SUMS.txt` にある ZIP のハッシュと比較してください。`Afterimage.exe` のハッシュは展開後の実行ファイルに対応します。ハッシュはファイルの一致を確認するもので、安全性の保証やデジタル署名ではありません。

</details>

## More information

| Looking for | Where to go |
|---|---|
| Full instructions and disclaimer · 完整说明与免责声明 · 詳しい説明と免責事項 | [User guide — 中文 / English / 日本語](README.txt) |
| Releases and version notes · 发行版本 · リリース | [Releases](https://github.com/Johnreese157/Afterimage/releases) |
| Development history · 开发记录 · 開発履歴 | [CHANGELOG](CHANGELOG.md) |
| Source layout, builds and tests · 源码与构建 · ソースとビルド | [Development guide](docs/DEVELOPMENT.md) |
| Release identity and validation scope · 版本追溯与验证范围 · リリースの識別と検証範囲 | [Publication notes](docs/PUBLICATION.md) |

## License and credits

Original software and documentation: **MIT License, Copyright (c) 2026 V**. Retain the copyright and license notice when redistributing copies or substantial portions.

Music, fonts and third-party components retain their own licenses. See [LICENSE.txt](LICENSE.txt), [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt) and [THIRD_PARTY_MUSIC.md](THIRD_PARTY_MUSIC.md).

## Intended use and compatibility

This is a fictional entertainment experience, not a source of real-world operating instructions, medical guidance or professional reference. / 本软件仅供虚构娱乐与软件内体验，不作为现实操作、医学或其他专业参考。/ 本ソフトウェアは架空の娯楽とソフトウェア内の体験を目的とし、現実の操作、医療、その他の専門的な判断の参考には使用できません。

The full disclaimer remains in the [user guide](README.txt) and the application. Recorded checks and compatibility limits, including Windows DPI, multiple monitors and other hardware, are documented in the [publication notes](docs/PUBLICATION.md). No Steam certification is implied.

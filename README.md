# Afterimage

A quiet world of lenses and light. Step into an interactive optical workshop, explore how light behaves, and work at your own pace.

Choose **`Afterimage-1.0.0-windows-x64.zip`** under **Assets** on the [release page](https://github.com/Johnreese157/Afterimage/releases). GitHub's **Code → Download ZIP** and **Source code (zip)** contain source code, not the ready-to-run Windows application.

![Simulations workbench in Afterimage 1.0.0](docs/images/simulation.png)

![Optical Lab 3D view in Afterimage 1.0.0](docs/images/optical-lab.png)

*Screenshots from the Windows 1.0.0 application.*

<details>
<summary>English — Quick start</summary>

1. Download the Windows ZIP from **[Releases](https://github.com/Johnreese157/Afterimage/releases)**.
2. Extract it to a local folder and run **`Afterimage.exe`**.
3. On first use, read the disclaimer, check the acknowledgement box and confirm to continue.

Requires **Windows x64** and an installed **Microsoft Edge WebView2 Runtime**. WebView2 is not bundled; the executable is unsigned. The application and its music work offline.

Settings and saves are created automatically under `%LOCALAPPDATA%/AFTERIMAGE/savedat`. New users start with the black theme; existing theme preferences are preserved.

</details>

<details>
<summary>中文 — 快速开始</summary>

1. 从 **[Releases 下载页](https://github.com/Johnreese157/Afterimage/releases)** 下载 Windows ZIP。
2. 解压到本地文件夹，双击 **`Afterimage.exe`**。
3. 首次使用时阅读免责声明，主动勾选确认框，再确认继续。

需要 **Windows x64** 和已安装的 **Microsoft Edge WebView2 Runtime**。本包不包含 WebView2，程序未做数字签名。软件及音乐均可离线使用。

设置和存档会自动创建在 `%LOCALAPPDATA%/AFTERIMAGE/savedat`，无需手动建立文件夹。新用户默认使用黑色主题，已有主题选择会保留。

</details>

<details>
<summary>日本語 — クイックスタート</summary>

1. **[Releases のダウンロードページ](https://github.com/Johnreese157/Afterimage/releases)** から Windows 用 ZIP をダウンロードします。
2. ローカルフォルダーに展開し、**`Afterimage.exe`** を実行します。
3. 初回使用時に免責事項を読み、自分で確認欄にチェックを入れてから、確認して続行します。

**Windows x64** と、インストール済みの **Microsoft Edge WebView2 Runtime** が必要です。WebView2 は同梱しておらず、実行ファイルにはデジタル署名がありません。ソフトウェアと音楽はオフラインで利用できます。

設定とセーブデータは `%LOCALAPPDATA%/AFTERIMAGE/savedat` に自動作成されます。フォルダーを手動で作成する必要はありません。新規ユーザーの既定テーマは黒で、既存のテーマ設定は維持されます。

</details>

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

[License scope and translations — 中文 / English / 日本語](docs/LICENSE-GUIDE.txt).

Music, fonts and third-party components retain their own licenses. See [LICENSE.txt](LICENSE.txt), [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt) and [THIRD_PARTY_MUSIC.md](THIRD_PARTY_MUSIC.md).

## Intended use and compatibility

This is a fictional entertainment experience, not a source of real-world operating instructions, medical guidance or professional reference. / 本软件仅供虚构娱乐与软件内体验，不作为现实操作、医学或其他专业参考。/ 本ソフトウェアは架空の娯楽とソフトウェア内の体験を目的とし、現実の操作、医療、その他の専門的な判断の参考には使用できません。

The full disclaimer remains in the [user guide](README.txt) and the application. Recorded checks and compatibility limits, including Windows DPI, multiple monitors and other hardware, are documented in the [publication notes](docs/PUBLICATION.md). No Steam certification is implied.

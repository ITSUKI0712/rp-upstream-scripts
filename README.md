# RP Upstream Scripts

本仓库用于托管 Antigravity RP 生态相关的上游油猴脚本副本，便于网页端与手机浏览器直接安装与版本比对。

## 脚本清单

| 脚本文件名 | 当前版本 | 上游 Gist | 本仓库 Raw 直链 |
| :--- | :--- | :--- | :--- |
| `oat-cream.user.js` | `0.9.8.4`（基于上游 `0.9.8`，新增字号范围「全局 / 仅对话」切换，修复弹窗透明叠字、皮肤面板首次点击无效与壁纸模式下原生弹窗掉底错位） | [Gist](https://gist.github.com/Anyno001/57d299c690dca93dd410b5dc75b1fe60) | [Raw 安装](https://raw.githubusercontent.com/ITSUKI0712/rp-upstream-scripts/main/userscripts/oat-cream.user.js) |
| `igs-stage-mobile.user.js` | `2.1.0` | [Gist](https://gist.github.com/Anyno001/013b0b4997ed3d6647ff93d4e54f27dc) | [Raw 安装](https://raw.githubusercontent.com/ITSUKI0712/rp-upstream-scripts/main/userscripts/igs-stage-mobile.user.js) |
| `agy-word-rewrite.user.js` | `1.2.4` | [Gist](https://gist.github.com/Anyno001/e064d0d5bdc2fe11620940bc1f46d082) | [Raw 安装](https://raw.githubusercontent.com/ITSUKI0712/rp-upstream-scripts/main/userscripts/agy-word-rewrite.user.js) |
| `agy-auto-compact.user.js` | `1.0.6`（基于上游 `1.0.4`，默认 180K 水位+快捷档与自定义输入，默认仅流光不弹窗并修复跨层弹窗开关同步，适配 Agy-RP 存档/复制续档/原生大总结快捷按钮） | [Gist](https://gist.github.com/Anyno001/712983709d1c630709f0e0aed0dce505) | [Raw 安装](https://raw.githubusercontent.com/ITSUKI0712/rp-upstream-scripts/main/userscripts/agy-auto-compact.user.js) |

## 元数据索引

- [`upstream-sources.json`](./upstream-sources.json)：记录各脚本的 `name`、`gistId`、`gistUrl`、`version`、`syncedAt` 与 `sha256`。

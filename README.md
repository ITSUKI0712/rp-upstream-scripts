# RP Upstream Scripts

本仓库用于托管 Antigravity RP 生态相关的上游油猴脚本副本，便于网页端与手机浏览器直接安装与版本比对。

## 脚本清单

| 脚本文件名 | 当前版本 | 上游 Gist | 本仓库 Raw 直链 |
| :--- | :--- | :--- | :--- |
| `oat-cream.user.js` | `0.9.9.15`（十四套主题，暮雨花窗、朝雾花窗置顶，含对称圆角雾玻璃阅读舱与上下柔和渐隐、冷启动与 SPA 切页自动挂载阅读舱、纯 CSS 对称圆角通透导航列表、底层独立窗景微动、横竖屏高清底图本地缓存、暮雨/夜雨天色与全范围自由透明度调节，兼容全页字体切换、IGS 短信气泡、底部胶囊工具栏与故事月台联动） | [Gist](https://gist.github.com/Anyno001/57d299c690dca93dd410b5dc75b1fe60) | [Raw 安装](https://raw.githubusercontent.com/ITSUKI0712/rp-upstream-scripts/main/userscripts/oat-cream.user.js) |
| `igs-stage-mobile.user.js` | `2.1.0` | [Gist](https://gist.github.com/Anyno001/013b0b4997ed3d6647ff93d4e54f27dc) | [Raw 安装](https://raw.githubusercontent.com/ITSUKI0712/rp-upstream-scripts/main/userscripts/igs-stage-mobile.user.js) |
| `agy-word-rewrite.user.js` | `1.3.1`（基于上游 `1.3.0`，同步一键截图打码模式，外围胶囊精简仅显「净词」） | [Gist](https://gist.github.com/Anyno001/e064d0d5bdc2fe11620940bc1f46d082) | [Raw 安装](https://raw.githubusercontent.com/ITSUKI0712/rp-upstream-scripts/main/userscripts/agy-word-rewrite.user.js) |
| `agy-auto-compact.user.js` | `1.0.7`（基于上游 `1.0.4`，默认 180K 水位+快捷档与自定义输入，外围胶囊仅显 `当前K/目标K`，默认流光提醒，适配 Agy-RP 快捷操作） | [Gist](https://gist.github.com/Anyno001/712983709d1c630709f0e0aed0dce505) | [Raw 安装](https://raw.githubusercontent.com/ITSUKI0712/rp-upstream-scripts/main/userscripts/agy-auto-compact.user.js) |

## 元数据索引

- [`upstream-sources.json`](./upstream-sources.json)：记录各脚本的 `name`、`gistId`、`gistUrl`、`version`、`syncedAt` 与 `sha256`。


# Services（服务地图）

一个用于可视化管理“我到底有哪些服务在跑”的静态站点：

- 背景：基于 Paper.js 的波纹/扩散动画（跟随鼠标）
- 前景：服务地图（从 `services.json` 读取服务清单并展示）

## 效果截图

![效果截图](./imgs/preview.png)


## 目录结构

```
.
├─ index.html              # 主页面：背景动画 + content-overlay（服务地图）
├─ services.json           # 服务清单数据源（手动维护）
├─ js/
│  ├─ vue.global.js        # Vue 3（本地文件）
│  ├─ paper-full.min.js    # Paper.js（本地文件）
│  └─ ripple-background.js # 背景波纹动画封装
└─ imgs/
   └─ preview.png  # 效果截图
```

## 使用方式

### 本地静态服务器（推荐）

由于页面会 `fetch('./services.json')`，直接双击打开 `index.html` 可能会遇到浏览器的本地文件限制。
建议用一个本地静态服务器启动。

**PowerShell（Python 3）：**

```powershell
cd d:\WorkSpaces\Web\services
python -m http.server 8080
```

然后打开：

- http://localhost:8080/

## 配置服务清单（services.json）

`services.json` 是一个数组，每个元素建议包含：

```json
{
	"name": "Grafana",
	"url": "https://grafana.example.com",
	"desc": "监控面板"
}
```

字段说明：

- `name`：服务名
- `url`：点击打开的地址
- `desc`：描述

## 背景动画说明

背景动画封装在 `js/ripple-background.js`，主页面通过 `window.RippleBackground.create(canvas, options)` 初始化。

本项目的视觉/交互效果**受到** https://blakerutledge.com/ 的启发，用于学习与个人使用。

- **不是**对该网站的完整复刻
- 视觉参数、实现细节、布局与交互均可能与原站存在差异
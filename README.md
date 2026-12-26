# Naruto 个人资源站

单文件静态站点（`index.html`）+ 按分类拆分的 JSON 数据，部署在 GitHub Pages。

## 文件结构

- `index.html`：页面、样式与全部交互逻辑
- `data.json`：数据索引（分类、文件、条数、更新时间 `updatedAt`）
- `data-game.json` / `data-anime.json` / `data-manga.json` / `data-book.json` / `data-music.json` / `data-real.json` / `data-person.json`：各分类作品数据
- `data-game-chars.json`：游戏角色数据（打开游戏详情时加载）
- `user-data.json`：个人数据（收藏状态、评分、进度、短评、时间线），由站内「设置 GitHub Token」自动同步
- `icon.jpg` / `bg.jpg`：站点图标与默认背景

## 本次改动

性能与稳定性：

- 分类数据和 `data.json` 不再每次携带 `?t=时间戳` 且 `no-store` 强制重新下载，改用浏览器 / CDN 缓存；数据更新后因 `updatedAt` 变化自动失效
- 搜索输入防抖，下拉选项、标签云、侧栏统计按数据版本缓存，避免每次渲染重复构建大量 DOM
- 修复重复渲染（搜索输入 / 重置 / 排序各触发 2~3 次 `render`）
- 修复「人物」分类中 2000 条无链接条目被过滤、永远加载不出来的问题（列表总数 46251 与索引一致）
- 搜索与「全部 / 收藏 / 最近添加 / 标签 / 平台」等跨分类视图会自动补齐尚未加载的分类，不再只搜已加载分类
- 搜索为全站范围（不受当前分类限制）；点击分类或修改分类筛选时自动清空搜索并按该分类加载

交互与体验：

- 支持刷新 / 分享链接直接打开详情页（`#/detail/<id>`），自动加载该条目所属分类；返回键回到列表
- 首次打开默认停在「游戏」分类，分类标签页、标题、统计数字与加载状态一致；年份筛选在加载新分类后自动刷新
- 新增返回顶部按钮、`/` 快捷键聚焦搜索、键盘焦点样式、系统深浅色默认主题
- 详情页链接只允许 `http(s):` 协议；所有内联事件中的数据统一做 JS 字符串安全转义，避免标签等外部数据注入脚本（会威胁本地保存的 GitHub Token）

隐私与 SEO：

- 添加 `noindex,nofollow`（站点有前端密码门，内容是个人收藏，不建议被搜索引擎收录）
- 补全 `theme-color`、OG 标签、图片域名 `preconnect`

## 部署

推送到 `main` 分支，GitHub 仓库 Settings → Pages 选择 `main` 分支根目录即可。

## 更新作品数据

替换对应 `data-*.json`，同时更新 `data.json` 中的 `updatedAt`（毫秒时间戳）和 `counts` / `total`。新的 `updatedAt` 会让浏览器缓存失效。

## 本地预览

```bash
python3 -m http.server 8000
# 打开 http://localhost:8000/
```

## 安全提示

- 页面密码校验完全在前端（哈希也在 HTML 里），只能挡住普通访客；`data-*.json` 本身是公开文件，任何人拿到地址都能直接下载。
- 站内同步 Token 保存在浏览器 `localStorage`，建议只创建授权本仓库 `Contents: Read and write` 的 Fine-grained token，不用时及时撤销。
- 「全部」/ 全站搜索会加载 7 个分类，原始 JSON 约 40MB（GitHub Pages gzip 后约 9MB），移动网络下首次加载需要等待。

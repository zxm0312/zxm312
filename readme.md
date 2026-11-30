<!-- 姓名：张轩铭 | 学号：24001010312 | 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash -->

# AI 办公重复文本清理工具（模仿类）

- 学号：24001010312
- 姓名：张轩铭
- 项目类别：模仿（自选主题模仿实现）

## 项目简介

面向办公场景的网页工具：对 Word/Excel 中复制的文本进行重复内容清理、相似句合并与结果导出，
支持历史清理记录查询与统计。

## 技术栈

- 前端：原生 HTML / CSS / JavaScript（无第三方库、无 CDN）
- 后端：Node.js + Express（RESTful + MVC，接口统一 `/api/` 前缀）
- 数据库：MySQL

## 目录结构

```
├── frontend/            # 前端静态页面（由 Express 托管）
│   ├── css/
│   ├── js/
│   ├── fonts/           # iconfont 图标（如有）
│   ├── images/
│   └── index.html       # 首页导航
├── backend/             # 后端服务
│   ├── config/          # 数据库连接配置
│   ├── controllers/     # 控制器
│   ├── models/          # 数据模型
│   ├── routes/          # 路由
│   ├── app.js           # 服务入口
│   └── .env             # 数据库凭据（不提交到仓库）
├── AGENTS.md            # 开发规则
└── readme.md
```

## 本地运行

1. 在 `backend/.env` 中配置数据库连接：

```
DB_USER=你的数据库用户名
DB_PASSWORD=你的数据库密码
DB_HOST=127.0.0.1
DB_NAME=zhang_repeat_cleaner
```

2. 安装依赖并启动：

```bash
cd backend
cnpm i
npm start
```

3. 浏览器访问 <http://localhost:9312/>

<!-- 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-03 | 大模型：DeepSeek-V4.1-Flash -->

# AI 办公重复文本清理网站（移动端）

- 学号：24001010312
- 姓名：张轩铭
- 项目类别：模仿（模仿 AI 办公重复文本清理类网站）
- 端：移动端（Mobile Web，视口基准 375–430px）

## 项目简介

面向办公场景的移动端文本清理网站：粘贴或上传文本后，调用大模型进行语义级重复识别，支持左右对比、置信度、判定解释、确认清理、导出与一键回滚；同时提供模板文章浏览、搜索、收藏、个人中心与管理后台。

## 技术栈

- 前端：原生 HTML5 / CSS3 / JavaScript（ES6+），无第三方库、无 CDN
- 后端：Node.js + Express（RESTful + MVC，统一 `/api` 前缀，端口 9312）
- 数据库：MySQL（`zhang_repeat_cleaner`）
- 大模型：`deepseek-ai/DeepSeek-V4.1-Flash`（OpenAI 兼容接口，未配置 Key 时本地启发式兜底）

## 页面清单（前台 8 页）

| 页面 | 文件 | 说明 |
| --- | --- | --- |
| 首页 | `frontend/index.html` | 轮播、搜索、功能入口、推荐模板 |
| 列表 | `frontend/list.html` | 分类 Tab、搜索、分页/加载更多 |
| 详情 | `frontend/detail.html` | URL `id` 传参、正文、收藏、相关推荐 |
| 搜索 | `frontend/search.html` | 关键词搜索、结果过滤、空状态 |
| 登录 | `frontend/login.html` | 表单校验、token 登录态 |
| 注册 | `frontend/register.html` | 表单校验、用户名唯一 |
| 我的 | `frontend/profile.html` | 用户信息、收藏、清理记录、**管理端入口** |
| 清理 | `frontend/clean.html` | AI 语义去重工作台 |

管理端（单独计算）：`frontend/admin/login.html`、`dashboard.html`、`article.html`、`category.html`、`user.html`。

## 管理端入口

「我的」页面固定展示管理端首页地址：

```text
http://localhost:9312/admin/dashboard.html
```

默认管理员账号：`admin / 123456`；演示用户：`demo / 123456`。

## 目录结构

```text
├── frontend/
│   ├── css/            # 移动端、管理端、清理页样式
│   ├── js/             # 公共脚本与页面脚本
│   ├── fonts/          # iconfont 图标
│   ├── images/         # 本地图片素材
│   ├── admin/          # 管理端页面
│   └── *.html          # 8 个前台页面
├── backend/
│   ├── config/         # 数据库与大模型配置
│   ├── middlewares/    # 鉴权中间件
│   ├── models/         # 数据访问层
│   ├── controllers/    # 控制器
│   ├── routes/         # 路由
│   ├── services/       # 语义识别服务
│   ├── app.js          # 服务入口
│   ├── zhang_database.md  # 数据库文档
│   ├── zhang_interface.md # 接口文档
│   └── .env            # 数据库与大模型凭据（不提交）
├── AGENTS.md           # 项目开发规则
└── readme.md
```

## 本地运行

1. 安装依赖：

```bash
cd backend
npm install
```

2. 配置 `backend/.env`：

```ini
DB_USER=root
DB_PASSWORD=你的密码
DB_HOST=127.0.0.1
DB_NAME=zhang_repeat_cleaner
AUTH_SECRET=zhang_repeat_cleaner_2026
LLM_BASE_URL=
LLM_API_KEY=
LLM_MODEL=deepseek-ai/DeepSeek-V4.1-Flash
```

3. 初始化数据库：按 `backend/zhang_database.md` 中的 SQL 顺序执行（含测试数据）。

4. 启动服务：

```bash
cd backend
node app.js
```

5. 访问：

- 前台首页：`http://localhost:9312/index.html`
- 管理端：`http://localhost:9312/admin/login.html`

> 未填写 `LLM_BASE_URL` / `LLM_API_KEY` 时，清理功能使用本地启发式识别，页面会明确标注识别引擎为 LOCAL；填写后自动切换为大模型语义识别。

## 接口概览

- 内容：`/api/article/list`、`/api/article/detail`、`/api/article/search`
- 分类：`/api/category/list`
- 用户：`/api/user/register`、`/api/user/login`、`/api/user/info`
- 收藏：`/api/favorite/toggle`、`/api/favorite/list`
- 清理：`/api/clean/detect`、`/api/clean/apply`、`/api/clean/reject`、`/api/clean/rollback`、`/api/clean/export/:batchCode`、`/api/clean/batch/:batchCode`、`/api/clean/history`
- 管理端：`/api/admin/stats/overview`、`/api/admin/article/*`、`/api/admin/category/*`、`/api/admin/user/*`

详细请求与响应示例见 `backend/zhang_interface.md`。

## 开发记录

- 提示词记录：`zhangxuanming_prompt.md`
- 接口文档：`backend/zhang_interface.md`
- 数据库文档：`backend/zhang_database.md`
- 项目规则：`AGENTS.md`

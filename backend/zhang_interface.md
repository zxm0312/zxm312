<!-- 姓名：张轩铭 | 学号：24001010312 | 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash -->

# 接口记录（追加写入，禁止覆盖）

## 1. 测试数据库连接

- 接口路径：`/api/database/test`
- HTTP 方法：`POST`
- 请求参数：`Content-Type: application/json`

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| username | string | 是 | MySQL 用户名 |
| password | string | 是 | MySQL 密码 |

请求示例：

```json
{
  "username": "root",
  "password": "123456"
}
```

- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "连接成功，目标数据库尚未创建",
  "data": {
    "host": "127.0.0.1",
    "database": "zhang_repeat_cleaner",
    "databaseExists": false,
    "version": "9.4.0"
  }
}
```

- 响应格式（参数缺失）：

```json
{ "code": 1, "msg": "请输入用户名和密码", "data": {} }
```

- 响应格式（账号密码错误）：

```json
{ "code": 1, "msg": "连接失败：用户名或密码错误", "data": { "errno": "ER_ACCESS_DENIED_ERROR" } }
```

- 说明：服务端仅使用请求中的账号密码建立一次性连接，目标主机与数据库名取自 `backend/.env`（`DB_HOST`、`DB_NAME`）；不会创建数据库。
- 修改时间：2026-11-30 16:21:32

---

## 2. 重复文本识别

- 接口路径：`/api/clean/detect`
- HTTP 方法：`POST`
- 请求参数：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| text | string | 是 | 原始文本（≤200000 字符） |
| sourceType | string | 否 | `paste`（默认）/ `file` |
| fileName | string | 否 | 上传文件名 |
| strictness | string | 否 | `strict` / `medium`（默认）/ `loose` |
| ignorePunct | boolean | 否 | 忽略标点 |
| ignoreSpace | boolean | 否 | 忽略换行空格 |
| ignoreCase | boolean | 否 | 忽略大小写 |
| batchCode | string | 否 | 同批次再次识别时传入，用于应用驳回学习 |

请求示例：

```json
{
  "text": "本次周会讨论上线计划。\n本次周会讨论了上线计划。",
  "strictness": "medium",
  "ignorePunct": true,
  "ignoreSpace": true,
  "ignoreCase": false
}
```

- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "识别完成",
  "data": {
    "batchCode": "Z202612012214582684",
    "engine": "local",
    "engineNote": "未配置大模型（LLM_BASE_URL / LLM_API_KEY），当前使用本地启发式识别",
    "model": "deepseek-ai/DeepSeek-V4.1-Flash",
    "stats": { "segmentCount": 2, "groupCount": 1, "duplicateCount": 1 },
    "originalText": "本次周会讨论上线计划。\n本次周会讨论了上线计划。",
    "groups": [
      {
        "groupNo": 1,
        "confidence": 88.5,
        "explanation": "本地启发式算法判定为近似同义……",
        "status": "pending",
        "isAi": true,
        "items": [
          { "itemNo": 1, "content": "本次周会讨论上线计划。", "start": 0, "end": 12, "role": "keep" },
          { "itemNo": 2, "content": "本次周会讨论了上线计划。", "start": 13, "end": 26, "role": "remove" }
        ]
      }
    ]
  }
}
```

- 响应格式（参数缺失）：

```json
{ "code": 1, "msg": "请输入或上传需要清理的文本", "data": {} }
```

- 修改时间：2026-12-01 22:14:00

---

## 3. 获取批次详情

- 接口路径：`/api/clean/batch/:batchCode`
- HTTP 方法：`GET`
- 请求参数：路径参数 `batchCode`

- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "获取成功",
  "data": {
    "batch": {
      "batchCode": "Z202612012214582684",
      "sourceType": "paste",
      "strictness": "medium",
      "ignorePunct": true,
      "ignoreSpace": true,
      "ignoreCase": false,
      "engine": "local",
      "status": "detected",
      "originalText": "……",
      "currentText": "……"
    },
    "groups": [{ "groupNo": 1, "confidence": 88.5, "explanation": "……", "status": "pending", "items": [] }],
    "logs": [{ "zhang_action": "detect", "zhang_actor": "ai", "zhang_detail": "……" }]
  }
}
```

- 修改时间：2026-12-01 22:14:00

---

## 4. 应用清理（用户确认后生效）

- 接口路径：`/api/clean/apply`
- HTTP 方法：`POST`
- 请求参数：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| batchCode | string | 是 | 批次编码 |
| decisions | array | 是 | 勾选清理的分组 |
| decisions[].groupNo | number | 是 | 分组序号 |
| decisions[].keepItemNo | number | 是 | 该分组要保留的条目序号，其余条目被移除 |

请求示例：

```json
{
  "batchCode": "Z202612012214582684",
  "decisions": [{ "groupNo": 1, "keepItemNo": 1 }]
}
```

- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "清理已应用",
  "data": {
    "batchCode": "Z202612012214582684",
    "cleanedText": "本次周会讨论上线计划。",
    "currentVersion": 2,
    "removedCount": 1,
    "logs": []
  }
}
```

- 响应格式（未勾选）：

```json
{ "code": 1, "msg": "请先勾选需要清理的重复分组", "data": {} }
```

- 修改时间：2026-12-01 22:14:00

---

## 5. 驳回误判（同批次后续识别减少同类判定）

- 接口路径：`/api/clean/reject`
- HTTP 方法：`POST`
- 请求参数：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| batchCode | string | 是 | 批次编码 |
| groupNo | number | 是 | 被驳回的分组序号 |
| reason | string | 否 | 驳回原因 |

请求示例：

```json
{ "batchCode": "Z202612012215101049", "groupNo": 1, "reason": "这两句并不重复" }
```

- 响应格式（成功）：

```json
{ "code": 0, "msg": "已记录驳回，后续识别将减少同类误判", "data": { "logs": [] } }
```

- 修改时间：2026-12-01 22:15:00

---

## 6. 回滚

- 接口路径：`/api/clean/rollback`
- HTTP 方法：`POST`
- 请求参数：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| batchCode | string | 是 | 批次编码 |
| version | number | 否 | 指定备份版本；不传则回滚到原始全文 |

请求示例：

```json
{ "batchCode": "Z202612012214582684" }
```

- 响应格式（成功）：

```json
{ "code": 0, "msg": "已回滚", "data": { "batchCode": "Z202612012214582684", "restoredText": "……", "logs": [] } }
```

- 修改时间：2026-12-01 22:15:00

---

## 7. 导出

- 接口路径：`/api/clean/export/:batchCode`
- HTTP 方法：`GET`
- 请求参数：路径参数 `batchCode`；查询参数 `type` = `original` / `cleaned` / `report`

- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "导出清理后文本",
  "data": { "filename": "Z202612012214582684_cleaned.txt", "content": "清理后的文本内容" }
}
```

- 修改时间：2026-12-01 22:15:00

---

## 8. 历史批次

- 接口路径：`/api/clean/history`
- HTTP 方法：`GET`
- 请求参数：查询参数 `limit`（默认 20，最大 100）

- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "获取成功",
  "data": {
    "list": [
      { "zhang_batch_code": "Z202612012214582684", "zhang_source_type": "paste", "zhang_strictness": "medium", "zhang_engine": "local", "zhang_status": "rolledback", "zhang_length": 34 }
    ]
  }
}
```

- 修改时间：2026-12-01 22:15:00

---

## 9. 内容管理公开接口

### 9.1 分类列表

- 接口路径：`/api/category/list`
- HTTP 方法：`GET`
- 请求参数：无

请求示例：

```
GET /api/category/list
```

- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "获取成功",
  "data": {
    "list": [
      { "id": 1, "name": "模板中心", "sort": 1 },
      { "id": 2, "name": "帮助文档", "sort": 2 }
    ]
  }
}
```

- 响应格式（失败）：

```json
{ "code": 1, "msg": "获取分类失败：服务异常", "data": {} }
```

- 修改时间：2026-12-03 16:00:00

---

### 9.2 文章列表

- 接口路径：`/api/article/list`
- HTTP 方法：`GET`
- 请求参数：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| page | number | 否 | 页码，默认 1 |
| size | number | 否 | 每页条数，默认 10，最大 50 |
| categoryId | number | 否 | 分类 ID，不传则查询全部 |

请求示例：

```
GET /api/article/list?page=1&size=10&categoryId=2
```

- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "获取成功",
  "data": {
    "total": 8,
    "page": 1,
    "size": 10,
    "list": [
      {
        "id": 1,
        "title": "办公文本清理入门：三步完成一次高质量去重",
        "summary": "从粘贴原文到确认清理结果……",
        "cover": "images/ai-office-text-cleaner-hero.jpg",
        "categoryId": 3,
        "categoryName": "使用技巧",
        "views": 128,
        "createdAt": "2026-11-10T01:00:00.000Z"
      }
    ]
  }
}
```

- 响应格式（失败）：

```json
{ "code": 1, "msg": "获取文章列表失败：服务异常", "data": {} }
```

- 修改时间：2026-12-03 16:00:00

---

### 9.3 文章详情

- 接口路径：`/api/article/detail`
- HTTP 方法：`GET`
- 请求参数：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| id | number | 是 | 文章 ID |
| Authorization | header | 否 | `Bearer <token>`，有效时返回 favorited 真实收藏状态 |

请求示例：

```
GET /api/article/detail?id=3
```

- 响应格式（成功），每次请求浏览量 +1：

```json
{
  "code": 0,
  "msg": "获取成功",
  "data": {
    "id": 3,
    "title": "严格度怎么选：严格、中等与宽松模式对比",
    "summary": "严格模式只合并高度相似的句子……",
    "cover": "images/mysql-database-connection.jpg",
    "content": "严格模式适合合同条款……",
    "categoryId": 6,
    "categoryName": "常见问题",
    "views": 211,
    "createdAt": "2026-11-14T03:00:00.000Z",
    "favorited": false
  }
}
```

- 响应格式（失败）：

```json
{ "code": 1, "msg": "文章不存在", "data": {} }
```

- 修改时间：2026-12-03 16:00:00

---

### 9.4 文章搜索

- 接口路径：`/api/article/search`
- HTTP 方法：`GET`
- 请求参数：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| kw | string | 否 | 关键词，匹配标题与摘要 |
| page | number | 否 | 页码，默认 1 |
| size | number | 否 | 每页条数，默认 10，最大 50 |

请求示例：

```
GET /api/article/search?kw=去重&page=1&size=10
```

- 响应格式（成功）：同 9.2 文章列表，`data` 含 `total`、`page`、`size`、`list`。

```json
{ "code": 0, "msg": "获取成功", "data": { "total": 2, "page": 1, "size": 10, "list": [] } }
```

- 响应格式（失败）：

```json
{ "code": 1, "msg": "搜索失败：服务异常", "data": {} }
```

- 修改时间：2026-12-03 16:00:00

---

## 10. 用户与收藏接口

### 10.1 用户注册

- 接口路径：`/api/user/register`
- HTTP 方法：`POST`
- 请求参数：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| username | string | 是 | 4-20 位字母、数字或下划线，唯一 |
| password | string | 是 | 6-20 位 |
| nickname | string | 否 | 昵称，缺省使用用户名 |
| email | string | 否 | 邮箱 |
| phone | string | 否 | 手机号 |

请求示例：

```json
{
  "username": "testuser01",
  "password": "123456",
  "nickname": "测试用户",
  "email": "test@zhangclean.local",
  "phone": "13900000000"
}
```

- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "注册成功",
  "data": {
    "token": "eyJ1aWQiOjksInJvbGUiOiJ1c2VyIiwiZXhwIjoxNzk2MzcxMjM0NTY3fQ.xxxx",
    "user": {
      "id": 9,
      "username": "testuser01",
      "nickname": "测试用户",
      "avatar": "",
      "email": "test@zhangclean.local",
      "phone": "13900000000",
      "role": "user",
      "createdAt": "2026-12-03T08:45:00.000Z"
    }
  }
}
```

- 响应格式（失败）：

```json
{ "code": 1, "msg": "用户名已存在", "data": {} }
```

- 修改时间：2026-12-03 16:00:00

---

### 10.2 用户登录

- 接口路径：`/api/user/login`
- HTTP 方法：`POST`
- 请求参数：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| username | string | 是 | 用户名 |
| password | string | 是 | 密码 |

请求示例：

```json
{ "username": "admin", "password": "123456" }
```

- 响应格式（成功）：同 10.1，`data` 为 `{ token, user }`，管理员 `role` 为 `admin`。

```json
{ "code": 0, "msg": "登录成功", "data": { "token": "xxxx.yyyy", "user": { "id": 1, "username": "admin", "role": "admin" } } }
```

- 响应格式（失败）：

```json
{ "code": 1, "msg": "用户名或密码错误", "data": {} }
```

- 修改时间：2026-12-03 16:00:00

---

### 10.3 当前登录用户信息

- 接口路径：`/api/user/info`
- HTTP 方法：`GET`
- 请求参数：请求头 `Authorization: Bearer <token>` 或 `x-token: <token>`（必填）

请求示例：

```
GET /api/user/info
Authorization: Bearer eyJ1aWQiOjEs...
```

- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "获取成功",
  "data": {
    "user": {
      "id": 1,
      "username": "admin",
      "nickname": "系统管理员",
      "avatar": "",
      "email": "admin@zhangclean.local",
      "phone": "13800000001",
      "role": "admin",
      "createdAt": "2026-11-01T01:00:00.000Z"
    }
  }
}
```

- 响应格式（未登录/过期）：

```json
{ "code": 401, "msg": "未登录或登录已过期", "data": {} }
```

- 修改时间：2026-12-03 16:00:00

---

### 10.4 收藏切换

- 接口路径：`/api/favorite/toggle`
- HTTP 方法：`POST`
- 请求参数：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| articleId | number | 是 | 文章 ID |
| Authorization | header | 是 | `Bearer <token>` 或 `x-token: <token>` |

请求示例：

```json
{ "articleId": 1 }
```

- 响应格式（成功）：

```json
{ "code": 0, "msg": "收藏成功", "data": { "favorited": true } }
```

- 响应格式（失败）：

```json
{ "code": 401, "msg": "未登录或登录已过期", "data": {} }
```

```json
{ "code": 1, "msg": "文章不存在", "data": {} }
```

- 修改时间：2026-12-03 16:00:00

---

### 10.5 收藏列表

- 接口路径：`/api/favorite/list`
- HTTP 方法：`GET`
- 请求参数：请求头 `Authorization: Bearer <token>` 或 `x-token: <token>`（必填）

请求示例：

```
GET /api/favorite/list
Authorization: Bearer eyJ1aWQiOjEs...
```

- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "获取成功",
  "data": {
    "list": [
      {
        "id": 1,
        "title": "办公文本清理入门：三步完成一次高质量去重",
        "summary": "从粘贴原文到确认清理结果……",
        "cover": "images/ai-office-text-cleaner-hero.jpg",
        "categoryId": 3,
        "categoryName": "使用技巧",
        "views": 129,
        "createdAt": "2026-11-10T01:00:00.000Z",
        "favorited": true,
        "favoritedAt": "2026-11-26T01:00:00.000Z"
      }
    ]
  }
}
```

- 响应格式（未登录/过期）：

```json
{ "code": 401, "msg": "未登录或登录已过期", "data": {} }
```

- 修改时间：2026-12-03 16:00:00

---

## 11. 后台管理接口

> 以下接口全部要求管理员权限：请求头需携带 `Authorization: Bearer <token>` 或 `x-token: <token>`。
> 未登录或令牌无效返回 `{ "code": 401, "msg": "未登录或登录已过期", "data": {} }`；
> 非管理员返回 `{ "code": 403, "msg": "无管理员权限", "data": {} }`。

### 11.1 统计概览

- 接口路径：`/api/admin/stats/overview`
- HTTP 方法：`GET`
- 请求参数：无

请求示例：

```
GET /api/admin/stats/overview
Authorization: Bearer <admin-token>
```

- 响应格式（成功），`trend` 为近 7 天（含今天）清理任务创建数，缺失日期补 0：

```json
{
  "code": 0,
  "msg": "获取成功",
  "data": {
    "userCount": 8,
    "articleCount": 8,
    "categoryCount": 8,
    "taskCount": 13,
    "trend": [
      { "date": "2026-11-27", "count": 0 },
      { "date": "2026-11-28", "count": 0 },
      { "date": "2026-11-29", "count": 0 },
      { "date": "2026-11-30", "count": 0 },
      { "date": "2026-12-01", "count": 12 },
      { "date": "2026-12-02", "count": 0 },
      { "date": "2026-12-03", "count": 1 }
    ]
  }
}
```

- 响应格式（未登录）：

```json
{ "code": 401, "msg": "未登录或登录已过期", "data": {} }
```

- 修改时间：2026-12-03 16:00:00

---

### 11.2 后台文章列表

- 接口路径：`/api/admin/article/list`
- HTTP 方法：`GET`
- 请求参数：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| page | number | 否 | 页码，默认 1 |
| size | number | 否 | 每页条数，默认 10，最大 50 |
| kw | string | 否 | 标题关键词 |
| categoryId | number | 否 | 分类 ID |

请求示例：

```
GET /api/admin/article/list?page=1&size=10&kw=文本&categoryId=2
```

- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "获取成功",
  "data": {
    "total": 2,
    "page": 1,
    "size": 10,
    "list": [
      {
        "id": 1,
        "title": "办公文本清理入门：三步完成一次高质量去重",
        "summary": "……",
        "cover": "images/ai-office-text-cleaner-hero.jpg",
        "categoryId": 3,
        "categoryName": "使用技巧",
        "views": 129,
        "createdAt": "2026-11-10T01:00:00.000Z",
        "status": 1,
        "updatedAt": "2026-11-10T01:00:00.000Z"
      }
    ]
  }
}
```

- 修改时间：2026-12-03 16:00:00

---

### 11.3 后台文章详情

- 接口路径：`/api/admin/article/detail`
- HTTP 方法：`GET`
- 请求参数：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| id | number | 是 | 文章 ID |

请求示例：

```
GET /api/admin/article/detail?id=1
```

- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "获取成功",
  "data": {
    "article": {
      "id": 1,
      "title": "办公文本清理入门：三步完成一次高质量去重",
      "summary": "……",
      "cover": "images/ai-office-text-cleaner-hero.jpg",
      "content": "第一步是准备原文……",
      "categoryId": 3,
      "categoryName": "使用技巧",
      "views": 129,
      "createdAt": "2026-11-10T01:00:00.000Z",
      "status": 1,
      "updatedAt": "2026-11-10T01:00:00.000Z"
    }
  }
}
```

- 响应格式（失败）：

```json
{ "code": 1, "msg": "文章不存在", "data": {} }
```

- 修改时间：2026-12-03 16:00:00

---

### 11.4 新增文章

- 接口路径：`/api/admin/article/add`
- HTTP 方法：`POST`
- 请求参数：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| title | string | 是 | 标题，唯一 |
| summary | string | 否 | 摘要 |
| cover | string | 否 | 封面相对路径 |
| content | string | 否 | 正文 |
| categoryId | number | 是 | 分类 ID |
| status | number | 否 | 1 发布（默认）/ 0 草稿 |

请求示例：

```json
{
  "title": "接口测试文章",
  "summary": "用于验证后台新增文章接口",
  "cover": "images/ai-office-text-cleaner-hero.jpg",
  "content": "第一段测试内容。\n\n第二段测试内容。",
  "categoryId": 2,
  "status": 1
}
```

- 响应格式（成功）：

```json
{ "code": 0, "msg": "新增成功", "data": { "article": { "id": 9, "title": "接口测试文章", "status": 1 } } }
```

- 响应格式（失败）：

```json
{ "code": 1, "msg": "请输入文章标题", "data": {} }
```

```json
{ "code": 1, "msg": "文章标题已存在", "data": {} }
```

- 修改时间：2026-12-03 16:00:00

---

### 11.5 修改文章

- 接口路径：`/api/admin/article/:id`
- HTTP 方法：`PUT`
- 请求参数：路径参数 `id`；请求体字段同 11.4，可按需传入

请求示例：

```json
{ "title": "接口测试文章（已修改）", "summary": "修改后的摘要", "categoryId": 3, "status": 0 }
```

- 响应格式（成功）：

```json
{ "code": 0, "msg": "修改成功", "data": { "article": { "id": 9, "title": "接口测试文章（已修改）", "status": 0 } } }
```

- 响应格式（失败）：

```json
{ "code": 1, "msg": "文章不存在", "data": {} }
```

- 修改时间：2026-12-03 16:00:00

---

### 11.6 删除文章

- 接口路径：`/api/admin/article/:id`
- HTTP 方法：`DELETE`
- 请求参数：路径参数 `id`

请求示例：

```
DELETE /api/admin/article/9
```

- 响应格式（成功）：

```json
{ "code": 0, "msg": "删除成功", "data": {} }
```

- 响应格式（失败）：

```json
{ "code": 1, "msg": "文章不存在", "data": {} }
```

- 修改时间：2026-12-03 16:00:00

---

### 11.7 后台分类列表

- 接口路径：`/api/admin/category/list`
- HTTP 方法：`GET`
- 请求参数：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| page | number | 否 | 页码，默认 1 |
| size | number | 否 | 每页条数，默认 10，最大 50 |
| kw | string | 否 | 分类名称关键词 |

请求示例：

```
GET /api/admin/category/list?page=1&size=10&kw=帮助
```

- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "获取成功",
  "data": {
    "total": 8,
    "page": 1,
    "size": 10,
    "list": [
      { "id": 1, "name": "模板中心", "sort": 1, "status": 1, "createdAt": "2026-11-01T01:10:00.000Z" }
    ]
  }
}
```

- 修改时间：2026-12-03 16:00:00

---

### 11.8 新增分类

- 接口路径：`/api/admin/category/add`
- HTTP 方法：`POST`
- 请求参数：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| name | string | 是 | 分类名称，唯一 |
| sort | number | 否 | 排序值，默认 0 |
| status | number | 否 | 1 启用（默认）/ 0 停用 |

请求示例：

```json
{ "name": "接口测试分类", "sort": 99, "status": 1 }
```

- 响应格式（成功）：

```json
{ "code": 0, "msg": "新增成功", "data": { "category": { "id": 9, "name": "接口测试分类", "sort": 99, "status": 1 } } }
```

- 响应格式（失败）：

```json
{ "code": 1, "msg": "分类名称已存在", "data": {} }
```

- 修改时间：2026-12-03 16:00:00

---

### 11.9 修改分类

- 接口路径：`/api/admin/category/:id`
- HTTP 方法：`PUT`
- 请求参数：路径参数 `id`；请求体字段同 11.8，可按需传入

请求示例：

```json
{ "name": "接口测试分类改", "sort": 98, "status": 0 }
```

- 响应格式（成功）：

```json
{ "code": 0, "msg": "修改成功", "data": { "category": { "id": 9, "name": "接口测试分类改", "sort": 98, "status": 0 } } }
```

- 响应格式（失败）：

```json
{ "code": 1, "msg": "分类不存在", "data": {} }
```

- 修改时间：2026-12-03 16:00:00

---

### 11.10 删除分类

- 接口路径：`/api/admin/category/:id`
- HTTP 方法：`DELETE`
- 请求参数：路径参数 `id`

请求示例：

```
DELETE /api/admin/category/9
```

- 响应格式（成功）：

```json
{ "code": 0, "msg": "删除成功", "data": {} }
```

- 响应格式（失败）：

```json
{ "code": 1, "msg": "分类不存在", "data": {} }
```

- 修改时间：2026-12-03 16:00:00

---

### 11.11 用户列表

- 接口路径：`/api/admin/user/list`
- HTTP 方法：`GET`
- 请求参数：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| page | number | 否 | 页码，默认 1 |
| size | number | 否 | 每页条数，默认 10，最大 50 |
| kw | string | 否 | 用户名或昵称关键词 |

请求示例：

```
GET /api/admin/user/list?page=1&size=10&kw=admin
```

- 响应格式（成功），列表不包含密码字段：

```json
{
  "code": 0,
  "msg": "获取成功",
  "data": {
    "total": 1,
    "page": 1,
    "size": 10,
    "list": [
      {
        "id": 1,
        "username": "admin",
        "nickname": "系统管理员",
        "avatar": "",
        "email": "admin@zhangclean.local",
        "phone": "13800000001",
        "role": "admin",
        "status": 1,
        "createdAt": "2026-11-01T01:00:00.000Z",
        "updatedAt": "2026-11-01T01:00:00.000Z"
      }
    ]
  }
}
```

- 修改时间：2026-12-03 16:00:00

---

### 11.12 修改用户

- 接口路径：`/api/admin/user/:id`
- HTTP 方法：`PUT`
- 请求参数：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| nickname | string | 否 | 昵称 |
| status | number | 否 | 1 正常 / 0 禁用 |
| role | string | 否 | `user` / `admin` |

请求示例：

```json
{ "nickname": "张三测试", "status": 1, "role": "user" }
```

- 响应格式（成功）：

```json
{
  "code": 0,
  "msg": "修改成功",
  "data": {
    "user": { "id": 3, "username": "zhangsan", "nickname": "张三测试", "role": "user" }
  }
}
```

- 响应格式（失败）：

```json
{ "code": 1, "msg": "用户不存在", "data": {} }
```

```json
{ "code": 1, "msg": "角色只能是 user 或 admin", "data": {} }
```

- 修改时间：2026-12-03 16:00:00

---

### 11.13 删除用户

- 接口路径：`/api/admin/user/:id`
- HTTP 方法：`DELETE`
- 请求参数：路径参数 `id`；禁止删除当前登录用户

请求示例：

```
DELETE /api/admin/user/9
```

- 响应格式（成功）：

```json
{ "code": 0, "msg": "删除成功", "data": {} }
```

- 响应格式（失败）：

```json
{ "code": 1, "msg": "不能删除当前登录用户", "data": {} }
```

```json
{ "code": 1, "msg": "用户不存在", "data": {} }
```

- 修改时间：2026-12-03 16:00:00



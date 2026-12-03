/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash
 * 说明：后端服务入口，负责 Express 初始化、中间件、静态托管与端口监听
 */
const zhang_path = require('path');
const zhang_express = require('express');
const zhang_cors = require('cors');

require('dotenv').config({ path: zhang_path.join(__dirname, '.env') });

const zhang_app = zhang_express();
const zhang_port = 9312;

// 跨域：全开放
zhang_app.use(zhang_cors());

// 请求体解析
zhang_app.use(zhang_express.json());
zhang_app.use(zhang_express.urlencoded({ extended: true }));

// 托管前端静态资源
zhang_app.use(zhang_express.static(zhang_path.join(__dirname, '..', 'frontend')));

// 业务接口（统一 /api 前缀）
zhang_app.use('/api/database', require('./routes/zhang_database'));
zhang_app.use('/api/clean', require('./routes/zhang_clean'));
zhang_app.use('/api/category', require('./routes/zhang_category'));
zhang_app.use('/api/article', require('./routes/zhang_article'));
zhang_app.use('/api/user', require('./routes/zhang_user'));
zhang_app.use('/api/favorite', require('./routes/zhang_favorite'));
zhang_app.use('/api/admin', require('./routes/zhang_admin'));

// /api 下未匹配到的请求统一返回 JSON
zhang_app.use('/api', (zhang_req, zhang_res) => {
  zhang_res.status(404).json({ code: 404, msg: '接口不存在', data: {} });
});

// 统一错误处理
zhang_app.use((zhang_err, zhang_req, zhang_res, zhang_next) => {
  console.error('[zhang] 服务异常：', zhang_err);
  zhang_res.status(500).json({ code: 500, msg: '服务器内部错误', data: {} });
});

zhang_app.listen(zhang_port, () => {
  console.log(`[zhang] 服务已启动：http://localhost:${zhang_port}`);
});

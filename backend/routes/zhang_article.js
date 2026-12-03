/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-03 | 大模型：DeepSeek-V4.1-Flash
 * 说明：公开文章路由，统一挂载在 /api/article 下
 */
const zhang_express = require('express');
const zhang_controller = require('../controllers/zhang_article_controller');

const zhang_router = zhang_express.Router();

// 文章列表
zhang_router.get('/list', zhang_controller.zhang_list);
// 文章详情
zhang_router.get('/detail', zhang_controller.zhang_detail);
// 文章搜索
zhang_router.get('/search', zhang_controller.zhang_search);

module.exports = zhang_router;

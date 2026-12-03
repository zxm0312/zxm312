/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-03 | 大模型：DeepSeek-V4.1-Flash
 * 说明：公开分类路由，统一挂载在 /api/category 下
 */
const zhang_express = require('express');
const zhang_controller = require('../controllers/zhang_category_controller');

const zhang_router = zhang_express.Router();

// 分类列表
zhang_router.get('/list', zhang_controller.zhang_list);

module.exports = zhang_router;

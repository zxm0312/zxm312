/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-03 | 大模型：DeepSeek-V4.1-Flash
 * 说明：文章收藏路由，统一挂载在 /api/favorite 下
 */
const zhang_express = require('express');
const zhang_controller = require('../controllers/zhang_favorite_controller');
const { zhang_requireAuth } = require('../middlewares/zhang_auth');

const zhang_router = zhang_express.Router();

// 切换收藏（需登录）
zhang_router.post('/toggle', zhang_requireAuth, zhang_controller.zhang_toggle);
// 收藏列表（需登录）
zhang_router.get('/list', zhang_requireAuth, zhang_controller.zhang_list);

module.exports = zhang_router;

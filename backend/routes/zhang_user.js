/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-03 | 大模型：DeepSeek-V4.1-Flash
 * 说明：用户路由，统一挂载在 /api/user 下
 */
const zhang_express = require('express');
const zhang_controller = require('../controllers/zhang_user_controller');
const { zhang_requireAuth } = require('../middlewares/zhang_auth');

const zhang_router = zhang_express.Router();

// 注册
zhang_router.post('/register', zhang_controller.zhang_register);
// 登录
zhang_router.post('/login', zhang_controller.zhang_login);
// 当前登录用户信息
zhang_router.get('/info', zhang_requireAuth, zhang_controller.zhang_info);

module.exports = zhang_router;

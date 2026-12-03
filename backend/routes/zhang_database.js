/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash
 * 说明：数据库相关路由，统一挂载在 /api/database 下
 */
const zhang_express = require('express');
const { zhang_checkDatabase } = require('../controllers/zhang_database_controller');

const zhang_router = zhang_express.Router();

// 测试数据库连接
zhang_router.post('/test', zhang_checkDatabase);

module.exports = zhang_router;

/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-01 | 大模型：DeepSeek-V4.1-Flash
 * 说明：重复文本清理路由，统一挂载在 /api/clean 下
 */
const zhang_express = require('express');
const zhang_controller = require('../controllers/zhang_clean_controller');

const zhang_router = zhang_express.Router();

// 识别重复文本
zhang_router.post('/detect', zhang_controller.zhang_detect);
// 历史批次
zhang_router.get('/history', zhang_controller.zhang_history);
// 批次详情
zhang_router.get('/batch/:batchCode', zhang_controller.zhang_getDetail);
// 导出（original / cleaned / report）
zhang_router.get('/export/:batchCode', zhang_controller.zhang_export);
// 应用清理
zhang_router.post('/apply', zhang_controller.zhang_apply);
// 驳回误判
zhang_router.post('/reject', zhang_controller.zhang_reject);
// 回滚
zhang_router.post('/rollback', zhang_controller.zhang_rollback);

module.exports = zhang_router;

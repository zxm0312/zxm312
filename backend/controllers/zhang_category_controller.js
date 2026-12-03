/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-03 | 大模型：DeepSeek-V4.1-Flash
 * 说明：公开分类控制器
 */
const zhang_model = require('../models/zhang_category_model');

// GET /api/category/list
async function zhang_list(zhang_req, zhang_res) {
  try {
    const zhang_list = await zhang_model.zhang_listEnabled();
    zhang_res.json({ code: 0, msg: '获取成功', data: { list: zhang_list } });
  } catch (zhang_err) {
    console.error('[zhang] 获取分类失败：', zhang_err);
    zhang_res.json({ code: 1, msg: `获取分类失败：${zhang_err.message || '服务异常'}`, data: {} });
  }
}

module.exports = { zhang_list };

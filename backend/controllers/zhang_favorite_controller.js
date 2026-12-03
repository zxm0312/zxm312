/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-03 | 大模型：DeepSeek-V4.1-Flash
 * 说明：文章收藏控制器（切换收藏 / 收藏列表）
 */
const zhang_favoriteModel = require('../models/zhang_favorite_model');
const zhang_articleModel = require('../models/zhang_article_model');

// POST /api/favorite/toggle
async function zhang_toggle(zhang_req, zhang_res) {
  const zhang_articleId = parseInt((zhang_req.body || {}).articleId, 10);
  if (!zhang_articleId) {
    zhang_res.json({ code: 1, msg: '参数错误：缺少文章 ID', data: {} });
    return;
  }

  try {
    const zhang_article = await zhang_articleModel.zhang_getAdminDetail(zhang_articleId);
    if (!zhang_article) {
      zhang_res.json({ code: 1, msg: '文章不存在', data: {} });
      return;
    }

    const zhang_favorited = await zhang_favoriteModel.zhang_toggle(zhang_req.zhang_auth.uid, zhang_articleId);
    zhang_res.json({
      code: 0,
      msg: zhang_favorited ? '收藏成功' : '已取消收藏',
      data: { favorited: zhang_favorited }
    });
  } catch (zhang_err) {
    console.error('[zhang] 收藏操作失败：', zhang_err);
    zhang_res.json({ code: 1, msg: `收藏操作失败：${zhang_err.message || '服务异常'}`, data: {} });
  }
}

// GET /api/favorite/list
async function zhang_list(zhang_req, zhang_res) {
  try {
    const zhang_list = await zhang_favoriteModel.zhang_listByUser(zhang_req.zhang_auth.uid);
    zhang_res.json({ code: 0, msg: '获取成功', data: { list: zhang_list } });
  } catch (zhang_err) {
    console.error('[zhang] 获取收藏列表失败：', zhang_err);
    zhang_res.json({ code: 1, msg: `获取收藏列表失败：${zhang_err.message || '服务异常'}`, data: {} });
  }
}

module.exports = { zhang_toggle, zhang_list };

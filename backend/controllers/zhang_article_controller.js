/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-03 | 大模型：DeepSeek-V4.1-Flash
 * 说明：公开文章控制器（列表 / 详情 / 搜索）
 */
const zhang_model = require('../models/zhang_article_model');
const zhang_favoriteModel = require('../models/zhang_favorite_model');
const { zhang_getAuthUser } = require('../middlewares/zhang_auth');

function zhang_parsePage(zhang_query) {
  const zhang_page = Math.max(parseInt(zhang_query.page, 10) || 1, 1);
  const zhang_size = Math.min(Math.max(parseInt(zhang_query.size, 10) || 10, 1), 50);
  const zhang_categoryId = parseInt(zhang_query.categoryId, 10) || 0;
  return { page: zhang_page, size: zhang_size, categoryId: zhang_categoryId };
}

// GET /api/article/list?page=1&size=10&categoryId=
async function zhang_list(zhang_req, zhang_res) {
  const zhang_query = zhang_parsePage(zhang_req.query);
  try {
    const zhang_result = await zhang_model.zhang_listPublic(zhang_query);
    zhang_res.json({
      code: 0,
      msg: '获取成功',
      data: {
        total: zhang_result.total,
        page: zhang_query.page,
        size: zhang_query.size,
        list: zhang_result.list
      }
    });
  } catch (zhang_err) {
    console.error('[zhang] 获取文章列表失败：', zhang_err);
    zhang_res.json({ code: 1, msg: `获取文章列表失败：${zhang_err.message || '服务异常'}`, data: {} });
  }
}

// GET /api/article/detail?id=3
async function zhang_detail(zhang_req, zhang_res) {
  const zhang_id = parseInt(zhang_req.query.id, 10);
  if (!zhang_id) {
    zhang_res.json({ code: 1, msg: '文章不存在', data: {} });
    return;
  }

  try {
    await zhang_model.zhang_increaseViews(zhang_id);
    const zhang_detail = await zhang_model.zhang_getPublicDetail(zhang_id);
    if (!zhang_detail) {
      zhang_res.json({ code: 1, msg: '文章不存在', data: {} });
      return;
    }

    const zhang_auth = zhang_getAuthUser(zhang_req);
    let zhang_favorited = false;
    if (zhang_auth) {
      zhang_favorited = await zhang_favoriteModel.zhang_isFavorited(zhang_auth.uid, zhang_id);
    }

    zhang_res.json({
      code: 0,
      msg: '获取成功',
      data: {
        id: zhang_detail.id,
        title: zhang_detail.title,
        summary: zhang_detail.summary,
        cover: zhang_detail.cover,
        content: zhang_detail.content,
        categoryId: zhang_detail.categoryId,
        categoryName: zhang_detail.categoryName,
        views: zhang_detail.views,
        createdAt: zhang_detail.createdAt,
        favorited: zhang_favorited
      }
    });
  } catch (zhang_err) {
    console.error('[zhang] 获取文章详情失败：', zhang_err);
    zhang_res.json({ code: 1, msg: `获取文章详情失败：${zhang_err.message || '服务异常'}`, data: {} });
  }
}

// GET /api/article/search?kw=&page=1&size=10
async function zhang_search(zhang_req, zhang_res) {
  const zhang_query = zhang_parsePage(zhang_req.query);
  zhang_query.kw = String(zhang_req.query.kw || '').trim();

  try {
    const zhang_result = await zhang_model.zhang_searchPublic(zhang_query);
    zhang_res.json({
      code: 0,
      msg: '获取成功',
      data: {
        total: zhang_result.total,
        page: zhang_query.page,
        size: zhang_query.size,
        list: zhang_result.list
      }
    });
  } catch (zhang_err) {
    console.error('[zhang] 搜索文章失败：', zhang_err);
    zhang_res.json({ code: 1, msg: `搜索失败：${zhang_err.message || '服务异常'}`, data: {} });
  }
}

module.exports = { zhang_list, zhang_detail, zhang_search };

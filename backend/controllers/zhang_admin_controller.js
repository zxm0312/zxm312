/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-03 | 大模型：DeepSeek-V4.1-Flash
 * 说明：后台管理控制器（统计 / 文章 / 分类 / 用户）
 */
const zhang_adminModel = require('../models/zhang_admin_model');
const zhang_articleModel = require('../models/zhang_article_model');
const zhang_categoryModel = require('../models/zhang_category_model');
const zhang_userModel = require('../models/zhang_user_model');

function zhang_parsePage(zhang_query) {
  const zhang_page = Math.max(parseInt(zhang_query.page, 10) || 1, 1);
  const zhang_size = Math.min(Math.max(parseInt(zhang_query.size, 10) || 10, 1), 50);
  return { page: zhang_page, size: zhang_size };
}

function zhang_fail(zhang_res, zhang_msg) {
  zhang_res.json({ code: 1, msg: zhang_msg, data: {} });
}

function zhang_has(zhang_obj, zhang_key) {
  return Object.prototype.hasOwnProperty.call(zhang_obj, zhang_key);
}

function zhang_parseStatus(zhang_value, zhang_default) {
  if (zhang_value === undefined || zhang_value === null || zhang_value === '') {
    return zhang_default;
  }
  return Number(zhang_value) === 0 ? 0 : 1;
}

// GET /api/admin/stats/overview
async function zhang_statsOverview(zhang_req, zhang_res) {
  try {
    const zhang_data = await zhang_adminModel.zhang_overview();
    zhang_res.json({ code: 0, msg: '获取成功', data: zhang_data });
  } catch (zhang_err) {
    console.error('[zhang] 获取统计概览失败：', zhang_err);
    zhang_fail(zhang_res, `获取统计概览失败：${zhang_err.message || '服务异常'}`);
  }
}

// GET /api/admin/article/list
async function zhang_articleList(zhang_req, zhang_res) {
  const zhang_query = zhang_parsePage(zhang_req.query);
  zhang_query.kw = String(zhang_req.query.kw || '').trim();
  zhang_query.categoryId = parseInt(zhang_req.query.categoryId, 10) || 0;

  try {
    const zhang_result = await zhang_articleModel.zhang_listAdmin(zhang_query);
    zhang_res.json({
      code: 0,
      msg: '获取成功',
      data: { total: zhang_result.total, page: zhang_query.page, size: zhang_query.size, list: zhang_result.list }
    });
  } catch (zhang_err) {
    console.error('[zhang] 获取后台文章列表失败：', zhang_err);
    zhang_fail(zhang_res, `获取文章列表失败：${zhang_err.message || '服务异常'}`);
  }
}

// GET /api/admin/article/detail
async function zhang_articleDetail(zhang_req, zhang_res) {
  const zhang_id = parseInt(zhang_req.query.id, 10);
  if (!zhang_id) {
    zhang_fail(zhang_res, '文章不存在');
    return;
  }

  try {
    const zhang_article = await zhang_articleModel.zhang_getAdminDetail(zhang_id);
    if (!zhang_article) {
      zhang_fail(zhang_res, '文章不存在');
      return;
    }
    zhang_res.json({ code: 0, msg: '获取成功', data: { article: zhang_article } });
  } catch (zhang_err) {
    console.error('[zhang] 获取后台文章详情失败：', zhang_err);
    zhang_fail(zhang_res, `获取文章详情失败：${zhang_err.message || '服务异常'}`);
  }
}

// POST /api/admin/article/add
async function zhang_articleAdd(zhang_req, zhang_res) {
  const zhang_body = zhang_req.body || {};
  const zhang_title = String(zhang_body.title || '').trim();
  const zhang_categoryId = parseInt(zhang_body.categoryId, 10);

  if (!zhang_title) {
    zhang_fail(zhang_res, '请输入文章标题');
    return;
  }
  if (!zhang_categoryId) {
    zhang_fail(zhang_res, '请选择文章分类');
    return;
  }

  try {
    const zhang_category = await zhang_categoryModel.zhang_findById(zhang_categoryId);
    if (!zhang_category) {
      zhang_fail(zhang_res, '文章分类不存在');
      return;
    }

    const zhang_article = await zhang_articleModel.zhang_createArticle({
      categoryId: zhang_categoryId,
      title: zhang_title,
      summary: String(zhang_body.summary || '').trim(),
      cover: String(zhang_body.cover || '').trim(),
      content: String(zhang_body.content || ''),
      status: zhang_parseStatus(zhang_body.status, 1)
    });
    zhang_res.json({ code: 0, msg: '新增成功', data: { article: zhang_article } });
  } catch (zhang_err) {
    console.error('[zhang] 新增文章失败：', zhang_err);
    if (zhang_err.code === 'ER_DUP_ENTRY') {
      zhang_fail(zhang_res, '文章标题已存在');
      return;
    }
    zhang_fail(zhang_res, `新增文章失败：${zhang_err.message || '服务异常'}`);
  }
}

// PUT /api/admin/article/:id
async function zhang_articleUpdate(zhang_req, zhang_res) {
  const zhang_id = parseInt(zhang_req.params.id, 10);
  const zhang_body = zhang_req.body || {};
  if (!zhang_id) {
    zhang_fail(zhang_res, '文章不存在');
    return;
  }

  try {
    const zhang_existing = await zhang_articleModel.zhang_getAdminDetail(zhang_id);
    if (!zhang_existing) {
      zhang_fail(zhang_res, '文章不存在');
      return;
    }

    const zhang_data = {};
    if (zhang_has(zhang_body, 'title')) {
      const zhang_title = String(zhang_body.title || '').trim();
      if (!zhang_title) {
        zhang_fail(zhang_res, '请输入文章标题');
        return;
      }
      zhang_data.title = zhang_title;
    }
    if (zhang_has(zhang_body, 'summary')) {
      zhang_data.summary = String(zhang_body.summary || '').trim();
    }
    if (zhang_has(zhang_body, 'cover')) {
      zhang_data.cover = String(zhang_body.cover || '').trim();
    }
    if (zhang_has(zhang_body, 'content')) {
      zhang_data.content = String(zhang_body.content || '');
    }
    if (zhang_has(zhang_body, 'categoryId')) {
      const zhang_categoryId = parseInt(zhang_body.categoryId, 10);
      const zhang_category = zhang_categoryId ? await zhang_categoryModel.zhang_findById(zhang_categoryId) : null;
      if (!zhang_category) {
        zhang_fail(zhang_res, '文章分类不存在');
        return;
      }
      zhang_data.categoryId = zhang_categoryId;
    }
    if (zhang_has(zhang_body, 'status')) {
      zhang_data.status = zhang_parseStatus(zhang_body.status, 1);
    }

    const zhang_article = await zhang_articleModel.zhang_updateArticle(zhang_id, zhang_data);
    zhang_res.json({ code: 0, msg: '修改成功', data: { article: zhang_article } });
  } catch (zhang_err) {
    console.error('[zhang] 修改文章失败：', zhang_err);
    if (zhang_err.code === 'ER_DUP_ENTRY') {
      zhang_fail(zhang_res, '文章标题已存在');
      return;
    }
    zhang_fail(zhang_res, `修改文章失败：${zhang_err.message || '服务异常'}`);
  }
}

// DELETE /api/admin/article/:id
async function zhang_articleDelete(zhang_req, zhang_res) {
  const zhang_id = parseInt(zhang_req.params.id, 10);
  if (!zhang_id) {
    zhang_fail(zhang_res, '文章不存在');
    return;
  }

  try {
    const zhang_deleted = await zhang_articleModel.zhang_deleteArticle(zhang_id);
    if (!zhang_deleted) {
      zhang_fail(zhang_res, '文章不存在');
      return;
    }
    zhang_res.json({ code: 0, msg: '删除成功', data: {} });
  } catch (zhang_err) {
    console.error('[zhang] 删除文章失败：', zhang_err);
    zhang_fail(zhang_res, `删除文章失败：${zhang_err.message || '服务异常'}`);
  }
}

// GET /api/admin/category/list
async function zhang_categoryList(zhang_req, zhang_res) {
  const zhang_query = zhang_parsePage(zhang_req.query);
  zhang_query.kw = String(zhang_req.query.kw || '').trim();

  try {
    const zhang_result = await zhang_categoryModel.zhang_listAdmin(zhang_query);
    zhang_res.json({
      code: 0,
      msg: '获取成功',
      data: { total: zhang_result.total, page: zhang_query.page, size: zhang_query.size, list: zhang_result.list }
    });
  } catch (zhang_err) {
    console.error('[zhang] 获取后台分类列表失败：', zhang_err);
    zhang_fail(zhang_res, `获取分类列表失败：${zhang_err.message || '服务异常'}`);
  }
}

// POST /api/admin/category/add
async function zhang_categoryAdd(zhang_req, zhang_res) {
  const zhang_body = zhang_req.body || {};
  const zhang_name = String(zhang_body.name || '').trim();
  if (!zhang_name) {
    zhang_fail(zhang_res, '请输入分类名称');
    return;
  }

  try {
    const zhang_category = await zhang_categoryModel.zhang_createCategory({
      name: zhang_name,
      sort: parseInt(zhang_body.sort, 10) || 0,
      status: zhang_parseStatus(zhang_body.status, 1)
    });
    zhang_res.json({ code: 0, msg: '新增成功', data: { category: { id: zhang_category.zhang_id, name: zhang_category.zhang_name, sort: zhang_category.zhang_sort, status: zhang_category.zhang_status } } });
  } catch (zhang_err) {
    console.error('[zhang] 新增分类失败：', zhang_err);
    if (zhang_err.code === 'ER_DUP_ENTRY') {
      zhang_fail(zhang_res, '分类名称已存在');
      return;
    }
    zhang_fail(zhang_res, `新增分类失败：${zhang_err.message || '服务异常'}`);
  }
}

// PUT /api/admin/category/:id
async function zhang_categoryUpdate(zhang_req, zhang_res) {
  const zhang_id = parseInt(zhang_req.params.id, 10);
  const zhang_body = zhang_req.body || {};
  if (!zhang_id) {
    zhang_fail(zhang_res, '分类不存在');
    return;
  }

  try {
    const zhang_existing = await zhang_categoryModel.zhang_findById(zhang_id);
    if (!zhang_existing) {
      zhang_fail(zhang_res, '分类不存在');
      return;
    }

    const zhang_data = {};
    if (zhang_has(zhang_body, 'name')) {
      const zhang_name = String(zhang_body.name || '').trim();
      if (!zhang_name) {
        zhang_fail(zhang_res, '请输入分类名称');
        return;
      }
      zhang_data.name = zhang_name;
    }
    if (zhang_has(zhang_body, 'sort')) {
      zhang_data.sort = parseInt(zhang_body.sort, 10) || 0;
    }
    if (zhang_has(zhang_body, 'status')) {
      zhang_data.status = zhang_parseStatus(zhang_body.status, 1);
    }

    const zhang_category = await zhang_categoryModel.zhang_updateCategory(zhang_id, zhang_data);
    zhang_res.json({
      code: 0,
      msg: '修改成功',
      data: {
        category: {
          id: zhang_category.zhang_id,
          name: zhang_category.zhang_name,
          sort: zhang_category.zhang_sort,
          status: zhang_category.zhang_status
        }
      }
    });
  } catch (zhang_err) {
    console.error('[zhang] 修改分类失败：', zhang_err);
    if (zhang_err.code === 'ER_DUP_ENTRY') {
      zhang_fail(zhang_res, '分类名称已存在');
      return;
    }
    zhang_fail(zhang_res, `修改分类失败：${zhang_err.message || '服务异常'}`);
  }
}

// DELETE /api/admin/category/:id
async function zhang_categoryDelete(zhang_req, zhang_res) {
  const zhang_id = parseInt(zhang_req.params.id, 10);
  if (!zhang_id) {
    zhang_fail(zhang_res, '分类不存在');
    return;
  }

  try {
    const zhang_deleted = await zhang_categoryModel.zhang_deleteCategory(zhang_id);
    if (!zhang_deleted) {
      zhang_fail(zhang_res, '分类不存在');
      return;
    }
    zhang_res.json({ code: 0, msg: '删除成功', data: {} });
  } catch (zhang_err) {
    console.error('[zhang] 删除分类失败：', zhang_err);
    zhang_fail(zhang_res, `删除分类失败：${zhang_err.message || '服务异常'}`);
  }
}

// GET /api/admin/user/list
async function zhang_userList(zhang_req, zhang_res) {
  const zhang_query = zhang_parsePage(zhang_req.query);
  zhang_query.kw = String(zhang_req.query.kw || '').trim();

  try {
    const zhang_result = await zhang_userModel.zhang_listUsers(zhang_query);
    zhang_res.json({
      code: 0,
      msg: '获取成功',
      data: { total: zhang_result.total, page: zhang_query.page, size: zhang_query.size, list: zhang_result.list }
    });
  } catch (zhang_err) {
    console.error('[zhang] 获取用户列表失败：', zhang_err);
    zhang_fail(zhang_res, `获取用户列表失败：${zhang_err.message || '服务异常'}`);
  }
}

// PUT /api/admin/user/:id
async function zhang_userUpdate(zhang_req, zhang_res) {
  const zhang_id = parseInt(zhang_req.params.id, 10);
  const zhang_body = zhang_req.body || {};
  if (!zhang_id) {
    zhang_fail(zhang_res, '用户不存在');
    return;
  }

  try {
    const zhang_existing = await zhang_userModel.zhang_findById(zhang_id);
    if (!zhang_existing) {
      zhang_fail(zhang_res, '用户不存在');
      return;
    }

    const zhang_data = {};
    if (zhang_has(zhang_body, 'nickname')) {
      const zhang_nickname = String(zhang_body.nickname || '').trim();
      if (!zhang_nickname) {
        zhang_fail(zhang_res, '昵称不能为空');
        return;
      }
      zhang_data.nickname = zhang_nickname;
    }
    if (zhang_has(zhang_body, 'status')) {
      zhang_data.status = zhang_parseStatus(zhang_body.status, 1);
    }
    if (zhang_has(zhang_body, 'role')) {
      if (zhang_body.role !== 'user' && zhang_body.role !== 'admin') {
        zhang_fail(zhang_res, '角色只能是 user 或 admin');
        return;
      }
      zhang_data.role = zhang_body.role;
    }

    const zhang_row = await zhang_userModel.zhang_updateUser(zhang_id, zhang_data);
    if (!zhang_row) {
      zhang_fail(zhang_res, '用户不存在');
      return;
    }
    zhang_res.json({ code: 0, msg: '修改成功', data: { user: zhang_userModel.zhang_toUser(zhang_row) } });
  } catch (zhang_err) {
    console.error('[zhang] 修改用户失败：', zhang_err);
    zhang_fail(zhang_res, `修改用户失败：${zhang_err.message || '服务异常'}`);
  }
}

// DELETE /api/admin/user/:id
async function zhang_userDelete(zhang_req, zhang_res) {
  const zhang_id = parseInt(zhang_req.params.id, 10);
  if (!zhang_id) {
    zhang_fail(zhang_res, '用户不存在');
    return;
  }
  if (zhang_id === zhang_req.zhang_auth.uid) {
    zhang_fail(zhang_res, '不能删除当前登录用户');
    return;
  }

  try {
    const zhang_deleted = await zhang_userModel.zhang_deleteUser(zhang_id);
    if (!zhang_deleted) {
      zhang_fail(zhang_res, '用户不存在');
      return;
    }
    zhang_res.json({ code: 0, msg: '删除成功', data: {} });
  } catch (zhang_err) {
    console.error('[zhang] 删除用户失败：', zhang_err);
    zhang_fail(zhang_res, `删除用户失败：${zhang_err.message || '服务异常'}`);
  }
}

module.exports = {
  zhang_statsOverview,
  zhang_articleList,
  zhang_articleDetail,
  zhang_articleAdd,
  zhang_articleUpdate,
  zhang_articleDelete,
  zhang_categoryList,
  zhang_categoryAdd,
  zhang_categoryUpdate,
  zhang_categoryDelete,
  zhang_userList,
  zhang_userUpdate,
  zhang_userDelete
};

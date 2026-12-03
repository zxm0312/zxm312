/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-03 | 大模型：DeepSeek-V4.1-Flash
 * 说明：文章数据访问层（前台列表 / 详情 / 搜索 / 后台管理）
 */
const zhang_pool = require('../config/zhang_db');

const zhang_SELECT_BASE = `SELECT a.zhang_id, a.zhang_category_id, c.zhang_name AS zhang_category_name,
       a.zhang_title, a.zhang_summary, a.zhang_cover, a.zhang_views, a.zhang_status,
       a.zhang_created_at, a.zhang_updated_at, a.zhang_content
  FROM zhang_article a
  LEFT JOIN zhang_category c ON c.zhang_id = a.zhang_category_id`;

function zhang_toListItem(zhang_row) {
  return {
    id: zhang_row.zhang_id,
    title: zhang_row.zhang_title,
    summary: zhang_row.zhang_summary || '',
    cover: zhang_row.zhang_cover || '',
    categoryId: zhang_row.zhang_category_id,
    categoryName: zhang_row.zhang_category_name || '',
    views: zhang_row.zhang_views,
    createdAt: zhang_row.zhang_created_at
  };
}

function zhang_toDetail(zhang_row) {
  return {
    id: zhang_row.zhang_id,
    title: zhang_row.zhang_title,
    summary: zhang_row.zhang_summary || '',
    cover: zhang_row.zhang_cover || '',
    content: zhang_row.zhang_content || '',
    categoryId: zhang_row.zhang_category_id,
    categoryName: zhang_row.zhang_category_name || '',
    views: zhang_row.zhang_views,
    createdAt: zhang_row.zhang_created_at,
    status: zhang_row.zhang_status,
    updatedAt: zhang_row.zhang_updated_at
  };
}

async function zhang_listPublic(zhang_query) {
  const zhang_where = ['a.zhang_status = 1'];
  const zhang_params = [];

  if (zhang_query.categoryId) {
    zhang_where.push('a.zhang_category_id = ?');
    zhang_params.push(zhang_query.categoryId);
  }

  const zhang_whereSql = `WHERE ${zhang_where.join(' AND ')}`;
  const [zhang_countRows] = await zhang_pool.query(
    `SELECT COUNT(*) AS total FROM zhang_article a ${zhang_whereSql}`,
    zhang_params
  );
  const [zhang_rows] = await zhang_pool.query(
    `${zhang_SELECT_BASE}
     ${zhang_whereSql}
     ORDER BY a.zhang_id DESC
     LIMIT ? OFFSET ?`,
    zhang_params.concat([zhang_query.size, (zhang_query.page - 1) * zhang_query.size])
  );

  return { total: zhang_countRows[0].total, list: zhang_rows.map(zhang_toListItem) };
}

async function zhang_searchPublic(zhang_query) {
  const zhang_like = `%${zhang_query.kw}%`;
  const zhang_whereSql = 'WHERE a.zhang_status = 1 AND (a.zhang_title LIKE ? OR a.zhang_summary LIKE ?)';
  const zhang_params = [zhang_like, zhang_like];

  const [zhang_countRows] = await zhang_pool.query(
    `SELECT COUNT(*) AS total FROM zhang_article a ${zhang_whereSql}`,
    zhang_params
  );
  const [zhang_rows] = await zhang_pool.query(
    `${zhang_SELECT_BASE}
     ${zhang_whereSql}
     ORDER BY a.zhang_id DESC
     LIMIT ? OFFSET ?`,
    zhang_params.concat([zhang_query.size, (zhang_query.page - 1) * zhang_query.size])
  );

  return { total: zhang_countRows[0].total, list: zhang_rows.map(zhang_toListItem) };
}

async function zhang_getPublicDetail(zhang_id) {
  const [zhang_rows] = await zhang_pool.query(
    `${zhang_SELECT_BASE} WHERE a.zhang_id = ? AND a.zhang_status = 1 LIMIT 1`,
    [zhang_id]
  );
  return zhang_rows[0] ? zhang_toDetail(zhang_rows[0]) : null;
}

async function zhang_increaseViews(zhang_id) {
  await zhang_pool.query(
    'UPDATE zhang_article SET zhang_views = zhang_views + 1 WHERE zhang_id = ? AND zhang_status = 1',
    [zhang_id]
  );
}

async function zhang_listAdmin(zhang_query) {
  const zhang_where = [];
  const zhang_params = [];

  if (zhang_query.kw) {
    zhang_where.push('a.zhang_title LIKE ?');
    zhang_params.push(`%${zhang_query.kw}%`);
  }
  if (zhang_query.categoryId) {
    zhang_where.push('a.zhang_category_id = ?');
    zhang_params.push(zhang_query.categoryId);
  }

  const zhang_whereSql = zhang_where.length ? `WHERE ${zhang_where.join(' AND ')}` : '';
  const [zhang_countRows] = await zhang_pool.query(
    `SELECT COUNT(*) AS total FROM zhang_article a ${zhang_whereSql}`,
    zhang_params
  );
  const [zhang_rows] = await zhang_pool.query(
    `${zhang_SELECT_BASE}
     ${zhang_whereSql}
     ORDER BY a.zhang_id DESC
     LIMIT ? OFFSET ?`,
    zhang_params.concat([zhang_query.size, (zhang_query.page - 1) * zhang_query.size])
  );

  return {
    total: zhang_countRows[0].total,
    list: zhang_rows.map(function (zhang_row) {
      const zhang_item = zhang_toListItem(zhang_row);
      zhang_item.status = zhang_row.zhang_status;
      zhang_item.updatedAt = zhang_row.zhang_updated_at;
      return zhang_item;
    })
  };
}

async function zhang_getAdminDetail(zhang_id) {
  const [zhang_rows] = await zhang_pool.query(
    `${zhang_SELECT_BASE} WHERE a.zhang_id = ? LIMIT 1`,
    [zhang_id]
  );
  return zhang_rows[0] ? zhang_toDetail(zhang_rows[0]) : null;
}

async function zhang_createArticle(zhang_data) {
  const [zhang_result] = await zhang_pool.query(
    `INSERT INTO zhang_article
      (zhang_category_id, zhang_title, zhang_summary, zhang_cover, zhang_content, zhang_status)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      zhang_data.categoryId,
      zhang_data.title,
      zhang_data.summary,
      zhang_data.cover,
      zhang_data.content,
      zhang_data.status
    ]
  );
  return zhang_getAdminDetail(zhang_result.insertId);
}

async function zhang_updateArticle(zhang_id, zhang_data) {
  const zhang_sets = [];
  const zhang_params = [];

  if (zhang_data.title !== undefined) {
    zhang_sets.push('zhang_title = ?');
    zhang_params.push(zhang_data.title);
  }
  if (zhang_data.summary !== undefined) {
    zhang_sets.push('zhang_summary = ?');
    zhang_params.push(zhang_data.summary);
  }
  if (zhang_data.cover !== undefined) {
    zhang_sets.push('zhang_cover = ?');
    zhang_params.push(zhang_data.cover);
  }
  if (zhang_data.content !== undefined) {
    zhang_sets.push('zhang_content = ?');
    zhang_params.push(zhang_data.content);
  }
  if (zhang_data.categoryId !== undefined) {
    zhang_sets.push('zhang_category_id = ?');
    zhang_params.push(zhang_data.categoryId);
  }
  if (zhang_data.status !== undefined) {
    zhang_sets.push('zhang_status = ?');
    zhang_params.push(zhang_data.status);
  }
  if (!zhang_sets.length) {
    return zhang_getAdminDetail(zhang_id);
  }

  zhang_params.push(zhang_id);
  const [zhang_result] = await zhang_pool.query(
    `UPDATE zhang_article SET ${zhang_sets.join(', ')} WHERE zhang_id = ?`,
    zhang_params
  );
  if (!zhang_result.affectedRows) {
    return null;
  }
  return zhang_getAdminDetail(zhang_id);
}

async function zhang_deleteArticle(zhang_id) {
  const [zhang_result] = await zhang_pool.query('DELETE FROM zhang_article WHERE zhang_id = ?', [zhang_id]);
  return zhang_result.affectedRows > 0;
}

async function zhang_countAll() {
  const [zhang_rows] = await zhang_pool.query('SELECT COUNT(*) AS total FROM zhang_article');
  return zhang_rows[0].total;
}

module.exports = {
  zhang_listPublic,
  zhang_searchPublic,
  zhang_getPublicDetail,
  zhang_increaseViews,
  zhang_listAdmin,
  zhang_getAdminDetail,
  zhang_createArticle,
  zhang_updateArticle,
  zhang_deleteArticle,
  zhang_countAll
};

/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-03 | 大模型：DeepSeek-V4.1-Flash
 * 说明：文章分类数据访问层
 */
const zhang_pool = require('../config/zhang_db');

async function zhang_listEnabled() {
  const [zhang_rows] = await zhang_pool.query(
    `SELECT zhang_id, zhang_name, zhang_sort
     FROM zhang_category
     WHERE zhang_status = 1
     ORDER BY zhang_sort ASC, zhang_id ASC`
  );
  return zhang_rows.map(function (zhang_row) {
    return { id: zhang_row.zhang_id, name: zhang_row.zhang_name, sort: zhang_row.zhang_sort };
  });
}

async function zhang_listAdmin(zhang_query) {
  const zhang_where = [];
  const zhang_params = [];

  if (zhang_query.kw) {
    zhang_where.push('zhang_name LIKE ?');
    zhang_params.push(`%${zhang_query.kw}%`);
  }

  const zhang_whereSql = zhang_where.length ? `WHERE ${zhang_where.join(' AND ')}` : '';
  const [zhang_countRows] = await zhang_pool.query(
    `SELECT COUNT(*) AS total FROM zhang_category ${zhang_whereSql}`,
    zhang_params
  );
  const [zhang_rows] = await zhang_pool.query(
    `SELECT zhang_id, zhang_name, zhang_sort, zhang_status, zhang_created_at
     FROM zhang_category ${zhang_whereSql}
     ORDER BY zhang_sort ASC, zhang_id ASC
     LIMIT ? OFFSET ?`,
    zhang_params.concat([zhang_query.size, (zhang_query.page - 1) * zhang_query.size])
  );

  return {
    total: zhang_countRows[0].total,
    list: zhang_rows.map(function (zhang_row) {
      return {
        id: zhang_row.zhang_id,
        name: zhang_row.zhang_name,
        sort: zhang_row.zhang_sort,
        status: zhang_row.zhang_status,
        createdAt: zhang_row.zhang_created_at
      };
    })
  };
}

async function zhang_findById(zhang_id) {
  const [zhang_rows] = await zhang_pool.query(
    'SELECT * FROM zhang_category WHERE zhang_id = ? LIMIT 1',
    [zhang_id]
  );
  return zhang_rows[0] || null;
}

async function zhang_createCategory(zhang_data) {
  const [zhang_result] = await zhang_pool.query(
    'INSERT INTO zhang_category (zhang_name, zhang_sort, zhang_status) VALUES (?, ?, ?)',
    [zhang_data.name, zhang_data.sort, zhang_data.status]
  );
  return zhang_findById(zhang_result.insertId);
}

async function zhang_updateCategory(zhang_id, zhang_data) {
  const zhang_sets = [];
  const zhang_params = [];

  if (zhang_data.name !== undefined) {
    zhang_sets.push('zhang_name = ?');
    zhang_params.push(zhang_data.name);
  }
  if (zhang_data.sort !== undefined) {
    zhang_sets.push('zhang_sort = ?');
    zhang_params.push(zhang_data.sort);
  }
  if (zhang_data.status !== undefined) {
    zhang_sets.push('zhang_status = ?');
    zhang_params.push(zhang_data.status);
  }
  if (!zhang_sets.length) {
    return zhang_findById(zhang_id);
  }

  zhang_params.push(zhang_id);
  const [zhang_result] = await zhang_pool.query(
    `UPDATE zhang_category SET ${zhang_sets.join(', ')} WHERE zhang_id = ?`,
    zhang_params
  );
  if (!zhang_result.affectedRows) {
    return null;
  }
  return zhang_findById(zhang_id);
}

async function zhang_deleteCategory(zhang_id) {
  const [zhang_result] = await zhang_pool.query('DELETE FROM zhang_category WHERE zhang_id = ?', [zhang_id]);
  return zhang_result.affectedRows > 0;
}

async function zhang_countAll() {
  const [zhang_rows] = await zhang_pool.query('SELECT COUNT(*) AS total FROM zhang_category');
  return zhang_rows[0].total;
}

module.exports = {
  zhang_listEnabled,
  zhang_listAdmin,
  zhang_findById,
  zhang_createCategory,
  zhang_updateCategory,
  zhang_deleteCategory,
  zhang_countAll
};

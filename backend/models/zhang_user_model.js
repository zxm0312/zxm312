/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-03 | 大模型：DeepSeek-V4.1-Flash
 * 说明：用户数据访问层（注册 / 登录 / 查询 / 后台维护）
 */
const zhang_crypto = require('crypto');
const zhang_pool = require('../config/zhang_db');

function zhang_hashPassword(zhang_password) {
  const zhang_salt = zhang_crypto.randomBytes(16);
  const zhang_hash = zhang_crypto.scryptSync(String(zhang_password), zhang_salt, 64);
  return `scrypt$${zhang_salt.toString('hex')}$${zhang_hash.toString('hex')}`;
}

function zhang_verifyPassword(zhang_password, zhang_stored) {
  const zhang_parts = String(zhang_stored || '').split('$');
  if (zhang_parts.length !== 3 || zhang_parts[0] !== 'scrypt') {
    return false;
  }
  const zhang_salt = Buffer.from(zhang_parts[1], 'hex');
  const zhang_expected = Buffer.from(zhang_parts[2], 'hex');
  if (!zhang_salt.length || !zhang_expected.length) {
    return false;
  }
  const zhang_actual = zhang_crypto.scryptSync(String(zhang_password), zhang_salt, zhang_expected.length);
  return zhang_crypto.timingSafeEqual(zhang_expected, zhang_actual);
}

function zhang_toUser(zhang_row) {
  return {
    id: zhang_row.zhang_id,
    username: zhang_row.zhang_username,
    nickname: zhang_row.zhang_nickname,
    avatar: zhang_row.zhang_avatar || '',
    email: zhang_row.zhang_email || '',
    phone: zhang_row.zhang_phone || '',
    role: zhang_row.zhang_role,
    createdAt: zhang_row.zhang_created_at
  };
}

async function zhang_findByUsername(zhang_username) {
  const [zhang_rows] = await zhang_pool.query(
    'SELECT * FROM zhang_user WHERE zhang_username = ? LIMIT 1',
    [zhang_username]
  );
  return zhang_rows[0] || null;
}

async function zhang_findById(zhang_id) {
  const [zhang_rows] = await zhang_pool.query(
    'SELECT * FROM zhang_user WHERE zhang_id = ? LIMIT 1',
    [zhang_id]
  );
  return zhang_rows[0] || null;
}

async function zhang_createUser(zhang_data) {
  const [zhang_result] = await zhang_pool.query(
    `INSERT INTO zhang_user
      (zhang_username, zhang_password, zhang_nickname, zhang_avatar, zhang_email, zhang_phone, zhang_role, zhang_status)
     VALUES (?, ?, ?, ?, ?, ?, 'user', 1)`,
    [
      zhang_data.username,
      zhang_hashPassword(zhang_data.password),
      zhang_data.nickname || zhang_data.username,
      zhang_data.avatar || null,
      zhang_data.email || null,
      zhang_data.phone || null
    ]
  );
  return zhang_findById(zhang_result.insertId);
}

async function zhang_listUsers(zhang_query) {
  const zhang_page = zhang_query.page;
  const zhang_size = zhang_query.size;
  const zhang_where = [];
  const zhang_params = [];

  if (zhang_query.kw) {
    zhang_where.push('(zhang_username LIKE ? OR zhang_nickname LIKE ?)');
    const zhang_like = `%${zhang_query.kw}%`;
    zhang_params.push(zhang_like, zhang_like);
  }

  const zhang_whereSql = zhang_where.length ? `WHERE ${zhang_where.join(' AND ')}` : '';
  const [zhang_countRows] = await zhang_pool.query(
    `SELECT COUNT(*) AS total FROM zhang_user ${zhang_whereSql}`,
    zhang_params
  );
  const [zhang_rows] = await zhang_pool.query(
    `SELECT zhang_id, zhang_username, zhang_nickname, zhang_avatar, zhang_email, zhang_phone,
            zhang_role, zhang_status, zhang_created_at, zhang_updated_at
     FROM zhang_user ${zhang_whereSql}
     ORDER BY zhang_id ASC
     LIMIT ? OFFSET ?`,
    zhang_params.concat([zhang_size, (zhang_page - 1) * zhang_size])
  );

  const zhang_list = zhang_rows.map(function (zhang_row) {
    return {
      id: zhang_row.zhang_id,
      username: zhang_row.zhang_username,
      nickname: zhang_row.zhang_nickname,
      avatar: zhang_row.zhang_avatar || '',
      email: zhang_row.zhang_email || '',
      phone: zhang_row.zhang_phone || '',
      role: zhang_row.zhang_role,
      status: zhang_row.zhang_status,
      createdAt: zhang_row.zhang_created_at,
      updatedAt: zhang_row.zhang_updated_at
    };
  });

  return { total: zhang_countRows[0].total, list: zhang_list };
}

async function zhang_updateUser(zhang_id, zhang_data) {
  const zhang_sets = [];
  const zhang_params = [];

  if (zhang_data.nickname !== undefined) {
    zhang_sets.push('zhang_nickname = ?');
    zhang_params.push(zhang_data.nickname);
  }
  if (zhang_data.status !== undefined) {
    zhang_sets.push('zhang_status = ?');
    zhang_params.push(zhang_data.status);
  }
  if (zhang_data.role !== undefined) {
    zhang_sets.push('zhang_role = ?');
    zhang_params.push(zhang_data.role);
  }
  if (!zhang_sets.length) {
    return zhang_findById(zhang_id);
  }

  zhang_params.push(zhang_id);
  const [zhang_result] = await zhang_pool.query(
    `UPDATE zhang_user SET ${zhang_sets.join(', ')} WHERE zhang_id = ?`,
    zhang_params
  );
  if (!zhang_result.affectedRows) {
    return null;
  }
  return zhang_findById(zhang_id);
}

async function zhang_deleteUser(zhang_id) {
  const [zhang_result] = await zhang_pool.query('DELETE FROM zhang_user WHERE zhang_id = ?', [zhang_id]);
  return zhang_result.affectedRows > 0;
}

module.exports = {
  zhang_toUser,
  zhang_verifyPassword,
  zhang_findByUsername,
  zhang_findById,
  zhang_createUser,
  zhang_listUsers,
  zhang_updateUser,
  zhang_deleteUser
};

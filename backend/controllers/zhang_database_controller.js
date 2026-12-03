/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash
 * 说明：数据库连接测试控制器
 */
const { zhang_testConnection } = require('../models/zhang_database_model');

// 将 MySQL 常见错误转换为中文提示
function zhang_mapDbError(zhang_err) {
  const zhang_code = zhang_err.code || '';

  if (zhang_code === 'ER_ACCESS_DENIED_ERROR') {
    return '连接失败：用户名或密码错误';
  }
  if (zhang_code === 'ECONNREFUSED') {
    return '连接失败：MySQL 服务未启动或端口未开放';
  }
  if (zhang_code === 'ETIMEDOUT') {
    return '连接失败：连接数据库超时，请检查主机与网络';
  }
  if (zhang_code === 'ENOTFOUND' || zhang_code === 'EAI_AGAIN') {
    return '连接失败：无法解析数据库主机地址';
  }

  return `连接失败：${zhang_err.sqlMessage || zhang_err.message}`;
}

async function zhang_checkDatabase(zhang_req, zhang_res) {
  const { username, password } = zhang_req.body || {};

  if (!username || !password) {
    zhang_res.json({ code: 1, msg: '请输入用户名和密码', data: {} });
    return;
  }

  try {
    const zhang_info = await zhang_testConnection(String(username), String(password));

    zhang_res.json({
      code: 0,
      msg: zhang_info.databaseExists ? '数据库连接成功' : '连接成功，目标数据库尚未创建',
      data: zhang_info
    });
  } catch (zhang_err) {
    console.error('[zhang] 数据库连接失败：', zhang_err.code || '', zhang_err.message);
    zhang_res.json({
      code: 1,
      msg: zhang_mapDbError(zhang_err),
      data: { errno: zhang_err.code || '' }
    });
  }
}

module.exports = { zhang_checkDatabase };

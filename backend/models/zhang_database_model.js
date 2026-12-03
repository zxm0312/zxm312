/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash
 * 说明：数据库连接测试模型（按传入账号密码建立一次性 MySQL 连接）
 */
const zhang_path = require('path');
const zhang_mysql = require('mysql2/promise');

require('dotenv').config({ path: zhang_path.join(__dirname, '..', '.env') });

/**
 * 测试 MySQL 连接是否可用
 * @param {string} zhang_username 数据库用户名
 * @param {string} zhang_password 数据库密码
 * @returns {Promise<{host: string, database: string, databaseExists: boolean, version: string}>}
 */
async function zhang_testConnection(zhang_username, zhang_password) {
  const zhang_host = process.env.DB_HOST || '127.0.0.1';
  const zhang_dbName = process.env.DB_NAME || '';

  const zhang_connection = await zhang_mysql.createConnection({
    host: zhang_host,
    user: zhang_username,
    password: zhang_password,
    connectTimeout: 5000,
    charset: 'utf8mb4',
    // 本地 MySQL 8+ 默认 caching_sha2_password，需允许获取服务端公钥
    allowPublicKeyRetrieval: true
  });

  try {
    const [zhang_versionRows] = await zhang_connection.query('SELECT VERSION() AS version');
    const [zhang_schemaRows] = await zhang_connection.query(
      'SELECT SCHEMA_NAME AS name FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?',
      [zhang_dbName]
    );

    return {
      host: zhang_host,
      database: zhang_dbName,
      databaseExists: zhang_schemaRows.length > 0,
      version: zhang_versionRows[0].version
    };
  } finally {
    await zhang_connection.end();
  }
}

module.exports = { zhang_testConnection };

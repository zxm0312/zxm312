/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash
 * 说明：MySQL 连接池（凭据来自 backend/.env）
 */
const zhang_path = require('path');
const zhang_mysql = require('mysql2/promise');

require('dotenv').config({ path: zhang_path.join(__dirname, '..', '.env') });

const zhang_pool = zhang_mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  // 本地 MySQL 8+ 默认 caching_sha2_password，需允许获取服务端公钥
  allowPublicKeyRetrieval: true
});

module.exports = zhang_pool;

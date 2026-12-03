/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-03 | 大模型：DeepSeek-V4.1-Flash
 * 说明：后台统计数据访问层
 */
const zhang_pool = require('../config/zhang_db');

function zhang_formatDate(zhang_date) {
  const zhang_pad = function (zhang_v) { return String(zhang_v).padStart(2, '0'); };
  return `${zhang_date.getFullYear()}-${zhang_pad(zhang_date.getMonth() + 1)}-${zhang_pad(zhang_date.getDate())}`;
}

async function zhang_overview() {
  const [[zhang_userRows], [zhang_articleRows], [zhang_categoryRows], [zhang_taskRows]] = await Promise.all([
    zhang_pool.query('SELECT COUNT(*) AS total FROM zhang_user'),
    zhang_pool.query('SELECT COUNT(*) AS total FROM zhang_article'),
    zhang_pool.query('SELECT COUNT(*) AS total FROM zhang_category'),
    zhang_pool.query('SELECT COUNT(*) AS total FROM zhang_clean_batch')
  ]);

  const [zhang_trendRows] = await zhang_pool.query(
    `SELECT DATE_FORMAT(zhang_created_at, '%Y-%m-%d') AS zhang_date, COUNT(*) AS zhang_count
     FROM zhang_clean_batch
     WHERE zhang_created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
     GROUP BY DATE_FORMAT(zhang_created_at, '%Y-%m-%d')`
  );

  const zhang_countMap = new Map();
  zhang_trendRows.forEach(function (zhang_row) {
    zhang_countMap.set(zhang_row.zhang_date, Number(zhang_row.zhang_count));
  });

  const zhang_trend = [];
  const zhang_today = new Date();
  for (let zhang_i = 6; zhang_i >= 0; zhang_i -= 1) {
    const zhang_day = new Date(zhang_today.getFullYear(), zhang_today.getMonth(), zhang_today.getDate() - zhang_i);
    const zhang_key = zhang_formatDate(zhang_day);
    zhang_trend.push({ date: zhang_key, count: zhang_countMap.get(zhang_key) || 0 });
  }

  return {
    userCount: zhang_userRows[0].total,
    articleCount: zhang_articleRows[0].total,
    categoryCount: zhang_categoryRows[0].total,
    taskCount: zhang_taskRows[0].total,
    trend: zhang_trend
  };
}

module.exports = { zhang_overview };

/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-03 | 大模型：DeepSeek-V4.1-Flash
 * 说明：文章收藏数据访问层
 */
const zhang_pool = require('../config/zhang_db');

async function zhang_isFavorited(zhang_userId, zhang_articleId) {
  const [zhang_rows] = await zhang_pool.query(
    'SELECT zhang_id FROM zhang_favorite WHERE zhang_user_id = ? AND zhang_article_id = ? LIMIT 1',
    [zhang_userId, zhang_articleId]
  );
  return zhang_rows.length > 0;
}

async function zhang_toggle(zhang_userId, zhang_articleId) {
  if (await zhang_isFavorited(zhang_userId, zhang_articleId)) {
    await zhang_pool.query(
      'DELETE FROM zhang_favorite WHERE zhang_user_id = ? AND zhang_article_id = ?',
      [zhang_userId, zhang_articleId]
    );
    return false;
  }
  await zhang_pool.query(
    'INSERT IGNORE INTO zhang_favorite (zhang_user_id, zhang_article_id) VALUES (?, ?)',
    [zhang_userId, zhang_articleId]
  );
  return true;
}

async function zhang_listByUser(zhang_userId) {
  const [zhang_rows] = await zhang_pool.query(
    `SELECT a.zhang_id, a.zhang_title, a.zhang_summary, a.zhang_cover, a.zhang_category_id,
            c.zhang_name AS zhang_category_name, a.zhang_views, a.zhang_created_at,
            f.zhang_created_at AS zhang_favorite_at
     FROM zhang_favorite f
     JOIN zhang_article a ON a.zhang_id = f.zhang_article_id
     LEFT JOIN zhang_category c ON c.zhang_id = a.zhang_category_id
     WHERE f.zhang_user_id = ? AND a.zhang_status = 1
     ORDER BY f.zhang_id DESC`,
    [zhang_userId]
  );

  return zhang_rows.map(function (zhang_row) {
    return {
      id: zhang_row.zhang_id,
      title: zhang_row.zhang_title,
      summary: zhang_row.zhang_summary || '',
      cover: zhang_row.zhang_cover || '',
      categoryId: zhang_row.zhang_category_id,
      categoryName: zhang_row.zhang_category_name || '',
      views: zhang_row.zhang_views,
      createdAt: zhang_row.zhang_created_at,
      favorited: true,
      favoritedAt: zhang_row.zhang_favorite_at
    };
  });
}

module.exports = {
  zhang_isFavorited,
  zhang_toggle,
  zhang_listByUser
};

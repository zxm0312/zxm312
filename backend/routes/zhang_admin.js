/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-03 | 大模型：DeepSeek-V4.1-Flash
 * 说明：后台管理路由，统一挂载在 /api/admin 下，全部要求管理员权限
 */
const zhang_express = require('express');
const zhang_controller = require('../controllers/zhang_admin_controller');
const { zhang_requireAdmin } = require('../middlewares/zhang_auth');

const zhang_router = zhang_express.Router();

// 统一鉴权：未登录 401，非管理员 403
zhang_router.use(zhang_requireAdmin);

// 统计概览
zhang_router.get('/stats/overview', zhang_controller.zhang_statsOverview);

// 文章管理
zhang_router.get('/article/list', zhang_controller.zhang_articleList);
zhang_router.get('/article/detail', zhang_controller.zhang_articleDetail);
zhang_router.post('/article/add', zhang_controller.zhang_articleAdd);
zhang_router.put('/article/:id', zhang_controller.zhang_articleUpdate);
zhang_router.delete('/article/:id', zhang_controller.zhang_articleDelete);

// 分类管理
zhang_router.get('/category/list', zhang_controller.zhang_categoryList);
zhang_router.post('/category/add', zhang_controller.zhang_categoryAdd);
zhang_router.put('/category/:id', zhang_controller.zhang_categoryUpdate);
zhang_router.delete('/category/:id', zhang_controller.zhang_categoryDelete);

// 用户管理
zhang_router.get('/user/list', zhang_controller.zhang_userList);
zhang_router.put('/user/:id', zhang_controller.zhang_userUpdate);
zhang_router.delete('/user/:id', zhang_controller.zhang_userDelete);

module.exports = zhang_router;

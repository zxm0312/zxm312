/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-03 | 大模型：DeepSeek-V4.1-Flash
 * 说明：用户控制器（注册 / 登录 / 当前用户信息）
 */
const zhang_model = require('../models/zhang_user_model');
const { zhang_signToken } = require('../middlewares/zhang_auth');

const zhang_USERNAME_REG = /^[A-Za-z0-9_]{4,20}$/;

// POST /api/user/register
async function zhang_register(zhang_req, zhang_res) {
  const zhang_body = zhang_req.body || {};
  const zhang_username = String(zhang_body.username || '').trim();
  const zhang_password = String(zhang_body.password || '');

  if (!zhang_USERNAME_REG.test(zhang_username)) {
    zhang_res.json({ code: 1, msg: '用户名需为 4-20 位字母、数字或下划线', data: {} });
    return;
  }
  if (zhang_password.length < 6 || zhang_password.length > 20) {
    zhang_res.json({ code: 1, msg: '密码长度需为 6-20 位', data: {} });
    return;
  }

  try {
    const zhang_existing = await zhang_model.zhang_findByUsername(zhang_username);
    if (zhang_existing) {
      zhang_res.json({ code: 1, msg: '用户名已存在', data: {} });
      return;
    }

    const zhang_row = await zhang_model.zhang_createUser({
      username: zhang_username,
      password: zhang_password,
      nickname: String(zhang_body.nickname || '').trim() || zhang_username,
      email: String(zhang_body.email || '').trim(),
      phone: String(zhang_body.phone || '').trim()
    });
    const zhang_user = zhang_model.zhang_toUser(zhang_row);

    zhang_res.json({
      code: 0,
      msg: '注册成功',
      data: { token: zhang_signToken(zhang_user), user: zhang_user }
    });
  } catch (zhang_err) {
    console.error('[zhang] 用户注册失败：', zhang_err);
    if (zhang_err.code === 'ER_DUP_ENTRY') {
      zhang_res.json({ code: 1, msg: '用户名已存在', data: {} });
      return;
    }
    zhang_res.json({ code: 1, msg: `注册失败：${zhang_err.message || '服务异常'}`, data: {} });
  }
}

// POST /api/user/login
async function zhang_login(zhang_req, zhang_res) {
  const zhang_body = zhang_req.body || {};
  const zhang_username = String(zhang_body.username || '').trim();
  const zhang_password = String(zhang_body.password || '');

  if (!zhang_username || !zhang_password) {
    zhang_res.json({ code: 1, msg: '请输入用户名和密码', data: {} });
    return;
  }

  try {
    const zhang_row = await zhang_model.zhang_findByUsername(zhang_username);
    if (!zhang_row || !zhang_model.zhang_verifyPassword(zhang_password, zhang_row.zhang_password)) {
      zhang_res.json({ code: 1, msg: '用户名或密码错误', data: {} });
      return;
    }
    if (Number(zhang_row.zhang_status) !== 1) {
      zhang_res.json({ code: 1, msg: '账号已被禁用', data: {} });
      return;
    }

    const zhang_user = zhang_model.zhang_toUser(zhang_row);
    zhang_res.json({
      code: 0,
      msg: '登录成功',
      data: { token: zhang_signToken(zhang_user), user: zhang_user }
    });
  } catch (zhang_err) {
    console.error('[zhang] 用户登录失败：', zhang_err);
    zhang_res.json({ code: 1, msg: `登录失败：${zhang_err.message || '服务异常'}`, data: {} });
  }
}

// GET /api/user/info
async function zhang_info(zhang_req, zhang_res) {
  try {
    const zhang_row = await zhang_model.zhang_findById(zhang_req.zhang_auth.uid);
    if (!zhang_row) {
      zhang_res.json({ code: 401, msg: '未登录或登录已过期', data: {} });
      return;
    }
    if (Number(zhang_row.zhang_status) !== 1) {
      zhang_res.json({ code: 401, msg: '账号已被禁用', data: {} });
      return;
    }
    zhang_res.json({ code: 0, msg: '获取成功', data: { user: zhang_model.zhang_toUser(zhang_row) } });
  } catch (zhang_err) {
    console.error('[zhang] 获取用户信息失败：', zhang_err);
    zhang_res.json({ code: 1, msg: `获取用户信息失败：${zhang_err.message || '服务异常'}`, data: {} });
  }
}

module.exports = { zhang_register, zhang_login, zhang_info };

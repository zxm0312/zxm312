/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-03 | 大模型：DeepSeek-V4.1-Flash
 * 说明：鉴权中间件，签发与校验 HMAC-SHA256 令牌
 */
const zhang_crypto = require('crypto');

const zhang_TOKEN_TTL = 7 * 24 * 60 * 60 * 1000;

function zhang_getSecret() {
  return process.env.AUTH_SECRET || 'zhang_repeat_cleaner_2026';
}

function zhang_base64url(zhang_buffer) {
  return Buffer.from(zhang_buffer)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function zhang_sign(zhang_payloadText) {
  return zhang_base64url(zhang_crypto.createHmac('sha256', zhang_getSecret()).update(zhang_payloadText).digest());
}

/**
 * 签发令牌：base64url(JSON{uid,role,exp}).base64url(HMAC)
 * @param {{id:number, role:string}} zhang_user 用户对象
 * @returns {string}
 */
function zhang_signToken(zhang_user) {
  const zhang_payload = {
    uid: Number(zhang_user.id),
    role: zhang_user.role === 'admin' ? 'admin' : 'user',
    exp: Date.now() + zhang_TOKEN_TTL
  };
  const zhang_payloadText = zhang_base64url(Buffer.from(JSON.stringify(zhang_payload), 'utf8'));
  return `${zhang_payloadText}.${zhang_sign(zhang_payloadText)}`;
}

function zhang_extractToken(zhang_req) {
  const zhang_authorization = String(zhang_req.headers.authorization || '');
  if (/^Bearer\s+/i.test(zhang_authorization)) {
    const zhang_value = zhang_authorization.replace(/^Bearer\s+/i, '').trim();
    if (zhang_value) {
      return zhang_value;
    }
  }
  const zhang_headerToken = String(zhang_req.headers['x-token'] || '').trim();
  return zhang_headerToken || '';
}

/**
 * 解析令牌，无效或过期返回 null
 * @param {string} zhang_token
 * @returns {{uid:number, role:string, exp:number}|null}
 */
function zhang_parseToken(zhang_token) {
  if (!zhang_token || zhang_token.indexOf('.') < 0) {
    return null;
  }
  const zhang_parts = zhang_token.split('.');
  if (zhang_parts.length !== 2) {
    return null;
  }
  const [zhang_payloadText, zhang_signature] = zhang_parts;
  const zhang_expected = zhang_sign(zhang_payloadText);

  const zhang_a = Buffer.from(zhang_signature);
  const zhang_b = Buffer.from(zhang_expected);
  if (zhang_a.length !== zhang_b.length || !zhang_crypto.timingSafeEqual(zhang_a, zhang_b)) {
    return null;
  }

  let zhang_payload;
  try {
    const zhang_base64 = zhang_payloadText.replace(/-/g, '+').replace(/_/g, '/');
    zhang_payload = JSON.parse(Buffer.from(zhang_base64, 'base64').toString('utf8'));
  } catch (zhang_err) {
    return null;
  }

  if (!zhang_payload || !Number.isInteger(zhang_payload.uid) || !zhang_payload.exp || zhang_payload.exp <= Date.now()) {
    return null;
  }
  if (zhang_payload.role !== 'admin' && zhang_payload.role !== 'user') {
    return null;
  }
  return zhang_payload;
}

/**
 * 读取请求中的有效登录信息，未登录返回 null（不中断请求）
 */
function zhang_getAuthUser(zhang_req) {
  return zhang_parseToken(zhang_extractToken(zhang_req));
}

function zhang_requireAuth(zhang_req, zhang_res, zhang_next) {
  const zhang_user = zhang_getAuthUser(zhang_req);
  if (!zhang_user) {
    zhang_res.json({ code: 401, msg: '未登录或登录已过期', data: {} });
    return;
  }
  zhang_req.zhang_auth = zhang_user;
  zhang_next();
}

function zhang_requireAdmin(zhang_req, zhang_res, zhang_next) {
  const zhang_user = zhang_getAuthUser(zhang_req);
  if (!zhang_user) {
    zhang_res.json({ code: 401, msg: '未登录或登录已过期', data: {} });
    return;
  }
  if (zhang_user.role !== 'admin') {
    zhang_res.json({ code: 403, msg: '无管理员权限', data: {} });
    return;
  }
  zhang_req.zhang_auth = zhang_user;
  zhang_next();
}

module.exports = {
  zhang_signToken,
  zhang_getAuthUser,
  zhang_requireAuth,
  zhang_requireAdmin
};

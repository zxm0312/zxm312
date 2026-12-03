/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-03 | 大模型：DeepSeek-V4.1-Flash
 * 说明：管理端公共脚本（登录鉴权、Canvas 趋势图、文章/分类/用户 CRUD、分页、弹窗与轻提示）
 */
(function zhang_adminApp() {
  'use strict';

  const zhang_TOKEN_KEY = 'zhang_admin_token';
  const zhang_USER_KEY = 'zhang_admin_user';
  const zhang_PAGE = document.body ? (document.body.getAttribute('data-admin-page') || '') : '';

  // ---------- 基础工具 ----------
  function zhang_el(zhang_id) {
    return document.getElementById(zhang_id);
  }

  function zhang_esc(zhang_value) {
    return String(zhang_value === null || zhang_value === undefined ? '' : zhang_value)
      .replace(/[&<>"']/g, function (zhang_ch) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[zhang_ch];
      });
  }

  function zhang_pick(zhang_obj, zhang_keys, zhang_fallback) {
    if (zhang_obj && typeof zhang_obj === 'object') {
      for (let zhang_i = 0; zhang_i < zhang_keys.length; zhang_i += 1) {
        const zhang_value = zhang_obj[zhang_keys[zhang_i]];
        if (zhang_value !== undefined && zhang_value !== null && zhang_value !== '') {
          return zhang_value;
        }
      }
    }
    return zhang_fallback === undefined ? '' : zhang_fallback;
  }

  function zhang_idOf(zhang_item, zhang_kind) {
    const zhang_keyMap = {
      article: ['id', 'zhang_id', 'articleId', 'zhang_article_id'],
      category: ['id', 'zhang_id', 'categoryId', 'zhang_category_id'],
      user: ['id', 'zhang_id', 'userId', 'zhang_user_id']
    };
    return zhang_pick(zhang_item, zhang_keyMap[zhang_kind] || ['id', 'zhang_id'], '');
  }

  function zhang_statusOn(zhang_value) {
    if (zhang_value === 0 || zhang_value === '0' || zhang_value === false) {
      return false;
    }
    const zhang_text = String(zhang_value).toLowerCase();
    return !(zhang_text === 'draft' || zhang_text === 'disabled' || zhang_text === 'inactive' ||
      zhang_text === 'offline' || zhang_text === 'hidden' || zhang_text === 'false' || zhang_text === 'deleted');
  }

  function zhang_formatDate(zhang_value) {
    if (zhang_value === 0 || zhang_value === '' || zhang_value === null || zhang_value === undefined) {
      return '';
    }
    const zhang_raw = String(zhang_value);
    let zhang_date = new Date(zhang_raw.replace(' ', 'T'));
    if (Number.isNaN(zhang_date.getTime())) {
      zhang_date = new Date(zhang_raw);
    }
    if (Number.isNaN(zhang_date.getTime())) {
      return zhang_raw.replace('T', ' ').slice(0, 16);
    }
    const zhang_pad = function (zhang_num) { return String(zhang_num).padStart(2, '0'); };
    return zhang_date.getFullYear() + '-' + zhang_pad(zhang_date.getMonth() + 1) + '-' + zhang_pad(zhang_date.getDate()) +
      ' ' + zhang_pad(zhang_date.getHours()) + ':' + zhang_pad(zhang_date.getMinutes());
  }

  function zhang_initialOf(zhang_value) {
    const zhang_text = String(zhang_value || '?').trim();
    return zhang_text ? zhang_text.charAt(0) : '?';
  }

  function zhang_coverUrl(zhang_cover) {
    let zhang_path = String(zhang_cover || '').trim();
    if (!zhang_path) {
      return '';
    }
    if (/^https?:\/\//i.test(zhang_path)) {
      return zhang_path;
    }
    zhang_path = zhang_path.replace(/^\.\//, '');
    if (zhang_path.indexOf('../') === 0) {
      return zhang_path;
    }
    if (zhang_path.charAt(0) === '/') {
      return '..' + zhang_path;
    }
    return '../' + zhang_path;
  }

  // ---------- 鉴权 ----------
  function zhang_clearAuth() {
    localStorage.removeItem(zhang_TOKEN_KEY);
    localStorage.removeItem(zhang_USER_KEY);
  }

  function zhang_redirectLogin() {
    if (!/login\.html(?:$|[?#])/.test(window.location.pathname)) {
      window.location.replace('login.html');
    }
  }

  function zhang_guard() {
    const zhang_token = localStorage.getItem(zhang_TOKEN_KEY);
    if (!zhang_token) {
      console.warn('[zhang-admin] 未检测到管理端 token，跳转登录页');
      window.location.replace('login.html');
      return null;
    }
    let zhang_user = null;
    try {
      zhang_user = JSON.parse(localStorage.getItem(zhang_USER_KEY) || 'null');
    } catch (zhang_err) {
      console.error('[zhang-admin] 管理端用户缓存解析失败：', zhang_err);
    }
    return zhang_user || {};
  }

  // ---------- 统一请求 ----------
  function zhang_api(zhang_path, zhang_options) {
    const zhang_opts = zhang_options || {};
    const zhang_headers = Object.assign({}, zhang_opts.headers || {});
    const zhang_token = localStorage.getItem(zhang_TOKEN_KEY);
    const zhang_method = String(zhang_opts.method || 'GET').toUpperCase();

    if (zhang_token) {
      zhang_headers.Authorization = 'Bearer ' + zhang_token;
    }
    if (zhang_opts.body && !zhang_headers['Content-Type']) {
      zhang_headers['Content-Type'] = 'application/json';
    }

    return fetch(zhang_path, {
      method: zhang_method,
      headers: zhang_headers,
      body: zhang_opts.body
    }).then(function (zhang_resp) {
      if (zhang_resp.status === 401 && !/login\.html(?:$|[?#])/.test(window.location.pathname)) {
        zhang_clearAuth();
        zhang_redirectLogin();
        throw new Error('登录状态已失效，请重新登录');
      }
      return zhang_resp.json().catch(function (zhang_jsonErr) {
        console.error('[zhang-admin] 响应不是合法 JSON：', zhang_jsonErr);
        throw new Error('服务端返回格式异常（HTTP ' + zhang_resp.status + '）');
      }).then(function (zhang_result) {
        console.log('[zhang-admin] ' + zhang_method + ' ' + zhang_path + ' →', zhang_result);
        if (Number(zhang_result.code) === 401 || zhang_resp.status === 401) {
          zhang_clearAuth();
          zhang_redirectLogin();
          throw new Error(zhang_result.msg || '登录状态已失效，请重新登录');
        }
        if (Number(zhang_result.code) !== 0) {
          throw new Error(zhang_result.msg || '请求失败');
        }
        return zhang_result.data;
      });
    }).catch(function (zhang_err) {
      if (!(zhang_err instanceof Error)) {
        console.error('[zhang-admin] 请求异常：', zhang_method, zhang_path, zhang_err);
        throw new Error('网络请求失败');
      }
      if (!/登录状态已失效/.test(zhang_err.message)) {
        console.error('[zhang-admin] 请求失败：' + zhang_method + ' ' + zhang_path, zhang_err);
      }
      throw zhang_err;
    });
  }

  // ---------- 轻提示 / 状态块 ----------
  let zhang_toastTimer = 0;

  function zhang_toast(zhang_text, zhang_type) {
    const zhang_box = zhang_el('zhang_admin_toast');
    if (!zhang_box) {
      console.log('[zhang-admin] ' + zhang_text);
      return;
    }
    zhang_box.textContent = zhang_text;
    zhang_box.className = 'zhang_admin_toast';
    if (zhang_type === 'ok') {
      zhang_box.classList.add('is_ok');
    } else if (zhang_type === 'fail') {
      zhang_box.classList.add('is_fail');
    }
    zhang_box.classList.add('is_show');
    window.clearTimeout(zhang_toastTimer);
    zhang_toastTimer = window.setTimeout(function () {
      zhang_box.classList.remove('is_show');
    }, 2600);
  }

  function zhang_renderLoading(zhang_box, zhang_text) {
    if (!zhang_box) {
      return;
    }
    zhang_box.innerHTML = '<div class="zhang_admin_loading"><span class="zhang_admin_spinner"></span><span>' +
      zhang_esc(zhang_text || '正在加载数据……') + '</span></div>';
  }

  function zhang_renderEmpty(zhang_box, zhang_text) {
    if (!zhang_box) {
      return;
    }
    zhang_box.innerHTML = '<div class="zhang_admin_empty"><span class="zhang_admin_empty_icon">◇</span><span>' +
      zhang_esc(zhang_text || '暂无数据') + '</span></div>';
  }

  function zhang_renderError(zhang_box, zhang_text) {
    if (!zhang_box) {
      return;
    }
    zhang_box.innerHTML = '<div class="zhang_admin_empty"><span class="zhang_admin_empty_icon">!</span><span>' +
      zhang_esc('加载失败：' + zhang_text) + '</span>' +
      '<button type="button" class="zhang_admin_btn zhang_admin_btn_sm" data-act="reload">重新加载</button></div>';
  }

  function zhang_updatePager(zhang_pager, zhang_info, zhang_prev, zhang_next, zhang_page, zhang_total, zhang_size) {
    if (!zhang_pager) {
      return;
    }
    const zhang_count = Number(zhang_total) || 0;
    const zhang_totalPages = Math.max(1, Math.ceil(zhang_count / zhang_size));
    zhang_pager.hidden = zhang_count <= 0;
    if (zhang_info) {
      zhang_info.textContent = '第 ' + zhang_page + ' / ' + zhang_totalPages + ' 页 · 共 ' + zhang_count + ' 条';
    }
    if (zhang_prev) {
      zhang_prev.disabled = zhang_page <= 1;
    }
    if (zhang_next) {
      zhang_next.disabled = zhang_page >= zhang_totalPages;
    }
  }

  // ---------- 弹窗 ----------
  function zhang_openModal(zhang_modal) {
    if (!zhang_modal) {
      return;
    }
    zhang_modal.hidden = false;
    document.body.classList.add('zhang_admin_modal_open');
  }

  function zhang_closeModal(zhang_modal) {
    if (!zhang_modal) {
      return;
    }
    zhang_modal.hidden = true;
    document.body.classList.remove('zhang_admin_modal_open');
  }

  function zhang_bindModal(zhang_modal) {
    if (!zhang_modal) {
      return;
    }
    zhang_modal.addEventListener('click', function (zhang_event) {
      if (zhang_event.target.closest('[data-act="close"]')) {
        zhang_closeModal(zhang_modal);
      }
    });
  }

  // ---------- 公共页头 ----------
  function zhang_bindChrome(zhang_user) {
    const zhang_who = zhang_el('zhang_admin_who');
    if (zhang_who) {
      const zhang_name = zhang_pick(zhang_user, ['nickname', 'username', 'name'], '管理员');
      zhang_who.textContent = zhang_name;
      zhang_who.title = zhang_name;
    }

    const zhang_logout = zhang_el('zhang_admin_logout');
    if (zhang_logout) {
      zhang_logout.addEventListener('click', function () {
        if (!window.confirm('确定退出管理端登录吗？')) {
          return;
        }
        zhang_clearAuth();
        window.location.replace('login.html');
      });
    }

    document.addEventListener('keydown', function (zhang_event) {
      if (zhang_event.key === 'Escape') {
        document.querySelectorAll('.zhang_admin_modal').forEach(function (zhang_modal) {
          if (!zhang_modal.hidden) {
            zhang_closeModal(zhang_modal);
          }
        });
      }
    });
  }

  // ---------- 登录页 ----------
  function zhang_setLoginMsg(zhang_text, zhang_type) {
    const zhang_msg = zhang_el('zhang_admin_login_msg');
    if (!zhang_msg) {
      return;
    }
    zhang_msg.textContent = zhang_text || '';
    zhang_msg.className = 'zhang_admin_form_msg' + (zhang_type === 'ok' ? ' is_ok' : '');
  }

  function zhang_initLogin() {
    const zhang_form = zhang_el('zhang_admin_login_form');
    const zhang_username = zhang_el('zhang_admin_login_username');
    const zhang_password = zhang_el('zhang_admin_login_password');
    const zhang_btn = zhang_el('zhang_admin_login_btn');
    if (!zhang_form || !zhang_username || !zhang_password || !zhang_btn) {
      return;
    }

    zhang_form.addEventListener('submit', function (zhang_event) {
      zhang_event.preventDefault();
      const zhang_userName = zhang_username.value.trim();
      const zhang_userPwd = zhang_password.value;
      let zhang_success = false;

      zhang_setLoginMsg('', '');
      if (!zhang_userName) {
        zhang_setLoginMsg('请输入管理员账号');
        zhang_username.focus();
        return;
      }
      if (!zhang_userPwd) {
        zhang_setLoginMsg('请输入管理员密码');
        zhang_password.focus();
        return;
      }

      zhang_setLoginMsg('正在验证管理员身份……');
      zhang_btn.disabled = true;
      zhang_btn.textContent = '登录中…';

      zhang_api('/api/user/login', {
        method: 'POST',
        body: JSON.stringify({ username: zhang_userName, password: zhang_userPwd })
      }).then(function (zhang_data) {
        const zhang_userInfo = zhang_data && zhang_data.user;
        const zhang_token = zhang_data && zhang_data.token;
        if (!zhang_token) {
          throw new Error('登录响应缺少 token');
        }
        if (!zhang_userInfo || String(zhang_userInfo.role || '').toLowerCase() !== 'admin') {
          zhang_clearAuth();
          throw new Error('该账号不是管理员，无法进入管理端');
        }

        localStorage.setItem(zhang_TOKEN_KEY, zhang_token);
        localStorage.setItem(zhang_USER_KEY, JSON.stringify(zhang_userInfo));
        zhang_success = true;

        const zhang_name = zhang_pick(zhang_userInfo, ['nickname', 'username'], '管理员');
        zhang_setLoginMsg('登录成功，正在进入仪表盘……', 'ok');
        zhang_toast('登录成功，欢迎 ' + zhang_name, 'ok');
        window.setTimeout(function () {
          window.location.replace('dashboard.html');
        }, 420);
      }).catch(function (zhang_err) {
        console.error('[zhang-admin] 登录失败：', zhang_err);
        zhang_success = false;
        zhang_setLoginMsg('登录失败：' + (zhang_err.message || '无法访问后端服务'));
        zhang_toast('登录失败：' + (zhang_err.message || '无法访问后端服务'), 'fail');
      }).then(function () {
        if (!zhang_success) {
          zhang_btn.disabled = false;
          zhang_btn.textContent = '登录 / SIGN IN';
        }
      });
    });

    console.log('[zhang-admin] 管理端登录页加载完成');
  }

  // ---------- 仪表盘与 Canvas 趋势图 ----------
  let zhang_trendData = [];
  let zhang_chartRaf = 0;
  let zhang_chartResizeTimer = 0;

  function zhang_trendLabel(zhang_value) {
    const zhang_text = String(zhang_value || '');
    if (/^\d{4}-\d{2}-\d{2}/.test(zhang_text)) {
      return zhang_text.slice(5, 10);
    }
    if (/^\d{1,2}-\d{1,2}$/.test(zhang_text)) {
      return zhang_text;
    }
    const zhang_date = new Date(zhang_text.replace(' ', 'T'));
    if (!Number.isNaN(zhang_date.getTime())) {
      const zhang_pad = function (zhang_num) { return String(zhang_num).padStart(2, '0'); };
      return zhang_pad(zhang_date.getMonth() + 1) + '-' + zhang_pad(zhang_date.getDate());
    }
    return zhang_text.slice(-5);
  }

  function zhang_prepareCanvas(zhang_canvas) {
    const zhang_rect = zhang_canvas.getBoundingClientRect();
    const zhang_dpr = Math.min(window.devicePixelRatio || 1, 2);
    const zhang_width = Math.max(Math.round(zhang_rect.width), 1);
    const zhang_height = Math.max(Math.round(zhang_rect.height), 1);
    zhang_canvas.width = Math.round(zhang_width * zhang_dpr);
    zhang_canvas.height = Math.round(zhang_height * zhang_dpr);
    const zhang_ctx = zhang_canvas.getContext('2d');
    zhang_ctx.setTransform(zhang_dpr, 0, 0, zhang_dpr, 0, 0);
    return { ctx: zhang_ctx, width: zhang_width, height: zhang_height };
  }

  function zhang_drawTrendChart(zhang_canvas, zhang_trend, zhang_progress) {
    if (!zhang_canvas || !zhang_canvas.getContext) {
      return;
    }
    const zhang_size = zhang_prepareCanvas(zhang_canvas);
    const zhang_ctx = zhang_size.ctx;
    const zhang_width = zhang_size.width;
    const zhang_height = zhang_size.height;
    zhang_ctx.clearRect(0, 0, zhang_width, zhang_height);

    if (!zhang_trend.length) {
      return;
    }

    const zhang_pad = { left: 30, right: 10, top: 14, bottom: 22 };
    const zhang_plotW = Math.max(zhang_width - zhang_pad.left - zhang_pad.right, 10);
    const zhang_plotH = Math.max(zhang_height - zhang_pad.top - zhang_pad.bottom, 10);
    let zhang_maxValue = 0;
    zhang_trend.forEach(function (zhang_point) {
      zhang_maxValue = Math.max(zhang_maxValue, Number(zhang_point.count) || 0);
    });
    const zhang_niceMax = Math.max(4, Math.ceil(zhang_maxValue / 4) * 4);
    const zhang_count = zhang_trend.length;

    function zhang_xAt(zhang_index) {
      return zhang_count === 1
        ? zhang_pad.left + zhang_plotW / 2
        : zhang_pad.left + (zhang_plotW * zhang_index) / (zhang_count - 1);
    }

    function zhang_yAt(zhang_value) {
      const zhang_ratio = Math.min(Math.max(Number(zhang_value) || 0, 0), zhang_niceMax) / zhang_niceMax;
      return zhang_pad.top + zhang_plotH - zhang_plotH * zhang_ratio;
    }

    // 横向网格与 Y 轴刻度
    zhang_ctx.font = '9px "Cascadia Mono", Consolas, monospace';
    zhang_ctx.textAlign = 'right';
    zhang_ctx.textBaseline = 'middle';
    for (let zhang_i = 0; zhang_i <= 4; zhang_i += 1) {
      const zhang_y = zhang_pad.top + zhang_plotH - (zhang_plotH * zhang_i) / 4;
      zhang_ctx.beginPath();
      zhang_ctx.moveTo(zhang_pad.left, zhang_y);
      zhang_ctx.lineTo(zhang_width - zhang_pad.right, zhang_y);
      zhang_ctx.strokeStyle = zhang_i === 0 ? 'rgba(0, 240, 255, 0.24)' : 'rgba(0, 240, 255, 0.08)';
      zhang_ctx.lineWidth = 1;
      zhang_ctx.stroke();
      zhang_ctx.fillStyle = 'rgba(127, 150, 179, 0.86)';
      zhang_ctx.fillText(String(Math.round((zhang_niceMax * zhang_i) / 4)), zhang_pad.left - 6, zhang_y);
    }

    // 数据裁剪：按进度从左到右展开
    zhang_ctx.save();
    zhang_ctx.beginPath();
    zhang_ctx.rect(zhang_pad.left, 0, zhang_plotW * Math.max(0, Math.min(zhang_progress, 1)), zhang_height);
    zhang_ctx.clip();

    const zhang_trace = function () {
      zhang_ctx.beginPath();
      zhang_trend.forEach(function (zhang_point, zhang_index) {
        const zhang_x = zhang_xAt(zhang_index);
        const zhang_y = zhang_yAt(zhang_point.count);
        if (zhang_index === 0) {
          zhang_ctx.moveTo(zhang_x, zhang_y);
        } else {
          zhang_ctx.lineTo(zhang_x, zhang_y);
        }
      });
    };

    // 面积渐变
    const zhang_fill = zhang_ctx.createLinearGradient(0, zhang_pad.top, 0, zhang_pad.top + zhang_plotH);
    zhang_fill.addColorStop(0, 'rgba(0, 240, 255, 0.26)');
    zhang_fill.addColorStop(1, 'rgba(0, 240, 255, 0)');
    zhang_trace();
    zhang_ctx.lineTo(zhang_xAt(zhang_count - 1), zhang_pad.top + zhang_plotH);
    zhang_ctx.lineTo(zhang_xAt(0), zhang_pad.top + zhang_plotH);
    zhang_ctx.closePath();
    zhang_ctx.fillStyle = zhang_fill;
    zhang_ctx.fill();

    // 折线：外发光 + 主线
    zhang_trace();
    zhang_ctx.strokeStyle = 'rgba(0, 240, 255, 0.18)';
    zhang_ctx.lineWidth = 6;
    zhang_ctx.lineJoin = 'round';
    zhang_ctx.lineCap = 'round';
    zhang_ctx.stroke();

    zhang_trace();
    zhang_ctx.strokeStyle = '#00f0ff';
    zhang_ctx.lineWidth = 2;
    zhang_ctx.shadowColor = 'rgba(0, 240, 255, 0.65)';
    zhang_ctx.shadowBlur = 8;
    zhang_ctx.stroke();
    zhang_ctx.shadowBlur = 0;

    // 数据点
    zhang_trend.forEach(function (zhang_point, zhang_index) {
      const zhang_percent = zhang_count === 1 ? 1 : zhang_index / (zhang_count - 1);
      if (zhang_percent > zhang_progress + 0.0001) {
        return;
      }
      const zhang_x = zhang_xAt(zhang_index);
      const zhang_y = zhang_yAt(zhang_point.count);
      zhang_ctx.beginPath();
      zhang_ctx.arc(zhang_x, zhang_y, 3.4, 0, Math.PI * 2);
      zhang_ctx.fillStyle = '#ff2d95';
      zhang_ctx.fill();
      zhang_ctx.beginPath();
      zhang_ctx.arc(zhang_x, zhang_y, 1.4, 0, Math.PI * 2);
      zhang_ctx.fillStyle = '#ffffff';
      zhang_ctx.fill();
    });
    zhang_ctx.restore();

    // X 轴日期
    zhang_ctx.font = '9px "Cascadia Mono", Consolas, monospace';
    zhang_ctx.textAlign = 'center';
    zhang_ctx.textBaseline = 'top';
    zhang_ctx.fillStyle = 'rgba(127, 150, 179, 0.82)';
    zhang_trend.forEach(function (zhang_point, zhang_index) {
      zhang_ctx.fillText(zhang_trendLabel(zhang_point.date), zhang_xAt(zhang_index), zhang_height - zhang_pad.bottom + 7);
    });
  }

  function zhang_animateTrendChart(zhang_canvas) {
    window.cancelAnimationFrame(zhang_chartRaf);
    if (!zhang_trendData.length) {
      return;
    }
    const zhang_reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (zhang_reduce) {
      zhang_drawTrendChart(zhang_canvas, zhang_trendData, 1);
      return;
    }
    const zhang_start = performance.now();
    const zhang_tick = function (zhang_now) {
      const zhang_progress = Math.min((zhang_now - zhang_start) / 620, 1);
      const zhang_eased = 1 - Math.pow(1 - zhang_progress, 3);
      zhang_drawTrendChart(zhang_canvas, zhang_trendData, zhang_eased);
      if (zhang_progress < 1) {
        zhang_chartRaf = window.requestAnimationFrame(zhang_tick);
      }
    };
    zhang_chartRaf = window.requestAnimationFrame(zhang_tick);
  }

  function zhang_initDashboard() {
    const zhang_user = zhang_guard();
    if (!zhang_user) {
      return;
    }
    zhang_bindChrome(zhang_user);

    const zhang_canvas = zhang_el('zhang_admin_chart');
    const zhang_empty = zhang_el('zhang_admin_chart_empty');
    const zhang_state = zhang_el('zhang_admin_trend_state');

    zhang_api('/api/admin/stats/overview').then(function (zhang_data) {
      const zhang_stats = zhang_data || {};
      zhang_el('zhang_admin_stat_user').textContent = String(Number(zhang_stats.userCount) || 0);
      zhang_el('zhang_admin_stat_article').textContent = String(Number(zhang_stats.articleCount) || 0);
      zhang_el('zhang_admin_stat_category').textContent = String(Number(zhang_stats.categoryCount) || 0);
      zhang_el('zhang_admin_stat_task').textContent = String(Number(zhang_stats.taskCount) || 0);

      zhang_trendData = (Array.isArray(zhang_stats.trend) ? zhang_stats.trend : []).map(function (zhang_point) {
        return {
          date: zhang_pick(zhang_point, ['date', 'day', 'zhang_date'], ''),
          count: Number(zhang_pick(zhang_point, ['count', 'taskCount', 'zhang_count'], 0)) || 0
        };
      });

      if (!zhang_trendData.length) {
        if (zhang_empty) {
          zhang_empty.textContent = '近 7 天暂无清理任务数据';
          zhang_empty.hidden = false;
        }
        if (zhang_state) {
          zhang_state.textContent = 'EMPTY';
          zhang_state.className = 'zhang_admin_state';
        }
        return;
      }

      if (zhang_empty) {
        zhang_empty.hidden = true;
      }
      if (zhang_state) {
        zhang_state.textContent = 'OK';
        zhang_state.className = 'zhang_admin_state is_ok';
      }
      zhang_animateTrendChart(zhang_canvas);
    }).catch(function (zhang_err) {
      console.error('[zhang-admin] 仪表盘统计加载失败：', zhang_err);
      zhang_toast('统计数据加载失败：' + zhang_err.message, 'fail');
      if (zhang_state) {
        zhang_state.textContent = 'ERROR';
        zhang_state.className = 'zhang_admin_state is_fail';
      }
      if (zhang_empty) {
        zhang_empty.textContent = '趋势数据加载失败';
        zhang_empty.hidden = false;
      }
    });

    window.addEventListener('resize', function () {
      window.clearTimeout(zhang_chartResizeTimer);
      zhang_chartResizeTimer = window.setTimeout(function () {
        if (zhang_trendData.length) {
          zhang_drawTrendChart(zhang_canvas, zhang_trendData, 1);
        }
      }, 160);
    });

    console.log('[zhang-admin] 仪表盘加载完成');
  }

  // ---------- 文章管理 ----------
  function zhang_initArticlePage() {
    const zhang_user = zhang_guard();
    if (!zhang_user) {
      return;
    }
    zhang_bindChrome(zhang_user);

    const zhang_state = {
      page: 1,
      size: 6,
      kw: '',
      categoryId: '',
      total: 0,
      list: [],
      categories: [],
      editingId: null,
      busy: false
    };

    const zhang_list = zhang_el('zhang_admin_article_list');
    const zhang_pager = zhang_el('zhang_admin_article_pager');
    const zhang_info = zhang_el('zhang_admin_article_pageinfo');
    const zhang_prev = zhang_el('zhang_admin_article_prev');
    const zhang_next = zhang_el('zhang_admin_article_next');
    const zhang_kw = zhang_el('zhang_admin_kw');
    const zhang_filter = zhang_el('zhang_admin_article_filter');
    const zhang_search = zhang_el('zhang_admin_article_search');
    const zhang_addBtn = zhang_el('zhang_admin_article_add');
    const zhang_modal = zhang_el('zhang_admin_article_modal');
    const zhang_modalTitle = zhang_el('zhang_admin_article_modal_title');
    const zhang_form = zhang_el('zhang_admin_article_form');
    const zhang_title = zhang_el('zhang_admin_article_title');
    const zhang_summary = zhang_el('zhang_admin_article_summary');
    const zhang_cover = zhang_el('zhang_admin_article_cover');
    const zhang_formCategory = zhang_el('zhang_admin_article_form_category');
    const zhang_content = zhang_el('zhang_admin_article_content');
    const zhang_status = zhang_el('zhang_admin_article_status');
    const zhang_saveBtn = zhang_el('zhang_admin_article_save');

    if (!zhang_list) {
      return;
    }

    zhang_bindModal(zhang_modal);

    function zhang_categoryNameById(zhang_id) {
      for (let zhang_i = 0; zhang_i < zhang_state.categories.length; zhang_i += 1) {
        const zhang_category = zhang_state.categories[zhang_i];
        if (String(zhang_idOf(zhang_category, 'category')) === String(zhang_id)) {
          return zhang_pick(zhang_category, ['name', 'zhang_name'], '未分类');
        }
      }
      return zhang_id === '' || zhang_id === null ? '未分类' : '分类 #' + zhang_id;
    }

    function zhang_renderCategorySelects() {
      const zhang_filterValue = zhang_state.categoryId;
      const zhang_options = zhang_state.categories.map(function (zhang_category) {
        return '<option value="' + zhang_esc(zhang_idOf(zhang_category, 'category')) + '">' +
          zhang_esc(zhang_pick(zhang_category, ['name', 'zhang_name'], '未命名分类')) + '</option>';
      }).join('');
      if (zhang_filter) {
        zhang_filter.innerHTML = '<option value="">全部分类</option>' + zhang_options;
        zhang_filter.value = zhang_filterValue;
      }
      if (zhang_formCategory) {
        const zhang_current = zhang_formCategory.value;
        zhang_formCategory.innerHTML = '<option value="">请选择分类</option>' + zhang_options;
        zhang_formCategory.value = zhang_current;
      }
    }

    function zhang_loadCategories() {
      return zhang_api('/api/admin/category/list?page=1&size=200').then(function (zhang_data) {
        const zhang_rows = zhang_data && Array.isArray(zhang_data.list)
          ? zhang_data.list
          : (Array.isArray(zhang_data) ? zhang_data : []);
        zhang_state.categories = zhang_rows;
        zhang_renderCategorySelects();
      }).catch(function (zhang_err) {
        console.error('[zhang-admin] 文章页分类加载失败：', zhang_err);
        zhang_toast('分类数据加载失败：' + zhang_err.message, 'fail');
      });
    }

    function zhang_articleCard(zhang_item) {
      const zhang_id = zhang_idOf(zhang_item, 'article');
      const zhang_titleText = zhang_pick(zhang_item, ['title', 'zhang_title'], '未命名文章');
      const zhang_summaryText = zhang_pick(zhang_item, ['summary', 'zhang_summary', 'description', 'zhang_description'], '');
      const zhang_coverText = zhang_pick(zhang_item, ['cover', 'zhang_cover', 'coverUrl', 'zhang_cover_url'], '');
      const zhang_categoryId = zhang_pick(zhang_item, ['categoryId', 'category_id', 'zhang_category_id'], '');
      const zhang_on = zhang_statusOn(zhang_pick(zhang_item, ['status', 'zhang_status'], 1));
      const zhang_categoryName = zhang_pick(zhang_item, ['categoryName', 'category_name', 'zhang_category_name'], '') ||
        zhang_categoryNameById(zhang_categoryId);
      const zhang_time = zhang_formatDate(zhang_pick(zhang_item, [
        'updatedAt', 'updated_at', 'zhang_updated_at', 'createdAt', 'created_at', 'zhang_created_at'
      ], ''));
      const zhang_coverSrc = zhang_coverUrl(zhang_coverText);

      return '<article class="zhang_admin_item" data-id="' + zhang_esc(zhang_id) + '">' +
        '<div class="zhang_admin_cover">' +
        '<span class="zhang_admin_cover_ph"></span>' +
        (zhang_coverSrc ? '<img class="zhang_admin_cover_img" src="' + zhang_esc(zhang_coverSrc) + '" alt="">' : '') +
        '</div>' +
        '<div class="zhang_admin_item_body">' +
        '<div class="zhang_admin_item_top">' +
        '<h3 class="zhang_admin_item_title">' + zhang_esc(zhang_titleText) + '</h3>' +
        '<span class="zhang_admin_badge ' + (zhang_on ? 'is_on' : 'is_off') + '">' + (zhang_on ? '已发布' : '草稿') + '</span>' +
        '</div>' +
        (zhang_summaryText ? '<p class="zhang_admin_item_desc">' + zhang_esc(zhang_summaryText) + '</p>' : '') +
        '<div class="zhang_admin_item_meta">' +
        '<span class="zhang_admin_tag">' + zhang_esc(zhang_categoryName) + '</span>' +
        (zhang_time ? '<span>' + zhang_esc(zhang_time) + '</span>' : '') +
        '</div>' +
        '<div class="zhang_admin_item_actions">' +
        '<button type="button" class="zhang_admin_btn zhang_admin_btn_sm" data-act="edit" data-id="' + zhang_esc(zhang_id) + '">编辑</button>' +
        '<button type="button" class="zhang_admin_btn zhang_admin_btn_sm zhang_admin_btn_danger" data-act="del" data-id="' + zhang_esc(zhang_id) + '">删除</button>' +
        '</div>' +
        '</div>' +
        '</article>';
    }

    function zhang_bindCoverFallback() {
      zhang_list.querySelectorAll('img.zhang_admin_cover_img').forEach(function (zhang_img) {
        zhang_img.addEventListener('error', function () {
          zhang_img.remove();
        });
      });
    }

    function zhang_renderList() {
      if (!zhang_state.list.length) {
        zhang_renderEmpty(zhang_list, '暂无文章，点击「新增文章」创建第一条内容');
        return;
      }
      zhang_list.innerHTML = zhang_state.list.map(zhang_articleCard).join('');
      zhang_bindCoverFallback();
    }

    function zhang_loadList() {
      zhang_renderLoading(zhang_list, '正在加载文章列表……');
      const zhang_query = new URLSearchParams();
      zhang_query.set('page', String(zhang_state.page));
      zhang_query.set('size', String(zhang_state.size));
      if (zhang_state.kw) {
        zhang_query.set('kw', zhang_state.kw);
      }
      if (zhang_state.categoryId !== '') {
        zhang_query.set('categoryId', zhang_state.categoryId);
      }

      return zhang_api('/api/admin/article/list?' + zhang_query.toString()).then(function (zhang_data) {
        zhang_state.list = zhang_data && Array.isArray(zhang_data.list) ? zhang_data.list : [];
        zhang_state.total = Number(zhang_data && zhang_data.total) || 0;
        zhang_renderList();
        zhang_updatePager(zhang_pager, zhang_info, zhang_prev, zhang_next, zhang_state.page, zhang_state.total, zhang_state.size);
      }).catch(function (zhang_err) {
        console.error('[zhang-admin] 文章列表加载失败：', zhang_err);
        zhang_renderError(zhang_list, zhang_err.message);
        if (zhang_pager) {
          zhang_pager.hidden = true;
        }
        zhang_toast('文章列表加载失败：' + zhang_err.message, 'fail');
      });
    }

    function zhang_openForm(zhang_item) {
      zhang_state.editingId = zhang_item ? zhang_idOf(zhang_item, 'article') : null;
      if (zhang_modalTitle) {
        zhang_modalTitle.textContent = zhang_item ? '编辑文章' : '新增文章';
      }
      if (zhang_title) {
        zhang_title.value = zhang_item ? String(zhang_pick(zhang_item, ['title', 'zhang_title'], '')) : '';
      }
      if (zhang_summary) {
        zhang_summary.value = zhang_item ? String(zhang_pick(zhang_item, ['summary', 'zhang_summary', 'description'], '')) : '';
      }
      if (zhang_cover) {
        zhang_cover.value = zhang_item ? String(zhang_pick(zhang_item, ['cover', 'zhang_cover', 'coverUrl'], '')) : '';
      }
      if (zhang_content) {
        zhang_content.value = zhang_item ? String(zhang_pick(zhang_item, ['content', 'zhang_content'], '')) : '';
      }
      if (zhang_formCategory) {
        zhang_formCategory.value = zhang_item
          ? String(zhang_pick(zhang_item, ['categoryId', 'category_id', 'zhang_category_id'], ''))
          : '';
      }
      if (zhang_status) {
        zhang_status.value = zhang_item && zhang_statusOn(zhang_pick(zhang_item, ['status', 'zhang_status'], 1)) ? '1' : (zhang_item ? '0' : '1');
      }
      zhang_openModal(zhang_modal);
      if (zhang_title) {
        zhang_title.focus();
      }
    }

    function zhang_loadDetailAndEdit(zhang_item) {
      const zhang_id = zhang_idOf(zhang_item, 'article');
      zhang_api('/api/admin/article/detail?id=' + encodeURIComponent(zhang_id)).then(function (zhang_data) {
        const zhang_detail = zhang_data && zhang_data.article ? zhang_data.article : zhang_data;
        zhang_openForm(zhang_detail || zhang_item);
      }).catch(function (zhang_err) {
        console.error('[zhang-admin] 获取文章详情失败：', zhang_err);
        zhang_toast('获取文章详情失败：' + zhang_err.message, 'fail');
      });
    }

    function zhang_deleteItem(zhang_item) {
      const zhang_id = zhang_idOf(zhang_item, 'article');
      const zhang_titleText = zhang_pick(zhang_item, ['title', 'zhang_title'], '该文章');
      if (!window.confirm('确定删除文章「' + zhang_titleText + '」吗？删除后不可恢复。')) {
        return;
      }
      zhang_api('/api/admin/article/' + encodeURIComponent(zhang_id), { method: 'DELETE' }).then(function () {
        zhang_toast('文章已删除', 'ok');
        if (zhang_state.list.length === 1 && zhang_state.page > 1) {
          zhang_state.page -= 1;
        }
        zhang_loadList();
      }).catch(function (zhang_err) {
        console.error('[zhang-admin] 删除文章失败：', zhang_err);
        zhang_toast('删除失败：' + zhang_err.message, 'fail');
      });
    }

    if (zhang_search) {
      zhang_search.addEventListener('submit', function (zhang_event) {
        zhang_event.preventDefault();
        zhang_state.kw = zhang_kw ? zhang_kw.value.trim() : '';
        zhang_state.page = 1;
        zhang_loadList();
      });
    }

    if (zhang_filter) {
      zhang_filter.addEventListener('change', function () {
        zhang_state.categoryId = zhang_filter.value;
        zhang_state.page = 1;
        zhang_loadList();
      });
    }

    if (zhang_addBtn) {
      zhang_addBtn.addEventListener('click', function () {
        zhang_openForm(null);
      });
    }

    if (zhang_prev) {
      zhang_prev.addEventListener('click', function () {
        if (zhang_state.page > 1) {
          zhang_state.page -= 1;
          zhang_loadList();
        }
      });
    }

    if (zhang_next) {
      zhang_next.addEventListener('click', function () {
        const zhang_totalPages = Math.max(1, Math.ceil(zhang_state.total / zhang_state.size));
        if (zhang_state.page < zhang_totalPages) {
          zhang_state.page += 1;
          zhang_loadList();
        }
      });
    }

    zhang_list.addEventListener('click', function (zhang_event) {
      const zhang_btn = zhang_event.target.closest('button[data-act]');
      if (!zhang_btn) {
        return;
      }
      if (zhang_btn.getAttribute('data-act') === 'reload') {
        zhang_loadList();
        return;
      }
      const zhang_id = zhang_btn.getAttribute('data-id');
      const zhang_item = zhang_state.list.find(function (zhang_row) {
        return String(zhang_idOf(zhang_row, 'article')) === String(zhang_id);
      });
      if (!zhang_item) {
        return;
      }
      if (zhang_btn.getAttribute('data-act') === 'edit') {
        zhang_loadDetailAndEdit(zhang_item);
      } else if (zhang_btn.getAttribute('data-act') === 'del') {
        zhang_deleteItem(zhang_item);
      }
    });

    if (zhang_form) {
      zhang_form.addEventListener('submit', function (zhang_event) {
        zhang_event.preventDefault();
        if (zhang_state.busy) {
          return;
        }
        const zhang_payload = {
          title: zhang_title ? zhang_title.value.trim() : '',
          summary: zhang_summary ? zhang_summary.value.trim() : '',
          cover: zhang_cover ? zhang_cover.value.trim() : '',
          content: zhang_content ? zhang_content.value : '',
          categoryId: zhang_formCategory && zhang_formCategory.value ? Number(zhang_formCategory.value) : 0,
          status: zhang_status ? Number(zhang_status.value) : 1
        };

        if (!zhang_payload.title) {
          zhang_toast('请输入文章标题', 'fail');
          if (zhang_title) {
            zhang_title.focus();
          }
          return;
        }
        if (!zhang_payload.categoryId) {
          zhang_toast('请选择文章分类', 'fail');
          if (zhang_formCategory) {
            zhang_formCategory.focus();
          }
          return;
        }

        zhang_state.busy = true;
        if (zhang_saveBtn) {
          zhang_saveBtn.disabled = true;
          zhang_saveBtn.textContent = '保存中…';
        }
        const zhang_isEdit = zhang_state.editingId !== null && zhang_state.editingId !== '';
        const zhang_url = zhang_isEdit
          ? '/api/admin/article/' + encodeURIComponent(zhang_state.editingId)
          : '/api/admin/article/add';

        zhang_api(zhang_url, {
          method: zhang_isEdit ? 'PUT' : 'POST',
          body: JSON.stringify(zhang_payload)
        }).then(function () {
          zhang_closeModal(zhang_modal);
          zhang_toast(zhang_isEdit ? '文章已更新' : '文章已创建', 'ok');
          if (!zhang_isEdit) {
            zhang_state.page = 1;
          }
          zhang_loadList();
        }).catch(function (zhang_err) {
          console.error('[zhang-admin] 保存文章失败：', zhang_err);
          zhang_toast('保存失败：' + zhang_err.message, 'fail');
        }).then(function () {
          zhang_state.busy = false;
          if (zhang_saveBtn) {
            zhang_saveBtn.disabled = false;
            zhang_saveBtn.textContent = '保存';
          }
        });
      });
    }

    zhang_loadCategories().then(function () {
      zhang_loadList();
    });
    console.log('[zhang-admin] 文章管理页加载完成');
  }

  // ---------- 分类管理 ----------
  function zhang_initCategoryPage() {
    const zhang_user = zhang_guard();
    if (!zhang_user) {
      return;
    }
    zhang_bindChrome(zhang_user);

    const zhang_state = { page: 1, size: 8, kw: '', total: 0, list: [], editingId: null, busy: false };
    const zhang_list = zhang_el('zhang_admin_category_list');
    const zhang_pager = zhang_el('zhang_admin_category_pager');
    const zhang_info = zhang_el('zhang_admin_category_pageinfo');
    const zhang_prev = zhang_el('zhang_admin_category_prev');
    const zhang_next = zhang_el('zhang_admin_category_next');
    const zhang_kw = zhang_el('zhang_admin_category_kw');
    const zhang_search = zhang_el('zhang_admin_category_search');
    const zhang_addBtn = zhang_el('zhang_admin_category_add');
    const zhang_modal = zhang_el('zhang_admin_category_modal');
    const zhang_modalTitle = zhang_el('zhang_admin_category_modal_title');
    const zhang_form = zhang_el('zhang_admin_category_form');
    const zhang_name = zhang_el('zhang_admin_category_name');
    const zhang_sort = zhang_el('zhang_admin_category_sort');
    const zhang_status = zhang_el('zhang_admin_category_status');
    const zhang_saveBtn = zhang_el('zhang_admin_category_save');

    if (!zhang_list) {
      return;
    }

    zhang_bindModal(zhang_modal);

    function zhang_categoryCard(zhang_item) {
      const zhang_id = zhang_idOf(zhang_item, 'category');
      const zhang_nameText = zhang_pick(zhang_item, ['name', 'zhang_name'], '未命名分类');
      const zhang_sortValue = zhang_pick(zhang_item, ['sort', 'sortOrder', 'sort_order', 'zhang_sort'], 0);
      const zhang_on = zhang_statusOn(zhang_pick(zhang_item, ['status', 'zhang_status'], 1));
      const zhang_time = zhang_formatDate(zhang_pick(zhang_item, [
        'updatedAt', 'updated_at', 'zhang_updated_at', 'createdAt', 'created_at', 'zhang_created_at'
      ], ''));

      return '<article class="zhang_admin_item zhang_admin_item_plain" data-id="' + zhang_esc(zhang_id) + '">' +
        '<div class="zhang_admin_item_body">' +
        '<div class="zhang_admin_item_top">' +
        '<h3 class="zhang_admin_item_title">' + zhang_esc(zhang_nameText) + '</h3>' +
        '<span class="zhang_admin_badge ' + (zhang_on ? 'is_on' : 'is_off') + '">' + (zhang_on ? '启用' : '禁用') + '</span>' +
        '</div>' +
        '<div class="zhang_admin_item_meta">' +
        '<span class="zhang_admin_tag">排序 ' + zhang_esc(zhang_sortValue) + '</span>' +
        '<span>ID ' + zhang_esc(zhang_id) + '</span>' +
        (zhang_time ? '<span>' + zhang_esc(zhang_time) + '</span>' : '') +
        '</div>' +
        '<div class="zhang_admin_item_actions">' +
        '<button type="button" class="zhang_admin_btn zhang_admin_btn_sm" data-act="edit" data-id="' + zhang_esc(zhang_id) + '">编辑</button>' +
        '<button type="button" class="zhang_admin_btn zhang_admin_btn_sm zhang_admin_btn_danger" data-act="del" data-id="' + zhang_esc(zhang_id) + '">删除</button>' +
        '</div>' +
        '</div>' +
        '</article>';
    }

    function zhang_loadList() {
      zhang_renderLoading(zhang_list, '正在加载分类列表……');
      const zhang_query = new URLSearchParams();
      zhang_query.set('page', String(zhang_state.page));
      zhang_query.set('size', String(zhang_state.size));
      if (zhang_state.kw) {
        zhang_query.set('kw', zhang_state.kw);
      }

      return zhang_api('/api/admin/category/list?' + zhang_query.toString()).then(function (zhang_data) {
        zhang_state.list = zhang_data && Array.isArray(zhang_data.list) ? zhang_data.list : [];
        zhang_state.total = Number(zhang_data && zhang_data.total) || 0;
        if (!zhang_state.list.length) {
          zhang_renderEmpty(zhang_list, '暂无分类，点击「新增分类」创建');
        } else {
          zhang_list.innerHTML = zhang_state.list.map(zhang_categoryCard).join('');
        }
        zhang_updatePager(zhang_pager, zhang_info, zhang_prev, zhang_next, zhang_state.page, zhang_state.total, zhang_state.size);
      }).catch(function (zhang_err) {
        console.error('[zhang-admin] 分类列表加载失败：', zhang_err);
        zhang_renderError(zhang_list, zhang_err.message);
        if (zhang_pager) {
          zhang_pager.hidden = true;
        }
        zhang_toast('分类列表加载失败：' + zhang_err.message, 'fail');
      });
    }

    function zhang_openForm(zhang_item) {
      zhang_state.editingId = zhang_item ? zhang_idOf(zhang_item, 'category') : null;
      if (zhang_modalTitle) {
        zhang_modalTitle.textContent = zhang_item ? '编辑分类' : '新增分类';
      }
      if (zhang_name) {
        zhang_name.value = zhang_item ? String(zhang_pick(zhang_item, ['name', 'zhang_name'], '')) : '';
      }
      if (zhang_sort) {
        zhang_sort.value = zhang_item
          ? String(zhang_pick(zhang_item, ['sort', 'sortOrder', 'sort_order', 'zhang_sort'], 0))
          : '0';
      }
      if (zhang_status) {
        zhang_status.value = !zhang_item || zhang_statusOn(zhang_pick(zhang_item, ['status', 'zhang_status'], 1)) ? '1' : '0';
      }
      zhang_openModal(zhang_modal);
      if (zhang_name) {
        zhang_name.focus();
      }
    }

    function zhang_deleteItem(zhang_item) {
      const zhang_id = zhang_idOf(zhang_item, 'category');
      const zhang_nameText = zhang_pick(zhang_item, ['name', 'zhang_name'], '该分类');
      if (!window.confirm('确定删除分类「' + zhang_nameText + '」吗？该分类下的文章可能受影响。')) {
        return;
      }
      zhang_api('/api/admin/category/' + encodeURIComponent(zhang_id), { method: 'DELETE' }).then(function () {
        zhang_toast('分类已删除', 'ok');
        if (zhang_state.list.length === 1 && zhang_state.page > 1) {
          zhang_state.page -= 1;
        }
        zhang_loadList();
      }).catch(function (zhang_err) {
        console.error('[zhang-admin] 删除分类失败：', zhang_err);
        zhang_toast('删除失败：' + zhang_err.message, 'fail');
      });
    }

    if (zhang_search) {
      zhang_search.addEventListener('submit', function (zhang_event) {
        zhang_event.preventDefault();
        zhang_state.kw = zhang_kw ? zhang_kw.value.trim() : '';
        zhang_state.page = 1;
        zhang_loadList();
      });
    }

    if (zhang_addBtn) {
      zhang_addBtn.addEventListener('click', function () {
        zhang_openForm(null);
      });
    }

    if (zhang_prev) {
      zhang_prev.addEventListener('click', function () {
        if (zhang_state.page > 1) {
          zhang_state.page -= 1;
          zhang_loadList();
        }
      });
    }

    if (zhang_next) {
      zhang_next.addEventListener('click', function () {
        const zhang_totalPages = Math.max(1, Math.ceil(zhang_state.total / zhang_state.size));
        if (zhang_state.page < zhang_totalPages) {
          zhang_state.page += 1;
          zhang_loadList();
        }
      });
    }

    zhang_list.addEventListener('click', function (zhang_event) {
      const zhang_btn = zhang_event.target.closest('button[data-act]');
      if (!zhang_btn) {
        return;
      }
      if (zhang_btn.getAttribute('data-act') === 'reload') {
        zhang_loadList();
        return;
      }
      const zhang_id = zhang_btn.getAttribute('data-id');
      const zhang_item = zhang_state.list.find(function (zhang_row) {
        return String(zhang_idOf(zhang_row, 'category')) === String(zhang_id);
      });
      if (!zhang_item) {
        return;
      }
      if (zhang_btn.getAttribute('data-act') === 'edit') {
        zhang_openForm(zhang_item);
      } else if (zhang_btn.getAttribute('data-act') === 'del') {
        zhang_deleteItem(zhang_item);
      }
    });

    if (zhang_form) {
      zhang_form.addEventListener('submit', function (zhang_event) {
        zhang_event.preventDefault();
        if (zhang_state.busy) {
          return;
        }
        const zhang_sortText = zhang_sort ? zhang_sort.value.trim() : '';
        const zhang_sortValue = zhang_sortText === '' ? 0 : Number(zhang_sortText);
        const zhang_payload = {
          name: zhang_name ? zhang_name.value.trim() : '',
          sort: zhang_sortValue,
          status: zhang_status ? Number(zhang_status.value) : 1
        };

        if (!zhang_payload.name) {
          zhang_toast('请输入分类名称', 'fail');
          if (zhang_name) {
            zhang_name.focus();
          }
          return;
        }
        if (!Number.isFinite(zhang_sortValue) || zhang_sortValue < 0 || Math.floor(zhang_sortValue) !== zhang_sortValue) {
          zhang_toast('排序需为不小于 0 的整数', 'fail');
          if (zhang_sort) {
            zhang_sort.focus();
          }
          return;
        }

        zhang_state.busy = true;
        if (zhang_saveBtn) {
          zhang_saveBtn.disabled = true;
          zhang_saveBtn.textContent = '保存中…';
        }
        const zhang_isEdit = zhang_state.editingId !== null && zhang_state.editingId !== '';
        const zhang_url = zhang_isEdit
          ? '/api/admin/category/' + encodeURIComponent(zhang_state.editingId)
          : '/api/admin/category/add';

        zhang_api(zhang_url, {
          method: zhang_isEdit ? 'PUT' : 'POST',
          body: JSON.stringify(zhang_payload)
        }).then(function () {
          zhang_closeModal(zhang_modal);
          zhang_toast(zhang_isEdit ? '分类已更新' : '分类已创建', 'ok');
          if (!zhang_isEdit) {
            zhang_state.page = 1;
          }
          zhang_loadList();
        }).catch(function (zhang_err) {
          console.error('[zhang-admin] 保存分类失败：', zhang_err);
          zhang_toast('保存失败：' + zhang_err.message, 'fail');
        }).then(function () {
          zhang_state.busy = false;
          if (zhang_saveBtn) {
            zhang_saveBtn.disabled = false;
            zhang_saveBtn.textContent = '保存';
          }
        });
      });
    }

    zhang_loadList();
    console.log('[zhang-admin] 分类管理页加载完成');
  }

  // ---------- 用户管理 ----------
  function zhang_initUserPage() {
    const zhang_user = zhang_guard();
    if (!zhang_user) {
      return;
    }
    zhang_bindChrome(zhang_user);

    const zhang_state = { page: 1, size: 8, kw: '', total: 0, list: [], editingId: null, busy: false };
    const zhang_list = zhang_el('zhang_admin_user_list');
    const zhang_pager = zhang_el('zhang_admin_user_pager');
    const zhang_info = zhang_el('zhang_admin_user_pageinfo');
    const zhang_prev = zhang_el('zhang_admin_user_prev');
    const zhang_next = zhang_el('zhang_admin_user_next');
    const zhang_kw = zhang_el('zhang_admin_user_kw');
    const zhang_search = zhang_el('zhang_admin_user_search');
    const zhang_modal = zhang_el('zhang_admin_user_modal');
    const zhang_modalTitle = zhang_el('zhang_admin_user_modal_title');
    const zhang_form = zhang_el('zhang_admin_user_form');
    const zhang_nickname = zhang_el('zhang_admin_user_nickname');
    const zhang_status = zhang_el('zhang_admin_user_status');
    const zhang_role = zhang_el('zhang_admin_user_role');
    const zhang_saveBtn = zhang_el('zhang_admin_user_save');

    if (!zhang_list) {
      return;
    }

    zhang_bindModal(zhang_modal);

    function zhang_isSelf(zhang_item) {
      const zhang_selfId = zhang_pick(zhang_user, ['id', 'zhang_id', 'userId', 'zhang_user_id'], '');
      const zhang_itemId = zhang_idOf(zhang_item, 'user');
      if (zhang_selfId !== '' && String(zhang_selfId) === String(zhang_itemId)) {
        return true;
      }
      const zhang_selfName = zhang_pick(zhang_user, ['username', 'zhang_username'], '');
      const zhang_itemName = zhang_pick(zhang_item, ['username', 'zhang_username'], '');
      return zhang_selfName !== '' && String(zhang_selfName) === String(zhang_itemName);
    }

    function zhang_userCard(zhang_item) {
      const zhang_id = zhang_idOf(zhang_item, 'user');
      const zhang_nicknameText = zhang_pick(zhang_item, ['nickname', 'zhang_nickname', 'name'], '未设置昵称');
      const zhang_usernameText = zhang_pick(zhang_item, ['username', 'zhang_username'], '');
      const zhang_roleText = String(zhang_pick(zhang_item, ['role', 'zhang_role'], 'user')).toLowerCase();
      const zhang_isAdmin = zhang_roleText === 'admin';
      const zhang_on = zhang_statusOn(zhang_pick(zhang_item, ['status', 'zhang_status'], 1));
      const zhang_self = zhang_isSelf(zhang_item);
      const zhang_time = zhang_formatDate(zhang_pick(zhang_item, [
        'createdAt', 'created_at', 'zhang_created_at', 'updatedAt', 'updated_at', 'zhang_updated_at'
      ], ''));

      return '<article class="zhang_admin_item zhang_admin_item_plain" data-id="' + zhang_esc(zhang_id) + '">' +
        '<div class="zhang_admin_user_head">' +
        '<span class="zhang_admin_avatar">' + zhang_esc(zhang_initialOf(zhang_nicknameText)) + '</span>' +
        '<div class="zhang_admin_user_name">' +
        '<h3 class="zhang_admin_item_title">' + zhang_esc(zhang_nicknameText) + '</h3>' +
        (zhang_usernameText ? '<span class="zhang_admin_username">@' + zhang_esc(zhang_usernameText) + '</span>' : '') +
        '</div>' +
        '</div>' +
        '<div class="zhang_admin_item_meta">' +
        '<span class="zhang_admin_badge ' + (zhang_isAdmin ? 'is_admin' : 'is_user') + '">' + (zhang_isAdmin ? '管理员' : '普通用户') + '</span>' +
        '<span class="zhang_admin_badge ' + (zhang_on ? 'is_on' : 'is_off') + '">' + (zhang_on ? '启用' : '禁用') + '</span>' +
        '<span>ID ' + zhang_esc(zhang_id) + '</span>' +
        (zhang_time ? '<span>' + zhang_esc(zhang_time) + '</span>' : '') +
        '</div>' +
        '<div class="zhang_admin_item_actions">' +
        '<button type="button" class="zhang_admin_btn zhang_admin_btn_sm" data-act="edit" data-id="' + zhang_esc(zhang_id) + '">编辑</button>' +
        '<button type="button" class="zhang_admin_btn zhang_admin_btn_sm zhang_admin_btn_danger" data-act="del" data-id="' + zhang_esc(zhang_id) + '"' +
        (zhang_self ? ' disabled' : '') + '>删除</button>' +
        (zhang_self ? '<span class="zhang_admin_self_flag">当前登录账号</span>' : '') +
        '</div>' +
        '</article>';
    }

    function zhang_loadList() {
      zhang_renderLoading(zhang_list, '正在加载用户列表……');
      const zhang_query = new URLSearchParams();
      zhang_query.set('page', String(zhang_state.page));
      zhang_query.set('size', String(zhang_state.size));
      if (zhang_state.kw) {
        zhang_query.set('kw', zhang_state.kw);
      }

      return zhang_api('/api/admin/user/list?' + zhang_query.toString()).then(function (zhang_data) {
        zhang_state.list = zhang_data && Array.isArray(zhang_data.list) ? zhang_data.list : [];
        zhang_state.total = Number(zhang_data && zhang_data.total) || 0;
        if (!zhang_state.list.length) {
          zhang_renderEmpty(zhang_list, '暂无用户数据');
        } else {
          zhang_list.innerHTML = zhang_state.list.map(zhang_userCard).join('');
        }
        zhang_updatePager(zhang_pager, zhang_info, zhang_prev, zhang_next, zhang_state.page, zhang_state.total, zhang_state.size);
      }).catch(function (zhang_err) {
        console.error('[zhang-admin] 用户列表加载失败：', zhang_err);
        zhang_renderError(zhang_list, zhang_err.message);
        if (zhang_pager) {
          zhang_pager.hidden = true;
        }
        zhang_toast('用户列表加载失败：' + zhang_err.message, 'fail');
      });
    }

    function zhang_openForm(zhang_item) {
      zhang_state.editingId = zhang_idOf(zhang_item, 'user');
      if (zhang_modalTitle) {
        zhang_modalTitle.textContent = '编辑用户';
      }
      if (zhang_nickname) {
        zhang_nickname.value = String(zhang_pick(zhang_item, ['nickname', 'zhang_nickname', 'name'], ''));
      }
      if (zhang_status) {
        zhang_status.value = zhang_statusOn(zhang_pick(zhang_item, ['status', 'zhang_status'], 1)) ? '1' : '0';
      }
      if (zhang_role) {
        zhang_role.value = String(zhang_pick(zhang_item, ['role', 'zhang_role'], 'user')).toLowerCase() === 'admin' ? 'admin' : 'user';
      }
      zhang_openModal(zhang_modal);
      if (zhang_nickname) {
        zhang_nickname.focus();
      }
    }

    function zhang_deleteItem(zhang_item) {
      const zhang_id = zhang_idOf(zhang_item, 'user');
      const zhang_nicknameText = zhang_pick(zhang_item, ['nickname', 'username'], '该用户');
      if (zhang_isSelf(zhang_item)) {
        zhang_toast('不能删除当前登录账号', 'fail');
        return;
      }
      if (!window.confirm('确定删除用户「' + zhang_nicknameText + '」吗？删除后不可恢复。')) {
        return;
      }
      zhang_api('/api/admin/user/' + encodeURIComponent(zhang_id), { method: 'DELETE' }).then(function () {
        zhang_toast('用户已删除', 'ok');
        if (zhang_state.list.length === 1 && zhang_state.page > 1) {
          zhang_state.page -= 1;
        }
        zhang_loadList();
      }).catch(function (zhang_err) {
        console.error('[zhang-admin] 删除用户失败：', zhang_err);
        zhang_toast('删除失败：' + zhang_err.message, 'fail');
      });
    }

    if (zhang_search) {
      zhang_search.addEventListener('submit', function (zhang_event) {
        zhang_event.preventDefault();
        zhang_state.kw = zhang_kw ? zhang_kw.value.trim() : '';
        zhang_state.page = 1;
        zhang_loadList();
      });
    }

    if (zhang_prev) {
      zhang_prev.addEventListener('click', function () {
        if (zhang_state.page > 1) {
          zhang_state.page -= 1;
          zhang_loadList();
        }
      });
    }

    if (zhang_next) {
      zhang_next.addEventListener('click', function () {
        const zhang_totalPages = Math.max(1, Math.ceil(zhang_state.total / zhang_state.size));
        if (zhang_state.page < zhang_totalPages) {
          zhang_state.page += 1;
          zhang_loadList();
        }
      });
    }

    zhang_list.addEventListener('click', function (zhang_event) {
      const zhang_btn = zhang_event.target.closest('button[data-act]');
      if (!zhang_btn) {
        return;
      }
      if (zhang_btn.getAttribute('data-act') === 'reload') {
        zhang_loadList();
        return;
      }
      const zhang_id = zhang_btn.getAttribute('data-id');
      const zhang_item = zhang_state.list.find(function (zhang_row) {
        return String(zhang_idOf(zhang_row, 'user')) === String(zhang_id);
      });
      if (!zhang_item) {
        return;
      }
      if (zhang_btn.getAttribute('data-act') === 'edit') {
        zhang_openForm(zhang_item);
      } else if (zhang_btn.getAttribute('data-act') === 'del') {
        zhang_deleteItem(zhang_item);
      }
    });

    if (zhang_form) {
      zhang_form.addEventListener('submit', function (zhang_event) {
        zhang_event.preventDefault();
        if (zhang_state.busy) {
          return;
        }
        const zhang_payload = {
          nickname: zhang_nickname ? zhang_nickname.value.trim() : '',
          status: zhang_status ? Number(zhang_status.value) : 1,
          role: zhang_role ? zhang_role.value : 'user'
        };

        if (!zhang_payload.nickname) {
          zhang_toast('请输入用户昵称', 'fail');
          if (zhang_nickname) {
            zhang_nickname.focus();
          }
          return;
        }
        if (zhang_payload.nickname.length > 30) {
          zhang_toast('昵称不能超过 30 个字符', 'fail');
          return;
        }

        zhang_state.busy = true;
        if (zhang_saveBtn) {
          zhang_saveBtn.disabled = true;
          zhang_saveBtn.textContent = '保存中…';
        }

        zhang_api('/api/admin/user/' + encodeURIComponent(zhang_state.editingId), {
          method: 'PUT',
          body: JSON.stringify(zhang_payload)
        }).then(function () {
          const zhang_item = zhang_state.list.find(function (zhang_row) {
            return String(zhang_idOf(zhang_row, 'user')) === String(zhang_state.editingId);
          });
          if (zhang_item && zhang_isSelf(zhang_item)) {
            const zhang_saved = JSON.parse(localStorage.getItem(zhang_USER_KEY) || '{}');
            zhang_saved.nickname = zhang_payload.nickname;
            zhang_saved.status = zhang_payload.status;
            zhang_saved.role = zhang_payload.role;
            localStorage.setItem(zhang_USER_KEY, JSON.stringify(zhang_saved));
            const zhang_who = zhang_el('zhang_admin_who');
            if (zhang_who) {
              zhang_who.textContent = zhang_payload.nickname;
            }
          }
          zhang_closeModal(zhang_modal);
          zhang_toast('用户信息已更新', 'ok');
          zhang_loadList();
        }).catch(function (zhang_err) {
          console.error('[zhang-admin] 保存用户失败：', zhang_err);
          zhang_toast('保存失败：' + zhang_err.message, 'fail');
        }).then(function () {
          zhang_state.busy = false;
          if (zhang_saveBtn) {
            zhang_saveBtn.disabled = false;
            zhang_saveBtn.textContent = '保存';
          }
        });
      });
    }

    zhang_loadList();
    console.log('[zhang-admin] 用户管理页加载完成');
  }

  // ---------- 页面分发 ----------
  if (zhang_PAGE === 'login') {
    zhang_initLogin();
  } else if (zhang_PAGE === 'dashboard') {
    zhang_initDashboard();
  } else if (zhang_PAGE === 'article') {
    zhang_initArticlePage();
  } else if (zhang_PAGE === 'category') {
    zhang_initCategoryPage();
  } else if (zhang_PAGE === 'user') {
    zhang_initUserPage();
  } else {
    console.warn('[zhang-admin] 未识别的管理端页面：' + zhang_PAGE);
  }
})();

/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-03 | 大模型：DeepSeek-V4.1-Flash
 * 说明：移动端公共脚本（按 document.body.dataset.page 分发页面逻辑）
 *      包含：Toast、登录态读写、接口封装、Tabbar 高亮、滚动监听、搜索历史、
 *            首页轮播、分类 Tab、列表加载更多、搜索过滤、表单校验等
 */
(function zhang_initMobile() {
  'use strict';

  const zhang_TOKEN_KEY = 'zhang_token';
  const zhang_USER_KEY = 'zhang_user';
  const zhang_HISTORY_KEY = 'zhang_search_history';
  const zhang_FAVORITE_KEY = 'zhang_favorite_ids';
  const zhang_PAGE = document.body.dataset.page || 'index';
  const zhang_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');
  const zhang_DEFAULT_COVER = 'images/duplicate-text-scanning.jpg';

  /* ================= 基础工具 ================= */
  function zhang_qs(zhang_sel, zhang_root) {
    return (zhang_root || document).querySelector(zhang_sel);
  }

  function zhang_qsa(zhang_sel, zhang_root) {
    return Array.prototype.slice.call((zhang_root || document).querySelectorAll(zhang_sel));
  }

  function zhang_esc(zhang_value) {
    return String(zhang_value === null || zhang_value === undefined ? '' : zhang_value)
      .replace(/[&<>"']/g, function (zhang_ch) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[zhang_ch];
      });
  }

  function zhang_formatDate(zhang_value) {
    if (!zhang_value) {
      return '';
    }
    const zhang_date = new Date(String(zhang_value).replace(/-/g, '/'));
    if (Number.isNaN(zhang_date.getTime())) {
      return String(zhang_value).slice(0, 10);
    }
    const zhang_pad = function (zhang_v) { return String(zhang_v).padStart(2, '0'); };
    return zhang_date.getFullYear() + '-' + zhang_pad(zhang_date.getMonth() + 1) + '-' + zhang_pad(zhang_date.getDate());
  }

  function zhang_coverOf(zhang_cover) {
    const zhang_src = zhang_cover ? String(zhang_cover).trim() : '';
    return zhang_src || zhang_DEFAULT_COVER;
  }

  /* ================= Toast ================= */
  let zhang_toastEl = null;
  let zhang_toastTimer = 0;

  function zhang_toast(zhang_msg, zhang_type) {
    if (!zhang_msg) {
      return;
    }
    if (!zhang_toastEl) {
      zhang_toastEl = document.createElement('div');
      zhang_toastEl.className = 'zhang_m_toast';
      zhang_toastEl.setAttribute('role', 'status');
      document.body.appendChild(zhang_toastEl);
    }
    zhang_toastEl.className = 'zhang_m_toast' + (zhang_type ? ' is_' + zhang_type : '');
    zhang_toastEl.textContent = zhang_msg;
    window.clearTimeout(zhang_toastTimer);
    // 强制回流以重新触发过渡
    void zhang_toastEl.offsetWidth;
    zhang_toastEl.classList.add('is_show');
    zhang_toastTimer = window.setTimeout(function () {
      zhang_toastEl.classList.remove('is_show');
    }, 2200);
  }

  /* ================= 登录态（localStorage） ================= */
  function zhang_getToken() {
    try {
      return window.localStorage.getItem(zhang_TOKEN_KEY) || '';
    } catch (zhang_err) {
      console.error('[zhang] 读取 token 失败：', zhang_err);
      return '';
    }
  }

  function zhang_getUser() {
    try {
      const zhang_raw = window.localStorage.getItem(zhang_USER_KEY);
      return zhang_raw ? JSON.parse(zhang_raw) : null;
    } catch (zhang_err) {
      console.error('[zhang] 读取用户信息失败：', zhang_err);
      return null;
    }
  }

  function zhang_setAuth(zhang_token, zhang_user) {
    try {
      if (zhang_token) {
        window.localStorage.setItem(zhang_TOKEN_KEY, zhang_token);
      }
      if (zhang_user) {
        window.localStorage.setItem(zhang_USER_KEY, JSON.stringify(zhang_user));
      }
    } catch (zhang_err) {
      console.error('[zhang] 保存登录态失败：', zhang_err);
    }
  }

  function zhang_clearAuth() {
    try {
      window.localStorage.removeItem(zhang_TOKEN_KEY);
      window.localStorage.removeItem(zhang_USER_KEY);
      window.localStorage.removeItem(zhang_FAVORITE_KEY);
    } catch (zhang_err) {
      console.error('[zhang] 清除登录态失败：', zhang_err);
    }
  }

  /* ================= 收藏缓存（localStorage） ================= */
  function zhang_getFavIds() {
    try {
      const zhang_raw = window.localStorage.getItem(zhang_FAVORITE_KEY);
      const zhang_ids = zhang_raw ? JSON.parse(zhang_raw) : [];
      return Array.isArray(zhang_ids) ? zhang_ids : [];
    } catch (zhang_err) {
      console.error('[zhang] 读取收藏缓存失败：', zhang_err);
      return [];
    }
  }

  function zhang_cacheFavorite(zhang_articleId, zhang_favorited) {
    const zhang_ids = zhang_getFavIds().filter(function (zhang_id) {
      return String(zhang_id) !== String(zhang_articleId);
    });
    if (zhang_favorited) {
      zhang_ids.unshift(zhang_articleId);
    }
    try {
      window.localStorage.setItem(zhang_FAVORITE_KEY, JSON.stringify(zhang_ids.slice(0, 60)));
    } catch (zhang_err) {
      console.error('[zhang] 保存收藏缓存失败：', zhang_err);
    }
  }

  /* ================= 接口封装 ================= */
  async function zhang_api(zhang_url, zhang_options) {
    const zhang_opts = zhang_options || {};
    const zhang_headers = Object.assign({}, zhang_opts.headers || {});
    if (zhang_opts.body && !zhang_headers['Content-Type']) {
      zhang_headers['Content-Type'] = 'application/json';
    }
    if (zhang_opts.auth !== false) {
      const zhang_token = zhang_getToken();
      if (zhang_token) {
        zhang_headers.Authorization = 'Bearer ' + zhang_token;
      }
    }

    let zhang_resp;
    try {
      zhang_resp = await fetch(zhang_url, Object.assign({}, zhang_opts, { headers: zhang_headers }));
    } catch (zhang_err) {
      console.error('[zhang] 网络请求失败：', zhang_url, zhang_err);
      throw new Error('网络异常，请检查网络后重试');
    }

    let zhang_json;
    try {
      zhang_json = await zhang_resp.json();
    } catch (zhang_err) {
      console.error('[zhang] 响应解析失败：', zhang_url, zhang_err);
      throw new Error('服务响应异常，请稍后重试');
    }

    console.log('[zhang] 接口返回：', zhang_url, zhang_json);
    if (!zhang_json || zhang_json.code !== 0) {
      throw new Error((zhang_json && zhang_json.msg) || '请求失败');
    }
    return zhang_json.data;
  }

  /* ================= 搜索历史（localStorage） ================= */
  function zhang_getHistory() {
    try {
      const zhang_raw = window.localStorage.getItem(zhang_HISTORY_KEY);
      const zhang_list = zhang_raw ? JSON.parse(zhang_raw) : [];
      return Array.isArray(zhang_list) ? zhang_list : [];
    } catch (zhang_err) {
      console.error('[zhang] 读取搜索历史失败：', zhang_err);
      return [];
    }
  }

  function zhang_pushHistory(zhang_kw) {
    const zhang_key = String(zhang_kw || '').trim();
    if (!zhang_key) {
      return;
    }
    const zhang_list = zhang_getHistory().filter(function (zhang_item) {
      return zhang_item !== zhang_key;
    });
    zhang_list.unshift(zhang_key);
    try {
      window.localStorage.setItem(zhang_HISTORY_KEY, JSON.stringify(zhang_list.slice(0, 10)));
    } catch (zhang_err) {
      console.error('[zhang] 保存搜索历史失败：', zhang_err);
    }
  }

  function zhang_clearHistory() {
    try {
      window.localStorage.removeItem(zhang_HISTORY_KEY);
    } catch (zhang_err) {
      console.error('[zhang] 清空搜索历史失败：', zhang_err);
    }
  }

  /* ================= 通用渲染 ================= */
  function zhang_articleHtml(zhang_item) {
    const zhang_data = zhang_item || {};
    const zhang_id = zhang_data.id === null || zhang_data.id === undefined ? '' : zhang_data.id;
    const zhang_title = zhang_esc(zhang_data.title || '未命名模板');
    const zhang_summary = zhang_esc(zhang_data.summary || '点击查看模板详情与清理说明。');
    const zhang_cover = zhang_esc(zhang_coverOf(zhang_data.cover));
    const zhang_category = zhang_esc(zhang_data.categoryName || '未分类');
    const zhang_views = Number(zhang_data.views || 0);
    const zhang_date = zhang_esc(zhang_formatDate(zhang_data.createdAt || zhang_data.created_at));

    return '<a class="zhang_m_article zhang_m_reveal" href="detail.html?id=' + encodeURIComponent(zhang_id) + '">' +
      '<div class="zhang_m_article_cover"><img class="zhang_m_img" src="' + zhang_cover + '" alt="' + zhang_title + '" loading="lazy"></div>' +
      '<div class="zhang_m_article_body">' +
        '<h3 class="zhang_m_article_title">' + zhang_title + '</h3>' +
        '<p class="zhang_m_article_sum">' + zhang_summary + '</p>' +
        '<div class="zhang_m_article_meta">' +
          '<span class="zhang_m_pill">' + zhang_category + '</span>' +
          '<span>' + zhang_views + ' 浏览</span>' +
          (zhang_date ? '<span>' + zhang_date + '</span>' : '') +
        '</div>' +
      '</div>' +
    '</a>';
  }

  function zhang_emptyHtml(zhang_text) {
    return '<div class="zhang_m_empty"><i>◇</i>' + zhang_esc(zhang_text) + '</div>';
  }

  function zhang_loadingHtml(zhang_text) {
    return '<div class="zhang_m_loading"><span class="zhang_m_spinner"></span>' + zhang_esc(zhang_text || '加载中…') + '</div>';
  }

  function zhang_skeletonHtml(zhang_count) {
    let zhang_html = '';
    for (let zhang_i = 0; zhang_i < (zhang_count || 3); zhang_i += 1) {
      zhang_html += '<div class="zhang_m_skeleton"></div>';
    }
    return zhang_html;
  }

  /* ================= 表单校验 ================= */
  function zhang_validateField(zhang_input, zhang_message) {
    if (!zhang_input) {
      return true;
    }
    const zhang_field = zhang_input.closest('.zhang_m_field');
    const zhang_err = zhang_field ? zhang_field.querySelector('.zhang_m_field_err') : null;
    if (zhang_message) {
      if (zhang_field) {
        zhang_field.classList.add('is_invalid');
      }
      if (zhang_err) {
        zhang_err.textContent = zhang_message;
      }
      return false;
    }
    if (zhang_field) {
      zhang_field.classList.remove('is_invalid');
    }
    return true;
  }

  function zhang_redirectTarget(zhang_fallback) {
    const zhang_redirect = new URLSearchParams(window.location.search).get('redirect');
    return zhang_redirect || zhang_fallback || 'profile.html';
  }

  /* ================= 公共：Tabbar / 滚动 / 图片兜底 ================= */
  function zhang_bindTabbar() {
    const zhang_map = {
      index: 'index',
      list: 'list',
      clean: 'clean',
      profile: 'profile',
      detail: 'list',
      search: 'list',
      login: 'profile',
      register: 'profile'
    };
    const zhang_current = zhang_map[zhang_PAGE] || zhang_PAGE;
    zhang_qsa('.zhang_m_tab').forEach(function (zhang_tab) {
      const zhang_isCurrent = zhang_tab.dataset.tab === zhang_current;
      zhang_tab.classList.toggle('is_active', zhang_isCurrent);
      if (zhang_isCurrent) {
        zhang_tab.setAttribute('aria-current', 'page');
      }
    });
  }

  function zhang_bindScroll() {
    const zhang_topBtn = zhang_qs('#zhang_top_btn');
    const zhang_header = zhang_qs('.zhang_m_header');
    let zhang_ticking = false;

    function zhang_update() {
      const zhang_scroll = window.scrollY || document.documentElement.scrollTop || 0;
      if (zhang_topBtn) {
        zhang_topBtn.classList.toggle('is_show', zhang_scroll > 320);
      }
      if (zhang_header) {
        zhang_header.classList.toggle('is_scrolled', zhang_scroll > 8);
      }
      zhang_ticking = false;
    }

    window.addEventListener('scroll', function () {
      if (!zhang_ticking) {
        zhang_ticking = true;
        window.requestAnimationFrame(zhang_update);
      }
    }, { passive: true });

    if (zhang_topBtn) {
      zhang_topBtn.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: zhang_MOTION.matches ? 'auto' : 'smooth' });
      });
    }

    zhang_update();
  }

  function zhang_bindImageFallback() {
    document.addEventListener('error', function (zhang_event) {
      const zhang_target = zhang_event.target;
      if (zhang_target && zhang_target.tagName === 'IMG' && zhang_target.classList.contains('zhang_m_img')) {
        if (zhang_target.getAttribute('src') !== zhang_DEFAULT_COVER) {
          zhang_target.src = zhang_DEFAULT_COVER;
        }
      }
    }, true);
  }

  /* ================= 首页：轮播 + 推荐 ================= */
  function zhang_initCarousel() {
    const zhang_carousel = zhang_qs('#zhang_carousel');
    if (!zhang_carousel) {
      return;
    }
    const zhang_track = zhang_qs('#zhang_carousel_track', zhang_carousel);
    const zhang_dotsBox = zhang_qs('#zhang_carousel_dots', zhang_carousel);
    if (!zhang_track || !zhang_dotsBox) {
      return;
    }
    const zhang_slides = Array.prototype.slice.call(zhang_track.children);
    if (!zhang_slides.length) {
      return;
    }

    let zhang_index = 0;
    let zhang_timer = 0;

    const zhang_dots = zhang_slides.map(function (zhang_slide, zhang_i) {
      const zhang_dot = document.createElement('button');
      zhang_dot.type = 'button';
      zhang_dot.className = 'zhang_m_dot' + (zhang_i === 0 ? ' is_active' : '');
      zhang_dot.setAttribute('aria-label', '第 ' + (zhang_i + 1) + ' 张');
      zhang_dot.addEventListener('click', function () {
        zhang_go(zhang_i);
        zhang_start();
      });
      zhang_dotsBox.appendChild(zhang_dot);
      return zhang_dot;
    });

    function zhang_go(zhang_next) {
      zhang_index = (zhang_next + zhang_slides.length) % zhang_slides.length;
      zhang_track.style.transform = 'translateX(-' + (zhang_index * 100) + '%)';
      zhang_dots.forEach(function (zhang_dot, zhang_i) {
        zhang_dot.classList.toggle('is_active', zhang_i === zhang_index);
      });
    }

    function zhang_stop() {
      if (zhang_timer) {
        window.clearInterval(zhang_timer);
        zhang_timer = 0;
      }
    }

    function zhang_start() {
      zhang_stop();
      if (zhang_MOTION.matches || zhang_slides.length < 2) {
        return;
      }
      zhang_timer = window.setInterval(function () {
        zhang_go(zhang_index + 1);
      }, 3600);
    }

    let zhang_startX = 0;
    let zhang_startY = 0;
    let zhang_touching = false;

    zhang_carousel.addEventListener('touchstart', function (zhang_event) {
      if (zhang_event.touches.length !== 1) {
        return;
      }
      zhang_startX = zhang_event.touches[0].clientX;
      zhang_startY = zhang_event.touches[0].clientY;
      zhang_touching = true;
      zhang_stop();
    }, { passive: true });

    zhang_carousel.addEventListener('touchend', function (zhang_event) {
      if (!zhang_touching) {
        return;
      }
      zhang_touching = false;
      const zhang_touch = zhang_event.changedTouches[0];
      const zhang_dx = zhang_touch.clientX - zhang_startX;
      const zhang_dy = zhang_touch.clientY - zhang_startY;
      if (Math.abs(zhang_dx) > 36 && Math.abs(zhang_dx) > Math.abs(zhang_dy)) {
        zhang_go(zhang_index + (zhang_dx < 0 ? 1 : -1));
      }
      zhang_start();
    }, { passive: true });

    zhang_carousel.addEventListener('mouseenter', zhang_stop);
    zhang_carousel.addEventListener('mouseleave', zhang_start);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        zhang_stop();
      } else {
        zhang_start();
      }
    });

    zhang_start();
    console.log('[zhang] 首页轮播已启动，共 ' + zhang_slides.length + ' 张');
  }

  async function zhang_initIndexPage() {
    zhang_initCarousel();

    const zhang_form = zhang_qs('#zhang_index_search_form');
    if (zhang_form) {
      zhang_form.addEventListener('submit', function (zhang_event) {
        zhang_event.preventDefault();
        const zhang_input = zhang_qs('#zhang_index_search_input', zhang_form);
        const zhang_kw = (zhang_input.value || '').trim();
        if (!zhang_kw) {
          zhang_toast('请输入要搜索的关键词', 'fail');
          zhang_input.focus();
          return;
        }
        zhang_pushHistory(zhang_kw);
        window.location.href = 'search.html?kw=' + encodeURIComponent(zhang_kw);
      });
    }

    const zhang_box = zhang_qs('#zhang_index_articles');
    if (!zhang_box) {
      return;
    }
    zhang_box.innerHTML = zhang_skeletonHtml(2);
    try {
      const zhang_data = await zhang_api('/api/article/list?page=1&size=4', { auth: false });
      const zhang_list = (zhang_data && zhang_data.list) || [];
      if (!zhang_list.length) {
        zhang_box.innerHTML = zhang_emptyHtml('暂无推荐模板，去模板中心逛逛吧');
        return;
      }
      zhang_box.innerHTML = zhang_list.map(zhang_articleHtml).join('');
    } catch (zhang_err) {
      console.error('[zhang] 推荐模板加载失败：', zhang_err);
      zhang_box.innerHTML = zhang_emptyHtml('推荐模板加载失败，请稍后重试');
    }
  }

  /* ================= 模板中心：分类 Tab + 列表分页 ================= */
  async function zhang_initListPage() {
    const zhang_state = {
      page: 1,
      size: 10,
      categoryId: '',
      total: 0,
      loaded: 0,
      loading: false,
      finished: false
    };

    const zhang_tabsBox = zhang_qs('#zhang_list_tabs');
    const zhang_listBox = zhang_qs('#zhang_list_articles');
    const zhang_moreBtn = zhang_qs('#zhang_list_more');
    const zhang_countEl = zhang_qs('#zhang_list_count');

    if (zhang_moreBtn) {
      zhang_moreBtn.addEventListener('click', function () {
        if (zhang_state.loading || zhang_state.finished) {
          return;
        }
        zhang_state.page += 1;
        zhang_loadArticles(true);
      });
    }

    function zhang_renderTabs(zhang_list) {
      if (!zhang_tabsBox) {
        return;
      }
      const zhang_all = '<button class="zhang_m_tabchip is_active" type="button" data-id="">全部</button>';
      const zhang_html = zhang_list.map(function (zhang_item) {
        return '<button class="zhang_m_tabchip" type="button" data-id="' + encodeURIComponent(zhang_item.id) + '">' + zhang_esc(zhang_item.name) + '</button>';
      }).join('');
      zhang_tabsBox.innerHTML = zhang_all + zhang_html;

      zhang_qsa('.zhang_m_tabchip', zhang_tabsBox).forEach(function (zhang_chip) {
        zhang_chip.addEventListener('click', function () {
          zhang_qsa('.zhang_m_tabchip', zhang_tabsBox).forEach(function (zhang_other) {
            zhang_other.classList.toggle('is_active', zhang_other === zhang_chip);
          });
          zhang_state.categoryId = zhang_chip.dataset.id || '';
          zhang_state.page = 1;
          zhang_state.loaded = 0;
          zhang_state.finished = false;
          zhang_loadArticles(false);
        });
      });
    }

    async function zhang_loadCategories() {
      if (!zhang_tabsBox) {
        return;
      }
      zhang_tabsBox.innerHTML = '<button class="zhang_m_tabchip is_active" type="button">全部</button>';
      try {
        const zhang_data = await zhang_api('/api/category/list', { auth: false });
        const zhang_list = (zhang_data && zhang_data.list) || [];
        console.log('[zhang] 分类列表：', zhang_list);
        zhang_renderTabs(zhang_list);
      } catch (zhang_err) {
        console.error('[zhang] 分类加载失败：', zhang_err);
        zhang_renderTabs([]);
      }
    }

    async function zhang_loadArticles(zhang_append) {
      if (!zhang_listBox || zhang_state.loading) {
        return;
      }
      if (zhang_append && zhang_state.finished) {
        return;
      }
      zhang_state.loading = true;

      if (zhang_append) {
        if (zhang_moreBtn) {
          zhang_moreBtn.disabled = true;
          zhang_moreBtn.textContent = '加载中…';
        }
      } else {
        zhang_listBox.innerHTML = zhang_skeletonHtml(3);
        if (zhang_moreBtn) {
          zhang_moreBtn.hidden = true;
        }
      }

      let zhang_url = '/api/article/list?page=' + zhang_state.page + '&size=' + zhang_state.size;
      if (zhang_state.categoryId) {
        zhang_url += '&categoryId=' + encodeURIComponent(zhang_state.categoryId);
      }

      try {
        const zhang_data = await zhang_api(zhang_url, { auth: false });
        const zhang_list = (zhang_data && zhang_data.list) || [];
        zhang_state.total = zhang_data && typeof zhang_data.total === 'number' ? zhang_data.total : zhang_list.length;

        if (!zhang_append) {
          zhang_listBox.innerHTML = '';
        }
        if (!zhang_list.length && !zhang_append) {
          zhang_listBox.innerHTML = zhang_emptyHtml('该分类下暂无模板');
        } else {
          zhang_listBox.insertAdjacentHTML('beforeend', zhang_list.map(zhang_articleHtml).join(''));
        }

        zhang_state.loaded += zhang_list.length;
        zhang_state.finished = zhang_list.length < zhang_state.size || zhang_state.loaded >= zhang_state.total;

        if (zhang_countEl) {
          zhang_countEl.textContent = '共 ' + zhang_state.total + ' 个模板';
        }
        if (zhang_moreBtn) {
          zhang_moreBtn.hidden = zhang_state.finished;
          zhang_moreBtn.disabled = false;
          zhang_moreBtn.textContent = '加载更多';
        }
      } catch (zhang_err) {
        console.error('[zhang] 模板列表加载失败：', zhang_err);
        if (!zhang_append) {
          zhang_listBox.innerHTML = zhang_emptyHtml('模板加载失败，请稍后重试');
        }
        if (zhang_countEl) {
          zhang_countEl.textContent = '加载失败';
        }
        if (zhang_moreBtn) {
          zhang_moreBtn.hidden = true;
        }
        zhang_toast(zhang_err.message, 'fail');
      } finally {
        zhang_state.loading = false;
      }
    }

    const zhang_searchForm = zhang_qs('#zhang_list_search_form');
    if (zhang_searchForm) {
      zhang_searchForm.addEventListener('submit', function (zhang_event) {
        zhang_event.preventDefault();
        const zhang_input = zhang_qs('#zhang_list_search_input', zhang_searchForm);
        const zhang_kw = (zhang_input.value || '').trim();
        if (!zhang_kw) {
          zhang_toast('请输入要搜索的关键词', 'fail');
          return;
        }
        zhang_pushHistory(zhang_kw);
        window.location.href = 'search.html?kw=' + encodeURIComponent(zhang_kw);
      });
    }

    zhang_loadCategories();
    zhang_loadArticles(false);
  }

  /* ================= 详情页 ================= */
  async function zhang_initDetailPage() {
    const zhang_params = new URLSearchParams(window.location.search);
    const zhang_id = zhang_params.get('id');
    const zhang_loading = zhang_qs('#zhang_detail_loading');
    const zhang_error = zhang_qs('#zhang_detail_error');
    const zhang_article = zhang_qs('#zhang_detail_article');

    if (!zhang_id) {
      if (zhang_loading) {
        zhang_loading.hidden = true;
      }
      if (zhang_error) {
        zhang_error.hidden = false;
        zhang_error.innerHTML = '<i>✕</i>缺少文章 ID，无法加载详情';
      }
      console.error('[zhang] 详情页缺少 id 参数');
      return;
    }

    try {
      const zhang_data = await zhang_api('/api/article/detail?id=' + encodeURIComponent(zhang_id), { auth: false });
      const zhang_item = (zhang_data && (zhang_data.article || zhang_data)) || {};
      console.log('[zhang] 文章详情：', zhang_item);

      if (zhang_loading) {
        zhang_loading.hidden = true;
      }
      if (zhang_article) {
        zhang_article.hidden = false;
      }

      const zhang_cover = zhang_qs('#zhang_detail_cover');
      if (zhang_cover) {
        zhang_cover.src = zhang_coverOf(zhang_item.cover);
        zhang_cover.alt = zhang_item.title || '模板封面';
      }

      const zhang_setText = function (zhang_selector, zhang_text) {
        const zhang_el = zhang_qs(zhang_selector);
        if (zhang_el) {
          zhang_el.textContent = zhang_text;
        }
      };

      zhang_setText('#zhang_detail_category', zhang_item.categoryName || '未分类');
      zhang_setText('#zhang_detail_title', zhang_item.title || '未命名模板');
      zhang_setText('#zhang_detail_summary', zhang_item.summary || '');
      zhang_setText('#zhang_detail_views', Number(zhang_item.views || 0) + ' 浏览');
      zhang_setText('#zhang_detail_date', zhang_formatDate(zhang_item.createdAt || zhang_item.created_at));

      const zhang_body = zhang_qs('#zhang_detail_body');
      if (zhang_body) {
        const zhang_paragraphs = String(zhang_item.content || '')
          .split(/\r?\n+/)
          .map(function (zhang_line) { return zhang_line.trim(); })
          .filter(Boolean);
        zhang_body.innerHTML = zhang_paragraphs.length
          ? zhang_paragraphs.map(function (zhang_p) { return '<p>' + zhang_esc(zhang_p) + '</p>'; }).join('')
          : '<p>' + zhang_esc(zhang_item.summary || '暂无正文内容。') + '</p>';
      }

      zhang_bindFavorite(zhang_item);
      zhang_loadRelated(zhang_item.categoryId, zhang_id);
    } catch (zhang_err) {
      console.error('[zhang] 文章详情加载失败：', zhang_err);
      if (zhang_loading) {
        zhang_loading.hidden = true;
      }
      if (zhang_error) {
        zhang_error.hidden = false;
        zhang_error.innerHTML = '<i>✕</i>' + zhang_esc(zhang_err.message || '文章加载失败');
      }
      zhang_toast(zhang_err.message, 'fail');
    }
  }

  function zhang_bindFavorite(zhang_item) {
    const zhang_btn = zhang_qs('#zhang_detail_fav');
    if (!zhang_btn) {
      return;
    }
    const zhang_cached = zhang_getFavIds().some(function (zhang_id) {
      return String(zhang_id) === String(zhang_item && zhang_item.id);
    });
    let zhang_favorited = Boolean(zhang_item && zhang_item.favorited) || zhang_cached;

    function zhang_paint() {
      zhang_btn.classList.toggle('is_active', zhang_favorited);
      zhang_btn.textContent = zhang_favorited ? '★ 已收藏' : '☆ 收藏模板';
    }

    zhang_paint();

    zhang_btn.addEventListener('click', async function () {
      if (!zhang_getToken()) {
        zhang_toast('请先登录后再收藏', 'fail');
        window.setTimeout(function () {
          window.location.href = 'login.html?redirect=' + encodeURIComponent(window.location.pathname + window.location.search);
        }, 650);
        return;
      }
      zhang_btn.disabled = true;
      try {
        const zhang_data = await zhang_api('/api/favorite/toggle', {
          method: 'POST',
          body: JSON.stringify({ articleId: zhang_item.id })
        });
        zhang_favorited = Boolean(zhang_data && zhang_data.favorited);
        zhang_cacheFavorite(zhang_item.id, zhang_favorited);
        zhang_paint();
        zhang_toast(zhang_favorited ? '已收藏该模板' : '已取消收藏', 'ok');
      } catch (zhang_err) {
        console.error('[zhang] 收藏操作失败：', zhang_err);
        if (/登录|token|401/i.test(zhang_err.message || '')) {
          zhang_clearAuth();
          zhang_toast('登录状态已失效，请重新登录', 'fail');
        } else {
          zhang_toast(zhang_err.message, 'fail');
        }
      } finally {
        zhang_btn.disabled = false;
      }
    });
  }

  async function zhang_loadRelated(zhang_categoryId, zhang_currentId) {
    const zhang_box = zhang_qs('#zhang_detail_related');
    if (!zhang_box) {
      return;
    }
    if (!zhang_categoryId) {
      zhang_box.innerHTML = zhang_emptyHtml('暂无相关推荐');
      return;
    }
    zhang_box.innerHTML = zhang_loadingHtml('正在加载相关推荐…');
    try {
      const zhang_data = await zhang_api(
        '/api/article/list?page=1&size=3&categoryId=' + encodeURIComponent(zhang_categoryId),
        { auth: false }
      );
      const zhang_list = ((zhang_data && zhang_data.list) || []).filter(function (zhang_item) {
        return String(zhang_item.id) !== String(zhang_currentId);
      }).slice(0, 3);

      if (!zhang_list.length) {
        zhang_box.innerHTML = zhang_emptyHtml('暂无相关推荐');
        return;
      }
      zhang_box.innerHTML = zhang_list.map(zhang_articleHtml).join('');
    } catch (zhang_err) {
      console.error('[zhang] 相关推荐加载失败：', zhang_err);
      zhang_box.innerHTML = zhang_emptyHtml('相关推荐加载失败');
    }
  }

  /* ================= 搜索页 ================= */
  async function zhang_initSearchPage() {
    const zhang_form = zhang_qs('#zhang_search_form');
    const zhang_input = zhang_qs('#zhang_search_input');
    const zhang_results = zhang_qs('#zhang_search_results');
    const zhang_count = zhang_qs('#zhang_search_count');
    const zhang_historyBox = zhang_qs('#zhang_search_history');
    const zhang_kwFromUrl = new URLSearchParams(window.location.search).get('kw') || '';

    if (zhang_kwFromUrl && zhang_input) {
      zhang_input.value = zhang_kwFromUrl;
    }

    function zhang_renderHistory() {
      if (!zhang_historyBox) {
        return;
      }
      const zhang_list = zhang_getHistory();
      if (!zhang_list.length) {
        zhang_historyBox.innerHTML = zhang_emptyHtml('暂无搜索记录，输入关键词开始搜索');
        return;
      }
      zhang_historyBox.innerHTML = '<div class="zhang_m_hist">' +
        zhang_list.map(function (zhang_kw) {
          return '<button type="button" class="zhang_m_hist_chip" data-kw="' + zhang_esc(zhang_kw) + '">' + zhang_esc(zhang_kw) + '</button>';
        }).join('') +
        '<button type="button" class="zhang_m_hist_clear" id="zhang_hist_clear">清空</button>' +
      '</div>';

      zhang_qsa('.zhang_m_hist_chip', zhang_historyBox).forEach(function (zhang_chip) {
        zhang_chip.addEventListener('click', function () {
          const zhang_kw = zhang_chip.dataset.kw || '';
          if (zhang_input) {
            zhang_input.value = zhang_kw;
          }
          zhang_doSearch(zhang_kw);
        });
      });

      const zhang_clear = zhang_qs('#zhang_hist_clear', zhang_historyBox);
      if (zhang_clear) {
        zhang_clear.addEventListener('click', function () {
          zhang_clearHistory();
          zhang_renderHistory();
          zhang_toast('搜索历史已清空', 'ok');
        });
      }
    }

    async function zhang_doSearch(zhang_kw) {
      const zhang_key = String(zhang_kw || '').trim();
      if (!zhang_key) {
        zhang_toast('请输入搜索关键词', 'fail');
        if (zhang_input) {
          zhang_input.focus();
        }
        return;
      }
      if (!zhang_results) {
        return;
      }

      zhang_pushHistory(zhang_key);
      zhang_renderHistory();
      window.history.replaceState(null, '', 'search.html?kw=' + encodeURIComponent(zhang_key));

      zhang_results.innerHTML = zhang_loadingHtml('正在搜索“' + zhang_key + '”…');
      if (zhang_count) {
        zhang_count.textContent = '搜索中…';
      }

      try {
        const zhang_data = await zhang_api(
          '/api/article/search?kw=' + encodeURIComponent(zhang_key) + '&page=1&size=10',
          { auth: false }
        );
        const zhang_list = (zhang_data && zhang_data.list) || [];
        const zhang_total = zhang_data && typeof zhang_data.total === 'number' ? zhang_data.total : zhang_list.length;

        if (zhang_count) {
          zhang_count.textContent = '“' + zhang_key + '” 共 ' + zhang_total + ' 条结果';
        }
        if (!zhang_list.length) {
          zhang_results.innerHTML = zhang_emptyHtml('没有找到相关模板，换个关键词试试');
          return;
        }
        zhang_results.innerHTML = '<div class="zhang_m_list">' + zhang_list.map(zhang_articleHtml).join('') + '</div>';
      } catch (zhang_err) {
        console.error('[zhang] 搜索失败：', zhang_err);
        if (zhang_count) {
          zhang_count.textContent = '搜索失败';
        }
        zhang_results.innerHTML = zhang_emptyHtml('搜索失败，请稍后重试');
        zhang_toast(zhang_err.message, 'fail');
      }
    }

    if (zhang_form) {
      zhang_form.addEventListener('submit', function (zhang_event) {
        zhang_event.preventDefault();
        zhang_doSearch(zhang_input ? zhang_input.value : '');
      });
    }

    zhang_renderHistory();

    if (zhang_kwFromUrl) {
      zhang_doSearch(zhang_kwFromUrl);
    } else if (zhang_count) {
      zhang_count.textContent = '输入关键词搜索模板';
    }
  }

  /* ================= 登录页 ================= */
  function zhang_initLoginPage() {
    const zhang_form = zhang_qs('#zhang_login_form');
    if (!zhang_form) {
      return;
    }
    const zhang_username = zhang_qs('#zhang_login_username');
    const zhang_password = zhang_qs('#zhang_login_password');
    const zhang_submit = zhang_qs('#zhang_login_submit');
    const zhang_adminPanel = zhang_qs('#zhang_login_admin');

    zhang_form.addEventListener('submit', async function (zhang_event) {
      zhang_event.preventDefault();
      const zhang_u = (zhang_username.value || '').trim();
      const zhang_p = zhang_password.value || '';

      let zhang_ok = true;
      zhang_ok = zhang_validateField(zhang_username, /^[A-Za-z0-9_]{4,20}$/.test(zhang_u) ? '' : '用户名需为 4-20 位字母、数字或下划线') && zhang_ok;
      zhang_ok = zhang_validateField(zhang_password, /^.{6,20}$/.test(zhang_p) ? '' : '密码长度需为 6-20 位') && zhang_ok;
      if (!zhang_ok) {
        return;
      }

      zhang_submit.disabled = true;
      const zhang_originalText = zhang_submit.textContent;
      zhang_submit.textContent = '登录中…';

      try {
        const zhang_data = await zhang_api('/api/user/login', {
          method: 'POST',
          auth: false,
          body: JSON.stringify({ username: zhang_u, password: zhang_p })
        });
        zhang_setAuth(zhang_data.token, zhang_data.user);
        zhang_toast('登录成功，欢迎回来', 'ok');

        const zhang_user = zhang_data.user || {};
        if (zhang_user.role === 'admin') {
          if (zhang_adminPanel) {
            zhang_adminPanel.hidden = false;
            zhang_adminPanel.scrollIntoView({ behavior: zhang_MOTION.matches ? 'auto' : 'smooth', block: 'center' });
          }
          return;
        }
        window.setTimeout(function () {
          window.location.href = zhang_redirectTarget('profile.html');
        }, 450);
      } catch (zhang_err) {
        console.error('[zhang] 登录失败：', zhang_err);
        zhang_toast(zhang_err.message || '登录失败', 'fail');
      } finally {
        zhang_submit.disabled = false;
        zhang_submit.textContent = zhang_originalText;
      }
    });
  }

  /* ================= 注册页 ================= */
  function zhang_initRegisterPage() {
    const zhang_form = zhang_qs('#zhang_register_form');
    if (!zhang_form) {
      return;
    }
    const zhang_username = zhang_qs('#zhang_register_username');
    const zhang_password = zhang_qs('#zhang_register_password');
    const zhang_confirm = zhang_qs('#zhang_register_confirm');
    const zhang_nickname = zhang_qs('#zhang_register_nickname');
    const zhang_email = zhang_qs('#zhang_register_email');
    const zhang_phone = zhang_qs('#zhang_register_phone');
    const zhang_submit = zhang_qs('#zhang_register_submit');

    zhang_form.addEventListener('submit', async function (zhang_event) {
      zhang_event.preventDefault();
      const zhang_u = (zhang_username.value || '').trim();
      const zhang_p = zhang_password.value || '';
      const zhang_c = zhang_confirm.value || '';
      const zhang_n = (zhang_nickname.value || '').trim();
      const zhang_e = (zhang_email.value || '').trim();
      const zhang_ph = (zhang_phone.value || '').trim();

      let zhang_ok = true;
      zhang_ok = zhang_validateField(zhang_username, /^[A-Za-z0-9_]{4,20}$/.test(zhang_u) ? '' : '用户名需为 4-20 位字母、数字或下划线') && zhang_ok;
      zhang_ok = zhang_validateField(zhang_password, /^.{6,20}$/.test(zhang_p) ? '' : '密码长度需为 6-20 位') && zhang_ok;
      zhang_ok = zhang_validateField(zhang_confirm, zhang_c === zhang_p && zhang_c ? '' : '两次输入的密码不一致') && zhang_ok;
      zhang_ok = zhang_validateField(zhang_nickname, /^.{2,20}$/.test(zhang_n) ? '' : '昵称长度需为 2-20 位') && zhang_ok;
      zhang_ok = zhang_validateField(zhang_email, /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(zhang_e) ? '' : '请输入正确的邮箱地址') && zhang_ok;
      zhang_ok = zhang_validateField(zhang_phone, /^1[3-9]\d{9}$/.test(zhang_ph) ? '' : '请输入正确的 11 位手机号') && zhang_ok;
      if (!zhang_ok) {
        return;
      }

      zhang_submit.disabled = true;
      const zhang_originalText = zhang_submit.textContent;
      zhang_submit.textContent = '注册中…';

      try {
        const zhang_data = await zhang_api('/api/user/register', {
          method: 'POST',
          auth: false,
          body: JSON.stringify({
            username: zhang_u,
            password: zhang_p,
            nickname: zhang_n,
            email: zhang_e,
            phone: zhang_ph
          })
        });
        zhang_setAuth(zhang_data.token, zhang_data.user);
        zhang_toast('注册成功，正在进入个人中心', 'ok');
        window.setTimeout(function () {
          window.location.href = zhang_redirectTarget('profile.html');
        }, 550);
      } catch (zhang_err) {
        console.error('[zhang] 注册失败：', zhang_err);
        zhang_toast(zhang_err.message || '注册失败', 'fail');
      } finally {
        zhang_submit.disabled = false;
        zhang_submit.textContent = zhang_originalText;
      }
    });
  }

  /* ================= 个人中心 ================= */
  function zhang_renderAdminGateway() {
    const zhang_urlEl = zhang_qs('#zhang_admin_url');
    if (zhang_urlEl) {
      zhang_urlEl.textContent = window.location.origin + '/admin/dashboard.html';
    }
  }

  async function zhang_initProfilePage() {
    zhang_renderAdminGateway();

    const zhang_loading = zhang_qs('#zhang_profile_loading');
    const zhang_guest = zhang_qs('#zhang_profile_guest');
    const zhang_card = zhang_qs('#zhang_profile_card');
    const zhang_main = zhang_qs('#zhang_profile_main');

    function zhang_showGuest() {
      if (zhang_loading) {
        zhang_loading.hidden = true;
      }
      if (zhang_guest) {
        zhang_guest.hidden = false;
      }
      if (zhang_card) {
        zhang_card.hidden = true;
      }
      if (zhang_main) {
        zhang_main.hidden = true;
      }
    }

    const zhang_token = zhang_getToken();
    if (!zhang_token) {
      zhang_showGuest();
      return;
    }

    try {
      const zhang_data = await zhang_api('/api/user/info');
      const zhang_user = (zhang_data && (zhang_data.user || zhang_data)) || {};

      if (zhang_loading) {
        zhang_loading.hidden = true;
      }
      if (zhang_guest) {
        zhang_guest.hidden = true;
      }
      if (zhang_card) {
        zhang_card.hidden = false;
      }
      if (zhang_main) {
        zhang_main.hidden = false;
      }

      const zhang_avatar = zhang_qs('#zhang_profile_avatar');
      const zhang_name = zhang_qs('#zhang_profile_name');
      const zhang_usernameEl = zhang_qs('#zhang_profile_username');
      const zhang_role = zhang_qs('#zhang_profile_role');
      const zhang_time = zhang_qs('#zhang_profile_time');

      const zhang_displayName = zhang_user.nickname || zhang_user.username || '未命名用户';
      if (zhang_avatar) {
        zhang_avatar.textContent = String(zhang_displayName).trim().charAt(0).toUpperCase() || 'Z';
      }
      if (zhang_name) {
        zhang_name.textContent = zhang_displayName;
      }
      if (zhang_usernameEl) {
        zhang_usernameEl.textContent = '@' + (zhang_user.username || 'unknown');
      }
      if (zhang_role) {
        const zhang_isAdmin = zhang_user.role === 'admin';
        zhang_role.textContent = zhang_isAdmin ? '管理员 ADMIN' : '普通用户 USER';
        zhang_role.classList.toggle('is_admin', zhang_isAdmin);
      }
      if (zhang_time) {
        zhang_time.textContent = zhang_user.createdAt ? ('加入于 ' + zhang_formatDate(zhang_user.createdAt)) : '';
      }

      zhang_loadFavorites();
      zhang_loadHistory();
    } catch (zhang_err) {
      console.error('[zhang] 用户信息加载失败：', zhang_err);
      zhang_clearAuth();
      zhang_showGuest();
      zhang_toast('登录状态已失效，请重新登录', 'fail');
    }
  }

  async function zhang_loadFavorites() {
    const zhang_box = zhang_qs('#zhang_fav_list');
    if (!zhang_box) {
      return;
    }
    zhang_box.innerHTML = zhang_loadingHtml('正在加载收藏…');
    try {
      const zhang_data = await zhang_api('/api/favorite/list');
      const zhang_raw = zhang_data && (zhang_data.list || zhang_data);
      const zhang_list = Array.isArray(zhang_raw) ? zhang_raw : [];
      if (!zhang_list.length) {
        zhang_box.innerHTML = zhang_emptyHtml('还没有收藏模板，去模板中心看看吧');
        return;
      }
      zhang_box.innerHTML = zhang_list.map(function (zhang_item) {
        return zhang_articleHtml(zhang_item.article || zhang_item);
      }).join('');
    } catch (zhang_err) {
      console.error('[zhang] 收藏列表加载失败：', zhang_err);
      zhang_box.innerHTML = zhang_emptyHtml('收藏加载失败，请稍后重试');
    }
  }

  async function zhang_loadHistory() {
    const zhang_box = zhang_qs('#zhang_history_list');
    if (!zhang_box) {
      return;
    }
    zhang_box.innerHTML = zhang_loadingHtml('正在加载清理历史…');
    try {
      const zhang_data = await zhang_api('/api/clean/history?limit=5', { auth: false });
      const zhang_list = (zhang_data && zhang_data.list) || [];
      if (!zhang_list.length) {
        zhang_box.innerHTML = zhang_emptyHtml('暂无清理记录，去清理页试试吧');
        return;
      }
      zhang_box.innerHTML = zhang_list.map(function (zhang_item) {
        const zhang_batch = zhang_item.zhang_batch_code || zhang_item.batchCode || zhang_item.batch_code || zhang_item.id || '';
        const zhang_title = zhang_item.title || zhang_item.zhang_file_name || zhang_item.fileName ||
          zhang_item.filename || ('清理批次 ' + zhang_batch);
        const zhang_time = zhang_formatDate(
          zhang_item.zhang_created_at || zhang_item.createdAt || zhang_item.created_at || zhang_item.time
        );
        const zhang_length = zhang_item.zhang_length;
        const zhang_removed = [zhang_item.removedCount, zhang_item.removed_count, zhang_item.duplicateCount, zhang_item.duplicate_count]
          .filter(function (zhang_v) { return typeof zhang_v === 'number'; })[0];
        let zhang_badge = '已完成';
        if (typeof zhang_removed === 'number') {
          zhang_badge = '移除 ' + zhang_removed + ' 条';
        } else if (typeof zhang_length === 'number') {
          zhang_badge = '原文 ' + zhang_length + ' 字';
        } else if (zhang_item.zhang_status) {
          zhang_badge = String(zhang_item.zhang_status);
        }
        return '<div class="zhang_m_history_item">' +
          '<div class="zhang_m_history_main">' +
            '<div class="zhang_m_history_name">' + zhang_esc(zhang_title) + '</div>' +
            '<div class="zhang_m_history_meta">' + zhang_esc(zhang_time || '时间未知') + '</div>' +
          '</div>' +
          '<span class="zhang_m_history_badge">' + zhang_esc(zhang_badge) + '</span>' +
        '</div>';
      }).join('');
    } catch (zhang_err) {
      console.error('[zhang] 清理历史加载失败：', zhang_err);
      zhang_box.innerHTML = zhang_emptyHtml('清理历史加载失败，请稍后重试');
    }
  }

  function zhang_bindLogout() {
    const zhang_btn = zhang_qs('#zhang_logout_btn');
    if (!zhang_btn) {
      return;
    }
    zhang_btn.addEventListener('click', function () {
      if (!window.confirm('确定退出当前账号吗？')) {
        return;
      }
      zhang_clearAuth();
      zhang_toast('已退出登录', 'ok');
      window.setTimeout(function () {
        window.location.reload();
      }, 500);
    });
  }

  /* ================= 启动分发 ================= */
  function zhang_boot() {
    zhang_bindTabbar();
    zhang_bindScroll();
    zhang_bindImageFallback();
    zhang_bindLogout();
    zhang_renderAdminGateway();

    console.log('[zhang] 移动端页面启动：' + zhang_PAGE);

    if (zhang_PAGE === 'index') {
      zhang_initIndexPage();
    } else if (zhang_PAGE === 'list') {
      zhang_initListPage();
    } else if (zhang_PAGE === 'detail') {
      zhang_initDetailPage();
    } else if (zhang_PAGE === 'search') {
      zhang_initSearchPage();
    } else if (zhang_PAGE === 'login') {
      zhang_initLoginPage();
    } else if (zhang_PAGE === 'register') {
      zhang_initRegisterPage();
    } else if (zhang_PAGE === 'profile') {
      zhang_initProfilePage();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', zhang_boot);
  } else {
    zhang_boot();
  }
})();

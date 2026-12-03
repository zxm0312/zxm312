/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-11-30 | 大模型：DeepSeek-V4.1-Flash
 * 说明：数据库连接页交互（提交账号密码 → 调用 /api/database/test → 展示结果）
 */
(function zhang_initDatabasePage() {
  const zhang_form = document.getElementById('zhang_db_form');
  const zhang_user = document.getElementById('zhang_db_user');
  const zhang_pwd = document.getElementById('zhang_db_pwd');
  const zhang_submit = document.getElementById('zhang_db_submit');
  const zhang_state = document.getElementById('zhang_db_state');
  const zhang_msg = document.getElementById('zhang_db_msg');
  const zhang_msgText = document.getElementById('zhang_db_msg_text');
  const zhang_info = document.getElementById('zhang_db_info');
  const zhang_infoHost = document.getElementById('zhang_info_host');
  const zhang_infoDatabase = document.getElementById('zhang_info_database');
  const zhang_infoExists = document.getElementById('zhang_info_exists');
  const zhang_infoVersion = document.getElementById('zhang_info_version');

  const zhang_API = '/api/database/test';

  // 切换面板右上角状态标签
  function zhang_setState(zhang_type, zhang_text) {
    zhang_state.textContent = zhang_text;
    zhang_state.classList.remove('is_ok', 'is_fail');

    if (zhang_type === 'ok') {
      zhang_state.classList.add('is_ok');
    } else if (zhang_type === 'fail') {
      zhang_state.classList.add('is_fail');
    }
  }

  // 展示提示信息（成功 / 失败 / 等待）
  function zhang_showMessage(zhang_type, zhang_text) {
    zhang_msg.classList.remove('is_ok', 'is_fail');
    zhang_msg.querySelector('.zhang_msg_icon').textContent = zhang_type === 'ok' ? '✔' : zhang_type === 'fail' ? '✕' : '◇';

    if (zhang_type === 'ok') {
      zhang_msg.classList.add('is_ok');
    } else if (zhang_type === 'fail') {
      zhang_msg.classList.add('is_fail');
    }

    zhang_msgText.textContent = zhang_text;
  }

  function zhang_renderInfo(zhang_data) {
    zhang_infoHost.textContent = zhang_data.host || '-';
    zhang_infoDatabase.textContent = zhang_data.database || '-';
    zhang_infoExists.textContent = zhang_data.databaseExists ? '已创建' : '未创建';
    zhang_infoVersion.textContent = zhang_data.version || '-';
    zhang_info.hidden = false;
  }

  function zhang_setLoading(zhang_loading) {
    zhang_submit.disabled = zhang_loading;
    zhang_submit.textContent = zhang_loading ? '连接中 / CONNECTING...' : '建立连接 / CONNECT';
  }

  async function zhang_handleSubmit(zhang_event) {
    zhang_event.preventDefault();

    const zhang_username = zhang_user.value.trim();
    const zhang_password = zhang_pwd.value;

    if (!zhang_username || !zhang_password) {
      zhang_setState('fail', 'INVALID');
      zhang_showMessage('fail', '请输入用户名和密码后再建立连接');
      zhang_info.hidden = true;
      return;
    }

    zhang_setLoading(true);
    zhang_setState('', 'LINKING');
    zhang_showMessage('', '正在连接数据库，请稍候...');
    zhang_info.hidden = true;

    try {
      const zhang_response = await fetch(zhang_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: zhang_username, password: zhang_password })
      });

      const zhang_result = await zhang_response.json();
      console.log('[zhang] 数据库连接接口返回：', zhang_result);

      if (zhang_result.code === 0) {
        zhang_setState('ok', 'ONLINE');
        zhang_showMessage('ok', zhang_result.msg || '数据库连接成功');
        zhang_renderInfo(zhang_result.data || {});
      } else {
        zhang_setState('fail', 'ERROR');
        zhang_showMessage('fail', zhang_result.msg || '数据库连接失败');
        console.error('[zhang] 数据库连接失败：', zhang_result);
      }
    } catch (zhang_err) {
      console.error('[zhang] 请求接口异常：', zhang_err);
      zhang_setState('fail', 'OFFLINE');
      zhang_showMessage('fail', '请求失败：无法访问后端服务，请确认服务已启动');
    } finally {
      zhang_setLoading(false);
    }
  }

  if (!zhang_form) {
    console.error('[zhang] 未找到数据库连接表单，页面脚本未初始化');
    return;
  }

  zhang_form.addEventListener('submit', zhang_handleSubmit);

  console.log('[zhang] 数据库连接页加载完成');
})();

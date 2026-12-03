/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-01 | 大模型：DeepSeek-V4.1-Flash
 * 说明：重复文本清理页交互（输入 → 识别 → 左右对比 → 确认清理 → 导出 / 回滚 / 驳回）
 */
(function zhang_initCleanPage() {
  const zhang_get = function (zhang_id) { return document.getElementById(zhang_id); };

  const zhang_text = zhang_get('zhang_text');
  const zhang_file = zhang_get('zhang_file');
  const zhang_fileName = zhang_get('zhang_file_name');
  const zhang_msg = zhang_get('zhang_msg');
  const zhang_msgText = zhang_get('zhang_msg_text');
  const zhang_detectBtn = zhang_get('zhang_detect_btn');
  const zhang_clearBtn = zhang_get('zhang_clear_btn');
  const zhang_applyBtn = zhang_get('zhang_apply_btn');
  const zhang_rollbackBtn = zhang_get('zhang_rollback_btn');
  const zhang_resultText = zhang_get('zhang_result_text');
  const zhang_logs = zhang_get('zhang_logs');
  const zhang_groupsBox = zhang_get('zhang_groups');
  const zhang_loading = zhang_get('zhang_loading');
  const zhang_loadingText = zhang_get('zhang_loading_text');
  const zhang_inputState = zhang_get('zhang_input_state');
  const zhang_compareState = zhang_get('zhang_compare_state');
  const zhang_resultState = zhang_get('zhang_result_state');
  const zhang_engine = zhang_get('zhang_engine');
  const zhang_statSegments = zhang_get('zhang_stat_segments');
  const zhang_statGroups = zhang_get('zhang_stat_groups');
  const zhang_statDupes = zhang_get('zhang_stat_dupes');
  const zhang_exportOriginal = zhang_get('zhang_export_original');
  const zhang_exportCleaned = zhang_get('zhang_export_cleaned');
  const zhang_exportReport = zhang_get('zhang_export_report');

  const zhang_state = {
    batchCode: '',
    text: '',
    groups: [],
    engine: 'local',
    sourceType: 'paste',
    fileName: '',
    strictness: 'medium',
    busy: false
  };

  const zhang_ACTION = { detect: '识别', apply: '应用清理', rollback: '回滚', reject: '驳回', adjust: '手动调整' };
  const zhang_ACTOR = { ai: 'AI', user: '用户', system: '系统' };

  function zhang_esc(zhang_value) {
    return String(zhang_value === null || zhang_value === undefined ? '' : zhang_value).replace(/[&<>"']/g, function (zhang_ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[zhang_ch];
    });
  }

  function zhang_setBlockState(zhang_el, zhang_type, zhang_textValue) {
    zhang_el.className = 'zhang_block_state';
    if (zhang_type === 'ok') {
      zhang_el.classList.add('is_ok');
    } else if (zhang_type === 'busy') {
      zhang_el.classList.add('is_busy');
    } else if (zhang_type === 'fail') {
      zhang_el.classList.add('is_fail');
    }
    zhang_el.textContent = zhang_textValue;
  }

  function zhang_showMsg(zhang_type, zhang_textValue) {
    zhang_msg.classList.remove('is_ok', 'is_fail');
    zhang_msg.querySelector('.zhang_msg_icon').textContent = zhang_type === 'ok' ? '✔' : zhang_type === 'fail' ? '✕' : '◇';
    if (zhang_type === 'ok') {
      zhang_msg.classList.add('is_ok');
    } else if (zhang_type === 'fail') {
      zhang_msg.classList.add('is_fail');
    }
    zhang_msgText.textContent = zhang_textValue;
  }

  function zhang_formatTime(zhang_value) {
    if (!zhang_value) {
      return '';
    }
    const zhang_date = new Date(zhang_value);
    if (Number.isNaN(zhang_date.getTime())) {
      return String(zhang_value);
    }
    const zhang_pad = function (zhang_v) { return String(zhang_v).padStart(2, '0'); };
    return `${zhang_pad(zhang_date.getMonth() + 1)}-${zhang_pad(zhang_date.getDate())} ` +
      `${zhang_pad(zhang_date.getHours())}:${zhang_pad(zhang_date.getMinutes())}:${zhang_pad(zhang_date.getSeconds())}`;
  }

  function zhang_setBusy(zhang_busy, zhang_textValue) {
    zhang_state.busy = zhang_busy;
    zhang_detectBtn.disabled = zhang_busy;
    zhang_loading.hidden = !zhang_busy;
    if (zhang_busy) {
      zhang_loadingText.textContent = zhang_textValue || '正在分析文本语义，请稍候……';
      zhang_setBlockState(zhang_inputState, 'busy', 'ANALYZING');
      zhang_setBlockState(zhang_compareState, 'busy', 'ANALYZING');
    }
  }

  function zhang_updateExportButtons() {
    const zhang_has = Boolean(zhang_state.batchCode);
    zhang_exportOriginal.disabled = !zhang_has;
    zhang_exportCleaned.disabled = !zhang_has;
    zhang_exportReport.disabled = !zhang_has;
    zhang_rollbackBtn.disabled = !zhang_has;
  }

  function zhang_renderStats(zhang_stats) {
    const zhang_isLlm = zhang_state.engine === 'llm';
    zhang_engine.textContent = `ENGINE: ${zhang_isLlm ? 'LLM' : 'LOCAL'}`;
    zhang_engine.classList.toggle('is_local', !zhang_isLlm);
    zhang_statSegments.textContent = zhang_stats.segmentCount || 0;
    zhang_statGroups.textContent = zhang_stats.groupCount || 0;
    zhang_statDupes.textContent = zhang_stats.duplicateCount || 0;
  }

  function zhang_renderLogs(zhang_logList) {
    if (!Array.isArray(zhang_logList) || !zhang_logList.length) {
      zhang_logs.innerHTML = '<li class="zhang_log_empty">暂无操作记录</li>';
      return;
    }

    zhang_logs.innerHTML = zhang_logList.map(function (zhang_log) {
      const zhang_actor = zhang_log.zhang_actor;
      const zhang_cls = zhang_actor === 'user' ? 'is_user' : zhang_actor === 'ai' ? 'is_ai' : 'is_system';
      return `<li class="zhang_log_item ${zhang_cls}">
        <span class="zhang_log_actor">${zhang_esc(zhang_ACTOR[zhang_actor] || zhang_actor)}</span>
        <span>${zhang_esc(zhang_ACTION[zhang_log.zhang_action] || zhang_log.zhang_action)}</span>
        <span>${zhang_esc(zhang_log.zhang_target || '')}</span>
        <span>${zhang_esc(zhang_log.zhang_detail || '')}</span>
        <span class="zhang_log_time">${zhang_esc(zhang_formatTime(zhang_log.zhang_created_at))}</span>
      </li>`;
    }).join('');

    zhang_logs.scrollTop = zhang_logs.scrollHeight;
  }

  function zhang_itemHtml(zhang_groupNo, zhang_item) {
    const zhang_checked = zhang_item.role === 'keep' ? 'checked' : '';
    return `<div class="zhang_item">
      <label class="zhang_item_keep" title="保留此版本">
        <input type="radio" name="zhang_keep_${zhang_groupNo}" value="${zhang_item.itemNo}" ${zhang_checked}>
      </label>
      <p class="zhang_item_text">${zhang_esc(zhang_item.content)}</p>
      <span class="zhang_item_role">条目 ${zhang_item.itemNo} · ${zhang_item.role === 'keep' ? '默认保留' : '默认移除'}</span>
    </div>`;
  }

  function zhang_groupHtml(zhang_group) {
    const zhang_confidence = Number(zhang_group.confidence) || 0;
    const zhang_level = zhang_confidence >= 85 ? 'high' : zhang_confidence >= 70 ? 'mid' : 'low';
    const zhang_rejected = zhang_group.status === 'rejected';
    const zhang_items = zhang_group.items || [];
    const zhang_first = zhang_items[0];
    const zhang_rest = zhang_items.slice(1);

    return `<div class="zhang_group ${zhang_rejected ? 'is_rejected' : ''}" data-group-no="${zhang_group.groupNo}" data-status="${zhang_group.status}">
      <div class="zhang_group_head">
        <label class="zhang_group_check">
          <input type="checkbox" class="zhang_group_include" ${zhang_rejected ? 'disabled' : 'checked'}> 纳入清理
        </label>
        <span class="zhang_group_title">分组 ${zhang_group.groupNo}</span>
        <span class="zhang_conf" data-level="${zhang_level}">置信度 ${zhang_confidence.toFixed(1)}%</span>
        <span class="zhang_tag_ai">${zhang_group.isAi ? 'AI 识别' : '本地识别'}</span>
        <button type="button" class="zhang_link" data-act="explain">查看判定解释</button>
        <button type="button" class="zhang_link zhang_link_danger" data-act="reject" ${zhang_rejected ? 'disabled' : ''}>驳回误判</button>
      </div>
      <div class="zhang_explain" hidden>
        <b>判定解释 / REASON</b>${zhang_esc(zhang_group.explanation)}
      </div>
      <div class="zhang_compare">
        <div class="zhang_compare_col">
          <div class="zhang_compare_label">原始文本</div>
          ${zhang_first ? zhang_itemHtml(zhang_group.groupNo, zhang_first) : ''}
        </div>
        <div class="zhang_compare_col is_dup">
          <div class="zhang_compare_label">疑似重复片段</div>
          ${zhang_rest.map(function (zhang_item) { return zhang_itemHtml(zhang_group.groupNo, zhang_item); }).join('')}
        </div>
      </div>
    </div>`;
  }

  function zhang_renderGroups(zhang_groups) {
    if (!Array.isArray(zhang_groups) || !zhang_groups.length) {
      zhang_groupsBox.innerHTML = '<div class="zhang_empty">未发现重复文本。可尝试将匹配严格度调为「宽松语义」后重新识别。</div>';
      zhang_applyBtn.disabled = true;
      zhang_setBlockState(zhang_compareState, 'ok', 'NO_DUP');
      return;
    }

    zhang_groupsBox.innerHTML = zhang_groups.map(zhang_groupHtml).join('');
    zhang_applyBtn.disabled = false;
    zhang_setBlockState(zhang_compareState, 'ok', `${zhang_groups.length} GROUPS`);
  }

  async function zhang_loadDetail() {
    if (!zhang_state.batchCode) {
      return;
    }
    const zhang_resp = await fetch(`/api/clean/batch/${encodeURIComponent(zhang_state.batchCode)}`);
    const zhang_result = await zhang_resp.json();
    console.log('[zhang] 批次详情返回：', zhang_result);
    if (zhang_result.code !== 0) {
      return;
    }

    const zhang_batch = zhang_result.data.batch;
    zhang_state.groups = zhang_result.data.groups || [];
    zhang_state.engine = zhang_batch.engine;
    zhang_renderGroups(zhang_state.groups);
    zhang_renderLogs(zhang_result.data.logs);

    if (zhang_batch.currentText !== undefined) {
      zhang_resultText.value = zhang_batch.currentText;
    }
    if (zhang_batch.status === 'applied') {
      zhang_setBlockState(zhang_resultState, 'ok', 'CLEANED');
    } else if (zhang_batch.status === 'rolledback') {
      zhang_setBlockState(zhang_resultState, '', 'ROLLED BACK');
    } else {
      zhang_setBlockState(zhang_resultState, '', 'ORIGINAL');
    }
    zhang_updateExportButtons();
  }

  async function zhang_handleDetect() {
    if (zhang_state.busy) {
      return;
    }
    const zhang_content = zhang_text.value;
    if (!zhang_content.trim()) {
      zhang_showMsg('fail', '请输入或上传需要清理的文本');
      zhang_setBlockState(zhang_inputState, 'fail', 'EMPTY');
      return;
    }
    if (zhang_content.length > 200000) {
      zhang_showMsg('fail', '文本过长，单次识别不超过 200000 个字符');
      return;
    }

    zhang_setBusy(true, '正在分析文本语义，请稍候……');
    zhang_showMsg('', '正在识别重复文本，请稍候……');
    zhang_updateExportButtons();

    // 文本未改动时复用同批次，使驳回标记能作用于后续识别
    const zhang_reuseBatch = zhang_state.batchCode && zhang_content === zhang_state.text
      ? zhang_state.batchCode
      : '';

    try {
      const zhang_resp = await fetch('/api/clean/detect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: zhang_content,
          batchCode: zhang_reuseBatch,
          sourceType: zhang_state.sourceType,
          fileName: zhang_state.fileName,
          strictness: zhang_state.strictness,
          ignorePunct: zhang_get('zhang_ignore_punct').checked,
          ignoreSpace: zhang_get('zhang_ignore_space').checked,
          ignoreCase: zhang_get('zhang_ignore_case').checked
        })
      });
      const zhang_result = await zhang_resp.json();
      console.log('[zhang] 识别接口返回：', zhang_result);

      if (zhang_result.code !== 0) {
        throw new Error(zhang_result.msg || '识别失败');
      }

      const zhang_data = zhang_result.data;
      zhang_state.batchCode = zhang_data.batchCode;
      zhang_state.engine = zhang_data.engine;
      zhang_state.text = zhang_data.originalText;

      zhang_renderStats(zhang_data.stats || {});
      zhang_renderGroups(zhang_data.groups);
      zhang_resultText.value = zhang_data.originalText;
      zhang_setBlockState(zhang_resultState, '', 'ORIGINAL');
      zhang_setBlockState(zhang_inputState, 'ok', 'DONE');
      zhang_updateExportButtons();

      await zhang_loadDetail();

      const zhang_note = zhang_data.engineNote || '';
      zhang_showMsg('ok', `${zhang_result.msg}（${zhang_data.groups.length} 组）。${zhang_note}`);
    } catch (zhang_err) {
      console.error('[zhang] 识别失败：', zhang_err);
      zhang_showMsg('fail', `识别失败：${zhang_err.message || '无法访问后端服务'}`);
      zhang_setBlockState(zhang_inputState, 'fail', 'ERROR');
      zhang_setBlockState(zhang_compareState, 'fail', 'ERROR');
    } finally {
      zhang_setBusy(false);
    }
  }

  async function zhang_handleApply() {
    if (zhang_state.busy || !zhang_state.batchCode) {
      return;
    }

    const zhang_decisions = [];
    document.querySelectorAll('#zhang_groups .zhang_group').forEach(function (zhang_card) {
      const zhang_include = zhang_card.querySelector('.zhang_group_include');
      if (!zhang_include || !zhang_include.checked || zhang_include.disabled) {
        return;
      }
      const zhang_radio = zhang_card.querySelector('input[type="radio"]:checked');
      if (!zhang_radio) {
        return;
      }
      zhang_decisions.push({
        groupNo: Number(zhang_card.getAttribute('data-group-no')),
        keepItemNo: Number(zhang_radio.value)
      });
    });

    if (!zhang_decisions.length) {
      zhang_showMsg('fail', '请至少勾选一个需要清理的重复分组，并选择要保留的版本');
      return;
    }

    zhang_setBusy(true, '正在应用清理，请稍候……');
    zhang_showMsg('', '正在按你的选择清理文本……');

    try {
      const zhang_resp = await fetch('/api/clean/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ batchCode: zhang_state.batchCode, decisions: zhang_decisions })
      });
      const zhang_result = await zhang_resp.json();
      console.log('[zhang] 应用清理返回：', zhang_result);

      if (zhang_result.code !== 0) {
        throw new Error(zhang_result.msg || '应用失败');
      }

      zhang_resultText.value = zhang_result.data.cleanedText;
      zhang_renderLogs(zhang_result.data.logs);
      zhang_setBlockState(zhang_resultState, 'ok', 'CLEANED');
      zhang_showMsg('ok', `清理已应用，共移除 ${zhang_result.data.removedCount} 条重复文本。可随时一键回滚。`);
      await zhang_loadDetail();
    } catch (zhang_err) {
      console.error('[zhang] 应用清理失败：', zhang_err);
      zhang_showMsg('fail', `应用失败：${zhang_err.message || '无法访问后端服务'}`);
    } finally {
      zhang_setBusy(false);
    }
  }

  async function zhang_handleReject(zhang_groupNo, zhang_card) {
    if (zhang_state.busy || !zhang_state.batchCode) {
      return;
    }

    zhang_showMsg('', '正在记录驳回标记……');
    try {
      const zhang_resp = await fetch('/api/clean/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ batchCode: zhang_state.batchCode, groupNo: zhang_groupNo })
      });
      const zhang_result = await zhang_resp.json();
      console.log('[zhang] 驳回返回：', zhang_result);

      if (zhang_result.code !== 0) {
        throw new Error(zhang_result.msg || '驳回失败');
      }

      zhang_card.classList.add('is_rejected');
      const zhang_include = zhang_card.querySelector('.zhang_group_include');
      if (zhang_include) {
        zhang_include.checked = false;
        zhang_include.disabled = true;
      }
      zhang_card.querySelectorAll('input[type="radio"]').forEach(function (zhang_radio) {
        zhang_radio.disabled = true;
      });
      const zhang_rejectBtn = zhang_card.querySelector('[data-act="reject"]');
      if (zhang_rejectBtn) {
        zhang_rejectBtn.disabled = true;
      }

      zhang_renderLogs(zhang_result.data.logs);
      zhang_showMsg('ok', zhang_result.msg);
    } catch (zhang_err) {
      console.error('[zhang] 驳回失败：', zhang_err);
      zhang_showMsg('fail', `驳回失败：${zhang_err.message || '无法访问后端服务'}`);
    }
  }

  async function zhang_handleRollback() {
    if (zhang_state.busy || !zhang_state.batchCode) {
      return;
    }
    if (!window.confirm('确定回滚到原始全文吗？当前清理结果将被覆盖。')) {
      return;
    }

    zhang_setBusy(true, '正在回滚……');
    try {
      const zhang_resp = await fetch('/api/clean/rollback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ batchCode: zhang_state.batchCode })
      });
      const zhang_result = await zhang_resp.json();
      console.log('[zhang] 回滚返回：', zhang_result);

      if (zhang_result.code !== 0) {
        throw new Error(zhang_result.msg || '回滚失败');
      }

      zhang_resultText.value = zhang_result.data.restoredText;
      zhang_renderLogs(zhang_result.data.logs);
      zhang_setBlockState(zhang_resultState, '', 'ROLLED BACK');
      zhang_showMsg('ok', '已回滚到原始全文，原文备份仍然保留。');
      await zhang_loadDetail();
    } catch (zhang_err) {
      console.error('[zhang] 回滚失败：', zhang_err);
      zhang_showMsg('fail', `回滚失败：${zhang_err.message || '无法访问后端服务'}`);
    } finally {
      zhang_setBusy(false);
    }
  }

  function zhang_download(zhang_filename, zhang_content) {
    const zhang_blob = new Blob([zhang_content], { type: 'text/plain;charset=utf-8' });
    const zhang_url = URL.createObjectURL(zhang_blob);
    const zhang_link = document.createElement('a');
    zhang_link.href = zhang_url;
    zhang_link.download = zhang_filename;
    document.body.appendChild(zhang_link);
    zhang_link.click();
    document.body.removeChild(zhang_link);
    URL.revokeObjectURL(zhang_url);
  }

  async function zhang_handleExport(zhang_type) {
    if (!zhang_state.batchCode) {
      return;
    }
    try {
      const zhang_resp = await fetch(`/api/clean/export/${encodeURIComponent(zhang_state.batchCode)}?type=${encodeURIComponent(zhang_type)}`);
      const zhang_result = await zhang_resp.json();
      console.log('[zhang] 导出返回：', zhang_result);

      if (zhang_result.code !== 0) {
        throw new Error(zhang_result.msg || '导出失败');
      }
      zhang_download(zhang_result.data.filename, zhang_result.data.content);
      zhang_showMsg('ok', `已导出：${zhang_result.data.filename}`);
    } catch (zhang_err) {
      console.error('[zhang] 导出失败：', zhang_err);
      zhang_showMsg('fail', `导出失败：${zhang_err.message || '无法访问后端服务'}`);
    }
  }

  function zhang_handleClear() {
    if (zhang_state.busy) {
      return;
    }
    zhang_text.value = '';
    zhang_file.value = '';
    zhang_state.fileName = '';
    zhang_state.sourceType = 'paste';
    zhang_fileName.textContent = '未选择文件';
    zhang_state.batchCode = '';
    zhang_state.groups = [];
    zhang_groupsBox.innerHTML = '<div class="zhang_empty">尚未识别。请在上方输入文本并点击「开始识别」。</div>';
    zhang_resultText.value = '';
    zhang_logs.innerHTML = '<li class="zhang_log_empty">暂无操作记录</li>';
    zhang_statSegments.textContent = '0';
    zhang_statGroups.textContent = '0';
    zhang_statDupes.textContent = '0';
    zhang_engine.textContent = 'ENGINE: LOCAL';
    zhang_engine.classList.add('is_local');
    zhang_applyBtn.disabled = true;
    zhang_updateExportButtons();
    zhang_setBlockState(zhang_inputState, '', 'IDLE');
    zhang_setBlockState(zhang_compareState, '', 'WAITING');
    zhang_setBlockState(zhang_resultState, '', 'ORIGINAL');
    zhang_showMsg('', '等待输入文本后开始识别');
  }

  // ---------- 事件绑定 ----------
  document.querySelectorAll('.zhang_tab').forEach(function (zhang_tab) {
    zhang_tab.addEventListener('click', function () {
      document.querySelectorAll('.zhang_tab').forEach(function (zhang_item) {
        zhang_item.classList.toggle('is_active', zhang_item === zhang_tab);
      });
      const zhang_mode = zhang_tab.getAttribute('data-mode');
      document.querySelectorAll('.zhang_pane').forEach(function (zhang_pane) {
        zhang_pane.classList.toggle('is_active', zhang_pane.getAttribute('data-pane') === zhang_mode);
      });
    });
  });

  document.querySelectorAll('#zhang_strictness button').forEach(function (zhang_btn) {
    zhang_btn.addEventListener('click', function () {
      document.querySelectorAll('#zhang_strictness button').forEach(function (zhang_item) {
        zhang_item.classList.toggle('is_active', zhang_item === zhang_btn);
      });
      zhang_state.strictness = zhang_btn.getAttribute('data-value');
    });
  });

  zhang_file.addEventListener('change', function () {
    const zhang_picked = zhang_file.files && zhang_file.files[0];
    if (!zhang_picked) {
      return;
    }
    if (zhang_picked.size > 2 * 1024 * 1024) {
      zhang_showMsg('fail', '文件过大，请选择 2MB 以内的文本文件');
      zhang_file.value = '';
      return;
    }

    const zhang_reader = new FileReader();
    zhang_reader.onload = function () {
      zhang_text.value = String(zhang_reader.result || '');
      zhang_state.fileName = zhang_picked.name;
      zhang_state.sourceType = 'file';
      zhang_fileName.textContent = `已读取：${zhang_picked.name}（${zhang_text.value.length} 字符）`;

      // 读取后切换到粘贴面板，便于核对与编辑
      document.querySelectorAll('.zhang_tab').forEach(function (zhang_tab) {
        zhang_tab.classList.toggle('is_active', zhang_tab.getAttribute('data-mode') === 'paste');
      });
      document.querySelectorAll('.zhang_pane').forEach(function (zhang_pane) {
        zhang_pane.classList.toggle('is_active', zhang_pane.getAttribute('data-pane') === 'paste');
      });

      zhang_showMsg('ok', `文件「${zhang_picked.name}」读取成功，可直接编辑后识别`);
      console.log('[zhang] 文件读取成功：', zhang_picked.name, zhang_text.value.length);
    };
    zhang_reader.onerror = function () {
      console.error('[zhang] 文件读取失败：', zhang_reader.error);
      zhang_showMsg('fail', '文件读取失败，请重试或改用粘贴方式');
    };
    zhang_reader.readAsText(zhang_picked, 'UTF-8');
  });

  zhang_groupsBox.addEventListener('click', function (zhang_event) {
    const zhang_btn = zhang_event.target.closest('button[data-act]');
    if (!zhang_btn) {
      return;
    }
    const zhang_card = zhang_btn.closest('.zhang_group');
    if (!zhang_card) {
      return;
    }
    const zhang_groupNo = Number(zhang_card.getAttribute('data-group-no'));

    if (zhang_btn.getAttribute('data-act') === 'explain') {
      const zhang_explain = zhang_card.querySelector('.zhang_explain');
      zhang_explain.hidden = !zhang_explain.hidden;
      zhang_btn.textContent = zhang_explain.hidden ? '查看判定解释' : '收起判定解释';
    } else if (zhang_btn.getAttribute('data-act') === 'reject') {
      zhang_handleReject(zhang_groupNo, zhang_card);
    }
  });

  zhang_detectBtn.addEventListener('click', zhang_handleDetect);
  zhang_clearBtn.addEventListener('click', zhang_handleClear);
  zhang_applyBtn.addEventListener('click', zhang_handleApply);
  zhang_rollbackBtn.addEventListener('click', zhang_handleRollback);
  zhang_exportOriginal.addEventListener('click', function () { zhang_handleExport('original'); });
  zhang_exportCleaned.addEventListener('click', function () { zhang_handleExport('cleaned'); });
  zhang_exportReport.addEventListener('click', function () { zhang_handleExport('report'); });

  zhang_updateExportButtons();
  console.log('[zhang] 重复文本清理页加载完成');
})();

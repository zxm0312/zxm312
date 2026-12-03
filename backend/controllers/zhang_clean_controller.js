/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-01 | 大模型：DeepSeek-V4.1-Flash
 * 说明：重复文本清理控制器（识别 / 应用 / 驳回 / 回滚 / 导出 / 历史）
 */
const zhang_model = require('../models/zhang_clean_model');
const { zhang_semanticDetect } = require('../services/zhang_semantic');

const zhang_MAX_TEXT = 200000;

function zhang_fail(zhang_res, zhang_msg, zhang_data) {
  zhang_res.json({ code: 1, msg: zhang_msg, data: zhang_data || {} });
}

function zhang_makeBatchCode() {
  const zhang_d = new Date();
  const zhang_pad = function (zhang_v) { return String(zhang_v).padStart(2, '0'); };
  const zhang_rand = Math.floor(Math.random() * 9000 + 1000);
  return `Z${zhang_d.getFullYear()}${zhang_pad(zhang_d.getMonth() + 1)}${zhang_pad(zhang_d.getDate())}` +
    `${zhang_pad(zhang_d.getHours())}${zhang_pad(zhang_d.getMinutes())}${zhang_pad(zhang_d.getSeconds())}${zhang_rand}`;
}

// 根据原文与要移除的区间，重建清理后文本
function zhang_buildCleanedText(zhang_original, zhang_removals) {
  const zhang_list = zhang_removals
    .filter(function (zhang_r) {
      return Number.isInteger(zhang_r.start) && Number.isInteger(zhang_r.end) && zhang_r.end > zhang_r.start;
    })
    .sort(function (zhang_a, zhang_b) { return zhang_a.start - zhang_b.start; });

  const zhang_merged = [];
  for (const zhang_r of zhang_list) {
    const zhang_last = zhang_merged[zhang_merged.length - 1];
    if (zhang_last && zhang_r.start <= zhang_last.end) {
      zhang_last.end = Math.max(zhang_last.end, zhang_r.end);
    } else {
      zhang_merged.push({ start: zhang_r.start, end: zhang_r.end });
    }
  }

  let zhang_out = '';
  let zhang_cursor = 0;
  for (const zhang_r of zhang_merged) {
    zhang_out += zhang_original.slice(zhang_cursor, zhang_r.start);
    zhang_cursor = zhang_r.end;
  }
  zhang_out += zhang_original.slice(zhang_cursor);
  return zhang_out;
}

// 把数据库分组与条目组装成前端结构
function zhang_assembleGroups(zhang_groupRows, zhang_itemRows) {
  const zhang_map = new Map();
  for (const zhang_group of zhang_groupRows) {
    zhang_map.set(zhang_group.zhang_group_no, {
      groupNo: zhang_group.zhang_group_no,
      confidence: Number(zhang_group.zhang_confidence),
      explanation: zhang_group.zhang_explanation,
      status: zhang_group.zhang_status,
      isAi: Boolean(zhang_group.zhang_is_ai),
      items: []
    });
  }
  for (const zhang_item of zhang_itemRows) {
    const zhang_group = zhang_map.get(zhang_item.zhang_group_no);
    if (zhang_group) {
      zhang_group.items.push({
        itemNo: zhang_item.zhang_item_no,
        content: zhang_item.zhang_content,
        start: zhang_item.zhang_char_start,
        end: zhang_item.zhang_char_end,
        role: zhang_item.zhang_role
      });
    }
  }
  return Array.from(zhang_map.values());
}

// POST /api/clean/detect
async function zhang_detect(zhang_req, zhang_res) {
  const zhang_body = zhang_req.body || {};
  const zhang_text = String(zhang_body.text || '');

  if (!zhang_text.trim()) {
    zhang_fail(zhang_res, '请输入或上传需要清理的文本');
    return;
  }
  if (zhang_text.length > zhang_MAX_TEXT) {
    zhang_fail(zhang_res, `文本过长，单次识别不超过 ${zhang_MAX_TEXT} 个字符`);
    return;
  }

  const zhang_strictness = ['strict', 'medium', 'loose'].indexOf(zhang_body.strictness) >= 0
    ? zhang_body.strictness
    : 'medium';
  const zhang_opts = {
    ignorePunct: Boolean(zhang_body.ignorePunct),
    ignoreSpace: Boolean(zhang_body.ignoreSpace),
    ignoreCase: Boolean(zhang_body.ignoreCase)
  };

  try {
    let zhang_batchCode = String(zhang_body.batchCode || '').trim();
    let zhang_existing = null;

    if (zhang_batchCode) {
      zhang_existing = await zhang_model.zhang_getBatch(zhang_batchCode);
      if (!zhang_existing) {
        zhang_batchCode = '';
      }
    }
    if (!zhang_batchCode) {
      zhang_batchCode = zhang_makeBatchCode();
    }

    // 先读取驳回上下文（同批次再次识别时生效），再清除旧分组
    let zhang_rejected = { examples: [], signatures: [] };
    if (zhang_existing) {
      zhang_rejected = await zhang_model.zhang_getRejectedContext(zhang_batchCode);
      await zhang_model.zhang_clearGroups(zhang_batchCode);
      await zhang_model.zhang_updateBatchEngine(zhang_batchCode, zhang_existing.zhang_engine, zhang_strictness, zhang_opts);
    }

    const zhang_result = await zhang_semanticDetect({
      text: zhang_text,
      strictness: zhang_strictness,
      ignorePunct: zhang_opts.ignorePunct,
      ignoreSpace: zhang_opts.ignoreSpace,
      ignoreCase: zhang_opts.ignoreCase,
      rejectedExamples: zhang_rejected.examples,
      rejectedSignatures: zhang_rejected.signatures
    });

    if (!zhang_existing) {
      await zhang_model.zhang_createBatch({
        batchCode: zhang_batchCode,
        sourceType: zhang_body.sourceType === 'file' ? 'file' : 'paste',
        fileName: zhang_body.fileName,
        strictness: zhang_strictness,
        ignorePunct: zhang_opts.ignorePunct,
        ignoreSpace: zhang_opts.ignoreSpace,
        ignoreCase: zhang_opts.ignoreCase,
        engine: zhang_result.engine,
        originalText: zhang_text
      });
      await zhang_model.zhang_addBackup(zhang_batchCode, 1, zhang_text, '识别前原文备份');
    } else {
      await zhang_model.zhang_updateBatchEngine(zhang_batchCode, zhang_result.engine, zhang_strictness, zhang_opts);
    }

    await zhang_model.zhang_insertGroups(zhang_batchCode, zhang_result.groups);

    await zhang_model.zhang_addLog(
      zhang_batchCode,
      'detect',
      'ai',
      `共${zhang_result.groups.length}组`,
      `${zhang_result.engine === 'llm' ? '大模型' : '本地算法'}识别 ${zhang_result.groups.length} 组重复，` +
      `候选 ${zhang_result.stats.duplicateCount} 条` +
      (zhang_rejected.signatures.length ? `，已应用 ${zhang_rejected.signatures.length} 条驳回记录` : '')
    );

    const zhang_groupRows = await zhang_model.zhang_getGroups(zhang_batchCode);
    const zhang_itemRows = await zhang_model.zhang_getItems(zhang_batchCode);

    zhang_res.json({
      code: 0,
      msg: zhang_result.groups.length ? '识别完成' : '未发现重复文本',
      data: {
        batchCode: zhang_batchCode,
        engine: zhang_result.engine,
        engineNote: zhang_result.engineNote,
        model: zhang_result.model,
        stats: zhang_result.stats,
        originalText: zhang_text,
        groups: zhang_assembleGroups(zhang_groupRows, zhang_itemRows)
      }
    });
  } catch (zhang_err) {
    console.error('[zhang] 重复文本识别失败：', zhang_err);
    zhang_fail(zhang_res, `识别失败：${zhang_err.message || '服务异常'}`);
  }
}

// GET /api/clean/batch/:batchCode
async function zhang_getDetail(zhang_req, zhang_res) {
  const zhang_batchCode = zhang_req.params.batchCode;
  try {
    const zhang_batch = await zhang_model.zhang_getBatch(zhang_batchCode);
    if (!zhang_batch) {
      zhang_fail(zhang_res, '清理批次不存在');
      return;
    }
    const zhang_groups = await zhang_model.zhang_getGroups(zhang_batchCode);
    const zhang_items = await zhang_model.zhang_getItems(zhang_batchCode);
    const zhang_logs = await zhang_model.zhang_getLogs(zhang_batchCode);

    zhang_res.json({
      code: 0,
      msg: '获取成功',
      data: {
        batch: {
          batchCode: zhang_batch.zhang_batch_code,
          sourceType: zhang_batch.zhang_source_type,
          fileName: zhang_batch.zhang_file_name,
          strictness: zhang_batch.zhang_strictness,
          ignorePunct: Boolean(zhang_batch.zhang_ignore_punct),
          ignoreSpace: Boolean(zhang_batch.zhang_ignore_space),
          ignoreCase: Boolean(zhang_batch.zhang_ignore_case),
          engine: zhang_batch.zhang_engine,
          status: zhang_batch.zhang_status,
          originalText: zhang_batch.zhang_original_text,
          currentText: zhang_batch.zhang_current_text,
          createdAt: zhang_batch.zhang_created_at,
          updatedAt: zhang_batch.zhang_updated_at
        },
        groups: zhang_assembleGroups(zhang_groups, zhang_items),
        logs: zhang_logs
      }
    });
  } catch (zhang_err) {
    console.error('[zhang] 获取批次详情失败：', zhang_err);
    zhang_fail(zhang_res, `获取失败：${zhang_err.message || '服务异常'}`);
  }
}

// POST /api/clean/apply
async function zhang_apply(zhang_req, zhang_res) {
  const zhang_body = zhang_req.body || {};
  const zhang_batchCode = String(zhang_body.batchCode || '').trim();
  const zhang_decisions = Array.isArray(zhang_body.decisions) ? zhang_body.decisions : [];

  if (!zhang_batchCode) {
    zhang_fail(zhang_res, '缺少批次编码');
    return;
  }
  if (!zhang_decisions.length) {
    zhang_fail(zhang_res, '请先勾选需要清理的重复分组');
    return;
  }

  try {
    const zhang_batch = await zhang_model.zhang_getBatch(zhang_batchCode);
    if (!zhang_batch) {
      zhang_fail(zhang_res, '清理批次不存在');
      return;
    }

    const zhang_items = await zhang_model.zhang_getItems(zhang_batchCode);
    const zhang_itemMap = new Map();
    for (const zhang_item of zhang_items) {
      if (!zhang_itemMap.has(zhang_item.zhang_group_no)) {
        zhang_itemMap.set(zhang_item.zhang_group_no, []);
      }
      zhang_itemMap.get(zhang_item.zhang_group_no).push(zhang_item);
    }

    const zhang_removals = [];
    const zhang_appliedGroups = [];

    for (const zhang_decision of zhang_decisions) {
      const zhang_groupNo = Number(zhang_decision.groupNo);
      const zhang_keepItemNo = Number(zhang_decision.keepItemNo);
      const zhang_groupItems = zhang_itemMap.get(zhang_groupNo);
      if (!zhang_groupItems || !zhang_groupItems.length) {
        continue;
      }
      const zhang_keepExists = zhang_groupItems.some(function (zhang_it) { return zhang_it.zhang_item_no === zhang_keepItemNo; });
      const zhang_finalKeep = zhang_keepExists ? zhang_keepItemNo : zhang_groupItems[0].zhang_item_no;

      for (const zhang_item of zhang_groupItems) {
        if (zhang_item.zhang_item_no !== zhang_finalKeep) {
          zhang_removals.push({ start: zhang_item.zhang_char_start, end: zhang_item.zhang_char_end });
        }
      }

      await zhang_model.zhang_setKeepItem(zhang_batchCode, zhang_groupNo, zhang_finalKeep);
      await zhang_model.zhang_setGroupStatus(zhang_batchCode, zhang_groupNo, 'deleted');
      zhang_appliedGroups.push(`分组${zhang_groupNo}(保留条目${zhang_finalKeep})`);
    }

    if (!zhang_appliedGroups.length) {
      zhang_fail(zhang_res, '未找到可应用的重复分组');
      return;
    }

    const zhang_cleaned = zhang_buildCleanedText(zhang_batch.zhang_original_text, zhang_removals);

    // 应用前先备份当前文本，支持随时回滚
    const zhang_version = (await zhang_model.zhang_getMaxBackupVersion(zhang_batchCode)) + 1;
    await zhang_model.zhang_addBackup(zhang_batchCode, zhang_version, zhang_batch.zhang_current_text, '应用清理前快照');
    await zhang_model.zhang_updateBatchText(zhang_batchCode, zhang_cleaned, 'applied');
    await zhang_model.zhang_addLog(
      zhang_batchCode,
      'apply',
      'user',
      `共${zhang_appliedGroups.length}组`,
      `用户确认清理：${zhang_appliedGroups.join('、')}`
    );

    const zhang_logs = await zhang_model.zhang_getLogs(zhang_batchCode);
    zhang_res.json({
      code: 0,
      msg: '清理已应用',
      data: {
        batchCode: zhang_batchCode,
        cleanedText: zhang_cleaned,
        currentVersion: zhang_version,
        removedCount: zhang_removals.length,
        logs: zhang_logs
      }
    });
  } catch (zhang_err) {
    console.error('[zhang] 应用清理失败：', zhang_err);
    zhang_fail(zhang_res, `应用失败：${zhang_err.message || '服务异常'}`);
  }
}

// POST /api/clean/reject
async function zhang_reject(zhang_req, zhang_res) {
  const zhang_body = zhang_req.body || {};
  const zhang_batchCode = String(zhang_body.batchCode || '').trim();
  const zhang_groupNo = Number(zhang_body.groupNo);

  if (!zhang_batchCode || !Number.isInteger(zhang_groupNo)) {
    zhang_fail(zhang_res, '缺少批次编码或分组序号');
    return;
  }

  try {
    const zhang_batch = await zhang_model.zhang_getBatch(zhang_batchCode);
    if (!zhang_batch) {
      zhang_fail(zhang_res, '清理批次不存在');
      return;
    }
    await zhang_model.zhang_setGroupStatus(zhang_batchCode, zhang_groupNo, 'rejected');
    await zhang_model.zhang_addLog(
      zhang_batchCode,
      'reject',
      'user',
      `分组${zhang_groupNo}`,
      `用户标记为误判${zhang_body.reason ? `：${String(zhang_body.reason).slice(0, 200)}` : ''}，本批次后续识别将减少同类判定`
    );

    const zhang_logs = await zhang_model.zhang_getLogs(zhang_batchCode);
    zhang_res.json({ code: 0, msg: '已记录驳回，后续识别将减少同类误判', data: { logs: zhang_logs } });
  } catch (zhang_err) {
    console.error('[zhang] 驳回操作失败：', zhang_err);
    zhang_fail(zhang_res, `驳回失败：${zhang_err.message || '服务异常'}`);
  }
}

// POST /api/clean/rollback
async function zhang_rollback(zhang_req, zhang_res) {
  const zhang_body = zhang_req.body || {};
  const zhang_batchCode = String(zhang_body.batchCode || '').trim();

  if (!zhang_batchCode) {
    zhang_fail(zhang_res, '缺少批次编码');
    return;
  }

  try {
    const zhang_batch = await zhang_model.zhang_getBatch(zhang_batchCode);
    if (!zhang_batch) {
      zhang_fail(zhang_res, '清理批次不存在');
      return;
    }

    let zhang_target;
    let zhang_note;
    if (zhang_body.version !== undefined && zhang_body.version !== null && zhang_body.version !== '') {
      const zhang_backup = await zhang_model.zhang_getBackup(zhang_batchCode, Number(zhang_body.version));
      if (!zhang_backup) {
        zhang_fail(zhang_res, '指定的备份版本不存在');
        return;
      }
      zhang_target = zhang_backup.zhang_text;
      zhang_note = `回滚到备份版本 ${zhang_backup.zhang_version}`;
    } else {
      zhang_target = zhang_batch.zhang_original_text;
      zhang_note = '回滚到原始全文';
    }

    const zhang_version = (await zhang_model.zhang_getMaxBackupVersion(zhang_batchCode)) + 1;
    await zhang_model.zhang_addBackup(zhang_batchCode, zhang_version, zhang_batch.zhang_current_text, '回滚前快照');
    await zhang_model.zhang_updateBatchText(zhang_batchCode, zhang_target, 'rolledback');
    await zhang_model.zhang_addLog(zhang_batchCode, 'rollback', 'system', '全文', zhang_note);

    const zhang_logs = await zhang_model.zhang_getLogs(zhang_batchCode);
    zhang_res.json({
      code: 0,
      msg: '已回滚',
      data: { batchCode: zhang_batchCode, restoredText: zhang_target, logs: zhang_logs }
    });
  } catch (zhang_err) {
    console.error('[zhang] 回滚失败：', zhang_err);
    zhang_fail(zhang_res, `回滚失败：${zhang_err.message || '服务异常'}`);
  }
}

// GET /api/clean/export/:batchCode?type=original|cleaned|report
async function zhang_export(zhang_req, zhang_res) {
  const zhang_batchCode = zhang_req.params.batchCode;
  const zhang_type = String(zhang_req.query.type || 'cleaned');

  try {
    const zhang_batch = await zhang_model.zhang_getBatch(zhang_batchCode);
    if (!zhang_batch) {
      zhang_fail(zhang_res, '清理批次不存在');
      return;
    }

    if (zhang_type === 'original') {
      zhang_res.json({
        code: 0,
        msg: '导出原始全文',
        data: { filename: `${zhang_batchCode}_original.txt`, content: zhang_batch.zhang_original_text }
      });
      return;
    }

    if (zhang_type === 'cleaned') {
      zhang_res.json({
        code: 0,
        msg: '导出清理后文本',
        data: { filename: `${zhang_batchCode}_cleaned.txt`, content: zhang_batch.zhang_current_text }
      });
      return;
    }

    const zhang_groups = await zhang_model.zhang_getGroups(zhang_batchCode);
    const zhang_items = await zhang_model.zhang_getItems(zhang_batchCode);
    const zhang_assembled = zhang_assembleGroups(zhang_groups, zhang_items);

    const zhang_lines = [
      '重复对比清单',
      `批次：${zhang_batchCode}`,
      `识别引擎：${zhang_batch.zhang_engine === 'llm' ? '大模型' : '本地算法'}`,
      `生成时间：${new Date().toLocaleString('zh-CN')}`,
      ''
    ];
    for (const zhang_group of zhang_assembled) {
      zhang_lines.push(`【分组 ${zhang_group.groupNo}】置信度 ${zhang_group.confidence}% ｜ 状态 ${zhang_group.status}`);
      zhang_lines.push(`判定解释：${zhang_group.explanation}`);
      zhang_group.items.forEach(function (zhang_item) {
        zhang_lines.push(`  条目${zhang_item.itemNo}（${zhang_item.role === 'keep' ? '保留' : '移除'}）：${zhang_item.content}`);
      });
      zhang_lines.push('');
    }

    zhang_res.json({
      code: 0,
      msg: '导出重复对比清单',
      data: { filename: `${zhang_batchCode}_duplicates.txt`, content: zhang_lines.join('\n') }
    });
  } catch (zhang_err) {
    console.error('[zhang] 导出失败：', zhang_err);
    zhang_fail(zhang_res, `导出失败：${zhang_err.message || '服务异常'}`);
  }
}

// GET /api/clean/history?limit=20
async function zhang_history(zhang_req, zhang_res) {
  try {
    const zhang_rows = await zhang_model.zhang_listHistory(zhang_req.query.limit);
    zhang_res.json({ code: 0, msg: '获取成功', data: { list: zhang_rows } });
  } catch (zhang_err) {
    console.error('[zhang] 获取历史失败：', zhang_err);
    zhang_fail(zhang_res, `获取历史失败：${zhang_err.message || '服务异常'}`);
  }
}

module.exports = {
  zhang_detect,
  zhang_getDetail,
  zhang_apply,
  zhang_reject,
  zhang_rollback,
  zhang_export,
  zhang_history
};

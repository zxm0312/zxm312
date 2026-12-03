/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-01 | 大模型：DeepSeek-V4.1-Flash
 * 说明：重复清理相关数据访问层（批次 / 分组 / 条目 / 日志 / 备份）
 */
const zhang_pool = require('../config/zhang_db');
const { zhang_signature } = require('../services/zhang_semantic');

async function zhang_createBatch(zhang_data) {
  await zhang_pool.query(
    `INSERT INTO zhang_clean_batch
      (zhang_batch_code, zhang_source_type, zhang_file_name, zhang_strictness,
       zhang_ignore_punct, zhang_ignore_space, zhang_ignore_case, zhang_engine,
       zhang_status, zhang_original_text, zhang_current_text)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'detected', ?, ?)`,
    [
      zhang_data.batchCode,
      zhang_data.sourceType,
      zhang_data.fileName || null,
      zhang_data.strictness,
      zhang_data.ignorePunct ? 1 : 0,
      zhang_data.ignoreSpace ? 1 : 0,
      zhang_data.ignoreCase ? 1 : 0,
      zhang_data.engine,
      zhang_data.originalText,
      zhang_data.originalText
    ]
  );
}

async function zhang_getBatch(zhang_batchCode) {
  const [zhang_rows] = await zhang_pool.query(
    'SELECT * FROM zhang_clean_batch WHERE zhang_batch_code = ? LIMIT 1',
    [zhang_batchCode]
  );
  return zhang_rows[0] || null;
}

async function zhang_clearGroups(zhang_batchCode) {
  await zhang_pool.query('DELETE FROM zhang_clean_item WHERE zhang_batch_code = ?', [zhang_batchCode]);
  await zhang_pool.query('DELETE FROM zhang_clean_group WHERE zhang_batch_code = ?', [zhang_batchCode]);
}

async function zhang_insertGroups(zhang_batchCode, zhang_groups) {
  for (const zhang_group of zhang_groups) {
    await zhang_pool.query(
      `INSERT INTO zhang_clean_group
        (zhang_batch_code, zhang_group_no, zhang_confidence, zhang_explanation, zhang_status, zhang_is_ai)
       VALUES (?, ?, ?, ?, 'pending', 1)`,
      [zhang_batchCode, zhang_group.groupNo, zhang_group.confidence, zhang_group.explanation]
    );

    for (const zhang_item of zhang_group.items) {
      await zhang_pool.query(
        `INSERT INTO zhang_clean_item
          (zhang_batch_code, zhang_group_no, zhang_item_no, zhang_content, zhang_char_start, zhang_char_end, zhang_role)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          zhang_batchCode,
          zhang_group.groupNo,
          zhang_item.itemNo,
          zhang_item.content,
          zhang_item.start,
          zhang_item.end,
          zhang_item.role
        ]
      );
    }
  }
}

async function zhang_getGroups(zhang_batchCode) {
  const [zhang_rows] = await zhang_pool.query(
    'SELECT * FROM zhang_clean_group WHERE zhang_batch_code = ? ORDER BY zhang_group_no ASC',
    [zhang_batchCode]
  );
  return zhang_rows;
}

async function zhang_getItems(zhang_batchCode) {
  const [zhang_rows] = await zhang_pool.query(
    'SELECT * FROM zhang_clean_item WHERE zhang_batch_code = ? ORDER BY zhang_group_no ASC, zhang_item_no ASC',
    [zhang_batchCode]
  );
  return zhang_rows;
}

/**
 * 读取驳回学习上下文：被驳回分组的示例文本与签名
 */
async function zhang_getRejectedContext(zhang_batchCode) {
  const [zhang_rows] = await zhang_pool.query(
    `SELECT zhang_group_no FROM zhang_clean_group
     WHERE zhang_batch_code = ? AND zhang_status = 'rejected' ORDER BY zhang_group_no ASC`,
    [zhang_batchCode]
  );

  const zhang_examples = [];
  const zhang_signatures = [];

  for (const zhang_row of zhang_rows) {
    const [zhang_items] = await zhang_pool.query(
      'SELECT zhang_content FROM zhang_clean_item WHERE zhang_batch_code = ? AND zhang_group_no = ? ORDER BY zhang_item_no ASC',
      [zhang_batchCode, zhang_row.zhang_group_no]
    );
    const zhang_contents = zhang_items.map(function (zhang_i) { return zhang_i.zhang_content; });
    if (zhang_contents.length >= 2) {
      zhang_examples.push(zhang_contents.join(' ｜ '));
      zhang_signatures.push(zhang_signature(zhang_contents));
    }
  }

  return { examples: zhang_examples, signatures: zhang_signatures };
}

async function zhang_updateBatchText(zhang_batchCode, zhang_text, zhang_status) {
  await zhang_pool.query(
    'UPDATE zhang_clean_batch SET zhang_current_text = ?, zhang_status = ? WHERE zhang_batch_code = ?',
    [zhang_text, zhang_status, zhang_batchCode]
  );
}

async function zhang_updateBatchEngine(zhang_batchCode, zhang_engine, zhang_strictness, zhang_opts) {
  await zhang_pool.query(
    `UPDATE zhang_clean_batch
     SET zhang_engine = ?, zhang_strictness = ?, zhang_ignore_punct = ?, zhang_ignore_space = ?, zhang_ignore_case = ?
     WHERE zhang_batch_code = ?`,
    [
      zhang_engine,
      zhang_strictness,
      zhang_opts.ignorePunct ? 1 : 0,
      zhang_opts.ignoreSpace ? 1 : 0,
      zhang_opts.ignoreCase ? 1 : 0,
      zhang_batchCode
    ]
  );
}

async function zhang_setGroupStatus(zhang_batchCode, zhang_groupNo, zhang_status) {
  await zhang_pool.query(
    'UPDATE zhang_clean_group SET zhang_status = ? WHERE zhang_batch_code = ? AND zhang_group_no = ?',
    [zhang_status, zhang_batchCode, zhang_groupNo]
  );
}

async function zhang_setKeepItem(zhang_batchCode, zhang_groupNo, zhang_keepItemNo) {
  await zhang_pool.query(
    `UPDATE zhang_clean_item SET zhang_role = 'remove'
     WHERE zhang_batch_code = ? AND zhang_group_no = ? AND zhang_item_no <> ?`,
    [zhang_batchCode, zhang_groupNo, zhang_keepItemNo]
  );
  await zhang_pool.query(
    `UPDATE zhang_clean_item SET zhang_role = 'keep'
     WHERE zhang_batch_code = ? AND zhang_group_no = ? AND zhang_item_no = ?`,
    [zhang_batchCode, zhang_groupNo, zhang_keepItemNo]
  );
}

async function zhang_addLog(zhang_batchCode, zhang_action, zhang_actor, zhang_target, zhang_detail) {
  await zhang_pool.query(
    `INSERT INTO zhang_clean_log (zhang_batch_code, zhang_action, zhang_actor, zhang_target, zhang_detail)
     VALUES (?, ?, ?, ?, ?)`,
    [zhang_batchCode, zhang_action, zhang_actor, zhang_target || null, zhang_detail || null]
  );
}

async function zhang_getLogs(zhang_batchCode) {
  const [zhang_rows] = await zhang_pool.query(
    'SELECT * FROM zhang_clean_log WHERE zhang_batch_code = ? ORDER BY zhang_id ASC',
    [zhang_batchCode]
  );
  return zhang_rows;
}

async function zhang_getMaxBackupVersion(zhang_batchCode) {
  const [zhang_rows] = await zhang_pool.query(
    'SELECT COALESCE(MAX(zhang_version), 0) AS v FROM zhang_clean_backup WHERE zhang_batch_code = ?',
    [zhang_batchCode]
  );
  return zhang_rows[0].v || 0;
}

async function zhang_addBackup(zhang_batchCode, zhang_version, zhang_text, zhang_note) {
  await zhang_pool.query(
    `INSERT INTO zhang_clean_backup (zhang_batch_code, zhang_version, zhang_text, zhang_note)
     VALUES (?, ?, ?, ?)`,
    [zhang_batchCode, zhang_version, zhang_text, zhang_note || null]
  );
}

async function zhang_getBackup(zhang_batchCode, zhang_version) {
  if (zhang_version === undefined || zhang_version === null) {
    const [zhang_rows] = await zhang_pool.query(
      'SELECT * FROM zhang_clean_backup WHERE zhang_batch_code = ? ORDER BY zhang_version DESC LIMIT 1',
      [zhang_batchCode]
    );
    return zhang_rows[0] || null;
  }
  const [zhang_rows] = await zhang_pool.query(
    'SELECT * FROM zhang_clean_backup WHERE zhang_batch_code = ? AND zhang_version = ? LIMIT 1',
    [zhang_batchCode, zhang_version]
  );
  return zhang_rows[0] || null;
}

async function zhang_listHistory(zhang_limit) {
  const zhang_size = Math.min(Math.max(Number(zhang_limit) || 20, 1), 100);
  const [zhang_rows] = await zhang_pool.query(
    `SELECT zhang_batch_code, zhang_source_type, zhang_file_name, zhang_strictness, zhang_engine,
            zhang_status, CHAR_LENGTH(zhang_original_text) AS zhang_length, zhang_created_at, zhang_updated_at
     FROM zhang_clean_batch ORDER BY zhang_id DESC LIMIT ${zhang_size}`
  );
  return zhang_rows;
}

module.exports = {
  zhang_createBatch,
  zhang_getBatch,
  zhang_clearGroups,
  zhang_insertGroups,
  zhang_getGroups,
  zhang_getItems,
  zhang_getRejectedContext,
  zhang_updateBatchText,
  zhang_updateBatchEngine,
  zhang_setGroupStatus,
  zhang_setKeepItem,
  zhang_addLog,
  zhang_getLogs,
  zhang_getMaxBackupVersion,
  zhang_addBackup,
  zhang_getBackup,
  zhang_listHistory
};

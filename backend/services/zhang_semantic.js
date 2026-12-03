/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-01 | 大模型：DeepSeek-V4.1-Flash
 * 说明：语义重复识别服务。优先调用大模型做语义级识别；未配置模型或调用失败时，
 *       回退到本地启发式相似度算法（会明确标注识别引擎为 local）。
 */
const { zhang_llmConfig, zhang_chat } = require('../config/zhang_llm');

// 三档严格度对应的本地相似度阈值
const zhang_THRESHOLDS = {
  strict: 0.86,
  medium: 0.62,
  loose: 0.4
};

// 宽松/中等档位使用的简易近义词归一化（本地兜底用）
const zhang_SYNONYM_GROUPS = [
  ['提升', '提高', '增强', '改善'],
  ['需要', '需', '须', '应当', '应该', '必须'],
  ['优化', '改进'],
  ['联系', '联络', '取得联系'],
  ['疑问', '问题'],
  ['等待', '等候'],
  ['提交', '上交'],
  ['协助', '帮助'],
  ['目标', '目的'],
  ['完成', '结束'],
  ['允许', '可以'],
  ['目前', '当前', '现在']
];

/**
 * 把长文本切分为句子级片段，并保留原文偏移
 * @param {string} zhang_text 原始文本
 * @returns {Array<{content: string, start: number, end: number}>}
 */
function zhang_extractSegments(zhang_text) {
  const zhang_src = String(zhang_text || '');
  const zhang_enders = new Set(['。', '！', '？', '!', '?', '；', ';', '\n', '\r']);
  const zhang_result = [];
  let zhang_start = 0;
  let zhang_i = 0;

  while (zhang_i < zhang_src.length) {
    if (zhang_enders.has(zhang_src[zhang_i])) {
      let zhang_end = zhang_i + 1;
      while (zhang_end < zhang_src.length && zhang_enders.has(zhang_src[zhang_end])) {
        zhang_end += 1;
      }
      const zhang_raw = zhang_src.slice(zhang_start, zhang_end);
      const zhang_trim = zhang_raw.trim();
      if (zhang_trim) {
        zhang_result.push({ content: zhang_trim, start: zhang_start, end: zhang_end });
      }
      zhang_start = zhang_end;
      zhang_i = zhang_end;
      continue;
    }
    zhang_i += 1;
  }

  if (zhang_start < zhang_src.length) {
    const zhang_trim = zhang_src.slice(zhang_start).trim();
    if (zhang_trim) {
      zhang_result.push({ content: zhang_trim, start: zhang_start, end: zhang_src.length });
    }
  }

  return zhang_result;
}

/**
 * 按过滤开关与严格度对文本做归一化
 */
function zhang_normalize(zhang_str, zhang_opts) {
  let zhang_out = String(zhang_str || '');
  if (zhang_opts.ignoreCase) {
    zhang_out = zhang_out.toLowerCase();
  }
  if (zhang_opts.ignorePunct) {
    zhang_out = zhang_out.replace(/[\s\p{P}\p{S}]/gu, '');
  } else if (zhang_opts.ignoreSpace) {
    zhang_out = zhang_out.replace(/\s+/g, '');
  }
  if (zhang_opts.strictness !== 'strict' && zhang_opts.strictness !== 'medium') {
    zhang_out = zhang_out.replace(/[\p{P}\p{S}]/gu, '');
    for (const zhang_group of zhang_SYNONYM_GROUPS) {
      const zhang_canonical = zhang_group[0];
      for (let zhang_k = 1; zhang_k < zhang_group.length; zhang_k += 1) {
        zhang_out = zhang_out.split(zhang_group[zhang_k]).join(zhang_canonical);
      }
    }
  }
  return zhang_out;
}

// 计算字符二元组频次
function zhang_bigrams(zhang_str) {
  const zhang_map = new Map();
  for (let zhang_i = 0; zhang_i < zhang_str.length - 1; zhang_i += 1) {
    const zhang_key = zhang_str.slice(zhang_i, zhang_i + 2);
    zhang_map.set(zhang_key, (zhang_map.get(zhang_key) || 0) + 1);
  }
  return zhang_map;
}

// 字符二元组 Dice 相似度
function zhang_dice(zhang_a, zhang_b) {
  if (!zhang_a || !zhang_b) {
    return 0;
  }
  if (zhang_a === zhang_b) {
    return 1;
  }
  const zhang_ma = zhang_bigrams(zhang_a);
  const zhang_mb = zhang_bigrams(zhang_b);
  let zhang_totalA = 0;
  let zhang_totalB = 0;
  let zhang_inter = 0;

  for (const zhang_val of zhang_ma.values()) {
    zhang_totalA += zhang_val;
  }
  for (const zhang_val of zhang_mb.values()) {
    zhang_totalB += zhang_val;
  }
  for (const zhang_pair of zhang_ma) {
    if (zhang_mb.has(zhang_pair[0])) {
      zhang_inter += Math.min(zhang_pair[1], zhang_mb.get(zhang_pair[0]));
    }
  }
  if (zhang_totalA + zhang_totalB === 0) {
    return 0;
  }
  return (2 * zhang_inter) / (zhang_totalA + zhang_totalB);
}

// 包含度：短句被长句覆盖的比例
function zhang_containment(zhang_a, zhang_b) {
  const zhang_ma = zhang_bigrams(zhang_a);
  const zhang_mb = zhang_bigrams(zhang_b);
  let zhang_totalA = 0;
  let zhang_totalB = 0;
  let zhang_inter = 0;
  for (const zhang_val of zhang_ma.values()) {
    zhang_totalA += zhang_val;
  }
  for (const zhang_val of zhang_mb.values()) {
    zhang_totalB += zhang_val;
  }
  for (const zhang_pair of zhang_ma) {
    if (zhang_mb.has(zhang_pair[0])) {
      zhang_inter += Math.min(zhang_pair[1], zhang_mb.get(zhang_pair[0]));
    }
  }
  const zhang_min = Math.min(zhang_totalA, zhang_totalB);
  return zhang_min === 0 ? 0 : zhang_inter / zhang_min;
}

// 组合相似度
function zhang_similarity(zhang_a, zhang_b) {
  if (!zhang_a || !zhang_b) {
    return 0;
  }
  if (zhang_a === zhang_b) {
    return 1;
  }
  return 0.75 * zhang_dice(zhang_a, zhang_b) + 0.25 * zhang_containment(zhang_a, zhang_b);
}

// 生成驳回签名，用于同批次后续识别过滤同类误判
function zhang_signature(zhang_contents) {
  return zhang_contents
    .map(function (zhang_c) { return String(zhang_c || '').replace(/[\s\p{P}\p{S}]/gu, ''); })
    .sort()
    .join('||');
}

// 生成本地兜底解释
function zhang_localExplanation(zhang_strictness, zhang_confidence) {
  const zhang_level = zhang_strictness === 'strict' ? '字面高度一致' : zhang_strictness === 'loose' ? '语义相近或表达冗余' : '近似同义';
  return `本地启发式算法判定为${zhang_level}，文本片段二元组重合度约 ${zhang_confidence.toFixed(1)}%。该结果为本地兜底识别，配置大模型后可获得更精准的语义判定。`;
}

/**
 * 本地启发式识别
 */
function zhang_detectLocal(zhang_segments, zhang_opts, zhang_rejected) {
  const zhang_norm = zhang_segments.map(function (zhang_s) {
    return zhang_normalize(zhang_s.content, zhang_opts);
  });
  const zhang_threshold = zhang_THRESHOLDS[zhang_opts.strictness] || zhang_THRESHOLDS.medium;
  const zhang_n = zhang_segments.length;
  const zhang_parent = zhang_segments.map(function (_, zhang_i) { return zhang_i; });

  function zhang_find(zhang_x) {
    let zhang_root = zhang_x;
    while (zhang_parent[zhang_root] !== zhang_root) {
      zhang_root = zhang_parent[zhang_root];
    }
    while (zhang_parent[zhang_x] !== zhang_root) {
      const zhang_next = zhang_parent[zhang_x];
      zhang_parent[zhang_x] = zhang_root;
      zhang_x = zhang_next;
    }
    return zhang_root;
  }

  function zhang_union(zhang_x, zhang_y) {
    const zhang_rx = zhang_find(zhang_x);
    const zhang_ry = zhang_find(zhang_y);
    if (zhang_rx !== zhang_ry) {
      zhang_parent[zhang_ry] = zhang_rx;
    }
  }

  const zhang_pairSims = new Map();

  for (let zhang_i = 0; zhang_i < zhang_n; zhang_i += 1) {
    if (zhang_norm[zhang_i].length < 4) {
      continue;
    }
    for (let zhang_j = zhang_i + 1; zhang_j < zhang_n; zhang_j += 1) {
      if (zhang_norm[zhang_j].length < 4) {
        continue;
      }
      const zhang_sim = zhang_similarity(zhang_norm[zhang_i], zhang_norm[zhang_j]);
      if (zhang_sim >= zhang_threshold) {
        zhang_union(zhang_i, zhang_j);
        zhang_pairSims.set(`${zhang_i}-${zhang_j}`, zhang_sim);
      }
    }
  }

  const zhang_buckets = new Map();
  for (let zhang_i = 0; zhang_i < zhang_n; zhang_i += 1) {
    const zhang_root = zhang_find(zhang_i);
    if (!zhang_buckets.has(zhang_root)) {
      zhang_buckets.set(zhang_root, []);
    }
    zhang_buckets.get(zhang_root).push(zhang_i);
  }

  const zhang_groups = [];
  let zhang_groupNo = 0;

  for (const zhang_members of zhang_buckets.values()) {
    if (zhang_members.length < 2) {
      continue;
    }
    zhang_members.sort(function (zhang_a, zhang_b) { return zhang_a - zhang_b; });

    const zhang_contents = zhang_members.map(function (zhang_idx) { return zhang_segments[zhang_idx].content; });
    if (zhang_rejected.has(zhang_signature(zhang_contents))) {
      continue;
    }

    let zhang_sum = 0;
    let zhang_count = 0;
    for (let zhang_a = 0; zhang_a < zhang_members.length; zhang_a += 1) {
      for (let zhang_b = zhang_a + 1; zhang_b < zhang_members.length; zhang_b += 1) {
        const zhang_key = `${Math.min(zhang_members[zhang_a], zhang_members[zhang_b])}-${Math.max(zhang_members[zhang_a], zhang_members[zhang_b])}`;
        zhang_sum += zhang_pairSims.get(zhang_key) || 0;
        zhang_count += 1;
      }
    }

    const zhang_confidence = Math.min(99.9, Math.max(0, (zhang_count ? zhang_sum / zhang_count : 0) * 100));
    zhang_groupNo += 1;

    zhang_groups.push({
      groupNo: zhang_groupNo,
      confidence: Number(zhang_confidence.toFixed(2)),
      explanation: zhang_localExplanation(zhang_opts.strictness, zhang_confidence),
      items: zhang_members.map(function (zhang_idx, zhang_order) {
        const zhang_seg = zhang_segments[zhang_idx];
        return {
          itemNo: zhang_order + 1,
          content: zhang_seg.content,
          start: zhang_seg.start,
          end: zhang_seg.end,
          role: zhang_order === 0 ? 'keep' : 'remove'
        };
      })
    });
  }

  return zhang_groups;
}

// 从模型输出中提取 JSON
function zhang_parseJson(zhang_text) {
  const zhang_clean = String(zhang_text || '').replace(/```json/gi, '```').replace(/```/g, '');
  const zhang_start = zhang_clean.indexOf('{');
  const zhang_end = zhang_clean.lastIndexOf('}');
  if (zhang_start === -1 || zhang_end === -1 || zhang_end <= zhang_start) {
    throw new Error('模型返回内容不是合法 JSON');
  }
  return JSON.parse(zhang_clean.slice(zhang_start, zhang_end + 1));
}

/**
 * 调用大模型做语义识别
 */
async function zhang_detectByLlm(zhang_segments, zhang_opts, zhang_rejectedExamples, zhang_rejectedSignatures) {
  const zhang_levelText = zhang_opts.strictness === 'strict'
    ? '严格匹配：只判定字面基本一致（仅允许标点、空格、虚词差异）'
    : zhang_opts.strictness === 'loose'
      ? '宽松匹配：可判定语义相近、表达冗余啰嗦、换说法复述'
      : '中等匹配：可判定近似同义、同义改写';

  const zhang_lines = zhang_segments.map(function (zhang_s, zhang_i) {
    return `#${zhang_i + 1} ${zhang_s.content}`;
  }).join('\n');

  const zhang_rejectText = zhang_rejectedExamples.length
    ? `以下组合此前已被用户驳回为误判，本次请不要再判定为重复：\n${zhang_rejectedExamples.map(function (zhang_r) { return `- ${zhang_r}`; }).join('\n')}`
    : '暂无历史驳回记录。';

  const zhang_system = '你是文本查重专家，擅长识别语义重复、同义改写与冗余表达。只输出 JSON，不要输出任何解释性文字。';
  const zhang_user = `请识别下面编号片段中语义重复的文本组。\n匹配严格度：${zhang_levelText}。\n过滤规则：忽略标点=${zhang_opts.ignorePunct ? '是' : '否'}，忽略换行空格=${zhang_opts.ignoreSpace ? '是' : '否'}，忽略大小写=${zhang_opts.ignoreCase ? '是' : '否'}。\n${zhang_rejectText}\n\n待识别片段：\n${zhang_lines}\n\n请严格按如下 JSON 结构输出：\n{"groups":[{"indexes":[片段编号...],"confidence":0到100的数字,"reason":"为什么判定这些片段语义重复"}]}\n要求：每个分组至少包含 2 个片段编号；没有重复则输出 {"groups":[]}。`;

  const zhang_output = await zhang_chat([
    { role: 'system', content: zhang_system },
    { role: 'user', content: zhang_user }
  ], { temperature: 0.1, maxTokens: 2048 });

  const zhang_parsed = zhang_parseJson(zhang_output);
  const zhang_rawGroups = Array.isArray(zhang_parsed.groups) ? zhang_parsed.groups : [];
  const zhang_groups = [];
  let zhang_groupNo = 0;

  for (const zhang_raw of zhang_rawGroups) {
    const zhang_indexes = (Array.isArray(zhang_raw.indexes) ? zhang_raw.indexes : [])
      .map(function (zhang_v) { return Number(zhang_v) - 1; })
      .filter(function (zhang_v, zhang_at, zhang_arr) {
        return Number.isInteger(zhang_v) && zhang_v >= 0 && zhang_v < zhang_segments.length && zhang_arr.indexOf(zhang_v) === zhang_at;
      })
      .sort(function (zhang_a, zhang_b) { return zhang_a - zhang_b; });

    if (zhang_indexes.length < 2) {
      continue;
    }

    const zhang_contents = zhang_indexes.map(function (zhang_idx) { return zhang_segments[zhang_idx].content; });
    if (zhang_rejectedSignatures && zhang_rejectedSignatures.has(zhang_signature(zhang_contents))) {
      continue;
    }

    const zhang_confidence = Math.min(100, Math.max(0, Number(zhang_raw.confidence) || 0));
    zhang_groupNo += 1;

    zhang_groups.push({
      groupNo: zhang_groupNo,
      confidence: Number(zhang_confidence.toFixed(2)),
      explanation: String(zhang_raw.reason || '模型判定这些片段语义重复。'),
      items: zhang_indexes.map(function (zhang_idx, zhang_order) {
        const zhang_seg = zhang_segments[zhang_idx];
        return {
          itemNo: zhang_order + 1,
          content: zhang_seg.content,
          start: zhang_seg.start,
          end: zhang_seg.end,
          role: zhang_order === 0 ? 'keep' : 'remove'
        };
      })
    });
  }

  return zhang_groups;
}

/**
 * 统一识别入口
 * @param {{text: string, strictness: string, ignorePunct: boolean, ignoreSpace: boolean, ignoreCase: boolean, rejectedExamples?: string[]}} zhang_options
 */
async function zhang_semanticDetect(zhang_options) {
  const zhang_text = String(zhang_options.text || '');
  const zhang_segments = zhang_extractSegments(zhang_text);
  const zhang_cfg = zhang_llmConfig();
  const zhang_opts = {
    strictness: ['strict', 'medium', 'loose'].indexOf(zhang_options.strictness) >= 0 ? zhang_options.strictness : 'medium',
    ignorePunct: Boolean(zhang_options.ignorePunct),
    ignoreSpace: Boolean(zhang_options.ignoreSpace),
    ignoreCase: Boolean(zhang_options.ignoreCase)
  };

  // 片段过多时限制参与比较数量，避免本地计算爆炸
  const zhang_limited = zhang_segments.slice(0, 400);

  if (zhang_cfg.enabled) {
    try {
      const zhang_groups = await zhang_detectByLlm(
        zhang_limited,
        zhang_opts,
        zhang_options.rejectedExamples || [],
        new Set(zhang_options.rejectedSignatures || [])
      );
      return {
        engine: 'llm',
        engineNote: `已调用大模型 ${zhang_cfg.model} 完成语义识别`,
        model: zhang_cfg.model,
        segments: zhang_limited,
        groups: zhang_groups,
        stats: zhang_buildStats(zhang_segments.length, zhang_groups)
      };
    } catch (zhang_err) {
      console.error('[zhang] 大模型识别失败，回退本地算法：', zhang_err.code || '', zhang_err.message);
      const zhang_rejected = new Set((zhang_options.rejectedSignatures || []));
      const zhang_groups = zhang_detectLocal(zhang_limited, zhang_opts, zhang_rejected);
      return {
        engine: 'local',
        engineNote: `大模型调用失败，已回退本地启发式识别（${zhang_err.message.slice(0, 80)}）`,
        model: zhang_cfg.model,
        segments: zhang_segments,
        groups: zhang_groups,
        stats: zhang_buildStats(zhang_segments.length, zhang_groups)
      };
    }
  }

  const zhang_rejected = new Set((zhang_options.rejectedSignatures || []));
  const zhang_groups = zhang_detectLocal(zhang_limited, zhang_opts, zhang_rejected);
  return {
    engine: 'local',
    engineNote: '未配置大模型（LLM_BASE_URL / LLM_API_KEY），当前使用本地启发式识别',
    model: zhang_cfg.model,
    segments: zhang_segments,
    groups: zhang_groups,
    stats: zhang_buildStats(zhang_segments.length, zhang_groups)
  };
}

function zhang_buildStats(zhang_segmentCount, zhang_groups) {
  let zhang_duplicateCount = 0;
  for (const zhang_g of zhang_groups) {
    zhang_duplicateCount += Math.max(0, zhang_g.items.length - 1);
  }
  return {
    segmentCount: zhang_segmentCount,
    groupCount: zhang_groups.length,
    duplicateCount: zhang_duplicateCount
  };
}

module.exports = {
  zhang_extractSegments,
  zhang_normalize,
  zhang_similarity,
  zhang_signature,
  zhang_semanticDetect
};

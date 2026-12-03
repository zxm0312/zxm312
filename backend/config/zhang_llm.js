/*
 * 姓名：张轩铭 | 学号：24001010312 | 时间：2026-12-01 | 大模型：DeepSeek-V4.1-Flash
 * 说明：大模型接口配置与调用封装（OpenAI 兼容 Chat Completions）
 */
const zhang_path = require('path');

require('dotenv').config({ path: zhang_path.join(__dirname, '..', '.env') });

const zhang_DEFAULT_MODEL = 'deepseek-ai/DeepSeek-V4.1-Flash';

/**
 * 读取当前大模型配置
 * @returns {{baseUrl: string, apiKey: string, model: string, enabled: boolean}}
 */
function zhang_llmConfig() {
  const zhang_baseUrl = (process.env.LLM_BASE_URL || '').trim().replace(/\/+$/, '');
  const zhang_apiKey = (process.env.LLM_API_KEY || '').trim();
  const zhang_model = (process.env.LLM_MODEL || zhang_DEFAULT_MODEL).trim();

  return {
    baseUrl: zhang_baseUrl,
    apiKey: zhang_apiKey,
    model: zhang_model,
    enabled: Boolean(zhang_baseUrl && zhang_apiKey)
  };
}

/**
 * 调用大模型（OpenAI 兼容接口）
 * @param {Array<{role: string, content: string}>} zhang_messages 消息数组
 * @param {{temperature?: number, timeout?: number, maxTokens?: number}} zhang_options 可选参数
 * @returns {Promise<string>} 模型返回的文本内容
 */
async function zhang_chat(zhang_messages, zhang_options) {
  const zhang_cfg = zhang_llmConfig();
  if (!zhang_cfg.enabled) {
    const zhang_err = new Error('大模型未配置');
    zhang_err.code = 'LLM_NOT_CONFIGURED';
    throw zhang_err;
  }

  const zhang_opts = zhang_options || {};
  const zhang_url = /\/chat\/completions$/.test(zhang_cfg.baseUrl)
    ? zhang_cfg.baseUrl
    : `${zhang_cfg.baseUrl}/chat/completions`;

  const zhang_controller = new AbortController();
  const zhang_timer = setTimeout(function () {
    zhang_controller.abort();
  }, zhang_opts.timeout || 45000);

  try {
    const zhang_resp = await fetch(zhang_url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${zhang_cfg.apiKey}`
      },
      body: JSON.stringify({
        model: zhang_cfg.model,
        messages: zhang_messages,
        temperature: typeof zhang_opts.temperature === 'number' ? zhang_opts.temperature : 0.2,
        max_tokens: zhang_opts.maxTokens || 2048,
        stream: false
      }),
      signal: zhang_controller.signal
    });

    if (!zhang_resp.ok) {
      const zhang_body = await zhang_resp.text();
      const zhang_err = new Error(`大模型接口返回 ${zhang_resp.status}：${zhang_body.slice(0, 300)}`);
      zhang_err.code = 'LLM_HTTP_ERROR';
      throw zhang_err;
    }

    const zhang_data = await zhang_resp.json();
    const zhang_content = zhang_data &&
      zhang_data.choices &&
      zhang_data.choices[0] &&
      zhang_data.choices[0].message &&
      zhang_data.choices[0].message.content;

    if (!zhang_content) {
      const zhang_err = new Error('大模型返回内容为空');
      zhang_err.code = 'LLM_EMPTY';
      throw zhang_err;
    }

    return zhang_content;
  } finally {
    clearTimeout(zhang_timer);
  }
}

module.exports = { zhang_llmConfig, zhang_chat, zhang_DEFAULT_MODEL };

import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { mergeRecalibratedScores } from '../domain/scoring';
import type { ApiConfig, CandidateOption, Dimension } from '../types/decision';
import { isValidTimeout } from './apiConfigStorage';
import { buildExtractCandidatePrompt, buildRecalibrateCandidatesPrompt } from './llmPrompts';
import {
  LlmParseError,
  parseExtractCandidateResponse,
  parseRecalibrateCandidatesResponse,
} from './llmParser';

function completionUrl(baseUrl: string): string {
  let url: URL;
  try {
    url = new URL(baseUrl.trim());
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error();
  } catch {
    throw new Error('请填写有效的 HTTP 或 HTTPS 接口地址。');
  }
  const path = url.pathname.replace(/\/+$/, '');
  url.pathname = path.endsWith('/chat/completions') ? path : path + '/chat/completions';
  url.hash = '';
  return url.href;
}

async function send(config: ApiConfig, targetUrl: string, prompt: string, signal: AbortSignal) {
  const { apiKey, model, timeoutMs } = config;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey.trim()) headers.Authorization = `Bearer ${apiKey.trim()}`;
  const body = { model: model.trim(), messages: [{ role: 'user', content: prompt }], stream: false };

  if (Capacitor.isNativePlatform()) {
    const response = await CapacitorHttp.request({
      url: targetUrl, method: 'POST', headers, data: body,
      connectTimeout: timeoutMs, readTimeout: timeoutMs, disableRedirects: true,
    });
    return { status: response.status, data: response.data as unknown };
  }

  const dev = import.meta.env.DEV;
  const response = await fetch(dev ? '/__llm_proxy' : targetUrl, {
    method: 'POST',
    headers: dev ? { 'Content-Type': 'application/json' } : headers,
    body: JSON.stringify(dev ? { targetUrl, headers, body } : body),
    signal,
  });
  return { status: response.status, data: await response.text() };
}

function readContent(data: unknown): string {
  let result: unknown = data;
  if (typeof data === 'string') {
    try {
      result = JSON.parse(data);
    } catch {
      throw new LlmParseError('无法解析接口响应，请检查 Base URL 是否返回 JSON。');
    }
  }
  const content = (result as { choices?: { message?: { content?: unknown } }[] } | null)
    ?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new LlmParseError('无法解析模型回复，请检查接口是否兼容 Chat Completions。');
  }
  return content.trim();
}

async function complete(config: ApiConfig, prompt: string): Promise<string> {
  const targetUrl = completionUrl(config.baseUrl);
  if (!config.model.trim()) throw new Error('请填写模型名称。');
  if (!isValidTimeout(config.timeoutMs)) {
    throw new Error('请填写有效的超时时间（毫秒）。');
  }

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error('timeout'));
    }, config.timeoutMs);
  });
  let response;
  try {
    response = await Promise.race([send(config, targetUrl, prompt, controller.signal), deadline]);
  } catch (error) {
    if (controller.signal.aborted || /timeout|timed out|超时/i.test(String(error))) {
      throw new Error('模型请求超时，请检查网络或延长超时时间。');
    }
    throw new Error('无法连接模型服务，请检查网络、接口地址和跨域设置。');
  } finally {
    clearTimeout(timer);
  }
  const { status, data } = response;
  if (status === 401) throw new Error('API 密钥无效或已过期（401）。');
  if (status === 404) throw new Error('模型或接口路径不存在（404），请检查模型名和 Base URL。');
  if (status === 408 || status === 504) throw new Error(`模型请求超时（${status}）。`);
  if (status < 200 || status >= 300) throw new Error(`模型服务请求失败（HTTP ${status}）。`);
  return readContent(data);
}

export async function testApiConnection(config: ApiConfig): Promise<void> {
  await complete(config, '请仅回复 OK。');
}

export async function extractCandidateFromText(
  config: ApiConfig, scene: string, dimensions: readonly Dimension[], text: string,
) {
  if (!text.trim()) throw new Error('请先粘贴候选项详情。');
  const content = await complete(config, buildExtractCandidatePrompt(scene, dimensions, text));
  return parseExtractCandidateResponse(content, dimensions);
}

export async function recalibrateCandidates(
  config: ApiConfig, scene: string, dimensions: readonly Dimension[], candidates: readonly CandidateOption[],
): Promise<Record<string, CandidateOption['scores']>> {
  if (!candidates.length) return {};
  const content = await complete(config, buildRecalibrateCandidatesPrompt(scene, dimensions, candidates));
  const scores = parseRecalibrateCandidatesResponse(content, dimensions, candidates);
  return Object.fromEntries(candidates.map(({ id, scores: current }) => [
    id, mergeRecalibratedScores(current, scores[id] ?? {}),
  ]));
}

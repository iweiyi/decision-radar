import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiConfig, CandidateOption, Dimension } from '../types/decision';
import {
  API_PROVIDER_PRESETS,
  clearApiConfig,
  loadApiConfig,
  saveApiConfig,
} from './apiConfigStorage';
import { extractCandidateFromText, recalibrateCandidates, testApiConnection } from './llmClient';

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: vi.fn(() => false) },
  CapacitorHttp: { request: vi.fn() },
}));

const config: ApiConfig = {
  baseUrl: 'https://example.org/custom/v1/', apiKey: 'mock', model: 'test', timeoutMs: 5000,
};
const dimensions: Dimension[] = ['price', 'size'].map(id => ({
  id, name: id, description: '', weight: 5, extractionKeywords: [id],
}));
const fetchMock = vi.fn<typeof fetch>();
const completion = (content: string) => ({ choices: [{ message: { content } }] });

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe('Chat Completions', () => {
  it('发送前拒绝非法地址、空模型和无效超时', async () => {
    await expect(testApiConnection({ ...config, baseUrl: 'file:///test' })).rejects.toThrow('地址');
    await expect(testApiConnection({ ...config, model: ' ' })).rejects.toThrow('模型');
    await expect(testApiConnection({ ...config, timeoutMs: 0 })).rejects.toThrow('超时');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('开发环境将目标、鉴权和请求体交给本地代理', async () => {
    fetchMock.mockResolvedValue(Response.json(completion('OK')));
    await testApiConnection(config);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/__llm_proxy');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toMatchObject({
      targetUrl: 'https://example.org/custom/v1/chat/completions',
      headers: { Authorization: 'Bearer mock' },
      body: { model: 'test', stream: false, messages: [{ role: 'user' }] },
    });
  });

  it('生产浏览器直连，保留完整路径和查询参数，允许免密本地模型', async () => {
    vi.stubEnv('DEV', false);
    const baseUrl = 'http://localhost:8080/v1/chat/completions?version=1';
    fetchMock.mockResolvedValue(Response.json(completion('OK')));
    await testApiConnection({ ...config, baseUrl, apiKey: '' });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(baseUrl);
    expect(init?.headers).not.toHaveProperty('Authorization');
    expect(JSON.parse(String(init?.body)).model).toBe('test');
  });

  it('原生端使用 CapacitorHttp 并解析对象形式的响应', async () => {
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
    vi.mocked(CapacitorHttp.request).mockResolvedValue({
      status: 200, url: config.baseUrl, headers: {},
      data: completion(JSON.stringify({ candidateName: '甲', scores: { size: { score: 80 } } })),
    });
    const result = await extractCandidateFromText(config, '房源', dimensions, '甲，80 平方米');
    expect(result.candidateName).toBe('甲');
    expect(result.scores.size?.score).toBe(80);
    expect(CapacitorHttp.request).toHaveBeenCalledWith(expect.objectContaining({
      connectTimeout: 5000, readTimeout: 5000, method: 'POST',
    }));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([[401, '密钥'], [404, '路径'], [504, '超时'], [429, '429']] as const)(
    '连接测试解释 HTTP %i', async (status, message) => {
      fetchMock.mockResolvedValue(new Response('upstream error', { status }));
      await expect(testApiConnection(config)).rejects.toThrow(message);
    },
  );

  it('区分网络失败、无效协议响应和无效模型文本', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(new Response('<html>'))
      .mockResolvedValueOnce(Response.json(completion('无法判断')));
    await expect(testApiConnection(config)).rejects.toThrow('网络');
    await expect(testApiConnection(config)).rejects.toThrow('解析');
    await expect(extractCandidateFromText(config, '房源', dimensions, '甲'))
      .rejects.toMatchObject({ code: 'PARSE_ERROR' });
  });

  it('超时后中止浏览器请求', async () => {
    vi.useFakeTimers();
    fetchMock.mockReturnValue(new Promise(() => {}));
    const assertion = expect(testApiConnection(config)).rejects.toThrow('超时');
    await vi.advanceTimersByTimeAsync(config.timeoutMs);
    await assertion;
    expect(fetchMock.mock.calls[0]![1]?.signal?.aborted).toBe(true);
  });

  it('原生端未返回时也按总超时结束等待', async () => {
    vi.useFakeTimers();
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
    vi.mocked(CapacitorHttp.request).mockReturnValue(new Promise(() => {}));
    const assertion = expect(testApiConnection(config)).rejects.toThrow('超时');
    await vi.advanceTimersByTimeAsync(config.timeoutMs);
    await assertion;
  });

  it('按候选 ID 合并，保留手动分和理由，不修改原候选项', async () => {
    const candidate: CandidateOption = {
      id: 'a', name: '甲', rawText: '私有原文', extractedSpecs: [{ name: '面积', value: '80㎡' }],
      scores: {
        price: { dimensionId: 'price', score: 93, reason: '人工', isManualLocked: true },
        size: { dimensionId: 'size', score: 20, reason: '初评', isManualLocked: false },
      },
      createdAt: '', updatedAt: '',
    };
    const other = { ...candidate, id: 'b', name: '乙', scores: {} };
    fetchMock.mockResolvedValue(Response.json(completion(JSON.stringify({
      b: { price: { score: 77, reason: '更贵' } },
      a: { price: { score: 1, reason: '覆盖' }, size: { score: 81, reason: '更大' } },
    }))));
    const results = await recalibrateCandidates(config, '房源', dimensions, [candidate, other]);
    expect(results.a?.price).toEqual({ dimensionId: 'price', score: 93, reason: '人工', isManualLocked: true });
    expect(results.a?.size).toMatchObject({ score: 81, reason: '更大', isManualLocked: false });
    expect(results.b?.price?.score).toBe(77);
    expect(candidate.scores.size?.score).toBe(20);
    expect(fetchMock.mock.calls[0]![1]?.body).not.toContain('私有原文');
  });
});

it('仅使用 opta_api_config 读写清除配置，损坏数据回退为空', () => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  });
  saveApiConfig(config);
  expect([...store.keys()]).toEqual(['opta_api_config']);
  expect(loadApiConfig()).toEqual(config);
  clearApiConfig();
  expect(store.size).toBe(0);
  store.set('opta_api_config', '{');
  expect(loadApiConfig()).toBeNull();
  expect(API_PROVIDER_PRESETS.find((item) => item.name === 'DeepSeek')?.modelPlaceholder).toBe(
    'deepseek-chat',
  );
});

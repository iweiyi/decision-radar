import { STORAGE_KEY_PREFIX, type ApiConfig } from '../types/decision';

export const API_CONFIG_KEY = `${STORAGE_KEY_PREFIX}api_config`;

export const API_PROVIDER_PRESETS = [
  { name: 'DeepSeek', baseUrl: 'https://api.deepseek.com', modelPlaceholder: 'deepseek-flash' },
  {
    name: '通义千问 DashScope',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    modelPlaceholder: 'qwen-plus',
  },
  { name: 'SiliconFlow', baseUrl: 'https://api.siliconflow.cn/v1', modelPlaceholder: 'Qwen/Qwen3-8B' },
  { name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', modelPlaceholder: 'openai/gpt-4o-mini' },
  { name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', modelPlaceholder: 'gpt-4o-mini' },
] as const;

export function isValidTimeout(ms: unknown): ms is number {
  return typeof ms === 'number' && Number.isSafeInteger(ms) && ms > 0 && ms <= 2_147_483_647;
}

export function loadApiConfig(): ApiConfig | null {
  try {
    const raw = localStorage.getItem(API_CONFIG_KEY);
    if (!raw) return null;
    const { baseUrl, apiKey, model, timeoutMs } = JSON.parse(raw);
    if (typeof baseUrl !== 'string' || typeof apiKey !== 'string' || typeof model !== 'string' ||
        !isValidTimeout(timeoutMs)) return null;
    return { baseUrl, apiKey, model, timeoutMs };
  } catch {
    return null;
  }
}

export function saveApiConfig({ baseUrl, apiKey, model, timeoutMs }: ApiConfig): void {
  localStorage.setItem(API_CONFIG_KEY, JSON.stringify({ baseUrl, apiKey, model, timeoutMs }));
}

export function clearApiConfig(): void {
  localStorage.removeItem(API_CONFIG_KEY);
}

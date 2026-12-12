import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  PlugZap,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  API_PROVIDER_PRESETS,
  clearApiConfig,
  isValidTimeout,
  saveApiConfig,
} from '../services/apiConfigStorage';
import { testApiConnection } from '../services/llmClient';
import type { ApiConfig } from '../types/decision';

export interface ApiSettingsModalProps {
  isOpen: boolean;
  initialConfig: ApiConfig | null;
  onClose: () => void;
  onConfigChange: (config: ApiConfig | null) => void;
}

const DEFAULT_TIMEOUT_MS = 30000;
const TIMEOUT_PRESETS = [
  { label: '15 秒', value: 15000 },
  { label: '30 秒', value: 30000 },
  { label: '60 秒', value: 60000 },
] as const;

export function ApiSettingsModal({
  isOpen,
  initialConfig,
  onClose,
  onConfigChange,
}: ApiSettingsModalProps) {
  const [baseUrl, setBaseUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('');
  const [timeoutMsText, setTimeoutMsText] = useState(String(DEFAULT_TIMEOUT_MS));
  const [showApiKey, setShowApiKey] = useState(false);

  const [isTesting, setIsTesting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setBaseUrl(initialConfig?.baseUrl ?? '');
    setApiKey(initialConfig?.apiKey ?? '');
    setModel(initialConfig?.model ?? '');
    setTimeoutMsText(String(initialConfig?.timeoutMs ?? DEFAULT_TIMEOUT_MS));
    setShowApiKey(false);
    setFeedback(null);
  }, [isOpen, initialConfig]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const buildValidatedConfig = (): ApiConfig | null => {
    const trimmedUrl = baseUrl.trim();
    const trimmedModel = model.trim();
    const parsedTimeout = Number(timeoutMsText.trim());

    try {
      const parsedUrl = new URL(trimmedUrl);
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        throw new Error('invalid protocol');
      }
    } catch {
      setFeedback({
        type: 'error',
        message: '请填写有效的 HTTP 或 HTTPS Base URL。',
      });
      return null;
    }

    if (!trimmedModel) {
      setFeedback({
        type: 'error',
        message: '请填写 Model 名称。',
      });
      return null;
    }

    if (!isValidTimeout(parsedTimeout)) {
      setFeedback({
        type: 'error',
        message: '请填写有效的正整数超时时间（毫秒）。',
      });
      return null;
    }

    return {
      baseUrl: trimmedUrl,
      apiKey: apiKey.trim(),
      model: trimmedModel,
      timeoutMs: parsedTimeout,
    };
  };

  const handleApplyPreset = (preset: (typeof API_PROVIDER_PRESETS)[number]) => {
    setBaseUrl(preset.baseUrl);
    setModel(preset.modelPlaceholder);
    setFeedback(null);
  };

  const handleTestConnection = async () => {
    setFeedback(null);
    const draft = buildValidatedConfig();
    if (!draft) return;

    setIsTesting(true);
    try {
      await testApiConnection(draft);
      setFeedback({
        type: 'success',
        message: '连通性测试通过，模型接口响应正常。',
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error instanceof Error ? error.message : '连通性测试失败，请检查配置。',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSave = () => {
    setFeedback(null);
    const draft = buildValidatedConfig();
    if (!draft) return;

    saveApiConfig(draft);
    onConfigChange(draft);
    setFeedback({
      type: 'success',
      message: 'API 配置已保存到本机。',
    });
  };

  const handleClear = () => {
    clearApiConfig();
    onConfigChange(null);
    setBaseUrl('');
    setApiKey('');
    setModel('');
    setTimeoutMsText(String(DEFAULT_TIMEOUT_MS));
    setFeedback({
      type: 'success',
      message: '已清空本机保存的 API 配置。',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-settings-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[90dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-t-3xl bg-surface-card shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3.5">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-indigo-soft text-brand-indigo">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 id="api-settings-title" className="text-sm font-semibold text-ink-primary">
                大模型 API 配置
              </h2>
              <p className="text-[11px] text-ink-muted">兼容 OpenAI Chat Completions 协议</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭 API 配置弹窗"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <div className="flex items-start gap-2 rounded-2xl border border-emerald-200/80 bg-brand-mint-soft/80 px-3 py-2.5 text-[11px] leading-relaxed text-emerald-900">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>
              隐私说明：你的 API Key 与接口配置仅保存在本机设备中，不会上传至 Opta 服务器。未配置也可完整使用手动评分与对比功能。
            </span>
          </div>

          <div>
            <p className="text-xs font-semibold text-ink-primary">常用服务商快捷预设</p>
            <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="服务商预设">
              {API_PROVIDER_PRESETS.map((preset) => {
                const isActive = baseUrl.trim() === preset.baseUrl;
                return (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    className={`rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-all active:scale-95 ${
                      isActive
                        ? 'border-brand-indigo bg-brand-indigo text-white shadow-2xs'
                        : 'border-border-subtle bg-surface-subtle/70 text-ink-primary hover:border-brand-indigo/35 hover:bg-brand-indigo-soft/60'
                    }`}
                  >
                    {preset.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="api-base-url"
                className="block text-xs font-semibold text-ink-primary"
              >
                Base URL
              </label>
              <input
                id="api-base-url"
                type="url"
                value={baseUrl}
                onChange={(event) => {
                  setBaseUrl(event.target.value);
                  if (feedback) setFeedback(null);
                }}
                placeholder="https://api.deepseek.com"
                className="mt-1.5 w-full rounded-xl border border-border-strong bg-white px-3 py-2.5 text-xs text-ink-primary placeholder:text-ink-muted focus:border-brand-indigo focus:outline-none focus:ring-2 focus:ring-brand-indigo/20"
              />
            </div>

            <div>
              <label
                htmlFor="api-key-input"
                className="block text-xs font-semibold text-ink-primary"
              >
                API Key
              </label>
              <div className="relative mt-1.5">
                <input
                  id="api-key-input"
                  type={showApiKey ? 'text' : 'password'}
                  autoComplete="off"
                  value={apiKey}
                  onChange={(event) => {
                    setApiKey(event.target.value);
                    if (feedback) setFeedback(null);
                  }}
                  placeholder="sk-..."
                  className="w-full rounded-xl border border-border-strong bg-white py-2.5 pl-3 pr-10 text-xs text-ink-primary placeholder:text-ink-muted focus:border-brand-indigo focus:outline-none focus:ring-2 focus:ring-brand-indigo/20"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey((prev) => !prev)}
                  aria-label={showApiKey ? '隐藏 API Key' : '显示 API Key'}
                  className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-ink-primary"
                >
                  {showApiKey ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="api-model-input"
                className="block text-xs font-semibold text-ink-primary"
              >
                Model 名称
              </label>
              <input
                id="api-model-input"
                type="text"
                value={model}
                onChange={(event) => {
                  setModel(event.target.value);
                  if (feedback) setFeedback(null);
                }}
                placeholder="deepseek-chat"
                className="mt-1.5 w-full rounded-xl border border-border-strong bg-white px-3 py-2.5 text-xs text-ink-primary placeholder:text-ink-muted focus:border-brand-indigo focus:outline-none focus:ring-2 focus:ring-brand-indigo/20"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="api-timeout-input"
                  className="block text-xs font-semibold text-ink-primary"
                >
                  超时时间（毫秒）
                </label>
                <div className="flex items-center gap-1">
                  {TIMEOUT_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setTimeoutMsText(String(preset.value))}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        timeoutMsText === String(preset.value)
                          ? 'bg-brand-indigo-soft text-brand-indigo'
                          : 'bg-surface-subtle text-ink-muted hover:text-ink-primary'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
              <input
                id="api-timeout-input"
                type="number"
                inputMode="numeric"
                min={1000}
                step={1000}
                value={timeoutMsText}
                onChange={(event) => {
                  setTimeoutMsText(event.target.value);
                  if (feedback) setFeedback(null);
                }}
                className="mt-1.5 w-full rounded-xl border border-border-strong bg-white px-3 py-2.5 text-xs text-ink-primary tabular-nums focus:border-brand-indigo focus:outline-none focus:ring-2 focus:ring-brand-indigo/20"
              />
            </div>
          </div>

          {feedback && (
            <div
              role={feedback.type === 'error' ? 'alert' : 'status'}
              className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs ${
                feedback.type === 'success'
                  ? 'border-emerald-200 bg-brand-mint-soft text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-800'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
              ) : (
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
              )}
              <p className="leading-relaxed">{feedback.message}</p>
            </div>
          )}
        </div>

        <div className="space-y-2 border-t border-border-subtle bg-surface-card px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isTesting}
              onClick={handleTestConnection}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-brand-indigo/30 bg-brand-indigo-soft/60 px-3 py-2.5 text-xs font-semibold text-brand-indigo transition-colors hover:bg-brand-indigo-soft disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isTesting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  测试中...
                </>
              ) : (
                <>
                  <PlugZap className="h-4 w-4" aria-hidden="true" />
                  测试连通性
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleSave}
              className="min-h-11 flex-1 rounded-xl bg-brand-indigo px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-brand-indigo-dark"
            >
              保存配置
            </button>
          </div>

          <button
            type="button"
            onClick={handleClear}
            className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            清空本机配置
          </button>
        </div>
      </div>
    </div>
  );
}

export default ApiSettingsModal;

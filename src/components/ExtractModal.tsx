import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  Loader2,
  RotateCcw,
  Settings2,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState, type CSSProperties } from 'react';
import { clampScore } from '../domain/decisionHelpers';
import { extractCandidateFromText } from '../services/llmClient';
import {
  DIMENSION_SCORE_MAX,
  DIMENSION_SCORE_MIN,
  type ApiConfig,
  type CreateCandidateInput,
  type Dimension,
  type DimensionScore,
  type ExtractedSpec,
} from '../types/decision';

export interface ExtractModalProps {
  isOpen: boolean;
  sceneName: string;
  dimensions: readonly Dimension[];
  apiConfig: ApiConfig | null;
  onClose: () => void;
  onOpenApiSettings: () => void;
  onConfirmAdd: (input: CreateCandidateInput) => void;
}

interface ExtractDraft {
  candidateName: string;
  extractedSpecs: ExtractedSpec[];
  scores: Record<string, DimensionScore>;
}

export function ExtractModal({
  isOpen,
  sceneName,
  dimensions,
  apiConfig,
  onClose,
  onOpenApiSettings,
  onConfirmAdd,
}: ExtractModalProps) {
  const [rawText, setRawText] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [clipboardHint, setClipboardHint] = useState<string | null>(null);
  const [draft, setDraft] = useState<ExtractDraft | null>(null);

  const isApiConfigured = Boolean(
    apiConfig && apiConfig.baseUrl.trim() && apiConfig.model.trim(),
  );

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

  useEffect(() => {
    if (!isOpen) {
      setErrorMessage(null);
      setClipboardHint(null);
    }
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  const handleReadClipboard = async () => {
    setErrorMessage(null);
    setClipboardHint(null);
    if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
      setErrorMessage('当前浏览器不支持自动读取剪贴板，请直接长按粘贴文本。');
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setClipboardHint('剪贴板目前为空，请先复制商品、房源、课程或 Offer 详情。');
        return;
      }
      setRawText(text);
      setClipboardHint('已从剪贴板读取文本。');
    } catch {
      setErrorMessage('未能获取剪贴板权限，请手动粘贴到下方输入框。');
    }
  };

  const handleExtract = async () => {
    setErrorMessage(null);
    setClipboardHint(null);
    if (!isApiConfigured || !apiConfig) {
      setErrorMessage('尚未配置大模型接口，请先前往 API 设置填写地址与模型名称。');
      return;
    }
    if (!rawText.trim()) {
      setErrorMessage('请先粘贴商品、房源、课程或 Offer 详情文本。');
      return;
    }

    setIsExtracting(true);
    try {
      const result = await extractCandidateFromText(
        apiConfig,
        sceneName,
        dimensions,
        rawText,
      );
      setDraft({
        candidateName: result.candidateName,
        extractedSpecs: result.extractedSpecs,
        scores: result.scores,
      });
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'AI 解析失败，请稍后重试。',
      );
    } finally {
      setIsExtracting(false);
    }
  };

  const handleUpdateDraftScore = (dimensionId: string, score: number) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const existing = prev.scores[dimensionId];
      return {
        ...prev,
        scores: {
          ...prev.scores,
          [dimensionId]: {
            dimensionId,
            score: Math.round(clampScore(score)),
            reason: existing?.reason ?? '手动调整评分',
            isManualLocked: true,
          },
        },
      };
    });
  };

  const handleRemoveDraftSpec = (index: number) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        extractedSpecs: prev.extractedSpecs.filter((_, idx) => idx !== index),
      };
    });
  };

  const handleConfirm = () => {
    if (!draft) return;
    const trimmedName = draft.candidateName.trim();
    if (!trimmedName) {
      setErrorMessage('请填写候选项名称后再加入对比矩阵。');
      return;
    }
    onConfirmAdd({
      name: trimmedName,
      rawText: rawText.trim(),
      extractedSpecs: draft.extractedSpecs,
      scores: draft.scores,
    });
    setRawText('');
    setDraft(null);
    setErrorMessage(null);
    setClipboardHint(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="extract-modal-title"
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
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 id="extract-modal-title" className="text-sm font-semibold text-ink-primary">
                AI 文本解析新增候选项
              </h2>
              <p className="text-[11px] text-ink-muted">当前场景：{sceneName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭 AI 抽取弹窗"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4">
          {!isApiConfigured && (
            <div className="rounded-2xl border border-brand-indigo/25 bg-brand-indigo-soft/60 p-3.5">
              <div className="flex items-start gap-2.5">
                <Settings2
                  className="mt-0.5 h-4 w-4 shrink-0 text-brand-indigo"
                  aria-hidden="true"
                />
                <div className="flex-1">
                  <p className="text-xs font-semibold text-brand-indigo">
                    尚未配置大模型 API
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">
                    填写任一兼容 OpenAI Chat Completions 的接口与模型后，即可一键抽取参数并生成初评。
                  </p>
                  <button
                    type="button"
                    onClick={onOpenApiSettings}
                    className="mt-2.5 inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-brand-indigo px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-brand-indigo-dark"
                  >
                    <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                    前往 API 设置
                  </button>
                </div>
              </div>
            </div>
          )}

          {!draft ? (
            <>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="extract-source-text"
                    className="text-xs font-semibold text-ink-primary"
                  >
                    粘贴详情文本
                  </label>
                  <div className="flex items-center gap-1.5">
                    {rawText.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          setRawText('');
                          setClipboardHint(null);
                        }}
                        className="rounded-lg px-2 py-1 text-[11px] font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink-primary"
                      >
                        清空
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleReadClipboard}
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-brand-blue/30 bg-brand-blue-soft px-2.5 py-1 text-[11px] font-semibold text-brand-blue transition-colors hover:bg-blue-100 active:scale-95"
                    >
                      <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
                      读取剪贴板
                    </button>
                  </div>
                </div>

                <textarea
                  id="extract-source-text"
                  rows={7}
                  value={rawText}
                  onChange={(event) => {
                    setRawText(event.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="直接粘贴商品配置页、租房介绍、课程大纲或 Offer 邮件正文，AI 将按当前维度自动抽取客观参数并打初分..."
                  className="mt-2 w-full resize-none rounded-2xl border border-border-strong bg-surface-canvas px-3.5 py-3 text-xs leading-relaxed text-ink-primary placeholder:text-ink-muted focus:border-brand-indigo focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-indigo/20"
                />

                {clipboardHint && (
                  <p className="mt-1.5 text-[11px] text-brand-blue">{clipboardHint}</p>
                )}
              </div>

              <div className="rounded-xl border border-border-subtle bg-surface-subtle/60 px-3 py-2.5">
                <p className="text-[11px] font-medium text-ink-secondary">
                  本次将按以下 {dimensions.length} 个维度提取与打分：
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {dimensions.map((dimension) => (
                    <span
                      key={dimension.id}
                      className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-ink-primary ring-1 ring-border-subtle"
                    >
                      {dimension.name}
                    </span>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-3.5">
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-brand-mint-soft px-3 py-2 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>解析成功！可在加入前微调名称与各维度初评分。</span>
              </div>

              <div>
                <label
                  htmlFor="extract-draft-name"
                  className="block text-xs font-semibold text-ink-primary"
                >
                  候选项名称
                </label>
                <input
                  id="extract-draft-name"
                  type="text"
                  value={draft.candidateName}
                  onChange={(event) =>
                    setDraft((prev) =>
                      prev ? { ...prev, candidateName: event.target.value } : prev,
                    )
                  }
                  className="mt-1.5 w-full rounded-xl border border-border-strong bg-white px-3 py-2.5 text-sm font-semibold text-ink-primary focus:border-brand-indigo focus:outline-none focus:ring-2 focus:ring-brand-indigo/20"
                />
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-primary">
                  <Tag className="h-3.5 w-3.5 text-brand-blue" aria-hidden="true" />
                  <span>提取的客观参数（{draft.extractedSpecs.length}）</span>
                </div>
                {draft.extractedSpecs.length === 0 ? (
                  <p className="mt-1.5 text-[11px] text-ink-muted">
                    未从原文提取出明确参数条目。
                  </p>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {draft.extractedSpecs.map((spec, idx) => (
                      <span
                        key={`${spec.name}-${idx}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-surface-subtle px-2 py-1 text-[11px]"
                      >
                        <span className="font-medium text-ink-muted">{spec.name}</span>
                        <span className="font-semibold text-ink-primary">{spec.value}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveDraftSpec(idx)}
                          aria-label={`移除参数 ${spec.name}`}
                          className="ml-0.5 text-ink-muted hover:text-rose-600"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-ink-primary">各维度初评分预览与微调</p>
                {dimensions.map((dimension) => {
                  const detail = draft.scores[dimension.id];
                  const score = Math.round(clampScore(detail?.score ?? 50));
                  const sliderStyle = {
                    '--slider-progress': `${score}%`,
                  } as CSSProperties;
                  return (
                    <div
                      key={dimension.id}
                      className="rounded-xl border border-border-subtle bg-surface-canvas px-3 py-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-ink-primary">
                          {dimension.name}
                        </span>
                        <span className="text-xs font-bold text-brand-indigo tabular-nums">
                          {score} 分
                        </span>
                      </div>
                      <input
                        type="range"
                        min={DIMENSION_SCORE_MIN}
                        max={DIMENSION_SCORE_MAX}
                        step={1}
                        value={score}
                        style={sliderStyle}
                        aria-label={`预览微调 ${dimension.name} 分数`}
                        onChange={(event) =>
                          handleUpdateDraftScore(dimension.id, event.target.valueAsNumber)
                        }
                        className="opta-slider mt-1.5 h-7 w-full cursor-pointer"
                      />
                      <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">
                        {detail?.reason || '暂无依据'}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                <div className="space-y-1.5">
                  <p className="leading-relaxed">{errorMessage}</p>
                  {(!isApiConfigured ||
                    /密钥|401|404|地址|模型|网络/.test(errorMessage)) && (
                    <button
                      type="button"
                      onClick={onOpenApiSettings}
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-brand-indigo ring-1 ring-brand-indigo/20 hover:bg-brand-indigo-soft"
                    >
                      <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                      检查 API 设置
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-border-subtle bg-surface-card px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
          {!draft ? (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-11 rounded-xl border border-border-subtle bg-surface-subtle px-4 py-2.5 text-xs font-semibold text-ink-secondary hover:bg-border-subtle/70"
              >
                取消
              </button>
              <button
                type="button"
                disabled={isExtracting || !isApiConfigured}
                onClick={handleExtract}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-brand-indigo px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-brand-indigo-dark disabled:cursor-not-allowed disabled:opacity-55"
              >
                {isExtracting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-brand-cyan" aria-hidden="true" />
                    正在解析参数与初评...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 text-brand-cyan" aria-hidden="true" />
                    开始 AI 解析
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setDraft(null);
                  setErrorMessage(null);
                }}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-surface-subtle px-3.5 py-2.5 text-xs font-semibold text-ink-secondary hover:bg-border-subtle/70"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                重新编辑文本
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className="min-h-11 flex-1 rounded-xl bg-brand-indigo px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-brand-indigo-dark"
              >
                确认加入对比矩阵
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ExtractModal;

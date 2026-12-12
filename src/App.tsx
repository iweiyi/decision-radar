import {
  Briefcase,
  Compass,
  Home,
  KeyRound,
  Laptop,
  Layers,
  Plus,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ApiSettingsModal } from './components/ApiSettingsModal';
import { CandidateCard } from './components/CandidateCard';
import { ExtractModal } from './components/ExtractModal';
import { RadarChart } from './components/RadarChart';
import { RankingList } from './components/RankingList';
import { WeightSliders } from './components/WeightSliders';
import { DEFAULT_TEMPLATES, findTemplateById } from './data/defaultTemplates';
import { normalizeWeights, rankCandidates } from './domain/scoring';
import { loadApiConfig } from './services/apiConfigStorage';
import { recalibrateCandidates } from './services/llmClient';
import { useDecisionStore } from './store/useDecisionStore';
import type {
  ApiConfig,
  CreateCandidateInput,
  DimensionScore,
  TemplateIconId,
} from './types/decision';

function TemplateIcon({ icon, isSelected }: { icon: TemplateIconId; isSelected: boolean }) {
  const className = `h-3.5 w-3.5 shrink-0 ${isSelected ? 'text-brand-cyan' : 'text-brand-indigo'}`;
  switch (icon) {
    case 'laptop':
      return <Laptop className={className} aria-hidden="true" />;
    case 'home':
      return <Home className={className} aria-hidden="true" />;
    case 'compass':
      return <Compass className={className} aria-hidden="true" />;
    case 'briefcase':
      return <Briefcase className={className} aria-hidden="true" />;
    default:
      return <Layers className={className} aria-hidden="true" />;
  }
}

export function App() {
  const selectedTemplateId = useDecisionStore((state) => state.selectedTemplateId);
  const dimensions = useDecisionStore((state) => state.dimensions);
  const candidates = useDecisionStore((state) => state.candidates);
  const hiddenCandidateIds = useDecisionStore((state) => state.hiddenCandidateIds);

  const selectTemplate = useDecisionStore((state) => state.selectTemplate);
  const updateDimensionWeight = useDecisionStore((state) => state.updateDimensionWeight);
  const addCustomDimension = useDecisionStore((state) => state.addCustomDimension);
  const removeCustomDimension = useDecisionStore((state) => state.removeCustomDimension);
  const resetWeightsToTemplateDefaults = useDecisionStore(
    (state) => state.resetWeightsToTemplateDefaults,
  );
  const addCandidate = useDecisionStore((state) => state.addCandidate);
  const updateCandidateDimensionScore = useDecisionStore(
    (state) => state.updateCandidateDimensionScore,
  );
  const toggleCandidateDimensionLock = useDecisionStore(
    (state) => state.toggleCandidateDimensionLock,
  );
  const applyRecalibratedScores = useDecisionStore((state) => state.applyRecalibratedScores);
  const removeCandidate = useDecisionStore((state) => state.removeCandidate);
  const toggleCandidateRadarVisibility = useDecisionStore(
    (state) => state.toggleCandidateRadarVisibility,
  );
  const resetToTemplateDefaults = useDecisionStore((state) => state.resetToTemplateDefaults);

  const [apiConfig, setApiConfig] = useState<ApiConfig | null>(() => loadApiConfig());
  const [isApiModalOpen, setIsApiModalOpen] = useState(false);
  const [isExtractModalOpen, setIsExtractModalOpen] = useState(false);

  const [expandedCandidateId, setExpandedCandidateId] = useState<string | null>(
    () => candidates[0]?.id ?? null,
  );

  // 手动新建候选项内联表单状态
  const [isManualFormOpen, setIsManualFormOpen] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualNote, setManualNote] = useState('');
  const [manualFormError, setManualFormError] = useState<string | null>(null);

  // 横向重校准状态
  const [isRecalibrating, setIsRecalibrating] = useState(false);
  const [recalibrateError, setRecalibrateError] = useState<string | null>(null);
  const [recalibrateSuccess, setRecalibrateSuccess] = useState<string | null>(null);

  // 轻量操作提示
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!statusNotice) return;
    const timer = window.setTimeout(() => setStatusNotice(null), 2600);
    return () => window.clearTimeout(timer);
  }, [statusNotice]);

  // 切换模板或删除当前展开候选项后，确保展开状态有效
  useEffect(() => {
    if (candidates.length === 0) {
      setExpandedCandidateId(null);
      return;
    }
    if (expandedCandidateId && !candidates.some((item) => item.id === expandedCandidateId)) {
      setExpandedCandidateId(candidates[0]?.id ?? null);
    }
  }, [candidates, expandedCandidateId]);

  const currentTemplate = findTemplateById(selectedTemplateId);
  const sceneName = currentTemplate?.name ?? '自定义多维决策';
  const weights = useMemo(() => normalizeWeights(dimensions), [dimensions]);
  const rankings = useMemo(() => rankCandidates(candidates, weights), [candidates, weights]);

  const candidatePaletteIndexById = useMemo(
    () =>
      Object.fromEntries(candidates.map((candidate, index) => [candidate.id, index])) as Record<
        string,
        number
      >,
    [candidates],
  );

  const rankingById = useMemo(
    () =>
      Object.fromEntries(rankings.map((item) => [item.candidate.id, item])) as Record<
        string,
        (typeof rankings)[number]
      >,
    [rankings],
  );

  const hiddenSet = useMemo(() => new Set(hiddenCandidateIds), [hiddenCandidateIds]);
  const visibleCandidateCount = Math.max(0, candidates.length - hiddenCandidateIds.length);

  const lockedScoreCount = useMemo(
    () =>
      candidates.reduce(
        (count, candidate) =>
          count +
          dimensions.filter((dimension) => candidate.scores[dimension.id]?.isManualLocked).length,
        0,
      ),
    [candidates, dimensions],
  );

  const hasApiKey = Boolean(apiConfig?.apiKey.trim());
  const isApiConfigured = Boolean(
    apiConfig && apiConfig.baseUrl.trim() && apiConfig.model.trim(),
  );

  const handleSelectTemplate = (templateId: string) => {
    if (templateId === selectedTemplateId) return;
    selectTemplate(templateId);
    const nextTemplate = findTemplateById(templateId);
    setExpandedCandidateId(nextTemplate?.defaultCandidates?.[0]?.id ?? null);
    setRecalibrateError(null);
    setRecalibrateSuccess(null);
    setIsManualFormOpen(false);
  };

  const handleResetAll = () => {
    resetToTemplateDefaults();
    setExpandedCandidateId(currentTemplate?.defaultCandidates?.[0]?.id ?? null);
    setRecalibrateError(null);
    setRecalibrateSuccess(null);
    setStatusNotice('已恢复当前模板默认配置');
  };

  const handleResetWeights = () => {
    resetWeightsToTemplateDefaults();
    setStatusNotice('已重置为模板默认权重');
  };

  const handleRecalibrate = async () => {
    setRecalibrateError(null);
    setRecalibrateSuccess(null);

    if (candidates.length < 2) return;
    if (!isApiConfigured || !apiConfig) {
      setRecalibrateError('尚未配置大模型接口，请先前往 API 设置填写地址与模型后再试。');
      return;
    }

    setIsRecalibrating(true);
    try {
      const results = await recalibrateCandidates(apiConfig, sceneName, dimensions, candidates);
      applyRecalibratedScores(results);
      setRecalibrateSuccess(
        lockedScoreCount > 0
          ? `横向重校准完成，已按统一尺度更新评分并保留 ${lockedScoreCount} 项手动锁定分值。`
          : '横向重校准完成，所有候选项已按同一尺度重新评估。',
      );
    } catch (error) {
      setRecalibrateError(
        error instanceof Error ? error.message : '横向重校准失败，请稍后重试。',
      );
    } finally {
      setIsRecalibrating(false);
    }
  };

  const handleManualCreateSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = manualName.trim();
    if (!trimmedName) {
      setManualFormError('请输入候选项名称。');
      return;
    }

    const initialScores: Record<string, DimensionScore> = Object.fromEntries(
      dimensions.map((dimension) => [
        dimension.id,
        {
          dimensionId: dimension.id,
          score: 60,
          reason: '手动新建初始分，可拖动滑块微调',
          isManualLocked: false,
        },
      ]),
    );

    const created = addCandidate({
      name: trimmedName,
      rawText: manualNote.trim(),
      extractedSpecs: [],
      scores: initialScores,
    });

    setManualName('');
    setManualNote('');
    setManualFormError(null);
    setIsManualFormOpen(false);
    setExpandedCandidateId(created.id);
    setStatusNotice(`已新建候选项「${created.name}」`);
  };

  const handleAddFromExtract = (input: CreateCandidateInput) => {
    const created = addCandidate(input);
    setExpandedCandidateId(created.id);
    setStatusNotice(`已加入候选项「${created.name}」`);
  };

  const handleSelectCandidateFromRanking = (candidateId: string) => {
    setExpandedCandidateId(candidateId);
    const element = document.getElementById(`candidate-card-${candidateId}`);
    element?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  return (
    <div className="min-h-dvh bg-surface-subtle sm:px-4 sm:py-6">
      <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-surface-canvas text-ink-primary sm:min-h-[calc(100dvh-3rem)] sm:overflow-hidden sm:rounded-[28px] sm:border sm:border-border-subtle sm:shadow-xl">
        {/* 顶部栏 */}
        <header className="sticky top-0 z-30 bg-gradient-to-r from-brand-indigo via-brand-indigo to-brand-blue pt-[env(safe-area-inset-top,0px)] text-white shadow-sm">
          <div className="flex items-center justify-between gap-2 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
                <Sparkles className="h-5 w-5 text-brand-cyan" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-bold leading-tight tracking-tight">Opta</h1>
                <p className="truncate text-[11px] text-white/80">多维决策雷达对比</p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-white/12 px-2.5 py-1.5 text-xs font-medium text-white ring-1 ring-white/20 transition-colors hover:bg-white/20 active:scale-95"
                title="恢复当前模板默认数据"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>重置</span>
              </button>

              <button
                type="button"
                onClick={() => setIsApiModalOpen(true)}
                aria-label={hasApiKey ? 'API 设置（已配置）' : 'API 设置（未配置 API Key）'}
                title={hasApiKey ? 'API 已配置' : '未配置 API Key，点击配置'}
                className="relative inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-semibold text-white ring-1 ring-white/25 transition-colors hover:bg-white/25 active:scale-95"
              >
                <KeyRound className="h-3.5 w-3.5 text-brand-cyan" aria-hidden="true" />
                <span>API</span>
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ring-2 ring-brand-indigo ${
                    hasApiKey ? 'bg-brand-mint' : 'bg-amber-300'
                  }`}
                />
              </button>
            </div>
          </div>
        </header>

        {/* 主内容区 */}
        <main className="flex flex-1 flex-col gap-4 px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-4">
          {statusNotice && (
            <div
              role="status"
              className="flex items-center justify-between gap-2 rounded-xl border border-brand-indigo/20 bg-brand-indigo-soft px-3 py-2 text-xs font-medium text-brand-indigo"
            >
              <span>{statusNotice}</span>
              <button
                type="button"
                onClick={() => setStatusNotice(null)}
                aria-label="关闭提示"
                className="rounded-md p-0.5 text-brand-indigo/70 hover:bg-white/70 hover:text-brand-indigo"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* 模板切换区 */}
          <section
            aria-label="决策模板切换"
            className="rounded-2xl border border-border-subtle bg-surface-card p-3.5 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold text-brand-blue">场景模板快速切换</h2>
              <span className="text-[11px] text-ink-muted tabular-nums">
                {dimensions.length} 维度 · {candidates.length} 候选项
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2" role="group" aria-label="决策模板">
              {DEFAULT_TEMPLATES.map((template) => {
                const isSelected = template.id === selectedTemplateId;
                return (
                  <button
                    key={template.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectTemplate(template.id)}
                    className={`flex min-h-11 items-center gap-1.5 rounded-xl border px-2.5 py-2 text-left text-xs font-semibold leading-snug transition-all active:scale-[0.98] ${
                      isSelected
                        ? 'border-brand-indigo bg-brand-indigo text-white shadow-xs'
                        : 'border-border-subtle bg-surface-subtle/60 text-ink-primary hover:border-brand-indigo/35 hover:bg-brand-indigo-soft/60'
                    }`}
                  >
                    <TemplateIcon icon={template.icon} isSelected={isSelected} />
                    <span className="line-clamp-2">{template.name}</span>
                  </button>
                );
              })}
            </div>

            <p className="mt-2.5 text-[11px] leading-relaxed text-ink-secondary">
              {currentTemplate?.description ?? '已加载当前决策模板配置。'}
            </p>
          </section>

          {/* 雷达图核心对比区 */}
          <section
            aria-label="多维能力雷达图"
            className="rounded-2xl border border-border-subtle bg-surface-card p-4 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-ink-primary">多维能力雷达图</h2>
                <p className="text-[11px] text-ink-muted">
                  轻触顶点查看明细，点击图例切换显隐
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-brand-mint-soft px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 tabular-nums">
                显示 {visibleCandidateCount}/{candidates.length}
              </span>
            </div>

            <div className="mt-2">
              <RadarChart
                dimensions={dimensions}
                candidates={candidates}
                hiddenCandidateIds={hiddenCandidateIds}
                onToggleCandidateVisibility={toggleCandidateRadarVisibility}
              />
            </div>
          </section>

          {/* 紧贴雷达图下方的实时综合排名与横向重校准 */}
          <RankingList
            rankings={rankings}
            candidatePaletteIndexById={candidatePaletteIndexById}
            lockedScoreCount={lockedScoreCount}
            canRecalibrate={candidates.length >= 2}
            isApiConfigured={isApiConfigured}
            isRecalibrating={isRecalibrating}
            recalibrateError={recalibrateError}
            recalibrateSuccess={recalibrateSuccess}
            onRecalibrate={handleRecalibrate}
            onOpenApiSettings={() => setIsApiModalOpen(true)}
            onClearFeedback={() => {
              setRecalibrateError(null);
              setRecalibrateSuccess(null);
            }}
            onSelectCandidate={handleSelectCandidateFromRanking}
          />

          {/* 权重滑块面板与自定义维度管理 */}
          <WeightSliders
            dimensions={dimensions}
            weights={weights}
            onWeightChange={updateDimensionWeight}
            onResetWeights={handleResetWeights}
            onAddDimension={addCustomDimension}
            onRemoveDimension={removeCustomDimension}
          />

          {/* 候选项与评分矩阵区 */}
          <section aria-label="候选项与评分矩阵" className="space-y-3">
            <div className="rounded-2xl border border-border-subtle bg-surface-card p-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-ink-primary">候选项与评分矩阵</h2>
                  <p className="text-[11px] text-ink-muted">
                    展开卡片查看参数依据，微调分数将自动锁定
                  </p>
                </div>
                <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary tabular-nums">
                  共 {candidates.length} 项
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsExtractModalOpen(true)}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-brand-indigo px-3 py-2.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-brand-indigo-dark active:scale-[0.98]"
                >
                  <Sparkles className="h-4 w-4 text-brand-cyan" aria-hidden="true" />
                  <span>粘贴文本 AI 解析</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setManualFormError(null);
                    setIsManualFormOpen((prev) => !prev);
                  }}
                  aria-expanded={isManualFormOpen}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-brand-indigo/30 bg-brand-indigo-soft/55 px-3 py-2.5 text-xs font-semibold text-brand-indigo transition-all hover:bg-brand-indigo-soft active:scale-[0.98]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>手动新建候选项</span>
                </button>
              </div>

              {isManualFormOpen && (
                <form
                  onSubmit={handleManualCreateSubmit}
                  className="mt-3 space-y-2.5 rounded-xl border border-brand-indigo/25 bg-brand-indigo-soft/30 p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-brand-indigo">手动新建候选项</span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsManualFormOpen(false);
                        setManualFormError(null);
                      }}
                      aria-label="关闭手动新建表单"
                      className="flex h-6 w-6 items-center justify-center rounded-md text-ink-muted hover:bg-white hover:text-ink-primary"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div>
                    <label
                      htmlFor="manual-candidate-name"
                      className="block text-[11px] font-medium text-ink-secondary"
                    >
                      候选项名称
                    </label>
                    <input
                      id="manual-candidate-name"
                      type="text"
                      maxLength={32}
                      value={manualName}
                      onChange={(event) => {
                        setManualName(event.target.value);
                        if (manualFormError) setManualFormError(null);
                      }}
                      placeholder="例如：星耀轻薄本 14 / 东湖地铁两居"
                      className="mt-1 w-full rounded-lg border border-border-strong bg-white px-3 py-2 text-xs text-ink-primary placeholder:text-ink-muted focus:border-brand-indigo focus:outline-none focus:ring-2 focus:ring-brand-indigo/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="manual-candidate-note"
                      className="block text-[11px] font-medium text-ink-secondary"
                    >
                      备注或关键参数（选填）
                    </label>
                    <textarea
                      id="manual-candidate-note"
                      rows={2}
                      value={manualNote}
                      onChange={(event) => setManualNote(event.target.value)}
                      placeholder="记录价格、配置、优缺点等参考信息"
                      className="mt-1 w-full resize-none rounded-lg border border-border-subtle bg-white px-3 py-2 text-xs text-ink-primary placeholder:text-ink-muted focus:border-brand-indigo focus:outline-none focus:ring-2 focus:ring-brand-indigo/20"
                    />
                  </div>

                  {manualFormError && (
                    <p className="text-[11px] font-medium text-rose-600">{manualFormError}</p>
                  )}

                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsManualFormOpen(false);
                        setManualFormError(null);
                      }}
                      className="min-h-9 flex-1 rounded-lg border border-border-subtle bg-white px-3 py-1.5 text-xs font-medium text-ink-secondary hover:bg-surface-subtle"
                    >
                      取消
                    </button>
                    <button
                      type="submit"
                      className="min-h-9 flex-1 rounded-lg bg-brand-indigo px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-indigo-dark"
                    >
                      创建并评分
                    </button>
                  </div>
                </form>
              )}
            </div>

            {candidates.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border-strong bg-surface-card px-4 py-8 text-center">
                <p className="text-xs font-semibold text-ink-primary">还没有对比候选项</p>
                <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
                  点击上方“粘贴文本 AI 解析”快速导入，或点击“手动新建候选项”开始打分。
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {candidates.map((candidate, index) => {
                  const ranking = rankingById[candidate.id];
                  const isExpanded = expandedCandidateId === candidate.id;
                  return (
                    <CandidateCard
                      key={candidate.id}
                      candidate={candidate}
                      paletteIndex={index}
                      rank={ranking?.rank ?? index + 1}
                      totalScore={ranking?.score ?? 0}
                      dimensions={dimensions}
                      weights={weights}
                      isExpanded={isExpanded}
                      isHiddenOnRadar={hiddenSet.has(candidate.id)}
                      onToggleExpand={() =>
                        setExpandedCandidateId((prev) =>
                          prev === candidate.id ? null : candidate.id,
                        )
                      }
                      onToggleRadarVisibility={() => toggleCandidateRadarVisibility(candidate.id)}
                      onScoreChange={(dimensionId, score) =>
                        updateCandidateDimensionScore(candidate.id, dimensionId, score)
                      }
                      onToggleLock={(dimensionId) =>
                        toggleCandidateDimensionLock(candidate.id, dimensionId)
                      }
                      onDelete={() => removeCandidate(candidate.id)}
                    />
                  );
                })}
              </div>
            )}
          </section>
        </main>
      </div>

      {/* AI 文本抽取弹窗 */}
      <ExtractModal
        isOpen={isExtractModalOpen}
        sceneName={sceneName}
        dimensions={dimensions}
        apiConfig={apiConfig}
        onClose={() => setIsExtractModalOpen(false)}
        onOpenApiSettings={() => {
          setIsExtractModalOpen(false);
          setIsApiModalOpen(true);
        }}
        onConfirmAdd={handleAddFromExtract}
      />

      {/* API 配置弹窗 */}
      <ApiSettingsModal
        isOpen={isApiModalOpen}
        initialConfig={apiConfig}
        onClose={() => setIsApiModalOpen(false)}
        onConfigChange={(nextConfig) => setApiConfig(nextConfig)}
      />
    </div>
  );
}

export default App;

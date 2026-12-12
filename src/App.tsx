import { RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import { RadarChart } from './components/RadarChart';
import { DEFAULT_TEMPLATES, findTemplateById } from './data/defaultTemplates';
import { normalizeWeights, rankCandidates } from './domain/scoring';
import { useDecisionStore } from './store/useDecisionStore';

export function App() {
  const selectedTemplateId = useDecisionStore((state) => state.selectedTemplateId);
  const dimensions = useDecisionStore((state) => state.dimensions);
  const candidates = useDecisionStore((state) => state.candidates);
  const hiddenCandidateIds = useDecisionStore((state) => state.hiddenCandidateIds);
  const selectTemplate = useDecisionStore((state) => state.selectTemplate);
  const updateDimensionWeight = useDecisionStore((state) => state.updateDimensionWeight);
  const toggleCandidateRadarVisibility = useDecisionStore(
    (state) => state.toggleCandidateRadarVisibility,
  );
  const resetToTemplateDefaults = useDecisionStore(
    (state) => state.resetToTemplateDefaults,
  );

  const currentTemplate = findTemplateById(selectedTemplateId);
  const weights = normalizeWeights(dimensions);
  const rankings = rankCandidates(candidates, weights);
  const visibleCandidateCount = Math.max(0, candidates.length - hiddenCandidateIds.length);
  const totalWeight = dimensions.reduce((sum, dimension) => sum + dimension.weight, 0);

  return (
    <div className="min-h-screen bg-surface-canvas text-ink-primary">
      <header className="bg-brand-indigo text-white shadow-sm">
        <div className="mx-auto flex max-w-md items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
              <Sparkles className="h-5 w-5 text-brand-cyan" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight">Opta</h1>
              <p className="text-xs text-white/80">多维决策雷达对比</p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetToTemplateDefaults}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/12 px-2.5 py-1.5 text-xs font-medium text-white ring-1 ring-white/20 transition-colors hover:bg-white/20"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            重置默认
          </button>
        </div>
      </header>

      <main className="mx-auto flex max-w-md flex-col gap-4 px-4 py-4">
        <section className="rounded-2xl border border-border-subtle bg-surface-card p-3.5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-brand-blue">决策模板切换</h2>
            <span className="text-[11px] text-ink-muted">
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
                  onClick={() => selectTemplate(template.id)}
                  className={`rounded-xl border px-3 py-2 text-left text-xs font-medium transition-all ${
                    isSelected
                      ? 'border-brand-indigo bg-brand-indigo text-white shadow-xs'
                      : 'border-border-subtle bg-surface-subtle/60 text-ink-primary hover:border-brand-indigo/35 hover:bg-brand-indigo-soft/60'
                  }`}
                >
                  <span className="block truncate">{template.name}</span>
                </button>
              );
            })}
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-ink-secondary">
            {currentTemplate?.description ?? '已从本地状态加载当前模板配置。'}
          </p>
        </section>

        <section className="rounded-2xl border border-border-subtle bg-surface-card p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink-primary">多维能力雷达图</h2>
              <p className="text-[11px] text-ink-muted">
                点击顶点或轴线查看得分明细，点击图例切换显隐
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-brand-mint-soft px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 tabular-nums">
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

        <section className="rounded-2xl border border-border-subtle bg-surface-card p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
              <SlidersHorizontal className="h-4 w-4 text-brand-indigo" aria-hidden="true" />
              维度权重调节
            </h2>
            <span className="text-xs text-ink-muted tabular-nums">权重和 {totalWeight}</span>
          </div>
          {totalWeight === 0 && (
            <p className="mt-1.5 text-xs text-ink-secondary">
              权重全为零，按各维度均分计算。
            </p>
          )}
          <ul className="mt-3 space-y-2.5">
            {dimensions.map((dimension, index) => (
              <li key={dimension.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-ink-primary">{dimension.name}</span>
                  <span className="font-medium text-brand-indigo tabular-nums">
                    {dimension.weight} / 10 · {weights[index]?.percentage ?? 0}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label={dimension.name}
                  min={0}
                  max={10}
                  value={dimension.weight}
                  onChange={(event) =>
                    updateDimensionWeight(dimension.id, event.target.valueAsNumber)
                  }
                  className="block h-6 w-full cursor-pointer accent-brand-indigo"
                />
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-border-subtle bg-surface-card p-4 shadow-xs">
          <h2 className="text-sm font-semibold text-ink-primary">综合排名</h2>
          <ol className="mt-2 divide-y divide-border-subtle" aria-live="polite">
            {rankings.map(({ candidate, rank, score, gapToFirst }) => (
              <li key={candidate.id} className="py-2 text-sm">
                <details>
                  <summary className="cursor-pointer">
                    <span className="float-right ml-2 font-semibold text-brand-indigo tabular-nums">
                      {score.toFixed(1)} 分
                    </span>
                    第 {rank} 名 · {candidate.name}
                    {gapToFirst > 0 && (
                      <span className="block text-right text-xs text-ink-secondary tabular-nums">
                        距第一名 {gapToFirst.toFixed(1)} 分
                      </span>
                    )}
                  </summary>
                  <p className="my-2 text-xs text-ink-secondary">{candidate.rawText}</p>
                  {dimensions.map(({ id, name }) => (
                    <p key={id} className="mt-1 text-xs">
                      {name} {candidate.scores[id]?.score ?? 0} 分 ·{' '}
                      {candidate.scores[id]?.reason ?? '暂无评分'}
                    </p>
                  ))}
                </details>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </div>
  );
}

export default App;

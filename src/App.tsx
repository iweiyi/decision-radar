import { Eye, Layers, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import { DEFAULT_TEMPLATES, findTemplateById } from './data/defaultTemplates';
import { normalizeWeights, rankCandidates } from './domain/scoring';
import { DECISION_STORAGE_KEY, useDecisionStore } from './store/useDecisionStore';

export function App() {
  const selectedTemplateId = useDecisionStore((state) => state.selectedTemplateId);
  const dimensions = useDecisionStore((state) => state.dimensions);
  const candidates = useDecisionStore((state) => state.candidates);
  const hiddenCandidateIds = useDecisionStore((state) => state.hiddenCandidateIds);
  const selectTemplate = useDecisionStore((state) => state.selectTemplate);
  const updateDimensionWeight = useDecisionStore((state) => state.updateDimensionWeight);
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
        <div className="mx-auto flex max-w-md items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
              <Sparkles className="h-5 w-5 text-brand-cyan" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight">Opta</h1>
              <p className="text-xs text-white/80">移动端多维决策对比骨架</p>
            </div>
          </div>
          <span className="rounded-full bg-brand-blue px-2.5 py-1 text-xs font-medium text-white">
            MVP Skeleton
          </span>
        </div>
      </header>

      <main className="mx-auto flex max-w-md flex-col gap-4 px-4 py-5">
        <section className="rounded-2xl border border-border-subtle bg-surface-card p-4 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div>
              <label htmlFor="template" className="text-xs font-medium text-brand-blue">当前模板</label>
              <select
                id="template"
                className="block w-full text-base font-semibold"
                value={selectedTemplateId}
                onChange={(event) => {
                  if (window.confirm('切换模板会替换当前候选项和权重，确定切换吗？')) {
                    selectTemplate(event.target.value);
                  }
                }}
              >
                {!currentTemplate && <option value={selectedTemplateId}>{selectedTemplateId}</option>}
                {DEFAULT_TEMPLATES.map(template => (
                  <option key={template.id} value={template.id}>{template.name}</option>
                ))}
              </select>
              <p className="mt-1 text-xs text-ink-secondary">
                {currentTemplate?.description ?? '已从本地状态加载当前模板配置。'}
              </p>
            </div>
            <button
              type="button"
              onClick={resetToTemplateDefaults}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border-subtle bg-surface-subtle px-2.5 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:border-brand-indigo/30 hover:text-brand-indigo"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              重置默认
            </button>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-brand-indigo-soft p-3">
              <div className="flex items-center gap-1 text-xs text-brand-indigo">
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                维度数
              </div>
              <p className="mt-1 text-xl font-semibold text-brand-indigo">
                {dimensions.length}
              </p>
              <p className="text-[11px] text-ink-secondary">权重和 {totalWeight}</p>
            </div>

            <div className="rounded-xl bg-brand-blue-soft p-3">
              <div className="flex items-center gap-1 text-xs text-brand-blue">
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                候选项
              </div>
              <p className="mt-1 text-xl font-semibold text-brand-blue">
                {candidates.length}
              </p>
              <p className="text-[11px] text-ink-secondary">参与对比</p>
            </div>

            <div className="rounded-xl bg-brand-mint-soft p-3">
              <div className="flex items-center gap-1 text-xs text-emerald-700">
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                雷达显示
              </div>
              <p className="mt-1 text-xl font-semibold text-emerald-700">
                {visibleCandidateCount}/{candidates.length}
              </p>
              <p className="text-[11px] text-ink-secondary">
                隐藏 {hiddenCandidateIds.length} 项
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-border-subtle bg-surface-card p-4 shadow-xs">
          <h3 className="text-sm font-semibold">综合排名</h3>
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
                      <span className="block text-right text-xs text-ink-secondary">
                        距第一名 {gapToFirst.toFixed(1)} 分
                      </span>
                    )}
                  </summary>
                  <p className="my-2 text-xs text-ink-secondary">{candidate.rawText}</p>
                  {dimensions.map(({ id, name }) => (
                    <p key={id} className="mt-1 text-xs">
                      {name} {candidate.scores[id]?.score ?? 0} 分 · {candidate.scores[id]?.reason ?? '暂无评分'}
                    </p>
                  ))}
                </details>
              </li>
            ))}
          </ol>
        </section>

        <section className="rounded-2xl border border-border-subtle bg-surface-card p-4 shadow-xs">
          <h3 className="text-sm font-semibold">当前维度与权重</h3>
          {totalWeight === 0 && <p className="text-xs text-ink-secondary">权重全为零，按各维度均分计算。</p>}
          <ul className="mt-3 space-y-2.5">
            {dimensions.map((dimension, index) => (
              <li key={dimension.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-ink-primary">{dimension.name}</span>
                  <span className="font-medium text-brand-indigo">
                    {dimension.weight} / 10 · {weights[index]?.percentage}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label={dimension.name}
                  min={0}
                  max={10}
                  value={dimension.weight}
                  onChange={(event) => updateDimensionWeight(dimension.id, event.target.valueAsNumber)}
                  className="block h-6 w-full cursor-pointer accent-brand-indigo"
                />
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-border-subtle bg-surface-card p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink-primary">工程与品牌状态</h3>
            <span className="text-[11px] text-ink-muted">{DECISION_STORAGE_KEY}</span>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-indigo-soft px-2.5 py-1 text-[11px] font-medium text-brand-indigo">
              <span className="h-2 w-2 rounded-full bg-brand-indigo" />
              #2B32B2
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-blue-soft px-2.5 py-1 text-[11px] font-medium text-brand-blue">
              <span className="h-2 w-2 rounded-full bg-brand-blue" />
              #2563EB
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-cyan-soft px-2.5 py-1 text-[11px] font-medium text-cyan-700">
              <span className="h-2 w-2 rounded-full bg-brand-cyan" />
              #22D3EE
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-mint-soft px-2.5 py-1 text-[11px] font-medium text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-brand-mint" />
              #34D399
            </span>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;

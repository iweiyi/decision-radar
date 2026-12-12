import { Eye, Layers, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import { findTemplateById } from './data/defaultTemplates';
import { DECISION_STORAGE_KEY, useDecisionStore } from './store/useDecisionStore';

export function App() {
  const selectedTemplateId = useDecisionStore((state) => state.selectedTemplateId);
  const dimensions = useDecisionStore((state) => state.dimensions);
  const candidates = useDecisionStore((state) => state.candidates);
  const hiddenCandidateIds = useDecisionStore((state) => state.hiddenCandidateIds);
  const resetToTemplateDefaults = useDecisionStore(
    (state) => state.resetToTemplateDefaults,
  );

  const currentTemplate = findTemplateById(selectedTemplateId);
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
              <p className="text-xs font-medium text-brand-blue">当前模板</p>
              <h2 className="mt-0.5 text-base font-semibold text-ink-primary">
                {currentTemplate?.name ?? selectedTemplateId}
              </h2>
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
          <h3 className="text-sm font-semibold text-ink-primary">当前维度与权重</h3>
          <ul className="mt-3 space-y-2.5">
            {dimensions.map((dimension) => (
              <li key={dimension.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-ink-primary">{dimension.name}</span>
                  <span className="font-medium text-brand-indigo">
                    {dimension.weight} / 10
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-brand-indigo via-brand-blue to-brand-cyan"
                    style={{ width: `${dimension.weight * 10}%` }}
                  />
                </div>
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

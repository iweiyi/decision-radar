import { Plus, RotateCcw, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { useState, type CSSProperties, type FormEvent } from 'react';
import {
  DIMENSION_MAX_COUNT,
  DIMENSION_MIN_COUNT,
  DIMENSION_WEIGHT_MAX,
  DIMENSION_WEIGHT_MIN,
  type CreateDimensionInput,
  type Dimension,
  type NormalizedWeight,
} from '../types/decision';

export interface WeightSlidersProps {
  dimensions: readonly Dimension[];
  weights: readonly NormalizedWeight[];
  onWeightChange: (dimensionId: string, weight: number) => void;
  onResetWeights: () => void;
  onAddDimension: (input: CreateDimensionInput) => Dimension | null;
  onRemoveDimension: (dimensionId: string) => boolean;
}

export function WeightSliders({
  dimensions,
  weights,
  onWeightChange,
  onResetWeights,
  onAddDimension,
  onRemoveDimension,
}: WeightSlidersProps) {
  const [isAddFormOpen, setIsAddFormOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newWeight, setNewWeight] = useState(5);
  const [formError, setFormError] = useState<string | null>(null);

  const totalWeight = dimensions.reduce((sum, dimension) => sum + dimension.weight, 0);
  const canAddDimension = dimensions.length < DIMENSION_MAX_COUNT;
  const canRemoveDimension = dimensions.length > DIMENSION_MIN_COUNT;

  const handleSubmitDimension = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = newName.trim();
    if (!trimmedName) {
      setFormError('请输入维度名称。');
      return;
    }
    if (dimensions.some((item) => item.name.trim() === trimmedName)) {
      setFormError('已存在同名维度，请换一个名称。');
      return;
    }
    const added = onAddDimension({
      name: trimmedName,
      description: newDescription.trim() || undefined,
      weight: newWeight,
    });
    if (!added) {
      setFormError(`最多支持 ${DIMENSION_MAX_COUNT} 个对比维度。`);
      return;
    }
    setNewName('');
    setNewDescription('');
    setNewWeight(5);
    setFormError(null);
    setIsAddFormOpen(false);
  };

  return (
    <section
      aria-label="维度权重调节"
      className="rounded-2xl border border-border-subtle bg-surface-card p-4 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-blue-soft text-brand-blue">
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-ink-primary">维度权重滑块</h2>
            <p className="text-[11px] text-ink-muted tabular-nums">
              {dimensions.length} / {DIMENSION_MAX_COUNT} 维度 · 权重总和 {totalWeight}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onResetWeights}
          className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border-subtle bg-surface-subtle/70 px-2.5 py-1 text-xs font-medium text-ink-secondary transition-colors hover:border-brand-indigo/30 hover:bg-brand-indigo-soft/60 hover:text-brand-indigo active:scale-95"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          重置权重
        </button>
      </div>

      {totalWeight === 0 && (
        <p className="mt-2.5 rounded-xl bg-brand-cyan-soft px-3 py-2 text-xs text-sky-900">
          当前全部权重为 0，系统按各维度均分计算综合排名。
        </p>
      )}

      <ul className="mt-3.5 space-y-3">
        {dimensions.map((dimension, index) => {
          const percentage = weights[index]?.percentage ?? 0;
          const progressPercent = (dimension.weight / DIMENSION_WEIGHT_MAX) * 100;
          const sliderStyle = {
            '--slider-progress': `${progressPercent}%`,
          } as CSSProperties;

          return (
            <li
              key={dimension.id}
              className="rounded-xl border border-border-subtle/80 bg-surface-canvas/60 px-3 py-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-semibold text-ink-primary">
                      {dimension.name}
                    </span>
                    <span className="shrink-0 rounded-full bg-brand-indigo-soft px-1.5 py-0.5 text-[10px] font-semibold text-brand-indigo tabular-nums">
                      {percentage}%
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-xs font-semibold text-ink-secondary tabular-nums">
                    {dimension.weight}
                    <span className="font-normal text-ink-muted"> / 10</span>
                  </span>
                  <button
                    type="button"
                    disabled={!canRemoveDimension}
                    onClick={() => onRemoveDimension(dimension.id)}
                    aria-label={
                      canRemoveDimension
                        ? `删除维度 ${dimension.name}`
                        : `至少保留 ${DIMENSION_MIN_COUNT} 个维度`
                    }
                    title={
                      canRemoveDimension
                        ? `删除维度 ${dimension.name}`
                        : `至少保留 ${DIMENSION_MIN_COUNT} 个维度`
                    }
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-ink-muted"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="mt-1.5 flex items-center gap-2">
                <input
                  type="range"
                  aria-label={`${dimension.name}权重`}
                  min={DIMENSION_WEIGHT_MIN}
                  max={DIMENSION_WEIGHT_MAX}
                  step={1}
                  value={dimension.weight}
                  style={sliderStyle}
                  onChange={(event) =>
                    onWeightChange(dimension.id, event.target.valueAsNumber)
                  }
                  className="opta-slider h-7 w-full cursor-pointer"
                />
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-3.5 border-t border-border-subtle pt-3">
        {!canAddDimension ? (
          <p className="text-center text-[11px] text-ink-muted">
            已达 {DIMENSION_MAX_COUNT} 个维度上限，删除任一维度后可继续新增。
          </p>
        ) : !isAddFormOpen ? (
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setIsAddFormOpen(true);
            }}
            className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-brand-indigo/35 bg-brand-indigo-soft/40 px-3 py-2 text-xs font-semibold text-brand-indigo transition-colors hover:bg-brand-indigo-soft active:scale-[0.99]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            新增自定义维度（还可加 {DIMENSION_MAX_COUNT - dimensions.length} 个）
          </button>
        ) : (
          <form
            onSubmit={handleSubmitDimension}
            className="space-y-2.5 rounded-xl border border-brand-indigo/25 bg-brand-indigo-soft/35 p-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-brand-indigo">新增评估维度</span>
              <button
                type="button"
                onClick={() => {
                  setIsAddFormOpen(false);
                  setFormError(null);
                }}
                aria-label="取消新增维度"
                className="flex h-6 w-6 items-center justify-center rounded-md text-ink-muted hover:bg-white hover:text-ink-primary"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div>
              <label htmlFor="new-dimension-name" className="block text-[11px] font-medium text-ink-secondary">
                维度名称
              </label>
              <input
                id="new-dimension-name"
                type="text"
                maxLength={14}
                value={newName}
                onChange={(event) => {
                  setNewName(event.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="例如：散热静音、周边学区、团建氛围"
                className="mt-1 w-full rounded-lg border border-border-strong bg-white px-3 py-2 text-xs text-ink-primary placeholder:text-ink-muted focus:border-brand-indigo focus:outline-none focus:ring-2 focus:ring-brand-indigo/20"
              />
            </div>

            <div>
              <label
                htmlFor="new-dimension-desc"
                className="block text-[11px] font-medium text-ink-secondary"
              >
                维度说明（选填）
              </label>
              <input
                id="new-dimension-desc"
                type="text"
                maxLength={40}
                value={newDescription}
                onChange={(event) => setNewDescription(event.target.value)}
                placeholder="用于提示 AI 抽取和打分的关注重点"
                className="mt-1 w-full rounded-lg border border-border-subtle bg-white px-3 py-2 text-xs text-ink-primary placeholder:text-ink-muted focus:border-brand-indigo focus:outline-none focus:ring-2 focus:ring-brand-indigo/20"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="new-dimension-weight" className="font-medium text-ink-secondary">
                  初始权重
                </label>
                <span className="font-semibold text-brand-indigo tabular-nums">
                  {newWeight} / 10
                </span>
              </div>
              <input
                id="new-dimension-weight"
                type="range"
                min={DIMENSION_WEIGHT_MIN}
                max={DIMENSION_WEIGHT_MAX}
                step={1}
                value={newWeight}
                style={{ '--slider-progress': `${newWeight * 10}%` } as CSSProperties}
                onChange={(event) => setNewWeight(event.target.valueAsNumber)}
                className="opta-slider mt-1 h-7 w-full cursor-pointer"
              />
            </div>

            {formError && <p className="text-[11px] font-medium text-rose-600">{formError}</p>}

            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  setIsAddFormOpen(false);
                  setFormError(null);
                }}
                className="min-h-9 flex-1 rounded-lg border border-border-subtle bg-white px-3 py-1.5 text-xs font-medium text-ink-secondary hover:bg-surface-subtle"
              >
                取消
              </button>
              <button
                type="submit"
                className="min-h-9 flex-1 rounded-lg bg-brand-indigo px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-indigo-dark"
              >
                确认添加
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

export default WeightSliders;

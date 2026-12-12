import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Tag,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useEffect, useState, type CSSProperties } from 'react';
import { clampScore } from '../domain/decisionHelpers';
import { getCandidatePalette } from '../domain/radarGeometry';
import {
  DIMENSION_SCORE_MAX,
  DIMENSION_SCORE_MIN,
  type CandidateOption,
  type Dimension,
  type NormalizedWeight,
} from '../types/decision';

export interface CandidateCardProps {
  candidate: CandidateOption;
  paletteIndex: number;
  rank: number;
  totalScore: number;
  dimensions: readonly Dimension[];
  weights: readonly NormalizedWeight[];
  isExpanded: boolean;
  isHiddenOnRadar: boolean;
  onToggleExpand: () => void;
  onToggleRadarVisibility: () => void;
  onScoreChange: (dimensionId: string, score: number) => void;
  onToggleLock: (dimensionId: string) => void;
  onDelete: () => void;
}

interface DimensionScoreRowProps {
  candidateId: string;
  candidateName: string;
  dimension: Dimension;
  percentage: number;
  score: number;
  reason: string;
  isManualLocked: boolean;
  onScoreChange: (score: number) => void;
  onToggleLock: () => void;
}

function DimensionScoreRow({
  candidateId,
  candidateName,
  dimension,
  percentage,
  score,
  reason,
  isManualLocked,
  onScoreChange,
  onToggleLock,
}: DimensionScoreRowProps) {
  const [inputValue, setInputValue] = useState<string>(String(score));
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (!isEditing) {
      setInputValue(String(score));
    }
  }, [score, isEditing]);

  const sliderStyle = {
    '--slider-progress': `${clampScore(score)}%`,
  } as CSSProperties;

  const commitDraftScore = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      setInputValue(String(score));
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      setInputValue(String(score));
      return;
    }
    const clamped = Math.round(clampScore(parsed));
    setInputValue(String(clamped));
    if (clamped !== score || !isManualLocked) {
      onScoreChange(clamped);
    }
  };

  const scoreInputId = `score-${candidateId}-${dimension.id}`;

  return (
    <div
      className={`rounded-xl border px-3 py-2.5 transition-colors ${
        isManualLocked
          ? 'border-brand-indigo/30 bg-brand-indigo-soft/35'
          : 'border-border-subtle/90 bg-surface-canvas/70'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <label
            htmlFor={scoreInputId}
            className="truncate text-xs font-semibold text-ink-primary"
          >
            {dimension.name}
          </label>
          <span className="shrink-0 rounded-full bg-surface-subtle px-1.5 py-0.5 text-[10px] font-medium text-ink-muted tabular-nums">
            权重 {percentage}%
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleLock}
            aria-pressed={isManualLocked}
            aria-label={
              isManualLocked
                ? `解锁 ${candidateName} 的 ${dimension.name} 评分`
                : `锁定 ${candidateName} 的 ${dimension.name} 评分`
            }
            title={
              isManualLocked
                ? '已手动锁定（AI 重校准时保留此分），点击解锁'
                : '未锁定，点击锁定'
            }
            className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium transition-colors active:scale-95 ${
              isManualLocked
                ? 'border-brand-indigo/30 bg-brand-indigo text-white shadow-2xs'
                : 'border-border-subtle bg-white text-ink-muted hover:border-brand-indigo/30 hover:text-brand-indigo'
            }`}
          >
            {isManualLocked ? (
              <>
                <Lock className="h-3 w-3" aria-hidden="true" />
                <span>已锁</span>
              </>
            ) : (
              <Unlock className="h-3 w-3" aria-hidden="true" />
            )}
          </button>

          <div className="flex items-center rounded-lg border border-border-strong bg-white px-1.5 py-0.5 focus-within:border-brand-indigo focus-within:ring-2 focus-within:ring-brand-indigo/20">
            <input
              id={scoreInputId}
              type="number"
              inputMode="numeric"
              min={DIMENSION_SCORE_MIN}
              max={DIMENSION_SCORE_MAX}
              step={1}
              value={inputValue}
              aria-label={`${candidateName} ${dimension.name} 分数输入`}
              onFocus={() => setIsEditing(true)}
              onBlur={() => {
                setIsEditing(false);
                commitDraftScore(inputValue);
              }}
              onChange={(event) => {
                const nextRaw = event.target.value;
                setInputValue(nextRaw);
                const parsed = Number(nextRaw);
                if (nextRaw.trim() !== '' && Number.isFinite(parsed)) {
                  onScoreChange(Math.round(clampScore(parsed)));
                }
              }}
              className="w-10 bg-transparent text-right text-xs font-bold text-ink-primary tabular-nums focus:outline-none"
            />
            <span className="ml-0.5 text-[10px] text-ink-muted">分</span>
          </div>
        </div>
      </div>

      <div className="mt-1.5">
        <input
          type="range"
          min={DIMENSION_SCORE_MIN}
          max={DIMENSION_SCORE_MAX}
          step={1}
          value={Math.round(clampScore(score))}
          style={sliderStyle}
          aria-label={`${candidateName} ${dimension.name} 分数滑块`}
          onChange={(event) => onScoreChange(event.target.valueAsNumber)}
          className="opta-slider h-7 w-full cursor-pointer"
        />
      </div>

      <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">
        {reason || '暂无打分依据'}
      </p>
    </div>
  );
}

export function CandidateCard({
  candidate,
  paletteIndex,
  rank,
  totalScore,
  dimensions,
  weights,
  isExpanded,
  isHiddenOnRadar,
  onToggleExpand,
  onToggleRadarVisibility,
  onScoreChange,
  onToggleLock,
  onDelete,
}: CandidateCardProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [showRawText, setShowRawText] = useState(false);

  const palette = getCandidatePalette(paletteIndex);
  const lockedCount = dimensions.filter(
    (dimension) => candidate.scores[dimension.id]?.isManualLocked,
  ).length;

  return (
    <article
      id={`candidate-card-${candidate.id}`}
      className="overflow-hidden rounded-2xl border border-border-subtle bg-surface-card shadow-xs transition-shadow"
    >
      <div className="flex items-center gap-2 px-3.5 py-3">
        <button
          type="button"
          onClick={onToggleExpand}
          aria-expanded={isExpanded}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold tabular-nums"
            style={{
              backgroundColor: palette.badgeBg,
              color: palette.badgeText,
              border: `1px solid ${palette.stroke}28`,
            }}
          >
            #{rank}
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: palette.point }}
                aria-hidden="true"
              />
              <h3 className="truncate text-sm font-semibold text-ink-primary">
                {candidate.name}
              </h3>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-ink-muted">
              <span className="font-semibold text-brand-indigo tabular-nums">
                {totalScore.toFixed(1)} 分
              </span>
              {candidate.extractedSpecs.length > 0 && (
                <span>{candidate.extractedSpecs.length} 项参数</span>
              )}
              {lockedCount > 0 && (
                <span className="inline-flex items-center gap-0.5 font-medium text-brand-indigo">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  {lockedCount} 项已锁
                </span>
              )}
            </div>
          </div>

          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted">
            {isExpanded ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-1 border-l border-border-subtle pl-2">
          <button
            type="button"
            onClick={onToggleRadarVisibility}
            aria-label={
              isHiddenOnRadar
                ? `在雷达图中显示 ${candidate.name}`
                : `在雷达图中隐藏 ${candidate.name}`
            }
            title={isHiddenOnRadar ? '当前在雷达图中已隐藏，点击显示' : '在雷达图中隐藏'}
            className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
              isHiddenOnRadar
                ? 'bg-surface-subtle text-ink-muted'
                : 'text-ink-secondary hover:bg-surface-subtle hover:text-brand-indigo'
            }`}
          >
            {isHiddenOnRadar ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          {confirmingDelete ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onDelete}
                className="rounded-lg bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
              >
                确认
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                className="rounded-lg bg-surface-subtle px-2 py-1 text-[11px] font-medium text-ink-secondary hover:bg-border-subtle"
              >
                取消
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              aria-label={`删除候选项 ${candidate.name}`}
              title="删除候选项"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-rose-50 hover:text-rose-600"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {isExpanded && (
        <div className="border-t border-border-subtle bg-surface-card px-3.5 pb-3.5 pt-3">
          {candidate.extractedSpecs.length > 0 && (
            <div className="mb-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-secondary">
                <Tag className="h-3.5 w-3.5 text-brand-blue" aria-hidden="true" />
                <span>提取的客观参数</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {candidate.extractedSpecs.map((spec, idx) => (
                  <span
                    key={`${spec.name}-${idx}`}
                    className="inline-flex max-w-full items-baseline gap-1 rounded-lg border border-border-subtle bg-surface-subtle/80 px-2 py-1 text-[11px]"
                  >
                    <span className="shrink-0 font-medium text-ink-muted">{spec.name}</span>
                    <span className="truncate font-semibold text-ink-primary">{spec.value}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {candidate.rawText.trim() && (
            <div className="mb-3">
              <button
                type="button"
                onClick={() => setShowRawText((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-blue hover:underline"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                {showRawText ? '收起原始描述文本' : '查看原始描述文本'}
              </button>
              {showRawText && (
                <p className="mt-1.5 rounded-xl border border-border-subtle bg-surface-subtle/70 p-2.5 text-[11px] leading-relaxed text-ink-secondary">
                  {candidate.rawText}
                </p>
              )}
            </div>
          )}

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-ink-secondary">各维度评分与依据</span>
              <span className="text-ink-muted">改分自动锁定</span>
            </div>

            {dimensions.map((dimension, index) => {
              const detail = candidate.scores[dimension.id];
              return (
                <DimensionScoreRow
                  key={dimension.id}
                  candidateId={candidate.id}
                  candidateName={candidate.name}
                  dimension={dimension}
                  percentage={weights[index]?.percentage ?? 0}
                  score={detail?.score ?? 50}
                  reason={detail?.reason ?? '暂无评分依据'}
                  isManualLocked={Boolean(detail?.isManualLocked)}
                  onScoreChange={(nextScore) => onScoreChange(dimension.id, nextScore)}
                  onToggleLock={() => onToggleLock(dimension.id)}
                />
              );
            })}
          </div>
        </div>
      )}
    </article>
  );
}

export default CandidateCard;

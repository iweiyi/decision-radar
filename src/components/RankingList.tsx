import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  Settings2,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { getCandidatePalette } from '../domain/radarGeometry';
import type { CandidateRanking } from '../types/decision';

export interface RankingListProps {
  rankings: readonly CandidateRanking[];
  candidatePaletteIndexById: Readonly<Record<string, number>>;
  lockedScoreCount: number;
  canRecalibrate: boolean;
  isApiConfigured: boolean;
  isRecalibrating: boolean;
  recalibrateError: string | null;
  recalibrateSuccess: string | null;
  onRecalibrate: () => void;
  onOpenApiSettings: () => void;
  onClearFeedback: () => void;
  onSelectCandidate?: (candidateId: string) => void;
}

export function RankingList({
  rankings,
  candidatePaletteIndexById,
  lockedScoreCount,
  canRecalibrate,
  isApiConfigured,
  isRecalibrating,
  recalibrateError,
  recalibrateSuccess,
  onRecalibrate,
  onOpenApiSettings,
  onClearFeedback,
  onSelectCandidate,
}: RankingListProps) {
  const firstRankCount = rankings.filter((item) => item.rank === 1).length;

  return (
    <section
      aria-label="综合实时排名"
      className="rounded-2xl border border-border-subtle bg-surface-card p-4 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-indigo-soft text-brand-indigo">
            <Trophy className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-ink-primary">综合实时排名</h2>
            <p className="text-[11px] text-ink-muted">按当前维度权重实时加权排序</p>
          </div>
        </div>
        <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary tabular-nums">
          {rankings.length} 项参与
        </span>
      </div>

      {rankings.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed border-border-strong bg-surface-subtle/60 px-4 py-6 text-center">
          <p className="text-xs font-medium text-ink-primary">暂无可排序的候选项</p>
          <p className="mt-1 text-[11px] text-ink-muted">
            在下方粘贴文本解析或手动新建候选项，即可生成实时加权排名。
          </p>
        </div>
      ) : (
        <ol className="mt-3 space-y-2" aria-live="polite">
          {rankings.map(({ candidate, rank, score, gapToFirst }) => {
            const paletteIndex = candidatePaletteIndexById[candidate.id] ?? 0;
            const palette = getCandidatePalette(paletteIndex);
            const isLeader = rank === 1;
            const barWidth = Math.max(4, Math.min(100, score));

            return (
              <li key={candidate.id}>
                <button
                  type="button"
                  onClick={() => onSelectCandidate?.(candidate.id)}
                  className={`group w-full rounded-xl border px-3 py-2.5 text-left transition-all active:scale-[0.99] ${
                    isLeader
                      ? 'border-brand-indigo/25 bg-brand-indigo-soft/45 hover:border-brand-indigo/40'
                      : 'border-border-subtle bg-surface-canvas/60 hover:border-border-strong hover:bg-surface-subtle/60'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold tabular-nums ${
                        rank === 1
                          ? 'bg-brand-indigo text-white shadow-2xs'
                          : rank === 2
                            ? 'bg-brand-blue-soft text-brand-blue'
                            : 'bg-surface-subtle text-ink-secondary'
                      }`}
                      aria-label={`第 ${rank} 名`}
                    >
                      {rank}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white"
                          style={{ backgroundColor: palette.point }}
                          aria-hidden="true"
                        />
                        <span className="truncate text-sm font-semibold text-ink-primary">
                          {candidate.name}
                        </span>
                      </div>

                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-border-subtle/80">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${barWidth}%`,
                            backgroundColor: isLeader ? '#2B32B2' : palette.point,
                          }}
                        />
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="flex items-baseline justify-end gap-0.5">
                        <span
                          className={`text-base font-bold tabular-nums ${
                            isLeader ? 'text-brand-indigo' : 'text-ink-primary'
                          }`}
                        >
                          {score.toFixed(1)}
                        </span>
                        <span className="text-[11px] font-medium text-ink-muted">分</span>
                      </div>
                      <p
                        className={`text-[11px] font-medium tabular-nums ${
                          isLeader ? 'text-emerald-700' : 'text-ink-secondary'
                        }`}
                      >
                        {isLeader
                          ? firstRankCount > 1
                            ? '并列第 1'
                            : '当前第 1'
                          : `落后 ${gapToFirst.toFixed(1)} 分`}
                      </p>
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {canRecalibrate && (
        <div className="mt-3.5 border-t border-border-subtle pt-3.5">
          <button
            type="button"
            disabled={isRecalibrating}
            onClick={onRecalibrate}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-indigo px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-brand-indigo-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-65"
          >
            {isRecalibrating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-brand-cyan" aria-hidden="true" />
                正在横向重校准评分...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-brand-cyan" aria-hidden="true" />
                一键 AI 横向重校准
              </>
            )}
          </button>

          <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-ink-muted">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-indigo/80" aria-hidden="true" />
            <span>
              {lockedScoreCount > 0
                ? `当前有 ${lockedScoreCount} 项已手动锁定的维度分值，重校准时将自动保留不被覆盖。`
                : '按同一尺度横向重评未锁定维度；已手动锁定的维度分值将被自动保留。'}
            </span>
          </p>

          {recalibrateError && (
            <div
              role="alert"
              className="mt-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                  <div className="space-y-1.5">
                    <p className="leading-relaxed">{recalibrateError}</p>
                    {!isApiConfigured ||
                    /密钥|401|404|地址|模型|网络/.test(recalibrateError) ? (
                      <button
                        type="button"
                        onClick={onOpenApiSettings}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-brand-indigo ring-1 ring-brand-indigo/20 transition-colors hover:bg-brand-indigo-soft"
                      >
                        <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                        前往 API 设置
                      </button>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClearFeedback}
                  aria-label="关闭错误提示"
                  className="rounded-md p-0.5 text-rose-500 transition-colors hover:bg-rose-100 hover:text-rose-700"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {recalibrateSuccess && (
            <div
              role="status"
              className="mt-2.5 flex items-start justify-between gap-2 rounded-xl border border-emerald-200 bg-brand-mint-soft px-3 py-2.5 text-xs text-emerald-800"
            >
              <div className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
                <p className="leading-relaxed">{recalibrateSuccess}</p>
              </div>
              <button
                type="button"
                onClick={onClearFeedback}
                aria-label="关闭成功提示"
                className="rounded-md p-0.5 text-emerald-600 transition-colors hover:bg-emerald-100 hover:text-emerald-800"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default RankingList;

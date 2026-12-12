import type {
  CandidateOption,
  CandidateRanking,
  Dimension,
  DimensionScore,
  NormalizedWeight,
} from '../types/decision';
import { clampScore, clampWeight } from './decisionHelpers';

export function normalizeWeights(dimensions: readonly Dimension[]): NormalizedWeight[] {
  if (!dimensions.length) return [];

  const weights = dimensions.map(dimension => clampWeight(dimension.weight));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const result = dimensions.map(({ id }, index) => {
    const ratio = total === 0 ? 1 / dimensions.length : weights[index]! / total;
    return { dimensionId: id, ratio, percentage: Math.floor(ratio * 100) };
  });

  // 最大余数法补足 100%，同余数时按模板顺序分配。
  const remaining = 100 - result.reduce((sum, item) => sum + item.percentage, 0);
  const remainder = (item: NormalizedWeight) => item.ratio * 100 - item.percentage;
  const priority = [...result].sort((a, b) => remainder(b) - remainder(a));
  for (const item of priority.slice(0, remaining)) item.percentage++;
  return result;
}

function roundToTenth(value: number): number {
  // 补偿加权累加在半分界点产生的浮点误差，例如 72.94999999999999。
  const tenths = value * 10;
  return Math.round(tenths + tenths * Number.EPSILON) / 10;
}

export function calculateCandidateScore(
  candidate: CandidateOption,
  weights: readonly NormalizedWeight[],
): number {
  const total = weights.reduce((sum, { dimensionId, ratio }) => {
    const score = clampScore(candidate.scores[dimensionId]?.score ?? 0);
    return sum + score * ratio;
  }, 0);
  return roundToTenth(clampScore(total));
}

export function rankCandidates(
  candidates: readonly CandidateOption[],
  weights: readonly NormalizedWeight[],
): CandidateRanking[] {
  const sorted = candidates
    .map(candidate => ({ candidate, score: calculateCandidateScore(candidate, weights) }))
    .sort((a, b) => b.score - a.score);

  const firstScore = sorted[0]?.score ?? 0;
  let rank = 0;
  return sorted.map(({ candidate, score }, index) => {
    if (score !== sorted[index - 1]?.score) rank = index + 1;
    return { candidate, score, rank, gapToFirst: roundToTenth(firstScore - score) };
  });
}

export function mergeRecalibratedScores(
  current: Readonly<CandidateOption['scores']>,
  incoming: Readonly<Record<string, Pick<DimensionScore, 'score' | 'reason'>>>,
): CandidateOption['scores'] {
  const merged = { ...current };
  for (const [dimensionId, { score, reason }] of Object.entries(incoming)) {
    if (current[dimensionId]?.isManualLocked) continue;
    merged[dimensionId] = { dimensionId, score: clampScore(score), reason, isManualLocked: false };
  }
  return merged;
}

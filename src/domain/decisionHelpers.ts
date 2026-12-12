import {
  DIMENSION_SCORE_MAX,
  DIMENSION_SCORE_MIN,
  DIMENSION_WEIGHT_MAX,
  DIMENSION_WEIGHT_MIN,
  type CandidateOption,
  type CreateCandidateInput,
  type DecisionState,
  type DecisionTemplate,
  type Dimension,
  type DimensionScore,
  type ExtractedSpec,
  type UpdateCandidatePatch,
} from '../types/decision';

/** 将数值限制在闭区间 [min, max]，非有限数回退到 min */
export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  if (value < min) {
    return min;
  }
  if (value > max) {
    return max;
  }
  return value;
}

/** 规范化维度权重到 0..10 */
export function clampWeight(weight: number): number {
  return clampNumber(weight, DIMENSION_WEIGHT_MIN, DIMENSION_WEIGHT_MAX);
}

/** 规范化维度评分到 0..100 */
export function clampScore(score: number): number {
  return clampNumber(score, DIMENSION_SCORE_MIN, DIMENSION_SCORE_MAX);
}

export function cloneDimension(dimension: Dimension): Dimension {
  return {
    ...dimension,
    extractionKeywords: [...dimension.extractionKeywords],
    weight: clampWeight(dimension.weight),
  };
}

export function cloneExtractedSpecs(specs: readonly ExtractedSpec[]): ExtractedSpec[] {
  return specs.map((spec) => ({
    name: spec.name,
    value: spec.value,
  }));
}

export function normalizeScoresMap(
  scores: Record<string, DimensionScore>,
): Record<string, DimensionScore> {
  const normalized: Record<string, DimensionScore> = {};
  for (const [key, item] of Object.entries(scores)) {
    const dimensionId = item.dimensionId || key;
    normalized[dimensionId] = {
      dimensionId,
      score: clampScore(item.score),
      reason: item.reason,
      isManualLocked: Boolean(item.isManualLocked),
    };
  }
  return normalized;
}

export function cloneCandidate(candidate: CandidateOption): CandidateOption {
  return {
    ...candidate,
    extractedSpecs: cloneExtractedSpecs(candidate.extractedSpecs),
    scores: normalizeScoresMap(candidate.scores),
  };
}

/** 根据模板构建全新的默认 DecisionState */
export function buildStateFromTemplate(template: DecisionTemplate): DecisionState {
  return {
    selectedTemplateId: template.id,
    dimensions: template.dimensions.map(cloneDimension),
    candidates: (template.defaultCandidates ?? []).map(cloneCandidate),
    hiddenCandidateIds: [],
  };
}

/** 更新单个维度权重（不可变） */
export function applyDimensionWeight(
  dimensions: readonly Dimension[],
  dimensionId: string,
  weight: number,
): Dimension[] {
  const nextWeight = clampWeight(weight);
  return dimensions.map((dimension) =>
    dimension.id === dimensionId ? { ...dimension, weight: nextWeight } : dimension,
  );
}

/** 创建标准化候选项实体 */
export function createCandidateOption(
  input: CreateCandidateInput,
  nowIso: string,
  generatedId: string,
): CandidateOption {
  const id = input.id?.trim() || generatedId;
  return {
    id,
    name: input.name.trim(),
    rawText: input.rawText ?? '',
    extractedSpecs: cloneExtractedSpecs(input.extractedSpecs ?? []),
    scores: normalizeScoresMap(input.scores ?? {}),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

/** 更新指定候选项（不可变） */
export function applyCandidateUpdate(
  candidates: readonly CandidateOption[],
  candidateId: string,
  patch: UpdateCandidatePatch,
  nowIso: string,
): CandidateOption[] {
  return candidates.map((candidate) => {
    if (candidate.id !== candidateId) {
      return candidate;
    }
    return {
      ...candidate,
      name: patch.name !== undefined ? patch.name.trim() : candidate.name,
      rawText: patch.rawText !== undefined ? patch.rawText : candidate.rawText,
      extractedSpecs:
        patch.extractedSpecs !== undefined
          ? cloneExtractedSpecs(patch.extractedSpecs)
          : candidate.extractedSpecs,
      scores:
        patch.scores !== undefined
          ? normalizeScoresMap(patch.scores)
          : candidate.scores,
      updatedAt: nowIso,
    };
  });
}

/** 切换候选项在雷达图中的隐藏状态，保持唯一集合语义 */
export function toggleHiddenCandidateId(
  hiddenIds: readonly string[],
  candidateId: string,
  validCandidateIds: readonly string[],
): string[] {
  if (!validCandidateIds.includes(candidateId)) {
    return [...hiddenIds];
  }
  const exists = hiddenIds.includes(candidateId);
  if (exists) {
    return hiddenIds.filter((id) => id !== candidateId);
  }
  return [...hiddenIds, candidateId];
}

/** 删除候选项后同步清理隐藏集合中的失效 id */
export function pruneHiddenCandidateIds(
  hiddenIds: readonly string[],
  candidates: readonly CandidateOption[],
): string[] {
  const validSet = new Set(candidates.map((candidate) => candidate.id));
  const seen = new Set<string>();
  const result: string[] = [];
  for (const id of hiddenIds) {
    if (validSet.has(id) && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

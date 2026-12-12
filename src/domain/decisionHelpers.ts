import {
  DIMENSION_MAX_COUNT,
  DIMENSION_MIN_COUNT,
  DIMENSION_SCORE_MAX,
  DIMENSION_SCORE_MIN,
  DIMENSION_WEIGHT_MAX,
  DIMENSION_WEIGHT_MIN,
  type CandidateOption,
  type CreateCandidateInput,
  type CreateDimensionInput,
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

/** 修改单个候选项的指定维度分数并自动置 isManualLocked 为 true */
export function applyCandidateDimensionScore(
  candidates: readonly CandidateOption[],
  candidateId: string,
  dimensionId: string,
  score: number,
  nowIso: string,
  reason?: string,
): CandidateOption[] {
  const nextScore = clampScore(score);
  return candidates.map((candidate) => {
    if (candidate.id !== candidateId) {
      return candidate;
    }
    const existing = candidate.scores[dimensionId];
    const nextReason =
      reason !== undefined
        ? reason.trim() || '手动调整评分'
        : existing?.reason?.trim() || '手动调整评分';
    return {
      ...candidate,
      scores: {
        ...candidate.scores,
        [dimensionId]: {
          dimensionId,
          score: nextScore,
          reason: nextReason,
          isManualLocked: true,
        },
      },
      updatedAt: nowIso,
    };
  });
}

/** 切换单个候选项指定维度的手动锁定状态 */
export function toggleCandidateDimensionLock(
  candidates: readonly CandidateOption[],
  candidateId: string,
  dimensionId: string,
  nowIso: string,
): CandidateOption[] {
  return candidates.map((candidate) => {
    if (candidate.id !== candidateId) {
      return candidate;
    }
    const existing = candidate.scores[dimensionId];
    const nextEntry: DimensionScore = existing
      ? {
          ...existing,
          dimensionId,
          score: clampScore(existing.score),
          isManualLocked: !existing.isManualLocked,
        }
      : {
          dimensionId,
          score: 50,
          reason: '手动锁定评分',
          isManualLocked: true,
        };
    return {
      ...candidate,
      scores: {
        ...candidate.scores,
        [dimensionId]: nextEntry,
      },
      updatedAt: nowIso,
    };
  });
}

/** 批量应用 AI 横向重校准分数，严格保留用户手动锁定的维度分值 */
export function applyRecalibratedCandidateScores(
  candidates: readonly CandidateOption[],
  recalibratedByCandidateId: Readonly<
    Record<string, Readonly<Record<string, Pick<DimensionScore, 'score' | 'reason'>>>>
  >,
  nowIso: string,
): CandidateOption[] {
  return candidates.map((candidate) => {
    if (!Object.hasOwn(recalibratedByCandidateId, candidate.id)) {
      return candidate;
    }
    const incoming = recalibratedByCandidateId[candidate.id];
    if (!incoming) {
      return candidate;
    }
    const merged: Record<string, DimensionScore> = { ...candidate.scores };
    for (const [dimensionId, item] of Object.entries(incoming)) {
      if (candidate.scores[dimensionId]?.isManualLocked) {
        continue;
      }
      merged[dimensionId] = {
        dimensionId,
        score: clampScore(item.score),
        reason: item.reason,
        isManualLocked: false,
      };
    }
    return {
      ...candidate,
      scores: merged,
      updatedAt: nowIso,
    };
  });
}

/** 仅重置当前模板各维度的默认权重，自定义维度重置为默认权重 5 */
export function resetDimensionWeightsToTemplate(
  dimensions: readonly Dimension[],
  template: DecisionTemplate,
): Dimension[] {
  const defaultWeightMap = new Map(
    template.dimensions.map((dimension) => [dimension.id, clampWeight(dimension.weight)]),
  );
  return dimensions.map((dimension) => ({
    ...dimension,
    weight: defaultWeightMap.get(dimension.id) ?? 5,
  }));
}

export interface AddDimensionResult {
  dimensions: Dimension[];
  candidates: CandidateOption[];
  addedDimension: Dimension | null;
}

/** 新增自定义维度，严格保持 3 到 8 个维度约束，并为已有候选项补齐默认评分 */
export function applyAddCustomDimension(
  dimensions: readonly Dimension[],
  candidates: readonly CandidateOption[],
  input: CreateDimensionInput,
  generatedId: string,
  nowIso: string,
): AddDimensionResult {
  const name = input.name.trim();
  if (!name || dimensions.length >= DIMENSION_MAX_COUNT) {
    return {
      dimensions: [...dimensions],
      candidates: [...candidates],
      addedDimension: null,
    };
  }

  const id = input.id?.trim() || generatedId;
  if (!id || dimensions.some((dimension) => dimension.id === id)) {
    return {
      dimensions: [...dimensions],
      candidates: [...candidates],
      addedDimension: null,
    };
  }

  const keywords = (input.extractionKeywords ?? [])
    .map((keyword) => keyword.trim())
    .filter(Boolean);

  const addedDimension: Dimension = {
    id,
    name,
    description: input.description?.trim() || `围绕“${name}”评估各候选项表现`,
    extractionKeywords: keywords.length > 0 ? keywords : [name],
    weight: clampWeight(input.weight ?? 5),
  };

  const nextCandidates = candidates.map((candidate) => {
    if (Object.hasOwn(candidate.scores, id)) {
      return candidate;
    }
    return {
      ...candidate,
      scores: {
        ...candidate.scores,
        [id]: {
          dimensionId: id,
          score: 50,
          reason: '新增维度待评估',
          isManualLocked: false,
        },
      },
      updatedAt: nowIso,
    };
  });

  return {
    dimensions: [...dimensions, addedDimension],
    candidates: nextCandidates,
    addedDimension,
  };
}

export interface RemoveDimensionResult {
  dimensions: Dimension[];
  candidates: CandidateOption[];
  removed: boolean;
}

/** 删除维度，严格保持至少 3 个维度约束，并同步清理各候选项下的对应评分 */
export function applyRemoveCustomDimension(
  dimensions: readonly Dimension[],
  candidates: readonly CandidateOption[],
  dimensionId: string,
  nowIso: string,
): RemoveDimensionResult {
  if (dimensions.length <= DIMENSION_MIN_COUNT) {
    return {
      dimensions: [...dimensions],
      candidates: [...candidates],
      removed: false,
    };
  }

  if (!dimensions.some((dimension) => dimension.id === dimensionId)) {
    return {
      dimensions: [...dimensions],
      candidates: [...candidates],
      removed: false,
    };
  }

  const nextDimensions = dimensions.filter((dimension) => dimension.id !== dimensionId);
  const nextCandidates = candidates.map((candidate) => {
    if (!Object.hasOwn(candidate.scores, dimensionId)) {
      return candidate;
    }
    const nextScores = { ...candidate.scores };
    delete nextScores[dimensionId];
    return {
      ...candidate,
      scores: nextScores,
      updatedAt: nowIso,
    };
  });

  return {
    dimensions: nextDimensions,
    candidates: nextCandidates,
    removed: true,
  };
}

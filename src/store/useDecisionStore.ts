import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import {
  DEFAULT_TEMPLATES,
  DEFAULT_TEMPLATE_ID,
  findTemplateById,
} from '../data/defaultTemplates';
import {
  applyAddCustomDimension,
  applyCandidateDimensionScore,
  applyCandidateUpdate,
  applyDimensionWeight,
  applyRecalibratedCandidateScores,
  applyRemoveCustomDimension,
  buildStateFromTemplate,
  createCandidateOption,
  pruneHiddenCandidateIds,
  resetDimensionWeightsToTemplate,
  toggleCandidateDimensionLock,
  toggleHiddenCandidateId,
} from '../domain/decisionHelpers';
import {
  STORAGE_KEY_PREFIX,
  type CandidateOption,
  type CreateCandidateInput,
  type CreateDimensionInput,
  type DecisionState,
  type Dimension,
  type DimensionScore,
  type UpdateCandidatePatch,
} from '../types/decision';

export const DECISION_STORAGE_KEY = `${STORAGE_KEY_PREFIX}decision_state`;

export interface DecisionActions {
  /** 切换当前决策模板并载入模板默认维度与示例候选项 */
  selectTemplate: (templateId: string) => void;
  /** 更新单个维度的权重（自动裁剪至 0..10） */
  updateDimensionWeight: (dimensionId: string, weight: number) => void;
  /** 新增自定义维度（保持 3..8 维度约束），成功返回新维度，超限或无效返回 null */
  addCustomDimension: (input: CreateDimensionInput) => Dimension | null;
  /** 删除指定维度（保持至少 3 个维度约束），成功返回 true */
  removeCustomDimension: (dimensionId: string) => boolean;
  /** 仅重置各维度权重为模板默认值，保留候选项 */
  resetWeightsToTemplateDefaults: () => void;
  /** 新增候选项并返回创建后的实体 */
  addCandidate: (input: CreateCandidateInput) => CandidateOption;
  /** 修改指定候选项信息 */
  updateCandidate: (candidateId: string, patch: UpdateCandidatePatch) => void;
  /** 修改单个候选项的单个维度分数并自动锁定 isManualLocked = true */
  updateCandidateDimensionScore: (
    candidateId: string,
    dimensionId: string,
    score: number,
    reason?: string,
  ) => void;
  /** 切换单个候选项指定维度的手动锁定状态 */
  toggleCandidateDimensionLock: (candidateId: string, dimensionId: string) => void;
  /** 批量应用横向重校准结果，自动保留已手动锁定的维度分值 */
  applyRecalibratedScores: (
    recalibratedByCandidateId: Readonly<
      Record<string, Readonly<Record<string, Pick<DimensionScore, 'score' | 'reason'>>>>
    >,
  ) => void;
  /** 删除指定候选项并清理其在雷达图隐藏集合中的引用 */
  removeCandidate: (candidateId: string) => void;
  /** 切换候选项在雷达图中的显示/隐藏状态 */
  toggleCandidateRadarVisibility: (candidateId: string) => void;
  /** 将当前模板下的维度权重、候选项与显示状态重置为模板默认值 */
  resetToTemplateDefaults: () => void;
}

export type DecisionStore = DecisionState & DecisionActions;

function generateCandidateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `cand-${crypto.randomUUID()}`;
  }
  return `cand-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function generateDimensionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `dim-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `dim-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function createSafeStateStorage(): StateStorage {
  const memoryFallback = new Map<string, string>();

  return {
    getItem: (name) => {
      if (typeof globalThis.localStorage !== 'undefined') {
        return globalThis.localStorage.getItem(name);
      }
      return memoryFallback.get(name) ?? null;
    },
    setItem: (name, value) => {
      if (typeof globalThis.localStorage !== 'undefined') {
        globalThis.localStorage.setItem(name, value);
        return;
      }
      memoryFallback.set(name, value);
    },
    removeItem: (name) => {
      if (typeof globalThis.localStorage !== 'undefined') {
        globalThis.localStorage.removeItem(name);
        return;
      }
      memoryFallback.delete(name);
    },
  };
}

function getInitialDecisionState(): DecisionState {
  const fallbackTemplate = findTemplateById(DEFAULT_TEMPLATE_ID) ?? DEFAULT_TEMPLATES[0]!;
  return buildStateFromTemplate(fallbackTemplate);
}

export const useDecisionStore = create<DecisionStore>()(
  persist(
    (set) => ({
      ...getInitialDecisionState(),

      selectTemplate: (templateId) => {
        const template = findTemplateById(templateId);
        if (!template) {
          return;
        }
        set(buildStateFromTemplate(template));
      },

      updateDimensionWeight: (dimensionId, weight) => {
        set((state) => ({
          dimensions: applyDimensionWeight(state.dimensions, dimensionId, weight),
        }));
      },

      addCustomDimension: (input) => {
        let added: Dimension | null = null;
        const nowIso = new Date().toISOString();
        set((state) => {
          const result = applyAddCustomDimension(
            state.dimensions,
            state.candidates,
            input,
            generateDimensionId(),
            nowIso,
          );
          added = result.addedDimension;
          if (!result.addedDimension) {
            return state;
          }
          return {
            dimensions: result.dimensions,
            candidates: result.candidates,
          };
        });
        return added;
      },

      removeCustomDimension: (dimensionId) => {
        let removed = false;
        const nowIso = new Date().toISOString();
        set((state) => {
          const result = applyRemoveCustomDimension(
            state.dimensions,
            state.candidates,
            dimensionId,
            nowIso,
          );
          removed = result.removed;
          if (!result.removed) {
            return state;
          }
          return {
            dimensions: result.dimensions,
            candidates: result.candidates,
          };
        });
        return removed;
      },

      resetWeightsToTemplateDefaults: () => {
        set((state) => {
          const template =
            findTemplateById(state.selectedTemplateId) ??
            findTemplateById(DEFAULT_TEMPLATE_ID) ??
            DEFAULT_TEMPLATES[0]!;
          return {
            dimensions: resetDimensionWeightsToTemplate(state.dimensions, template),
          };
        });
      },

      addCandidate: (input) => {
        const nowIso = new Date().toISOString();
        const candidate = createCandidateOption(input, nowIso, generateCandidateId());
        set((state) => ({
          candidates: [...state.candidates, candidate],
        }));
        return candidate;
      },

      updateCandidate: (candidateId, patch) => {
        const nowIso = new Date().toISOString();
        set((state) => ({
          candidates: applyCandidateUpdate(state.candidates, candidateId, patch, nowIso),
        }));
      },

      updateCandidateDimensionScore: (candidateId, dimensionId, score, reason) => {
        const nowIso = new Date().toISOString();
        set((state) => ({
          candidates: applyCandidateDimensionScore(
            state.candidates,
            candidateId,
            dimensionId,
            score,
            nowIso,
            reason,
          ),
        }));
      },

      toggleCandidateDimensionLock: (candidateId, dimensionId) => {
        const nowIso = new Date().toISOString();
        set((state) => ({
          candidates: toggleCandidateDimensionLock(
            state.candidates,
            candidateId,
            dimensionId,
            nowIso,
          ),
        }));
      },

      applyRecalibratedScores: (recalibratedByCandidateId) => {
        const nowIso = new Date().toISOString();
        set((state) => ({
          candidates: applyRecalibratedCandidateScores(
            state.candidates,
            recalibratedByCandidateId,
            nowIso,
          ),
        }));
      },

      removeCandidate: (candidateId) => {
        set((state) => {
          const nextCandidates = state.candidates.filter(
            (candidate) => candidate.id !== candidateId,
          );
          return {
            candidates: nextCandidates,
            hiddenCandidateIds: pruneHiddenCandidateIds(
              state.hiddenCandidateIds,
              nextCandidates,
            ),
          };
        });
      },

      toggleCandidateRadarVisibility: (candidateId) => {
        set((state) => ({
          hiddenCandidateIds: toggleHiddenCandidateId(
            state.hiddenCandidateIds,
            candidateId,
            state.candidates.map((candidate) => candidate.id),
          ),
        }));
      },

      resetToTemplateDefaults: () => {
        set((state) => {
          const template =
            findTemplateById(state.selectedTemplateId) ??
            findTemplateById(DEFAULT_TEMPLATE_ID) ??
            DEFAULT_TEMPLATES[0]!;
          return buildStateFromTemplate(template);
        });
      },
    }),
    {
      name: DECISION_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => createSafeStateStorage()),
      partialize: (state): DecisionState => ({
        selectedTemplateId: state.selectedTemplateId,
        dimensions: state.dimensions,
        candidates: state.candidates,
        hiddenCandidateIds: state.hiddenCandidateIds,
      }),
    },
  ),
);

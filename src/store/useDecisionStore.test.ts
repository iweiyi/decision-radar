import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_TEMPLATES, DEFAULT_TEMPLATE_ID } from '../data/defaultTemplates';
import { normalizeWeights, rankCandidates } from '../domain/scoring';
import { DECISION_STORAGE_KEY, useDecisionStore } from './useDecisionStore';

function createMockLocalStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => {
      store.clear();
    },
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

describe('useDecisionStore', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMockLocalStorage(),
      configurable: true,
      writable: true,
    });
    useDecisionStore.getState().selectTemplate(DEFAULT_TEMPLATE_ID);
  });

  it.each([
    ['laptop-buy', 3],
    ['apartment-rent', 2],
    ['course-school-select', 2],
    ['offer-compare', 2],
  ] as const)('加载 %s 的五个维度和完整示例评分', (id, count) => {
    useDecisionStore.getState().selectTemplate(id);
    const { selectedTemplateId, dimensions, candidates } = useDecisionStore.getState();
    expect(selectedTemplateId).toBe(id);
    expect(new Set(dimensions.map(item => item.id)).size).toBe(5);
    expect(dimensions).toHaveLength(5);
    expect(candidates).toHaveLength(count);
    for (const candidate of candidates) {
      for (const dimension of dimensions) {
        const detail = candidate.scores[dimension.id]!;
        expect(detail.dimensionId).toBe(dimension.id);
        expect(detail.reason.trim()).not.toBe('');
        expect(detail.score).toBeGreaterThanOrEqual(0);
        expect(detail.score).toBeLessThanOrEqual(100);
      }
    }
  });

  it('首次启动使用笔记本模板，单独降低性能权重能改变第一名', () => {
    const initial = useDecisionStore.getInitialState();
    expect(initial.selectedTemplateId).toBe('laptop-buy');
    const winner = () => {
      const { candidates, dimensions } = useDecisionStore.getState();
      return rankCandidates(candidates, normalizeWeights(dimensions))[0]!.candidate.id;
    };
    const original = winner();
    initial.updateDimensionWeight('performance', 0);
    expect(winner()).not.toBe(original);
    initial.resetToTemplateDefaults();
    expect(winner()).toBe(original);
  });

  it('persists decision state to localStorage with opta_ prefix key', () => {
    expect(DECISION_STORAGE_KEY.startsWith('opta_')).toBe(true);

    useDecisionStore.getState().updateDimensionWeight('performance', 4);
    const raw = globalThis.localStorage.getItem(DECISION_STORAGE_KEY);
    expect(raw).not.toBeNull();

    const parsed = JSON.parse(raw!) as {
      state: {
        selectedTemplateId: string;
        dimensions: Array<{ id: string; weight: number }>;
      };
    };
    expect(parsed.state.selectedTemplateId).toBe(DEFAULT_TEMPLATE_ID);
    expect(
      parsed.state.dimensions.find((dimension) => dimension.id === 'performance')?.weight,
    ).toBe(4);
  });

  it('switches templates and ignores unknown template ids', () => {
    const secondTemplate = DEFAULT_TEMPLATES[1]!;
    useDecisionStore.getState().selectTemplate(secondTemplate.id);

    expect(useDecisionStore.getState().selectedTemplateId).toBe(secondTemplate.id);
    expect(useDecisionStore.getState().dimensions).toHaveLength(
      secondTemplate.dimensions.length,
    );

    useDecisionStore.getState().selectTemplate('non-existent-template');
    expect(useDecisionStore.getState().selectedTemplateId).toBe(secondTemplate.id);
  });

  it('supports adding, updating, hiding on radar, and removing candidates', () => {
    const created = useDecisionStore.getState().addCandidate({
      name: '候选机型 C',
      rawText: '6000mAh 大电池',
    });

    expect(
      useDecisionStore.getState().candidates.some((item) => item.id === created.id),
    ).toBe(true);

    useDecisionStore.getState().updateCandidate(created.id, {
      name: '候选机型 C Pro',
      extractedSpecs: [{ name: '电池', value: '6000mAh' }],
    });

    const updated = useDecisionStore
      .getState()
      .candidates.find((item) => item.id === created.id);
    expect(updated?.name).toBe('候选机型 C Pro');
    expect(updated?.extractedSpecs).toEqual([{ name: '电池', value: '6000mAh' }]);

    useDecisionStore.getState().toggleCandidateRadarVisibility(created.id);
    expect(useDecisionStore.getState().hiddenCandidateIds).toContain(created.id);

    useDecisionStore.getState().removeCandidate(created.id);
    expect(
      useDecisionStore.getState().candidates.some((item) => item.id === created.id),
    ).toBe(false);
    expect(useDecisionStore.getState().hiddenCandidateIds).not.toContain(created.id);
  });

  it('resets current template dimensions, candidates, and visibility back to defaults', () => {
    const defaultTemplate = DEFAULT_TEMPLATES[0]!;
    useDecisionStore.getState().updateDimensionWeight('performance', 1);
    const added = useDecisionStore.getState().addCandidate({ name: '临时选项' });
    useDecisionStore.getState().toggleCandidateRadarVisibility(added.id);

    useDecisionStore.getState().resetToTemplateDefaults();

    const state = useDecisionStore.getState();
    expect(state.selectedTemplateId).toBe(defaultTemplate.id);
    expect(state.dimensions[0]?.weight).toBe(defaultTemplate.dimensions[0]?.weight);
    expect(state.candidates).toHaveLength(defaultTemplate.defaultCandidates?.length ?? 0);
    expect(state.hiddenCandidateIds).toEqual([]);
  });

  it('supports single-dimension scoring with auto-lock, lock toggling, and batch recalibration', () => {
    const first = useDecisionStore.getState().candidates[0]!;
    const second = useDecisionStore.getState().candidates[1]!;

    useDecisionStore.getState().updateCandidateDimensionScore(first.id, 'performance', 79);
    let updatedFirst = useDecisionStore.getState().candidates.find((c) => c.id === first.id)!;
    expect(updatedFirst.scores.performance?.score).toBe(79);
    expect(updatedFirst.scores.performance?.isManualLocked).toBe(true);

    // Apply recalibration: locked performance should remain 79, unlocked display should update
    useDecisionStore.getState().applyRecalibratedScores({
      [first.id]: {
        performance: { score: 40, reason: '模型重估' },
        display: { score: 85, reason: '横向重估' },
      },
      [second.id]: {
        performance: { score: 70, reason: '横向重估' },
      },
    });
    updatedFirst = useDecisionStore.getState().candidates.find((c) => c.id === first.id)!;
    const updatedSecond = useDecisionStore.getState().candidates.find((c) => c.id === second.id)!;
    expect(updatedFirst.scores.performance?.score).toBe(79);
    expect(updatedFirst.scores.performance?.isManualLocked).toBe(true);
    expect(updatedFirst.scores.display?.score).toBe(85);
    expect(updatedSecond.scores.performance?.score).toBe(70);

    // Unlock performance and recalibrate again -> now updates
    useDecisionStore.getState().toggleCandidateDimensionLock(first.id, 'performance');
    expect(
      useDecisionStore.getState().candidates.find((c) => c.id === first.id)?.scores.performance
        ?.isManualLocked,
    ).toBe(false);

    useDecisionStore.getState().applyRecalibratedScores({
      [first.id]: {
        performance: { score: 92, reason: '解锁后更新' },
      },
    });
    expect(
      useDecisionStore.getState().candidates.find((c) => c.id === first.id)?.scores.performance
        ?.score,
    ).toBe(92);
  });

  it('supports adding/removing custom dimensions within 3..8 and resetting weights only', () => {
    const added1 = useDecisionStore.getState().addCustomDimension({ name: '静音散热', weight: 8 });
    const added2 = useDecisionStore.getState().addCustomDimension({ name: '接口扩展', weight: 6 });
    const added3 = useDecisionStore.getState().addCustomDimension({ name: '售后保修', weight: 7 });
    const added4 = useDecisionStore.getState().addCustomDimension({ name: '超上限维度', weight: 5 });

    expect(added1).not.toBeNull();
    expect(added2).not.toBeNull();
    expect(added3).not.toBeNull();
    expect(added4).toBeNull();
    expect(useDecisionStore.getState().dimensions).toHaveLength(8);

    // Reset weights keeps candidates and custom dimensions
    useDecisionStore.getState().updateDimensionWeight('performance', 1);
    const customCandidate = useDecisionStore.getState().addCandidate({ name: '自建机型' });
    useDecisionStore.getState().resetWeightsToTemplateDefaults();
    expect(
      useDecisionStore.getState().dimensions.find((d) => d.id === 'performance')?.weight,
    ).toBe(10);
    expect(
      useDecisionStore.getState().candidates.some((c) => c.id === customCandidate.id),
    ).toBe(true);

    // Remove down to 3, then block further removal
    while (useDecisionStore.getState().dimensions.length > 3) {
      const id = useDecisionStore.getState().dimensions[useDecisionStore.getState().dimensions.length - 1]!.id;
      expect(useDecisionStore.getState().removeCustomDimension(id)).toBe(true);
    }
    expect(useDecisionStore.getState().dimensions).toHaveLength(3);
    expect(
      useDecisionStore.getState().removeCustomDimension(useDecisionStore.getState().dimensions[0]!.id),
    ).toBe(false);
    expect(useDecisionStore.getState().dimensions).toHaveLength(3);
  });
});

import { describe, expect, it } from 'vitest';
import { DEFAULT_TEMPLATES } from '../data/defaultTemplates';
import {
  applyAddCustomDimension,
  applyCandidateDimensionScore,
  applyCandidateUpdate,
  applyDimensionWeight,
  applyRecalibratedCandidateScores,
  applyRemoveCustomDimension,
  buildStateFromTemplate,
  clampScore,
  clampWeight,
  createCandidateOption,
  pruneHiddenCandidateIds,
  resetDimensionWeightsToTemplate,
  toggleCandidateDimensionLock,
  toggleHiddenCandidateId,
} from './decisionHelpers';

describe('decisionHelpers', () => {
  it('clamps dimension weight into [0, 10] and handles non-finite inputs', () => {
    expect(clampWeight(-3)).toBe(0);
    expect(clampWeight(15)).toBe(10);
    expect(clampWeight(6.5)).toBe(6.5);
    expect(clampWeight(Number.NaN)).toBe(0);
    expect(clampWeight(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('clamps dimension score into [0, 100]', () => {
    expect(clampScore(-10)).toBe(0);
    expect(clampScore(120)).toBe(100);
    expect(clampScore(88)).toBe(88);
  });

  it('builds isolated state copy from template without mutating template data', () => {
    const template = DEFAULT_TEMPLATES[0]!;
    const state = buildStateFromTemplate(template);

    expect(state.selectedTemplateId).toBe(template.id);
    expect(state.dimensions).toHaveLength(template.dimensions.length);
    expect(state.hiddenCandidateIds).toEqual([]);

    state.dimensions[0]!.weight = 1;
    expect(template.dimensions[0]!.weight).not.toBe(1);
  });

  it('updates single dimension weight with clamping', () => {
    const template = DEFAULT_TEMPLATES[0]!;
    const next = applyDimensionWeight(template.dimensions, 'performance', 99);
    const updated = next.find((item) => item.id === 'performance');
    expect(updated?.weight).toBe(10);
  });

  it('creates and updates candidates while normalizing scores', () => {
    const created = createCandidateOption(
      {
        name: '  候选方案 X  ',
        rawText: '原文信息',
        scores: {
          performance: {
            dimensionId: 'performance',
            score: 140,
            reason: '超界测试',
            isManualLocked: true,
          },
        },
      },
      '2026-02-01T10:00:00.000Z',
      'cand-x',
    );

    expect(created.id).toBe('cand-x');
    expect(created.name).toBe('候选方案 X');
    expect(created.scores['performance']?.score).toBe(100);

    const updatedList = applyCandidateUpdate(
      [created],
      'cand-x',
      {
        name: '候选方案 X2',
        scores: {
          performance: {
            dimensionId: 'performance',
            score: -5,
            reason: '下界测试',
            isManualLocked: false,
          },
        },
      },
      '2026-02-01T12:00:00.000Z',
    );

    expect(updatedList[0]?.name).toBe('候选方案 X2');
    expect(updatedList[0]?.scores['performance']?.score).toBe(0);
    expect(updatedList[0]?.updatedAt).toBe('2026-02-01T12:00:00.000Z');
  });

  it('toggles and prunes hidden radar candidate ids cleanly', () => {
    const validIds = ['c1', 'c2'];
    expect(toggleHiddenCandidateId([], 'c1', validIds)).toEqual(['c1']);
    expect(toggleHiddenCandidateId(['c1'], 'c1', validIds)).toEqual([]);
    expect(toggleHiddenCandidateId(['c1'], 'unknown', validIds)).toEqual(['c1']);

    const pruned = pruneHiddenCandidateIds(
      ['c1', 'c1', 'c2', 'removed'],
      [
        createCandidateOption({ id: 'c1', name: 'A' }, '2026-01-01T00:00:00.000Z', 'c1'),
      ],
    );
    expect(pruned).toEqual(['c1']);
  });

  it('updates a single dimension score, clamps it, and automatically sets isManualLocked to true', () => {
    const state = buildStateFromTemplate(DEFAULT_TEMPLATES[0]!);
    const target = state.candidates[0]!;
    expect(target.scores.performance?.isManualLocked).toBe(false);

    const updated = applyCandidateDimensionScore(
      state.candidates,
      target.id,
      'performance',
      135,
      '2026-03-01T10:00:00.000Z',
    );
    const updatedCandidate = updated.find((item) => item.id === target.id)!;
    expect(updatedCandidate.scores.performance?.score).toBe(100);
    expect(updatedCandidate.scores.performance?.isManualLocked).toBe(true);
    expect(updatedCandidate.scores.performance?.reason).toBe(target.scores.performance?.reason);
    expect(updatedCandidate.updatedAt).toBe('2026-03-01T10:00:00.000Z');
  });

  it('toggles manual lock state on existing and missing dimensions', () => {
    const state = buildStateFromTemplate(DEFAULT_TEMPLATES[0]!);
    const target = state.candidates[0]!;

    const locked = toggleCandidateDimensionLock(
      state.candidates,
      target.id,
      'display',
      '2026-03-01T10:05:00.000Z',
    );
    expect(locked[0]?.scores.display?.isManualLocked).toBe(true);

    const unlocked = toggleCandidateDimensionLock(
      locked,
      target.id,
      'display',
      '2026-03-01T10:06:00.000Z',
    );
    expect(unlocked[0]?.scores.display?.isManualLocked).toBe(false);

    const createdLocked = toggleCandidateDimensionLock(
      unlocked,
      target.id,
      'custom-dim',
      '2026-03-01T10:07:00.000Z',
    );
    expect(createdLocked[0]?.scores['custom-dim']).toEqual({
      dimensionId: 'custom-dim',
      score: 50,
      reason: '手动锁定评分',
      isManualLocked: true,
    });
  });

  it('applies batch recalibrated scores while preserving manually locked dimensions', () => {
    const state = buildStateFromTemplate(DEFAULT_TEMPLATES[0]!);
    const first = state.candidates[0]!;
    const second = state.candidates[1]!;

    const withLock = applyCandidateDimensionScore(
      state.candidates,
      first.id,
      'performance',
      88,
      '2026-03-01T10:00:00.000Z',
      '手动锁定的性能分',
    );

    const recalibrated = applyRecalibratedCandidateScores(
      withLock,
      {
        [first.id]: {
          performance: { score: 30, reason: '模型尝试覆盖' },
          display: { score: 91, reason: '屏幕素质领先' },
        },
        [second.id]: {
          performance: { score: 72, reason: '轻办公性能达标' },
        },
      },
      '2026-03-01T11:00:00.000Z',
    );

    const updatedFirst = recalibrated.find((item) => item.id === first.id)!;
    const updatedSecond = recalibrated.find((item) => item.id === second.id)!;

    expect(updatedFirst.scores.performance).toEqual({
      dimensionId: 'performance',
      score: 88,
      reason: '手动锁定的性能分',
      isManualLocked: true,
    });
    expect(updatedFirst.scores.display).toEqual({
      dimensionId: 'display',
      score: 91,
      reason: '屏幕素质领先',
      isManualLocked: false,
    });
    expect(updatedSecond.scores.performance?.score).toBe(72);
    expect(updatedSecond.scores.performance?.isManualLocked).toBe(false);
  });

  it('adds and removes custom dimensions while enforcing 3..8 bounds and syncing candidates', () => {
    const state = buildStateFromTemplate(DEFAULT_TEMPLATES[0]!);
    let dims = state.dimensions;
    let cands = state.candidates;

    // 5 -> 6 -> 7 -> 8
    for (let i = 1; i <= 3; i++) {
      const res = applyAddCustomDimension(
        dims,
        cands,
        { name: `自定义维度 ${i}`, weight: 6 },
        `dim-custom-${i}`,
        '2026-03-01T12:00:00.000Z',
      );
      expect(res.addedDimension).not.toBeNull();
      dims = res.dimensions;
      cands = res.candidates;
    }
    expect(dims).toHaveLength(8);
    expect(cands[0]?.scores['dim-custom-1']?.score).toBe(50);

    // 9th rejected
    const overflow = applyAddCustomDimension(
      dims,
      cands,
      { name: '超出上限维度' },
      'dim-overflow',
      '2026-03-01T12:01:00.000Z',
    );
    expect(overflow.addedDimension).toBeNull();
    expect(overflow.dimensions).toHaveLength(8);

    // Remove down to 3
    while (dims.length > 3) {
      const targetId = dims[dims.length - 1]!.id;
      const res = applyRemoveCustomDimension(dims, cands, targetId, '2026-03-01T12:02:00.000Z');
      expect(res.removed).toBe(true);
      dims = res.dimensions;
      cands = res.candidates;
      expect(cands[0]?.scores[targetId]).toBeUndefined();
    }
    expect(dims).toHaveLength(3);

    // Removing below 3 rejected
    const underflow = applyRemoveCustomDimension(
      dims,
      cands,
      dims[0]!.id,
      '2026-03-01T12:03:00.000Z',
    );
    expect(underflow.removed).toBe(false);
    expect(underflow.dimensions).toHaveLength(3);
  });

  it('resets template dimension weights without losing custom dimensions', () => {
    const template = DEFAULT_TEMPLATES[0]!;
    const state = buildStateFromTemplate(template);
    const added = applyAddCustomDimension(
      applyDimensionWeight(state.dimensions, 'performance', 2),
      state.candidates,
      { name: '售后服务', weight: 9 },
      'dim-after-sales',
      '2026-03-01T12:00:00.000Z',
    );

    const reset = resetDimensionWeightsToTemplate(added.dimensions, template);
    expect(reset.find((d) => d.id === 'performance')?.weight).toBe(
      template.dimensions.find((d) => d.id === 'performance')?.weight,
    );
    expect(reset.find((d) => d.id === 'dim-after-sales')?.weight).toBe(5);
  });
});

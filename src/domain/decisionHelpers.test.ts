import { describe, expect, it } from 'vitest';
import { DEFAULT_TEMPLATES } from '../data/defaultTemplates';
import {
  applyCandidateUpdate,
  applyDimensionWeight,
  buildStateFromTemplate,
  clampScore,
  clampWeight,
  createCandidateOption,
  pruneHiddenCandidateIds,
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
});

import { describe, expect, it } from 'vitest';
import type { Dimension, DimensionScore } from '../types/decision';
import { createCandidateOption } from './decisionHelpers';
import {
  calculateCandidateScore,
  mergeRecalibratedScores,
  normalizeWeights,
  rankCandidates,
} from './scoring';

function dimensions(...weights: number[]): Dimension[] {
  return weights.map((weight, index) => ({
    id: String(index), name: String(index), description: '', extractionKeywords: [], weight,
  }));
}

function detail(dimensionId: string, score: number, isManualLocked = false): DimensionScore {
  return { dimensionId, score, isManualLocked, reason: isManualLocked ? '本人实测' : '配置估算' };
}

function candidate(id: string, ...values: number[]) {
  const scores = Object.fromEntries(values.map((value, i) => [i, detail(String(i), value)]));
  return createCandidateOption({ name: id, scores }, '2026-01-01T00:00:00.000Z', id);
}

describe('normalizeWeights / calculateCandidateScore', () => {
  it('按原始比例加权，展示百分比取整不影响一位小数的综合分', () => {
    const weights = normalizeWeights(dimensions(2, 4));
    expect(weights).toEqual([
      { dimensionId: '0', ratio: 1 / 3, percentage: 33 },
      { dimensionId: '1', ratio: 2 / 3, percentage: 67 },
    ]);
    expect(calculateCandidateScore(candidate('a', 100, 20), weights)).toBe(46.7);
  });

  it('加权结果恰为 72.95 时四舍五入为 73.0', () => {
    const weights = normalizeWeights(dimensions(7, 5, 8));
    expect(calculateCandidateScore(candidate('a', 92, 51, 70), weights)).toBe(73);
  });

  it('全零时均分，百分比余数按维度顺序分配', () => {
    const weights = normalizeWeights(dimensions(0, 0, 0));
    expect(weights.map(w => w.percentage)).toEqual([34, 33, 33]);
    expect(weights.map(w => w.ratio)).toEqual([1 / 3, 1 / 3, 1 / 3]);
    expect(calculateCandidateScore(candidate('a', 100, 0, 0), weights)).toBe(33.3);
  });

  it('单维度满权重时忽略其余得分', () => {
    const weights = normalizeWeights(dimensions(0, 10, 0));
    expect(calculateCandidateScore(candidate('a', 100, 72, 30), weights)).toBe(72);
  });

  it('缺失评分按零分参与，不把权重转给其他维度', () => {
    expect(calculateCandidateScore(candidate('a', 80), normalizeWeights(dimensions(1, 3)))).toBe(20);
  });

  it('裁剪越界权重和分数，非有限权重回退为零', () => {
    const weights = normalizeWeights(dimensions(-1, NaN, Infinity, 12, 2.5));
    expect(weights.map(w => w.percentage)).toEqual([0, 0, 0, 80, 20]);
    const item = candidate('a');
    item.scores = { 3: detail('3', 110), 4: detail('4', -10) };
    expect(calculateCandidateScore(item, weights)).toBe(80);
  });

  it('没有维度时返回空权重和零分', () => {
    expect(normalizeWeights([])).toEqual([]);
    expect(calculateCandidateScore(candidate('a', 90), [])).toBe(0);
  });
});

describe('rankCandidates', () => {
  it('按一位小数判定并列，保持同分顺序，后续跳号并给出距榜首的分差', () => {
    const input = [candidate('c', 79.8), candidate('b', 90.09), candidate('a', 90.1)];
    const rows = rankCandidates(input, normalizeWeights(dimensions(1)));
    expect(rows.map(row => [row.candidate.id, row.score, row.rank, row.gapToFirst])).toEqual([
      ['b', 90.1, 1, 0], ['a', 90.1, 1, 0], ['c', 79.8, 3, 10.3],
    ]);
    expect(input.map(item => item.id)).toEqual(['c', 'b', 'a']);
  });

  it('空候选集无排名', () => {
    expect(rankCandidates([], [])).toEqual([]);
  });
});

describe('mergeRecalibratedScores', () => {
  it('按维度键合并精简的 AI 返回值，不能借其他键覆盖锁定项', () => {
    const locked = detail('price', 95, true);
    const incoming = { performance: { dimensionId: 'price', score: 45, reason: '持续负载降频' } };
    const merged = mergeRecalibratedScores({ price: locked }, incoming);
    expect(merged.price).toEqual(detail('price', 95, true));
    expect(merged.performance).toEqual({
      dimensionId: 'performance', score: 45, reason: '持续负载降频', isManualLocked: false,
    });
  });

  it('保留手动锁定的零分及理由，更新未锁定项，保留未返回项并补齐新项', () => {
    const current = { a: detail('a', 0, true), b: detail('b', 20), c: detail('c', 60) };
    const incoming = {
      a: detail('a', 99),
      b: { ...detail('b', 120, true), reason: '横向比较' },
      d: detail('d', 70),
    };
    expect(mergeRecalibratedScores(current, incoming)).toEqual({
      a: detail('a', 0, true),
      b: { ...detail('b', 100), reason: '横向比较' },
      c: detail('c', 60),
      d: detail('d', 70),
    });
    expect(current.b.score).toBe(20);
    expect(incoming.b.score).toBe(120);
  });
});

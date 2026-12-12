import { describe, expect, it } from 'vitest';
import type { CandidateOption, Dimension } from '../types/decision';
import {
  LlmParseError,
  parseExtractCandidateResponse,
  parseRecalibrateCandidatesResponse,
} from './llmParser';
import { buildExtractCandidatePrompt, buildRecalibrateCandidatesPrompt } from './llmPrompts';

const dimensions: readonly Dimension[] = [
  { id: 'price', name: '价格', description: '预算适配度', extractionKeywords: ['售价'], weight: 8 },
  { id: 'storage', name: '容量', description: '存储空间', extractionKeywords: ['硬盘'], weight: 5 },
];

const extracted = {
  candidateName: ' 电脑 A ',
  extractedSpecs: [{ name: ' 硬盘 ', value: ' 512 GB ' }],
  scores: {
    price: { score: 120, reason: ' 低于预算 ', isManualLocked: true },
    storage: { score: -5, reason: '容量不足' },
    unknown: { score: 100, reason: '额外维度' },
  },
};

const firstCandidate: CandidateOption = {
  id: 'candidate-a',
  name: '电脑 A',
  rawText: '只在提取阶段使用的完整原文',
  extractedSpecs: [{ name: '硬盘', value: '512 GB' }],
  scores: {
    price: { dimensionId: 'price', score: 60, reason: '符合预算', isManualLocked: true },
    storage: { dimensionId: 'storage', score: 75, reason: '空间够用', isManualLocked: false },
  },
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-02T10:00:00Z',
};

const secondCandidate: CandidateOption = { ...firstCandidate, id: 'candidate-b', scores: {} };

describe('parseExtractCandidateResponse', () => {
  it('规范化文本、裁剪两端分数并只返回给定维度', () => {
    expect(parseExtractCandidateResponse(JSON.stringify(extracted), dimensions)).toEqual({
      candidateName: '电脑 A',
      extractedSpecs: [{ name: '硬盘', value: '512 GB' }],
      scores: {
        price: { dimensionId: 'price', score: 100, reason: '低于预算', isManualLocked: false },
        storage: { dimensionId: 'storage', score: 0, reason: '容量不足', isManualLocked: false },
      },
    });
  });

  it.each([
    ['Markdown 围栏', (json: string) => `\`\`\`json\n${json}\n\`\`\``],
    ['额外说明', (json: string) => `结果如下 [1] {说明}。\n${json}\n分析结束。`],
    ['带说明的 Markdown 围栏', (json: string) => `结果如下。\n\`\`\`JSON\n${json}\n\`\`\`\n分析结束。`],
  ])('接受%s并正确保留字符串中的引号和括号', (_, wrap) => {
    const candidateName = '电脑 "A" {升级版} [蓝色]';
    const json = JSON.stringify({ ...extracted, candidateName, extractedSpecs: [] });
    expect(parseExtractCandidateResponse(wrap(json), dimensions)).toMatchObject({
      candidateName,
      extractedSpecs: [],
    });
  });

  it('补齐名称、参数和缺失维度，接受数字字符串，截断过长理由', () => {
    const result = parseExtractCandidateResponse(JSON.stringify({
      scores: { price: { score: '82.5', reason: '字'.repeat(30) } },
    }), dimensions);
    expect(result.candidateName).toBe('未命名候选项');
    expect(result.extractedSpecs).toEqual([]);
    expect(result.scores.price).toMatchObject({ score: 82.5, reason: '字'.repeat(25) });
    expect(result.scores.storage).toMatchObject({ score: 50, isManualLocked: false });
  });

  it('忽略残缺参数，保留数值参数，非数字分数回退到中性值', () => {
    const result = parseExtractCandidateResponse(JSON.stringify({
      extractedSpecs: [null, { name: '硬盘', value: 512 }, { name: '空值' }],
      scores: { price: { score: '未知' }, storage: { score: 0 } },
    }), dimensions);
    expect(result.extractedSpecs).toEqual([{ name: '硬盘', value: '512' }]);
    expect(result.scores.price?.score).toBe(50);
    expect(result.scores.storage?.score).toBe(0);
    expect(result.scores.storage?.reason).toBeTruthy();
  });

  it('非法文本包含结构化中文提示', () => {
    expect(() => parseExtractCandidateResponse('非 JSON', dimensions)).toThrow(
      expect.objectContaining({ code: 'PARSE_ERROR', message: expect.stringMatching(/无法解析/) }),
    );
  });

  it.each(['', '{损坏的 JSON}', 'null', '[]', `\`\`\`json\n[${JSON.stringify(extracted)}]\n\`\`\``])(
    '拒绝无效或非对象 JSON %j',
    (raw) => expect(() => parseExtractCandidateResponse(raw, dimensions)).toThrow(LlmParseError),
  );
});

describe('parseRecalibrateCandidatesResponse', () => {
  it('应用有效评分，保留无效或缺失的旧评分，忽略未知 ID', () => {
    const response = {
      [firstCandidate.id]: {
        price: { score: 125, reason: '价格最低' },
        storage: { score: null, reason: ' ' },
        unknown: { score: 100, reason: '额外维度' },
      },
      unknown: { price: { score: 70, reason: '额外候选项' } },
    };

    expect(parseRecalibrateCandidatesResponse(JSON.stringify(response), dimensions, [firstCandidate, secondCandidate]))
      .toEqual({
        [firstCandidate.id]: {
          price: { dimensionId: 'price', score: 100, reason: '价格最低', isManualLocked: false },
          storage: firstCandidate.scores.storage,
        },
        [secondCandidate.id]: {
          price: expect.objectContaining({ score: 50 }),
          storage: expect.objectContaining({ score: 50 }),
        },
      });
    expect(firstCandidate.scores.price).toMatchObject({ score: 60, isManualLocked: true });
  });

  it('保留缺失候选项和格式错误维度的旧值，并接收新维度评分', () => {
    const response = `\`\`\`json\n{"candidate-a":null,"candidate-b":{"price":{"score":1e400,"reason":"无效分数"},"storage":{"score":72.5,"reason":"容量适中"}}}\n\`\`\``;
    expect(parseRecalibrateCandidatesResponse(response, dimensions, [firstCandidate, secondCandidate])).toEqual({
      [firstCandidate.id]: firstCandidate.scores,
      [secondCandidate.id]: {
        price: expect.objectContaining({ score: 50 }),
        storage: { dimensionId: 'storage', score: 72.5, reason: '容量适中', isManualLocked: false },
      },
    });
  });

  it('拒绝无法解析的重算响应', () => {
    expect(() => parseRecalibrateCandidatesResponse('暂时无法评分。', dimensions, [firstCandidate]))
      .toThrow(LlmParseError);
  });
});

describe('评分提示词', () => {
  it('提供提取关键词、原文和提取响应格式', () => {
    const prompt = buildExtractCandidatePrompt('办公选购', dimensions, '电脑 "A"\n硬盘 512 GB');
    expect(prompt).toContain('{"candidateName":"候选项名称","extractedSpecs":');
    expect(prompt).toContain('最多 25 字');
    expect(prompt).toContain('0 到 100');
    expect(JSON.parse(prompt.slice(prompt.indexOf('\n{\n') + 1))).toMatchObject({
      scene: '办公选购',
      dimensions: [{ id: 'price', extractionKeywords: ['售价'] }, { id: 'storage', extractionKeywords: ['硬盘'] }],
      text: '电脑 "A"\n硬盘 512 GB',
    });
  });

  it('仅传入比较所需的候选项 ID、名称和参数', () => {
    const prompt = buildRecalibrateCandidatesPrompt('办公选购', dimensions, [firstCandidate]);
    expect(prompt).toContain('{"候选项 ID":{"维度 ID":{"score":80,"reason":"评分依据"}}}');
    expect(JSON.parse(prompt.slice(prompt.indexOf('\n{\n') + 1))).toEqual({
      scene: '办公选购',
      dimensions: dimensions.map(({ id, name, description, extractionKeywords }) => ({
        id, name, description, extractionKeywords,
      })),
      candidates: [{ id: firstCandidate.id, name: firstCandidate.name, extractedSpecs: firstCandidate.extractedSpecs }],
    });
  });
});

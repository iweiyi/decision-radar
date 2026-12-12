import { clampScore } from '../domain/decisionHelpers';
import type { CandidateOption, Dimension, DimensionScore, ExtractedSpec } from '../types/decision';

export class LlmParseError extends Error {
  readonly code = 'PARSE_ERROR';

  constructor(message = '无法解析模型返回的评分结果，请重试。') {
    super(message);
    this.name = 'LlmParseError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readOwn(record: unknown, key: string): unknown {
  return isRecord(record) && Object.hasOwn(record, key) ? record[key] : undefined;
}

function tryParseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function findEmbeddedObject(text: string): Record<string, unknown> | undefined {
  let start = 0;
  let depth = 0;
  let inString = false;

  for (let index = 0; index < text.length; index++) {
    const character = text[index];

    if (depth === 0) {
      if (character === '{' || character === '[') {
        start = index;
        depth = 1;
      }
    } else if (inString) {
      if (character === '\\') index++;
      else if (character === '"') inString = false;
    } else if (character === '"') {
      inString = true;
    } else if (character === '{' || character === '[') {
      depth++;
    } else if (character === '}' || character === ']') {
      depth--;
      if (depth === 0) {
        const parsed = tryParseJson(text.slice(start, index + 1));
        if (isRecord(parsed)) return parsed;
      }
    }
  }

  return undefined;
}

function parseObject(raw: string): Record<string, unknown> {
  const text = raw.trim();
  const json = tryParseJson(text);
  const value = json === undefined ? findEmbeddedObject(text) : json;
  if (!isRecord(value)) throw new LlmParseError();
  return value;
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' ? value.trim() || undefined : undefined;
}

function parseSpec(value: unknown): ExtractedSpec[] {
  const name = nonEmptyString(readOwn(value, 'name'));
  const raw = readOwn(value, 'value');
  const spec = Number.isFinite(raw) ? String(raw) : nonEmptyString(raw);
  return name && spec ? [{ name, value: spec }] : [];
}

function parseScores(
  raw: unknown,
  dimensions: readonly Dimension[],
  previous?: CandidateOption['scores'],
): CandidateOption['scores'] {
  return Object.fromEntries(dimensions.map(({ id }): [string, DimensionScore] => {
    const item = readOwn(raw, id);
    const value = readOwn(item, 'score');
    const number = typeof value === 'string' && value.trim() ? Number(value) : value;
    if (typeof number !== 'number' || !Number.isFinite(number)) {
      const existing = previous && Object.hasOwn(previous, id) ? previous[id] : undefined;
      return [id, existing ?? { dimensionId: id, score: 50, reason: '信息不足', isManualLocked: false }];
    }
    const reason = nonEmptyString(readOwn(item, 'reason')) ?? '模型未提供理由';
    return [id, {
      dimensionId: id, score: clampScore(number), isManualLocked: false,
      reason: [...reason.replace(/\s+/g, ' ')].slice(0, 25).join(''),
    }];
  }));
}

export function parseExtractCandidateResponse(
  raw: string,
  dimensions: readonly Dimension[],
): { candidateName: string; extractedSpecs: ExtractedSpec[]; scores: CandidateOption['scores'] } {
  const response = parseObject(raw);
  if (!['candidateName', 'extractedSpecs', 'scores'].some(key => Object.hasOwn(response, key))) {
    throw new LlmParseError();
  }
  return {
    candidateName: nonEmptyString(response.candidateName) ?? '未命名候选项',
    extractedSpecs: Array.isArray(response.extractedSpecs) ? response.extractedSpecs.flatMap(parseSpec) : [],
    scores: parseScores(response.scores, dimensions),
  };
}

export function parseRecalibrateCandidatesResponse(
  raw: string,
  dimensions: readonly Dimension[],
  candidates: readonly CandidateOption[],
): Record<string, CandidateOption['scores']> {
  const response = parseObject(raw);
  if (candidates.length && !candidates.some(({ id }) => Object.hasOwn(response, id))) {
    throw new LlmParseError('无法解析重校准结果，未找到对应的候选项。');
  }
  return Object.fromEntries(candidates.map(({ id, scores }) => [
    id, parseScores(readOwn(response, id), dimensions, scores),
  ]));
}

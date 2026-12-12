/**
 * Opta 核心领域数据模型定义
 * 仅保留纯类型与领域边界常量，不包含运行时副作用。
 */

export const DIMENSION_WEIGHT_MIN = 0;
export const DIMENSION_WEIGHT_MAX = 10;

export const DIMENSION_SCORE_MIN = 0;
export const DIMENSION_SCORE_MAX = 100;

export const DIMENSION_MIN_COUNT = 3;
export const DIMENSION_MAX_COUNT = 8;

export const STORAGE_KEY_PREFIX = 'opta_';

export type TemplateIconId =
  | 'smartphone'
  | 'home'
  | 'laptop'
  | 'car'
  | 'briefcase'
  | 'compass'
  | (string & {});

/** 评估维度定义与当前权重配置 */
export interface Dimension {
  id: string;
  name: string;
  description: string;
  /** 期望从原始文本中抽取的参数提示关键词 */
  extractionKeywords: string[];
  /** 当前权重值，有效范围 0 到 10 */
  weight: number;
}

/** 从候选项文本中抽取出的结构化参数条目 */
export interface ExtractedSpec {
  name: string;
  value: string;
}

/** 单个候选项在某一维度下的评分详情 */
export interface DimensionScore {
  dimensionId: string;
  /** 评分值，有效范围 0 到 100 */
  score: number;
  /** 一句话打分依据 */
  reason: string;
  /** 是否被用户手动锁定，锁定后不被自动重算覆盖 */
  isManualLocked: boolean;
}

export interface NormalizedWeight {
  dimensionId: string;
  ratio: number;
  /** 仅供展示，评分使用未取整的 ratio */
  percentage: number;
}

export interface CandidateRanking {
  candidate: CandidateOption;
  score: number;
  rank: number;
  gapToFirst: number;
}

/** 参与对比的候选项实体 */
export interface CandidateOption {
  id: string;
  name: string;
  /** 用户粘贴的原始商品或方案文本 */
  rawText: string;
  extractedSpecs: ExtractedSpec[];
  /** 按 dimensionId 索引的维度评分映射表 */
  scores: Record<string, DimensionScore>;
  /** ISO-8601 创建时间字符串 */
  createdAt: string;
  /** ISO-8601 最后更新时间字符串 */
  updatedAt: string;
}

/** 预置或自定义的决策对比模板 */
export interface DecisionTemplate {
  id: string;
  name: string;
  description: string;
  icon: TemplateIconId;
  dimensions: Dimension[];
  defaultCandidates?: CandidateOption[];
}

/** 模型服务连接配置（后续接入 AI 能力时使用） */
export interface ApiConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  timeoutMs: number;
}

/** 决策对比核心持久化状态 */
export interface DecisionState {
  selectedTemplateId: string;
  dimensions: Dimension[];
  candidates: CandidateOption[];
  /** 在雷达图中隐藏显示的候选项 id 集合（保持唯一性且天然支持 JSON 持久化） */
  hiddenCandidateIds: string[];
}

/** 新增候选项时的输入载荷 */
export interface CreateCandidateInput {
  id?: string;
  name: string;
  rawText?: string;
  extractedSpecs?: ExtractedSpec[];
  scores?: Record<string, DimensionScore>;
}

/** 更新候选项时的局部载荷 */
export interface UpdateCandidatePatch {
  name?: string;
  rawText?: string;
  extractedSpecs?: ExtractedSpec[];
  scores?: Record<string, DimensionScore>;
}

/** 新增自定义维度时的输入载荷 */
export interface CreateDimensionInput {
  id?: string;
  name: string;
  description?: string;
  extractionKeywords?: string[];
  weight?: number;
}

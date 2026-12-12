import {
  DIMENSION_MAX_COUNT,
  DIMENSION_MIN_COUNT,
  type CandidateOption,
  type Dimension,
} from '../types/decision';
import { clampNumber, clampScore } from './decisionHelpers';

export const RADAR_MIN_DIMENSIONS = DIMENSION_MIN_COUNT;
export const RADAR_MAX_DIMENSIONS = DIMENSION_MAX_COUNT;
export const RADAR_MAX_CANDIDATES = 6;
export const RADAR_GRID_LEVELS = [20, 40, 60, 80, 100] as const;
export const RADAR_ANIMATION_DURATION_MS = 220;

export interface Point2D {
  x: number;
  y: number;
}

export type LabelTextAlign = 'left' | 'center' | 'right';
export type LabelVerticalAlign = 'top' | 'middle' | 'bottom';

export interface LabelAlignment {
  textAlign: LabelTextAlign;
  verticalAlign: LabelVerticalAlign;
}

export interface RadarSeriesPalette {
  readonly id: string;
  readonly stroke: string;
  readonly fill: string;
  readonly fillCenter: string;
  readonly point: string;
  readonly accent: string;
  readonly badgeBg: string;
  readonly badgeText: string;
}

/**
 * 最多 6 个候选项的高区分度配色。
 * 首位呼应 Opta 图标的深靛蓝 (#2B32B2) 与青绿 (#22D3EE) 高亮层次。
 */
export const RADAR_CANDIDATE_PALETTE: readonly RadarSeriesPalette[] = [
  {
    id: 'opta-indigo',
    stroke: '#2B32B2',
    fill: 'rgba(43, 50, 178, 0.22)',
    fillCenter: 'rgba(34, 211, 238, 0.26)',
    point: '#2B32B2',
    accent: '#22D3EE',
    badgeBg: '#EEF0FF',
    badgeText: '#2B32B2',
  },
  {
    id: 'emerald-mint',
    stroke: '#059669',
    fill: 'rgba(52, 211, 153, 0.22)',
    fillCenter: 'rgba(52, 211, 153, 0.10)',
    point: '#10B981',
    accent: '#34D399',
    badgeBg: '#ECFDF5',
    badgeText: '#047857',
  },
  {
    id: 'amber-coral',
    stroke: '#EA580C',
    fill: 'rgba(249, 115, 22, 0.18)',
    fillCenter: 'rgba(251, 146, 60, 0.10)',
    point: '#F97316',
    accent: '#FB923C',
    badgeBg: '#FFF7ED',
    badgeText: '#C2410C',
  },
  {
    id: 'rose-magenta',
    stroke: '#DB2777',
    fill: 'rgba(236, 72, 153, 0.17)',
    fillCenter: 'rgba(244, 114, 182, 0.10)',
    point: '#EC4899',
    accent: '#F472B6',
    badgeBg: '#FDF2F8',
    badgeText: '#BE185D',
  },
  {
    id: 'sky-azure',
    stroke: '#0284C7',
    fill: 'rgba(14, 165, 233, 0.18)',
    fillCenter: 'rgba(56, 189, 248, 0.10)',
    point: '#0EA5E9',
    accent: '#38BDF8',
    badgeBg: '#F0F9FF',
    badgeText: '#0369A1',
  },
  {
    id: 'violet-plum',
    stroke: '#7C3AED',
    fill: 'rgba(139, 92, 246, 0.18)',
    fillCenter: 'rgba(167, 139, 250, 0.10)',
    point: '#8B5CF6',
    accent: '#A78BFA',
    badgeBg: '#F5F3FF',
    badgeText: '#6D28D9',
  },
] as const;

export interface RadarLayout {
  width: number;
  height: number;
  center: Point2D;
  radius: number;
  horizontalPadding: number;
  verticalPadding: number;
  labelOffset: number;
  edgeMargin: number;
  compact: boolean;
}

export interface RadarAxisGeometry {
  index: number;
  dimensionId: string;
  angle: number;
  cos: number;
  sin: number;
  outerPoint: Point2D;
  labelPoint: Point2D;
  textAlign: LabelTextAlign;
  verticalAlign: LabelVerticalAlign;
  maxLabelWidth: number;
}

export interface RadarGridRing {
  level: number;
  ratio: number;
  points: Point2D[];
}

export interface RadarHitResult {
  dimensionIndex: number;
  dimensionId: string;
  distance: number;
  anchor: Point2D;
}

export interface PopoverPlacement {
  left: number;
  top: number;
}

/** 根据候选项序号获取对应配色，超出 6 项时安全循环 */
export function getCandidatePalette(index: number): RadarSeriesPalette {
  const count = RADAR_CANDIDATE_PALETTE.length;
  const safeIndex = Number.isFinite(index) ? Math.trunc(index) : 0;
  const normalized = ((safeIndex % count) + count) % count;
  return RADAR_CANDIDATE_PALETTE[normalized]!;
}

/**
 * 计算第 index 个维度轴的角度（弧度）。
 * 第 0 轴从正上方 (-PI / 2) 开始，按顺时针等角分布。
 */
export function computeAxisAngle(index: number, totalDimensions: number): number {
  if (!Number.isFinite(totalDimensions) || totalDimensions <= 0) {
    return -Math.PI / 2;
  }
  const safeIndex = Number.isFinite(index) ? index : 0;
  return -Math.PI / 2 + (safeIndex * Math.PI * 2) / totalDimensions;
}

/** 极坐标转画布直角坐标 */
export function polarToCartesian(center: Point2D, radius: number, angle: number): Point2D {
  const safeRadius = Number.isFinite(radius) ? radius : 0;
  return {
    x: center.x + safeRadius * Math.cos(angle),
    y: center.y + safeRadius * Math.sin(angle),
  };
}

/**
 * 根据维度轴角度所在象限自动决定标签的水平和垂直对齐方向，
 * 避免顶部、底部与左右两侧文字向内遮挡雷达或向外溢出。
 */
export function resolveLabelAlignment(angle: number): LabelAlignment {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  const horizontalDeadzone = 0.18;
  const verticalDeadzone = 0.35;

  let textAlign: LabelTextAlign;
  if (Math.abs(cos) <= horizontalDeadzone) {
    textAlign = 'center';
  } else if (cos > 0) {
    textAlign = 'left';
  } else {
    textAlign = 'right';
  }

  let verticalAlign: LabelVerticalAlign;
  if (Math.abs(sin) <= verticalDeadzone) {
    verticalAlign = 'middle';
  } else if (sin < 0) {
    verticalAlign = 'bottom';
  } else {
    verticalAlign = 'top';
  }

  return { textAlign, verticalAlign };
}

/**
 * 根据容器宽度自适应计算画布尺寸、中心点、半径与安全边距。
 * 针对 390px 窄屏（卡片内宽约 320-358px）预留充足左右与上下标签空间。
 */
export function computeRadarLayout(containerWidth: number, maxHeight?: number): RadarLayout {
  const safeWidth = Math.max(
    240,
    Math.round(Number.isFinite(containerWidth) && containerWidth > 0 ? containerWidth : 320),
  );
  const compact = safeWidth < 360;
  const edgeMargin = compact ? 6 : 8;
  const labelOffset = compact ? 10 : 12;
  const horizontalPadding = Math.round(clampNumber(safeWidth * 0.235, 74, 104));
  const verticalPadding = compact ? 50 : 56;

  let radius = clampNumber(safeWidth / 2 - horizontalPadding, 46, 134);
  let height = Math.round(radius * 2 + verticalPadding * 2);

  if (maxHeight !== undefined && Number.isFinite(maxHeight) && maxHeight > 0) {
    const clampedHeight = Math.max(verticalPadding * 2 + 80, Math.round(maxHeight));
    if (height > clampedHeight) {
      height = clampedHeight;
      radius = Math.max(40, Math.min(radius, height / 2 - verticalPadding));
    }
  }

  return {
    width: safeWidth,
    height,
    center: {
      x: safeWidth / 2,
      y: height / 2,
    },
    radius,
    horizontalPadding,
    verticalPadding,
    labelOffset,
    edgeMargin,
    compact,
  };
}

/** 计算每个维度轴的外圈顶点、标签锚点、对齐方式与最大可用文字宽度 */
export function computeAxisGeometries(
  dimensions: readonly Pick<Dimension, 'id'>[],
  layout: RadarLayout,
): RadarAxisGeometry[] {
  const count = dimensions.length;
  if (count === 0) {
    return [];
  }

  const labelRadius = layout.radius + layout.labelOffset;
  const minX = layout.edgeMargin;
  const maxX = Math.max(minX, layout.width - layout.edgeMargin);
  const minY = layout.edgeMargin + 16;
  const maxY = Math.max(minY, layout.height - layout.edgeMargin - 16);

  return dimensions.map((dimension, index) => {
    const angle = computeAxisAngle(index, count);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const outerPoint = polarToCartesian(layout.center, layout.radius, angle);
    const rawLabelPoint = polarToCartesian(layout.center, labelRadius, angle);
    const labelPoint: Point2D = {
      x: clampNumber(rawLabelPoint.x, minX, maxX),
      y: clampNumber(rawLabelPoint.y, minY, maxY),
    };
    const { textAlign, verticalAlign } = resolveLabelAlignment(angle);

    let maxLabelWidth: number;
    if (textAlign === 'left') {
      maxLabelWidth = Math.max(40, layout.width - layout.edgeMargin - labelPoint.x);
    } else if (textAlign === 'right') {
      maxLabelWidth = Math.max(40, labelPoint.x - layout.edgeMargin);
    } else {
      const halfSpan = Math.min(
        labelPoint.x - layout.edgeMargin,
        layout.width - layout.edgeMargin - labelPoint.x,
      );
      maxLabelWidth = Math.max(76, halfSpan * 2);
    }

    return {
      index,
      dimensionId: dimension.id,
      angle,
      cos,
      sin,
      outerPoint,
      labelPoint,
      textAlign,
      verticalAlign,
      maxLabelWidth,
    };
  });
}

/** 生成 20 / 40 / 60 / 80 / 100 同心多边形网格环顶点 */
export function computeGridRings(
  dimensionCount: number,
  center: Point2D,
  radius: number,
  levels: readonly number[] = RADAR_GRID_LEVELS,
): RadarGridRing[] {
  if (dimensionCount < RADAR_MIN_DIMENSIONS || radius <= 0) {
    return [];
  }

  return levels.map((level) => {
    const clampedLevel = clampScore(level);
    const ratio = clampedLevel / 100;
    const ringRadius = radius * ratio;
    const points: Point2D[] = [];
    for (let index = 0; index < dimensionCount; index++) {
      points.push(polarToCartesian(center, ringRadius, computeAxisAngle(index, dimensionCount)));
    }
    return {
      level: clampedLevel,
      ratio,
      points,
    };
  });
}

/** 提取候选项在指定维度顺序下的规范化分数数组 (0..100) */
export function extractCandidateScores(
  candidate: CandidateOption,
  dimensions: readonly Pick<Dimension, 'id'>[],
): number[] {
  return dimensions.map((dimension) => clampScore(candidate.scores[dimension.id]?.score ?? 0));
}

/** 将规范化后的分数数组映射为多边形顶点坐标，可选 scale 用于显隐动效 */
export function computeCandidatePolygonPoints(
  scores: readonly number[],
  center: Point2D,
  radius: number,
  scale = 1,
): Point2D[] {
  const count = scores.length;
  if (count === 0) {
    return [];
  }

  const safeScale = clampNumber(scale, 0, 1);
  return scores.map((score, index) => {
    const ratio = clampScore(score) / 100;
    const angle = computeAxisAngle(index, count);
    return polarToCartesian(center, radius * ratio * safeScale, angle);
  });
}

/** 三次缓出曲线，用于约 220ms 的顶点平滑过渡 */
export function easeOutCubic(progress: number): number {
  const t = clampNumber(progress, 0, 1);
  return 1 - (1 - t) ** 3;
}

/** 按缓动进度在两个数值之间插值 */
export function interpolateNumber(from: number, to: number, progress: number): number {
  const eased = easeOutCubic(progress);
  return from + (to - from) * eased;
}

/** 对维度分数数组做平滑插值，维度数量变化时缺失起点默认从 0 展开 */
export function interpolateScores(
  from: readonly number[],
  to: readonly number[],
  progress: number,
): number[] {
  const eased = easeOutCubic(progress);
  return to.map((target, index) => {
    const start = clampScore(from[index] ?? 0);
    const end = clampScore(target);
    return clampScore(start + (end - start) * eased);
  });
}

/** 计算点到线段的最短欧氏距离 */
export function pointToSegmentDistance(point: Point2D, start: Point2D, end: Point2D): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSq = dx * dx + dy * dy;

  if (lengthSq === 0) {
    return Math.hypot(point.x - start.x, point.y - start.y);
  }

  const t = clampNumber(
    ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSq,
    0,
    1,
  );
  const projX = start.x + t * dx;
  const projY = start.y + t * dy;
  return Math.hypot(point.x - projX, point.y - projY);
}

/**
 * 命中检测：判断点击或触摸点是否落在某个维度轴、外圈顶点或标签热区内。
 * 命中多个候选区域时返回距离最近的一个维度；未命中返回 null。
 */
export function findHitDimension(
  point: Point2D,
  axes: readonly RadarAxisGeometry[],
  center: Point2D,
  hitTolerance = 24,
): RadarHitResult | null {
  if (axes.length === 0 || !Number.isFinite(hitTolerance) || hitTolerance <= 0) {
    return null;
  }

  const axisTolerance = hitTolerance * 0.78;
  const labelTolerance = hitTolerance * 0.92;

  let best: RadarHitResult | null = null;

  for (const axis of axes) {
    // 从略偏离中心处开始判定轴线，避免中心汇聚点误触
    const innerStart: Point2D = {
      x: center.x + (axis.outerPoint.x - center.x) * 0.12,
      y: center.y + (axis.outerPoint.y - center.y) * 0.12,
    };

    const vertexDistance = Math.hypot(
      point.x - axis.outerPoint.x,
      point.y - axis.outerPoint.y,
    );
    const axisDistance = pointToSegmentDistance(point, innerStart, axis.outerPoint);
    const labelDistance = Math.hypot(
      point.x - axis.labelPoint.x,
      point.y - axis.labelPoint.y,
    );

    const matchedDistances: number[] = [];
    if (vertexDistance <= hitTolerance) {
      matchedDistances.push(vertexDistance);
    }
    if (axisDistance <= axisTolerance) {
      matchedDistances.push(axisDistance);
    }
    if (labelDistance <= labelTolerance) {
      matchedDistances.push(labelDistance);
    }

    if (matchedDistances.length === 0) {
      continue;
    }

    const bestAxisDistance = Math.min(...matchedDistances);
    if (!best || bestAxisDistance < best.distance) {
      best = {
        dimensionIndex: axis.index,
        dimensionId: axis.dimensionId,
        distance: bestAxisDistance,
        anchor: axis.outerPoint,
      };
    }
  }

  return best;
}

/**
 * 计算维度详情浮层在画布容器内的安全定位，确保在窄屏下绝不超出容器边界。
 */
export function computePopoverPlacement(
  anchor: Point2D,
  containerWidth: number,
  containerHeight: number,
  popoverWidth: number,
  popoverHeight: number,
  margin = 8,
): PopoverPlacement {
  const safeMargin = Math.max(0, margin);
  const maxLeft = Math.max(safeMargin, containerWidth - popoverWidth - safeMargin);
  const maxTop = Math.max(safeMargin, containerHeight - popoverHeight - safeMargin);

  // 水平优先靠近锚点偏内侧展示，垂直优先放在锚点上方或下方以免遮挡顶点
  const horizontalOffset = anchor.x > containerWidth / 2 ? -popoverWidth - 10 : 10;
  const preferredLeft =
    Math.abs(anchor.x - containerWidth / 2) < 28
      ? anchor.x - popoverWidth / 2
      : anchor.x + horizontalOffset;

  const preferredTop =
    anchor.y > containerHeight * 0.55
      ? anchor.y - popoverHeight - 12
      : anchor.y + 12;

  return {
    left: Math.round(clampNumber(preferredLeft, safeMargin, maxLeft)),
    top: Math.round(clampNumber(preferredTop, safeMargin, maxTop)),
  };
}

import { describe, expect, it } from 'vitest';
import type { Dimension } from '../types/decision';
import { createCandidateOption } from './decisionHelpers';
import {
  RADAR_CANDIDATE_PALETTE,
  RADAR_GRID_LEVELS,
  computeAxisAngle,
  computeAxisGeometries,
  computeCandidatePolygonPoints,
  computeGridRings,
  computePopoverPlacement,
  computeRadarLayout,
  easeOutCubic,
  extractCandidateScores,
  findHitDimension,
  getCandidatePalette,
  interpolateNumber,
  interpolateScores,
  pointToSegmentDistance,
  polarToCartesian,
  resolveLabelAlignment,
} from './radarGeometry';

function makeDimensions(count: number): Dimension[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `dim-${index}`,
    name: `维度${index + 1}`,
    description: '',
    extractionKeywords: [],
    weight: 5,
  }));
}

describe('radarGeometry polar & angle math', () => {
  it('第 0 轴朝正上方 (-PI/2)，其余维度顺时针等角分布', () => {
    expect(computeAxisAngle(0, 4)).toBeCloseTo(-Math.PI / 2, 6);
    expect(computeAxisAngle(1, 4)).toBeCloseTo(0, 6);
    expect(computeAxisAngle(2, 4)).toBeCloseTo(Math.PI / 2, 6);
    expect(computeAxisAngle(3, 4)).toBeCloseTo(Math.PI, 6);
    expect(computeAxisAngle(0, 0)).toBeCloseTo(-Math.PI / 2, 6);
  });

  it('polarToCartesian 准确换算四个正方向坐标', () => {
    const center = { x: 150, y: 150 };
    const top = polarToCartesian(center, 100, -Math.PI / 2);
    const right = polarToCartesian(center, 100, 0);
    const bottom = polarToCartesian(center, 100, Math.PI / 2);
    const left = polarToCartesian(center, 100, Math.PI);

    expect(top.x).toBeCloseTo(150, 5);
    expect(top.y).toBeCloseTo(50, 5);
    expect(right.x).toBeCloseTo(250, 5);
    expect(right.y).toBeCloseTo(150, 5);
    expect(bottom.x).toBeCloseTo(150, 5);
    expect(bottom.y).toBeCloseTo(250, 5);
    expect(left.x).toBeCloseTo(50, 5);
    expect(left.y).toBeCloseTo(150, 5);
  });
});

describe('radarGeometry label alignment & responsive layout', () => {
  it('按象限自动决定水平与垂直对齐方向', () => {
    expect(resolveLabelAlignment(-Math.PI / 2)).toEqual({
      textAlign: 'center',
      verticalAlign: 'bottom',
    });
    expect(resolveLabelAlignment(Math.PI / 2)).toEqual({
      textAlign: 'center',
      verticalAlign: 'top',
    });
    expect(resolveLabelAlignment(0)).toEqual({
      textAlign: 'left',
      verticalAlign: 'middle',
    });
    expect(resolveLabelAlignment(Math.PI)).toEqual({
      textAlign: 'right',
      verticalAlign: 'middle',
    });
    expect(resolveLabelAlignment(-Math.PI / 4)).toEqual({
      textAlign: 'left',
      verticalAlign: 'bottom',
    });
    expect(resolveLabelAlignment((3 * Math.PI) / 4)).toEqual({
      textAlign: 'right',
      verticalAlign: 'top',
    });
  });

  it('在 390px 窄屏（约 326px 容器）及 3..8 维度下保留安全边距且标签不越界', () => {
    const narrowLayout = computeRadarLayout(326);
    expect(narrowLayout.compact).toBe(true);
    expect(narrowLayout.width).toBe(326);
    expect(narrowLayout.radius).toBeGreaterThanOrEqual(70);

    for (let count = 3; count <= 8; count++) {
      const axes = computeAxisGeometries(makeDimensions(count), narrowLayout);
      expect(axes).toHaveLength(count);
      for (const axis of axes) {
        expect(axis.labelPoint.x).toBeGreaterThanOrEqual(narrowLayout.edgeMargin);
        expect(axis.labelPoint.x).toBeLessThanOrEqual(
          narrowLayout.width - narrowLayout.edgeMargin,
        );
        expect(axis.labelPoint.y).toBeGreaterThanOrEqual(narrowLayout.edgeMargin);
        expect(axis.labelPoint.y).toBeLessThanOrEqual(
          narrowLayout.height - narrowLayout.edgeMargin,
        );
        expect(axis.maxLabelWidth).toBeGreaterThanOrEqual(55);
      }
    }
  });

  it('支持 maxHeight 限制并安全处理异常容器宽度', () => {
    const capped = computeRadarLayout(440, 220);
    expect(capped.height).toBeLessThanOrEqual(220);
    expect(capped.radius).toBeGreaterThanOrEqual(40);

    const fallback = computeRadarLayout(Number.NaN);
    expect(fallback.width).toBe(320);
    expect(fallback.radius).toBeGreaterThan(0);
  });
});

describe('radarGeometry grid rings & candidate polygons', () => {
  it('生成 20/40/60/80/100 五层同心多边形网格', () => {
    const center = { x: 160, y: 140 };
    const rings = computeGridRings(5, center, 100);

    expect(rings.map((ring) => ring.level)).toEqual([...RADAR_GRID_LEVELS]);
    expect(rings).toHaveLength(5);

    const innerRing = rings[0]!;
    const outerRing = rings[4]!;
    expect(innerRing.points).toHaveLength(5);
    expect(innerRing.points[0]!.y).toBeCloseTo(120, 5);
    expect(outerRing.points[0]!.y).toBeCloseTo(40, 5);

    expect(computeGridRings(2, center, 100)).toEqual([]);
  });

  it('候选项分数裁剪至 0..100，缺失分数归零，支持缩放系数', () => {
    const dims = makeDimensions(4);
    const cand = createCandidateOption(
      {
        id: 'c1',
        name: 'A',
        scores: {
          'dim-0': { dimensionId: 'dim-0', score: 120, reason: '', isManualLocked: false },
          'dim-1': { dimensionId: 'dim-1', score: 50, reason: '', isManualLocked: false },
          'dim-2': { dimensionId: 'dim-2', score: -20, reason: '', isManualLocked: false },
        },
      },
      '2026-01-01T00:00:00.000Z',
      'c1',
    );

    const scores = extractCandidateScores(cand, dims);
    expect(scores).toEqual([100, 50, 0, 0]);

    const center = { x: 100, y: 100 };
    const fullPoints = computeCandidatePolygonPoints(scores, center, 80, 1);
    expect(fullPoints[0]!.y).toBeCloseTo(20, 5);
    expect(fullPoints[1]!.x).toBeCloseTo(140, 5);
    expect(fullPoints[2]!).toEqual(center);

    const halfScale = computeCandidatePolygonPoints(scores, center, 80, 0.5);
    expect(halfScale[0]!.y).toBeCloseTo(60, 5);
  });
});

describe('radarGeometry animation interpolation', () => {
  it('easeOutCubic 在边界精确到达 0 和 1，中段快出慢收', () => {
    expect(easeOutCubic(-0.2)).toBe(0);
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875, 6);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(1.5)).toBe(1);
  });

  it('interpolateNumber 与 interpolateScores 支持平滑过渡及维度增减', () => {
    expect(interpolateNumber(0, 100, 0)).toBe(0);
    expect(interpolateNumber(0, 100, 0.5)).toBeCloseTo(87.5, 5);
    expect(interpolateNumber(0, 100, 1)).toBe(100);

    const mid = interpolateScores([20, 80], [100, 40, 60], 0.5);
    expect(mid[0]).toBeCloseTo(90, 5);
    expect(mid[1]).toBeCloseTo(45, 5);
    expect(mid[2]).toBeCloseTo(52.5, 5);
  });
});

describe('radarGeometry hit detection & popover placement', () => {
  it('准确计算点到线段的最短距离', () => {
    expect(pointToSegmentDistance({ x: 5, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBeCloseTo(
      3,
      5,
    );
    expect(pointToSegmentDistance({ x: 15, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBeCloseTo(
      5,
      5,
    );
    expect(pointToSegmentDistance({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 0, y: 0 })).toBeCloseTo(
      5,
      5,
    );
  });

  it('命中顶点、轴线和标签附近区域，远离雷达区域时返回 null', () => {
    const layout = computeRadarLayout(340);
    const axes = computeAxisGeometries(makeDimensions(5), layout);

    // 命中第 0 轴顶点附近
    const topAxis = axes[0]!;
    const hitVertex = findHitDimension(
      { x: topAxis.outerPoint.x + 6, y: topAxis.outerPoint.y + 4 },
      axes,
      layout.center,
    );
    expect(hitVertex?.dimensionId).toBe('dim-0');
    expect(hitVertex?.dimensionIndex).toBe(0);

    // 命中第 2 轴中段
    const axis2 = axes[2]!;
    const midAxis2 = {
      x: (layout.center.x + axis2.outerPoint.x) / 2,
      y: (layout.center.y + axis2.outerPoint.y) / 2,
    };
    const hitMid = findHitDimension(midAxis2, axes, layout.center);
    expect(hitMid?.dimensionId).toBe('dim-2');

    // 命中第 4 轴标签位置
    const axis4 = axes[4]!;
    const hitLabel = findHitDimension(axis4.labelPoint, axes, layout.center);
    expect(hitLabel?.dimensionId).toBe('dim-4');

    // 点击画布角落空白处未命中
    expect(findHitDimension({ x: 2, y: 2 }, axes, layout.center)).toBeNull();
  });

  it('浮层定位始终约束在容器安全边界内', () => {
    const containerW = 326;
    const containerH = 276;
    const popW = 196;
    const popH = 110;

    const anchors = [
      { x: 163, y: 30 },
      { x: 310, y: 140 },
      { x: 20, y: 260 },
      { x: 163, y: 260 },
    ];

    for (const anchor of anchors) {
      const pos = computePopoverPlacement(anchor, containerW, containerH, popW, popH, 8);
      expect(pos.left).toBeGreaterThanOrEqual(8);
      expect(pos.left + popW).toBeLessThanOrEqual(containerW - 8);
      expect(pos.top).toBeGreaterThanOrEqual(8);
      expect(pos.top + popH).toBeLessThanOrEqual(containerH - 8);
    }
  });
});

describe('radarGeometry candidate palette', () => {
  it('提供 6 套高区分度配色，首位呼应 Opta 品牌色并支持循环索引', () => {
    expect(RADAR_CANDIDATE_PALETTE).toHaveLength(6);
    const strokes = new Set(RADAR_CANDIDATE_PALETTE.map((item) => item.stroke));
    expect(strokes.size).toBe(6);

    const first = getCandidatePalette(0);
    expect(first.stroke).toBe('#2B32B2');
    expect(first.accent).toBe('#22D3EE');

    expect(getCandidatePalette(6)).toEqual(first);
    expect(getCandidatePalette(-1)).toEqual(RADAR_CANDIDATE_PALETTE[5]);
  });
});

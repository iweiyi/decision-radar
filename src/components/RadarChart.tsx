import { EyeOff, Radar, X } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import {
  RADAR_ANIMATION_DURATION_MS,
  RADAR_GRID_LEVELS,
  RADAR_MAX_DIMENSIONS,
  RADAR_MIN_DIMENSIONS,
  computeAxisGeometries,
  computeCandidatePolygonPoints,
  computeGridRings,
  computePopoverPlacement,
  computeRadarLayout,
  extractCandidateScores,
  findHitDimension,
  getCandidatePalette,
  interpolateNumber,
  interpolateScores,
  polarToCartesian,
  type RadarAxisGeometry,
  type RadarLayout,
} from '../domain/radarGeometry';
import { normalizeWeights } from '../domain/scoring';
import type { CandidateOption, Dimension, NormalizedWeight } from '../types/decision';

export interface RadarChartProps {
  dimensions: readonly Dimension[];
  candidates: readonly CandidateOption[];
  hiddenCandidateIds: readonly string[];
  onToggleCandidateVisibility: (candidateId: string) => void;
  className?: string;
}

interface CandidateTrack {
  id: string;
  paletteIndex: number;
  scores: number[];
  opacity: number;
  scale: number;
}

interface AnimationSnapshot {
  dimensionCount: number;
  tracks: CandidateTrack[];
  weightRatios: number[];
}

interface AnimationTransition {
  startTime: number;
  duration: number;
  from: AnimationSnapshot;
  to: AnimationSnapshot;
}

const CANVAS_FONT_STACK =
  '"Inter", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, -apple-system, sans-serif';

function evaluateSnapshot(
  transition: AnimationTransition,
  now: number,
): { snapshot: AnimationSnapshot; done: boolean } {
  const elapsed = now - transition.startTime;
  const rawProgress = transition.duration <= 0 ? 1 : Math.min(1, Math.max(0, elapsed / transition.duration));

  const fromById = new Map(transition.from.tracks.map((track) => [track.id, track]));
  const tracks: CandidateTrack[] = transition.to.tracks.map((target) => {
    const start = fromById.get(target.id);
    if (!start) {
      return {
        ...target,
        opacity: interpolateNumber(0, target.opacity, rawProgress),
        scale: interpolateNumber(0.12, target.scale, rawProgress),
      };
    }
    return {
      id: target.id,
      paletteIndex: target.paletteIndex,
      scores: interpolateScores(start.scores, target.scores, rawProgress),
      opacity: interpolateNumber(start.opacity, target.opacity, rawProgress),
      scale: interpolateNumber(start.scale, target.scale, rawProgress),
    };
  });

  const weightRatios = transition.to.weightRatios.map((targetRatio, index) => {
    const startRatio = transition.from.weightRatios[index] ?? targetRatio;
    return interpolateNumber(startRatio, targetRatio, rawProgress);
  });

  return {
    snapshot: {
      dimensionCount: transition.to.dimensionCount,
      tracks,
      weightRatios,
    },
    done: rawProgress >= 1,
  };
}

function drawPolygonPath(ctx: CanvasRenderingContext2D, points: readonly { x: number; y: number }[]) {
  if (points.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(points[0]!.x, points[0]!.y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i]!.x, points[i]!.y);
  }
  ctx.closePath();
}

function renderRadarCanvas(
  canvas: HTMLCanvasElement,
  layout: RadarLayout,
  axes: readonly RadarAxisGeometry[],
  dimensions: readonly Dimension[],
  weights: readonly NormalizedWeight[],
  snapshot: AnimationSnapshot,
  activeDimensionId: string | null,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const targetPixelWidth = Math.max(1, Math.round(layout.width * dpr));
  const targetPixelHeight = Math.max(1, Math.round(layout.height * dpr));

  if (canvas.width !== targetPixelWidth || canvas.height !== targetPixelHeight) {
    canvas.width = targetPixelWidth;
    canvas.height = targetPixelHeight;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, layout.width, layout.height);

  const dimCount = axes.length;
  if (dimCount < RADAR_MIN_DIMENSIONS) return;

  const { center, radius, compact } = layout;
  const rings = computeGridRings(dimCount, center, radius, RADAR_GRID_LEVELS);

  // 1. 绘制 20/40/60/80/100 五层同心多边形网格（从外向内铺轻微底色层次）
  for (let i = rings.length - 1; i >= 0; i--) {
    const ring = rings[i]!;
    drawPolygonPath(ctx, ring.points);
    if (i === rings.length - 1) {
      ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.fill();
    } else if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(238, 240, 255, 0.28)';
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fill();
    }

    ctx.strokeStyle = i === rings.length - 1 ? '#CBD5E1' : '#E2E8F0';
    ctx.lineWidth = i === rings.length - 1 ? 1.2 : 1;
    ctx.stroke();
  }

  // 2. 绘制径向轴线与权重强调线段
  const avgWeightRatio = 1 / dimCount;
  for (let i = 0; i < dimCount; i++) {
    const axis = axes[i]!;
    const isActive = axis.dimensionId === activeDimensionId;
    const weightRatio = snapshot.weightRatios[i] ?? avgWeightRatio;

    ctx.beginPath();
    ctx.moveTo(center.x, center.y);
    ctx.lineTo(axis.outerPoint.x, axis.outerPoint.y);
    ctx.strokeStyle = isActive ? '#2B32B2' : '#E2E8F0';
    ctx.lineWidth = isActive ? 1.75 : 1;
    ctx.stroke();

    // 在轴线外端按归一化权重绘制柔和的品牌高亮强调段，拖动滑块时反馈直观
    const emphasisRatio = Math.min(1, weightRatio * dimCount * 0.5);
    if (emphasisRatio > 0.05) {
      const startR = radius * (1 - 0.16 * emphasisRatio);
      const highlightStart = polarToCartesian(center, startR, axis.angle);
      ctx.beginPath();
      ctx.moveTo(highlightStart.x, highlightStart.y);
      ctx.lineTo(axis.outerPoint.x, axis.outerPoint.y);
      ctx.strokeStyle = isActive ? '#22D3EE' : 'rgba(43, 50, 178, 0.42)';
      ctx.lineWidth = isActive ? 2.4 : 2;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // 外圈顶点锚点微粒
    ctx.beginPath();
    ctx.arc(
      axis.outerPoint.x,
      axis.outerPoint.y,
      isActive ? 3.5 : 2 + emphasisRatio * 1.1,
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = isActive ? '#2B32B2' : weightRatio > 0 ? '#94A3B8' : '#CBD5E1';
    ctx.fill();
  }

  // 3. 在正上方轴线右侧绘制精致的 20/40/60/80/100 刻度提示
  ctx.save();
  ctx.font = `500 ${compact ? 8.5 : 9}px ${CANVAS_FONT_STACK}`;
  ctx.fillStyle = '#94A3B8';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (const ring of rings) {
    const topPoint = ring.points[0];
    if (!topPoint) continue;
    ctx.fillText(String(ring.level), topPoint.x + 4, topPoint.y + 1);
  }
  ctx.restore();

  // 4. 绘制各候选项半透明填充多边形、清晰描边与顶点圆点（倒序绘制，令首位 Opta 主色居上）
  for (let idx = snapshot.tracks.length - 1; idx >= 0; idx--) {
    const track = snapshot.tracks[idx]!;
    if (track.opacity <= 0.01 || track.scale <= 0.01) continue;

    const palette = getCandidatePalette(track.paletteIndex);
    const points = computeCandidatePolygonPoints(track.scores, center, radius, track.scale);
    if (points.length < RADAR_MIN_DIMENSIONS) continue;

    ctx.save();
    ctx.globalAlpha = Math.min(1, Math.max(0, track.opacity));

    // 多边形填充（使用品牌径向渐变增强通透与层次感）
    drawPolygonPath(ctx, points);
    const gradient = ctx.createRadialGradient(
      center.x,
      center.y,
      radius * 0.06,
      center.x,
      center.y,
      radius,
    );
    gradient.addColorStop(0, palette.fillCenter);
    gradient.addColorStop(1, palette.fill);
    ctx.fillStyle = gradient;
    ctx.fill();

    // 清晰描边
    ctx.strokeStyle = palette.stroke;
    ctx.lineWidth = 2.1;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();

    // 顶点圆点及选中维度的高亮光晕
    for (let dimIdx = 0; dimIdx < points.length; dimIdx++) {
      const point = points[dimIdx]!;
      const axis = axes[dimIdx];
      const isActiveDim = axis?.dimensionId === activeDimensionId;

      if (isActiveDim) {
        ctx.beginPath();
        ctx.arc(point.x, point.y, 8, 0, Math.PI * 2);
        ctx.fillStyle = palette.accent;
        ctx.globalAlpha = Math.min(1, track.opacity) * 0.3;
        ctx.fill();
        ctx.globalAlpha = Math.min(1, Math.max(0, track.opacity));
      }

      ctx.beginPath();
      ctx.arc(point.x, point.y, isActiveDim ? 4.6 : 3.3, 0, Math.PI * 2);
      ctx.fillStyle = palette.point;
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
    }

    ctx.restore();
  }

  // 5. 在每个维度顶点外侧绘制维度名称与归一化百分比（自动按象限对齐并限制最大宽度防裁切）
  const nameFontSize = compact ? 11 : 12;
  const percentFontSize = compact ? 10 : 10.5;
  const lineGap = compact ? 13 : 14;

  for (let i = 0; i < dimCount; i++) {
    const axis = axes[i]!;
    const dimension = dimensions[i]!;
    const weight = weights[i];
    const percentage = weight?.percentage ?? 0;
    const isActive = axis.dimensionId === activeDimensionId;

    ctx.save();
    ctx.textAlign = axis.textAlign;

    let nameY: number;
    let percentY: number;

    if (axis.verticalAlign === 'bottom') {
      ctx.textBaseline = 'bottom';
      percentY = Math.max(layout.edgeMargin + lineGap + 10, axis.labelPoint.y - 2);
      nameY = percentY - lineGap;
    } else if (axis.verticalAlign === 'top') {
      ctx.textBaseline = 'top';
      nameY = Math.min(layout.height - layout.edgeMargin - lineGap - 12, axis.labelPoint.y + 2);
      percentY = nameY + lineGap;
    } else {
      ctx.textBaseline = 'middle';
      nameY = axis.labelPoint.y - lineGap * 0.45;
      percentY = axis.labelPoint.y + lineGap * 0.55;
    }

    // 维度名称
    ctx.font = `600 ${nameFontSize}px ${CANVAS_FONT_STACK}`;
    ctx.fillStyle = isActive ? '#2B32B2' : '#0F172A';
    ctx.fillText(dimension.name, axis.labelPoint.x, nameY, axis.maxLabelWidth);

    // 归一化百分比
    ctx.font = `600 ${percentFontSize}px ${CANVAS_FONT_STACK}`;
    ctx.fillStyle = isActive
      ? '#2563EB'
      : percentage === 0
        ? '#94A3B8'
        : (weight?.ratio ?? 0) >= avgWeightRatio
          ? '#2B32B2'
          : '#64748B';
    ctx.fillText(`${percentage}%`, axis.labelPoint.x, percentY, axis.maxLabelWidth);

    ctx.restore();
  }
}

export function RadarChart({
  dimensions,
  candidates,
  hiddenCandidateIds,
  onToggleCandidateVisibility,
  className = '',
}: RadarChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [containerWidth, setContainerWidth] = useState<number>(326);
  const [dprTick, setDprTick] = useState<number>(0);
  const [activeDimensionId, setActiveDimensionId] = useState<string | null>(null);

  const activeDimensions = useMemo(
    () => dimensions.slice(0, RADAR_MAX_DIMENSIONS),
    [dimensions],
  );

  const normalizedWeights = useMemo(
    () => normalizeWeights(activeDimensions),
    [activeDimensions],
  );

  const hiddenSet = useMemo(() => new Set(hiddenCandidateIds), [hiddenCandidateIds]);

  const visibleCandidates = useMemo(
    () =>
      candidates
        .map((candidate, index) => ({ candidate, paletteIndex: index }))
        .filter(({ candidate }) => !hiddenSet.has(candidate.id)),
    [candidates, hiddenSet],
  );

  const layout = useMemo(() => computeRadarLayout(containerWidth), [containerWidth]);

  const axes = useMemo(
    () => computeAxisGeometries(activeDimensions, layout),
    [activeDimensions, layout],
  );

  // 当前渲染与动画状态引用（保存在 ref 中，避免 60fps 帧循环触发 React 重渲染）
  const snapshotRef = useRef<AnimationSnapshot>({
    dimensionCount: activeDimensions.length,
    tracks: visibleCandidates.map(({ candidate, paletteIndex }) => ({
      id: candidate.id,
      paletteIndex,
      scores: extractCandidateScores(candidate, activeDimensions),
      opacity: 1,
      scale: 1,
    })),
    weightRatios: normalizedWeights.map((item) => item.ratio),
  });
  const transitionRef = useRef<AnimationTransition | null>(null);
  const rafRef = useRef<number | null>(null);
  const isFirstMountRef = useRef<boolean>(true);

  const renderContextRef = useRef({
    layout,
    axes,
    activeDimensions,
    normalizedWeights,
    activeDimensionId,
  });
  renderContextRef.current = {
    layout,
    axes,
    activeDimensions,
    normalizedWeights,
    activeDimensionId,
  };

  const paintCurrentFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const {
      layout: currentLayout,
      axes: currentAxes,
      activeDimensions: currentDims,
      normalizedWeights: currentWeights,
      activeDimensionId: currentActiveId,
    } = renderContextRef.current;

    renderRadarCanvas(
      canvas,
      currentLayout,
      currentAxes,
      currentDims,
      currentWeights,
      snapshotRef.current,
      currentActiveId,
    );
  }, []);

  // 通过 ResizeObserver 监听容器宽度变化，并响应窗口 DPR 变化
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const updateWidth = (nextWidth: number) => {
      const rounded = Math.round(nextWidth);
      if (rounded > 0) {
        setContainerWidth((prev) => (prev === rounded ? prev : rounded));
      }
    };

    updateWidth(element.getBoundingClientRect().width);

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry) {
          updateWidth(entry.contentRect.width);
        }
      });
      observer.observe(element);

      const handleWindowResize = () => {
        setDprTick((tick) => tick + 1);
      };
      window.addEventListener('resize', handleWindowResize);

      return () => {
        observer.disconnect();
        window.removeEventListener('resize', handleWindowResize);
      };
    }

    const handleFallbackResize = () => {
      updateWidth(element.getBoundingClientRect().width);
      setDprTick((tick) => tick + 1);
    };
    window.addEventListener('resize', handleFallbackResize);
    return () => {
      window.removeEventListener('resize', handleFallbackResize);
    };
  }, []);

  // 数据变化时启动约 220ms 的 requestAnimationFrame 平滑过渡
  useEffect(() => {
    const targetTracks: CandidateTrack[] = visibleCandidates.map(
      ({ candidate, paletteIndex }) => ({
        id: candidate.id,
        paletteIndex,
        scores: extractCandidateScores(candidate, activeDimensions),
        opacity: 1,
        scale: 1,
      }),
    );
    const targetWeightRatios = normalizedWeights.map((item) => item.ratio);

    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      snapshotRef.current = {
        dimensionCount: activeDimensions.length,
        tracks: targetTracks,
        weightRatios: targetWeightRatios,
      };
      paintCurrentFrame();
      return;
    }

    // 若上一次动画仍在进行，先采样当前瞬时位置作为新过渡起点，避免跳变
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (transitionRef.current) {
      const { snapshot } = evaluateSnapshot(transitionRef.current, now);
      snapshotRef.current = snapshot;
    }

    const prevSnapshot = snapshotRef.current;
    const sameDimCount = prevSnapshot.dimensionCount === activeDimensions.length;

    const fromTracks: CandidateTrack[] = sameDimCount
      ? prevSnapshot.tracks.filter((track) => track.opacity > 0.01)
      : [];

    const targetIds = new Set(targetTracks.map((track) => track.id));
    // 即将隐藏或移除的候选项保留退场轨道，向中心平滑收缩淡出
    const exitingTracks: CandidateTrack[] = fromTracks
      .filter((track) => !targetIds.has(track.id))
      .map((track) => ({
        ...track,
        opacity: 0,
        scale: 0.08,
      }));

    const combinedTargets: CandidateTrack[] = [...targetTracks, ...exitingTracks];

    const fromWeightRatios = sameDimCount
      ? prevSnapshot.weightRatios
      : targetWeightRatios;

    transitionRef.current = {
      startTime: now,
      duration: RADAR_ANIMATION_DURATION_MS,
      from: {
        dimensionCount: activeDimensions.length,
        tracks: fromTracks,
        weightRatios: fromWeightRatios,
      },
      to: {
        dimensionCount: activeDimensions.length,
        tracks: combinedTargets,
        weightRatios: targetWeightRatios,
      },
    };

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (typeof requestAnimationFrame === 'undefined') {
      snapshotRef.current = {
        dimensionCount: activeDimensions.length,
        tracks: targetTracks,
        weightRatios: targetWeightRatios,
      };
      transitionRef.current = null;
      paintCurrentFrame();
      return;
    }

    const step = (frameTime: number) => {
      const activeTransition = transitionRef.current;
      if (!activeTransition) return;

      const { snapshot, done } = evaluateSnapshot(activeTransition, frameTime);
      snapshotRef.current = snapshot;
      paintCurrentFrame();

      if (!done) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        // 清理已淡出的退场轨道
        snapshotRef.current = {
          ...snapshot,
          tracks: snapshot.tracks.filter((track) => track.opacity > 0.01),
        };
        transitionRef.current = null;
        rafRef.current = null;
        paintCurrentFrame();
      }
    };

    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [activeDimensions, normalizedWeights, paintCurrentFrame, visibleCandidates]);

  // 布局尺寸、DPR 或选中维度改变时立即重绘当前帧
  useEffect(() => {
    paintCurrentFrame();
  }, [layout, axes, activeDimensionId, dprTick, paintCurrentFrame]);

  // 维度切换或无可见候选项时自动收起浮层
  useEffect(() => {
    if (!activeDimensionId) return;
    const exists = activeDimensions.some((dim) => dim.id === activeDimensionId);
    if (!exists || visibleCandidates.length === 0) {
      setActiveDimensionId(null);
    }
  }, [activeDimensionId, activeDimensions, visibleCandidates.length]);

  // Esc 键快捷关闭浮层
  useEffect(() => {
    if (!activeDimensionId) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveDimensionId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeDimensionId]);

  const handleCanvasClick = (event: ReactMouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || visibleCandidates.length === 0 || activeDimensions.length < RADAR_MIN_DIMENSIONS) {
      setActiveDimensionId(null);
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const point = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };

    const hit = findHitDimension(point, axes, layout.center, layout.compact ? 26 : 24);
    if (!hit) {
      setActiveDimensionId(null);
      return;
    }

    setActiveDimensionId((prev) => (prev === hit.dimensionId ? null : hit.dimensionId));
  };

  const activeDimension = useMemo(
    () => activeDimensions.find((dim) => dim.id === activeDimensionId) ?? null,
    [activeDimensions, activeDimensionId],
  );

  const activeAxis = useMemo(
    () => axes.find((axis) => axis.dimensionId === activeDimensionId) ?? null,
    [axes, activeDimensionId],
  );

  const activeWeight = useMemo(
    () => normalizedWeights.find((item) => item.dimensionId === activeDimensionId) ?? null,
    [normalizedWeights, activeDimensionId],
  );

  const popoverItems = useMemo(() => {
    if (!activeDimension) return [];
    return visibleCandidates
      .map(({ candidate, paletteIndex }) => ({
        id: candidate.id,
        name: candidate.name,
        score: candidate.scores[activeDimension.id]?.score ?? 0,
        palette: getCandidatePalette(paletteIndex),
      }))
      .sort((a, b) => b.score - a.score);
  }, [activeDimension, visibleCandidates]);

  const popoverWidth = Math.min(206, Math.max(168, layout.width - 16));
  const popoverHeight = 46 + popoverItems.length * 26;
  const popoverPlacement = useMemo(() => {
    if (!activeAxis) return null;
    return computePopoverPlacement(
      activeAxis.outerPoint,
      layout.width,
      layout.height,
      popoverWidth,
      popoverHeight,
      8,
    );
  }, [activeAxis, layout.width, layout.height, popoverWidth, popoverHeight]);

  const hasTooFewDimensions = activeDimensions.length < RADAR_MIN_DIMENSIONS;
  const isAllHidden = candidates.length > 0 && visibleCandidates.length === 0;
  const isCandidateListEmpty = candidates.length === 0;
  const showEmptyOverlay = hasTooFewDimensions || isAllHidden || isCandidateListEmpty;

  return (
    <div className={`w-full ${className}`.trim()}>
      <div
        ref={containerRef}
        className="relative w-full select-none"
        style={{ height: `${layout.height}px` }}
      >
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          style={{
            width: `${layout.width}px`,
            height: `${layout.height}px`,
            touchAction: 'manipulation',
          }}
          className="block cursor-pointer"
          role="img"
          aria-label="多维决策对比雷达图"
        />

        {showEmptyOverlay && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
            <div className="flex max-w-[240px] flex-col items-center rounded-2xl border border-border-subtle bg-surface-card/92 px-4 py-4 text-center shadow-xs backdrop-blur-xs">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-indigo-soft text-brand-indigo">
                {isAllHidden ? (
                  <EyeOff className="h-4.5 w-4.5" aria-hidden="true" />
                ) : (
                  <Radar className="h-4.5 w-4.5" aria-hidden="true" />
                )}
              </div>
              <p className="mt-2 text-xs font-semibold text-ink-primary">
                {hasTooFewDimensions
                  ? '维度数量不足'
                  : isCandidateListEmpty
                    ? '暂无对比候选项'
                    : '已隐藏全部候选项'}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">
                {hasTooFewDimensions
                  ? '至少配置 3 个维度后即可绘制多维雷达图。'
                  : isCandidateListEmpty
                    ? '添加候选项后将自动生成多维评分对比图。'
                    : '点击下方图例标签即可重新显示候选项。'}
              </p>
            </div>
          </div>
        )}

        {activeDimension && popoverPlacement && popoverItems.length > 0 && (
          <div
            role="dialog"
            aria-label={`${activeDimension.name}各候选项得分`}
            style={{
              left: `${popoverPlacement.left}px`,
              top: `${popoverPlacement.top}px`,
              width: `${popoverWidth}px`,
            }}
            className="absolute z-10 rounded-xl border border-border-subtle bg-surface-card/96 p-2.5 shadow-md backdrop-blur-xs"
          >
            <div className="flex items-center justify-between gap-2 border-b border-border-subtle pb-1.5">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="truncate text-xs font-semibold text-ink-primary">
                  {activeDimension.name}
                </span>
                <span className="shrink-0 rounded-full bg-brand-indigo-soft px-1.5 py-0.5 text-[10px] font-semibold text-brand-indigo tabular-nums">
                  {activeWeight?.percentage ?? 0}%
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveDimensionId(null)}
                aria-label="关闭维度详情"
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink-primary"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <ul className="mt-1.5 space-y-1">
              {popoverItems.map((item, idx) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: item.palette.point }}
                    />
                    <span className="truncate text-ink-primary">{item.name}</span>
                  </span>
                  <span
                    className={`shrink-0 font-semibold tabular-nums ${
                      idx === 0 ? 'text-brand-indigo' : 'text-ink-secondary'
                    }`}
                  >
                    {item.score} 分
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {candidates.length > 0 && (
        <div
          className="mt-2 flex flex-wrap items-center justify-center gap-1.5 border-t border-border-subtle/80 pt-3"
          role="group"
          aria-label="雷达图候选项图例"
        >
          {candidates.map((candidate, index) => {
            const palette = getCandidatePalette(index);
            const isHidden = hiddenSet.has(candidate.id);
            return (
              <button
                key={candidate.id}
                type="button"
                aria-pressed={!isHidden}
                onClick={() => onToggleCandidateVisibility(candidate.id)}
                style={
                  isHidden
                    ? undefined
                    : {
                        backgroundColor: palette.badgeBg,
                        color: palette.badgeText,
                        borderColor: `${palette.stroke}33`,
                      }
                }
                className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all active:scale-95 ${
                  isHidden
                    ? 'border-border-subtle bg-surface-subtle text-ink-muted opacity-75 hover:opacity-100'
                    : 'shadow-2xs hover:brightness-97'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full transition-colors"
                  style={
                    isHidden
                      ? {
                          backgroundColor: 'transparent',
                          border: `1.5px solid ${palette.point}`,
                        }
                      : { backgroundColor: palette.point }
                  }
                />
                <span className={`truncate ${isHidden ? 'line-through' : ''}`}>
                  {candidate.name}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default RadarChart;

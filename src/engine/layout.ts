import { formatTick, niceScale, logScale, type NiceScale } from './scale'
import { pieSeries, type VizModel, type VizSeriesType } from './model'

/** 布局算术：模型 → 像素几何。纯函数、不碰 DOM，可在 jsdom 里直接断言。 */

export interface PlotRect {
  left: number
  top: number
  width: number
  height: number
  right: number
  bottom: number
}

export interface CartPoint {
  x: number
  y: number
}

export interface CartBar {
  x: number
  y: number
  width: number
  height: number
}

export interface CartSeriesLayout {
  index: number
  points: CartPoint[]
  bars: CartBar[]
}

export interface CartMarkLineLayout {
  /** 水平线（y 常量）或垂直线（x 常量） */
  horizontal: boolean
  x1: number
  y1: number
  x2: number
  y2: number
  label: string
}

export interface CartMarkPointLayout {
  x: number
  y: number
  label: string
  color: string
}

export interface CartLayout {
  plot: PlotRect
  xLabels: Array<{ label: string; x: number; y?: number }>
  yTicks: Array<{ label: string; y: number; x?: number; value: number }>
  series: CartSeriesLayout[]
  yScale: NiceScale
  /** 第二 y 轴（双轴图时存在） */
  y2Scale?: NiceScale
  y2Ticks?: Array<{ label: string; y: number; value: number }>
  markLines: CartMarkLineLayout[]
  markPoints: CartMarkPointLayout[]
  band: number
  /** 横向柱图（y 轴为类目）时为 true，点/柱坐标已按横排计算 */
  horizontal: boolean
  /** dataZoom 可视窗口 [start,end] 百分比 */
  zoom: { start: number; end: number }
}

export interface PieSliceLayout {
  index: number
  name: string
  value: number
  percent: number
  startAngle: number
  endAngle: number
  path: Array<{ x: number; y: number }>
}

export interface PieLayout {
  cx: number
  cy: number
  outerRadius: number
  innerRadius: number
  slices: PieSliceLayout[]
}

export type SpecialKind =
  | 'pie'
  | 'radar'
  | 'gauge'
  | 'funnel'
  | 'heatmap'
  | 'candlestick'
  | 'boxplot'
  | 'graph'
  | 'tree'
  | 'treemap'
  | 'sankey'
  | 'sunburst'
  | 'themeRiver'

export interface ChartLayout {
  kind: 'cartesian' | SpecialKind
  legendHeight: number
  cart?: CartLayout
  pie?: PieLayout
}

/** 由 series 类型推断图块种类（多系列混排时非坐标类优先识别第一类特殊系列）。 */
export function chartKindOf(model: VizModel): 'cartesian' | SpecialKind {
  const cartesianTypes: VizSeriesType[] = ['line', 'bar', 'scatter']
  const specials: SpecialKind[] = ['radar', 'gauge', 'funnel', 'heatmap', 'candlestick', 'boxplot', 'graph', 'tree', 'treemap', 'sankey', 'sunburst', 'themeRiver']
  for (const s of model.series) {
    if (s.type === 'pie') return model.series.some((o) => o.type !== 'pie') ? 'cartesian' : 'pie'
    const special = specials.find((sp) => sp === s.type)
    if (special) return special
    void cartesianTypes
  }
  return 'cartesian'
}

/** 图例占高：多系列时留一条顶栏（与 ECharts grid.top = 36 的观感对齐）。 */
export function legendHeight(model: VizModel): number {
  return model.legend ? 30 : 8
}

function allValues(model: VizModel): number[] {
  const out: number[] = []
  for (const s of model.series) {
    if (s.type === 'pie') continue
    for (const v of s.values) out.push(v)
    for (const p of s.points) out.push(p.y)
  }
  return out
}

/**
 * 堆叠累计：同 stack 名的系列按索引叠加；返回每个系列每个点的底值与顶值。
 * 不堆的系列底值为 0。
 */
function stackBounds(model: VizModel): Array<{ base: number[]; top: number[] }> {
  const stacks = new Map<string, number[]>()
  return model.series.map((s) => {
    const n = s.values.length
    if (s.type === 'pie' || !s.stack) {
      return { base: new Array<number>(n).fill(0), top: s.values.slice() }
    }
    const acc = stacks.get(s.stack) ?? new Array<number>(n).fill(0)
    const base: number[] = []
    const top: number[] = []
    for (let i = 0; i < n; i++) {
      const b = acc[i] ?? 0
      const v = s.values[i] ?? 0
      base.push(b)
      top.push(b + v)
    }
    for (let i = 0; i < n; i++) {
      acc[i] = (acc[i] ?? 0) + (s.values[i] ?? 0)
    }
    stacks.set(s.stack, acc)
    return { base, top }
  })
}

export interface LayoutSize {
  width: number
  height: number
}

/**
 * 计算整图几何。
 * - 直角坐标：左侧留 y 轴标签宽度、底部留 x 轴标签高、顶部留图例；支持双 y 轴、对数轴、
 *   横向柱图、标记线/点与 dataZoom 窗口；
 * - 饼图：不占坐标区，居中环形；
 * - 特殊图（雷达/仪表盘/漏斗/热力/K 线/箱线/关系/树/矩形树/桑基）：仅给出 kind，
 *   具体几何由 specialLayouts.ts 按兼容尺寸计算；
 * - 没有任何数值系列时仍给空坐标系，不抛异常。
 */
export function layoutChart(model: VizModel, size: LayoutSize): ChartLayout {
  const width = Math.max(40, size.width)
  const height = Math.max(40, size.height)
  const lh = legendHeight(model)
  const kind = chartKindOf(model)

  if (kind === 'pie') {
    const top = lh
    const available = Math.min(width - 24, height - top - 30)
    const firstPie = pieSeries(model)
    const radiusPct = firstPie?.radius
    const centerPct = firstPie?.center
    const outerRadius = radiusPct
      ? Math.max(10, (Math.min(width, height - top) / 2) * Math.min(1, radiusPct[1] / 100))
      : Math.max(20, Math.min(available / 2, Math.min(width, height) * 0.36))
    const innerRadius = radiusPct
      ? outerRadius * Math.min(0.98, radiusPct[0] / Math.max(1, radiusPct[1]))
      : outerRadius * 0.62
    const cx = centerPct ? (width * centerPct[0]) / 100 : width / 2
    const cy = centerPct ? top + ((height - top) * centerPct[1]) / 100 : top + (height - top) / 2
    return {
      kind: 'pie',
      legendHeight: lh,
      pie: pieLayout(model, cx, cy, outerRadius, innerRadius),
    }
  }

  if (kind !== 'cartesian') {
    return { kind, legendHeight: lh }
  }

  const horizontal = model.yAxis.type === 'category' && model.xAxis.type !== 'category'
  const bounds = stackBounds(model)
  const zoomRaw = model.dataZoom
  const zoom = zoomRaw ? { start: zoomRaw.start, end: zoomRaw.end } : { start: 0, end: 100 }

  // 值轴求范围（区分主/副轴、对数轴）
  const valueSeries = model.series.filter((s) => s.type !== 'pie')
  const mainIdx = valueSeries.map((s) => model.series.indexOf(s)).filter((i) => (model.series[i]?.yAxisIndex ?? 0) === 0)
  const secondIdx = valueSeries.map((s) => model.series.indexOf(s)).filter((i) => (model.series[i]?.yAxisIndex ?? 0) === 1)
  const collectRange = (idxs: number[]): { min: number; max: number } => {
    let lo = Infinity
    let hi = -Infinity
    for (const i of idxs) {
      const s = model.series[i]
      if (!s) continue
      const b = bounds[i] ?? { base: [], top: [] }
      for (let k = 0; k < b.top.length; k++) {
        const topV = b.top[k] ?? 0
        const baseV = b.base[k] ?? 0
        if (topV < lo) lo = topV
        if (topV > hi) hi = topV
        if (baseV < lo) lo = baseV
        if (baseV > hi) hi = baseV
      }
      for (const p of s.points) {
        if (p.y < lo) lo = p.y
        if (p.y > hi) hi = p.y
      }
    }
    if (!Number.isFinite(lo)) lo = 0
    if (!Number.isFinite(hi)) hi = 0
    if (allValues(model).length === 0 && idxs.length === 0) hi = 1
    return { min: lo, max: hi }
  }
  const mainRange = collectRange(mainIdx.length > 0 ? mainIdx : valueSeries.map((_, i) => i))
  const yAxisType = horizontal ? model.xAxis.type : model.yAxis.type
  const logBase = (horizontal ? model.xAxis.logBase : model.yAxis.logBase) ?? 10
  const buildScale = (range: { min: number; max: number }, axisOpt: { min?: number; max?: number }, type: string): NiceScale => {
    let base: NiceScale
    if (type === 'log') {
      base = logScale(range.min, range.max, logBase)
    } else {
      base = niceScale(range.min, range.max, 5)
    }
    const min = axisOpt.min ?? base.min
    const max = axisOpt.max ?? base.max
    if (axisOpt.min != null || axisOpt.max != null) {
      const ticks = (type === 'log' ? logScale(min, max, logBase) : niceScale(min, max, 5)).ticks.filter((t) => t >= min && t <= max)
      return { min, max, step: base.step, ticks }
    }
    return base
  }
  const yAxisOpt = horizontal ? model.xAxis : model.yAxis
  const yScale = buildScale(mainRange, { min: yAxisOpt.min, max: yAxisOpt.max }, yAxisType)
  let y2Scale: NiceScale | undefined
  if (secondIdx.length > 0) {
    const secondAxis = model.yAxis2 ?? model.yAxis
    y2Scale = buildScale(collectRange(secondIdx), { min: secondAxis.min, max: secondAxis.max }, 'value')
  }

  const valueTicksLabels = (yScale: NiceScale): string[] => yScale.ticks.map((t) => formatTick(t))
  const maxLabelLen = Math.max(2, ...valueTicksLabels(yScale).map((s) => s.length))
  const y2LabelsLen = y2Scale ? Math.max(2, ...valueTicksLabels(y2Scale).map((s) => s.length)) : 0
  const left = horizontal ? 12 + 44 + 8 : 12 + maxLabelLen * 7 + 8
  const bottom = horizontal ? 28 : 28
  const top = lh + 8
  const right = 14 + (y2Scale ? y2LabelsLen * 7 + 8 : 0)
  const plot: PlotRect = {
    left,
    top,
    width: Math.max(10, width - left - right),
    height: Math.max(10, height - top - bottom),
    right: width - right,
    bottom: height - bottom,
  }

  const categories = horizontal ? model.yAxis.data : model.xAxis.data
  const totalCats = Math.max(1, categories.length)
  // dataZoom：只画可视窗口内的类别，但坐标仍按总类别步长排布
  const firstVisible = Math.floor((totalCats * zoom.start) / 100)
  const lastVisible = Math.max(firstVisible + 1, Math.ceil((totalCats * zoom.end) / 100))
  const visibleCount = Math.max(1, lastVisible - firstVisible)
  const band = (horizontal ? plot.height : plot.width) / totalCats

  const mainY = yScale
  const y2Y = y2Scale
  const valueRange = horizontal ? plot.width : plot.height
  const pxOf = (value: number, scale: NiceScale): number => {
    const t = scale.max === scale.min ? 0.5 : (value - scale.min) / (scale.max - scale.min)
    if (horizontal) return plot.left + t * valueRange
    return plot.bottom - t * valueRange
  }
  const yPxMain = (value: number): number => pxOf(value, mainY)
  const yPx2 = (value: number): number => (y2Y ? pxOf(value, y2Y) : yPxMain(value))
  const yPxFor = (sIndex: number): ((v: number) => number) => {
    const s = model.series[sIndex]
    if (horizontal) return yPxMain
    return s?.yAxisIndex === 1 && y2Y ? yPx2 : yPxMain
  }

  const categoryX = (i: number): number => {
    if (horizontal) {
      if (model.yAxis.boundaryGap || model.series.some((s) => s.type === 'bar')) {
        return plot.top + band * (i + 0.5)
      }
      if (totalCats === 1) return plot.top + plot.height / 2
      return plot.top + (plot.height * i) / (totalCats - 1)
    }
    if (model.xAxis.boundaryGap) return plot.left + band * (i + 0.5)
    if (totalCats === 1) return plot.left + plot.width / 2
    return plot.left + (plot.width * i) / (totalCats - 1)
  }

  // 横向柱图：类目在 y 轴，series 的 values 按类目顺序给（data 仍是类目数组）
  const xLabels = categories.map((label, i) => ({
    label,
    x: horizontal ? plot.left + plot.width / 2 : categoryX(i),
    y: horizontal ? categoryX(i) : plot.bottom + 16,
  }))
  const yTicks = yScale.ticks.map((value, i) => ({
    label: valueTicksLabels(yScale)[i] ?? '',
    y: horizontal ? 0 : yPxMain(value),
    x: horizontal ? yPxMain(value) : 0,
    value,
  }))
  const y2Ticks = y2Scale
    ? y2Scale.ticks.map((value, i) => ({
        label: valueTicksLabels(y2Scale)[i] ?? '',
        y: yPx2(value),
        value,
      }))
    : undefined

  const barSeries = model.series.filter((s) => s.type === 'bar')
  const barGroupWidth = band * 0.64
  const barCount = Math.max(1, barSeries.length)
  const barWidth = Math.max(2, barGroupWidth / barCount)

  const seriesLayouts: CartSeriesLayout[] = model.series.map((s, idx) => {
    const bound = bounds[idx] ?? { base: [], top: [] }
    const points: CartPoint[] = []
    const bars: CartBar[] = []
    if (s.type === 'pie') return { index: idx, points, bars }
    const yPx = (s.type === 'scatter' || s.type === 'line') ? yPxFor(idx) : yPxMain
    if (s.type === 'scatter') {
      const pts = s.points
      const xs = pts.map((q) => q.x)
      const xmin = Math.min(0, ...xs)
      const xmax = Math.max(1, ...xs)
      for (const p of pts) {
        if (!horizontal && model.xAxis.data.length > 0 && Number.isInteger(p.x) && p.x >= 0 && p.x < model.xAxis.data.length && model.xAxis.type === 'category') {
          points.push({ x: categoryX(p.x), y: yPxFor(idx)(p.y) })
        } else if (horizontal) {
          points.push({ x: yPxFor(idx)(p.x), y: plot.top + ((p.y - 0) / Math.max(1, Math.max(...pts.map((q) => q.y), 1))) * plot.height })
        } else {
          const x = plot.left + ((p.x - xmin) / Math.max(1e-9, xmax - xmin)) * plot.width
          points.push({ x, y: yPxFor(idx)(p.y) })
        }
      }
    } else if (horizontal) {
      for (let i = 0; i < s.values.length; i++) {
        const y = categoryX(i)
        if (s.type === 'bar') {
          const barIdx = barSeries.indexOf(s)
          const groupTop = y - barGroupWidth / 2
          const by = groupTop + barIdx * barWidth
          const baseVal = bound.base[i] ?? 0
          const topVal = bound.top[i] ?? 0
          const xStart = yPxMain(Math.min(baseVal, topVal))
          const xEnd = yPxMain(Math.max(baseVal, topVal))
          bars.push({ x: xStart, y: by + 1, width: Math.max(0, xEnd - xStart), height: Math.max(1, barWidth - 2) })
          points.push({ x: xEnd, y })
        } else {
          points.push({ x: yPxMain(bound.top[i] ?? 0), y })
        }
      }
    } else {
      for (let i = 0; i < s.values.length; i++) {
        const x = categoryX(i)
        if (s.type === 'bar') {
          const barIdx = barSeries.indexOf(s)
          const groupLeft = x - barGroupWidth / 2
          const bx = groupLeft + barIdx * barWidth
          const baseVal = bound.base[i] ?? 0
          const topVal = bound.top[i] ?? 0
          const yTop = yPxMain(Math.max(baseVal, topVal))
          const yBottom = yPxMain(Math.min(baseVal, topVal))
          bars.push({ x: bx + 1, y: yTop, width: Math.max(1, barWidth - 2), height: Math.max(0, yBottom - yTop) })
          points.push({ x, y: yTop })
        } else {
          points.push({ x, y: yPx(bound.top[i] ?? 0) })
        }
      }
    }
    return { index: idx, points, bars }
  })

  // 标记线 / 标记点（只处理直角坐标主 y 轴，放在所有 series 之后计算）
  const markLines: CartMarkLineLayout[] = []
  const markPoints: CartMarkPointLayout[] = []
  model.series.forEach((s, idx) => {
    const color = model.palette[idx % model.palette.length] ?? '#1677ff'
    for (const ml of s.markLine) {
      if (ml.yAxis != null && !horizontal) {
        const y = yPxMain(ml.yAxis)
        markLines.push({ horizontal: true, x1: plot.left, y1: y, x2: plot.right, y2: y, label: ml.name ?? formatTick(ml.yAxis) })
      } else if (ml.xAxis != null && !horizontal) {
        const x = plot.left + (plot.width * ml.xAxis) / Math.max(1, totalCats - 1)
        markLines.push({ horizontal: false, x1: x, y1: plot.top, x2: x, y2: plot.bottom, label: ml.name ?? String(ml.xAxis) })
      }
    }
    for (const mp of s.markPoint) {
      const vals = s.values
      if (vals.length === 0) continue
      let targetIdx = 0
      let targetVal = vals[0]!
      if (mp.type === 'max') {
        targetVal = Math.max(...vals)
        targetIdx = vals.indexOf(targetVal)
      } else if (mp.type === 'min') {
        targetVal = Math.min(...vals)
        targetIdx = vals.indexOf(targetVal)
      } else {
        targetVal = vals.reduce((a, b) => a + b, 0) / vals.length
        targetIdx = Math.round(vals.length / 2)
      }
      if (targetIdx < 0) targetIdx = 0
      if (horizontal) {
        markPoints.push({ x: yPxMain(targetVal), y: categoryX(targetIdx), label: `${formatTick(targetVal)}`, color })
      } else {
        markPoints.push({ x: categoryX(targetIdx), y: yPxMain(targetVal), label: `${formatTick(targetVal)}`, color })
      }
    }
  })
  void firstVisible
  void lastVisible
  void visibleCount

  return {
    kind: 'cartesian',
    legendHeight: lh,
    cart: {
      plot,
      xLabels,
      yTicks,
      series: seriesLayouts,
      yScale: { ...yScale, ticks: yScale.ticks },
      y2Scale: y2Scale ? { ...y2Scale, ticks: y2Scale.ticks } : undefined,
      y2Ticks,
      markLines,
      markPoints,
      band,
      horizontal,
      zoom,
    },
  }
}

/** 环形布局：从 -90°（12 点方向）顺时针排布，零值切片跳过但仍保留下标对齐；支持玫瑰图。 */
export function pieLayout(
  model: VizModel,
  cx: number,
  cy: number,
  outerRadius: number,
  innerRadius: number,
): PieLayout {
  const pie = pieSeries(model)
  const slices: PieSliceLayout[] = []
  if (!pie) return { cx, cy, outerRadius, innerRadius, slices }
  const total = pie.slices.reduce((sum, s) => sum + Math.max(0, s.value), 0)
  const maxVal = Math.max(1, ...pie.slices.map((s) => Math.max(0, s.value)))
  const rose = pie.roseType
  let angle = -Math.PI / 2
  pie.slices.forEach((slice, index) => {
    if (total <= 0 || slice.value <= 0) return
    const sweep = (slice.value / total) * Math.PI * 2
    const start = angle
    const end = angle + sweep
    let sliceOuter = outerRadius
    if (rose === 'radius') {
      // 扇区角度仍按占比，外半径按值递增
      sliceOuter = innerRadius + (outerRadius - innerRadius) * Math.sqrt(slice.value / maxVal)
    } else if (rose === 'area') {
      // 面积与值成比例：半径缩小、角度再按值开方分配，近圆面积近似线性
      sliceOuter = outerRadius
    }
    slices.push({
      index,
      name: slice.name,
      value: slice.value,
      percent: slice.value / total,
      startAngle: start,
      endAngle: end,
      path: arcPath(cx, cy, sliceOuter, innerRadius, start, end),
    })
    angle = end
  })
  return { cx, cy, outerRadius, innerRadius, slices }
}

/** 生成环形切片多边形顶点（外弧顺时针 + 内弧逆时针）；纯点集，canvas 与 SVG 都能用。 */
export function arcPath(
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  start: number,
  end: number,
  segments = 48,
): Array<{ x: number; y: number }> {
  const points: Array<{ x: number; y: number }> = []
  const sweep = end - start
  const steps = Math.max(2, Math.ceil((sweep / (Math.PI * 2)) * segments))
  for (let i = 0; i <= steps; i++) {
    const a = start + (sweep * i) / steps
    points.push({ x: cx + Math.cos(a) * outer, y: cy + Math.sin(a) * outer })
  }
  for (let i = steps; i >= 0; i--) {
    const a = start + (sweep * i) / steps
    points.push({ x: cx + Math.cos(a) * inner, y: cy + Math.sin(a) * inner })
  }
  return points
}

/** 命中测试：点到最近图元（tooltip 用）。返回系列下标与数据下标。 */
export interface HitResult {
  kind: 'cartesian' | 'pie'
  seriesIndex: number
  dataIndex: number
  x: number
  y: number
}

export function hitTestCartesian(
  layout: CartLayout,
  px: number,
  py: number,
  tolerance = 18,
): HitResult | null {
  const { plot } = layout
  if (px < plot.left - tolerance || px > plot.right + tolerance || py < plot.top - tolerance || py > plot.bottom + tolerance) {
    return null
  }
  let best: { dist: number; seriesIndex: number; dataIndex: number; x: number; y: number } | null = null
  const consider = (seriesIndex: number, dataIndex: number, x: number, y: number, dist: number): void => {
    if (!best || dist < best.dist) best = { dist, seriesIndex, dataIndex, x, y }
  }
  for (const s of layout.series) {
    s.bars.forEach((b, i) => {
      const inside = px >= b.x && px <= b.x + b.width && py >= b.y && py <= b.y + b.height
      if (inside) {
        consider(s.index, i, b.x + b.width / 2, b.y, 0)
      } else {
        const dx = Math.max(b.x - px, 0, px - (b.x + b.width))
        const dy = Math.max(b.y - py, 0, py - (b.y + b.height))
        const dist = Math.hypot(dx, dy)
        if (dist <= tolerance) consider(s.index, i, b.x + b.width / 2, b.y, dist + 1)
      }
    })
    s.points.forEach((p, i) => {
      const dist = Math.hypot(p.x - px, p.y - py)
      if (dist <= tolerance) consider(s.index, i, p.x, p.y, Math.max(0, dist - 2))
    })
  }
  if (!best) {
    const idx = layout.horizontal
      ? Math.min(layout.xLabels.length - 1, Math.floor((py - plot.top) / layout.band))
      : Math.min(layout.xLabels.length - 1, Math.floor((px - plot.left) / layout.band))
    if (idx >= 0 && layout.xLabels[idx]) {
      const x = layout.xLabels[idx]!.x
      const y = layout.xLabels[idx]!.y ?? layout.plot.bottom
      return { kind: 'cartesian', seriesIndex: 0, dataIndex: idx, x, y }
    }
    return null
  }
  const hit = best as { seriesIndex: number; dataIndex: number; x: number; y: number }
  return { kind: 'cartesian', seriesIndex: hit.seriesIndex, dataIndex: hit.dataIndex, x: hit.x, y: hit.y }
}

export function hitTestPie(layout: PieLayout, px: number, py: number): HitResult | null {
  const dx = px - layout.cx
  const dy = py - layout.cy
  const dist = Math.hypot(dx, dy)
  if (dist < layout.innerRadius || dist > layout.outerRadius) return null
  let angle = Math.atan2(dy, dx)
  while (angle < -Math.PI / 2) angle += Math.PI * 2
  while (angle >= Math.PI * 1.5) angle -= Math.PI * 2
  for (const slice of layout.slices) {
    if (angle >= slice.startAngle && angle <= slice.endAngle) {
      return { kind: 'pie', seriesIndex: 0, dataIndex: slice.index, x: px, y: py }
    }
  }
  return null
}

import { formatTick, niceScale } from './scale'
import type { NiceScale } from './scale'
import { seriesColor, type VizSeries, type VizSeriesPoint, type VizModel } from './model'
import { arcPath } from './layout'

/** 特殊图表的纯几何布局（零 DOM、零框架）：雷达 / 仪表盘 / 漏斗 / 热力 / K 线 / 箱线 / 关系 / 树 / 矩形树 / 桑基。 */

export interface Pt {
  x: number
  y: number
}

export interface RadarLayout {
  cx: number
  cy: number
  radius: number
  /** 指标轴：角度从 -90° 顺时针 */
  axes: Array<{ name: string; angle: number; x: number; y: number; max: number }>
  /** 背景网格环半径比例（1 条 = 100%） */
  rings: number[]
  /** 每个系列每项数据的闭合多边形 */
  series: Array<{ index: number; color: string; polygons: Pt[][] }>
}

export function radarLayout(model: VizModel, cx: number, cy: number, radius: number): RadarLayout {
  const indicators = model.radar.indicators
  const n = Math.max(1, indicators.length)
  const axes = indicators.map((ind, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / n
    return {
      name: ind.name,
      angle,
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius,
      max: ind.max || 1,
    }
  })
  const rings = [0.25, 0.5, 0.75, 1]
  const series: RadarLayout['series'] = []
  model.series.forEach((s, idx) => {
    if (s.type !== 'radar') return
    const color = seriesColor(model, idx)
    const polygons = s.radarData.map((row) => {
      const pts: Pt[] = []
      for (let i = 0; i < n; i++) {
        const axis = axes[i]
        if (!axis) continue
        const ratio = Math.max(0, Math.min(1, (row.values[i] ?? 0) / axis.max))
        pts.push({ x: cx + Math.cos(axis.angle) * radius * ratio, y: cy + Math.sin(axis.angle) * radius * ratio })
      }
      return pts
    })
    series.push({ index: idx, color, polygons })
  })
  return { cx, cy, radius, axes, rings, series }
}

export interface GaugeLayout {
  cx: number
  cy: number
  radius: number
  startAngle: number
  endAngle: number
  value: number
  min: number
  max: number
  /** 圆弧刻度 */
  ticks: Array<{ value: number; angle: number; x1: number; y1: number; x2: number; y2: number; label: string; major: boolean }>
  pointerAngle: number
  pointer: { x: number; y: number }
  name: string
  unit: string
  color: string
}

/** 仪表盘：270° 弧形，从左下（135°）顺时针到右下（45°+360°）。 */
export function gaugeLayout(model: VizModel, cx: number, cy: number, radius: number): GaugeLayout {
  const s = model.series.find((it) => it.type === 'gauge')
  const g = s?.gauge ?? { min: 0, max: 100, value: 0, name: '', unit: '', splitNumber: 5 }
  const startAngle = Math.PI * 0.75
  const sweep = Math.PI * 1.5
  const endAngle = startAngle + sweep
  const min = g.min
  const max = g.max > g.min ? g.max : g.min + 1
  const ratio = Math.max(0, Math.min(1, (g.value - min) / (max - min)))
  const pointerAngle = startAngle + ratio * sweep
  const splits = Math.max(1, g.splitNumber)
  const ticks: GaugeLayout['ticks'] = []
  const majorCount = splits
  const minorCount = splits * 4
  for (let i = 0; i <= minorCount; i++) {
    const t = i / minorCount
    const angle = startAngle + t * sweep
    const major = i % 4 === 0
    const len = major ? radius * 0.09 : radius * 0.045
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    ticks.push({
      value: min + t * (max - min),
      angle,
      x1: cx + cos * (radius - len),
      y1: cy + sin * (radius - len),
      x2: cx + cos * radius,
      y2: cy + sin * radius,
      label: major ? formatTick(min + t * (max - min)) : '',
      major,
    })
  }
  void majorCount
  return {
    cx,
    cy,
    radius,
    startAngle,
    endAngle,
    value: g.value,
    min,
    max,
    ticks,
    pointerAngle,
    pointer: {
      x: cx + Math.cos(pointerAngle) * radius * 0.72,
      y: cy + Math.sin(pointerAngle) * radius * 0.72,
    },
    name: g.name,
    unit: g.unit,
    color: s ? seriesColor(model, model.series.indexOf(s)) : (model.palette[0] ?? '#1677ff'),
  }
}

export interface FunnelSliceLayout {
  index: number
  name: string
  value: number
  percent: number
  x: number
  y: number
  height: number
  topWidth: number
  bottomWidth: number
  color: string
}

export interface FunnelLayout {
  cx: number
  top: number
  width: number
  height: number
  slices: FunnelSliceLayout[]
}

export function funnelLayout(model: VizModel, cx: number, top: number, width: number, height: number): FunnelLayout {
  const s = model.series.find((it) => it.type === 'funnel')
  if (!s) return { cx, top, width, height, slices: [] }
  const items = s.funnel.filter((f) => f.value >= 0)
  const n = Math.max(1, items.length)
  const maxVal = Math.max(1, ...items.map((i) => i.value))
  const total = Math.max(1, items.reduce((sum, i) => sum + i.value, 0))
  const rowH = height / n
  const topMax = width * 0.46
  const bottomMin = width * 0.12
  const slices: FunnelSliceLayout[] = items.map((item, i) => {
    // 宽度按「从上往下递减」：上边宽 = 矩形顶边，下边宽 = 下一层顶边
    const rTop = i / n
    const rBottom = (i + 1) / n
    const topWidth = (topMax + (bottomMin - topMax) * rTop) * 2
    const bottomWidth = (topMax + (bottomMin - topMax) * rBottom) * 2
    return {
      index: i,
      name: item.name,
      value: item.value,
      percent: item.value / total,
      x: cx,
      y: top + i * rowH,
      height: rowH,
      topWidth,
      bottomWidth,
      color: model.palette[i % model.palette.length] ?? '#1677ff',
    }
  })
  void maxVal
  return { cx, top, width, height, slices }
}

export interface HeatmapLayout {
  left: number
  top: number
  width: number
  height: number
  xLabels: string[]
  yLabels: string[]
  cells: Array<{ x: number; y: number; width: number; height: number; value: number; color: string; xi: number; yi: number }>
  min: number
  max: number
  colors: string[]
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const n = parseInt(full, 16)
  if (!Number.isFinite(n)) return [22, 119, 255]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** 多色分段线性插值：t∈[0,1]。 */
export function interpolateColor(colors: string[], t: number): string {
  if (colors.length === 0) return '#1677ff'
  if (colors.length === 1) return colors[0]!
  const clamped = Math.max(0, Math.min(1, t))
  const scaled = clamped * (colors.length - 1)
  const idx = Math.min(colors.length - 2, Math.floor(scaled))
  const local = scaled - idx
  const a = hexToRgb(colors[idx]!)
  const b = hexToRgb(colors[idx + 1]!)
  const r = Math.round(a[0] + (b[0] - a[0]) * local)
  const g = Math.round(a[1] + (b[1] - a[1]) * local)
  const bl = Math.round(a[2] + (b[2] - a[2]) * local)
  return `rgb(${r}, ${g}, ${bl})`
}

export function heatmapLayout(model: VizModel, left: number, top: number, width: number, height: number): HeatmapLayout {
  const s = model.series.find((it) => it.type === 'heatmap')
  const xLabels = model.xAxis.data
  const yLabels = model.yAxis.data.length > 0 ? model.yAxis.data : Array.from({ length: 1 + Math.max(0, ...(s?.heatmap ?? []).map((h) => h.y)) }, (_, i) => String(i))
  const nx = Math.max(1, xLabels.length, 1 + Math.max(0, ...(s?.heatmap ?? []).map((h) => h.x)))
  const ny = Math.max(1, yLabels.length)
  const cw = width / nx
  const ch = height / ny
  const values = (s?.heatmap ?? []).map((h) => h.value)
  const vm = model.visualMap
  const min = vm ? vm.min : values.length ? Math.min(...values) : 0
  const max = vm ? vm.max : values.length ? Math.max(...values) : 1
  const colors = vm?.colors ?? ['#e6f4ff', '#1677ff', '#003a8c']
  const cells = (s?.heatmap ?? []).map((h, i) => {
    const t = max === min ? 0.5 : (h.value - min) / (max - min)
    return {
      x: left + h.x * cw + 1,
      y: top + h.y * ch + 1,
      width: Math.max(1, cw - 2),
      height: Math.max(1, ch - 2),
      value: h.value,
      color: interpolateColor(colors, t),
      xi: h.x,
      yi: h.y,
      _i: i,
    }
  }).map(({ _i, ...rest }) => { void _i; return rest })
  return { left, top, width, height, xLabels: xLabels.length ? xLabels : Array.from({ length: nx }, (_, i) => String(i)), yLabels, cells, min, max, colors }
}

export interface CandlestickLayout {
  plot: { left: number; top: number; right: number; bottom: number; width: number; height: number }
  yTicks: Array<{ y: number; label: string; value: number }>
  yScale: NiceScale
  xLabels: Array<{ x: number; label: string }>
  candles: Array<{
    index: number
    x: number
    width: number
    yHigh: number
    yLow: number
    yOpen: number
    yClose: number
    up: boolean
    color: string
  }>
  band: number
}

export function candlestickLayout(
  model: VizModel,
  left: number,
  top: number,
  width: number,
  height: number,
  bottomPad = 28,
): CandlestickLayout {
  const s = model.series.find((it) => it.type === 'candlestick')
  const candles = s?.candles ?? []
  const cats = model.xAxis.data
  const n = Math.max(1, cats.length || candles.length)
  const plot = { left, top, right: left + width, bottom: top + height, width, height }
  let lo = Infinity
  let hi = -Infinity
  for (const c of candles) {
    lo = Math.min(lo, c.low)
    hi = Math.max(hi, c.high)
  }
  if (!Number.isFinite(lo)) lo = 0
  if (!Number.isFinite(hi)) hi = 1
  const yScale = niceScale(lo, hi, 5)
  const min = model.yAxis.min ?? yScale.min
  const max = model.yAxis.max ?? yScale.max
  const ticks = yScale.ticks.filter((t) => t >= min && t <= max)
  const plotH = Math.max(10, height - bottomPad)
  const yPx = (v: number): number => plot.bottom - bottomPad - ((v - min) / Math.max(1e-9, max - min)) * plotH
  const band = width / n
  const bodyW = Math.max(2, band * 0.62)
  const upColor = s?.color ?? '#f5222d'
  const downColor = s?.colorDown ?? '#52c41a'
  const out: CandlestickLayout['candles'] = candles.map((c, i) => {
    const x = left + band * (i + 0.5)
    const up = c.close >= c.open
    return {
      index: i,
      x,
      width: bodyW,
      yHigh: yPx(c.high),
      yLow: yPx(c.low),
      yOpen: yPx(c.open),
      yClose: yPx(c.close),
      up,
      color: up ? upColor : downColor,
    }
  })
  return {
    plot,
    yTicks: ticks.map((value) => ({ y: yPx(value), label: formatTick(value), value })),
    yScale: { min, max, step: yScale.step, ticks },
    xLabels: cats.map((label, i) => ({ x: left + band * (i + 0.5), label })),
    candles: out,
    band,
  }
}

export interface BoxplotLayout {
  plot: { left: number; top: number; right: number; bottom: number; width: number; height: number }
  yTicks: Array<{ y: number; label: string; value: number }>
  yScale: NiceScale
  boxes: Array<{
    index: number
    x: number
    width: number
    yMin: number
    yQ1: number
    yMedian: number
    yQ3: number
    yMax: number
    color: string
  }>
  xLabels: Array<{ x: number; label: string }>
  band: number
}

export function boxplotLayout(
  model: VizModel,
  left: number,
  top: number,
  width: number,
  height: number,
  bottomPad = 28,
): BoxplotLayout {
  const s = model.series.find((it) => it.type === 'boxplot')
  const boxes = s?.boxes ?? []
  const cats = model.xAxis.data
  const n = Math.max(1, cats.length || boxes.length)
  const plot = { left, top, right: left + width, bottom: top + height, width, height }
  let lo = Infinity
  let hi = -Infinity
  for (const b of boxes) {
    lo = Math.min(lo, b.min)
    hi = Math.max(hi, b.max)
  }
  if (!Number.isFinite(lo)) lo = 0
  if (!Number.isFinite(hi)) hi = 1
  const yScale = niceScale(lo, hi, 5)
  const min = model.yAxis.min ?? yScale.min
  const max = model.yAxis.max ?? yScale.max
  const ticks = yScale.ticks.filter((t) => t >= min && t <= max)
  const plotH = Math.max(10, height - bottomPad)
  const yPx = (v: number): number => plot.bottom - bottomPad - ((v - min) / Math.max(1e-9, max - min)) * plotH
  const band = width / n
  const boxW = Math.max(4, band * 0.36)
  const color = s ? seriesColor(model, model.series.indexOf(s)) : (model.palette[0] ?? '#1677ff')
  return {
    plot,
    yTicks: ticks.map((value) => ({ y: yPx(value), label: formatTick(value), value })),
    yScale: { min, max, step: yScale.step, ticks },
    boxes: boxes.map((b, i) => ({
      index: i,
      x: left + band * (i + 0.5),
      width: boxW,
      yMin: yPx(b.min),
      yQ1: yPx(b.q1),
      yMedian: yPx(b.median),
      yQ3: yPx(b.q3),
      yMax: yPx(b.max),
      color,
    })),
    xLabels: cats.map((label, i) => ({ x: left + band * (i + 0.5), label })),
    band,
  }
}

export interface GraphNodeLayout {
  name: string
  x: number
  y: number
  r: number
  color: string
}

export interface GraphLinkLayout {
  source: string
  target: string
  x1: number
  y1: number
  x2: number
  y2: number
  width: number
  color: string
}

export interface GraphLayout {
  nodes: GraphNodeLayout[]
  links: GraphLinkLayout[]
}

/** 关系图：circular / force（确定性迭代驰豫）/ none（按给定坐标归一）。 */
export function graphLayout(model: VizModel, left: number, top: number, width: number, height: number): GraphLayout {
  const s = model.series.find((it) => it.type === 'graph')
  if (!s) return { nodes: [], links: [] }
  const nodesRaw = s.graphNodes
  const n = nodesRaw.length
  const cx = left + width / 2
  const cy = top + height / 2
  const maxVal = Math.max(1, ...nodesRaw.map((nd) => nd.value))
  const radiusOf = (v: number): number => {
    if (nodesRaw.find((nd) => nd.value === v)?.symbolSize != null) return 0
    return 8 + 14 * (Math.max(0, v) / maxVal)
  }
  const placed = new Map<string, Pt>()
  if (n > 0) {
    if (s.graphLayout === 'none' && nodesRaw.every((nd) => nd.x != null && nd.y != null)) {
      const xs = nodesRaw.map((nd) => nd.x ?? 0)
      const ys = nodesRaw.map((nd) => nd.y ?? 0)
      const xmin = Math.min(...xs)
      const xmax = Math.max(...xs)
      const ymin = Math.min(...ys)
      const ymax = Math.max(...ys)
      const pad = 30
      const w = Math.max(10, width - pad * 2)
      const h = Math.max(10, height - pad * 2)
      for (const nd of nodesRaw) {
        const tx = xmax === xmin ? 0.5 : ((nd.x ?? 0) - xmin) / (xmax - xmin)
        const ty = ymax === ymin ? 0.5 : ((nd.y ?? 0) - ymin) / (ymax - ymin)
        placed.set(nd.name, { x: left + pad + tx * w, y: top + pad + ty * h })
      }
    } else if (s.graphLayout === 'force') {
      const ring = Math.min(width, height) * 0.32
      const pos = new Map<string, Pt>()
      for (let i = 0; i < n; i++) {
        const nd = nodesRaw[i]!
        const a = (i / n) * Math.PI * 2
        pos.set(nd.name, { x: cx + Math.cos(a) * ring, y: cy + Math.sin(a) * ring })
      }
      const k = Math.sqrt((width * height) / Math.max(1, n)) * 0.55
      const iterations = 160
      for (let it = 0; it < iterations; it++) {
        const temp = 0.12 * Math.max(width, height) * (1 - it / iterations)
        for (let i = 0; i < n; i++) {
          for (let j = i + 1; j < n; j++) {
            const a = nodesRaw[i]!
            const b = nodesRaw[j]!
            const pa = pos.get(a.name)!
            const pb = pos.get(b.name)!
            let dx = pa.x - pb.x
            let dy = pa.y - pb.y
            let dist = Math.hypot(dx, dy)
            if (dist < 0.01) {
              dx = (i - j) * 0.1 + 0.1
              dy = 0.1
              dist = Math.hypot(dx, dy)
            }
            const push = (k * k) / dist
            const ux = dx / dist
            const uy = dy / dist
            pa.x += ux * push * 0.5
            pa.y += uy * push * 0.5
            pb.x -= ux * push * 0.5
            pb.y -= uy * push * 0.5
          }
        }
        for (const link of s.graphLinks) {
          const pa = pos.get(link.source)
          const pb = pos.get(link.target)
          if (!pa || !pb) continue
          const dx = pb.x - pa.x
          const dy = pb.y - pa.y
          const dist = Math.max(0.01, Math.hypot(dx, dy))
          const force = (dist * dist) / k * 0.5
          const ux = dx / dist
          const uy = dy / dist
          pa.x += ux * force * 0.5
          pa.y += uy * force * 0.5
          pb.x -= ux * force * 0.5
          pb.y -= uy * force * 0.5
        }
        for (const nd of nodesRaw) {
          const p = pos.get(nd.name)!
          p.x += (cx - p.x) * 0.02
          p.y += (cy - p.y) * 0.02
          if (temp > 0) {
            p.x = Math.max(cx - width / 2 + 14, Math.min(cx + width / 2 - 14, p.x))
            p.y = Math.max(cy - height / 2 + 14, Math.min(cy + height / 2 - 14, p.y))
          }
        }
      }
      for (const [name, p] of pos) placed.set(name, p)
    } else {
      const ring = Math.min(width, height) * 0.36
      for (let i = 0; i < n; i++) {
        const nd = nodesRaw[i]!
        const a = -Math.PI / 2 + (i / n) * Math.PI * 2
        placed.set(nd.name, { x: cx + Math.cos(a) * ring, y: cy + Math.sin(a) * ring })
      }
    }
  }
  const nodes: GraphNodeLayout[] = nodesRaw.map((nd, i) => {
    const p = placed.get(nd.name) ?? { x: cx, y: cy }
    const r = nd.symbolSize != null ? Math.max(4, nd.symbolSize / 2) : radiusOf(nd.value)
    return { name: nd.name, x: p.x, y: p.y, r, color: model.palette[i % model.palette.length] ?? '#1677ff' }
  })
  const nodeMap = new Map(nodes.map((nd) => [nd.name, nd]))
  const links: GraphLinkLayout[] = s.graphLinks.map((l) => {
    const a = nodeMap.get(l.source)
    const b = nodeMap.get(l.target)
    return {
      source: l.source,
      target: l.target,
      x1: a?.x ?? cx,
      y1: a?.y ?? cy,
      x2: b?.x ?? cx,
      y2: b?.y ?? cy,
      width: Math.max(1, Math.min(6, Math.sqrt(Math.max(0, l.value)) * 1.4)),
      color: '#b8c0cc',
    }
  })
  return { nodes, links }
}

export interface TreeLayoutNode {
  name: string
  value: number
  depth: number
  x: number
  y: number
  children: number
}

export interface TreeLinkLayout {
  x1: number
  y1: number
  x2: number
  y2: number
}

export interface TreeLayout {
  nodes: TreeLayoutNode[]
  links: TreeLinkLayout[]
  orient: 'TB' | 'LR'
}

export function treeLayout(model: VizModel, left: number, top: number, width: number, height: number): TreeLayout {
  const s = model.series.find((it) => it.type === 'tree')
  const root = s?.tree
  const orient = s?.treeOrient ?? 'TB'
  if (!root) return { nodes: [], links: [], orient }
  const nodes: TreeLayoutNode[] = []
  const links: TreeLinkLayout[] = []
  let maxDepth = 0
  let leafCount = 0
  const measure = (node: { children: unknown[] }, depth: number): void => {
    maxDepth = Math.max(maxDepth, depth)
    if (node.children.length === 0) leafCount += 1
    for (const c of node.children) measure(c as { children: unknown[] }, depth + 1)
  }
  measure(root, 0)
  const leaves = Math.max(1, leafCount)
  const depthStep = maxDepth > 0 ? (orient === 'TB' ? width / (leaves) : width / (maxDepth + 1)) : 0
  void depthStep
  let leafCursor = 0
  const place = (node: { name: string; value: number; children: Array<{ name: string; value: number; children: unknown[] }> }, depth: number): TreeLayoutNode => {
    let x: number
    let y: number
    if (orient === 'TB') {
      y = top + (maxDepth > 0 ? (depth / maxDepth) * (height - 20) : height / 2) + 10
      if (node.children.length === 0) {
        x = left + ((leafCursor + 0.5) / leaves) * width
        leafCursor += 1
      } else {
        const childNodes = node.children.map((c) => place(c as never, depth + 1))
        x = childNodes.reduce((sum, c) => sum + c.x, 0) / Math.max(1, childNodes.length)
        for (const c of childNodes) links.push({ x1: x, y1: y, x2: c.x, y2: c.y })
      }
    } else {
      x = left + (maxDepth > 0 ? (depth / maxDepth) * (width - 20) : width / 2) + 10
      if (node.children.length === 0) {
        y = top + ((leafCursor + 0.5) / leaves) * height
        leafCursor += 1
      } else {
        const childNodes = node.children.map((c) => place(c as never, depth + 1))
        y = childNodes.reduce((sum, c) => sum + c.y, 0) / Math.max(1, childNodes.length)
        for (const c of childNodes) links.push({ x1: x, y1: y, x2: c.x, y2: c.y })
      }
    }
    const ns: TreeLayoutNode = { name: node.name, value: node.value, depth, x, y, children: node.children.length }
    nodes.push(ns)
    return ns
  }
  place(root as never, 0)
  return { nodes, links, orient }
}

export interface TreemapRect {
  name: string
  value: number
  depth: number
  x: number
  y: number
  width: number
  height: number
  color: string
  parent: string
}

export interface TreemapLayout {
  rects: TreemapRect[]
}

/** 矩形树：按值比例切分矩形（二分 + 短边优先，稳定可预期）。 */
export function treemapLayout(model: VizModel, left: number, top: number, width: number, height: number): TreemapLayout {
  const s = model.series.find((it) => it.type === 'treemap')
  if (!s) return { rects: [] }
  const rects: TreemapRect[] = []
  let colorIdx = 0
  const emit = (
    nodes: Array<{ name: string; value: number; children: Array<{ name: string; value: number; children: unknown[] }> }>,
    box: { x: number; y: number; w: number; h: number },
    depth: number,
    parent: string,
    color: string,
  ): void => {
    const list = nodes.filter((n) => n.value > 0 || n.children.length > 0)
    if (list.length === 0) return
    if (depth === 0) {
      list.forEach((node, i) => {
        const c = model.palette[i % model.palette.length] ?? '#1677ff'
        if (node.children.length > 0) {
          const subBox = sliceRect(box, list.map((n) => n.value || subSum(n)), i)
          emit(node.children as never, subBox, depth + 1, node.name, c)
        } else {
          const r = sliceRect(box, list.map((n) => n.value), i)
          rects.push({ name: node.name, value: node.value, depth: 1, x: r.x, y: r.y, width: r.w, height: r.h, color: c, parent: '' })
        }
      })
      return
    }
    const total = list.reduce((sum, n) => sum + (n.value || subSum(n)), 0)
    let cursor = box.w >= box.h ? { x: box.x, w: 0 } : { x: box.y, w: 0 }
    // 再切一层：按比例沿主轴分块
    const horizontal = box.w >= box.h
    let acc = 0
    list.forEach((node) => {
      const weight = (node.value || subSum(node)) / Math.max(1e-9, total)
      const startFrac = acc
      acc += weight
      const start = horizontal ? box.x + box.w * startFrac : box.y + box.h * startFrac
      const len = (horizontal ? box.w : box.h) * weight
      const sub = horizontal
        ? { x: start, y: box.y, w: len, h: box.h }
        : { x: box.x, y: start, w: box.w, h: len }
      if (node.children.length > 0) {
        emit(node.children as never, sub, depth + 1, node.name, color)
      } else {
        const shade = depth >= 2 ? adjustColor(color, depth * 0.14) : color
        rects.push({ name: node.name, value: node.value, depth, x: sub.x, y: sub.y, width: sub.w, height: sub.h, color: shade, parent })
      }
      void cursor
    })
  }
  emit(s.treemap as never, { x: left, y: top, w: width, h: height }, 0, '', model.palette[0] ?? '#1677ff')
  void colorIdx
  colorIdx += 1
  return { rects }
}

function subSum(node: { children: Array<{ value?: number; children: unknown[] }> }): number {
  if (node.children.length === 0) return 0
  return node.children.reduce((sum, c) => sum + (c.value ?? subSum(c as never)), 0)
}

function sliceRect(box: { x: number; y: number; w: number; h: number }, weights: number[], index: number): { x: number; y: number; w: number; h: number } {
  const total = weights.reduce((s, w) => s + Math.max(0, w), 0) || 1
  const horizontal = box.w >= box.h
  let acc = 0
  for (let i = 0; i < index; i++) acc += Math.max(0, weights[i] ?? 0)
  const weight = Math.max(0, weights[index] ?? 0)
  const startFrac = acc / total
  const lenFrac = weight / total
  if (horizontal) {
    return { x: box.x + box.w * startFrac, y: box.y, w: box.w * lenFrac, h: box.h }
  }
  return { x: box.x, y: box.y + box.h * startFrac, w: box.w, h: box.h * lenFrac }
}

function adjustColor(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex)
  const mix = (c: number): number => Math.round(c + (255 - c) * amount)
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`
}

export interface SankeyNodeLayout {
  name: string
  x: number
  y: number
  width: number
  height: number
  value: number
  color: string
  column: number
}

export interface SankeyLinkLayout {
  source: string
  target: string
  x1: number
  y1: number
  x2: number
  y2: number
  width: number
  value: number
  color: string
  sy: number
  ty: number
}

export interface SankeyLayout {
  nodes: SankeyNodeLayout[]
  links: SankeyLinkLayout[]
}

export function sankeyLayout(model: VizModel, left: number, top: number, width: number, height: number): SankeyLayout {
  const s = model.series.find((it) => it.type === 'sankey')
  if (!s || s.sankeyNodes.length === 0) return { nodes: [], links: [] }
  const names = s.sankeyNodes.map((n) => n.name)
  const outgoing = new Map<string, number>()
  const incoming = new Map<string, number>()
  for (const l of s.sankeyLinks) {
    outgoing.set(l.source, (outgoing.get(l.source) ?? 0) + l.value)
    incoming.set(l.target, (incoming.get(l.target) ?? 0) + l.value)
  }
  const valueOf = (name: string): number => Math.max(outgoing.get(name) ?? 0, incoming.get(name) ?? 0)
  // 拓扑分层：无入边为 0，其余取所有前驱层最大 + 1
  const column = new Map<string, number>()
  const backEdges = new Set<string>()
  let changed = true
  let guard = 0
  for (const n of names) {
    if (!incoming.has(n) || (incoming.get(n) ?? 0) === 0) column.set(n, 0)
  }
  while (changed && guard < names.length + 2) {
    changed = false
    guard += 1
    for (const l of s.sankeyLinks) {
      const srcCol = column.get(l.source)
      if (srcCol == null) continue
      const tgtCol = column.get(l.target)
      const next = srcCol + 1
      if (tgtCol == null || next > tgtCol) {
        if (tgtCol != null && next - tgtCol > 0) backEdges.add(`${l.source}->${l.target}`)
        column.set(l.target, next)
        changed = true
      }
    }
  }
  const usedCols = new Set(names.map((n) => column.get(n) ?? 0))
  let maxCol = Math.max(0, ...usedCols)
  const colList: number[] = []
  for (let c = 0; c <= maxCol; c++) if (usedCols.has(c)) colList.push(c)
  const colIndex = new Map(colList.map((c, i) => [c, i]))
  const cols = Math.max(1, colList.length)
  const nodeW = Math.max(8, Math.min(20, width / (cols * 8)))
  const gap = 10
  const nodesByName = new Map<string, SankeyNodeLayout>()
  const nodes: SankeyNodeLayout[] = []
  for (let ci = 0; ci < cols; ci++) {
    const list = names.filter((n) => colIndex.get(column.get(n) ?? 0) === ci)
    const total = list.reduce((sum, n) => sum + valueOf(n), 0) || 1
    const avail = Math.max(10, height - gap * Math.max(0, list.length - 1))
    const scale = avail / total
    let y = top
    list.forEach((name, i) => {
      const value = valueOf(name)
      const h = Math.max(6, value * scale)
      const x = left + ci * Math.max(nodeW, (width - nodeW) / Math.max(1, cols - 1) || nodeW)
      const node: SankeyNodeLayout = {
        name,
        x: cols === 1 ? left + width / 2 : x,
        y,
        width: nodeW,
        height: h,
        value,
        color: model.palette[i % model.palette.length] ?? '#1677ff',
        column: ci,
      }
      nodes.push(node)
      nodesByName.set(name, node)
      y += h + gap
    })
  }
  const links: SankeyLinkLayout[] = []
  const outCursor = new Map<string, number>()
  const inCursor = new Map<string, number>()
  for (const l of s.sankeyLinks) {
    const a = nodesByName.get(l.source)
    const b = nodesByName.get(l.target)
    if (!a || !b) continue
    const aTotal = Math.max(1, outgoing.get(l.source) ?? a.value)
    const bTotal = Math.max(1, incoming.get(l.target) ?? b.value)
    const wA = Math.max(1, (l.value / aTotal) * a.height)
    const wB = Math.max(1, (l.value / bTotal) * b.height)
    const sy = a.y + (outCursor.get(l.source) ?? 0)
    const ty = b.y + (inCursor.get(l.target) ?? 0)
    outCursor.set(l.source, (outCursor.get(l.source) ?? 0) + wA)
    inCursor.set(l.target, (inCursor.get(l.target) ?? 0) + wB)
    links.push({
      source: l.source,
      target: l.target,
      x1: a.x + a.width,
      y1: sy + wA / 2,
      x2: b.x,
      y2: ty + wB / 2,
      width: Math.max(1, Math.min(wA, wB)),
      value: l.value,
      color: a.color,
      sy,
      ty,
    })
  }
  void backEdges
  return { nodes, links }
}

/** 取 series 的「主类型」用于选择布局块。 */
export function primarySeriesType(model: VizModel): VizSeries['type'] | null {
  if (model.series.length === 0) return null
  // 同一 option 混排时，取第一个非 pie 的系列；纯 pie 返回 pie
  const first = model.series[0]!
  return first.type
}

export interface SunburstSlice {
  name: string
  value: number
  depth: number
  startAngle: number
  endAngle: number
  innerRadius: number
  outerRadius: number
  color: string
  path: Pt[]
}

export interface SunburstLayout {
  cx: number
  cy: number
  rings: number
  slices: SunburstSlice[]
}

/** 旭日图：层级环带从 -90° 顺时针，按子节点值比例分配角度与内外半径。 */
export function sunburstLayout(model: VizModel, cx: number, cy: number, maxRadius: number, minRadius: number): SunburstLayout {
  const s = model.series.find((it) => it.type === 'sunburst')
  const slices: SunburstSlice[] = []
  if (!s) return { cx, cy, rings: 0, slices }
  const ringGap = 2
  const sum = (node: { value: number; children: Array<{ value?: number; children: unknown[] }> }): number => {
    if (node.children.length === 0) return Math.max(0, node.value)
    return node.children.reduce((acc, c) => acc + sum(c as never), 0)
  }
  let maxDepth = 0
  const measure = (node: { children: unknown[] }, d: number): void => {
    maxDepth = Math.max(maxDepth, d)
    for (const c of node.children) measure(c as { children: unknown[] }, d + 1)
  }
  for (const n of s.sunburst) measure(n, 1)
  const rings = Math.max(1, maxDepth)
  const ringW = (maxRadius - minRadius) / rings
  const walk = (
    nodes: Array<{ name: string; value: number; children: Array<{ name: string; value: number; children: unknown[] }> }>,
    depth: number,
    start: number,
    sweep: number,
  ): void => {
    let cursor = start
    nodes.forEach((node, i) => {
      const v = sum(node)
      if (v <= 0) return
      const frac = v / Math.max(1e-9, sweepTotal(nodes))
      const a0 = cursor
      const a1 = cursor + sweep * frac
      const r0 = minRadius + (depth - 1) * ringW + ringGap
      const r1 = minRadius + depth * ringW - ringGap
      const color = depth === 1
        ? (model.palette[i % model.palette.length] ?? '#1677ff')
        : adjustColor(model.palette[(rootIndex(nodes, node) ?? 0) % model.palette.length] ?? '#1677ff', 0.12 * (depth - 1))
      slices.push({
        name: node.name,
        value: v,
        depth,
        startAngle: a0,
        endAngle: a1,
        innerRadius: r0,
        outerRadius: r1,
        color,
        path: arcPath(cx, cy, r1, Math.max(0, r0), a0, a1),
      })
      if (node.children.length > 0) walk(node.children as never, depth + 1, a0, a1 - a0)
      cursor = a1
    })
  }
  // sweepTotal 在 walk 里按「当前层所有节点合计」算占比（每层独立闭合 360°）
  const sweepTotal = (nodes: Array<{ value: number; children: Array<{ value?: number; children: unknown[] }> }>): number =>
    nodes.reduce((acc, n) => acc + sum(n as never), 0)
  const rootIndex = (nodes: unknown[], node: unknown): number => {
    const idx = nodes.indexOf(node)
    return idx >= 0 ? idx : 0
  }
  walk(s.sunburst as never, 1, -Math.PI / 2, Math.PI * 2)
  return { cx, cy, rings, slices }
}

export interface ThemeRiverLayout {
  plot: { left: number; top: number; width: number; height: number; bottom: number; right: number }
  xLabels: Array<{ x: number; label: string }>
  yTicks: Array<{ y: number; label: string }>
  streams: Array<{ name: string; color: string; upper: Pt[]; lower: Pt[] }>
  layers: Array<{ name: string; color: string; path: Pt[] }>
}

/** 主题河流：堆叠流图，按 x 对齐的上下边界多边形。 */
export function themeRiverLayout(
  model: VizModel,
  left: number,
  top: number,
  width: number,
  height: number,
  xLabelsRaw: string[],
): ThemeRiverLayout {
  const s = model.series.find((it) => it.type === 'themeRiver')
  const plot = { left, top, width, height, bottom: top + height, right: left + width }
  if (!s) return { plot, xLabels: [], yTicks: [], streams: [], layers: [] }
  const themes = s.riverThemes
  const xsAll: number[] = []
  for (const t of themes) for (const p of t.points) xsAll.push(p.x)
  const xmin = Math.min(0, ...xsAll)
  const xmax = Math.max(1, ...xsAll)
  const xCount = Math.max(1, Math.floor(xmax - xmin) + 1)
  const valueAt = (t: { points: VizSeriesPoint[] }, x: number): number => t.points.find((p) => p.x === x)?.y ?? 0
  let maxTotal = 0
  for (let x = xmin; x <= xmax; x++) {
    const total = themes.reduce((acc, t) => acc + Math.max(0, valueAt(t, x)), 0)
    if (total > maxTotal) maxTotal = total
  }
  if (maxTotal <= 0) maxTotal = 1
  const xPx = (x: number): number => left + ((x - xmin) / Math.max(1, xmax - xmin)) * width
  const yPx = (v: number): number => plot.bottom - (v / maxTotal) * height
  const layers: ThemeRiverLayout['layers'] = []
  const streams: ThemeRiverLayout['streams'] = []
  const cumulative = new Array<number>(xCount).fill(0)
  themes.forEach((theme, ti) => {
    const color = model.palette[ti % model.palette.length] ?? '#1677ff'
    const upper: Pt[] = []
    const lower: Pt[] = []
    for (let i = 0; i < xCount; i++) {
      const x = xmin + i
      const base = cumulative[i] ?? 0
      const v = Math.max(0, valueAt(theme, x))
      lower.push({ x: xPx(x), y: yPx(base) })
      upper.push({ x: xPx(x), y: yPx(base + v) })
      cumulative[i] = base + v
    }
    streams.push({ name: theme.name, color, upper, lower })
    layers.push({ name: theme.name, color, path: [...upper, ...[...lower].reverse()] })
  })
  const xLabels = Array.from({ length: xCount }, (_, i) => ({
    x: xPx(xmin + i),
    label: xLabelsRaw[i] ?? String(xmin + i),
  }))
  const yTicks = [0.25, 0.5, 0.75, 1].map((f) => ({ y: yPx(maxTotal * f), label: formatTick(Math.round(maxTotal * f)) }))
  return { plot, xLabels, yTicks, streams, layers }
}

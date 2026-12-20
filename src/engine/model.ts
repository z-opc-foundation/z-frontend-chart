import type { ChartOption } from '../contract'
import { DEFAULT_PALETTE } from './palette'

/**
 * 自研图表模型的归一化：把后端宽松的 ChartOption 收成引擎内部确定形状。
 * 与 ECharts / Pyecharts 的 option 语义对齐（直角、环形、雷达、仪表盘、漏斗、热力、
 * K 线、箱线、关系、树、矩形树、桑基），但只保留引擎真画得出来的子集；
 * 未识别字段直接忽略，不抛异常 —— 后端先加了新字段时老引擎降级渲染而不是白屏。
 */

export type VizSeriesType =
  | 'line'
  | 'bar'
  | 'pie'
  | 'scatter'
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

export type VizAxisType = 'category' | 'value' | 'log' | 'time'

export interface VizAxis {
  type: VizAxisType
  data: string[]
  name?: string
  boundaryGap: boolean
  min?: number
  max?: number
  logBase?: number
}

export interface VizSeriesPoint {
  x: number
  y: number
}

export interface VizSlice {
  name: string
  value: number
}

export interface VizRadarValue {
  name: string
  values: number[]
}

export interface VizHeatPoint {
  x: number
  y: number
  value: number
}

export interface VizCandle {
  open: number
  close: number
  low: number
  high: number
}

export interface VizBox {
  min: number
  q1: number
  median: number
  q3: number
  max: number
}

export interface VizGraphNode {
  name: string
  value: number
  x?: number
  y?: number
  symbolSize?: number
  category?: string
}

export interface VizGraphLink {
  source: string
  target: string
  value: number
}

export interface VizTreeNode {
  name: string
  value: number
  children: VizTreeNode[]
}

export interface VizTreemapNode {
  name: string
  value: number
  children: VizTreemapNode[]
}

export interface VizSankeyNode {
  name: string
}

export interface VizSankeyLink {
  source: string
  target: string
  value: number
}

export interface VizGauge {
  min: number
  max: number
  value: number
  name: string
  unit: string
  splitNumber: number
}

export interface VizRadarIndicator {
  name: string
  max: number
  min: number
}

export interface VizRadarConfig {
  indicators: VizRadarIndicator[]
}

export interface VizVisualMap {
  min: number
  max: number
  colors: string[]
}

export interface VizMarkLine {
  name?: string
  yAxis?: number
  xAxis?: number
}

export type VizMarkPointType = 'max' | 'min' | 'average'

export interface VizMarkPoint {
  type: VizMarkPointType
  name?: string
}

export interface VizSeries {
  type: VizSeriesType
  name: string
  /** 类目轴：数值数组（与 xAxis.data 对齐） */
  values: number[]
  /** 饼图 / 漏斗条目 */
  slices: VizSlice[]
  /** 散点条目（与 values 并行保留原始 x） */
  points: VizSeriesPoint[]
  color?: string
  colorDown?: string
  smooth: boolean
  areaStyle: boolean
  stack?: string
  /** 雷达：多条数据折线 */
  radarData: VizRadarValue[]
  /** 漏斗条目（保持顺序） */
  funnel: VizSlice[]
  /** 热力点 */
  heatmap: VizHeatPoint[]
  /** K 线 */
  candles: VizCandle[]
  /** 箱线 */
  boxes: VizBox[]
  /** 关系图 */
  graphNodes: VizGraphNode[]
  graphLinks: VizGraphLink[]
  graphLayout?: 'circular' | 'force' | 'none'
  /** 树图 */
  tree?: VizTreeNode
  treeOrient?: 'TB' | 'LR'
  /** 矩形树 */
  treemap: VizTreemapNode[]
  /** 桑基 */
  sankeyNodes: VizSankeyNode[]
  sankeyLinks: VizSankeyLink[]
  /** 旭日图（环形层级） */
  sunburst: VizTreemapNode[]
  /** 主题河流：按名称分组的 (x, value) 序列 */
  riverThemes: Array<{ name: string; points: VizSeriesPoint[] }>
  /** 仪表盘 */
  gauge?: VizGauge
  /** 双 y 轴：指向 yAxis[0] 或 yAxis[1] */
  yAxisIndex: number
  /** 饼图：玫瑰图模式与内外半径百分比 */
  roseType?: 'radius' | 'area'
  radius?: [number, number]
  center?: [number, number]
  /** 标记线 / 标记点 */
  markLine: VizMarkLine[]
  markPoint: VizMarkPoint[]
  showLabel: boolean
}

export interface VizModel {
  series: VizSeries[]
  xAxis: VizAxis
  yAxis: VizAxis
  yAxis2?: VizAxis
  palette: string[]
  legend: boolean
  tooltip: boolean
  title?: string
  showSymbol: boolean
  radar: VizRadarConfig
  visualMap?: VizVisualMap
  dataZoom?: { start: number; end: number }
  label: boolean
}

type RawObj = Record<string, unknown>

function isObj(v: unknown): v is RawObj {
  return v != null && typeof v === 'object' && !Array.isArray(v)
}

function asSeriesList(raw: ChartOption['series']): RawObj[] {
  if (raw == null) return []
  const list = Array.isArray(raw) ? raw : [raw]
  return list.filter((s): s is RawObj => s != null && typeof s === 'object')
}

function toNumber(v: unknown): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0
  if (typeof v === 'string') {
    const n = Number(v)
    return Number.isFinite(n) ? n : 0
  }
  if (Array.isArray(v)) {
    const last = v[v.length - 1]
    return toNumber(last)
  }
  if (isObj(v) && 'value' in v) {
    return toNumber(v.value)
  }
  return 0
}

function unwrapValue(v: unknown): unknown {
  if (isObj(v) && 'value' in v) return v.value
  return v
}

function toPoint(v: unknown, index: number): VizSeriesPoint {
  if (Array.isArray(v) && v.length >= 2) {
    return { x: toNumber(v[0]), y: toNumber(v[1]) }
  }
  if (isObj(v)) {
    const value = v.value
    if (Array.isArray(value) && value.length >= 2) {
      return { x: toNumber(value[0]), y: toNumber(value[1]) }
    }
    if (typeof v.x === 'number' || typeof v.y === 'number') {
      return { x: toNumber(v.x), y: toNumber(v.y) }
    }
    return { x: index, y: toNumber(value) }
  }
  return { x: index, y: toNumber(v) }
}

function axisData(axis: unknown): string[] | null {
  if (axis == null) return null
  if (Array.isArray(axis)) {
    return axis.map((v) => (v == null ? '' : typeof v === 'object' ? String((v as { value?: unknown }).value ?? '') : String(v)))
  }
  if (isObj(axis)) {
    const data = axis.data
    if (Array.isArray(data)) return axisData(data)
    if (data != null) return [String(data)]
    return []
  }
  return null
}

function axisTypeOf(axis: unknown): VizAxisType {
  if (isObj(axis)) {
    const t = typeof axis.type === 'string' ? axis.type.toLowerCase() : ''
    if (t === 'value') return 'value'
    if (t === 'log') return 'log'
    if (t === 'time') return 'time'
  }
  return 'category'
}

function axisOptions(axis: unknown): { name?: string; min?: number; max?: number; logBase?: number } {
  if (isObj(axis)) {
    return {
      name: typeof axis.name === 'string' ? axis.name : undefined,
      min: typeof axis.min === 'number' ? axis.min : undefined,
      max: typeof axis.max === 'number' ? axis.max : undefined,
      logBase: typeof axis.logBase === 'number' && axis.logBase > 1 ? axis.logBase : undefined,
    }
  }
  return {}
}

function sliceList(rawData: unknown[]): VizSlice[] {
  return rawData.map((item, i) => {
    if (isObj(item)) {
      return {
        name: typeof item.name === 'string' ? item.name : `项${i + 1}`,
        value: toNumber(item.value),
      }
    }
    return { name: `项${i + 1}`, value: toNumber(item) }
  })
}

function parseTree(raw: unknown): VizTreeNode | undefined {
  if (!isObj(raw)) return undefined
  const childrenRaw = Array.isArray(raw.children) ? raw.children : []
  return {
    name: typeof raw.name === 'string' ? raw.name : '',
    value: toNumber(raw.value),
    children: childrenRaw.map(parseTree).filter((n): n is VizTreeNode => n != null),
  }
}

function parseTreemap(rawData: unknown[]): VizTreemapNode[] {
  return rawData.filter(isObj).map((raw, i) => {
    const childrenRaw = Array.isArray(raw.children) ? raw.children : []
    const children = parseTreemap(childrenRaw)
    return {
      name: typeof raw.name === 'string' ? raw.name : `项${i + 1}`,
      value: toNumber(raw.value) || children.reduce((s, c) => s + c.value, 0),
      children,
    }
  })
}

function parseMarkLine(raw: unknown): VizMarkLine[] {
  if (!isObj(raw) || !Array.isArray(raw.data)) return []
  const out: VizMarkLine[] = []
  for (const item of raw.data) {
    if (!isObj(item)) continue
    if (typeof item.yAxis === 'number') out.push({ yAxis: item.yAxis, name: typeof item.name === 'string' ? item.name : undefined })
    else if (typeof item.xAxis === 'number') out.push({ xAxis: item.xAxis, name: typeof item.name === 'string' ? item.name : undefined })
  }
  return out
}

function parseMarkPoint(raw: unknown): VizMarkPoint[] {
  if (!isObj(raw) || !Array.isArray(raw.data)) return []
  const out: VizMarkPoint[] = []
  for (const item of raw.data) {
    if (!isObj(item)) continue
    const t = typeof item.type === 'string' ? item.type.toLowerCase() : ''
    if (t === 'max' || t === 'min' || t === 'average') {
      out.push({ type: t, name: typeof item.name === 'string' ? item.name : undefined })
    }
  }
  return out
}

function parseRadius(raw: unknown): [number, number] | undefined {
  if (Array.isArray(raw) && raw.length >= 2) {
    const inner = parsePercent(raw[0], 45)
    const outer = parsePercent(raw[1], 70)
    return [Math.min(inner, outer), Math.max(inner, outer)]
  }
  if (typeof raw === 'string' || typeof raw === 'number') {
    const outer = parsePercent(raw, 70)
    return [outer * 0.62, outer]
  }
  return undefined
}

function parsePercent(v: unknown, fallback: number): number {
  if (typeof v === 'number') return v > 0 && v <= 1 ? v * 100 : v
  if (typeof v === 'string') {
    const n = Number(v.replace('%', ''))
    if (Number.isFinite(n)) return n
  }
  return fallback
}

function parseCenter(raw: unknown): [number, number] | undefined {
  if (Array.isArray(raw) && raw.length >= 2) {
    return [parsePercent(raw[0], 50), parsePercent(raw[1], 50)]
  }
  return undefined
}

function normalizeType(type: string): VizSeriesType {
  const t = type.toLowerCase()
  if (t === 'bar') return 'bar'
  if (t === 'pie') return 'pie'
  if (t === 'scatter' || t === 'effectscatter') return 'scatter'
  if (t === 'radar') return 'radar'
  if (t === 'gauge') return 'gauge'
  if (t === 'funnel') return 'funnel'
  if (t === 'heatmap') return 'heatmap'
  if (t === 'candlestick' || t === 'k') return 'candlestick'
  if (t === 'boxplot') return 'boxplot'
  if (t === 'graph') return 'graph'
  if (t === 'tree') return 'tree'
  if (t === 'treemap') return 'treemap'
  if (t === 'sankey') return 'sankey'
  if (t === 'sunburst') return 'sunburst'
  if (t === 'themeriver') return 'themeRiver'
  return 'line'
}

function parseRadar(rawList: RawObj[], modelRadar: VizRadarConfig, topRadar?: unknown): VizRadarConfig {
  const declared = rawList.map((r) => r.radar).find(isObj) ?? (isObj(topRadar) ? topRadar : undefined)
  // 有些 option 把 indicators 放在 series.radar 之外（顶层 radar.indicators），也有放在 series 里
  const indicatorRaw = declared && Array.isArray(declared.indicator)
    ? declared.indicator
    : rawList.flatMap((r) => (Array.isArray(r.indicator) ? r.indicator : []))
  const indicators: VizRadarIndicator[] = indicatorRaw.filter(isObj).map((it) => ({
    name: typeof it.name === 'string' ? it.name : '',
    max: typeof it.max === 'number' ? it.max : NaN,
    min: typeof it.min === 'number' ? it.min : 0,
  }))
  if (indicators.length === 0) return modelRadar
  // 没声明 max 的指标按该维度全部雷达数据的最大值补齐
  const columnMax: number[] = []
  let allMax = 0
  for (const raw of rawList) {
    if (normalizeType(String(raw.type ?? '')) !== 'radar') continue
    const data = Array.isArray(raw.data) ? raw.data : []
    for (const item of data) {
      const vals = Array.isArray(item) ? item : isObj(item) && Array.isArray(item.value) ? item.value : []
      vals.forEach((v, i) => {
        const n = toNumber(v)
        if (n > (columnMax[i] ?? 0)) columnMax[i] = n
        if (n > allMax) allMax = n
      })
    }
  }
  return {
    indicators: indicators.map((ind, i) => {
      const fallback = columnMax[i] ?? allMax ?? 100
      return {
        ...ind,
        max: Number.isFinite(ind.max) && ind.max > ind.min ? ind.max : Math.max(fallback, ind.min + 1),
      }
    }),
  }
}

/** 宽松 option → 引擎模型。pie 时 xAxis/yAxis 仍给空壳，调用方按 series.type 分流。 */
export function normalizeOption(option: ChartOption, title?: string): VizModel {
  const rawList = asSeriesList(option.series)
  const palette = Array.isArray(option.color)
    ? (option.color as unknown[]).filter((c): c is string => typeof c === 'string')
    : []
  const colors = palette.length > 0 ? palette : DEFAULT_PALETTE

  const radarConfig = parseRadar(rawList, { indicators: [] }, option.radar)

  const series: VizSeries[] = rawList.map((raw, idx) => {
    const type = normalizedTypeOf(raw)
    const name = typeof raw.name === 'string' ? raw.name : `系列${idx + 1}`
    const rawData = Array.isArray(raw.data) ? (raw.data as unknown[]) : []
    let slices: VizSlice[] = []
    let points: VizSeriesPoint[] = []
    let values: number[] = []
    let radarData: VizRadarValue[] = []
    let funnel: VizSlice[] = []
    let heatmap: VizHeatPoint[] = []
    let candles: VizCandle[] = []
    let boxes: VizBox[] = []
    let graphNodes: VizGraphNode[] = []
    let graphLinks: VizGraphLink[] = []
    let tree: VizTreeNode | undefined
    let treemap: VizTreemapNode[] = []
    let sankeyNodes: VizSankeyNode[] = []
    let sankeyLinks: VizSankeyLink[] = []
    let sunburst: VizTreemapNode[] = []
    let riverThemes: Array<{ name: string; points: VizSeriesPoint[] }> = []
    let gauge: VizGauge | undefined

    if (type === 'pie') {
      slices = sliceList(rawData)
      values = slices.map((s) => s.value)
    } else if (type === 'funnel') {
      funnel = sliceList(rawData)
      slices = funnel
      values = funnel.map((s) => s.value)
    } else if (type === 'radar') {
      radarData = rawData.map((item, i) => {
        if (Array.isArray(item)) return { name: `数据${i + 1}`, values: item.map((v) => toNumber(v)) }
        if (isObj(item)) {
          const vals = Array.isArray(item.value) ? item.value : []
          return { name: typeof item.name === 'string' ? item.name : `数据${i + 1}`, values: vals.map((v) => toNumber(v)) }
        }
        return { name: `数据${i + 1}`, values: [] }
      })
      values = radarData[0]?.values.slice() ?? []
    } else if (type === 'gauge') {
      const dataFirst = rawData[0]
      const value = typeof raw.value === 'number'
        ? raw.value
        : isObj(dataFirst) && typeof dataFirst.value === 'number'
          ? dataFirst.value
          : toNumber(unwrapValue(dataFirst))
      gauge = {
        min: typeof raw.min === 'number' ? raw.min : 0,
        max: typeof raw.max === 'number' ? raw.max : 100,
        value,
        name: typeof raw.name === 'string' ? raw.name : name,
        unit: typeof raw.unit === 'string' ? raw.unit : '',
        splitNumber: typeof raw.splitNumber === 'number' && raw.splitNumber > 0 ? Math.floor(raw.splitNumber) : 5,
      }
      slices = [{ name: gauge.name, value }]
      values = [value]
    } else if (type === 'heatmap') {
      heatmap = rawData.map((item) => {
        const v = unwrapValue(item)
        if (Array.isArray(v) && v.length >= 3) {
          return { x: toNumber(v[0]), y: toNumber(v[1]), value: toNumber(v[2]) }
        }
        return { x: 0, y: 0, value: toNumber(v) }
      })
      values = heatmap.map((h) => h.value)
    } else if (type === 'candlestick') {
      candles = rawData.map((item) => {
        const v = unwrapValue(item)
        const arr = Array.isArray(v) ? v : []
        return {
          open: toNumber(arr[0]),
          close: toNumber(arr[1]),
          low: toNumber(arr[2]),
          high: toNumber(arr[3]),
        }
      })
      values = candles.map((c) => c.close)
    } else if (type === 'boxplot') {
      boxes = rawData.map((item) => {
        const v = unwrapValue(item)
        const arr = Array.isArray(v) ? v : []
        return {
          min: toNumber(arr[0]),
          q1: toNumber(arr[1]),
          median: toNumber(arr[2]),
          q3: toNumber(arr[3]),
          max: toNumber(arr[4]),
        }
      })
      values = boxes.map((b) => b.median)
    } else if (type === 'graph') {
      const nodesRaw = Array.isArray(raw.nodes) ? raw.nodes : rawData
      graphNodes = nodesRaw.filter(isObj).map((n) => ({
        name: typeof n.name === 'string' ? n.name : String(n.id ?? ''),
        value: toNumber(n.value),
        x: typeof n.x === 'number' ? n.x : undefined,
        y: typeof n.y === 'number' ? n.y : undefined,
        symbolSize: typeof n.symbolSize === 'number' ? n.symbolSize : undefined,
        category: typeof n.category === 'string' || typeof n.category === 'number' ? String(n.category) : undefined,
      }))
      const linksRaw = Array.isArray(raw.links) ? raw.links : []
      graphLinks = linksRaw.filter(isObj).map((l) => ({
        source: typeof l.source === 'string' ? l.source : String(l.source ?? ''),
        target: typeof l.target === 'string' ? l.target : String(l.target ?? ''),
        value: l.value != null ? toNumber(l.value) : 1,
      }))
      values = graphNodes.map((n) => n.value)
    } else if (type === 'tree') {
      tree = parseTree(rawData[0] ?? raw.data)
      values = tree ? [tree.value] : []
    } else if (type === 'treemap') {
      treemap = parseTreemap(rawData)
      values = treemap.map((n) => n.value)
    } else if (type === 'sunburst') {
      sunburst = parseTreemap(rawData)
      values = sunburst.map((n) => n.value)
    } else if (type === 'themeRiver') {
      // data: [[x, value, name], ...]
      const map = new Map<string, VizSeriesPoint[]>()
      for (const item of rawData) {
        if (!Array.isArray(item) || item.length < 3) continue
        const x = typeof item[0] === 'number' ? item[0] : Number(item[0])
        const v = toNumber(item[1])
        const nm = String(item[2])
        const list = map.get(nm) ?? []
        list.push({ x: Number.isFinite(x) ? x : list.length, y: v })
        map.set(nm, list)
      }
      riverThemes = [...map.entries()].map(([name, points]) => ({ name, points }))
      values = riverThemes.map((t) => t.points.reduce((sum, p) => sum + p.y, 0))
    } else if (type === 'sankey') {
      const nodesRaw = Array.isArray(raw.data) ? raw.data : Array.isArray(raw.nodes) ? raw.nodes : []
      sankeyNodes = nodesRaw.filter(isObj).map((n) => ({ name: typeof n.name === 'string' ? n.name : String(n.id ?? '') }))
      const linksRaw = Array.isArray(raw.links) ? raw.links : []
      sankeyLinks = linksRaw.filter(isObj).map((l) => ({
        source: typeof l.source === 'string' ? l.source : String(l.source ?? ''),
        target: typeof l.target === 'string' ? l.target : String(l.target ?? ''),
        value: toNumber(l.value),
      }))
      values = sankeyLinks.map((l) => l.value)
    } else if (type === 'scatter') {
      points = rawData.map((item, i) => toPoint(item, i))
      const cats = axisData(option.xAxis)
      if (cats && cats.length > 0) {
        points = points.map((p, i) => {
          const rawItem = rawData[i]
          if (Array.isArray(rawItem) && typeof rawItem[0] === 'string') {
            const pos = cats.indexOf(rawItem[0])
            return { x: pos >= 0 ? pos : p.x, y: p.y }
          }
          return p
        })
      }
      values = points.map((p) => p.y)
    } else {
      values = rawData.map((v) => toNumber(v))
      points = values.map((y, i) => ({ x: i, y }))
    }

    const itemStyle = isObj(raw.itemStyle) ? raw.itemStyle : null
    const color = itemStyle && typeof itemStyle.color === 'string'
      ? itemStyle.color
      : typeof raw.color === 'string'
        ? raw.color
        : undefined
    const colorDown = itemStyle && typeof itemStyle.color0 === 'string' ? itemStyle.color0 : undefined
    const areaStyle = raw.areaStyle != null
    const smooth = raw.smooth === true || (typeof raw.smooth === 'number' && raw.smooth > 0)
    const label = isObj(raw.label) ? raw.label : null
    const showLabel = label != null && label.show !== false && (label.show === true || idx === 0)
    const roseType = raw.roseType === 'radius'
      ? 'radius'
      : raw.roseType === 'area'
        ? 'area'
        : raw.roseType === true
          ? 'radius'
          : undefined
    const graphLayoutRaw = typeof raw.layout === 'string' ? raw.layout.toLowerCase() : ''
    const graphLayout = graphLayoutRaw === 'force' ? 'force' : graphLayoutRaw === 'none' ? 'none' : 'circular'
    const treeOrient = raw.orient === 'LR' || raw.orient === 'RL' ? 'LR' : 'TB'

    return {
      type,
      name,
      values,
      slices,
      points,
      color,
      colorDown,
      smooth,
      areaStyle,
      stack: typeof raw.stack === 'string' ? raw.stack : undefined,
      radarData,
      funnel,
      heatmap,
      candles,
      boxes,
      graphNodes,
      graphLinks,
      graphLayout,
      tree,
      treeOrient,
      treemap,
      sankeyNodes,
      sankeyLinks,
      sunburst,
      riverThemes,
      gauge,
      yAxisIndex: typeof raw.yAxisIndex === 'number' && raw.yAxisIndex > 0 ? 1 : 0,
      roseType,
      radius: parseRadius(raw.radius),
      center: parseCenter(raw.center),
      markLine: parseMarkLine(raw.markLine),
      markPoint: parseMarkPoint(raw.markPoint),
      showLabel,
    }
  })

  const cats = axisData(option.xAxis)
  const xOpt = axisOptions(option.xAxis)
  const xType = axisTypeOf(option.xAxis)
  const yAxisRawList = Array.isArray(option.yAxis) ? option.yAxis : [option.yAxis]
  const yOpt = axisOptions(yAxisRawList[0])
  const yType = axisTypeOf(yAxisRawList[0])
  const hasPie = series.some((s) => s.type === 'pie')
  const isBar = series.some((s) => s.type === 'bar')
  const maxLen = series.reduce((m, s) => Math.max(m, s.values.length), 0)
  const xData = cats && cats.length > 0
    ? cats
    : Array.from({ length: hasPie ? 0 : maxLen }, (_, i) => String(i + 1))

  const xAxis: VizAxis = {
    type: xType,
    data: xType === 'category' ? xData : (cats ?? []),
    name: xOpt.name,
    boundaryGap: xType === 'category' ? (isBar || (!cats && maxLen === 0)) : false,
    logBase: xOpt.logBase,
  }
  const yAxis: VizAxis = {
    type: yType === 'category' ? 'value' : yType,
    data: [],
    name: yOpt.name,
    boundaryGap: false,
    min: yOpt.min,
    max: yOpt.max,
    logBase: yOpt.logBase,
  }
  let yAxis2: VizAxis | undefined
  if (yAxisRawList.length > 1) {
    const second = axisOptions(yAxisRawList[1])
    yAxis2 = {
      type: 'value',
      data: [],
      name: second.name,
      boundaryGap: false,
      min: second.min,
      max: second.max,
    }
  }
  const showSymbol = rawList.some((r) => r.showSymbol !== false && String(r.type ?? '').toLowerCase() !== 'bar')
  const visualMapRaw = isObj(option.visualMap) ? option.visualMap : null
  let visualMap: VizVisualMap | undefined
  if (visualMapRaw) {
    const range = isObj(visualMapRaw.inRange) ? visualMapRaw.inRange : null
    const inRangeColors = range && Array.isArray(range.color) ? range.color.filter((c): c is string => typeof c === 'string') : []
    const hmVals = series.flatMap((s) => s.heatmap.map((h) => h.value))
    visualMap = {
      min: typeof visualMapRaw.min === 'number' ? visualMapRaw.min : hmVals.length ? Math.min(...hmVals) : 0,
      max: typeof visualMapRaw.max === 'number' ? visualMapRaw.max : hmVals.length ? Math.max(...hmVals) : 1,
      colors: inRangeColors.length > 0 ? inRangeColors : ['#e6f4ff', '#1677ff', '#003a8c'],
    }
  }
  const dataZoomRaw = Array.isArray(option.dataZoom) ? option.dataZoom[0] : option.dataZoom
  let dataZoom: { start: number; end: number } | undefined
  if (isObj(dataZoomRaw)) {
    const start = typeof dataZoomRaw.start === 'number' ? Math.max(0, Math.min(100, dataZoomRaw.start)) : 0
    const end = typeof dataZoomRaw.end === 'number' ? Math.max(start, Math.min(100, dataZoomRaw.end)) : 100
    if (start > 0 || end < 100) dataZoom = { start, end }
  }
  const label = isObj(option.label) ? option.label : null
  return {
    series,
    xAxis,
    yAxis,
    yAxis2,
    palette: colors,
    legend: series.length > 1,
    tooltip: true,
    title,
    showSymbol,
    radar: radarConfig,
    visualMap,
    dataZoom,
    label: label != null && label.show === true,
  }
}

function normalizedTypeOf(raw: RawObj): VizSeriesType {
  return normalizeType(typeof raw.type === 'string' ? raw.type : 'line')
}

export function seriesColor(model: VizModel, index: number): string {
  const s = model.series[index]
  if (s?.color) return s.color
  return model.palette[index % model.palette.length] ?? '#1677ff'
}

export function pieSliceColor(model: VizModel, sliceIndex: number): string {
  return model.palette[sliceIndex % model.palette.length] ?? '#1677ff'
}

/** 饼图第一条 series（模型只取第一条 pie）。 */
export function pieSeries(model: VizModel): VizSeries | undefined {
  return model.series.find((s) => s.type === 'pie')
}

export function firstSeriesOfType<T extends VizSeriesType>(model: VizModel, type: T): VizSeries | undefined {
  return model.series.find((s) => s.type === type)
}

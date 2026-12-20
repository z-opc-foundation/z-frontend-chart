import { formatValue } from './scale'
import type { ChartLayout, CartLayout, PieLayout } from './layout'
import { pieSeries, seriesColor, type VizModel } from './model'
import {
  boxplotLayout,
  candlestickLayout,
  funnelLayout,
  gaugeLayout,
  graphLayout,
  heatmapLayout,
  interpolateColor,
  radarLayout,
  sankeyLayout,
  sunburstLayout,
  themeRiverLayout,
  treemapLayout,
  treeLayout,
  type SankeyLinkLayout,
} from './specialLayouts'

/** Canvas 绘制层：只认「模型 + 几何 + 主题」，不碰 DOM 事件与状态。 */

export interface VizTheme {
  background: string
  text: string
  textMuted: string
  gridLine: string
  axisLine: string
  fontFamily: string
  fontSize: number
  tooltipBg: string
  tooltipText: string
}

export const DEFAULT_VIZ_THEME: VizTheme = {
  background: 'transparent',
  text: '#1d2333',
  textMuted: '#6b7280',
  gridLine: '#f0f0f0',
  axisLine: '#d9d9d9',
  fontFamily: '-apple-system, "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif',
  fontSize: 12,
  tooltipBg: 'rgba(35, 41, 61, 0.92)',
  tooltipText: '#ffffff',
}

export interface PaintState {
  hoverSeries: number | null
  hoverData: number | null
  width: number
  height: number
}

/** 没有可绘制 2D 上下文（jsdom/无 GPU）时返回 false，由上层降级。 */
export type Ctx2D = CanvasRenderingContext2D

export function paint(
  ctx: Ctx2D,
  model: VizModel,
  layout: ChartLayout,
  state: PaintState,
  theme: VizTheme = DEFAULT_VIZ_THEME,
): void {
  const { width, height } = state
  ctx.clearRect(0, 0, width, height)
  if (theme.background !== 'transparent') {
    ctx.fillStyle = theme.background
    ctx.fillRect(0, 0, width, height)
  }
  ctx.font = `${theme.fontSize}px ${theme.fontFamily}`
  ctx.textBaseline = 'middle'
  paintLegend(ctx, model, layout, width, theme)
  const lh = layout.legendHeight
  const plotLeft = 44
  const plotTop = lh + 8
  const plotW = Math.max(10, width - plotLeft - 16)
  const plotH = Math.max(10, height - plotTop - 24)
  switch (layout.kind) {
    case 'pie':
      if (layout.pie) paintPie(ctx, model, layout.pie, state, theme)
      break
    case 'cartesian':
      if (layout.cart) paintCartesian(ctx, model, layout.cart, state, theme)
      break
    case 'radar':
      paintRadar(ctx, model, layout, state, theme, width, height)
      break
    case 'gauge':
      paintGauge(ctx, model, layout, theme, width, height)
      break
    case 'funnel':
      paintFunnel(ctx, model, state, theme, width, lh, height)
      break
    case 'heatmap':
      paintHeatmap(ctx, model, theme, plotLeft, plotTop, plotW, plotH)
      break
    case 'candlestick':
      paintCandlestick(ctx, model, state, theme, width, height, lh)
      break
    case 'boxplot':
      paintBoxplot(ctx, model, state, theme, width, height, lh)
      break
    case 'graph':
      paintGraph(ctx, model, state, theme, width, height, lh)
      break
    case 'tree':
      paintTree(ctx, model, state, theme, width, height, lh)
      break
    case 'treemap':
      paintTreemap(ctx, model, state, theme, plotLeft, plotTop, plotW, plotH)
      break
    case 'sankey':
      paintSankey(ctx, model, state, theme, width, height, lh)
      break
    case 'sunburst':
      paintSunburst(ctx, model, state, theme, width, height, lh)
      break
    case 'themeRiver':
      paintThemeRiver(ctx, model, state, theme, width, height, lh)
      break
    default:
      break
  }
}

function paintLegend(
  ctx: Ctx2D,
  model: VizModel,
  layout: ChartLayout,
  width: number,
  theme: VizTheme,
): void {
  if (!model.legend || layout.legendHeight <= 8) return
  const items = model.series.map((s, i) => ({ label: s.name, color: seriesColor(model, i) }))
  if (items.length === 0) return
  ctx.font = `${theme.fontSize}px ${theme.fontFamily}`
  let total = 0
  const widths = items.map((item) => {
    const w = 12 + 6 + ctx.measureText(item.label).width + 18
    total += w
    return w
  })
  let x = Math.max(8, (width - total) / 2)
  const y = layout.legendHeight / 2
  items.forEach((item, i) => {
    ctx.fillStyle = item.color
    ctx.beginPath()
    ctx.arc(x + 5, y, 5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = theme.text
    ctx.textAlign = 'left'
    ctx.fillText(item.label, x + 14, y)
    x += widths[i] ?? 0
  })
}

function paintCartesian(
  ctx: Ctx2D,
  model: VizModel,
  cart: CartLayout,
  state: PaintState,
  theme: VizTheme,
): void {
  const { plot, yTicks, xLabels, series } = cart
  const horizontal = cart.horizontal

  // 网格线 + 值轴标签
  ctx.strokeStyle = theme.gridLine
  ctx.lineWidth = 1
  if (horizontal) {
    ctx.textAlign = 'center'
    ctx.fillStyle = theme.textMuted
    for (const tick of yTicks) {
      const tx = tick.x ?? plot.left
      const x = Math.round(tx) + 0.5
      ctx.beginPath()
      ctx.moveTo(x, plot.top)
      ctx.lineTo(x, plot.bottom)
      ctx.stroke()
      ctx.fillText(tick.label, tx, plot.bottom + 14)
    }
    // 类目标签
    ctx.fillStyle = theme.textMuted
    ctx.textAlign = 'right'
    ctx.fillText('', plot.left - 8, 0)
    xLabels.forEach((item, i) => {
      if (i % Math.max(1, Math.ceil(xLabels.length / Math.max(1, Math.floor(plot.height / 24)))) !== 0) return
      const label = item.label.length > 10 ? item.label.slice(0, 9) + '…' : item.label
      ctx.fillText(label, plot.left - 8, item.y ?? plot.top)
    })
    // 基线
    ctx.strokeStyle = theme.axisLine
    ctx.beginPath()
    ctx.moveTo(Math.round(plot.left) + 0.5, plot.top)
    ctx.lineTo(Math.round(plot.left) + 0.5, plot.bottom)
    ctx.stroke()
  } else {
    ctx.textAlign = 'right'
    ctx.fillStyle = theme.textMuted
    for (const tick of yTicks) {
      const y = Math.round(tick.y) + 0.5
      ctx.beginPath()
      ctx.moveTo(plot.left, y)
      ctx.lineTo(plot.right, y)
      ctx.stroke()
      ctx.fillText(tick.label, plot.left - 8, tick.y)
    }
    // 第二 y 轴（右侧）
    if (cart.y2Ticks && cart.y2Ticks.length > 0) {
      ctx.textAlign = 'left'
      ctx.fillStyle = theme.textMuted
      for (const tick of cart.y2Ticks) {
        ctx.fillText(tick.label, plot.right + 6, tick.y)
      }
    }
    // 基线
    ctx.strokeStyle = theme.axisLine
    ctx.beginPath()
    ctx.moveTo(plot.left, Math.round(plot.bottom) + 0.5)
    ctx.lineTo(plot.right, Math.round(plot.bottom) + 0.5)
    ctx.stroke()
    // x 轴标签：多了就抽稀，保证不互相压住
    ctx.fillStyle = theme.textMuted
    ctx.textAlign = 'center'
    const maxLabels = Math.max(1, Math.floor(plot.width / 56))
    const step = Math.max(1, Math.ceil(xLabels.length / maxLabels))
    xLabels.forEach((item, i) => {
      if (i % step !== 0 && i !== xLabels.length - 1) return
      const label = item.label.length > 12 ? item.label.slice(0, 11) + '…' : item.label
      ctx.fillText(label, item.x, plot.bottom + 16)
    })
  }

  // 绘图区裁剪
  ctx.save()
  ctx.beginPath()
  ctx.rect(plot.left - 4, plot.top - 4, plot.width + 8, plot.height + 8)
  ctx.clip()

  const hoveredSeries = state.hoverSeries
  const hoveredData = state.hoverData
  series.forEach((sl) => {
    const s = model.series[sl.index]
    if (!s) return
    const color = seriesColor(model, sl.index)
    const dim = hoveredSeries != null && hoveredSeries !== sl.index && hoveredData != null
    ctx.globalAlpha = dim ? 0.35 : 1
    if (s.type === 'bar') {
      sl.bars.forEach((b, i) => {
        ctx.fillStyle = color
        if (hoveredData === i && hoveredSeries === sl.index) {
          ctx.globalAlpha = 1
        } else if (hoveredData === i) {
          ctx.globalAlpha = dim ? 0.35 : 0.75
        } else {
          ctx.globalAlpha = dim ? 0.35 : 1
        }
        roundRect(ctx, b.x, b.y, b.width, b.height, Math.min(4, Math.min(b.width, b.height) / 2))
        ctx.fill()
      })
      ctx.globalAlpha = 1
    } else if (s.type === 'scatter') {
      ctx.fillStyle = color
      for (const p of sl.points) {
        ctx.beginPath()
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    } else {
      // 折线（可选平滑 / 面积）
      if (sl.points.length === 0) return
      if (s.areaStyle) {
        ctx.beginPath()
        if (horizontal) {
          ctx.moveTo(plot.left, sl.points[0]!.y)
          drawLinePath(ctx, sl.points, s.smooth, true)
          ctx.lineTo(plot.left, sl.points[sl.points.length - 1]!.y)
        } else {
          ctx.moveTo(sl.points[0]!.x, plot.bottom)
          drawLinePath(ctx, sl.points, s.smooth)
          ctx.lineTo(sl.points[sl.points.length - 1]!.x, plot.bottom)
        }
        ctx.closePath()
        ctx.globalAlpha = (dim ? 0.35 : 1) * 0.16
        ctx.fillStyle = color
        ctx.fill()
        ctx.globalAlpha = dim ? 0.35 : 1
      }
      ctx.strokeStyle = color
      ctx.lineWidth = 2
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      ctx.beginPath()
      drawLinePath(ctx, sl.points, s.smooth, horizontal)
      ctx.stroke()
      if (model.showSymbol || sl.points.length <= 24) {
        sl.points.forEach((p, i) => {
          if (hoveredSeries === sl.index && hoveredData === i) return
          ctx.beginPath()
          ctx.arc(p.x, p.y, 3, 0, Math.PI * 2)
          ctx.fillStyle = '#fff'
          ctx.fill()
          ctx.lineWidth = 1.5
          ctx.strokeStyle = color
          ctx.stroke()
        })
      }
      ctx.globalAlpha = 1
    }
  })

  // 标记线与标签
  for (const ml of cart.markLines) {
    ctx.strokeStyle = '#fa8c16'
    ctx.lineWidth = 1.2
    ctx.setLineDash([5, 3])
    ctx.beginPath()
    ctx.moveTo(ml.x1, ml.y1)
    ctx.lineTo(ml.x2, ml.y2)
    ctx.stroke()
    ctx.setLineDash([])
    if (ml.label) {
      ctx.fillStyle = '#fa8c16'
      ctx.textAlign = ml.horizontal ? 'left' : 'center'
      ctx.font = `${theme.fontSize - 1}px ${theme.fontFamily}`
      ctx.fillText(ml.label, ml.horizontal ? ml.x1 + 4 : ml.x1, ml.horizontal ? ml.y1 - 8 : ml.y1 + 10)
    }
  }
  // 标记点
  for (const mp of cart.markPoints) {
    ctx.fillStyle = mp.color
    ctx.beginPath()
    ctx.arc(mp.x, mp.y, 3, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1
    ctx.stroke()
    if (mp.label) {
      ctx.fillStyle = mp.color
      ctx.textAlign = 'center'
      ctx.font = `${theme.fontSize - 1}px ${theme.fontFamily}`
      ctx.fillText(mp.label, mp.x, mp.y - 10)
    }
  }

  // hover 高亮点与竖向/横向指示线
  if (hoveredData != null) {
    const label = xLabels[hoveredData]
    if (label) {
      ctx.strokeStyle = theme.axisLine
      ctx.lineWidth = 1
      ctx.setLineDash([4, 3])
      ctx.beginPath()
      if (horizontal) {
        const ly = Math.round(label.y ?? plot.top) + 0.5
        ctx.moveTo(plot.left, ly)
        ctx.lineTo(plot.right, ly)
      } else {
        ctx.moveTo(Math.round(label.x) + 0.5, plot.top)
        ctx.lineTo(Math.round(label.x) + 0.5, plot.bottom)
      }
      ctx.stroke()
      ctx.setLineDash([])
    }
    const target = series.find((sl) => sl.index === (hoveredSeries ?? series[0]?.index))
    const point = target?.points[hoveredData]
    if (target && point) {
      const s = model.series[target.index]
      const color = seriesColor(model, target.index)
      if (s?.type === 'bar') {
        const bar = target.bars[hoveredData]
        if (bar) {
          ctx.fillStyle = color
          ctx.globalAlpha = 0.9
          roundRect(ctx, bar.x, bar.y, bar.width, bar.height, Math.min(4, Math.min(bar.width, bar.height) / 2))
          ctx.fill()
          ctx.globalAlpha = 1
        }
      } else {
        ctx.beginPath()
        ctx.arc(point.x, point.y, 5.5, 0, Math.PI * 2)
        ctx.fillStyle = '#fff'
        ctx.fill()
        ctx.lineWidth = 2.5
        ctx.strokeStyle = color
        ctx.stroke()
      }
    }
  }
  ctx.restore()
}

function drawLinePath(ctx: Ctx2D, points: Array<{ x: number; y: number }>, smooth: boolean, horizontal = false): void {
  if (points.length === 0) return
  ctx.moveTo(points[0]!.x, points[0]!.y)
  if (!smooth || points.length < 3) {
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i]!.x, points[i]!.y)
    }
    return
  }
  // 中点二次贝塞尔：曲线经过每段中点，无需张力参数
  for (let i = 1; i < points.length - 1; i++) {
    const cur = points[i]!
    const next = points[i + 1]!
    const mx = (cur.x + next.x) / 2
    const my = (cur.y + next.y) / 2
    ctx.quadraticCurveTo(cur.x, cur.y, mx, my)
  }
  const last = points[points.length - 1]!
  ctx.lineTo(last.x, last.y)
  void horizontal
}

function paintPie(
  ctx: Ctx2D,
  model: VizModel,
  pie: PieLayout,
  state: PaintState,
  theme: VizTheme,
): void {
  const series = pieSeries(model)
  const hovered = state.hoverData
  for (const slice of pie.slices) {
    const active = hovered === slice.index
    const color = model.palette[slice.index % model.palette.length] ?? '#1677ff'
    const offset = active ? 6 : 0
    const mid = (slice.startAngle + slice.endAngle) / 2
    const ox = Math.cos(mid) * offset
    const oy = Math.sin(mid) * offset
    ctx.save()
    ctx.translate(ox, oy)
    ctx.beginPath()
    slice.path.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x, p.y)
      else ctx.lineTo(p.x, p.y)
    })
    ctx.closePath()
    ctx.fillStyle = color
    ctx.globalAlpha = hovered != null && !active ? 0.55 : 1
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.restore()
    ctx.globalAlpha = 1
    // 标签（扇区足够大时显示名称 + 百分比）
    if (slice.percent >= 0.04) {
      const lr = (pie.innerRadius + pie.outerRadius) / 2
      const lx = pie.cx + Math.cos(mid) * lr
      const ly = pie.cy + Math.sin(mid) * lr
      ctx.fillStyle = '#fff'
      ctx.textAlign = 'center'
      ctx.font = `600 ${theme.fontSize}px ${theme.fontFamily}`
      ctx.fillText(`${(slice.percent * 100).toFixed(0)}%`, lx, ly)
    }
  }
  // 中心文字：总量
  const total = series?.slices.reduce((sum, s) => sum + Math.max(0, s.value), 0) ?? 0
  if (pie.innerRadius > 0) {
    ctx.fillStyle = theme.text
    ctx.textAlign = 'center'
    ctx.font = `600 ${Math.max(12, Math.round(pie.innerRadius * 0.36))}px ${theme.fontFamily}`
    ctx.fillText(formatValue(total), pie.cx, pie.cy - 6)
    ctx.fillStyle = theme.textMuted
    ctx.font = `${theme.fontSize}px ${theme.fontFamily}`
    ctx.fillText(series?.name ?? '合计', pie.cx, pie.cy + 12)
  }
}

function paintRadar(
  ctx: Ctx2D,
  model: VizModel,
  layout: ChartLayout,
  state: PaintState,
  theme: VizTheme,
  width: number,
  height: number,
): void {
  const top = layout.legendHeight
  const cx = width / 2
  const cy = top + (height - top) / 2
  const radius = Math.max(20, Math.min((width - 80) / 2, (height - top - 40) / 2))
  const radar = radarLayout(model, cx, cy, radius)
  // 网格环
  ctx.strokeStyle = theme.gridLine
  ctx.lineWidth = 1
  for (const ring of radar.rings) {
    ctx.beginPath()
    radar.axes.forEach((axis, i) => {
      const x = cx + Math.cos(axis.angle) * radius * ring
      const y = cy + Math.sin(axis.angle) * radius * ring
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    })
    ctx.closePath()
    ctx.stroke()
  }
  // 辐射轴与指标名
  ctx.fillStyle = theme.textMuted
  ctx.textAlign = 'center'
  for (const axis of radar.axes) {
    ctx.strokeStyle = theme.gridLine
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(axis.x, axis.y)
    ctx.stroke()
    const lx = cx + Math.cos(axis.angle) * (radius + 16)
    const ly = cy + Math.sin(axis.angle) * (radius + 16)
    ctx.fillText(axis.name, lx, ly)
  }
  // 数据多边形
  for (const s of radar.series) {
    const dim = state.hoverSeries != null && state.hoverSeries !== s.index
    for (const polygon of s.polygons) {
      if (polygon.length === 0) continue
      ctx.beginPath()
      polygon.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y)
        else ctx.lineTo(p.x, p.y)
      })
      ctx.closePath()
      ctx.globalAlpha = dim ? 0.2 : 0.22
      ctx.fillStyle = s.color
      ctx.fill()
      ctx.globalAlpha = dim ? 0.4 : 1
      ctx.strokeStyle = s.color
      ctx.lineWidth = 2
      ctx.stroke()
      for (const p of polygon) {
        ctx.beginPath()
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2)
        ctx.fillStyle = '#fff'
        ctx.fill()
        ctx.lineWidth = 1.5
        ctx.strokeStyle = s.color
        ctx.stroke()
      }
    }
  }
  ctx.globalAlpha = 1
}

function paintGauge(
  ctx: Ctx2D,
  model: VizModel,
  layout: ChartLayout,
  theme: VizTheme,
  width: number,
  height: number,
): void {
  const top = layout.legendHeight
  const cx = width / 2
  const cy = top + (height - top) * 0.56
  const radius = Math.max(20, Math.min((width - 40) / 2, (height - top - 20) / 2))
  const gauge = gaugeLayout(model, cx, cy, radius)
  // 背景弧
  ctx.beginPath()
  ctx.arc(cx, cy, radius, gauge.startAngle, gauge.endAngle)
  ctx.strokeStyle = theme.gridLine
  ctx.lineWidth = Math.max(8, radius * 0.1)
  ctx.lineCap = 'round'
  ctx.stroke()
  // 数值弧
  ctx.beginPath()
  ctx.arc(cx, cy, radius, gauge.startAngle, gauge.pointerAngle)
  ctx.strokeStyle = gauge.color
  ctx.stroke()
  // 刻度
  for (const tick of gauge.ticks) {
    ctx.beginPath()
    ctx.moveTo(tick.x1, tick.y1)
    ctx.lineTo(tick.x2, tick.y2)
    ctx.strokeStyle = tick.major ? theme.textMuted : theme.axisLine
    ctx.lineWidth = tick.major ? 1.5 : 1
    ctx.stroke()
    if (tick.major && tick.label) {
      ctx.fillStyle = theme.textMuted
      ctx.textAlign = 'center'
      ctx.font = `${theme.fontSize - 1}px ${theme.fontFamily}`
      const lx = cx + Math.cos(tick.angle) * (radius - radius * 0.17)
      const ly = cy + Math.sin(tick.angle) * (radius - radius * 0.17)
      ctx.fillText(tick.label, lx, ly)
    }
  }
  // 指针
  ctx.beginPath()
  ctx.moveTo(cx, cy)
  ctx.lineTo(gauge.pointer.x, gauge.pointer.y)
  ctx.strokeStyle = gauge.color
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, cy, 5, 0, Math.PI * 2)
  ctx.fillStyle = gauge.color
  ctx.fill()
  // 中心数值与名称
  ctx.fillStyle = theme.text
  ctx.textAlign = 'center'
  ctx.font = `700 ${Math.max(14, Math.round(radius * 0.22))}px ${theme.fontFamily}`
  ctx.fillText(`${formatValue(gauge.value)}${gauge.unit}`, cx, cy + radius * 0.42)
  ctx.fillStyle = theme.textMuted
  ctx.font = `${theme.fontSize}px ${theme.fontFamily}`
  ctx.fillText(gauge.name, cx, cy + radius * 0.62)
}

function paintFunnel(
  ctx: Ctx2D,
  model: VizModel,
  state: PaintState,
  theme: VizTheme,
  width: number,
  lh: number,
  height: number,
): void {
  const left = 56
  const rightPad = 72
  const top = lh + 10
  const w = Math.max(80, width - left - rightPad)
  const h = Math.max(40, height - top - 16)
  const cx = left + w / 2
  const funnel = funnelLayout(model, cx, top, w, h)
  for (const slice of funnel.slices) {
    const active = state.hoverData === slice.index
    const tw = slice.topWidth
    const bw = slice.bottomWidth
    const gap = 2
    const y0 = slice.y + gap
    const y1 = slice.y + slice.height - gap
    ctx.beginPath()
    ctx.moveTo(slice.x - tw / 2, y0)
    ctx.lineTo(slice.x + tw / 2, y0)
    ctx.lineTo(slice.x + bw / 2, y1)
    ctx.lineTo(slice.x - bw / 2, y1)
    ctx.closePath()
    ctx.fillStyle = slice.color
    ctx.globalAlpha = state.hoverData != null && !active ? 0.6 : 0.9
    ctx.fill()
    ctx.globalAlpha = 1
    // 内部名称
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.font = `600 ${theme.fontSize}px ${theme.fontFamily}`
    const midY = (y0 + y1) / 2
    if (Math.min(tw, bw) > 70) ctx.fillText(slice.name, slice.x, midY)
    // 右侧占比
    ctx.fillStyle = theme.textMuted
    ctx.textAlign = 'left'
    ctx.fillText(`${formatValue(slice.value)} (${(slice.percent * 100).toFixed(1)}%)`, cx + w / 2 + 8, midY)
  }
}

function paintHeatmap(
  ctx: Ctx2D,
  model: VizModel,
  theme: VizTheme,
  left: number,
  top: number,
  width: number,
  height: number,
): void {
  const hm = heatmapLayout(model, left, top, width, height)
  for (const cell of hm.cells) {
    ctx.fillStyle = cell.color
    roundRect(ctx, cell.x, cell.y, cell.width, cell.height, 2)
    ctx.fill()
  }
  // 轴标签
  ctx.fillStyle = theme.textMuted
  ctx.textAlign = 'center'
  ctx.font = `${theme.fontSize - 1}px ${theme.fontFamily}`
  const cw = width / Math.max(1, hm.xLabels.length)
  hm.xLabels.forEach((label, i) => {
    const text = label.length > 8 ? label.slice(0, 7) + '…' : label
    ctx.fillText(text, left + cw * (i + 0.5), top + height + 12)
  })
  ctx.textAlign = 'right'
  const ch = height / Math.max(1, hm.yLabels.length)
  hm.yLabels.forEach((label, i) => {
    const text = label.length > 8 ? label.slice(0, 7) + '…' : label
    ctx.fillText(text, left - 6, top + ch * (i + 0.5))
  })
  // 色阶条
  const barW = 8
  const barH = Math.min(80, height)
  const bx = left + width + 10
  const by = top
  const steps = 24
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1)
    ctx.fillStyle = interpolateColor(hm.colors, t)
    ctx.fillRect(bx, by + barH * (1 - (i + 1) / steps), barW, barH / steps + 0.5)
  }
  ctx.fillStyle = theme.textMuted
  ctx.textAlign = 'left'
  ctx.fillText(formatValue(hm.max), bx + barW + 4, by + 4)
  ctx.fillText(formatValue(hm.min), bx + barW + 4, by + barH - 4)
}

function paintCandlestick(
  ctx: Ctx2D,
  model: VizModel,
  state: PaintState,
  theme: VizTheme,
  width: number,
  height: number,
  lh: number,
): void {
  const left = 56
  const top = lh + 8
  const w = Math.max(60, width - left - 18)
  const h = Math.max(50, height - top - 10)
  const cl = candlestickLayout(model, left, top, w, h)
  // 网格 + y 刻度
  ctx.strokeStyle = theme.gridLine
  ctx.lineWidth = 1
  ctx.fillStyle = theme.textMuted
  ctx.textAlign = 'right'
  for (const tick of cl.yTicks) {
    const y = Math.round(tick.y) + 0.5
    ctx.beginPath()
    ctx.moveTo(cl.plot.left, y)
    ctx.lineTo(cl.plot.right, y)
    ctx.stroke()
    ctx.fillText(tick.label, cl.plot.left - 8, tick.y)
  }
  // K 线
  cl.candles.forEach((c) => {
    const active = state.hoverData === c.index
    const bodyTop = Math.min(c.yOpen, c.yClose)
    const bodyH = Math.max(1, Math.abs(c.yClose - c.yOpen))
    ctx.strokeStyle = c.color
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(Math.round(c.x) + 0.5, c.yHigh)
    ctx.lineTo(Math.round(c.x) + 0.5, c.yLow)
    ctx.stroke()
    ctx.fillStyle = c.color
    ctx.globalAlpha = state.hoverData != null && !active ? 0.55 : 1
    ctx.fillRect(c.x - c.width / 2, bodyTop, c.width, bodyH)
    ctx.globalAlpha = 1
  })
  // x 标签抽稀
  ctx.fillStyle = theme.textMuted
  ctx.textAlign = 'center'
  const step = Math.max(1, Math.ceil(cl.xLabels.length / Math.max(1, Math.floor(cl.plot.width / 64))))
  cl.xLabels.forEach((label, i) => {
    if (i % step !== 0) return
    ctx.fillText(label.label.length > 10 ? label.label.slice(0, 9) + '…' : label.label, label.x, cl.plot.bottom - 12)
  })
}

function paintBoxplot(
  ctx: Ctx2D,
  model: VizModel,
  state: PaintState,
  theme: VizTheme,
  width: number,
  height: number,
  lh: number,
): void {
  const left = 56
  const top = lh + 8
  const w = Math.max(60, width - left - 18)
  const h = Math.max(50, height - top - 10)
  const bl = boxplotLayout(model, left, top, w, h)
  ctx.strokeStyle = theme.gridLine
  ctx.lineWidth = 1
  ctx.fillStyle = theme.textMuted
  ctx.textAlign = 'right'
  for (const tick of bl.yTicks) {
    const y = Math.round(tick.y) + 0.5
    ctx.beginPath()
    ctx.moveTo(bl.plot.left, y)
    ctx.lineTo(bl.plot.right, y)
    ctx.stroke()
    ctx.fillText(tick.label, bl.plot.left - 8, tick.y)
  }
  for (const b of bl.boxes) {
    const active = state.hoverData === b.index
    ctx.globalAlpha = state.hoverData != null && !active ? 0.55 : 1
    // 须
    ctx.strokeStyle = b.color
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(b.x, b.yMin)
    ctx.lineTo(b.x, b.yQ1)
    ctx.moveTo(b.x, b.yQ3)
    ctx.lineTo(b.x, b.yMax)
    ctx.moveTo(b.x - b.width / 4, b.yMin)
    ctx.lineTo(b.x + b.width / 4, b.yMin)
    ctx.moveTo(b.x - b.width / 4, b.yMax)
    ctx.lineTo(b.x + b.width / 4, b.yMax)
    ctx.stroke()
    // 箱体
    const boxTop = Math.min(b.yQ1, b.yQ3)
    const boxH = Math.max(1, Math.abs(b.yQ3 - b.yQ1))
    ctx.fillStyle = b.color
    ctx.globalAlpha = (state.hoverData != null && !active ? 0.55 : 1) * 0.28
    ctx.fillRect(b.x - b.width / 2, boxTop, b.width, boxH)
    ctx.globalAlpha = state.hoverData != null && !active ? 0.55 : 1
    ctx.strokeRect(b.x - b.width / 2, boxTop, b.width, boxH)
    // 中位线
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(b.x - b.width / 2, b.yMedian)
    ctx.lineTo(b.x + b.width / 2, b.yMedian)
    ctx.stroke()
    ctx.globalAlpha = 1
  }
  ctx.fillStyle = theme.textMuted
  ctx.textAlign = 'center'
  const step = Math.max(1, Math.ceil(bl.xLabels.length / Math.max(1, Math.floor(bl.plot.width / 64))))
  bl.xLabels.forEach((label, i) => {
    if (i % step !== 0) return
    ctx.fillText(label.label.length > 10 ? label.label.slice(0, 9) + '…' : label.label, label.x, bl.plot.bottom - 12)
  })
}

function paintGraph(
  ctx: Ctx2D,
  model: VizModel,
  state: PaintState,
  theme: VizTheme,
  width: number,
  height: number,
  lh: number,
): void {
  const gl = graphLayout(model, 20, lh + 10, width - 40, height - lh - 20)
  ctx.strokeStyle = '#c8ced8'
  for (const l of gl.links) {
    ctx.beginPath()
    ctx.moveTo(l.x1, l.y1)
    ctx.lineTo(l.x2, l.y2)
    ctx.lineWidth = l.width
    ctx.stroke()
  }
  ctx.font = `${theme.fontSize - 1}px ${theme.fontFamily}`
  ctx.textAlign = 'center'
  gl.nodes.forEach((n, i) => {
    const active = state.hoverData === i
    ctx.beginPath()
    ctx.arc(n.x, n.y, active ? n.r + 2 : n.r, 0, Math.PI * 2)
    ctx.fillStyle = n.color
    ctx.globalAlpha = state.hoverData != null && !active ? 0.6 : 0.9
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.fillStyle = theme.text
    ctx.fillText(n.name, n.x, n.y + n.r + 10)
  })
}

function paintTree(
  ctx: Ctx2D,
  model: VizModel,
  state: PaintState,
  theme: VizTheme,
  width: number,
  height: number,
  lh: number,
): void {
  const tl = treeLayout(model, 30, lh + 16, width - 60, height - lh - 32)
  ctx.strokeStyle = '#c8ced8'
  ctx.lineWidth = 1.5
  for (const l of tl.links) {
    ctx.beginPath()
    if (tl.orient === 'TB') {
      const my = (l.y1 + l.y2) / 2
      ctx.moveTo(l.x1, l.y1)
      ctx.bezierCurveTo(l.x1, my, l.x2, my, l.x2, l.y2)
    } else {
      const mx = (l.x1 + l.x2) / 2
      ctx.moveTo(l.x1, l.y1)
      ctx.bezierCurveTo(mx, l.y1, mx, l.y2, l.x2, l.y2)
    }
    ctx.stroke()
  }
  for (const n of tl.nodes) {
    const color = model.palette[n.depth % model.palette.length] ?? '#1677ff'
    ctx.beginPath()
    ctx.arc(n.x, n.y, n.children > 0 ? 6 : 4, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = theme.text
    ctx.font = `${theme.fontSize - 1}px ${theme.fontFamily}`
    if (tl.orient === 'TB') {
      ctx.textAlign = 'center'
      ctx.fillText(n.name, n.x, n.y - 10)
    } else {
      ctx.textAlign = 'left'
      ctx.fillText(n.name, n.x + 10, n.y)
    }
  }
  void state
}

function paintTreemap(
  ctx: Ctx2D,
  model: VizModel,
  state: PaintState,
  theme: VizTheme,
  left: number,
  top: number,
  width: number,
  height: number,
): void {
  const tm = treemapLayout(model, left, top, width, height)
  tm.rects.forEach((r, i) => {
    const active = state.hoverData === i
    ctx.fillStyle = r.color
    ctx.globalAlpha = state.hoverData != null && !active ? 0.6 : 0.9
    ctx.fillRect(r.x + 1, r.y + 1, Math.max(1, r.width - 2), Math.max(1, r.height - 2))
    ctx.globalAlpha = 1
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1.5
    ctx.strokeRect(r.x + 1, r.y + 1, Math.max(1, r.width - 2), Math.max(1, r.height - 2))
    if (r.width > 44 && r.height > 20) {
      ctx.fillStyle = '#fff'
      ctx.font = `600 ${theme.fontSize}px ${theme.fontFamily}`
      ctx.textAlign = 'left'
      ctx.fillText(r.name.length > 8 ? r.name.slice(0, 7) + '…' : r.name, r.x + 6, r.y + 13)
      if (r.height > 36) {
        ctx.font = `${theme.fontSize - 1}px ${theme.fontFamily}`
        ctx.fillText(formatValue(r.value), r.x + 6, r.y + 28)
      }
    }
  })
}

function sankeyLinkPath(ctx: Ctx2D, l: SankeyLinkLayout): void {
  const mx = (l.x1 + l.x2) / 2
  const half = l.width / 2
  ctx.beginPath()
  ctx.moveTo(l.x1, l.sy)
  ctx.bezierCurveTo(mx, l.sy, mx, l.ty, l.x2, l.ty)
  ctx.lineTo(l.x2, l.ty + l.width)
  ctx.bezierCurveTo(mx, l.ty + l.width, mx, l.sy + l.width, l.x1, l.sy + l.width)
  ctx.closePath()
  void half
}

function paintSankey(
  ctx: Ctx2D,
  model: VizModel,
  state: PaintState,
  theme: VizTheme,
  width: number,
  height: number,
  lh: number,
): void {
  const sl = sankeyLayout(model, 56, lh + 12, width - 112, height - lh - 28)
  for (const l of sl.links) {
    ctx.fillStyle = l.color
    ctx.globalAlpha = 0.25
    sankeyLinkPath(ctx, { ...l, sy: l.ty * 0 + l.y1 - l.width / 2, ty: l.y2 - l.width / 2 })
    ctx.fill()
    ctx.globalAlpha = 1
  }
  for (const n of sl.nodes) {
    ctx.fillStyle = n.color
    ctx.fillRect(n.x, n.y, n.width, n.height)
    ctx.fillStyle = theme.text
    ctx.font = `${theme.fontSize - 1}px ${theme.fontFamily}`
    if (n.column === 0) {
      ctx.textAlign = 'right'
      ctx.fillText(n.name, n.x - 6, n.y + Math.min(n.height / 2, 8))
    } else {
      ctx.textAlign = 'left'
      ctx.fillText(n.name, n.x + n.width + 6, n.y + Math.min(n.height / 2, 8))
    }
  }
  void state
}

function paintSunburst(
  ctx: Ctx2D,
  model: VizModel,
  state: PaintState,
  theme: VizTheme,
  width: number,
  height: number,
  lh: number,
): void {
  const top = lh
  const cx = width / 2
  const cy = top + (height - top) / 2
  const outer = Math.max(30, Math.min((width - 40) / 2, (height - top - 24) / 2))
  const inner = outer * 0.18
  const sb = sunburstLayout(model, cx, cy, outer, inner)
  for (const slice of sb.slices) {
    const active = state.hoverData === sb.slices.indexOf(slice)
    ctx.beginPath()
    slice.path.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)))
    ctx.closePath()
    ctx.fillStyle = slice.color
    ctx.globalAlpha = state.hoverData != null && !active ? 0.55 : 0.92
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1
    ctx.stroke()
    if (slice.endAngle - slice.startAngle > 0.28 && slice.outerRadius - slice.innerRadius > 16) {
      const mid = (slice.startAngle + slice.endAngle) / 2
      const r = (slice.innerRadius + slice.outerRadius) / 2
      ctx.fillStyle = '#fff'
      ctx.textAlign = 'center'
      ctx.font = `${theme.fontSize - 1}px ${theme.fontFamily}`
      ctx.fillText(slice.name.length > 6 ? slice.name.slice(0, 5) + '…' : slice.name, cx + Math.cos(mid) * r, cy + Math.sin(mid) * r)
    }
  }
}

function paintThemeRiver(
  ctx: Ctx2D,
  model: VizModel,
  state: PaintState,
  theme: VizTheme,
  width: number,
  height: number,
  lh: number,
): void {
  const left = 56
  const top = lh + 8
  const w = Math.max(60, width - left - 18)
  const h = Math.max(40, height - top - 30)
  const rv = themeRiverLayout(model, left, top, w, h, model.xAxis.data)
  // 网格 + y 刻度
  ctx.strokeStyle = theme.gridLine
  ctx.lineWidth = 1
  ctx.fillStyle = theme.textMuted
  ctx.textAlign = 'right'
  for (const tick of rv.yTicks) {
    const y = Math.round(tick.y) + 0.5
    ctx.beginPath()
    ctx.moveTo(rv.plot.left, y)
    ctx.lineTo(rv.plot.right, y)
    ctx.stroke()
    ctx.fillText(tick.label, rv.plot.left - 8, tick.y)
  }
  rv.layers.forEach((layer, i) => {
    const active = state.hoverData === i
    ctx.beginPath()
    layer.path.forEach((p, hi) => (hi === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)))
    ctx.closePath()
    ctx.fillStyle = layer.color
    ctx.globalAlpha = state.hoverData != null && !active ? 0.45 : 0.78
    ctx.fill()
    ctx.globalAlpha = 1
  })
  // x 标签抽稀
  ctx.fillStyle = theme.textMuted
  ctx.textAlign = 'center'
  const step = Math.max(1, Math.ceil(rv.xLabels.length / Math.max(1, Math.floor(w / 56))))
  rv.xLabels.forEach((l, i) => {
    if (i % step !== 0) return
    ctx.fillText(l.label.length > 8 ? l.label.slice(0, 7) + '…' : l.label, l.x, rv.plot.bottom + 14)
  })
}

function roundRect(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number): void {
  if (w <= 0 || h <= 0) return
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

/** tooltip 文本模型（DOM 浮层渲染用）：标题 + 每系列一行。 */
export interface VizTooltipModel {
  title: string
  rows: Array<{ color: string; name: string; value: string }>
}

export function tooltipModel(
  model: VizModel,
  kind: ChartLayout['kind'],
  seriesIndex: number,
  dataIndex: number,
): VizTooltipModel | null {
  if (kind === 'pie') {
    const pie = pieSeries(model)
    const slice = pie?.slices[dataIndex]
    if (!pie || !slice) return null
    const total = pie.slices.reduce((sum, s) => sum + Math.max(0, s.value), 0)
    const percent = total > 0 ? ((slice.value / total) * 100).toFixed(1) : '0'
    return {
      title: slice.name,
      rows: [
        {
          color: model.palette[dataIndex % model.palette.length] ?? '#1677ff',
          name: pie.name,
          value: `${formatValue(slice.value)} (${percent}%)`,
        },
      ],
    }
  }
  if (kind === 'funnel') {
    const s = model.series.find((it) => it.type === 'funnel')
    const item = s?.funnel[dataIndex]
    if (!s || !item) return null
    const total = s.funnel.reduce((sum, f) => sum + Math.max(0, f.value), 0)
    const percent = total > 0 ? ((item.value / total) * 100).toFixed(1) : '0'
    return {
      title: item.name,
      rows: [{ color: model.palette[dataIndex % model.palette.length] ?? '#1677ff', name: s.name, value: `${formatValue(item.value)} (${percent}%)` }],
    }
  }
  if (kind === 'heatmap') {
    const s = model.series.find((it) => it.type === 'heatmap')
    const cell = s?.heatmap[dataIndex]
    if (!s || !cell) return null
    const xl = model.xAxis.data[cell.x] ?? String(cell.x)
    const yl = model.yAxis.data[cell.y] ?? String(cell.y)
    return { title: `${xl} · ${yl}`, rows: [{ color: model.palette[0] ?? '#1677ff', name: s.name, value: formatValue(cell.value) }] }
  }
  if (kind === 'candlestick') {
    const s = model.series.find((it) => it.type === 'candlestick')
    const c = s?.candles[dataIndex]
    if (!s || !c) return null
    return {
      title: model.xAxis.data[dataIndex] ?? String(dataIndex + 1),
      rows: [
        { color: s.color ?? '#f5222d', name: '开', value: formatValue(c.open) },
        { color: s.color ?? '#f5222d', name: '收', value: formatValue(c.close) },
        { color: s.color ?? '#f5222d', name: '低', value: formatValue(c.low) },
        { color: s.color ?? '#f5222d', name: '高', value: formatValue(c.high) },
      ],
    }
  }
  if (kind === 'boxplot') {
    const s = model.series.find((it) => it.type === 'boxplot')
    const b = s?.boxes[dataIndex]
    if (!s || !b) return null
    return {
      title: model.xAxis.data[dataIndex] ?? String(dataIndex + 1),
      rows: [
        { color: model.palette[0] ?? '#1677ff', name: 'min', value: formatValue(b.min) },
        { color: model.palette[0] ?? '#1677ff', name: 'Q1', value: formatValue(b.q1) },
        { color: model.palette[0] ?? '#1677ff', name: '中位', value: formatValue(b.median) },
        { color: model.palette[0] ?? '#1677ff', name: 'Q3', value: formatValue(b.q3) },
        { color: model.palette[0] ?? '#1677ff', name: 'max', value: formatValue(b.max) },
      ],
    }
  }
  if (kind === 'graph') {
    const s = model.series.find((it) => it.type === 'graph')
    const n = s?.graphNodes[dataIndex]
    if (!s || !n) return null
    return { title: n.name, rows: [{ color: model.palette[dataIndex % model.palette.length] ?? '#1677ff', name: '值', value: formatValue(n.value) }] }
  }
  if (kind === 'treemap') {
    const s = model.series.find((it) => it.type === 'treemap')
    const flat: Array<{ name: string; value: number }> = []
    const walk = (nodes: Array<{ name: string; value: number; children: Array<{ name: string; value: number; children: unknown[] }> }>): void => {
      for (const n of nodes) {
        if (n.children.length > 0) walk(n.children as never)
        else flat.push({ name: n.name, value: n.value })
      }
    }
    if (s) walk(s.treemap as never)
    const item = flat[dataIndex]
    if (!item) return null
    return { title: item.name, rows: [{ color: model.palette[dataIndex % model.palette.length] ?? '#1677ff', name: s?.name ?? '值', value: formatValue(item.value) }] }
  }
  if (kind === 'radar') {
    const s = model.series.find((it) => it.type === 'radar')
    const row = s?.radarData[dataIndex]
    if (!s || !row) return null
    return {
      title: row.name,
      rows: model.radar.indicators.map((ind, i) => ({
        color: model.palette[i % model.palette.length] ?? '#1677ff',
        name: ind.name,
        value: formatValue(row.values[i] ?? 0),
      })),
    }
  }
  if (kind === 'sunburst') {
    const s = model.series.find((it) => it.type === 'sunburst')
    if (!s) return null
    const flat: Array<{ name: string; value: number; depth: number; color: string }> = []
    let rootIdx = 0
    const walk = (nodes: Array<{ name: string; value: number; children: Array<{ name: string; value: number; children: unknown[] }> }>, depth: number, color: string): void => {
      for (const n of nodes) {
        const c = depth === 1 ? (model.palette[rootIdx % model.palette.length] ?? '#1677ff') : color
        rootIdx += depth === 1 ? 1 : 0
        flat.push({ name: n.name, value: n.value, depth, color: c })
        if (n.children.length > 0) walk(n.children as never, depth + 1, c)
      }
    }
    walk(s.sunburst as never, 1, model.palette[0] ?? '#1677ff')
    const item = flat[dataIndex]
    if (!item) return null
    return { title: item.name, rows: [{ color: item.color, name: `第 ${item.depth} 层`, value: formatValue(item.value) }] }
  }
  if (kind === 'themeRiver') {
    const s = model.series.find((it) => it.type === 'themeRiver')
    const stream = s?.riverThemes[dataIndex]
    if (!s || !stream) return null
    return {
      title: stream.name,
      rows: [{ color: model.palette[dataIndex % model.palette.length] ?? '#1677ff', name: s.name, value: formatValue(stream.points.reduce((a, p) => a + p.y, 0)) }],
    }
  }
  if (kind === 'gauge' || kind === 'sankey' || kind === 'tree') {
    return null
  }
  const title = model.xAxis.data[dataIndex] ?? ''
  const rows: VizTooltipModel['rows'] = []
  model.series.forEach((s, i) => {
    if (s.type === 'pie') return
    if (seriesIndex !== i && seriesIndex != null) {
      if (s.type === 'scatter') return
    }
    const raw = s.type === 'scatter' ? s.points[dataIndex]?.y : s.values[dataIndex]
    if (raw == null) return
    rows.push({ color: seriesColor(model, i), name: s.name, value: formatValue(raw) })
  })
  if (rows.length === 0) return null
  return { title, rows }
}

import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import type { ChartOption } from '../contract'
import { normalizeOption, type VizModel } from '../engine/model'
import { hitTestCartesian, hitTestPie, layoutChart, type ChartLayout } from '../engine/layout'
import { boxplotLayout, candlestickLayout, funnelLayout, gaugeLayout, graphLayout, heatmapLayout, radarLayout, sankeyLayout, treemapLayout, treeLayout } from '../engine/specialLayouts'
import { DEFAULT_VIZ_THEME, paint, tooltipModel, type VizTheme, type VizTooltipModel } from '../engine/paint'

export interface VizChartProps {
  /** ECharts 形状的 option（与 z-render ChartWidget 同一份输入，视觉全由本引擎决定） */
  option: ChartOption
  /** 显式高度；缺省 100% 撑满父容器（父容器必须有确定高度） */
  height?: number | string
  width?: number | string
  title?: string
  theme?: Partial<VizTheme>
  /** 无障碍描述（默认「数据可视化图表」） */
  ariaLabel?: string
  className?: string
  style?: CSSProperties
  /** 点击图元（拿到的就是当前 governed 的 series/data 下标） */
  onClick?: (info: { kind: ChartLayout['kind']; seriesIndex: number; dataIndex: number; name: string; value: number }) => void
}

interface Size {
  width: number
  height: number
}

/**
 * 自研 Canvas 图表引擎（零依赖，不引 ECharts / zrender）：
 * 模型归一化 → 几何布局 → Canvas 2D 绘制 → 指针命中测试 + DOM tooltip。
 * 输入仍是 ECharts option 的宽松形状，可无缝替换 z-render 的 ChartWidget。
 */
export function VizChart({
  option,
  height = '100%',
  width = '100%',
  title,
  theme,
  ariaLabel = '数据可视化图表',
  className,
  style,
  onClick,
}: VizChartProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState<Size>({ width: 0, height: 0 })
  const [hover, setHover] = useState<{ seriesIndex: number; dataIndex: number; x: number; y: number } | null>(null)
  const [unsupported, setUnsupported] = useState(false)

  const mergedTheme = useMemo<VizTheme>(() => ({ ...DEFAULT_VIZ_THEME, ...theme }), [theme])
  const model = useMemo<VizModel>(() => normalizeOption(option, title), [option, title])

  // 尺寸跟随容器（ResizeObserver + window resize 双保险，卸载时清理）
  useEffect(() => {
    const el = containerRef.current
    if (!el) return undefined
    const measure = (): void => {
      const rect = el.getBoundingClientRect()
      const w = Math.floor(rect.width || el.clientWidth || 0)
      const h = Math.floor(rect.height || el.clientHeight || 0)
      setSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }))
    }
    measure()
    let observer: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure)
      observer.observe(el)
    }
    window.addEventListener('resize', measure)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  const layout = useMemo<ChartLayout | null>(
    () => (size.width > 0 && size.height > 0 ? layoutChart(model, size) : null),
    [model, size],
  )

  // 重绘：只在模型/尺寸/hover/主题变化时跑
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !layout || size.width <= 0 || size.height <= 0) return
    const dpr = typeof window !== 'undefined' && window.devicePixelRatio ? window.devicePixelRatio : 1
    canvas.width = Math.floor(size.width * dpr)
    canvas.height = Math.floor(size.height * dpr)
    canvas.style.width = `${size.width}px`
    canvas.style.height = `${size.height}px`
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      setUnsupported(true)
      return
    }
    setUnsupported(false)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    paint(
      ctx,
      model,
      layout,
      {
        width: size.width,
        height: size.height,
        hoverSeries: hover?.seriesIndex ?? null,
        hoverData: hover?.dataIndex ?? null,
      },
      mergedTheme,
    )
  }, [model, layout, size, hover, mergedTheme])

  const locate = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current
    if (!canvas || !layout) return null
    const rect = canvas.getBoundingClientRect()
    const px = clientX - rect.left
    const py = clientY - rect.top
    const lh = layout.legendHeight
    if (layout.kind === 'pie' && layout.pie) {
      const hit = hitTestPie(layout.pie, px, py)
      return hit ? { hit, px, py } : null
    }
    if (layout.kind === 'cartesian' && layout.cart) {
      const hit = hitTestCartesian(layout.cart, px, py)
      return hit ? { hit, px, py } : null
    }
    if (layout.kind === 'funnel') {
      const f = funnelLayout(model, px + 0, lh + 10, size.width - 128, size.height - lh - 26)
      const cx = 56 + Math.max(80, size.width - 128) / 2
      const target = f.slices.find((s) => py >= s.y && py <= s.y + s.height && Math.abs(px - cx) <= Math.max(s.topWidth, s.bottomWidth) / 2)
      return target ? { hit: { kind: 'funnel' as const, seriesIndex: 0, dataIndex: target.index, x: px, y: py }, px, py } : null
    }
    if (layout.kind === 'heatmap') {
      const hm = heatmapLayout(model, 44, lh + 8, Math.max(10, size.width - 96), Math.max(10, size.height - lh - 32))
      const found = hm.cells.find((c) => px >= c.x && px <= c.x + c.width && py >= c.y && py <= c.y + c.height)
      return found ? { hit: { kind: 'heatmap' as const, seriesIndex: 0, dataIndex: hm.cells.indexOf(found), x: px, y: py }, px, py } : null
    }
    if (layout.kind === 'radar') {
      const top = lh
      const cx = size.width / 2
      const cy = top + (size.height - top) / 2
      const radius = Math.max(20, Math.min((size.width - 80) / 2, (size.height - top - 40) / 2))
      const rl = radarLayout(model, cx, cy, radius)
      // 命中最近的数据顶点所在系列
      let best: { series: number; data: number; dist: number } | null = null
      for (const s of rl.series) {
        s.polygons.forEach((poly, di) => {
          poly.forEach((pt) => {
            const dist = Math.hypot(pt.x - px, pt.y - py)
            if (dist <= 16 && (!best || dist < best.dist)) best = { series: s.index, data: di, dist }
          })
        })
      }
      const hit = best as { series: number; data: number } | null
      return hit ? { hit: { kind: 'radar' as const, seriesIndex: hit.series, dataIndex: hit.data, x: px, y: py }, px, py } : null
    }
    if (layout.kind === 'treemap') {
      const tm = treemapLayout(model, 44, lh + 8, Math.max(10, size.width - 60), Math.max(10, size.height - lh - 32))
      const idx = tm.rects.findIndex((r) => px >= r.x && px <= r.x + r.width && py >= r.y && py <= r.y + r.height)
      return idx >= 0 ? { hit: { kind: 'treemap' as const, seriesIndex: 0, dataIndex: idx, x: px, y: py }, px, py } : null
    }
    if (layout.kind === 'candlestick') {
      const cl = candlestickLayout(model, 56, lh + 8, Math.max(60, size.width - 74), Math.max(50, size.height - lh - 18))
      const c = cl.candles.find((k) => Math.abs(px - k.x) <= cl.band / 2 && py >= Math.min(k.yHigh, k.yLow) && py <= Math.max(k.yHigh, k.yLow))
      return c ? { hit: { kind: 'candlestick' as const, seriesIndex: 0, dataIndex: c.index, x: c.x, y: c.yHigh }, px, py } : null
    }
    if (layout.kind === 'boxplot') {
      const bl = boxplotLayout(model, 56, lh + 8, Math.max(60, size.width - 74), Math.max(50, size.height - lh - 18))
      const b = bl.boxes.find((k) => Math.abs(px - k.x) <= bl.band / 2 && py >= k.yMax && py <= k.yMin)
      return b ? { hit: { kind: 'boxplot' as const, seriesIndex: 0, dataIndex: b.index, x: b.x, y: b.yMedian }, px, py } : null
    }
    if (layout.kind === 'gauge') {
      const cx = size.width / 2
      const cy = lh + (size.height - lh) * 0.56
      const radius = Math.max(20, Math.min((size.width - 40) / 2, (size.height - lh - 20) / 2))
      const g = gaugeLayout(model, cx, cy, radius)
      const dist = Math.hypot(px - cx, py - cy)
      return dist <= radius + 6 ? { hit: { kind: 'gauge' as const, seriesIndex: 0, dataIndex: 0, x: g.pointer.x, y: g.pointer.y }, px, py } : null
    }
    if (layout.kind === 'graph') {
      const gl = graphLayout(model, 20, lh + 10, Math.max(10, size.width - 40), Math.max(10, size.height - lh - 20))
      const idx = gl.nodes.findIndex((n) => Math.hypot(px - n.x, py - n.y) <= n.r + 4)
      return idx >= 0 ? { hit: { kind: 'graph' as const, seriesIndex: 0, dataIndex: idx, x: gl.nodes[idx]!.x, y: gl.nodes[idx]!.y }, px, py } : null
    }
    if (layout.kind === 'tree') {
      const tl = treeLayout(model, 30, lh + 16, Math.max(10, size.width - 60), Math.max(10, size.height - lh - 32))
      const idx = tl.nodes.findIndex((n) => Math.hypot(px - n.x, py - n.y) <= 14)
      return idx >= 0 ? { hit: { kind: 'tree' as const, seriesIndex: 0, dataIndex: idx, x: tl.nodes[idx]!.x, y: tl.nodes[idx]!.y }, px, py } : null
    }
    if (layout.kind === 'sankey') {
      const sl = sankeyLayout(model, 56, lh + 12, Math.max(10, size.width - 112), Math.max(10, size.height - lh - 28))
      const idx = sl.nodes.findIndex((n) => px >= n.x && px <= n.x + n.width && py >= n.y && py <= n.y + n.height)
      return idx >= 0 ? { hit: { kind: 'sankey' as const, seriesIndex: 0, dataIndex: idx, x: px, y: py }, px, py } : null
    }
    return null
  }

  const handleMove = (e: ReactPointerEvent<HTMLCanvasElement>): void => {
    const located = locate(e.clientX, e.clientY)
    if (!located) {
      if (hover) setHover(null)
      return
    }
    const { hit } = located
    setHover((prev) =>
      prev && prev.seriesIndex === hit.seriesIndex && prev.dataIndex === hit.dataIndex && prev.x === hit.x && prev.y === hit.y
        ? prev
        : { seriesIndex: hit.seriesIndex, dataIndex: hit.dataIndex, x: hit.x, y: hit.y },
    )
  }

  const handleLeave = (): void => {
    if (hover) setHover(null)
  }

  const handleClick = (): void => {
    if (!onClick || !hover) return
    const kind: ChartLayout['kind'] = layout?.kind ?? 'cartesian'
    let name = model.series[hover.seriesIndex]?.name ?? ''
    let value = model.series[hover.seriesIndex]?.values[hover.dataIndex] ?? 0
    if (kind === 'pie' || kind === 'funnel') {
      const slice = kind === 'pie'
        ? model.series.find((s) => s.type === 'pie')?.slices[hover.dataIndex]
        : model.series.find((s) => s.type === 'funnel')?.funnel[hover.dataIndex]
      name = slice?.name ?? ''
      value = slice?.value ?? 0
    } else if (kind === 'radar') {
      const row = model.series.find((s) => s.type === 'radar')?.radarData[hover.dataIndex]
      name = row?.name ?? ''
      value = row?.values.reduce((a, b) => a + b, 0) ?? 0
    } else if (kind === 'candlestick') {
      const c = model.series.find((s) => s.type === 'candlestick')?.candles[hover.dataIndex]
      name = model.xAxis.data[hover.dataIndex] ?? ''
      value = c?.close ?? 0
    } else if (kind === 'boxplot') {
      const b = model.series.find((s) => s.type === 'boxplot')?.boxes[hover.dataIndex]
      name = model.xAxis.data[hover.dataIndex] ?? ''
      value = b?.median ?? 0
    } else if (kind === 'heatmap') {
      const c = model.series.find((s) => s.type === 'heatmap')?.heatmap[hover.dataIndex]
      name = `${model.xAxis.data[c?.x ?? 0] ?? ''} · ${model.yAxis.data[c?.y ?? 0] ?? ''}`
      value = c?.value ?? 0
    } else if (kind === 'graph') {
      const nd = model.series.find((it) => it.type === 'graph')?.graphNodes[hover.dataIndex]
      name = nd?.name ?? ''
      value = nd?.value ?? 0
    } else if (kind === 'tree') {
      const root = model.series.find((it) => it.type === 'tree')?.tree
      const flat: Array<{ name: string; value: number }> = []
      const walkTree = (node: { name: string; value: number; children: Array<{ name: string; value: number; children: unknown[] }> }): void => {
        flat.push({ name: node.name, value: node.value })
        for (const c of node.children) walkTree(c as never)
      }
      if (root) walkTree(root as never)
      const nd = flat[hover.dataIndex]
      name = nd?.name ?? ''
      value = nd?.value ?? 0
    } else if (kind === 'sankey') {
      const nd = model.series.find((it) => it.type === 'sankey')?.sankeyNodes[hover.dataIndex]
      name = nd?.name ?? ''
      value = 0
    } else if (kind === 'treemap') {
      const s = model.series.find((it) => it.type === 'treemap')
      const flat: Array<{ name: string; value: number }> = []
      const walk = (nodes: Array<{ name: string; value: number; children: Array<{ name: string; value: number; children: unknown[] }> }>): void => {
        for (const n of nodes) {
          if (n.children.length > 0) walk(n.children as never)
          else flat.push({ name: n.name, value: n.value })
        }
      }
      if (s) walk(s.treemap as never)
      const item = flat[hover.dataIndex]
      name = item?.name ?? ''
      value = item?.value ?? 0
    }
    onClick({ kind, seriesIndex: hover.seriesIndex, dataIndex: hover.dataIndex, name, value })
  }

  const tooltip: VizTooltipModel | null = hover && layout
    ? tooltipModel(model, layout.kind, hover.seriesIndex, hover.dataIndex)
    : null

  const tooltipStyle: CSSProperties = hover && size.width > 0
    ? {
        left: Math.min(Math.max(8, hover.x + 12), Math.max(8, size.width - 180)),
        top: Math.max(8, hover.y - 12),
      }
    : {}

  return (
    <div
      ref={containerRef}
      className={className}
      data-viz-chart=""
      style={{ position: 'relative', width, height, minHeight: 40, overflow: 'hidden', ...style }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={ariaLabel}
        style={{ display: 'block', width: '100%', height: '100%', cursor: hover ? 'pointer' : 'default' }}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        onClick={handleClick}
      />
      {tooltip ? (
        <div
          data-viz-tooltip=""
          style={{
            position: 'absolute',
            pointerEvents: 'none',
            background: mergedTheme.tooltipBg,
            color: mergedTheme.tooltipText,
            borderRadius: 6,
            padding: '6px 10px',
            fontSize: 12,
            lineHeight: 1.6,
            whiteSpace: 'nowrap',
            zIndex: 5,
            boxShadow: '0 4px 12px rgba(0,0,0,.18)',
            ...tooltipStyle,
          }}
        >
          {tooltip.title ? <div style={{ fontWeight: 600, marginBottom: 2 }}>{tooltip.title}</div> : null}
          {tooltip.rows.map((row, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 8, height: 8, borderRadius: 4, background: row.color, display: 'inline-block' }} />
              <span style={{ opacity: 0.85 }}>{row.name}</span>
              <span style={{ fontWeight: 600, marginLeft: 'auto' }}>{row.value}</span>
            </div>
          ))}
        </div>
      ) : null}
      {unsupported ? (
        <div
          data-viz-fallback=""
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: mergedTheme.textMuted,
            fontSize: 12,
          }}
        >
          当前环境不支持 Canvas 2D
        </div>
      ) : null}
    </div>
  )
}

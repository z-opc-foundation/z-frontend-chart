import { describe, expect, it } from 'vitest'
import { normalizeOption } from './model'
import { chartKindOf, layoutChart } from './layout'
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
} from './specialLayouts'

describe('chartKindOf / layoutChart 特殊图分派', () => {
  it('雷达/仪表盘/漏斗/热力/K 线/箱线/关系/树/矩形树/桑基分别识别', () => {
    const cases: Array<[string, Record<string, unknown>]> = [
      ['radar', { radar: { indicator: [{ name: 'a', max: 10 }] }, series: [{ type: 'radar', data: [5] }] }],
      ['gauge', { series: [{ type: 'gauge', value: 50 }] }],
      ['funnel', { series: [{ type: 'funnel', data: [{ name: 'a', value: 1 }] }] }],
      ['heatmap', { xAxis: ['a'], yAxis: ['b'], series: [{ type: 'heatmap', data: [[0, 0, 1]] }] }],
      ['candlestick', { xAxis: ['d1'], series: [{ type: 'candlestick', data: [[1, 2, 0.5, 3]] }] }],
      ['boxplot', { xAxis: ['g1'], series: [{ type: 'boxplot', data: [[1, 2, 3, 4, 5]] }] }],
      ['graph', { series: [{ type: 'graph', nodes: [{ name: 'a' }], links: [] }] }],
      ['tree', { series: [{ type: 'tree', data: [{ name: 'root', children: [] }] }] }],
      ['treemap', { series: [{ type: 'treemap', data: [{ name: 'a', value: 1 }] }] }],
      ['sankey', { series: [{ type: 'sankey', data: [{ name: 'a' }], links: [] }] }],
      ['sunburst', { series: [{ type: 'sunburst', data: [{ name: 'a', value: 1 }] }] }],
      ['themeRiver', { series: [{ type: 'themeRiver', data: [[0, 1, 'A']] }] }],
    ]
    for (const [kind, option] of cases) {
      const model = normalizeOption(option)
      expect(chartKindOf(model)).toBe(kind)
      const layout = layoutChart(model, { width: 320, height: 220 })
      expect(layout.kind).toBe(kind)
    }
  })
})

describe('radarLayout', () => {
  it('三指标轴等分圆周，数据按 max 缩放进半径，全部点在圆内', () => {
    const model = normalizeOption({
      radar: { indicator: [{ name: 'A', max: 100 }, { name: 'B', max: 50 }, { name: 'C', max: 100 }] },
      series: [{ type: 'radar', data: [{ name: 's', value: [100, 25, 0] }] }],
    })
    const rl = radarLayout(model, 150, 150, 100)
    expect(rl.axes).toHaveLength(3)
    expect(rl.axes[0]!.angle).toBeCloseTo(-Math.PI / 2, 5)
    const poly = rl.series[0]!.polygons[0]!
    expect(Math.hypot(poly[0]!.x - 150, poly[0]!.y - 150)).toBeCloseTo(100, 4)
    expect(Math.hypot(poly[1]!.x - 150, poly[1]!.y - 150)).toBeCloseTo(50, 4)
    expect(Math.hypot(poly[2]!.x - 150, poly[2]!.y - 150)).toBeCloseTo(0, 4)
  })
})

describe('gaugeLayout', () => {
  it('270° 弧从 135° 到 405°，指针角度随值线性，刻度首尾为 min/max', () => {
    const model = normalizeOption({
      series: [{ type: 'gauge', value: 75, min: 0, max: 100, name: '完成率', unit: '%' }],
    })
    const g = gaugeLayout(model, 100, 100, 80)
    expect(g.startAngle).toBeCloseTo(Math.PI * 0.75, 5)
    expect(g.endAngle).toBeCloseTo(Math.PI * 0.75 + Math.PI * 1.5, 5)
    expect(g.pointerAngle).toBeCloseTo(Math.PI * 0.75 + Math.PI * 1.5 * 0.75, 5)
    const majors = g.ticks.filter((t) => t.major)
    expect(majors).toHaveLength(6)
    expect(majors[0]!.label).toBe('0')
    expect(majors[majors.length - 1]!.label).toBe('100')
  })
})

describe('funnelLayout', () => {
  it('切片宽从上到下递减，百分比合计 1', () => {
    const model = normalizeOption({
      series: [{ type: 'funnel', data: [{ name: '曝光', value: 100 }, { name: '点击', value: 40 }, { name: '成交', value: 10 }] }],
    })
    const f = funnelLayout(model, 200, 10, 300, 180)
    expect(f.slices).toHaveLength(3)
    expect(f.slices[0]!.topWidth).toBeGreaterThan(f.slices[0]!.bottomWidth)
    expect(f.slices[0]!.topWidth).toBeGreaterThan(f.slices[2]!.topWidth)
    const sum = f.slices.reduce((s, x) => s + x.percent, 0)
    expect(sum).toBeCloseTo(1, 6)
  })
})

describe('heatmapLayout / interpolateColor', () => {
  it('色带两端与中点插值', () => {
    const colors = ['#000000', '#ffffff']
    expect(interpolateColor(colors, 0)).toBe('rgb(0, 0, 0)')
    expect(interpolateColor(colors, 1)).toBe('rgb(255, 255, 255)')
    expect(interpolateColor(colors, 0.5)).toBe('rgb(128, 128, 128)')
  })

  it('单元格几何落在网格内，按 visualMap 着色', () => {
    const model = normalizeOption({
      xAxis: ['x1', 'x2'],
      yAxis: ['y1', 'y2'],
      visualMap: { min: 0, max: 10 },
      series: [{ type: 'heatmap', data: [[0, 0, 0], [1, 1, 10]] }],
    })
    const hm = heatmapLayout(model, 40, 20, 200, 100)
    expect(hm.cells).toHaveLength(2)
    for (const c of hm.cells) {
      expect(c.x).toBeGreaterThanOrEqual(40)
      expect(c.y).toBeGreaterThanOrEqual(20)
      expect(c.x + c.width).toBeLessThanOrEqual(240)
      expect(c.y + c.height).toBeLessThanOrEqual(120)
    }
    expect(hm.cells[0]!.color).not.toBe(hm.cells[1]!.color)
  })
})

describe('candlestickLayout / boxplotLayout', () => {
  it('K 线：涨跌色、上下影线位置与数值成反比', () => {
    const model = normalizeOption({
      xAxis: ['d1', 'd2'],
      series: [{ type: 'candlestick', data: [[10, 15, 8, 16], [20, 18, 17, 22]] }],
    })
    const cl = candlestickLayout(model, 50, 10, 300, 200)
    expect(cl.candles).toHaveLength(2)
    const [up, down] = cl.candles
    expect(up!.up).toBe(true)
    expect(down!.up).toBe(false)
    expect(up!.color).not.toBe(down!.color)
    expect(up!.yHigh).toBeLessThan(up!.yLow)
    expect(up!.yOpen).toBeGreaterThan(up!.yClose) // 开 10 < 收 15 => 开在更下方（y 更大）
  })

  it('箱线：五数位置有序，中位线在箱内', () => {
    const model = normalizeOption({
      xAxis: ['g1'],
      series: [{ type: 'boxplot', data: [[1, 3, 5, 7, 9]] }],
    })
    const bl = boxplotLayout(model, 50, 10, 300, 200)
    const b = bl.boxes[0]!
    expect(b.yMax).toBeLessThan(b.yQ3)
    expect(b.yQ3).toBeLessThan(b.yMedian)
    expect(b.yMedian).toBeLessThan(b.yQ1)
    expect(b.yQ1).toBeLessThan(b.yMin)
  })
})

describe('graphLayout', () => {
  it('circular / force / none 三种布局都给有限坐标且边端点对齐节点', () => {
    const base = {
      series: [{ type: 'graph', nodes: [{ name: 'a' }, { name: 'b', value: 3 }, { name: 'c' }], links: [{ source: 'a', target: 'b', value: 2 }] }],
    }
    for (const layoutMode of ['circular', 'force', 'none'] as const) {
      const model = normalizeOption(
        layoutMode === 'none'
          ? { series: [{ type: 'graph', layout: 'none', nodes: [{ name: 'a', x: 0, y: 0 }, { name: 'b', x: 10, y: 10 }], links: [] }] }
          : { series: [{ ...base.series[0]!, layout: layoutMode }] },
      )
      const gl = graphLayout(model, 20, 20, 300, 200)
      expect(gl.nodes.length).toBeGreaterThanOrEqual(2)
      for (const n of gl.nodes) {
        expect(Number.isFinite(n.x)).toBe(true)
        expect(Number.isFinite(n.y)).toBe(true)
        expect(n.x).toBeGreaterThanOrEqual(20)
        expect(n.x).toBeLessThanOrEqual(320)
      }
      for (const l of gl.links) {
        expect(Number.isFinite(l.x1)).toBe(true)
        expect(Number.isFinite(l.y2)).toBe(true)
      }
    }
  })
})

describe('treeLayout', () => {
  it('TB / LR 均产出节点与连线，叶子数决定横向分布', () => {
    const model = normalizeOption({
      series: [{ type: 'tree', orient: 'TB', data: [{ name: '根', children: [{ name: 'A', children: [] }, { name: 'B', children: [] }] }] }],
    })
    const tb = treeLayout(model, 10, 10, 200, 150)
    expect(tb.nodes).toHaveLength(3)
    expect(tb.links).toHaveLength(2)
    const root = tb.nodes.find((n) => n.name === '根')!
    const a = tb.nodes.find((n) => n.name === 'A')!
    const b = tb.nodes.find((n) => n.name === 'B')!
    expect(root.y).toBeLessThan(a.y)
    expect(a.y).toBeCloseTo(b.y, 5)
    expect(a.x).not.toBeCloseTo(b.x, 1)
    const lrModel = normalizeOption({
      series: [{ type: 'tree', orient: 'LR', data: [{ name: '根', children: [{ name: 'A', children: [] }] }] }],
    })
    const lr = treeLayout(lrModel, 10, 10, 200, 150)
    expect(lr.orient).toBe('LR')
    const lrRoot = lr.nodes.find((n) => n.name === '根')!
    const lrA = lr.nodes.find((n) => n.name === 'A')!
    expect(lrRoot.x).toBeLessThan(lrA.x)
  })
})

describe('treemapLayout', () => {
  it('叶子矩形覆盖在给定区域内且面积与值成比例', () => {
    const model = normalizeOption({
      series: [
        {
          type: 'treemap',
          data: [
            { name: 'A', children: [{ name: 'a1', value: 1 }, { name: 'a2', value: 3 }] },
          ],
        },
      ],
    })
    const tm = treemapLayout(model, 0, 0, 200, 100)
    expect(tm.rects).toHaveLength(2)
    const a2 = tm.rects.find((r) => r.name === 'a2')!
    const a1 = tm.rects.find((r) => r.name === 'a1')!
    expect(a2.width * a2.height).toBeCloseTo(a1.width * a1.height * 3, 1)
    for (const r of tm.rects) {
      expect(r.x).toBeGreaterThanOrEqual(-0.01)
      expect(r.y).toBeGreaterThanOrEqual(-0.01)
      expect(r.x + r.width).toBeLessThanOrEqual(200.01)
      expect(r.y + r.height).toBeLessThanOrEqual(100.01)
    }
  })
})

describe('sankeyLayout', () => {
  it('三层拓扑分列，节点高度与流量成比例，连线宽度有限', () => {
    const model = normalizeOption({
      series: [
        {
          type: 'sankey',
          data: [{ name: 'a' }, { name: 'b' }, { name: 'c' }, { name: 'd' }],
          links: [
            { source: 'a', target: 'c', value: 10 },
            { source: 'b', target: 'c', value: 5 },
            { source: 'c', target: 'd', value: 15 },
          ],
        },
      ],
    })
    const sl = sankeyLayout(model, 20, 20, 400, 200)
    const byName = new Map(sl.nodes.map((n) => [n.name, n]))
    expect(byName.get('a')!.column).toBe(0)
    expect(byName.get('b')!.column).toBe(0)
    expect(byName.get('c')!.column).toBe(1)
    expect(byName.get('d')!.column).toBe(2)
    expect(byName.get('a')!.x).toBeLessThan(byName.get('c')!.x)
    expect(byName.get('a')!.height).toBeGreaterThan(byName.get('b')!.height)
    expect(byName.get('c')!.height).toBeGreaterThan(0)
    expect(sl.links).toHaveLength(3)
    for (const l of sl.links) {
      expect(Number.isFinite(l.x1)).toBe(true)
      expect(l.width).toBeGreaterThan(0)
    }
  })
})

describe('sunburstLayout', () => {
  it('三层环带：角度按子节点值分配，内层闭合 360°', () => {
    const model = normalizeOption({
      series: [
        {
          type: 'sunburst',
          data: [
            { name: 'A', children: [{ name: 'a1', value: 3, children: [] }, { name: 'a2', value: 1, children: [] }] },
            { name: 'B', value: 4, children: [] },
          ],
        },
      ],
    })
    const sb = sunburstLayout(model, 100, 100, 80, 20)
    expect(sb.rings).toBe(2)
    const level1 = sb.slices.filter((s) => s.depth === 1)
    expect(level1).toHaveLength(2)
    expect(level1[0]!.value).toBe(4)
    expect(level1[1]!.value).toBe(4)
    const spanA1 = level1[1]!.endAngle - level1[1]!.startAngle
    expect(spanA1).toBeCloseTo(Math.PI, 4)
    const a1 = sb.slices.find((s) => s.name === 'a1')!
    const a2 = sb.slices.find((s) => s.name === 'a2')!
    expect((a1.endAngle - a1.startAngle) / (a2.endAngle - a2.startAngle)).toBeCloseTo(3, 3)
    expect(a1.innerRadius).toBeGreaterThan(level1[1]!.innerRadius)
  })
})

describe('themeRiverLayout', () => {
  it('两条流堆叠：上层下边界等于下层上边界，y 随总量缩放', () => {
    const model = normalizeOption({
      xAxis: ['x0', 'x1'],
      series: [{ type: 'themeRiver', data: [[0, 1, 'A'], [1, 3, 'A'], [0, 2, 'B'], [1, 1, 'B']] }],
    })
    const rv = themeRiverLayout(model, 50, 10, 200, 100, ['x0', 'x1'])
    expect(rv.streams).toHaveLength(2)
    const [a, b] = rv.streams
    expect(b!.lower[0]!.y).toBeCloseTo(a!.upper[0]!.y, 5)
    expect(a!.upper[0]!.y).toBeLessThan(a!.lower[0]!.y)
    expect(b!.upper[0]!.y).toBeLessThan(b!.lower[0]!.y)
    expect(rv.yTicks.length).toBeGreaterThan(0)
    expect(rv.xLabels.map((l) => l.label)).toEqual(['x0', 'x1'])
  })
})

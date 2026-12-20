import { describe, expect, it } from 'vitest'
import { normalizeOption } from './model'
import { layoutChart } from './layout'
import { DEFAULT_VIZ_THEME, paint, tooltipModel, type Ctx2D } from './paint'
import type { ChartOption } from '../contract'

/** 可控 Canvas 2D 桩：记录调用次数，验证各图块 paint 不抛异常并真的动了笔。 */
function mockCtx(): { ctx: Ctx2D; calls: { count: number } } {
  const calls = { count: 0 }
  const noop = (): void => {
    calls.count += 1
  }
  const measure = (text: string): { width: number } => ({ width: String(text).length * 7 })
  const ctx = new Proxy(
    {
      measureText: measure,
      createLinearGradient: () => ({ addColorStop: noop }),
    } as Record<string, unknown>,
    {
      get(target, prop: string) {
        if (prop in target) return target[prop]
        return noop
      },
      set(target, prop: string, value) {
        target[prop] = value
        return true
      },
    },
  ) as unknown as Ctx2D
  return { ctx, calls }
}

const options: Array<[string, ChartOption]> = [
  ['bar', { xAxis: ['A', 'B', 'C'], series: [{ type: 'bar', name: '销售额', data: [10, 20, 15] }] }],
  ['line-stack', {
    xAxis: ['1月', '2月', '3月'],
    series: [
      { type: 'line', name: 'a', data: [10, 20, 30], smooth: true, areaStyle: {}, stack: 'g' },
      { type: 'line', name: 'b', data: [5, 8, 12], stack: 'g' },
    ],
  }],
  ['scatter', { series: [{ type: 'scatter', name: 's', data: [[1, 2], [3, 4], [5, 3]] }] }],
  ['pie', { series: [{ type: 'pie', name: '占比', data: [{ name: '甲', value: 10 }, { name: '乙', value: 30 }, { name: '丙', value: 60 }] }] }],
  ['pie-rose', { series: [{ type: 'pie', roseType: 'radius', name: '玫瑰', data: [{ name: 'a', value: 3 }, { name: 'b', value: 7 }, { name: 'c', value: 12 }] }] }],
  ['dual-axis', {
    xAxis: ['A', 'B'],
    yAxis: [{ type: 'value' }, { type: 'value', name: '右轴' }],
    series: [
      { type: 'bar', name: '量', data: [100, 200] },
      { type: 'line', name: '率', data: [0.2, 0.8], yAxisIndex: 1 },
    ],
  }],
  ['horizontal-bar', {
    xAxis: { type: 'value' },
    yAxis: { type: 'category', data: ['华东', '华南', '华北'] },
    series: [{ type: 'bar', name: '金额', data: [10, 30, 20] }],
  }],
  ['log', { xAxis: ['1', '10', '100', '1000'], yAxis: { type: 'log' }, series: [{ type: 'line', data: [1, 10, 100, 1000] }] }],
  ['markline', {
    xAxis: ['A', 'B', 'C'],
    series: [{ type: 'line', data: [10, 20, 30], markLine: { data: [{ yAxis: 15 }] }, markPoint: { data: [{ type: 'max' }] } }],
  }],
  ['radar', {
    radar: { indicator: [{ name: '销售', max: 100 }, { name: '管理', max: 100 }, { name: '技术', max: 100 }, { name: '客服', max: 100 }, { name: '研发', max: 100 }] },
    series: [{ type: 'radar', name: '预算', data: [{ name: '2025', value: [80, 65, 90, 55, 70] }, { name: '2026', value: [60, 75, 85, 70, 80] }] }],
  }],
  ['gauge', { series: [{ type: 'gauge', name: '完成率', value: 72, min: 0, max: 100, unit: '%' }] }],
  ['funnel', { series: [{ type: 'funnel', name: '转化', data: [{ name: '曝光', value: 100 }, { name: '点击', value: 45 }, { name: '询价', value: 20 }, { name: '成交', value: 8 }] }] }],
  ['heatmap', {
    xAxis: ['周一', '周二', '周三'],
    yAxis: ['上午', '下午'],
    visualMap: { min: 0, max: 10 },
    series: [{ type: 'heatmap', name: '活跃', data: [[0, 0, 2], [1, 0, 7], [2, 0, 5], [0, 1, 9], [1, 1, 4], [2, 1, 8]] }],
  }],
  ['candlestick', {
    xAxis: ['d1', 'd2', 'd3'],
    series: [{ type: 'candlestick', name: 'K', data: [[10, 15, 8, 16], [15, 12, 11, 17], [12, 18, 12, 19]] }],
  }],
  ['boxplot', { xAxis: ['A', 'B'], series: [{ type: 'boxplot', name: '分布', data: [[1, 3, 5, 7, 9], [2, 4, 6, 8, 11]] }] }],
  ['graph', {
    series: [{
      type: 'graph',
      layout: 'force',
      name: '网络',
      nodes: [{ name: 'A' }, { name: 'B', value: 3 }, { name: 'C' }, { name: 'D', value: 2 }],
      links: [{ source: 'A', target: 'B', value: 2 }, { source: 'B', target: 'C', value: 1 }, { source: 'C', target: 'D', value: 1 }],
    }],
  }],
  ['tree', {
    series: [{
      type: 'tree',
      name: '组织',
      data: [{ name: '总部', children: [{ name: '华东', children: [{ name: '上海', children: [] }, { name: '杭州', children: [] }] }, { name: '华南', children: [] }] }],
    }],
  }],
  ['treemap', {
    series: [{
      type: 'treemap',
      name: '目录',
      data: [
        { name: '产品', children: [{ name: 'A', value: 40 }, { name: 'B', value: 25 }] },
        { name: '技术', value: 35 },
      ],
    }],
  }],
  ['sankey', {
    series: [{
      type: 'sankey',
      name: '流向',
      data: [{ name: '预算' }, { name: '人力' }, { name: '研发' }, { name: '市场' }],
      links: [
        { source: '预算', target: '人力', value: 6 },
        { source: '预算', target: '研发', value: 4 },
        { source: '人力', target: '市场', value: 6 },
        { source: '研发', target: '市场', value: 4 },
      ],
    }],
  }],
]

describe('paint 全图型冒烟', () => {
  for (const [name, option] of options) {
    it(`${name} 绘制有输出且 hover 态不抛异常`, () => {
      const model = normalizeOption(option)
      const layout = layoutChart(model, { width: 400, height: 260 })
      const { ctx, calls } = mockCtx()
      paint(ctx, model, layout, { width: 400, height: 260, hoverSeries: 0, hoverData: 0 }, DEFAULT_VIZ_THEME)
      expect(calls.count).toBeGreaterThan(10)
      const { ctx: ctx2 } = mockCtx()
      paint(ctx2, model, layout, { width: 0, height: 0, hoverSeries: null, hoverData: null }, DEFAULT_VIZ_THEME)
    })
  }

  it('极小尺寸（40×40）不抛异常', () => {
    for (const [, option] of options) {
      const model = normalizeOption(option)
      const layout = layoutChart(model, { width: 40, height: 40 })
      const { ctx } = mockCtx()
      expect(() => paint(ctx, model, layout, { width: 40, height: 40, hoverSeries: null, hoverData: null })).not.toThrow()
    }
  })
})

describe('tooltipModel 特殊图', () => {
  it('漏斗 / 热力 / K 线 / 箱线 / 关系 / 矩形树 / 雷达都能给出行', () => {
    const cases: Array<[ChartOption, string]> = [
      [{ series: [{ type: 'funnel', name: 'f', data: [{ name: 'a', value: 1 }, { name: 'b', value: 3 }] }] }, 'funnel'],
      [{ xAxis: ['x'], yAxis: ['y'], series: [{ type: 'heatmap', name: 'h', data: [[0, 0, 5]] }] }, 'heatmap'],
      [{ xAxis: ['d1'], series: [{ type: 'candlestick', name: 'k', data: [[1, 2, 0.5, 3]] }] }, 'candlestick'],
      [{ xAxis: ['g'], series: [{ type: 'boxplot', name: 'b', data: [[1, 2, 3, 4, 5]] }] }, 'boxplot'],
      [{ series: [{ type: 'graph', name: 'g', nodes: [{ name: 'a', value: 2 }], links: [] }] }, 'graph'],
      [{ series: [{ type: 'treemap', name: 't', data: [{ name: 'x', value: 4 }] }] }, 'treemap'],
      [{ radar: { indicator: [{ name: 'A', max: 10 }] }, series: [{ type: 'radar', name: 'r', data: [{ name: 's', value: [5] }] }] }, 'radar'],
    ]
    for (const [option, kind] of cases) {
      const model = normalizeOption(option)
      const tip = tooltipModel(model, kind as never, 0, 0)
      expect(tip, kind).not.toBeNull()
      expect(tip!.rows.length).toBeGreaterThan(0)
    }
  })
})

import { describe, expect, it } from 'vitest'
import { normalizeOption } from './model'

describe('normalizeOption', () => {
  it('裸 xAxis 数组 → 类目轴；缺 yAxis 给值轴', () => {
    const m = normalizeOption({
      xAxis: ['华东', '华南'],
      series: [{ type: 'bar', name: '金额', data: [10, 20] }],
    })
    expect(m.xAxis.data).toEqual(['华东', '华南'])
    expect(m.xAxis.boundaryGap).toBe(true)
    expect(m.yAxis.type).toBe('value')
    expect(m.series[0]).toMatchObject({ type: 'bar', name: '金额', values: [10, 20] })
    expect(m.legend).toBe(false)
  })

  it('折线 boundaryGap=false；多系列出图例', () => {
    const m = normalizeOption({
      xAxis: ['a', 'b'],
      series: [
        { type: 'line', name: 'x', data: [1, 2] },
        { type: 'line', name: 'y', data: [3, 4] },
      ],
    })
    expect(m.xAxis.boundaryGap).toBe(false)
    expect(m.legend).toBe(true)
    expect(m.series).toHaveLength(2)
  })

  it('data 里的 {value} / 字符串数字 / [x,y] 都能归一', () => {
    const m = normalizeOption({
      xAxis: ['a', 'b', 'c'],
      series: [{ type: 'bar', data: [{ value: 5 }, '7', null] }],
    })
    expect(m.series[0]!.values).toEqual([5, 7, 0])
  })

  it('饼图切片从对象数组提取 name/value', () => {
    const m = normalizeOption({
      series: [{ type: 'pie', name: '占比', data: [{ name: '华东', value: 10 }, { name: '华南', value: 30 }] }],
    })
    expect(m.series[0]!.slices).toEqual([
      { name: '华东', value: 10 },
      { name: '华南', value: 30 },
    ])
  })

  it('散点保留 [x,y] 与 {value:[x,y]} 形状', () => {
    const m = normalizeOption({
      series: [{ type: 'scatter', name: 's', data: [[1, 2], { value: [3, 4] }] }],
    })
    expect(m.series[0]!.points).toEqual([
      { x: 1, y: 2 },
      { x: 3, y: 4 },
    ])
    expect(m.series[0]!.values).toEqual([2, 4])
  })

  it('自定义配色 / itemStyle.color / areaStyle / smooth / stack 透传', () => {
    const m = normalizeOption({
      color: ['#111111', '#222222'],
      xAxis: ['a', 'b'],
      series: [
        { type: 'line', name: 's', data: [1, 2], smooth: true, areaStyle: {}, stack: 'g' },
      ],
    })
    expect(m.palette).toEqual(['#111111', '#222222'])
    expect(m.series[0]).toMatchObject({ smooth: true, areaStyle: true, stack: 'g' })
  })

  it('未知系列类型按折线兜底，缺 xAxis 不抛异常', () => {
    const m = normalizeOption({ series: [{ type: 'wordcloud', data: [1, 2, 3] }] })
    expect(m.series[0]!.type).toBe('line')
    expect(m.xAxis.data).toEqual(['1', '2', '3'])
  })

  it('空 option 给空模型', () => {
    const m = normalizeOption({})
    expect(m.series).toEqual([])
    expect(m.xAxis.data).toEqual([])
  })

  it('雷达 indicators 与数据归一；缺 max 按数据上界补齐', () => {
    const m = normalizeOption({
      radar: { indicator: [{ name: '销售', max: 100 }, { name: '管理' }] },
      series: [{ type: 'radar', name: '预算', data: [{ name: 'A', value: [80, 42] }] }],
    })
    expect(m.radar.indicators).toEqual([
      { name: '销售', max: 100, min: 0 },
      { name: '管理', max: 42, min: 0 },
    ])
    expect(m.series[0]!.radarData).toEqual([{ name: 'A', values: [80, 42] }])
  })

  it('仪表盘读取 value/min/max/unit', () => {
    const m = normalizeOption({ series: [{ type: 'gauge', name: '完成率', value: 72, min: 0, max: 100, unit: '%' }] })
    expect(m.series[0]!.gauge).toMatchObject({ value: 72, min: 0, max: 100, unit: '%', name: '完成率' })
  })

  it('漏斗/热力/K 线/箱线数据归一', () => {
    const funnel = normalizeOption({ series: [{ type: 'funnel', data: [{ name: '曝光', value: 100 }, { name: '点击', value: 30 }] }] })
    expect(funnel.series[0]!.funnel.map((f) => f.value)).toEqual([100, 30])
    const heat = normalizeOption({ series: [{ type: 'heatmap', data: [[0, 1, 5], [2, 0, 9]] }] })
    expect(heat.series[0]!.heatmap[1]).toEqual({ x: 2, y: 0, value: 9 })
    const candle = normalizeOption({ series: [{ type: 'candlestick', data: [[10, 15, 8, 16]] }] })
    expect(candle.series[0]!.candles[0]).toEqual({ open: 10, close: 15, low: 8, high: 16 })
    const box = normalizeOption({ series: [{ type: 'boxplot', data: [[1, 3, 5, 7, 9]] }] })
    expect(box.series[0]!.boxes[0]).toEqual({ min: 1, q1: 3, median: 5, q3: 7, max: 9 })
  })

  it('关系图/树图/矩形树/桑基归一', () => {
    const graph = normalizeOption({
      series: [{ type: 'graph', layout: 'force', nodes: [{ name: 'a' }, { name: 'b', value: 2 }], links: [{ source: 'a', target: 'b', value: 2 }] }],
    })
    expect(graph.series[0]!.graphLayout).toBe('force')
    expect(graph.series[0]!.graphLinks[0]).toEqual({ source: 'a', target: 'b', value: 2 })
    const tree = normalizeOption({
      series: [{ type: 'tree', data: [{ name: '根', children: [{ name: '子', value: 3 }] }] }],
    })
    expect(tree.series[0]!.tree?.children[0]!.value).toBe(3)
    const treemap = normalizeOption({
      series: [{ type: 'treemap', data: [{ name: 'A', children: [{ name: 'a1', value: 4 }, { name: 'a2', value: 6 }] }] }],
    })
    expect(treemap.series[0]!.treemap[0]!.value).toBe(10)
    const sankey = normalizeOption({
      series: [{ type: 'sankey', data: [{ name: '源' }, { name: '汇' }], links: [{ source: '源', target: '汇', value: 5 }] }],
    })
    expect(sankey.series[0]!.sankeyLinks[0]!.value).toBe(5)
  })

  it('旭日图与主题河流归一', () => {
    const sun = normalizeOption({
      series: [{ type: 'sunburst', data: [{ name: '根', children: [{ name: 'a', value: 2 }, { name: 'b', value: 3 }] }] }],
    })
    expect(sun.series[0]!.type).toBe('sunburst')
    expect(sun.series[0]!.sunburst[0]!.value).toBe(5)
    const river = normalizeOption({
      series: [{ type: 'themeRiver', data: [[0, 1, 'A'], [1, 2, 'A'], [0, 2, 'B'], [1, 1, 'B']] }],
    })
    expect(river.series[0]!.type).toBe('themeRiver')
    expect(river.series[0]!.riverThemes.map((t) => t.name)).toEqual(['A', 'B'])
    expect(river.series[0]!.riverThemes[0]!.points).toEqual([{ x: 0, y: 1 }, { x: 1, y: 2 }])
  })

  it('双 y 轴、对数轴、time 轴、标记线/点、玫瑰图与 dataZoom', () => {
    const m = normalizeOption({
      xAxis: { type: 'time', data: ['2026-01-01'] },
      yAxis: [{ type: 'value' }, { type: 'value', name: '右轴' }],
      series: [
        { type: 'line', data: [1], yAxisIndex: 1, markLine: { data: [{ yAxis: 5 }] }, markPoint: { data: [{ type: 'max' }] } },
        { type: 'bar', data: [2] },
      ],
      dataZoom: [{ start: 20, end: 80 }],
      visualMap: { min: 0, max: 10 },
    })
    expect(m.xAxis.type).toBe('time')
    expect(m.yAxis2?.name).toBe('右轴')
    expect(m.series[0]!.yAxisIndex).toBe(1)
    expect(m.series[0]!.markLine).toEqual([{ yAxis: 5, name: undefined }])
    expect(m.series[0]!.markPoint).toEqual([{ type: 'max', name: undefined }])
    expect(m.dataZoom).toEqual({ start: 20, end: 80 })
    expect(m.visualMap).toMatchObject({ min: 0, max: 10 })
    const log = normalizeOption({ yAxis: { type: 'log', logBase: 10 }, series: [{ type: 'line', data: [1, 10, 100] }] })
    expect(log.yAxis).toMatchObject({ type: 'log', logBase: 10 })
    const rose = normalizeOption({ series: [{ type: 'pie', roseType: 'area', radius: ['20%', '70%'], data: [{ name: 'a', value: 1 }] }] })
    expect(rose.series[0]!.roseType).toBe('area')
    expect(rose.series[0]!.radius).toEqual([20, 70])
  })
})

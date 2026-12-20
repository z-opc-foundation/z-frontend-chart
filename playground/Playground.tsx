import { VizChart } from '../src/react/VizChart'
import type { ChartOption } from '../src/contract'

const card: React.CSSProperties = {
  background: '#fff',
  border: '1px solid #f0f0f0',
  borderRadius: 8,
  padding: 8,
  height: 320,
}

const bar: ChartOption = {
  xAxis: ['华东', '华南', '华北', '西南'],
  series: [{ type: 'bar', name: '销售额', data: [512300, 338100, 246800, 187300] }],
}

const line: ChartOption = {
  xAxis: ['1月', '2月', '3月', '4月', '5月', '6月'],
  series: [
    { type: 'line', name: '订单', data: [120, 200, 150, 280, 210, 340], smooth: true, areaStyle: {} },
    { type: 'line', name: '退款', data: [12, 18, 15, 22, 19, 28], smooth: true },
  ],
}

const pie: ChartOption = {
  series: [
    {
      type: 'pie',
      name: '区域占比',
      data: [
        { name: '华东', value: 512300 },
        { name: '华南', value: 338100 },
        { name: '华北', value: 246800 },
        { name: '西南', value: 187300 },
      ],
    },
  ],
}

const rose: ChartOption = {
  series: [
    {
      type: 'pie',
      name: '玫瑰图',
      roseType: 'radius',
      radius: ['20%', '68%'],
      data: [
        { name: 'A', value: 400 },
        { name: 'B', value: 300 },
        { name: 'C', value: 200 },
        { name: 'D', value: 120 },
      ],
    },
  ],
}

const dualAxis: ChartOption = {
  xAxis: ['1月', '2月', '3月', '4月', '5月', '6月'],
  yAxis: [{ type: 'value', name: '金额' }, { type: 'value', name: '转化率' }],
  series: [
    { type: 'bar', name: '金额', data: [120, 200, 150, 280, 210, 340] },
    { type: 'line', name: '转化率', data: [0.12, 0.18, 0.15, 0.26, 0.22, 0.31], yAxisIndex: 1, smooth: true },
  ],
}

const horizontalBar: ChartOption = {
  xAxis: { type: 'value' },
  yAxis: { type: 'category', data: ['华东', '华南', '华北', '西南'] },
  series: [{ type: 'bar', name: '销售额', data: [512300, 338100, 246800, 187300] }],
}

const logLine: ChartOption = {
  xAxis: ['1', '10', '100', '1000', '10000'],
  yAxis: { type: 'log', logBase: 10 },
  series: [{ type: 'line', name: '增长', data: [1, 10, 100, 1000, 10000], smooth: true }],
}

const scatter: ChartOption = {
  xAxis: ['A', 'B', 'C', 'D', 'E'],
  series: [{ type: 'scatter', name: '相关性', data: [[0, 3], [1, 6], [2, 4], [3, 8], [4, 5]] }],
}

const markLine: ChartOption = {
  xAxis: ['1月', '2月', '3月', '4月', '5月', '6月'],
  series: [
    {
      type: 'line',
      name: '营收',
      data: [120, 200, 150, 280, 210, 340],
      smooth: true,
      markLine: { data: [{ yAxis: 250, name: '目标' }] },
      markPoint: { data: [{ type: 'max' }] },
    },
  ],
}

const radar: ChartOption = {
  radar: {
    indicator: [
      { name: '销售', max: 100 },
      { name: '管理', max: 100 },
      { name: '技术', max: 100 },
      { name: '客服', max: 100 },
      { name: '研发', max: 100 },
    ],
  },
  series: [
    {
      type: 'radar',
      name: '能力',
      data: [
        { name: '2025', value: [80, 65, 90, 55, 70] },
        { name: '2026', value: [60, 75, 85, 70, 80] },
      ],
    },
  ],
}

const gauge: ChartOption = {
  series: [{ type: 'gauge', name: '完成率', value: 72, min: 0, max: 100, unit: '%' }],
}

const funnel: ChartOption = {
  series: [
    {
      type: 'funnel',
      name: '转化',
      data: [
        { name: '曝光', value: 100 },
        { name: '点击', value: 45 },
        { name: '询价', value: 20 },
        { name: '成交', value: 8 },
      ],
    },
  ],
}

const heatmap: ChartOption = {
  xAxis: ['周一', '周二', '周三', '周四', '周五'],
  yAxis: ['上午', '下午'],
  visualMap: { min: 0, max: 10 },
  series: [
    {
      type: 'heatmap',
      name: '活跃度',
      data: [
        [0, 0, 2], [1, 0, 7], [2, 0, 5], [3, 0, 8], [4, 0, 3],
        [0, 1, 9], [1, 1, 4], [2, 1, 8], [3, 1, 6], [4, 1, 7],
      ],
    },
  ],
}

const candlestick: ChartOption = {
  xAxis: ['d1', 'd2', 'd3', 'd4', 'd5', 'd6'],
  series: [
    {
      type: 'candlestick',
      name: 'K 线',
      data: [
        [10, 15, 8, 16],
        [15, 12, 11, 17],
        [12, 18, 12, 19],
        [18, 16, 15, 20],
        [16, 21, 15, 22],
        [21, 19, 18, 23],
      ],
    },
  ],
}

const boxplot: ChartOption = {
  xAxis: ['A', 'B', 'C'],
  series: [
    {
      type: 'boxplot',
      name: '分布',
      data: [
        [1, 3, 5, 7, 9],
        [2, 4, 6, 8, 11],
        [1, 2, 4, 6, 8],
      ],
    },
  ],
}

const graph: ChartOption = {
  series: [
    {
      type: 'graph',
      layout: 'force',
      name: '关系',
      nodes: [{ name: '核心' }, { name: 'A', value: 3 }, { name: 'B', value: 2 }, { name: 'C', value: 2 }, { name: 'D' }],
      links: [
        { source: '核心', target: 'A', value: 3 },
        { source: '核心', target: 'B', value: 2 },
        { source: 'A', target: 'C', value: 1 },
        { source: 'B', target: 'D', value: 1 },
      ],
    },
  ],
}

const tree: ChartOption = {
  series: [
    {
      type: 'tree',
      name: '组织',
      data: [
        {
          name: '总部',
          children: [
            { name: '华东', children: [{ name: '上海', children: [] }, { name: '杭州', children: [] }] },
            { name: '华南', children: [] },
          ],
        },
      ],
    },
  ],
}

const treemap: ChartOption = {
  series: [
    {
      type: 'treemap',
      name: '目录',
      data: [
        { name: '产品', children: [{ name: 'A', value: 40 }, { name: 'B', value: 25 }] },
        { name: '技术', value: 35 },
        { name: '运营', value: 18 },
      ],
    },
  ],
}

const sankey: ChartOption = {
  series: [
    {
      type: 'sankey',
      name: '流向',
      data: [{ name: '预算' }, { name: '人力' }, { name: '研发' }, { name: '市场' }, { name: '产品' }],
      links: [
        { source: '预算', target: '人力', value: 6 },
        { source: '预算', target: '研发', value: 4 },
        { source: '人力', target: '市场', value: 6 },
        { source: '研发', target: '产品', value: 4 },
      ],
    },
  ],
}

const sunburst: ChartOption = {
  series: [
    {
      type: 'sunburst',
      name: '层级',
      data: [
        { name: '产品', children: [{ name: 'A', value: 3 }, { name: 'B', value: 1 }] },
        { name: '技术', children: [{ name: 'C', value: 2 }, { name: 'D', value: 2 }] },
      ],
    },
  ],
}

const themeRiver: ChartOption = {
  xAxis: ['2008', '2009', '2010', '2011', '2012'],
  series: [
    {
      type: 'themeRiver',
      name: '流',
      data: [
        [0, 1, 'A'], [1, 2, 'A'], [2, 3, 'A'], [3, 2, 'A'], [4, 3, 'A'],
        [0, 2, 'B'], [1, 1, 'B'], [2, 2, 'B'], [3, 3, 'B'], [4, 1, 'B'],
        [0, 1, 'C'], [1, 2, 'C'], [2, 1, 'C'], [3, 2, 'C'], [4, 2, 'C'],
      ],
    },
  ],
}

const all: Array<{ option: ChartOption; label: string }> = [
  { option: bar, label: '柱状图' },
  { option: line, label: '折线图（平滑+面积）' },
  { option: pie, label: '饼图' },
  { option: rose, label: '玫瑰图' },
  { option: dualAxis, label: '双 y 轴' },
  { option: horizontalBar, label: '横向柱状图' },
  { option: logLine, label: '对数轴' },
  { option: scatter, label: '散点图' },
  { option: markLine, label: '标记线/标记点' },
  { option: radar, label: '雷达图' },
  { option: gauge, label: '仪表盘' },
  { option: funnel, label: '漏斗图' },
  { option: heatmap, label: '热力图' },
  { option: candlestick, label: 'K 线图' },
  { option: boxplot, label: '箱线图' },
  { option: graph, label: '关系图' },
  { option: tree, label: '树图' },
  { option: treemap, label: '矩形树图' },
  { option: sankey, label: '桑基图' },
  { option: sunburst, label: '旭日图' },
  { option: themeRiver, label: '主题河流' },
]

export function Playground() {
  return (
    <div style={{ minHeight: '100vh', background: '#f5f5f5', padding: 20 }}>
      <h2 style={{ margin: '0 0 16px', fontSize: 18 }}>@yuku123/z-frontend-chart 调试台</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 16 }}>
        {all.map(({ option, label }) => (
          <div key={label} style={card}>
            <VizChart option={option} ariaLabel={label} />
          </div>
        ))}
      </div>
    </div>
  )
}

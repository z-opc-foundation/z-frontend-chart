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

export function Playground() {
  return (
    <div style={{ minHeight: '100vh', background: '#f5f5f5', padding: 20 }}>
      <h2 style={{ margin: '0 0 16px', fontSize: 18 }}>@yuku123/z-frontend-chart 调试台</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 16 }}>
        <div style={card}><VizChart option={bar} ariaLabel="柱状图示例" /></div>
        <div style={card}><VizChart option={line} ariaLabel="折线图示例" /></div>
        <div style={card}><VizChart option={pie} ariaLabel="饼图示例" /></div>
      </div>
    </div>
  )
}

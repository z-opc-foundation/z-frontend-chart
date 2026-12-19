import type { WidgetOption } from '../contract'
import { useChart } from './useChart'
import { ChartShell } from '../react/ChartShell'

/** ECharts 适配部件：option 即后端产出的数据形状，视觉补全在 useChart → buildChartOption 里做 */
export default function ChartWidget({ option }: { option: WidgetOption }) {
  const containerRef = useChart(option)
  return (
    <ChartShell title={option._title} testId="chart" bodyStyle={{ padding: 8 }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
    </ChartShell>
  )
}

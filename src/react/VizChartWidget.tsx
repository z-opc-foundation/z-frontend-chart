import type { WidgetOption } from '../contract'
import { VizChart } from './VizChart'
import { ChartShell } from './ChartShell'

/**
 * 自研图表部件：与 ChartWidget 同形（接收同一份 WidgetOption），但走零依赖 Canvas 引擎而非 ECharts。
 * 通过 `widgetRenderers={{ LINE: VizChartWidget, BAR: VizChartWidget, PIE: VizChartWidget }}` 注入。
 */
export default function VizChartWidget({ option }: { option: WidgetOption }) {
  return (
    <ChartShell title={option._title} testId="viz-chart" bodyStyle={{ padding: 8 }}>
      <VizChart option={option} title={option._title} />
    </ChartShell>
  )
}

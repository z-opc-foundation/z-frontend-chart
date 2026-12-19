/**
 * @yuku123/z-frontend-chart —— 平台共享图表包（独立于 z-frontend-render）。
 *
 * 入口划分：
 *   - 根入口（.）：纯引擎，零 React / 零 antd / 零 echarts —— scale / model / layout / paint / 调色板；
 *   - ./react：React 组件（VizChart、VizChartWidget、ChartShell）；
 *   - ./echarts：ECharts 适配层（ChartWidget + useChart + buildChartOption，echarts 为可选 peer，懒 import）。
 *
 * 从渲染仓迁出后本包是图表能力的唯一真源：渲染仓消费 ./react 与 ./echarts 注入 UniversalRenderer。
 */

// —— 纯引擎（无框架依赖）——
export { niceScale, niceStep, linearMap, formatTick, formatValue } from './engine/scale'
export type { NiceScale } from './engine/scale'
export { normalizeOption, seriesColor, pieSliceColor, pieSeries } from './engine/model'
export type { VizModel, VizSeries, VizSeriesPoint, VizAxis } from './engine/model'
export {
  layoutChart,
  legendHeight,
  pieLayout,
  arcPath,
  hitTestCartesian,
  hitTestPie,
} from './engine/layout'
export type {
  ChartLayout,
  CartLayout,
  CartBar,
  CartPoint,
  CartSeriesLayout,
  PieLayout,
  PieSliceLayout,
  PlotRect,
  HitResult,
  LayoutSize,
} from './engine/layout'
export { paint, DEFAULT_VIZ_THEME, tooltipModel } from './engine/paint'
export type { VizTheme, PaintState, VizTooltipModel } from './engine/paint'
export { DEFAULT_PALETTE } from './engine/palette'
// —— 契约（宽松形状，ECharts 兼容）——
export type { ChartOption, ChartSeriesOption, WidgetOption } from './contract'

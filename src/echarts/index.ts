/**
 * ./echarts 入口 —— ECharts 适配层（从 z-frontend-render 迁出）。
 * echarts 是可选 peer：useChart 懒 import('echarts')，只装纯引擎的消费方不会被拖入依赖。
 * 渲染仓的 UniversalRenderer 通过这里注入 ChartWidget，自己不再直接依赖 echarts。
 */
export { default as ChartWidget } from './ChartWidget'
export { EChartsChart } from './EChartsChart'
export { useChart } from './useChart'
export { buildChartOption, stripRenderMeta, isRenderMetaKey, DEFAULT_PALETTE } from './option'

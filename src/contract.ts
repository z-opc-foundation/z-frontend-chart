/**
 * 图表契约（宽松形状）：不引 echarts 类型，避免把可选 peer 变成类型上的硬依赖。
 * 与 z-frontend-render 的 contract/view 形状逐字段兼容 —— 本包是图表的独立真源，
 * 渲染仓改为消费本包，不再自带一份。
 */
export interface ChartOption {
  [key: string]: unknown
  series?: ChartSeriesOption | ChartSeriesOption[]
}

export interface ChartSeriesOption {
  [key: string]: unknown
  type?: string
  name?: string
  data?: unknown
}

export interface WidgetOption {
  [key: string]: unknown
  _widgetType?: string
  _title?: string
  type?: string
  value?: unknown
  label?: string
  columns?: Array<{ key: string; label?: string }>
  rows?: Record<string, unknown>[]
  series?: ChartSeriesOption | ChartSeriesOption[]
}

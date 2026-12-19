import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import type { ChartOption } from '../contract'

/**
 * ECharts 安全封装：初始化 / 销毁 / resize 生命周期收口（原在 @yuku123/z-frontend-common/ui/echarts，
 * 图表类彻底隔离后迁入本包）。只注册常用图表，减小 bundle。
 */
export function EChartsChart({
  option,
  height = 300,
  className,
  style,
}: {
  option: ChartOption
  height?: number | string
  className?: string
  style?: CSSProperties
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const instanceRef = useRef<{
    setOption: (option: ChartOption, opts?: { notMerge?: boolean }) => void
    resize: () => void
    dispose: () => void
  } | null>(null)

  useEffect(() => {
    let disposed = false
    let teardown: (() => void) | null = null
    void import('echarts/core').then(async ({ init, use }) => {
      if (disposed) return
      const [{ BarChart, LineChart, PieChart }, { GridComponent, LegendComponent, TitleComponent, TooltipComponent }, { CanvasRenderer }] =
        await Promise.all([
          import('echarts/charts'),
          import('echarts/components'),
          import('echarts/renderers'),
        ])
      use([LineChart, PieChart, BarChart, GridComponent, TooltipComponent, LegendComponent, TitleComponent, CanvasRenderer])
      const el = containerRef.current
      if (!el || disposed) return
      const chart = init(el, undefined, { renderer: 'canvas' })
      instanceRef.current = chart
      chart.setOption(option, { notMerge: true })
      const onResize = (): void => chart.resize()
      let observer: ResizeObserver | null = null
      if (typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(onResize)
        observer.observe(el)
      } else {
        window.addEventListener('resize', onResize)
      }
      teardown = () => {
        if (observer) observer.disconnect()
        else window.removeEventListener('resize', onResize)
        chart.dispose()
        instanceRef.current = null
      }
    })
    return () => {
      disposed = true
      teardown?.()
      teardown = null
    }
    // option 通过下方 effect 单独更新
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (instanceRef.current && option) {
      instanceRef.current.setOption(option, { notMerge: true })
    }
  }, [option])

  return (
    <div
      ref={containerRef}
      className={className}
      role="img"
      aria-label="数据可视化图表"
      style={{ width: '100%', height, ...style }}
    />
  )
}

export default EChartsChart

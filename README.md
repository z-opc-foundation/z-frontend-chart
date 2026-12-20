# z-frontend-chart

> 平台共享**图表包** —— 自研零依赖 Canvas 2D 图表引擎 + ECharts 适配层 + 宽松 `ChartOption` 契约（npm 包 `@yuku123/z-frontend-chart`）。

2026-12-19 从 `z-frontend-render`（`@yuku123/z-frontend-render`）彻底隔离出来：图表的一切（引擎、组件、ECharts 适配、option 契约、调色板）只在**本仓**维护，渲染仓改为消费本包，不再自带 `charts/`、`viz/`、`ChartWidget`，也不再把 `echarts` 列为 peer。

## 入口

| 入口 | 给谁 | 出口 | peer |
|------|------|------|------|
| `@yuku123/z-frontend-chart` | 纯引擎 / 数据层 | `niceScale` / `niceStep` / `logScale` / `linearMap` / `formatTick` / `formatValue`、`normalizeOption`、`layoutChart` / `chartKindOf` / `pieLayout` / `arcPath`、`hitTestCartesian` / `hitTestPie`、特殊图布局（`radarLayout` / `gaugeLayout` / `funnelLayout` / `heatmapLayout` / `candlestickLayout` / `boxplotLayout` / `graphLayout` / `treeLayout` / `treemapLayout` / `sankeyLayout` / `sunburstLayout` / `themeRiverLayout`）、`paint` / `tooltipModel` / `DEFAULT_VIZ_THEME`、`DEFAULT_PALETTE`、`ChartOption` / `WidgetOption` 类型 | **无**（纯 TS，零框架依赖） |
| `@yuku123/z-frontend-chart/react` | React 页面 | `VizChart`（Canvas 组件）、`VizChartWidget`（渲染仓部件同形）、`ChartShell` | `react` `react-dom` |
| `@yuku123/z-frontend-chart/echarts` | ECharts 兼容路径（渲染仓 `UniversalRenderer` / 报表页面） | `ChartWidget`、`EChartsChart`、`useChart`、`buildChartOption` / `stripRenderMeta` / `isRenderMetaKey` / `DEFAULT_PALETTE` | `react` `react-dom`，`echarts` 可选（`useChart` 懒 `import('echarts')`） |

## 快速开始

```ts
// 纯引擎：任何环境（含 Node/服务端出图预处理）都能跑
import { normalizeOption, layoutChart, paint, niceScale } from '@yuku123/z-frontend-chart'

// React 自研 Canvas 图表
import { VizChart } from '@yuku123/z-frontend-chart/react'
<VizChart option={{ xAxis: ['华东', '华南'], series: [{ type: 'bar', data: [10, 20] }] }} />

// ECharts 路径（渲染仓注入）
import { ChartWidget, buildChartOption } from '@yuku123/z-frontend-chart/echarts'
```

## 结构

```
z-frontend-chart/
├── src/
│   ├── index.ts              # 根入口：纯引擎 barrel（零 React）
│   ├── contract.ts           # ChartOption / ChartSeriesOption / WidgetOption 宽松契约
│   ├── engine/               # 自研 Canvas 2D 引擎（零框架）
│   │   ├── scale.ts          # nice tick（1/2/2.5/5×10^n）、对数轴、线性映射、万/亿刻度压缩、千分位
│   │   ├── model.ts          # ECharts 宽松 option → 归一模型（16 类 series、双轴、标记线/点、dataZoom）
│   │   ├── layout.ts         # 纯函数像素布局（直角/横向/双轴/环形/玫瑰）+ 命中测试 + 图块分派
│   │   ├── specialLayouts.ts # 特殊图纯几何：雷达/仪表盘/漏斗/热力/K 线/箱线/关系/树/矩形树/桑基/旭日/主题河流
│   │   ├── paint.ts          # Canvas 2D 绘制（16 类图型）+ tooltip 模型
│   │   └── palette.ts        # 默认 8 色调色板（与 antd 主色对齐）
│   ├── react/
│   │   ├── VizChart.tsx      # React 组件（ResizeObserver / DPR / DOM tooltip / 无 2D 降级）
│   │   ├── VizChartWidget.tsx# 渲染仓部件同形包装（ChartShell + VizChart）
│   │   └── ChartShell.tsx    # 标题 + 内容外框
│   └── echarts/
│       ├── ChartWidget.tsx   # 渲染仓部件同形包装（ChartShell + useChart）
│       ├── EChartsChart.tsx  # 通用 ECharts 封装（自 z-frontend-common 迁入）
│       ├── useChart.ts       # echarts 实例生命周期（懒 import / ResizeObserver / dispose）
│       └── option.ts         # buildChartOption / stripRenderMeta / isRenderMetaKey
├── playground/               # 独立调试台（npm run dev → localhost:5400）
├── vite.lib.config.ts        # 三入口（index / react / echarts），ES only，peer external
└── tsconfig*.json / vitest.config.ts
```

## 开发

```bash
npm install --legacy-peer-deps   # npm 10 arborist 对可选 peer 有缺陷，首次装依赖建议带此参数
npm test                         # vitest run（85 用例：scale / model / layout / specialLayouts / paint / VizChart / option）
npm run typecheck
npm run build                    # dist/index.js + dist/react.js + dist/echarts.js + .d.ts
npm run dev                      # playground, http://127.0.0.1:5400
```

## 发布

```bash
npm publish --registry=https://registry.npmjs.org/   # publishConfig 已固定 npmjs；NPM_TOKEN 取自 z-opc-foundation-lead/.env
# tarball 验证：
curl -s -o /dev/null -w "%{http_code}\n" https://registry.npmjs.org/@yuku123/z-frontend-chart/-/z-frontend-chart-0.3.0.tgz
```

## 边界

- 自研引擎支持 16 类图型（+ 玫瑰 / 双轴 / 横向 / 对数轴 / 标记线 / dataZoom 等组合能力）：直角坐标（折线 / 柱 / 横向柱 / 散点，堆叠、平滑、面积、双 y 轴、对数轴、标记线/点、dataZoom）、饼/环形/玫瑰、雷达、仪表盘、漏斗、热力、K 线、箱线、关系（circular/force/none）、树（TB/LR）、矩形树、桑基、旭日、主题河流；自定义配色与 DOM tooltip，不做 3D、地图、地理坐标系。
- `echarts` 只是 `./echarts` 路径的可选 peer；只用 `./react` 的消费方无需安装 echarts。
- 本包不含业务语义，只吃宽松 `ChartOption`（视觉决策由前端定，元信息 `_` 前缀键统一剥离）。

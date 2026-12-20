/**
 * 坐标刻度算术：把原始数值范围收敛到「1/2/2.5/5×10^n」的整步长刻度，
 * 形状对齐 d3-scale nice / ECharts 类目轴口径，零依赖、纯函数。
 */
export interface NiceScale {
  min: number
  max: number
  step: number
  ticks: number[]
}

export function niceStep(range: number, targetTicks = 5): number {
  if (!Number.isFinite(range) || range <= 0) return 1
  const rough = range / Math.max(1, targetTicks)
  const magnitude = Math.pow(10, Math.floor(Math.log10(rough)))
  const normalized = rough / magnitude
  let factor: number
  if (normalized <= 1) factor = 1
  else if (normalized <= 2) factor = 2
  else if (normalized <= 2.5) factor = 2.5
  else if (normalized <= 5) factor = 5
  else factor = 10
  return factor * magnitude
}

/** 生成覆盖 [rawMin, rawMax] 的整步长刻度；全非负时从 0 起，负值时向两端外扩。 */
export function niceScale(rawMin: number, rawMax: number, targetTicks = 5): NiceScale {
  let lo = Number.isFinite(rawMin) ? rawMin : 0
  let hi = Number.isFinite(rawMax) ? rawMax : 0
  if (lo > hi) {
    const t = lo
    lo = hi
    hi = t
  }
  if (lo === hi) {
    if (lo === 0) {
      hi = 1
    } else if (lo > 0) {
      lo = 0
    } else {
      hi = 0
    }
  }
  // 柱/折默认贴 0：全非负时下限取 0，全非正时上限取 0
  if (lo > 0) lo = 0
  if (hi < 0) hi = 0
  const step = niceStep(hi - lo, targetTicks)
  const min = Math.floor(lo / step) * step
  const max = Math.ceil(hi / step) * step
  const ticks: number[] = []
  const count = Math.round((max - min) / step)
  for (let i = 0; i <= count; i++) {
    // 浮点累加会漂出 0.30000000000000004，按步长重乘收敛
    ticks.push(roundToStep(min + i * step, step))
  }
  return { min, max, step, ticks }
}

function roundToStep(value: number, step: number): number {
  const decimals = Math.max(0, -Math.floor(Math.log10(step)) + 1)
  const factor = Math.pow(10, decimals)
  return Math.round(value * factor) / factor
}

/** 对数轴刻度：按 base 的整数幂给刻度，range 必须为正（非正值被夹到基数幂下限）。 */
export function logScale(rawMin: number, rawMax: number, base = 10): NiceScale {
  const b = base > 1 ? base : 10
  let lo = Number.isFinite(rawMin) && rawMin > 0 ? rawMin : 1
  let hi = Number.isFinite(rawMax) && rawMax > 0 ? rawMax : lo * b
  if (lo > hi) {
    const t = lo
    lo = hi
    hi = t
  }
  if (lo === hi) hi = lo * b
  const minExp = Math.floor(Math.log(lo) / Math.log(b))
  const maxExp = Math.ceil(Math.log(hi) / Math.log(b))
  const ticks: number[] = []
  // 指数跨度过大时抽稀，最多约 8 个刻度
  const span = maxExp - minExp
  const stepExp = Math.max(1, Math.ceil(span / 7))
  for (let e = minExp; e <= maxExp; e += stepExp) {
    ticks.push(Math.pow(b, e))
  }
  const last = ticks[ticks.length - 1] ?? b
  if (last < hi) ticks.push(Math.pow(b, maxExp))
  const min = ticks[0] ?? 1
  const max = ticks[ticks.length - 1] ?? b
  const step = ticks.length > 1 ? (ticks[1] ?? b) - min : b - 1
  return { min, max, step, ticks: ticks.map((t) => Number(t.toPrecision(12))) }
}

/** 坐标值 → 像素（线性比例，y 轴向上翻转由调用方传 reverse=true）。 */
export function linearMap(
  value: number,
  domainMin: number,
  domainMax: number,
  rangeMin: number,
  rangeMax: number,
): number {
  if (domainMax === domainMin) return (rangeMin + rangeMax) / 2
  const t = (value - domainMin) / (domainMax - domainMin)
  return rangeMin + t * (rangeMax - rangeMin)
}

/** 数值轴标签压缩：12345 → 1.2万 / 1200000 → 1.2M（中文场景优先万/亿）。 */
export function formatTick(value: number): string {
  if (!Number.isFinite(value)) return ''
  const abs = Math.abs(value)
  if (abs >= 100_000_000) return trimZero(value / 100_000_000) + '亿'
  if (abs >= 10_000) return trimZero(value / 10_000) + '万'
  if (Number.isInteger(value)) return String(value)
  return trimZero(value)
}

function trimZero(value: number): string {
  return Number(value.toFixed(2)).toString()
}

/** 数值格式化（tooltip/标签）：千分位 + 最多两位小数。 */
export function formatValue(value: unknown): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return String(value ?? '')
  const fixed = Number.isInteger(value) ? String(value) : Number(value.toFixed(2)).toString()
  const [intPart, frac] = fixed.split('.')
  const withSeparator = (intPart ?? '').replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return frac ? `${withSeparator}.${frac}` : withSeparator
}

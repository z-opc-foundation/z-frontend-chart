import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// react / react-dom / echarts 由消费方提供 (peerDependencies)，产物只留图表包本体
const PEERS = ['react', 'react-dom', 'echarts']

function isPeer(id: string): boolean {
  if (id.startsWith('react/')) return true
  return PEERS.some((p) => id === p || id.startsWith(`${p}/`))
}

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    sourcemap: true,
    target: 'es2020',
    lib: {
      // 三个入口：根 = 纯引擎（零框架），./react = React 组件，./echarts = ECharts 适配层
      entry: {
        index: 'src/index.ts',
        react: 'src/react/index.ts',
        echarts: 'src/echarts/index.ts',
      },
      formats: ['es'],
      fileName: (_format, entryName) => `${entryName}.js`,
    },
    rollupOptions: { external: isPeer },
  },
})

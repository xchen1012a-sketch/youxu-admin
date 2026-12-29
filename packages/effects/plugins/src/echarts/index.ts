export * from './echarts';
export { default as EchartsUI } from './echarts-ui.vue';
export * from './types';
export * from './use-echarts';

// 业务端通过公共入口使用图表配置类型，无需直接依赖 echarts。
export type { EChartsOption } from 'echarts';

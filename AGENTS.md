# Opta 工程规范

## 项目概览与命名约定
- 应用名称：Opta（面向移动端的多维决策对比应用）
- 仓库与包名：`opta`
- Android 应用标识约定：`com.opta.app`
- 本地存储键名前缀：`opta_`（所有 `localStorage`、`sessionStorage` 或后续持久化键必须以此开头）
- 技术栈：pnpm + React 19 + TypeScript + Vite + Tailwind CSS v4 + Zustand + Vitest + Lucide React

## 目录职责
- `assets/`：品牌原始静态素材（如应用图标）
- `src/types/`：纯 TypeScript 领域模型、接口与常量定义，禁止包含运行时副作用
- `src/domain/`：无副作用纯函数层（数值裁剪、加权计算、模板克隆、状态转换、数据校验），所有核心业务规则优先沉淀于此并编写单元测试
- `src/data/`：静态预置数据与默认决策模板定义
- `src/store/`：Zustand 状态管理与 `localStorage` 持久化层，仅做状态编排并委托 `src/domain/` 处理纯数据计算
- `src/components/`：按功能拆分的无状态或轻量 UI 组件（后续阶段按需添加）
- `src/services/`：外部协议与 AI 接口适配层（后续阶段按需添加，不得耦合到 UI 组件或纯函数层）

## 纯函数与 UI 分层规则
1. 计算与渲染分离：评分加权、归一化、雷达图坐标几何计算、候选项增删改及模板重置逻辑必须放在 `src/domain/` 的纯函数中，组件仅负责读取状态、渲染视图和派发动作。
2. 禁止在组件内直接操作 `localStorage`：持久化统一由 `src/store/` 下的 Zustand `persist` 中间件管理。
3. 类型单一事实来源：所有领域实体从 `src/types/decision.ts` 导出，禁止在组件或 store 中重复定义弱类型或使用 `any`。
4. 不可变更新与边界约束：维度权重严格限制在 `0..10`，维度得分严格限制在 `0..100`，所有输入进入状态前需经纯函数规范化。

## 图表库与依赖约束
- 严禁引入重型图表库（包括但不限于 `echarts`、`chart.js`、`recharts`、`d3`、`apexcharts`、`victory`、`@antv/*`、`plotly.js` 等）。
- 雷达图必须基于原生 HTML5 Canvas 2D 与纯数学函数实现。权重条和其他对比可视化仍使用原生轻量 SVG 与纯数学函数。
- 图标统一使用 `lucide-react`，按需引入单个图标组件。

## 品牌配色与视觉约定
配色取自 Opta 应用图标，界面默认使用干净通透的浅色背景以便阅读评分矩阵：
- 主色（深靛蓝 Primary）：`#2B32B2`
- 辅色（亮蓝 Secondary）：`#2563EB`
- 数据高亮青色（Accent Cyan）：`#22D3EE`
- 数据高亮薄荷绿（Accent Mint）：`#34D399`
- 浅色界面基底：页面背景 `#F8FAFC`，卡片表面 `#FFFFFF`，柔和分割 `#E2E8F0`，主文字 `#0F172A`，次文字 `#475569`
- 样式中优先使用 `src/index.css` 中定义的 Tailwind v4 `@theme` 品牌 token，避免散落硬编码色值。

## 提交前必跑检查
每次提交代码前，必须在项目根目录依次执行以下全部命令，确认零报错且测试全部通过：
```bash
pnpm typecheck
pnpm test
pnpm build
```

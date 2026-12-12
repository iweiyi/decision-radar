import type { DecisionTemplate } from '../types/decision';

const SEED_TIMESTAMP = '2026-01-01T00:00:00.000Z';

export const DEFAULT_TEMPLATES: readonly DecisionTemplate[] = [
  {
    id: 'smartphone-buy',
    name: '旗舰手机选购',
    description: '围绕性能、影像、续航、屏幕与价格，快速对比候选机型。',
    icon: 'smartphone',
    dimensions: [
      {
        id: 'performance',
        name: '性能释放',
        description: '芯片算力、内存规格与持续负载表现',
        extractionKeywords: ['芯片', '处理器', '内存', '散热', '跑分'],
        weight: 8,
      },
      {
        id: 'camera',
        name: '影像实力',
        description: '主摄传感器、长焦焦段与夜景成片质量',
        extractionKeywords: ['主摄', '长焦', '光圈', '传感器', '防抖'],
        weight: 8,
      },
      {
        id: 'battery',
        name: '续航快充',
        description: '电池容量、有线快充与无线充电规格',
        extractionKeywords: ['电池', 'mAh', '快充', '无线充', '续航'],
        weight: 7,
      },
      {
        id: 'display',
        name: '屏幕观感',
        description: '分辨率、刷新率、峰值亮度与护眼调光',
        extractionKeywords: ['OLED', 'LTPO', '刷新率', '亮度', '护眼'],
        weight: 7,
      },
      {
        id: 'value',
        name: '价格性价比',
        description: '到手价格与同档位综合配置比',
        extractionKeywords: ['售价', '价格', '补贴', '起售价', '容量版本'],
        weight: 9,
      },
    ],
    defaultCandidates: [
      {
        id: 'cand-phone-a',
        name: '示例机型 A',
        rawText: '旗舰平台，5500mAh 电池，90W 快充，6.78 英寸 120Hz 护眼直屏，4499 元起。',
        extractedSpecs: [
          { name: '电池', value: '5500mAh / 90W' },
          { name: '屏幕', value: '6.78" 120Hz' },
          { name: '参考价', value: '4499 元' },
        ],
        scores: {
          performance: {
            dimensionId: 'performance',
            score: 88,
            reason: '旗舰平台性能稳定，高负载温控均衡。',
            isManualLocked: false,
          },
          camera: {
            dimensionId: 'camera',
            score: 82,
            reason: '主摄扎实，长焦焦段覆盖日常场景。',
            isManualLocked: false,
          },
          battery: {
            dimensionId: 'battery',
            score: 90,
            reason: '大电池配高功率快充，续航冗余充足。',
            isManualLocked: false,
          },
          display: {
            dimensionId: 'display',
            score: 85,
            reason: '高刷直屏观感通透且兼顾护眼。',
            isManualLocked: false,
          },
          value: {
            dimensionId: 'value',
            score: 86,
            reason: '同价位配置水桶，整体溢价较低。',
            isManualLocked: false,
          },
        },
        createdAt: SEED_TIMESTAMP,
        updatedAt: SEED_TIMESTAMP,
      },
      {
        id: 'cand-phone-b',
        name: '示例机型 B',
        rawText: '影像旗舰，1 英寸主摄 + 潜望长焦，5000mAh 电池，80W 快充，5999 元起。',
        extractedSpecs: [
          { name: '影像', value: '1" 主摄 + 潜望长焦' },
          { name: '电池', value: '5000mAh / 80W' },
          { name: '参考价', value: '5999 元' },
        ],
        scores: {
          performance: {
            dimensionId: 'performance',
            score: 86,
            reason: '性能处于一线梯队，日常与游戏流畅。',
            isManualLocked: false,
          },
          camera: {
            dimensionId: 'camera',
            score: 95,
            reason: '大底主摄与潜望长焦在暗光和远景表现突出。',
            isManualLocked: false,
          },
          battery: {
            dimensionId: 'battery',
            score: 79,
            reason: '续航中规中矩，重度拍摄需中途补电。',
            isManualLocked: false,
          },
          display: {
            dimensionId: 'display',
            score: 89,
            reason: '高分辨率曲面屏色彩准确、亮度高。',
            isManualLocked: false,
          },
          value: {
            dimensionId: 'value',
            score: 72,
            reason: '影像硬件推高售价，预算门槛相对更高。',
            isManualLocked: false,
          },
        },
        createdAt: SEED_TIMESTAMP,
        updatedAt: SEED_TIMESTAMP,
      },
    ],
  },
  {
    id: 'apartment-rent',
    name: '租房房源对比',
    description: '结合通勤、采光噪音、周边配套与租金成本做理性筛房。',
    icon: 'home',
    dimensions: [
      {
        id: 'commute',
        name: '通勤效率',
        description: '到公司地铁/步行耗时与换乘便利度',
        extractionKeywords: ['地铁', '步行', '通勤', '分钟', '线路'],
        weight: 9,
      },
      {
        id: 'comfort',
        name: '居住舒适',
        description: '朝向采光、楼层电梯、隔音与装修成色',
        extractionKeywords: ['朝南', '采光', '楼层', '电梯', '精装'],
        weight: 8,
      },
      {
        id: 'rent',
        name: '租金成本',
        description: '月租、押付方式、物业及水电费标准',
        extractionKeywords: ['月租', '押一付三', '民水民电', '物业费', '中介费'],
        weight: 9,
      },
      {
        id: 'amenities',
        name: '生活配套',
        description: '商超餐饮、外卖覆盖与社区治安环境',
        extractionKeywords: ['商圈', '超市', '菜市场', '安保', '快递'],
        weight: 6,
      },
    ],
    defaultCandidates: [],
  },
];

export const DEFAULT_TEMPLATE_ID = DEFAULT_TEMPLATES[0]!.id;

export function findTemplateById(templateId: string): DecisionTemplate | undefined {
  return DEFAULT_TEMPLATES.find((template) => template.id === templateId);
}

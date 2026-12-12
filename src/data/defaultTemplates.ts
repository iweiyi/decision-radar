import type { DecisionTemplate } from '../types/decision';

const SEED_TIMESTAMP = '2026-01-01T00:00:00.000Z';

export const DEFAULT_TEMPLATES: readonly DecisionTemplate[] = [
  {
    id: 'laptop-buy',
    name: '笔记本电脑选购',
    description: '在 8000 元预算内，比较虚构机型的剪辑性能、屏幕、便携性、续航和价格。',
    icon: 'laptop',
    dimensions: [
      {
        id: 'performance',
        name: '性能',
        description: '处理器、显卡和内存能否满足剪辑导出与多任务需求',
        extractionKeywords: ['处理器', '显卡', '独显', '核显', '内存', '剪辑'],
        weight: 10,
      },
      {
        id: 'display',
        name: '屏幕',
        description: '分辨率、色域与刷新率是否适合修图、剪辑和日常阅读',
        extractionKeywords: ['屏幕', '分辨率', '刷新率', '色域', 'sRGB', 'DCI-P3'],
        weight: 7,
      },
      {
        id: 'portability',
        name: '便携性',
        description: '机身尺寸以及带上充电器后的出行重量',
        extractionKeywords: ['尺寸', '英寸', '机身', '重量', '充电器', 'kg'],
        weight: 7,
      },
      {
        id: 'battery',
        name: '续航',
        description: '查看电池容量，并用相同网页办公条件下的续航时间比较',
        extractionKeywords: ['电池', 'Wh', '续航', '离电', '网页办公'],
        weight: 6,
      },
      {
        id: 'value',
        name: '预算适配',
        description: '到手价占预算的比例，以及为相应配置需要付出的溢价',
        extractionKeywords: ['到手价', '售价', '预算', '优惠', '元'],
        weight: 7,
      },
    ],
    defaultCandidates: [
      {
        id: 'cand-laptop-yanshan',
        name: '岩杉创作本 16',
        rawText:
          '到手价 7499 元。Ryzen 7 8845HS、RTX 4060 8 GB 独显、32 GB 内存和 1 TB SSD。' +
          '16 英寸 2560×1600 屏幕，165 Hz，100% DCI-P3。机身 2.20 kg，含充电器 2.75 kg。' +
          '80 Wh 电池，同条件网页办公续航 6 小时。',
        extractedSpecs: [
          { name: '到手价', value: '7499 元' },
          { name: '处理器与显卡', value: 'Ryzen 7 8845HS / RTX 4060 8 GB' },
          { name: '内存与存储', value: '32 GB / 1 TB SSD' },
          { name: '屏幕', value: '16 英寸 / 2560×1600 / 165 Hz / 100% DCI-P3' },
          { name: '机身与出行重量', value: '2.20 kg / 2.75 kg' },
          { name: '电池与网页办公续航', value: '80 Wh / 6 小时' },
        ],
        scores: {
          performance: {
            dimensionId: 'performance',
            score: 96,
            reason: 'RTX 4060 独显配 32 GB 内存，适合多轨剪辑和 GPU 加速导出。',
            isManualLocked: false,
          },
          display: {
            dimensionId: 'display',
            score: 94,
            reason: '2560×1600 给时间轴留出更多空间，100% DCI-P3 有利于预览广色域内容。',
            isManualLocked: false,
          },
          portability: {
            dimensionId: 'portability',
            score: 70,
            reason: '机身 2.20 kg，带上充电器后 2.75 kg，每天背去教室负担较重。',
            isManualLocked: false,
          },
          battery: {
            dimensionId: 'battery',
            score: 74,
            reason: '网页办公可用 6 小时，全天外出需要安排一次补电。',
            isManualLocked: false,
          },
          value: {
            dimensionId: 'value',
            score: 83,
            reason: '7499 元覆盖独显和 32 GB 内存，8000 元预算还剩 501 元。',
            isManualLocked: false,
          },
        },
        createdAt: SEED_TIMESTAMP,
        updatedAt: SEED_TIMESTAMP,
      },
      {
        id: 'cand-laptop-yunque',
        name: '云雀轻办公 14',
        rawText:
          '到手价 5499 元。Core Ultra 5 125U 核显平台、16 GB 内存和 1 TB SSD。' +
          '14 英寸 1920×1200 屏幕，60 Hz，100% sRGB。机身 1.18 kg，含充电器 1.38 kg。' +
          '65 Wh 电池，同条件网页办公续航 11 小时。',
        extractedSpecs: [
          { name: '到手价', value: '5499 元' },
          { name: '处理器与显卡', value: 'Core Ultra 5 125U / 核显' },
          { name: '内存与存储', value: '16 GB / 1 TB SSD' },
          { name: '屏幕', value: '14 英寸 / 1920×1200 / 60 Hz / 100% sRGB' },
          { name: '机身与出行重量', value: '1.18 kg / 1.38 kg' },
          { name: '电池与网页办公续航', value: '65 Wh / 11 小时' },
        ],
        scores: {
          performance: {
            dimensionId: 'performance',
            score: 64,
            reason: '16 GB 内存适合文档和网页多开，核显处理多轨特效的余量有限。',
            isManualLocked: false,
          },
          display: {
            dimensionId: 'display',
            score: 83,
            reason: '100% sRGB 覆盖常见网页色域，14 英寸 1920×1200 屏幕的剪辑工作区较小。',
            isManualLocked: false,
          },
          portability: {
            dimensionId: 'portability',
            score: 95,
            reason: '14 英寸机身含充电器仅 1.38 kg，适合每天带去上课。',
            isManualLocked: false,
          },
          battery: {
            dimensionId: 'battery',
            score: 94,
            reason: '同条件网页办公续航 11 小时，可覆盖白天上课与自习。',
            isManualLocked: false,
          },
          value: {
            dimensionId: 'value',
            score: 85,
            reason: '5499 元可获得 1 TB SSD 和 1.18 kg 机身，预算余量为 2501 元。',
            isManualLocked: false,
          },
        },
        createdAt: SEED_TIMESTAMP,
        updatedAt: SEED_TIMESTAMP,
      },
      {
        id: 'cand-laptop-songguo',
        name: '松果入门本 15',
        rawText:
          '到手价 3299 元。Ryzen 5 7530U 核显平台、16 GB 内存和 512 GB SSD。' +
          '15.6 英寸 1920×1080 屏幕，60 Hz，65% sRGB。机身 1.58 kg，含充电器 1.80 kg。' +
          '50 Wh 电池，同条件网页办公续航 7.5 小时。',
        extractedSpecs: [
          { name: '到手价', value: '3299 元' },
          { name: '处理器与显卡', value: 'Ryzen 5 7530U / 核显' },
          { name: '内存与存储', value: '16 GB / 512 GB SSD' },
          { name: '屏幕', value: '15.6 英寸 / 1920×1080 / 60 Hz / 65% sRGB' },
          { name: '机身与出行重量', value: '1.58 kg / 1.80 kg' },
          { name: '电池与网页办公续航', value: '50 Wh / 7.5 小时' },
        ],
        scores: {
          performance: {
            dimensionId: 'performance',
            score: 60,
            reason: 'Ryzen 5 核显平台适合表格、网课和简单剪辑，多轨素材预览的余量较小。',
            isManualLocked: false,
          },
          display: {
            dimensionId: 'display',
            score: 75,
            reason: '15.6 英寸适合看表格，65% sRGB 对修图和调色的参考价值有限。',
            isManualLocked: false,
          },
          portability: {
            dimensionId: 'portability',
            score: 80,
            reason: '含充电器 1.80 kg，适合短途携带，15.6 英寸机身需要较大的背包。',
            isManualLocked: false,
          },
          battery: {
            dimensionId: 'battery',
            score: 80,
            reason: '网页办公可用 7.5 小时，长时间离电使用仍需带上充电器。',
            isManualLocked: false,
          },
          value: {
            dimensionId: 'value',
            score: 96,
            reason: '3299 元可买到 16 GB 内存和 512 GB SSD，能覆盖网课和基础办公需求。',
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
    name: '租房对比',
    description: '以同一办公地点为参照，比较单程通勤、居住条件、日常开销、配套和租约。',
    icon: 'home',
    dimensions: [
      {
        id: 'commute',
        name: '通勤效率',
        description: '工作日高峰从家门到办公地点的单程耗时和换乘次数',
        extractionKeywords: ['通勤', '地铁', '步行', '换乘', '分钟'],
        weight: 9,
      },
      {
        id: 'comfort',
        name: '居住舒适度',
        description: '对照面积、朝向、楼层、采光和实际噪音判断居住体验',
        extractionKeywords: ['面积', '朝向', '采光', '楼层', '电梯', '噪音'],
        weight: 8,
      },
      {
        id: 'rent',
        name: '租住成本',
        description: '一起比较月租、物业费、中介费和日常水电计费方式',
        extractionKeywords: ['月租', '物业费', '中介费', '水电', '民用'],
        weight: 9,
      },
      {
        id: 'amenities',
        name: '生活配套',
        description: '到菜场、超市、药店等常用设施的实际步行时间',
        extractionKeywords: ['菜市场', '超市', '药店', '快递', '步行'],
        weight: 6,
      },
      {
        id: 'lease',
        name: '租约灵活性',
        description: '比较起租期限、押付方式和提前退租条款',
        extractionKeywords: ['起租', '押金', '押一付一', '押一付三', '提前退租'],
        weight: 7,
      },
    ],
    defaultCandidates: [
      {
        id: 'cand-rent-chengxi',
        name: '城西站南向一居',
        rawText:
          '到软件园办公室高峰门到门 28 分钟，地铁直达。33 平方米南向一居，6 楼有电梯，' +
          '卧室临主路，关窗后仍有车声。月租 3200 元含物业费，民用水电，房东直租免中介费。' +
          '步行 5 分钟到超市、8 分钟到药店。租期 12 个月，押一付一，提前退租违约金为 1 个月租金。',
        extractedSpecs: [
          { name: '单程通勤', value: '28 分钟 / 地铁直达' },
          { name: '户型与楼层', value: '33 平方米南向一居 / 6 楼有电梯 / 临主路' },
          { name: '租金与费用', value: '3200 元/月含物业费 / 免中介费 / 民用水电' },
          { name: '周边配套', value: '步行 5 分钟到超市 / 8 分钟到药店' },
          { name: '租约', value: '12 个月 / 押一付一 / 提前退租违约金为 1 个月租金' },
        ],
        scores: {
          commute: {
            dimensionId: 'commute',
            score: 93,
            reason: '高峰到办公室 28 分钟，地铁全程无需换乘。',
            isManualLocked: false,
          },
          comfort: {
            dimensionId: 'comfort',
            score: 77,
            reason: '南向且六楼有电梯，卧室临主路，关窗后仍有车声。',
            isManualLocked: false,
          },
          rent: {
            dimensionId: 'rent',
            score: 73,
            reason: '月租含物业且免中介费，每月固定支出仍为 3200 元。',
            isManualLocked: false,
          },
          amenities: {
            dimensionId: 'amenities',
            score: 91,
            reason: '超市和药店均可在 8 分钟内步行到达。',
            isManualLocked: false,
          },
          lease: {
            dimensionId: 'lease',
            score: 74,
            reason: '押一付一首期压力较低，12 个月租约中途退出需付 3200 元违约金。',
            isManualLocked: false,
          },
        },
        createdAt: SEED_TIMESTAMP,
        updatedAt: SEED_TIMESTAMP,
      },
      {
        id: 'cand-rent-liuanyuan',
        name: '柳岸苑庭院一居',
        rawText:
          '到软件园办公室高峰门到门 48 分钟，地铁换乘 1 次。45 平方米东南向一居，' +
          '3 楼无电梯，卧室朝小区庭院。月租 2600 元，物业费 100 元/月，民用水电，中介费 1300 元。' +
          '步行 6 分钟到菜市场、15 分钟到药店。租期 6 个月，押一付三，提前退租违约金为 1 个月租金。',
        extractedSpecs: [
          { name: '单程通勤', value: '48 分钟 / 地铁换乘 1 次' },
          { name: '户型与楼层', value: '45 平方米东南向一居 / 3 楼无电梯 / 卧室朝庭院' },
          { name: '租金与费用', value: '2600 元/月租金 / 100 元/月物业费 / 中介费 1300 元 / 民用水电' },
          { name: '周边配套', value: '步行 6 分钟到菜市场 / 15 分钟到药店' },
          { name: '租约', value: '6 个月 / 押一付三 / 提前退租违约金为 1 个月租金' },
        ],
        scores: {
          commute: {
            dimensionId: 'commute',
            score: 68,
            reason: '单程需 48 分钟且换乘一次，往返比直达房源每天多用 40 分钟。',
            isManualLocked: false,
          },
          comfort: {
            dimensionId: 'comfort',
            score: 88,
            reason: '45 平方米、卧室朝庭院，适合在家办公，住三楼需走楼梯。',
            isManualLocked: false,
          },
          rent: {
            dimensionId: 'rent',
            score: 86,
            reason: '租金和物业费合计 2700 元/月，六个月省下的固定支出可覆盖 1300 元中介费。',
            isManualLocked: false,
          },
          amenities: {
            dimensionId: 'amenities',
            score: 79,
            reason: '日常买菜步行 6 分钟可达，最近的药店要走 15 分钟。',
            isManualLocked: false,
          },
          lease: {
            dimensionId: 'lease',
            score: 79,
            reason: '6 个月租期适合短住，押一付三需一次备齐押金和三个月租金。',
            isManualLocked: false,
          },
        },
        createdAt: SEED_TIMESTAMP,
        updatedAt: SEED_TIMESTAMP,
      },
    ],
  },
  {
    id: 'course-school-select',
    name: '选课与择校对比',
    description: '以完成一个 Python 数据分析项目为目标，比较两所机构的课程内容、反馈方式、时间、费用和学习支持。',
    icon: 'compass',
    dimensions: [
      {
        id: 'curriculum',
        name: '课程匹配度',
        description: '课程大纲与目标技能的匹配程度，以及先修要求',
        extractionKeywords: ['大纲', 'Python', 'Pandas', 'SQL', '可视化', '先修'],
        weight: 10,
      },
      {
        id: 'practice',
        name: '项目与反馈',
        description: '练习与真实任务的接近程度，以及作业评审的频次和深度',
        extractionKeywords: ['项目', '实战', '作业', '评审', '评语'],
        weight: 9,
      },
      {
        id: 'schedule',
        name: '时间安排',
        description: '每周投入、固定课时、通勤和补课方式',
        extractionKeywords: ['课时', '每周', '周末', '录播', '通勤', '补课'],
        weight: 8,
      },
      {
        id: 'cost',
        name: '学习成本',
        description: '学费和必需的软件、教材或交通支出',
        extractionKeywords: ['学费', '教材', '软件费', '通勤费', '总费用'],
        weight: 7,
      },
      {
        id: 'support',
        name: '学习支持',
        description: '遇到卡点时可使用的答疑渠道、频次和响应时间',
        extractionKeywords: ['答疑', '助教', '导师', '响应', '办公时间'],
        weight: 7,
      },
    ],
    defaultCandidates: [
      {
        id: 'cand-course-qinghe',
        name: '青禾学院 · Python 数据分析入门',
        rawText:
          '面向零基础，8 周线上录播，每周建议投入 4 小时。讲授 Python 基础、Pandas 清洗和图表，' +
          '含 4 次自动判题练习及 1 次个人期末报告，老师提供一次书面评语。学费 1680 元，教材与工具免费。' +
          '助教在课程群答疑，工作日 24 小时内回复。',
        extractedSpecs: [
          { name: '课程内容', value: 'Python 基础 / Pandas 清洗 / 数据可视化' },
          { name: '项目与反馈', value: '4 次自动判题 / 1 次个人期末报告及书面评语' },
          { name: '时间安排', value: '8 周线上录播 / 约 4 小时每周' },
          { name: '费用', value: '1680 元 / 教材与工具免费' },
          { name: '答疑', value: '助教群答疑 / 工作日 24 小时内回复' },
        ],
        scores: {
          curriculum: {
            dimensionId: 'curriculum',
            score: 88,
            reason: '从 Python 基础讲到清洗和图表，内容适合零基础完成第一份分析报告。',
            isManualLocked: false,
          },
          practice: {
            dimensionId: 'practice',
            score: 77,
            reason: '自动判题可及时纠错，个人报告的人工反馈集中在期末一次。',
            isManualLocked: false,
          },
          schedule: {
            dimensionId: 'schedule',
            score: 95,
            reason: '录播无需通勤，每周约 4 小时，可按课表空档安排。',
            isManualLocked: false,
          },
          cost: {
            dimensionId: 'cost',
            score: 94,
            reason: '1680 元已覆盖课程，教材与工具免费，线上学习无交通支出。',
            isManualLocked: false,
          },
          support: {
            dimensionId: 'support',
            score: 80,
            reason: '可在课程群向助教提问，工作日回复窗口为 24 小时。',
            isManualLocked: false,
          },
        },
        createdAt: SEED_TIMESTAMP,
        updatedAt: SEED_TIMESTAMP,
      },
      {
        id: 'cand-course-heguang',
        name: '和光研习社 · 数据分析项目课',
        rawText:
          '需会写 Python 基础循环和函数，覆盖 SQL 取数、Pandas 清洗、图表和汇报。' +
          '用公开数据做独立项目，有选题、中期和终稿 3 次导师评审。为期 8 周，每周六线下上课，' +
          '每周约 8 小时含作业，另计往返通勤 60 分钟。学费 3680 元，教材与工具免费。' +
          '每周提供一次 30 分钟一对一答疑。',
        extractedSpecs: [
          { name: '课程内容', value: 'SQL 取数 / Pandas 清洗 / 图表与汇报 / 须具备 Python 基础' },
          { name: '项目与反馈', value: '1 个公开数据个人项目 / 3 次导师评审' },
          { name: '时间安排', value: '8 周周六线下课 / 每周约 8 小时，另加往返通勤 60 分钟' },
          { name: '费用', value: '3680 元 / 教材与工具免费 / 交通另计' },
          { name: '答疑', value: '每周 30 分钟一对一答疑' },
        ],
        scores: {
          curriculum: {
            dimensionId: 'curriculum',
            score: 91,
            reason: '覆盖从 SQL 取数到汇报的完整流程，需先掌握 Python 循环和函数。',
            isManualLocked: false,
          },
          practice: {
            dimensionId: 'practice',
            score: 96,
            reason: '独立完成公开数据项目，选题和中期都有评审，可在交终稿前修改。',
            isManualLocked: false,
          },
          schedule: {
            dimensionId: 'schedule',
            score: 70,
            reason: '每周需预留周六课时，课业和往返通勤合计约 9 小时。',
            isManualLocked: false,
          },
          cost: {
            dimensionId: 'cost',
            score: 72,
            reason: '学费 3680 元，比录播课多 2000 元，另需承担线下通勤费用。',
            isManualLocked: false,
          },
          support: {
            dimensionId: 'support',
            score: 93,
            reason: '每周可用 30 分钟与导师一对一讨论代码和项目问题。',
            isManualLocked: false,
          },
        },
        createdAt: SEED_TIMESTAMP,
        updatedAt: SEED_TIMESTAMP,
      },
    ],
  },
  {
    id: 'offer-compare',
    name: '实习与校招 Offer 对比',
    description: '比较岗位内容、带教、薪酬、工作节奏和通勤。示例使用同城的两份虚构校招 Offer。',
    icon: 'briefcase',
    dimensions: [
      {
        id: 'role-fit',
        name: '岗位匹配度',
        description: '日常职责和技术栈与求职者目标岗位的重合程度',
        extractionKeywords: ['岗位', '职责', '技术栈', '后端', '开发', '轮岗'],
        weight: 10,
      },
      {
        id: 'growth',
        name: '带教与成长',
        description: '导师分配、代码评审和独立负责项目的机会',
        extractionKeywords: ['导师', '带教', '代码评审', '培训', '项目'],
        weight: 9,
      },
      {
        id: 'compensation',
        name: '薪酬待遇',
        description: '按同一周期比较固定薪酬、绩效条件和补贴',
        extractionKeywords: ['月薪', '日薪', '固定薪资', '绩效', '补贴', '税前'],
        weight: 8,
      },
      {
        id: 'workload',
        name: '工作节奏',
        description: '比较常见下班时间、上线频率和值班安排',
        extractionKeywords: ['下班', '上线', '加班', '值班', '调休'],
        weight: 7,
      },
      {
        id: 'commute',
        name: '办公与通勤',
        description: '从同一住处比较办公地点、到岗频率和通勤耗时',
        extractionKeywords: ['办公', '到岗', '远程', '地铁', '通勤'],
        weight: 6,
      },
    ],
    defaultCandidates: [
      {
        id: 'cand-offer-songtao',
        name: '松涛科技 · 平台后端开发',
        rawText:
          '在软件园办公，负责 Java 服务接口与数据库优化。入职分配同组导师，每周代码评审，' +
          '第三个月开始独立负责一个内部接口。税前月薪 16000 元，书面约定每年固定发放 13 个月工资。' +
          '通常 18:30 下班，每月有 1 次晚间上线。每周到岗 5 天，从现住处地铁单程约 40 分钟。',
        extractedSpecs: [
          { name: '岗位职责', value: 'Java 服务接口 / 数据库优化' },
          { name: '带教安排', value: '同组导师 / 每周评审 / 第三个月独立负责接口' },
          { name: '固定税前年薪', value: '208000 元（16000 元 × 13）' },
          { name: '工作节奏', value: '通常 18:30 下班 / 每月 1 次晚间上线' },
          { name: '办公与通勤', value: '软件园 / 每周到岗 5 天 / 单程约 40 分钟' },
        ],
        scores: {
          'role-fit': {
            dimensionId: 'role-fit',
            score: 95,
            reason: '接口和数据库优化都是日常职责，符合以服务端开发为主的目标。',
            isManualLocked: false,
          },
          growth: {
            dimensionId: 'growth',
            score: 95,
            reason: '有同组导师和每周代码评审，第三个月即可独立负责一个接口。',
            isManualLocked: false,
          },
          compensation: {
            dimensionId: 'compensation',
            score: 88,
            reason: '书面固定税前年薪为 208000 元，有明确的第 13 个月工资约定。',
            isManualLocked: false,
          },
          workload: {
            dimensionId: 'workload',
            score: 87,
            reason: '通常 18:30 下班，每月需为一次晚间上线留出时间。',
            isManualLocked: false,
          },
          commute: {
            dimensionId: 'commute',
            score: 72,
            reason: '每周到岗 5 天，地铁单程 40 分钟，每周往返约 6 小时 40 分钟。',
            isManualLocked: false,
          },
        },
        createdAt: SEED_TIMESTAMP,
        updatedAt: SEED_TIMESTAMP,
      },
      {
        id: 'cand-offer-gangwan',
        name: '港湾数科 · 业务后端开发',
        rawText:
          '在中心商务区办公，负责 Java 业务接口，也需维护报表和处理日常工单。' +
          '由组长集中带教，每两周一次代码评审，首半年共同维护已有模块。' +
          '税前月薪 18000 元，每年固定发放 12 个月工资。旺季每周约 2 天到 20:30，' +
          '每月轮值 1 次周末故障响应。每周到岗 4 天，从同一住处地铁单程约 20 分钟。',
        extractedSpecs: [
          { name: '岗位职责', value: 'Java 业务接口 / 报表维护 / 工单' },
          { name: '带教安排', value: '组长集中带教 / 每两周评审 / 前半年共同维护已有模块' },
          { name: '固定税前年薪', value: '216000 元（18000 元 × 12）' },
          { name: '工作节奏', value: '旺季每周约 2 天到 20:30 / 每月 1 次周末轮值' },
          { name: '办公与通勤', value: '中心商务区 / 每周到岗 4 天 / 单程约 20 分钟' },
        ],
        scores: {
          'role-fit': {
            dimensionId: 'role-fit',
            score: 82,
            reason: '能参与 Java 业务接口开发，报表维护和工单会占用部分开发时间。',
            isManualLocked: false,
          },
          growth: {
            dimensionId: 'growth',
            score: 77,
            reason: '每两周有一次代码评审，首半年工作以共同维护已有模块为主。',
            isManualLocked: false,
          },
          compensation: {
            dimensionId: 'compensation',
            score: 92,
            reason: '固定税前年薪为 216000 元，比另一份 Offer 高 8000 元。',
            isManualLocked: false,
          },
          workload: {
            dimensionId: 'workload',
            score: 68,
            reason: '旺季每周约有两天工作至 20:30，每月还需安排一次周末轮值。',
            isManualLocked: false,
          },
          commute: {
            dimensionId: 'commute',
            score: 94,
            reason: '每周到岗 4 天，地铁单程 20 分钟，每周往返约 2 小时 40 分钟。',
            isManualLocked: false,
          },
        },
        createdAt: SEED_TIMESTAMP,
        updatedAt: SEED_TIMESTAMP,
      },
    ],
  },
];

export const DEFAULT_TEMPLATE_ID = DEFAULT_TEMPLATES[0]!.id;

export function findTemplateById(templateId: string): DecisionTemplate | undefined {
  return DEFAULT_TEMPLATES.find((template) => template.id === templateId);
}

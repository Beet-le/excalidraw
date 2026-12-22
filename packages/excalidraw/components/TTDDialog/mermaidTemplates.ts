export type MermaidTemplateId =
  | "flowchart"
  | "sequence"
  | "class"
  | "state"
  | "er"
  | "gantt"
  | "quadrant"
  | "timeline";

export interface MermaidTemplate {
  id: MermaidTemplateId;
  code: string;
}

export const MERMAID_TEMPLATES: readonly MermaidTemplate[] = [
  {
    id: "flowchart",
    code: `flowchart TD
    A([开始]) --> B[收集需求]
    B --> C{需求是否明确}
    C -->|是| D[方案设计]
    C -->|否| B
    D --> E[开发实现]
    E --> F[测试验收]
    F --> G([发布上线])`,
  },
  {
    id: "sequence",
    code: `sequenceDiagram
    participant U as 用户
    participant A as 前端应用
    participant S as 服务端
    participant DB as 数据库
    U->>A: 提交登录请求
    A->>S: 发送账号密码
    S->>DB: 查询用户信息
    DB-->>S: 返回用户记录
    S-->>A: 返回登录令牌
    A-->>U: 登录成功`,
  },
  {
    id: "class",
    code: `classDiagram
    class User["用户"] {
        +String 用户名
        +String 邮箱
        +登录()
    }
    class Order["订单"] {
        +String 订单号
        +Date 创建时间
        +计算总价()
    }
    User "1" --> "*" Order : 下单`,
  },
  {
    id: "state",
    code: `stateDiagram-v2
    [*] --> Pending
    state "待处理" as Pending
    state "处理中" as Processing
    state "已完成" as Completed
    Pending --> Processing : 开始处理
    Processing --> Completed : 处理成功
    Processing --> Pending : 处理失败
    Completed --> [*]`,
  },
  {
    id: "er",
    code: `erDiagram
    USER ||--o{ ORDER : 下单
    ORDER ||--|{ ORDER_ITEM : 包含
    PRODUCT ||--o{ ORDER_ITEM : 关联
    USER {
        string name "姓名"
        string email "邮箱"
    }
    ORDER {
        string orderNo "订单号"
        datetime createdAt "创建时间"
    }
    PRODUCT {
        string title "名称"
        number price "价格"
    }`,
  },
  {
    id: "gantt",
    code: `gantt
    title 项目进度计划
    dateFormat YYYY-MM-DD
    section 需求阶段
    需求调研 :a1, 2026-01-05, 5d
    需求评审 :a2, after a1, 3d
    section 开发阶段
    接口开发 :b1, after a2, 7d
    前端开发 :b2, after a2, 7d
    联调测试 :b3, after b1, 4d
    section 发布阶段
    上线部署 :c1, after b3, 2d`,
  },
  {
    id: "quadrant",
    code: `quadrantChart
    title 需求优先级评估
    x-axis 低成本 --> 高成本
    y-axis 低价值 --> 高价值
    quadrant-1 重点规划
    quadrant-2 优先实施
    quadrant-3 可选优化
    quadrant-4 谨慎投入
    核心功能: [0.75, 0.85]
    体验优化: [0.25, 0.75]
    性能改造: [0.8, 0.4]
    边缘功能: [0.3, 0.25]`,
  },
  {
    id: "timeline",
    code: `timeline
    title 产品发展里程碑
    section 2024
        立项启动 : 完成需求调研
        原型设计 : 输出交互原型
    section 2025
        正式发布 : 上线核心功能
        版本迭代 : 优化使用体验
    section 2026
        生态扩展 : 开放插件能力`,
  },
];

export const DEFAULT_MERMAID_TEMPLATE = MERMAID_TEMPLATES[0].code;

/** older built-in example that may still be persisted in localStorage */
export const LEGACY_MERMAID_EXAMPLE =
  "flowchart TD\n A[Christmas] -->|Get money| B(Go shopping)\n B --> C{Let me think}\n C -->|One| D[Laptop]\n C -->|Two| E[iPhone]\n C -->|Three| F[Car]";

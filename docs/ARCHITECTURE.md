# 架构概览

## 核心循环（Runtime）
- Think: 生成下一步计划（plan）与候选动作（actions）
- Act: 通过 Tool/Provider 执行动作（受审批闸门约束）
- Observe: 收集结果、写入审计、更新状态
- Repeat: 由调度器/外部事件触发下一回合

## 关键模块
- DB（SQLite）
  - agents / runs / turns / tool_calls / approvals / budgets / skills / config
- Audit
  - 统一事件模型：INFO/WARN/ERROR + actor + correlation_id + payload
- Approval Gate
  - 任何“外部副作用”动作先入 approvals 队列
  - 支持策略：
    - auto-approve: 禁用（默认）
    - approve-required: 默认
    - deny: 超硬上限或不在白名单
- Providers（国内可落地）
  - CloudProvider: Aliyun（ECS/OSS/DNS）
  - PaymentProvider: 手动确认（微信/支付宝/对公）+ 对账入账
  - DomainProvider: 阿里云万网/腾讯DNSPod（后续）
  - MessagingProvider: 企业微信/飞书/邮箱（后续）

## 预算策略
- 软上限：超过则必须审批
- 硬上限：超过则拒绝
- 预算计费单位：CNY（可扩展）

## 自我修改（Self-mod）
- 只能生成提案（proposals/*.patch）
- 通过 CLI 审批后才会应用
- 应用流程：apply -> test -> commit -> audit

## 子代理/复制
- spawn 子代理 = 新工作目录 + 独立 agent_id + 受限权限
- 复制必须：预算充足 + 明确目的 + 人工审批

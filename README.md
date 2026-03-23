# automaton-cn (安全版/国内可落地)

目标：实现一个持续运行的自治 Agent Runtime（Think→Act→Observe→Repeat），具备 heartbeat 定时任务、skills 插件系统、SQLite 状态持久化、审计日志、以及 **“审批闸门”**（所有对外写入/花钱/扩张默认需要人工批准）。

## 安全原则（默认）
- 任何 **花钱/开云资源/改 DNS/开端口/买域名/对外发消息/复制子代理**：先进入审批队列（默认拒绝），通过后才执行。
- 最小权限：每个 Skill/Provider 必须声明能力与权限范围。
- 全量审计：每次 Think/Act/Observe、每次工具调用、每次配置变更都落盘并可追溯。

## 预算策略（来自用户设定）
- 单笔上限：软上限 ¥50，硬上限 ¥200
- 日累计：软上限 ¥200，硬上限 ¥500
- 超过软上限：必须人工审批；超过硬上限：直接拒绝。

## 目录结构
- packages/runtime: 主循环、上下文、工具调用、注入防护
- packages/heartbeat: 定时任务与守护
- packages/skills: skills 加载、清单、权限声明
- packages/providers: 云/支付/DNS/消息等 Provider 接口与实现（阿里云优先，后续可加腾讯云）
- packages/db: SQLite schema 与访问层
- packages/audit: 审计事件模型与写入
- packages/cli: 本地控制台（审批队列、状态、日志）
- proposals/: 自我修改提案（diff），审批后才会应用
- docs/: 设计文档

## 下一步（MVP）
1) 跑通 runtime + SQLite + audit
2) 加入审批队列（approve/reject）
3) heartbeat 调度器
4) skills 插件加载

> 注意：本项目不会默认启用任何“自动扩张/自动花钱/自动复制”。这些能力都必须显式开启并受审批闸门与额度限制。

import { randomUUID } from 'node:crypto';
import type { Db } from '@automaton-cn/db';
import { evaluateBudget, type BudgetPolicy } from './budget.js';

export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type ApprovalRequest = {
  title: string;
  actionType: string;
  costCny: number;
  request: unknown;
};

export type ApprovalRecord = {
  id: string;
  tsCreated: number;
  tsDecided?: number;
  status: ApprovalStatus;
  title: string;
  actionType: string;
  costCny: number;
  hardBlock: boolean;
  request: unknown;
  decision?: unknown;
};

function todayStr(ts = Date.now()): string {
  const d = new Date(ts);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getSpentToday(db: Db, ts = Date.now()): number {
  const day = todayStr(ts);
  const row = db.prepare('SELECT spent_cny FROM budgets_daily WHERE day = ?').get(day) as any;
  return row ? row.spent_cny : 0;
}

export function addSpentToday(db: Db, costCny: number, ts = Date.now()): void {
  const day = todayStr(ts);
  db.prepare(
    `INSERT INTO budgets_daily(day, spent_cny) VALUES(?, ?)
     ON CONFLICT(day) DO UPDATE SET spent_cny = spent_cny + excluded.spent_cny`
  ).run(day, costCny);
}

export function createApproval(db: Db, req: ApprovalRequest, policy: BudgetPolicy): { kind: 'allowed' } | { kind: 'queued'; approval: ApprovalRecord } | { kind: 'denied'; reason: string } {
  const spentToday = getSpentToday(db);
  const decision = evaluateBudget(policy, req.costCny, spentToday);

  if (decision.kind === 'deny') return { kind: 'denied', reason: decision.reason };

  if (decision.kind === 'allow') {
    return { kind: 'allowed' };
  }

  const approval: ApprovalRecord = {
    id: randomUUID(),
    tsCreated: Date.now(),
    status: 'PENDING',
    title: req.title,
    actionType: req.actionType,
    costCny: req.costCny,
    hardBlock: false,
    request: req.request
  };

  db.prepare(
    'INSERT INTO approvals (id, ts_created, ts_decided, status, title, action_type, cost_cny, hard_block, request_json, decision_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(
    approval.id,
    approval.tsCreated,
    null,
    approval.status,
    approval.title,
    approval.actionType,
    approval.costCny,
    approval.hardBlock ? 1 : 0,
    JSON.stringify(approval.request),
    null
  );

  return { kind: 'queued', approval };
}

export function listApprovals(db: Db, opts?: { status?: ApprovalStatus; limit?: number }): ApprovalRecord[] {
  const limit = Math.max(1, Math.min(200, opts?.limit ?? 50));
  const status = opts?.status;
  const rows = status
    ? (db.prepare('SELECT * FROM approvals WHERE status = ? ORDER BY ts_created DESC LIMIT ?').all(status, limit) as any[])
    : (db.prepare('SELECT * FROM approvals ORDER BY ts_created DESC LIMIT ?').all(limit) as any[]);

  return rows.map((r) => ({
    id: r.id,
    tsCreated: r.ts_created,
    tsDecided: r.ts_decided ?? undefined,
    status: r.status,
    title: r.title,
    actionType: r.action_type,
    costCny: r.cost_cny,
    hardBlock: !!r.hard_block,
    request: JSON.parse(r.request_json),
    decision: r.decision_json ? JSON.parse(r.decision_json) : undefined
  }));
}

export function decideApproval(db: Db, id: string, decision: { approve: boolean; note?: string }): ApprovalRecord {
  const row = db.prepare('SELECT * FROM approvals WHERE id = ?').get(id) as any;
  if (!row) throw new Error(`approval_not_found:${id}`);
  if (row.status !== 'PENDING') throw new Error(`approval_not_pending:${id}`);

  const status: ApprovalStatus = decision.approve ? 'APPROVED' : 'REJECTED';
  const ts = Date.now();
  db.prepare('UPDATE approvals SET status = ?, ts_decided = ?, decision_json = ? WHERE id = ?').run(
    status,
    ts,
    JSON.stringify(decision),
    id
  );

  const updated = db.prepare('SELECT * FROM approvals WHERE id = ?').get(id) as any;
  return {
    id: updated.id,
    tsCreated: updated.ts_created,
    tsDecided: updated.ts_decided ?? undefined,
    status: updated.status,
    title: updated.title,
    actionType: updated.action_type,
    costCny: updated.cost_cny,
    hardBlock: !!updated.hard_block,
    request: JSON.parse(updated.request_json),
    decision: updated.decision_json ? JSON.parse(updated.decision_json) : undefined
  };
}

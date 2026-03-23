import { randomUUID } from 'node:crypto';
import type { Db } from '@automaton-cn/db';

export type AuditLevel = 'INFO' | 'WARN' | 'ERROR';

export type AuditEvent = {
  id: string;
  ts: number;
  level: AuditLevel;
  actor: string;
  type: string;
  message: string;
  correlationId?: string;
  payload?: unknown;
};

export function writeAudit(db: Db, e: Omit<AuditEvent, 'id' | 'ts'> & Partial<Pick<AuditEvent, 'id' | 'ts'>>): AuditEvent {
  const ev: AuditEvent = {
    id: e.id ?? randomUUID(),
    ts: e.ts ?? Date.now(),
    level: e.level,
    actor: e.actor,
    type: e.type,
    message: e.message,
    correlationId: e.correlationId,
    payload: e.payload
  };

  const stmt = db.prepare(
    'INSERT INTO audit_events (id, ts, level, actor, type, message, correlation_id, payload_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  );
  stmt.run(
    ev.id,
    ev.ts,
    ev.level,
    ev.actor,
    ev.type,
    ev.message,
    ev.correlationId ?? null,
    ev.payload === undefined ? null : JSON.stringify(ev.payload)
  );

  return ev;
}

export function listAudit(db: Db, opts?: { limit?: number }): AuditEvent[] {
  const limit = Math.max(1, Math.min(500, opts?.limit ?? 100));
  const rows = db
    .prepare('SELECT id, ts, level, actor, type, message, correlation_id, payload_json FROM audit_events ORDER BY ts DESC LIMIT ?')
    .all(limit) as any[];

  return rows.map((r) => ({
    id: r.id,
    ts: r.ts,
    level: r.level,
    actor: r.actor,
    type: r.type,
    message: r.message,
    correlationId: r.correlation_id ?? undefined,
    payload: r.payload_json ? JSON.parse(r.payload_json) : undefined
  }));
}

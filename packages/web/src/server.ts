import express from 'express';
import cors from 'cors';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

import { openDb, migrate } from '@automaton-cn/db';
import { listAudit, writeAudit } from '@automaton-cn/audit';
import { addSpentToday, createApproval, decideApproval, listApprovals } from '@automaton-cn/runtime';
import { loadEnv } from './config.js';

const env = loadEnv();

mkdirSync(dirname(env.AUTOMATON_DB_PATH), { recursive: true });
const db = openDb({ path: env.AUTOMATON_DB_PATH });
migrate(db);

writeAudit(db, { actor: 'web', level: 'INFO', type: 'web_start', message: 'web console starting', payload: { port: env.AUTOMATON_PORT } });

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/budget/today', (_req, res) => {
  const day = new Date().toISOString().slice(0, 10);
  const row = db.prepare('SELECT day, spent_cny FROM budgets_daily WHERE day = ?').get(day) as any;
  const spentCny = row ? Number(row.spent_cny) : 0;
  // 当前策略常量（与 debug policy 对齐）
  const softCny = 20000;
  const hardCny = 50000;
  res.json({ budget: { day, spentCny, softCny, hardCny } });
});

app.get('/api/audit', (req, res) => {
  const limit = req.query.limit ? Number(req.query.limit) : 100;
  res.json({ events: listAudit(db, { limit }) });
});

app.get('/api/approvals', (req, res) => {
  const status = typeof req.query.status === 'string' ? (req.query.status as any) : undefined;
  const limit = req.query.limit ? Number(req.query.limit) : 50;
  res.json({ approvals: listApprovals(db, { status, limit }) });
});

app.post('/api/approvals/:id/decide', (req, res) => {
  const id = req.params.id;
  const approve = !!req.body?.approve;
  const note = typeof req.body?.note === 'string' ? req.body.note : undefined;
  try {
    const updated = decideApproval(db, id, { approve, note });

    if (updated.status === 'APPROVED') {
      // 计入当日预算
      addSpentToday(db, updated.costCny);
    }

    writeAudit(db, {
      actor: 'web',
      level: 'INFO',
      type: 'approval_decide',
      message: approve ? 'approved' : 'rejected',
      payload: { id, note, costCny: updated.costCny }
    });

    res.json({ approval: updated });
  } catch (e: any) {
    res.status(400).json({ error: String(e?.message ?? e) });
  }
});

// Debug endpoint: create a pending approval record to validate the full approval loop in UI.
app.post('/api/debug/create-approval', (req, res) => {
  if (!env.AUTOMATON_DEBUG) {
    res.status(404).json({ error: 'debug_disabled' });
    return;
  }
  const body = req.body ?? {};
  const title = typeof body.title === 'string' ? body.title : '测试：审批';
  const actionType = typeof body.actionType === 'string' ? body.actionType : 'debug.action';
  const costCny = Number.isFinite(body.costCny) ? Number(body.costCny) : 6000; // 分
  const request = body.request ?? { note: 'debug' };

  const policy = {
    perTxSoftCny: 5000,
    perTxHardCny: 20000,
    perDaySoftCny: 20000,
    perDayHardCny: 50000
  };

  const r = createApproval(
    db,
    {
      title,
      actionType,
      costCny,
      request
    },
    policy
  );

  writeAudit(db, {
    actor: 'web',
    level: 'INFO',
    type: 'debug_create_approval',
    message: 'debug approval created',
    payload: { result: r, title, actionType, costCny }
  });

  res.json({ result: r });
});

import { fileURLToPath } from 'node:url';
import { join, dirname as pathDirname } from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = pathDirname(__filename);

app.get('/', async (_req, res) => {
  const p = join(__dirname, 'ui', 'index.html');
  // 临时诊断：如果仍 NotFound，把这行 log 发我
  // eslint-disable-next-line no-console
  console.log('sendFile:', p);

  // On some setups express/send can mis-handle absolute Windows paths; fallback to manual read.
  res.sendFile(p, async (err) => {
    if (!err) return;
    // eslint-disable-next-line no-console
    console.error('sendFile error:', err);
    try {
      const { readFileSync } = await import('node:fs');
      const html = readFileSync(p, 'utf8');
      res.status(200).type('html').send(html);
    } catch {
      res.status((err as any).statusCode || 500).type('text').send(String(err));
    }
  });
});

app.listen(env.AUTOMATON_PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`automaton-cn web console: http://127.0.0.1:${env.AUTOMATON_PORT}`);
});

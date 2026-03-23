export type BudgetPolicy = {
  perTxSoftCny: number;
  perTxHardCny: number;
  perDaySoftCny: number;
  perDayHardCny: number;
};

export type BudgetDecision =
  | { kind: 'allow' }
  | { kind: 'needs_approval'; reason: string }
  | { kind: 'deny'; reason: string };

export function evaluateBudget(policy: BudgetPolicy, costCny: number, spentTodayCny: number): BudgetDecision {
  if (costCny < 0) return { kind: 'deny', reason: 'negative_cost' };

  if (costCny > policy.perTxHardCny) {
    return { kind: 'deny', reason: `per_tx_hard_exceeded(${costCny} > ${policy.perTxHardCny})` };
  }

  const nextSpent = spentTodayCny + costCny;
  if (nextSpent > policy.perDayHardCny) {
    return { kind: 'deny', reason: `per_day_hard_exceeded(${nextSpent} > ${policy.perDayHardCny})` };
  }

  if (costCny > policy.perTxSoftCny) {
    return { kind: 'needs_approval', reason: `per_tx_soft_exceeded(${costCny} > ${policy.perTxSoftCny})` };
  }

  if (nextSpent > policy.perDaySoftCny) {
    return { kind: 'needs_approval', reason: `per_day_soft_exceeded(${nextSpent} > ${policy.perDaySoftCny})` };
  }

  return { kind: 'allow' };
}

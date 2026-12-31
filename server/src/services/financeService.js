/**
 * Convert a rupee amount (number or numeric string) into integer paise.
 * Throws if invalid or <= 0 when requirePositive is true.
 */
export function rupeesToPaise(amount, { requirePositive = true } = {}) {
  const num = typeof amount === 'string' ? Number(amount.replace(/,/g, '').trim()) : Number(amount);
  if (!Number.isFinite(num)) {
    throw new Error('Invalid monetary amount.');
  }
  const paise = Math.round(num * 100);
  if (requirePositive && paise <= 0) {
    throw new Error('Amount must be greater than zero.');
  }
  if (!requirePositive && paise < 0) {
    throw new Error('Amount cannot be negative.');
  }
  return paise;
}

export function paiseToRupees(paise) {
  return Number((Number(paise || 0) / 100).toFixed(2));
}

/**
 * Pure calculation of financial summary from funds and transactions.
 * All amounts are integer paise.
 *
 * Business rules:
 * - Only 'completed' transactions count toward outflows. Pending, failed, and cancelled do not deduct money.
 * - Investment outflows (category === 'Investment') are counted ONCE in totalOutflowsPaise
 *   and also broken out in totalInvestmentsPaise for analytics.
 * - Remaining Balance = Total Funds - Total Outflows (Expenses + Investment Outflows counted once).
 */
export function computeFinancialSummary(funds = [], transactions = []) {
  const totalFundsPaise = funds.reduce((sum, f) => sum + (Number.isInteger(f.amountPaise) ? f.amountPaise : 0), 0);

  let totalOutflowsPaise = 0;
  let totalInvestmentsPaise = 0;
  let totalNonInvestmentExpensesPaise = 0;
  let completedCount = 0;

  const categoryTotalsPaise = {};

  for (const tx of transactions) {
    if (tx.status && tx.status !== 'completed') {
      continue;
    }
    const amt = Number.isInteger(tx.amountPaise) ? tx.amountPaise : 0;
    totalOutflowsPaise += amt;
    completedCount += 1;

    if (tx.category === 'Investment') {
      totalInvestmentsPaise += amt;
    } else {
      totalNonInvestmentExpensesPaise += amt;
    }

    const cat = tx.category || 'Other';
    categoryTotalsPaise[cat] = (categoryTotalsPaise[cat] || 0) + amt;
  }

  const remainingBalancePaise = totalFundsPaise - totalOutflowsPaise;
  const utilizationPercent =
    totalFundsPaise > 0
      ? Number(((totalOutflowsPaise / totalFundsPaise) * 100).toFixed(2))
      : totalOutflowsPaise > 0
        ? 100
        : 0;

  return {
    totalFundsPaise,
    totalOutflowsPaise,
    totalNonInvestmentExpensesPaise,
    totalInvestmentsPaise,
    remainingBalancePaise,
    utilizationPercent,
    totalTransactionsCount: transactions.length,
    completedTransactionsCount: completedCount,
    totalFundsCount: funds.length,
    categoryTotalsPaise,
  };
}

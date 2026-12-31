import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  rupeesToPaise,
  paiseToRupees,
  computeFinancialSummary,
} from '../src/services/financeService.js';

describe('Balance and Paise Calculation Tests', () => {
  it('converts rupees to integer paise without floating point drift', () => {
    assert.equal(rupeesToPaise('19.99'), 1999);
    assert.equal(rupeesToPaise(0.1 + 0.2), 30);
    assert.equal(rupeesToPaise('1,25,000.50'), 12500050);
    assert.equal(paiseToRupees(1999), 19.99);
  });

  it('throws on zero, negative, or non-numeric amounts', () => {
    assert.throws(() => rupeesToPaise(0));
    assert.throws(() => rupeesToPaise(-100));
    assert.throws(() => rupeesToPaise('abc'));
  });

  it('counts investment outflows only once in remaining balance', () => {
    const funds = [
      { amountPaise: 10000000 }, // ₹1,00,000
    ];
    const transactions = [
      { amountPaise: 2500000, category: 'Investment', status: 'completed' }, // ₹25,000
      { amountPaise: 1500000, category: 'Food', status: 'completed' },       // ₹15,000
      { amountPaise: 500000, category: 'Personal', status: 'completed' },    // ₹5,000
    ];

    const summary = computeFinancialSummary(funds, transactions);

    assert.equal(summary.totalFundsPaise, 10000000);
    assert.equal(summary.totalInvestmentsPaise, 2500000);
    assert.equal(summary.totalNonInvestmentExpensesPaise, 2000000);
    assert.equal(summary.totalOutflowsPaise, 4500000); // 25k + 15k + 5k = 45k
    assert.equal(summary.remainingBalancePaise, 5500000); // 100k - 45k = 55k
    assert.equal(summary.utilizationPercent, 45);
  });

  it('does not deduct pending, failed, or cancelled transactions from balance', () => {
    const funds = [{ amountPaise: 500000 }]; // ₹5,000
    const transactions = [
      { amountPaise: 100000, category: 'Food', status: 'completed' }, // ₹1,000
      { amountPaise: 200000, category: 'Shopping', status: 'pending' },
      { amountPaise: 150000, category: 'Fuel', status: 'failed' },
      { amountPaise: 50000, category: 'Personal', status: 'cancelled' },
    ];

    const summary = computeFinancialSummary(funds, transactions);

    assert.equal(summary.totalOutflowsPaise, 100000);
    assert.equal(summary.remainingBalancePaise, 400000);
    assert.equal(summary.completedTransactionsCount, 1);
    assert.equal(summary.totalTransactionsCount, 4);
  });
});

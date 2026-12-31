import Fund from '../models/Fund.js';
import Transaction from '../models/Transaction.js';
import { computeFinancialSummary } from '../services/financeService.js';

export async function getDashboardSummary(req, res, next) {
  try {
    const [funds, transactions] = await Promise.all([
      Fund.find({ userId: req.user._id }).sort({ date: -1 }).lean(),
      Transaction.find({ userId: req.user._id }).sort({ date: -1 }).lean(),
    ]);

    const summary = computeFinancialSummary(funds, transactions);

    // Build monthly spending overview (last 6 months)
    const monthlyMap = new Map();
    const now = new Date();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      monthlyMap.set(key, { key, month: label, fundsPaise: 0, spentPaise: 0, investmentsPaise: 0 });
    }

    for (const f of funds) {
      const d = new Date(f.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (monthlyMap.has(key)) {
        monthlyMap.get(key).fundsPaise += f.amountPaise;
      }
    }

    for (const t of transactions) {
      if (t.status !== 'completed') continue;
      const d = new Date(t.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (monthlyMap.has(key)) {
        monthlyMap.get(key).spentPaise += t.amountPaise;
        if (t.category === 'Investment') {
          monthlyMap.get(key).investmentsPaise += t.amountPaise;
        }
      }
    }

    const categoryBreakdown = Object.entries(summary.categoryTotalsPaise).map(([category, amountPaise]) => ({
      category,
      amountPaise,
    }));

    res.json({
      summary,
      monthlyOverview: Array.from(monthlyMap.values()),
      categoryBreakdown,
      recentTransactions: transactions.slice(0, 6),
      recentFunds: funds.slice(0, 4),
    });
  } catch (err) {
    next(err);
  }
}

export async function getAnalyticsReport(req, res, next) {
  try {
    const { startDate, endDate, category, paymentMethod } = req.query;

    const txQuery = { userId: req.user._id, status: 'completed' };
    const fundQuery = { userId: req.user._id };

    if (category && category !== 'all') txQuery.category = category;
    if (paymentMethod && paymentMethod !== 'all') {
      txQuery.paymentMethod = paymentMethod;
      fundQuery.paymentMethod = paymentMethod;
    }

    if (startDate || endDate) {
      const dateRange = {};
      if (startDate) dateRange.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        dateRange.$lte = end;
      }
      txQuery.date = dateRange;
      fundQuery.date = dateRange;
    }

    const [funds, transactions] = await Promise.all([
      Fund.find(fundQuery).sort({ date: 1 }).lean(),
      Transaction.find(txQuery).sort({ date: 1 }).lean(),
    ]);

    const summary = computeFinancialSummary(funds, transactions);

    // Daily spending series
    const dailyMap = new Map();
    for (const t of transactions) {
      const d = new Date(t.date);
      const dayKey = d.toISOString().slice(0, 10);
      if (!dailyMap.has(dayKey)) {
        dailyMap.set(dayKey, { date: dayKey, spentPaise: 0, investmentsPaise: 0 });
      }
      const entry = dailyMap.get(dayKey);
      entry.spentPaise += t.amountPaise;
      if (t.category === 'Investment') entry.investmentsPaise += t.amountPaise;
    }

    // Monthly funds vs expenses + running remaining balance
    const monthlyMap = new Map();
    for (const f of funds) {
      const d = new Date(f.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!monthlyMap.has(key)) {
        monthlyMap.set(key, { month: key, fundsPaise: 0, expensesPaise: 0, investmentsPaise: 0 });
      }
      monthlyMap.get(key).fundsPaise += f.amountPaise;
    }
    for (const t of transactions) {
      const d = new Date(t.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!monthlyMap.has(key)) {
        monthlyMap.set(key, { month: key, fundsPaise: 0, expensesPaise: 0, investmentsPaise: 0 });
      }
      monthlyMap.get(key).expensesPaise += t.amountPaise;
      if (t.category === 'Investment') {
        monthlyMap.get(key).investmentsPaise += t.amountPaise;
      }
    }

    const monthlySeries = Array.from(monthlyMap.values()).sort((a, b) => a.month.localeCompare(b.month));
    let runningBalance = 0;
    const balanceTrend = monthlySeries.map((m) => {
      runningBalance += m.fundsPaise - m.expensesPaise;
      return {
        month: m.month,
        fundsPaise: m.fundsPaise,
        expensesPaise: m.expensesPaise,
        investmentsPaise: m.investmentsPaise,
        remainingBalancePaise: runningBalance,
      };
    });

    // Spending by recipient (top 10)
    const recipientMap = new Map();
    for (const t of transactions) {
      recipientMap.set(t.recipient, (recipientMap.get(t.recipient) || 0) + t.amountPaise);
    }
    const topRecipients = Array.from(recipientMap.entries())
      .map(([recipient, amountPaise]) => ({ recipient, amountPaise }))
      .sort((a, b) => b.amountPaise - a.amountPaise)
      .slice(0, 10);

    const categoryBreakdown = Object.entries(summary.categoryTotalsPaise).map(([cat, amountPaise]) => ({
      category: cat,
      amountPaise,
    }));

    res.json({
      summary,
      dailySpending: Array.from(dailyMap.values()),
      monthlySeries: balanceTrend,
      categoryBreakdown,
      topRecipients,
    });
  } catch (err) {
    next(err);
  }
}

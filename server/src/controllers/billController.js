import crypto from 'crypto';
import Bill from '../models/Bill.js';
import Fund from '../models/Fund.js';
import Transaction from '../models/Transaction.js';
import { computeFinancialSummary } from '../services/financeService.js';

function generateBillNumber() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `SL-${y}${m}${d}-${suffix}`;
}

export async function listBills(req, res, next) {
  try {
    const bills = await Bill.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ bills });
  } catch (err) {
    next(err);
  }
}

export async function getBillById(req, res, next) {
  try {
    const bill = await Bill.findOne({ _id: req.params.id, userId: req.user._id }).lean();
    if (!bill) {
      return res.status(404).json({ message: 'Bill not found.' });
    }
    res.json({ bill });
  } catch (err) {
    next(err);
  }
}

export async function generateBill(req, res, next) {
  try {
    const {
      title,
      customerOrBusinessName,
      filterType = 'all',
      startDate,
      endDate,
      category,
      selectedTransactionIds = [],
      notes = '',
    } = req.body;

    if (!title || !customerOrBusinessName) {
      return res.status(400).json({ message: 'Bill title and customer/business name are required.' });
    }

    const txQuery = { userId: req.user._id, status: 'completed' };

    if (filterType === 'date_range') {
      if (startDate || endDate) {
        txQuery.date = {};
        if (startDate) txQuery.date.$gte = new Date(startDate);
        if (endDate) {
          const end = new Date(endDate);
          end.setHours(23, 59, 59, 999);
          txQuery.date.$lte = end;
        }
      }
    } else if (filterType === 'category' && category && category !== 'all') {
      txQuery.category = category;
    } else if (filterType === 'selected') {
      if (!Array.isArray(selectedTransactionIds) || selectedTransactionIds.length === 0) {
        return res.status(400).json({ message: 'Select at least one transaction to generate this bill.' });
      }
      txQuery._id = { $in: selectedTransactionIds };
    }

    const [funds, filteredTransactions, allTransactions] = await Promise.all([
      Fund.find({ userId: req.user._id }).lean(),
      Transaction.find(txQuery).sort({ date: -1 }).lean(),
      Transaction.find({ userId: req.user._id }).lean(),
    ]);

    const overallSummary = computeFinancialSummary(funds, allTransactions);
    const totalExpenditurePaise = filteredTransactions.reduce((sum, t) => sum + t.amountPaise, 0);

    const items = filteredTransactions.map((t) => ({
      transactionRef: t._id,
      recipient: t.recipient,
      date: t.date,
      category: t.category,
      paymentMethod: t.paymentMethod,
      amountPaise: t.amountPaise,
      transactionId: t.transactionId || '',
    }));

    const bill = await Bill.create({
      userId: req.user._id,
      billNumber: generateBillNumber(),
      title: title.trim(),
      customerOrBusinessName: customerOrBusinessName.trim(),
      filterType,
      filterMeta: {
        ...(startDate && { startDate: new Date(startDate) }),
        ...(endDate && { endDate: new Date(endDate) }),
        ...(category && { category }),
      },
      totalFundsPaise: overallSummary.totalFundsPaise,
      totalExpenditurePaise,
      remainingBalancePaise: overallSummary.remainingBalancePaise,
      items,
      notes: notes.trim(),
    });

    res.status(201).json({ bill });
  } catch (err) {
    next(err);
  }
}

export async function deleteBill(req, res, next) {
  try {
    const deleted = await Bill.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!deleted) {
      return res.status(404).json({ message: 'Bill not found.' });
    }
    res.json({ message: 'Bill deleted successfully.' });
  } catch (err) {
    next(err);
  }
}

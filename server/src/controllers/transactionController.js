import path from 'path';
import Transaction from '../models/Transaction.js';
import { rupeesToPaise } from '../services/financeService.js';
import { checkUserDuplicate } from '../services/duplicateService.js';
import { removeFileSafe } from '../middleware/upload.js';

export async function listTransactions(req, res, next) {
  try {
    const { search, category, paymentMethod, status, startDate, endDate } = req.query;
    const query = { userId: req.user._id };

    if (category && category !== 'all') query.category = category;
    if (paymentMethod && paymentMethod !== 'all') query.paymentMethod = paymentMethod;
    if (status && status !== 'all') query.status = status;

    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.date.$lte = end;
      }
    }

    if (search) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [
        { recipient: regex },
        { description: regex },
        { transactionId: regex },
        { category: regex },
      ];
    }

    const transactions = await Transaction.find(query).sort({ date: -1, createdAt: -1 }).lean();
    res.json({ transactions });
  } catch (err) {
    next(err);
  }
}

export async function createTransaction(req, res, next) {
  try {
    const {
      recipient,
      amount,
      date,
      category,
      paymentMethod,
      transactionId,
      description,
      status,
    } = req.body;

    if (!recipient || !amount || !date || !category) {
      if (req.file) removeFileSafe(req.file.path);
      return res.status(400).json({ message: 'Recipient, amount, date, and category are required.' });
    }

    const amountPaise = rupeesToPaise(amount);
    const parsedDate = new Date(date);
    if (Number.isNaN(parsedDate.getTime())) {
      if (req.file) removeFileSafe(req.file.path);
      return res.status(400).json({ message: 'Invalid transaction date.' });
    }

    const dup = await checkUserDuplicate(req.user._id, {
      transactionId,
      recipient,
      amountPaise,
      date: parsedDate,
    });

    if (dup.isDuplicate && req.body.allowDuplicate !== 'true') {
      if (req.file) removeFileSafe(req.file.path);
      return res.status(409).json({
        message: `Duplicate transaction detected: ${dup.reason}`,
        duplicate: dup,
      });
    }

    const screenshotUrl = req.file ? `/uploads/${path.basename(req.file.path)}` : '';

    const transaction = await Transaction.create({
      userId: req.user._id,
      recipient: recipient.trim(),
      amountPaise,
      date: parsedDate,
      category,
      paymentMethod: paymentMethod || 'UPI',
      transactionId: transactionId ? transactionId.trim() : '',
      description: description ? description.trim() : '',
      screenshotUrl,
      status: status || 'completed',
      origin: 'manual',
    });

    res.status(201).json({ transaction });
  } catch (err) {
    if (req.file) removeFileSafe(req.file.path);
    next(err);
  }
}

export async function updateTransaction(req, res, next) {
  try {
    const existing = await Transaction.findOne({ _id: req.params.id, userId: req.user._id });
    if (!existing) {
      if (req.file) removeFileSafe(req.file.path);
      return res.status(404).json({ message: 'Transaction not found.' });
    }

    const {
      recipient,
      amount,
      date,
      category,
      paymentMethod,
      transactionId,
      description,
      status,
    } = req.body;

    if (recipient !== undefined) existing.recipient = recipient.trim();
    if (amount !== undefined) existing.amountPaise = rupeesToPaise(amount);
    if (date !== undefined) {
      const d = new Date(date);
      if (Number.isNaN(d.getTime())) {
        if (req.file) removeFileSafe(req.file.path);
        return res.status(400).json({ message: 'Invalid date.' });
      }
      existing.date = d;
    }
    if (category !== undefined) existing.category = category;
    if (paymentMethod !== undefined) existing.paymentMethod = paymentMethod;
    if (transactionId !== undefined) existing.transactionId = transactionId.trim();
    if (description !== undefined) existing.description = description.trim();
    if (status !== undefined) existing.status = status;

    if (req.file) {
      existing.screenshotUrl = `/uploads/${path.basename(req.file.path)}`;
    }

    await existing.save();
    res.json({ transaction: existing });
  } catch (err) {
    if (req.file) removeFileSafe(req.file.path);
    next(err);
  }
}

export async function deleteTransaction(req, res, next) {
  try {
    const deleted = await Transaction.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!deleted) {
      return res.status(404).json({ message: 'Transaction not found.' });
    }
    res.json({ message: 'Transaction deleted successfully.' });
  } catch (err) {
    next(err);
  }
}

import Fund from '../models/Fund.js';
import { rupeesToPaise } from '../services/financeService.js';
import { checkUserDuplicate } from '../services/duplicateService.js';

export async function listFunds(req, res, next) {
  try {
    const { search, paymentMethod, startDate, endDate } = req.query;
    const query = { userId: req.user._id };

    if (paymentMethod && paymentMethod !== 'all') {
      query.paymentMethod = paymentMethod;
    }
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
        { source: regex },
        { receivedFrom: regex },
        { description: regex },
        { transactionId: regex },
      ];
    }

    const funds = await Fund.find(query).sort({ date: -1, createdAt: -1 }).lean();
    res.json({ funds });
  } catch (err) {
    next(err);
  }
}

export async function createFund(req, res, next) {
  try {
    const { amount, source, date, receivedFrom, paymentMethod, description, transactionId } = req.body;
    if (!amount || !source || !date || !receivedFrom) {
      return res.status(400).json({ message: 'Amount, source, date, and receivedFrom are required.' });
    }

    const amountPaise = rupeesToPaise(amount);
    const parsedDate = new Date(date);
    if (Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({ message: 'Invalid date provided.' });
    }

    if (transactionId) {
      const dup = await checkUserDuplicate(req.user._id, {
        transactionId,
        receivedFrom,
        amountPaise,
        date: parsedDate,
      });
      if (dup.isDuplicate) {
        return res.status(409).json({ message: `Duplicate entry detected: ${dup.reason}` });
      }
    }

    const fund = await Fund.create({
      userId: req.user._id,
      amountPaise,
      source: source.trim(),
      date: parsedDate,
      receivedFrom: receivedFrom.trim(),
      paymentMethod: paymentMethod || 'UPI',
      description: description ? description.trim() : '',
      transactionId: transactionId ? transactionId.trim() : '',
      origin: 'manual',
    });

    res.status(201).json({ fund });
  } catch (err) {
    next(err);
  }
}

export async function updateFund(req, res, next) {
  try {
    const existing = await Fund.findOne({ _id: req.params.id, userId: req.user._id });
    if (!existing) {
      return res.status(404).json({ message: 'Fund record not found.' });
    }

    const { amount, source, date, receivedFrom, paymentMethod, description, transactionId } = req.body;
    if (amount !== undefined) existing.amountPaise = rupeesToPaise(amount);
    if (source !== undefined) existing.source = source.trim();
    if (date !== undefined) {
      const d = new Date(date);
      if (Number.isNaN(d.getTime())) return res.status(400).json({ message: 'Invalid date.' });
      existing.date = d;
    }
    if (receivedFrom !== undefined) existing.receivedFrom = receivedFrom.trim();
    if (paymentMethod !== undefined) existing.paymentMethod = paymentMethod;
    if (description !== undefined) existing.description = description.trim();
    if (transactionId !== undefined) existing.transactionId = transactionId.trim();

    await existing.save();
    res.json({ fund: existing });
  } catch (err) {
    next(err);
  }
}

export async function deleteFund(req, res, next) {
  try {
    const deleted = await Fund.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!deleted) {
      return res.status(404).json({ message: 'Fund record not found.' });
    }
    res.json({ message: 'Fund entry deleted successfully.' });
  } catch (err) {
    next(err);
  }
}

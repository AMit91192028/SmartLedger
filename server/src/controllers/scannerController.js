import path from 'path';
import Transaction from '../models/Transaction.js';
import Fund from '../models/Fund.js';
import { extractWithGemini, extractWithTesseract } from '../services/ocrService.js';
import { rupeesToPaise } from '../services/financeService.js';
import { findDuplicateMatch } from '../services/duplicateService.js';
import { removeFileSafe } from '../middleware/upload.js';

export async function scanScreenshots(req, res, next) {
  const files = req.files || [];
  const keepScreenshots = req.body.keepScreenshots === 'true';
  const engine = req.body.engine === 'tesseract' ? 'tesseract' : 'gemini';

  if (files.length === 0) {
    return res.status(400).json({ message: 'Please upload at least one UPI screenshot.' });
  }

  try {
    const [existingTx, existingFunds] = await Promise.all([
      Transaction.find({ userId: req.user._id })
        .select('_id transactionId recipient amountPaise date')
        .lean(),
      Fund.find({ userId: req.user._id })
        .select('_id transactionId receivedFrom amountPaise date')
        .lean(),
    ]);
    const existingRecords = [...existingTx, ...existingFunds];

    const results = [];

    for (const file of files) {
      let extraction;
      try {
        if (engine === 'gemini') {
          extraction = await extractWithGemini(file.path, file.mimetype);
        } else {
          extraction = await extractWithTesseract(file.path);
        }
      } catch (err) {
        if (engine === 'gemini') {
          // Fallback to local Tesseract OCR if Gemini fails or key is missing
          try {
            extraction = await extractWithTesseract(file.path);
            extraction.fallbackReason = err.message;
          } catch (fallbackErr) {
            extraction = {
              engine: 'failed',
              error: fallbackErr.message,
              transactions: [],
            };
          }
        } else {
          extraction = {
            engine: 'failed',
            error: err.message,
            transactions: [],
          };
        }
      }

      const screenshotUrl = keepScreenshots ? `/uploads/${path.basename(file.path)}` : '';
      if (!keepScreenshots) {
        removeFileSafe(file.path);
      }

      const enrichedTransactions = (extraction.transactions || []).map((item, idx) => {
        let duplicate = { isDuplicate: false, reason: null, matchedId: null };
        if (item.amount && item.dateTime && item.recipient) {
          try {
            const amountPaise = rupeesToPaise(item.amount);
            duplicate = findDuplicateMatch(
              {
                transactionId: item.transactionId,
                recipient: item.recipient,
                amountPaise,
                date: new Date(item.dateTime),
              },
              existingRecords
            );
          } catch {
            // Invalid amount for duplicate check; leave as non-duplicate for manual review
          }
        }

        return {
          tempId: `${file.filename}-${idx}`,
          ...item,
          screenshotUrl,
          duplicate,
        };
      });

      results.push({
        fileName: file.originalname,
        engine: extraction.engine,
        fallbackReason: extraction.fallbackReason || null,
        error: extraction.error || null,
        transactions: enrichedTransactions,
      });
    }

    res.json({
      scannedFiles: results.length,
      results,
    });
  } catch (err) {
    if (!keepScreenshots) {
      files.forEach((f) => removeFileSafe(f.path));
    }
    next(err);
  }
}

export async function confirmScannedTransactions(req, res, next) {
  try {
    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'No transactions provided to save.' });
    }

    const [existingTx, existingFunds] = await Promise.all([
      Transaction.find({ userId: req.user._id })
        .select('_id transactionId recipient amountPaise date')
        .lean(),
      Fund.find({ userId: req.user._id })
        .select('_id transactionId receivedFrom amountPaise date')
        .lean(),
    ]);
    const existingRecords = [...existingTx, ...existingFunds];

    const savedTransactions = [];
    const savedFunds = [];
    const skipped = [];

    for (const item of items) {
      if (!item.recipient || !item.amount || !item.dateTime || !item.type) {
        skipped.push({
          recipient: item.recipient || 'Unknown',
          reason: 'Missing required fields (recipient, amount, date, or type)',
        });
        continue;
      }

      const parsedDate = new Date(item.dateTime);
      if (Number.isNaN(parsedDate.getTime())) {
        skipped.push({ recipient: item.recipient, reason: 'Invalid date' });
        continue;
      }

      let amountPaise;
      try {
        amountPaise = rupeesToPaise(item.amount);
      } catch {
        skipped.push({ recipient: item.recipient, reason: 'Invalid amount' });
        continue;
      }

      const dup = findDuplicateMatch(
        {
          transactionId: item.transactionId,
          recipient: item.recipient,
          amountPaise,
          date: parsedDate,
        },
        existingRecords
      );

      if (dup.isDuplicate && !item.forceSave) {
        skipped.push({ recipient: item.recipient, reason: `Duplicate: ${dup.reason}` });
        continue;
      }

      const status = item.status || 'completed';

      if (item.type === 'received') {
        if (status !== 'completed') {
          skipped.push({
            recipient: item.recipient,
            reason: `Incoming payment with status "${status}" was not added to funds`,
          });
          continue;
        }

        const fund = await Fund.create({
          userId: req.user._id,
          amountPaise,
          source: item.appName ? `UPI Received (${item.appName})` : 'UPI Received',
          date: parsedDate,
          receivedFrom: item.recipient.trim(),
          paymentMethod: 'UPI',
          description: item.description || `Imported via AI UPI Scanner`,
          transactionId: item.transactionId ? item.transactionId.trim() : '',
          origin: 'ai_scanner',
          upiApp: item.appName || '',
        });
        savedFunds.push(fund);
        existingRecords.push({
          _id: fund._id,
          transactionId: fund.transactionId,
          receivedFrom: fund.receivedFrom,
          amountPaise: fund.amountPaise,
          date: fund.date,
        });
      } else {
        // Outgoing payment ('sent'): pending/failed/cancelled are NOT deducted from balance
        // because computeFinancialSummary excludes non-completed transactions.
        const tx = await Transaction.create({
          userId: req.user._id,
          recipient: item.recipient.trim(),
          amountPaise,
          date: parsedDate,
          category: item.category || 'Personal',
          paymentMethod: 'UPI',
          transactionId: item.transactionId ? item.transactionId.trim() : '',
          description: item.description || `Imported via AI UPI Scanner`,
          screenshotUrl: item.screenshotUrl || '',
          status,
          origin: 'ai_scanner',
          upiApp: item.appName || '',
        });
        savedTransactions.push(tx);
        existingRecords.push({
          _id: tx._id,
          transactionId: tx.transactionId,
          recipient: tx.recipient,
          amountPaise: tx.amountPaise,
          date: tx.date,
        });
      }
    }

    res.status(201).json({
      savedTransactionsCount: savedTransactions.length,
      savedFundsCount: savedFunds.length,
      skippedCount: skipped.length,
      savedTransactions,
      savedFunds,
      skipped,
    });
  } catch (err) {
    next(err);
  }
}

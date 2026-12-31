import Transaction from '../models/Transaction.js';
import Fund from '../models/Fund.js';

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

function isSameCalendarDay(dateA, dateB) {
  const a = new Date(dateA);
  const b = new Date(dateB);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return false;
  return (
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate()
  );
}

/**
 * Pure duplicate detection against a list of existing records.
 * Checks:
 * 1) Exact non-empty transactionId match (case-insensitive)
 * 2) Matching amountPaise + same calendar day + normalized recipient/receivedFrom match
 */
export function findDuplicateMatch(candidate, existingRecords = []) {
  const candTxId = normalizeText(candidate.transactionId);
  const candRecipient = normalizeText(candidate.recipient || candidate.receivedFrom);
  const candAmountPaise = candidate.amountPaise;

  for (const record of existingRecords) {
    const recTxId = normalizeText(record.transactionId);
    if (candTxId && recTxId && candTxId === recTxId) {
      return {
        isDuplicate: true,
        reason: `Matching transaction ID (${record.transactionId})`,
        matchedId: record._id ? String(record._id) : null,
      };
    }

    const recRecipient = normalizeText(record.recipient || record.receivedFrom);
    if (
      Number.isInteger(candAmountPaise) &&
      record.amountPaise === candAmountPaise &&
      candRecipient &&
      recRecipient &&
      (candRecipient === recRecipient ||
        candRecipient.includes(recRecipient) ||
        recRecipient.includes(candRecipient)) &&
      isSameCalendarDay(candidate.date, record.date)
    ) {
      return {
        isDuplicate: true,
        reason: 'Matching amount, recipient, and transaction date',
        matchedId: record._id ? String(record._id) : null,
      };
    }
  }

  return { isDuplicate: false, reason: null, matchedId: null };
}

/**
 * Check duplicate against MongoDB for a given user.
 */
export async function checkUserDuplicate(userId, candidate, excludeId = null) {
  const [transactions, funds] = await Promise.all([
    Transaction.find({ userId }).select('_id transactionId recipient amountPaise date').lean(),
    Fund.find({ userId }).select('_id transactionId receivedFrom amountPaise date').lean(),
  ]);

  const combined = [...transactions, ...funds].filter(
    (item) => !excludeId || String(item._id) !== String(excludeId)
  );

  return findDuplicateMatch(candidate, combined);
}

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { findDuplicateMatch } from '../src/services/duplicateService.js';

describe('Duplicate Transaction Detection Tests', () => {
  const existing = [
    {
      _id: 'tx1',
      transactionId: 'UTR412345678901',
      recipient: 'Swiggy Instamart',
      amountPaise: 45900,
      date: new Date('2026-02-15T10:30:00Z'),
    },
    {
      _id: 'tx2',
      transactionId: '',
      recipient: 'Indian Oil Fuel Station',
      amountPaise: 200000,
      date: new Date('2026-02-16T08:00:00Z'),
    },
  ];

  it('detects duplicate by exact transaction ID (case-insensitive)', () => {
    const res = findDuplicateMatch(
      {
        transactionId: 'utr412345678901',
        recipient: 'Different Label',
        amountPaise: 45900,
        date: new Date('2026-02-20T00:00:00Z'),
      },
      existing
    );
    assert.equal(res.isDuplicate, true);
    assert.equal(res.matchedId, 'tx1');
  });

  it('detects duplicate by matching amount, recipient, and calendar day', () => {
    const res = findDuplicateMatch(
      {
        transactionId: '',
        recipient: 'Indian Oil',
        amountPaise: 200000,
        date: new Date('2026-02-16T18:45:00Z'),
      },
      existing
    );
    assert.equal(res.isDuplicate, true);
    assert.equal(res.matchedId, 'tx2');
  });

  it('allows legitimate distinct transactions on different days or amounts', () => {
    const res = findDuplicateMatch(
      {
        transactionId: 'UTR999999999999',
        recipient: 'Indian Oil Fuel Station',
        amountPaise: 200000,
        date: new Date('2026-02-17T09:00:00Z'),
      },
      existing
    );
    assert.equal(res.isDuplicate, false);
  });
});

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseOcrTextToTransactions } from '../src/services/ocrService.js';

describe('OCR UPI Text Parser Tests', () => {
  it('extracts structured details from a PhonePe completed payment text', () => {
    const sampleText = `
      PhonePe
      Transaction Successful
      Paid to Swiggy Limited
      ₹485.50
      UPI Transaction ID: 412398765432
      15 Feb 2026, 08:15 PM
    `;

    const [tx] = parseOcrTextToTransactions(sampleText);

    assert.equal(tx.appName, 'PhonePe');
    assert.equal(tx.status, 'completed');
    assert.equal(tx.type, 'sent');
    assert.equal(tx.amount, 485.5);
    assert.equal(tx.recipient, 'Swiggy Limited');
    assert.equal(tx.transactionId, '412398765432');
    assert.equal(tx.suggestedCategory, 'Food');
    assert.equal(tx.needsReview, false);
  });

  it('detects failed payments and incoming received funds', () => {
    const failedText = `
      Google Pay
      Payment Failed
      Paid to Amazon Pay
      ₹1,299.00
    `;
    const [failedTx] = parseOcrTextToTransactions(failedText);
    assert.equal(failedTx.appName, 'Google Pay');
    assert.equal(failedTx.status, 'failed');
    assert.equal(failedTx.amount, 1299);

    const receivedText = `
      Paytm
      Money Received
      Received from Rahul Verma
      ₹5,000
      UTR: 512345678900
      18 Feb 2026
    `;
    const [recvTx] = parseOcrTextToTransactions(receivedText);
    assert.equal(recvTx.appName, 'Paytm');
    assert.equal(recvTx.type, 'received');
    assert.equal(recvTx.amount, 5000);
    assert.equal(recvTx.status, 'completed');
  });

  it('flags needsReview instead of inventing missing fields', () => {
    const blurryText = 'Some unreadable screenshot text without amount or date';
    const [tx] = parseOcrTextToTransactions(blurryText);

    assert.equal(tx.amount, null);
    assert.equal(tx.dateTime, null);
    assert.equal(tx.needsReview, true);
  });
});

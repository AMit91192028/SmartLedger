import fs from 'fs';
import { GoogleGenerativeAI } from '@google/generative-ai';
import Tesseract from 'tesseract.js';

const GEMINI_EXTRACTION_PROMPT = `You are a financial OCR parser specialized in Indian UPI payment screenshots (Google Pay, PhonePe, Paytm, BHIM UPI, banking apps, and UPI transaction history lists).

Extract ALL visible transactions from the image into a strict JSON array.
Each element in the array must have these exact keys:
- "recipient": string or null (merchant/person name; do NOT invent if unreadable)
- "amount": number or null (numeric amount in INR or ₹, e.g., 450.50; do NOT guess)
- "dateTime": string or null (ISO 8601 string if date/time is visible, otherwise null)
- "transactionId": string or null (UPI Ref No / UTR / Transaction ID if visible, otherwise null)
- "status": "completed" | "pending" | "failed" | "cancelled" (default "completed" only if clearly paid/success/received; if unclear return "pending")
- "type": "sent" | "received" | null (whether money was paid/debited or received/credited; null if unclear)
- "appName": "Google Pay" | "PhonePe" | "Paytm" | "BHIM UPI" | "Banking App" | "Other"
- "suggestedCategory": "Investment" | "Automobile" | "Fuel" | "Shopping" | "Business" | "Personal" | "Food" | "Transportation" | "Other"
- "confidence": number between 0 and 1
- "needsReview": boolean (true if any critical field like recipient, amount, dateTime, or type is missing or uncertain)

Rules:
1. NEVER invent or fabricate any transaction ID, amount, recipient, or date. Use null when uncertain.
2. If the screenshot is a transaction history list with multiple items, return one object per visible transaction.
3. Respond ONLY with valid JSON (no markdown fences, no commentary).`;

function normalizeStatus(raw) {
  const s = String(raw || '').toLowerCase();
  if (s.includes('fail') || s.includes('declin') || s.includes('reject')) return 'failed';
  if (s.includes('cancel')) return 'cancelled';
  if (s.includes('pend') || s.includes('process')) return 'pending';
  if (s.includes('complet') || s.includes('success') || s.includes('paid') || s.includes('receiv')) {
    return 'completed';
  }
  return 'pending';
}

function guessCategory(recipient = '') {
  const r = recipient.toLowerCase();
  if (/zerodha|groww|upstox|kite|sip|mutual|coin|angel|etmoney|kuvera/.test(r)) return 'Investment';
  if (/petrol|diesel|fuel|hpcl|bpcl|iocl|indian oil|shell|cng/.test(r)) return 'Fuel';
  if (/swiggy|zomato|cafe|coffee|restaurant|bakery|hotel|food|tea|blinkit|zepto/.test(r)) return 'Food';
  if (/uber|ola|rapido|metro|irctc|railway|redbus|flight|indigo|toll|fastag/.test(r)) return 'Transportation';
  if (/amazon|flipkart|myntra|ajio|mart|store|mall|retail|bazaar/.test(r)) return 'Shopping';
  if (/garage|service|auto|tyre|car|bike|motor|honda|maruti|hyundai/.test(r)) return 'Automobile';
  return 'Personal';
}

function sanitizeExtractedItem(item) {
  const amount = item.amount !== null && item.amount !== undefined && Number.isFinite(Number(item.amount))
    ? Number(Number(item.amount).toFixed(2))
    : null;
  const recipient = item.recipient ? String(item.recipient).trim() : null;
  const type = item.type === 'sent' || item.type === 'received' ? item.type : null;
  const status = normalizeStatus(item.status);
  const dateTime = item.dateTime && !Number.isNaN(Date.parse(item.dateTime))
    ? new Date(item.dateTime).toISOString()
    : null;
  const transactionId = item.transactionId ? String(item.transactionId).trim() : null;

  const missingCritical = !recipient || !amount || !dateTime || !type;

  return {
    recipient,
    amount,
    dateTime,
    transactionId,
    status,
    type,
    appName: item.appName || 'Other',
    suggestedCategory: item.suggestedCategory || guessCategory(recipient || ''),
    confidence: typeof item.confidence === 'number' ? item.confidence : missingCritical ? 0.5 : 0.85,
    needsReview: Boolean(item.needsReview) || missingCritical,
  };
}

/**
 * Extract transactions from an image file using Google Gemini Vision API.
 */
export async function extractWithGemini(filePath, mimeType) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_google_gemini_api_key_here') {
    const err = new Error('GEMINI_API_KEY is not configured on the server.');
    err.statusCode = 400;
    throw err;
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const modelName = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const model = genAI.getGenerativeModel({ model: modelName });

  const imageBytes = fs.readFileSync(filePath).toString('base64');

  const result = await model.generateContent([
    GEMINI_EXTRACTION_PROMPT,
    {
      inlineData: {
        data: imageBytes,
        mimeType,
      },
    },
  ]);

  const rawText = result.response.text().trim();
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  const parsed = JSON.parse(cleaned);
  const list = Array.isArray(parsed) ? parsed : [parsed];
  return {
    engine: 'gemini',
    rawText,
    transactions: list.map(sanitizeExtractedItem),
  };
}

/**
 * Pure parser for raw OCR text (e.g. from Tesseract.js) into structured UPI transaction candidates.
 * Never invents missing fields — leaves them null and sets needsReview: true.
 */
export function parseOcrTextToTransactions(rawText) {
  const text = String(rawText || '').replace(/\r/g, '');
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  let appName = 'Other';
  if (/google\s*pay|gpay/i.test(text)) appName = 'Google Pay';
  else if (/phonepe/i.test(text)) appName = 'PhonePe';
  else if (/paytm/i.test(text)) appName = 'Paytm';
  else if (/bhim/i.test(text)) appName = 'BHIM UPI';

  // Detect transaction ID / UTR (typically 12+ digits or alphanumeric ref)
  const txIdMatch =
    text.match(/(?:UPI\s*(?:Ref|Transaction|Txn)\s*(?:No|ID)?[:\s#-]*|UTR[:\s#-]*)([A-Za-z0-9]{8,24})/i) ||
    text.match(/\b(\d{12})\b/);
  const transactionId = txIdMatch ? txIdMatch[1].trim() : null;

  // Detect amount (₹ or Rs. or INR followed by number)
  const amountMatches = [...text.matchAll(/(?:₹|Rs\.?|INR)\s*([0-9,]+(?:\.[0-9]{1,2})?)/gi)];
  const amount =
    amountMatches.length > 0
      ? Number(amountMatches[0][1].replace(/,/g, ''))
      : null;

  // Detect status
  let status = 'pending';
  if (/failed|declined|unsuccessful/i.test(text)) status = 'failed';
  else if (/cancelled|canceled/i.test(text)) status = 'cancelled';
  else if (/completed|successful|paid|received|debited|credited/i.test(text)) status = 'completed';
  else if (/pending|processing/i.test(text)) status = 'pending';

  // Detect type
  let type = null;
  if (/received\s+from|credited|money\s+received/i.test(text)) type = 'received';
  else if (/paid\s+to|sent\s+to|debited|payment\s+to/i.test(text)) type = 'sent';

  // Detect recipient
  let recipient = null;
  const recipientMatch = text.match(/(?:Paid\s+to|Sent\s+to|Received\s+from|To|From)\s*[:\-]?\s*([A-Za-z0-9 &._'-]{2,50})/i);
  if (recipientMatch) {
    recipient = recipientMatch[1].split('\n')[0].trim();
  } else {
    const candidateLine = lines.find(
      (l) =>
        l.length >= 3 &&
        l.length <= 45 &&
        !/₹|rs\.?|inr|upi|transaction|completed|failed|pending|paytm|phonepe|google pay|bhim|\d{10,}/i.test(l)
    );
    if (candidateLine) recipient = candidateLine;
  }

  // Detect date
  let dateTime = null;
  const dateMatch = text.match(
    /(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{2,4}(?:,?\s+\d{1,2}:\d{2}(?:\s*[AP]M)?)?|\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4})/i
  );
  if (dateMatch) {
    const parsedDate = Date.parse(dateMatch[1]);
    if (!Number.isNaN(parsedDate)) {
      dateTime = new Date(parsedDate).toISOString();
    }
  }

  return [
    sanitizeExtractedItem({
      recipient,
      amount,
      dateTime,
      transactionId,
      status,
      type,
      appName,
      suggestedCategory: guessCategory(recipient || ''),
      confidence: 0.6,
    }),
  ];
}

/**
 * Extract transactions from an image file using local Tesseract.js OCR.
 */
export async function extractWithTesseract(filePath) {
  const { data } = await Tesseract.recognize(filePath, 'eng');
  const rawText = data?.text || '';
  const transactions = parseOcrTextToTransactions(rawText);
  return {
    engine: 'tesseract',
    rawText,
    transactions,
  };
}

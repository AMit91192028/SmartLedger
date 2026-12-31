import { useState } from 'react';
import {
  ScanLine,
  UploadCloud,
  Check,
  AlertTriangle,
  ShieldAlert,
  Trash2,
  Sparkles,
} from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import { EXPENSE_CATEGORIES, TRANSACTION_STATUSES, UPI_APPS } from '../../utils/constants';
import { formatDateInput } from '../../utils/formatters';
import './ScannerPage.css';

export default function ScannerPage() {
  const { toast } = useToast();
  const [files, setFiles] = useState([]);
  const [dragActive, setDragActive] = useState(false);
  const [engine, setEngine] = useState('gemini');
  const [aiConsent, setAiConsent] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [extractedRows, setExtractedRows] = useState([]);

  const addFiles = (fileList) => {
    const valid = Array.from(fileList).filter((f) =>
      ['image/jpeg', 'image/png', 'image/webp'].includes(f.type)
    );
    if (valid.length < fileList.length) {
      toast.warning('Only JPEG, PNG, and WEBP images are supported.');
    }
    setFiles((prev) => [...prev, ...valid].slice(0, 10));
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files?.length) {
      addFiles(e.dataTransfer.files);
    }
  };

  const handleScan = async () => {
    if (files.length === 0) {
      toast.error('Please select at least one UPI screenshot.');
      return;
    }
    if (engine === 'gemini' && !aiConsent) {
      toast.error('Please confirm consent to send screenshots to Google Gemini AI, or switch to Local Tesseract OCR.');
      return;
    }

    setScanning(true);
    try {
      const formData = new FormData();
      files.forEach((f) => formData.append('screenshots', f));
      formData.append('engine', engine);

      const { data } = await api.post('/scanner/scan', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const flattened = [];
      for (const fileRes of data.results) {
        if (fileRes.fallbackReason) {
          toast.warning(`${fileRes.fileName}: Gemini unavailable (${fileRes.fallbackReason}), used Tesseract OCR.`);
        }
        if (fileRes.error) {
          toast.error(`${fileRes.fileName}: ${fileRes.error}`);
        }
        for (const tx of fileRes.transactions) {
          flattened.push({
            ...tx,
            fileName: fileRes.fileName,
            category: tx.suggestedCategory || 'Personal',
            dateInput: tx.dateTime ? formatDateInput(tx.dateTime) : formatDateInput(new Date()),
            include: !tx.duplicate?.isDuplicate,
            forceSave: false,
          });
        }
      }

      setExtractedRows(flattened);
      if (flattened.length === 0) {
        toast.warning('No transactions could be extracted. Try a clearer screenshot.');
      } else {
        toast.success(`Extracted ${flattened.length} transaction(s) for review.`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to scan screenshots.');
    } finally {
      setScanning(false);
    }
  };

  const updateRow = (idx, field, value) => {
    setExtractedRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const handleConfirmSave = async () => {
    const selected = extractedRows.filter((r) => r.include);
    if (selected.length === 0) {
      toast.error('Select at least one transaction to save.');
      return;
    }

    const incomplete = selected.find(
      (r) => !r.recipient || !r.amount || Number(r.amount) <= 0 || !r.type || !r.dateInput
    );
    if (incomplete) {
      toast.error('Please fill in all required fields (Recipient, Amount, Type, Date) for selected rows.');
      return;
    }

    setSaving(true);
    try {
      const payload = selected.map((r) => ({
        recipient: r.recipient,
        amount: r.amount,
        dateTime: r.dateTime || new Date(r.dateInput).toISOString(),
        transactionId: r.transactionId || '',
        status: r.status || 'completed',
        type: r.type,
        appName: r.appName || 'Other',
        category: r.category || 'Personal',
        screenshotUrl: r.screenshotUrl || '',
        forceSave: r.forceSave,
      }));

      const { data } = await api.post('/scanner/confirm', { items: payload });
      toast.success(
        `Saved ${data.savedTransactionsCount} expense(s) and ${data.savedFundsCount} incoming fund(s).`
      );
      if (data.skippedCount > 0) {
        toast.warning(`${data.skippedCount} item(s) were skipped (duplicates or non-completed incoming).`);
      }
      setExtractedRows([]);
      setFiles([]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save scanned transactions.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="scanner-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">AI-Powered UPI Screenshot Scanner</h1>
          <p className="page-subtitle">
            Upload Google Pay, PhonePe, Paytm, BHIM, or bank screenshots to extract transactions
          </p>
        </div>
      </div>

      <div className="card scanner-upload-card">
        <div className="scanner-privacy-banner">
          <ShieldAlert size={18} />
          <div>
            <strong>Privacy &amp; AI Disclosure:</strong> Uploaded screenshots are processed in
            memory solely for text extraction and are <strong>never stored on the server</strong>.
            When using Google Gemini Vision, the image is sent to Google&apos;s Gemini API for
            extraction.
          </div>
        </div>

        <div className="scanner-options-row">
          <div className="form-field">
            <label className="form-label">Extraction Engine</label>
            <select
              className="form-select"
              value={engine}
              onChange={(e) => setEngine(e.target.value)}
            >
              <option value="gemini">Google Gemini Vision AI (Recommended)</option>
              <option value="tesseract">Tesseract.js (Local Offline OCR)</option>
            </select>
          </div>

          {engine === 'gemini' && (
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={aiConsent}
                onChange={(e) => setAiConsent(e.target.checked)}
              />
              <span>I consent to external AI processing via Gemini</span>
            </label>
          )}
        </div>

        <div
          className={`dropzone ${dragActive ? 'dropzone-active' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
        >
          <UploadCloud size={36} className="dropzone-icon" />
          <p className="dropzone-title">Drag &amp; drop UPI screenshots here</p>
          <p className="dropzone-sub">Supports single or multiple images (JPG, PNG, WEBP, max 5MB each)</p>
          <label className="btn btn-secondary">
            <span>Browse Files</span>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => addFiles(e.target.files)}
            />
          </label>
        </div>

        {files.length > 0 && (
          <div className="selected-files-list">
            {files.map((f, idx) => (
              <div key={`${f.name}-${idx}`} className="selected-file-chip">
                <span>{f.name}</span>
                <button
                  type="button"
                  onClick={() => setFiles((p) => p.filter((_, i) => i !== idx))}
                  aria-label="Remove file"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="scanner-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleScan}
            disabled={scanning || files.length === 0}
          >
            {engine === 'gemini' ? <Sparkles size={16} /> : <ScanLine size={16} />}
            <span>{scanning ? 'Scanning Screenshots...' : 'Scan & Extract Transactions'}</span>
          </button>
        </div>
      </div>

      {scanning && <LoadingSpinner label="Analyzing UPI screenshots..." />}

      {extractedRows.length > 0 && (
        <div className="card">
          <div className="preview-header">
            <div>
              <h3 className="card-title" style={{ marginBottom: 4 }}>
                Review Extracted Transactions ({extractedRows.length})
              </h3>
              <p className="page-subtitle">
                Verify all fields before saving. Pending, failed, or cancelled payments will not be deducted from your balance.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleConfirmSave}
              disabled={saving}
            >
              <Check size={16} />
              <span>{saving ? 'Saving...' : 'Confirm & Save Selected'}</span>
            </button>
          </div>

          <div className="scanner-review-cards">
            {extractedRows.map((row, idx) => (
              <div
                key={row.tempId || idx}
                className={`scanner-review-card ${
                  row.needsReview ? 'review-card-warning' : ''
                } ${!row.include ? 'review-card-muted' : ''}`}
              >
                <div className="review-card-top">
                  <label className="review-card-check">
                    <input
                      type="checkbox"
                      checked={row.include}
                      onChange={(e) => updateRow(idx, 'include', e.target.checked)}
                    />
                    <span>Include in save</span>
                  </label>
                  <div className="review-card-badges">
                    {row.fileName && <span className="review-file-tag">{row.fileName}</span>}
                    {row.needsReview && (
                      <span className="review-badge-warn">Needs Verification</span>
                    )}
                    {row.duplicate?.isDuplicate && (
                      <span className="review-badge-dup">
                        <AlertTriangle size={12} />
                        <span>{row.duplicate.reason}</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="form-grid">
                  <div className="form-field">
                    <label className="form-label">Recipient *</label>
                    <input
                      type="text"
                      className="form-input"
                      value={row.recipient || ''}
                      placeholder="Required"
                      onChange={(e) => updateRow(idx, 'recipient', e.target.value)}
                    />
                  </div>

                  <div className="form-field">
                    <label className="form-label">Amount (₹) *</label>
                    <input
                      type="number"
                      step="0.01"
                      className="form-input"
                      value={row.amount ?? ''}
                      placeholder="0.00"
                      onChange={(e) => updateRow(idx, 'amount', e.target.value)}
                    />
                  </div>

                  <div className="form-field">
                    <label className="form-label">Type *</label>
                    <select
                      className="form-select"
                      value={row.type || ''}
                      onChange={(e) => updateRow(idx, 'type', e.target.value)}
                    >
                      <option value="">Select...</option>
                      <option value="sent">Sent (Expense)</option>
                      <option value="received">Received (Fund)</option>
                    </select>
                  </div>

                  <div className="form-field">
                    <label className="form-label">Category</label>
                    <select
                      className="form-select"
                      value={row.category}
                      disabled={row.type === 'received'}
                      onChange={(e) => updateRow(idx, 'category', e.target.value)}
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label className="form-label">Date *</label>
                    <input
                      type="date"
                      className="form-input"
                      value={row.dateInput}
                      onChange={(e) => {
                        updateRow(idx, 'dateInput', e.target.value);
                        updateRow(idx, 'dateTime', new Date(e.target.value).toISOString());
                      }}
                    />
                  </div>

                  <div className="form-field">
                    <label className="form-label">Status</label>
                    <select
                      className="form-select"
                      value={row.status}
                      onChange={(e) => updateRow(idx, 'status', e.target.value)}
                    >
                      {TRANSACTION_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label className="form-label">UPI App</label>
                    <select
                      className="form-select"
                      value={row.appName}
                      onChange={(e) => updateRow(idx, 'appName', e.target.value)}
                    >
                      {UPI_APPS.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-field">
                    <label className="form-label">Transaction ID / UTR</label>
                    <input
                      type="text"
                      className="form-input"
                      value={row.transactionId || ''}
                      placeholder="Optional UTR"
                      onChange={(e) => updateRow(idx, 'transactionId', e.target.value)}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

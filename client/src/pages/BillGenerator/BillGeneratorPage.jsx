import { useEffect, useState, useRef, useCallback } from 'react';
import {
  FileText,
  Download,
  Image as ImageIcon,
  Printer,
  Share2,
  FileSpreadsheet,
} from 'lucide-react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import BillPreview from '../../components/Bill/BillPreview';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import { EXPENSE_CATEGORIES } from '../../utils/constants';
import { exportTransactionsToCsv, formatDate, formatINRFromPaise } from '../../utils/formatters';
import './BillGeneratorPage.css';

export default function BillGeneratorPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const billRef = useRef(null);

  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState('');
  const [generatedBill, setGeneratedBill] = useState(null);

  const [form, setForm] = useState({
    title: 'Monthly Personal Expense Statement',
    customerOrBusinessName: user?.businessName || user?.name || '',
    filterType: 'all',
    startDate: '',
    endDate: '',
    category: 'Investment',
    notes: '',
  });
  const [selectedIds, setSelectedIds] = useState([]);

  const loadCompletedTx = useCallback(async () => {
    try {
      const { data } = await api.get('/transactions', { params: { status: 'completed' } });
      setTransactions(data.transactions);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load transactions.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadCompletedTx();
  }, [loadCompletedTx]);

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.customerOrBusinessName.trim()) {
      toast.error('Bill title and customer/business name are required.');
      return;
    }
    if (form.filterType === 'selected' && selectedIds.length === 0) {
      toast.error('Select at least one transaction.');
      return;
    }

    setGenerating(true);
    try {
      const { data } = await api.post('/bills/generate', {
        ...form,
        selectedTransactionIds: selectedIds,
      });
      setGeneratedBill(data.bill);
      toast.success(`Bill ${data.bill.billNumber} generated and saved to history.`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate bill.');
    } finally {
      setGenerating(false);
    }
  };

  const downloadPng = async () => {
    if (!billRef.current || !generatedBill) return;
    setExporting('png');
    try {
      const canvas = await html2canvas(billRef.current, {
        scale: 2,
        backgroundColor: '#ffffff',
        windowWidth: 1024,
      });
      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = url;
      link.download = `${generatedBill.billNumber}.png`;
      link.click();
      toast.success('High-quality PNG downloaded.');
    } catch {
      toast.error('Failed to export PNG.');
    } finally {
      setExporting('');
    }
  };

  const downloadPdf = async () => {
    if (!billRef.current || !generatedBill) return;
    setExporting('pdf');
    try {
      const canvas = await html2canvas(billRef.current, {
        scale: 2,
        backgroundColor: '#ffffff',
        windowWidth: 1024,
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`${generatedBill.billNumber}.pdf`);
      toast.success('PDF statement downloaded.');
    } catch {
      toast.error('Failed to export PDF.');
    } finally {
      setExporting('');
    }
  };

  const handleShare = async () => {
    if (!generatedBill) return;
    const summaryText = `${generatedBill.title} (${generatedBill.billNumber})\nFor: ${
      generatedBill.customerOrBusinessName
    }\nTotal Expenditure: ${formatINRFromPaise(
      generatedBill.totalExpenditurePaise
    )}\nRemaining Balance: ${formatINRFromPaise(generatedBill.remainingBalancePaise)}`;

    if (navigator.share) {
      try {
        await navigator.share({ title: generatedBill.title, text: summaryText });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(summaryText);
      toast.success('Bill summary copied to clipboard.');
    } catch {
      toast.error('Unable to copy bill summary.');
    }
  };

  if (loading) return <LoadingSpinner label="Loading transactions..." />;

  return (
    <div className="bill-generator-page">
      <div className="page-header no-print">
        <div>
          <h1 className="page-title">Automated Bill Generator</h1>
          <p className="page-subtitle">
            Generate personal expense statements with PDF, PNG, Print, Share, and CSV export
          </p>
        </div>
      </div>

      <div className="card bill-config-card no-print">
        <h3 className="card-title">Statement Configuration</h3>
        <form onSubmit={handleGenerate}>
          <div className="form-grid">
            <div className="form-field">
              <label className="form-label">Bill Title *</label>
              <input
                type="text"
                className="form-input"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label">Customer / Business Name *</label>
              <input
                type="text"
                className="form-input"
                value={form.customerOrBusinessName}
                onChange={(e) =>
                  setForm((p) => ({ ...p, customerOrBusinessName: e.target.value }))
                }
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label">Include Transactions</label>
              <select
                className="form-select"
                value={form.filterType}
                onChange={(e) => setForm((p) => ({ ...p, filterType: e.target.value }))}
              >
                <option value="all">All Completed Transactions</option>
                <option value="date_range">Custom Date Range</option>
                <option value="category">Specific Expense Category</option>
                <option value="selected">Manually Selected Transactions</option>
              </select>
            </div>

            {form.filterType === 'date_range' && (
              <>
                <div className="form-field">
                  <label className="form-label">Start Date</label>
                  <input
                    type="date"
                    className="form-input"
                    value={form.startDate}
                    onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">End Date</label>
                  <input
                    type="date"
                    className="form-input"
                    value={form.endDate}
                    onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))}
                  />
                </div>
              </>
            )}

            {form.filterType === 'category' && (
              <div className="form-field">
                <label className="form-label">Expense Category</label>
                <select
                  className="form-select"
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-field full-width">
              <label className="form-label">Optional Notes</label>
              <textarea
                rows={2}
                className="form-textarea"
                placeholder="Additional remarks or reimbursement notes..."
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              />
            </div>
          </div>

          {form.filterType === 'selected' && (
            <div className="selected-tx-box">
              <div className="selected-tx-header">
                <div className="selected-tx-title">
                  Select Transactions ({selectedIds.length} of {transactions.length} selected)
                </div>
                <div className="selected-tx-controls">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setSelectedIds(transactions.map((t) => t._id))}
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setSelectedIds([])}
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div className="selected-tx-list">
                {transactions.map((tx) => (
                  <label key={tx._id} className="selected-tx-item">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(tx._id)}
                      onChange={() => toggleSelect(tx._id)}
                    />
                    <span>{formatDate(tx.date)}</span>
                    <strong>{tx.recipient}</strong>
                    <span className="tx-cat-pill">{tx.category}</span>
                    <span className="tx-amt-right">{formatINRFromPaise(tx.amountPaise)}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="bill-form-actions">
            <button type="submit" className="btn btn-primary" disabled={generating}>
              <FileText size={16} />
              <span>{generating ? 'Generating...' : 'Generate & Preview Bill'}</span>
            </button>
          </div>
        </form>
      </div>

      {generatedBill && (
        <div className="bill-output-section">
          <div className="bill-toolbar no-print">
            <button
              type="button"
              className="btn btn-primary"
              onClick={downloadPdf}
              disabled={Boolean(exporting)}
            >
              <Download size={16} />
              <span>{exporting === 'pdf' ? 'Exporting PDF...' : 'Download PDF'}</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={downloadPng}
              disabled={Boolean(exporting)}
            >
              <ImageIcon size={16} />
              <span>{exporting === 'png' ? 'Exporting PNG...' : 'Download PNG'}</span>
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
              <Printer size={16} />
              <span>Print Bill</span>
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleShare}>
              <Share2 size={16} />
              <span>Share</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() =>
                exportTransactionsToCsv(
                  generatedBill.items,
                  `${generatedBill.billNumber}.csv`
                )
              }
            >
              <FileSpreadsheet size={16} />
              <span>Export CSV</span>
            </button>
          </div>

          <BillPreview ref={billRef} bill={generatedBill} />
        </div>
      )}
    </div>
  );
}

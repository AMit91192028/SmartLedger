import { useEffect, useState, useCallback } from 'react';
import { Receipt, Plus, Pencil, Trash2, Search, Upload } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import SummaryCard from '../../components/Common/SummaryCard';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import ConfirmDialog from '../../components/Common/ConfirmDialog';
import StatusBadge from '../../components/Common/StatusBadge';
import EmptyState from '../../components/Common/EmptyState';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS, TRANSACTION_STATUSES } from '../../utils/constants';
import { formatDate, formatDateInput, formatINRFromPaise, paiseToRupees } from '../../utils/formatters';
import './ExpensesPage.css';

const INITIAL_FORM = {
  recipient: '',
  amount: '',
  date: formatDateInput(new Date()),
  category: 'Personal',
  paymentMethod: 'UPI',
  transactionId: '',
  description: '',
  status: 'completed',
};

export default function ExpensesPage() {
  const { toast } = useToast();
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [screenshotFile, setScreenshotFile] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchTransactions = useCallback(async () => {
    try {
      const { data } = await api.get('/transactions', {
        params: { search, category: categoryFilter, paymentMethod: methodFilter },
      });
      setTransactions(data.transactions);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load expenses.');
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, methodFilter, toast]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.amount || Number(form.amount) <= 0) {
      toast.error('Please enter a valid positive amount.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      Object.entries(form).forEach(([k, v]) => payload.append(k, v));
      if (screenshotFile) {
        payload.append('screenshot', screenshotFile);
      }

      if (editingId) {
        await api.put(`/transactions/${editingId}`, payload, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success('Transaction updated.');
      } else {
        await api.post('/transactions', payload, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success('Expense recorded.');
      }
      setForm(INITIAL_FORM);
      setScreenshotFile(null);
      setEditingId(null);
      fetchTransactions();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save transaction.');
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (tx) => {
    setEditingId(tx._id);
    setForm({
      recipient: tx.recipient,
      amount: String(paiseToRupees(tx.amountPaise)),
      date: formatDateInput(tx.date),
      category: tx.category,
      paymentMethod: tx.paymentMethod,
      transactionId: tx.transactionId || '',
      description: tx.description || '',
      status: tx.status || 'completed',
    });
    setScreenshotFile(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/transactions/${deleteTarget._id}`);
      toast.success('Transaction deleted.');
      setDeleteTarget(null);
      fetchTransactions();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete transaction.');
    }
  };

  const completedTotalPaise = transactions
    .filter((t) => t.status === 'completed')
    .reduce((sum, t) => sum + t.amountPaise, 0);

  return (
    <div className="expenses-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Expense Management</h1>
          <p className="page-subtitle">
            Record manual expenses and investment outflows with optional payment proof
          </p>
        </div>
        <SummaryCard
          title="Filtered Completed Outflows"
          value={formatINRFromPaise(completedTotalPaise)}
          subtitle={`${transactions.length} matching records`}
          icon={Receipt}
          tone="expense"
        />
      </div>

      <div className="card expenses-form-card">
        <h3 className="card-title">{editingId ? 'Edit Transaction' : 'Add Manual Expense'}</h3>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label className="form-label">Recipient / Business Name *</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Swiggy, Indian Oil, Zerodha"
                value={form.recipient}
                onChange={(e) => setForm((p) => ({ ...p, recipient: e.target.value }))}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label">Amount (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                className="form-input"
                placeholder="0.00"
                value={form.amount}
                onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label">Transaction Date *</label>
              <input
                type="date"
                className="form-input"
                value={form.date}
                onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label">Expense Category *</label>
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

            <div className="form-field">
              <label className="form-label">Payment Method</label>
              <select
                className="form-select"
                value={form.paymentMethod}
                onChange={(e) => setForm((p) => ({ ...p, paymentMethod: e.target.value }))}
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label">Status</label>
              <select
                className="form-select"
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
              >
                {TRANSACTION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label">Transaction ID (optional)</label>
              <input
                type="text"
                className="form-input"
                placeholder="UPI Ref / UTR"
                value={form.transactionId}
                onChange={(e) => setForm((p) => ({ ...p, transactionId: e.target.value }))}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Payment Screenshot (optional)</label>
              <label className="file-upload-btn">
                <Upload size={15} />
                <span>{screenshotFile ? screenshotFile.name : 'Choose image (JPG/PNG)'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  onChange={(e) => setScreenshotFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            <div className="form-field full-width">
              <label className="form-label">Description</label>
              <input
                type="text"
                className="form-input"
                placeholder="Optional notes"
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              />
            </div>
          </div>

          <div className="expenses-form-actions">
            {editingId && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setEditingId(null);
                  setForm(INITIAL_FORM);
                  setScreenshotFile(null);
                }}
              >
                Cancel Edit
              </button>
            )}
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Plus size={16} />
              <span>{submitting ? 'Saving...' : editingId ? 'Update Expense' : 'Add Expense'}</span>
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <div className="filter-bar">
          <div className="form-field expenses-search-field">
            <label className="form-label">Search</label>
            <div className="search-input-wrap">
              <Search size={16} className="search-input-icon" />
              <input
                type="text"
                className="form-input search-input"
                placeholder="Search recipient, category, or ref..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="form-field">
            <label className="form-label">Category</label>
            <select
              className="form-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All Categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label">Method</label>
            <select
              className="form-select"
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
            >
              <option value="all">All Methods</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading expenses..." />
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No expenses found"
            description="Add an expense above or adjust your search filters."
          />
        ) : (
          <>
            <div className="table-wrapper desktop-table-view">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Recipient</th>
                    <th>Category</th>
                    <th>Method</th>
                    <th>Status</th>
                    <th className="text-right">Amount</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => (
                    <tr key={tx._id}>
                      <td>{formatDate(tx.date)}</td>
                      <td>
                        <strong>{tx.recipient}</strong>
                        {tx.transactionId && (
                          <div className="tx-subtext">ID: {tx.transactionId}</div>
                        )}
                      </td>
                      <td>{tx.category}</td>
                      <td>{tx.paymentMethod}</td>
                      <td>
                        <StatusBadge status={tx.status} />
                      </td>
                      <td
                        className={`text-right ${
                          tx.category === 'Investment'
                            ? 'amount-investment'
                            : 'amount-expense'
                        }`}
                      >
                        -{formatINRFromPaise(tx.amountPaise)}
                      </td>
                      <td className="text-right">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => startEdit(tx)}
                            title="Edit"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setDeleteTarget(tx)}
                            title="Delete"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mobile-card-list">
              {transactions.map((tx) => (
                <div key={tx._id} className="tx-mobile-card">
                  <div className="tx-mobile-left">
                    <div className="tx-mobile-title">{tx.recipient}</div>
                    <div className="tx-mobile-meta">
                      <span>{formatDate(tx.date)}</span>
                      <span>•</span>
                      <span>{tx.category}</span>
                      <span>•</span>
                      <span>{tx.paymentMethod}</span>
                    </div>
                  </div>
                  <div className="tx-mobile-right">
                    <div
                      className={`tx-mobile-amount ${
                        tx.category === 'Investment'
                          ? 'amount-investment'
                          : 'amount-expense'
                      }`}
                    >
                      -{formatINRFromPaise(tx.amountPaise)}
                    </div>
                    <StatusBadge status={tx.status} />
                    <div className="tx-mobile-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => startEdit(tx)}
                        title="Edit"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setDeleteTarget(tx)}
                        title="Delete"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Transaction"
        message={`Delete transaction to "${deleteTarget?.recipient}" (${formatINRFromPaise(
          deleteTarget?.amountPaise
        )})?`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

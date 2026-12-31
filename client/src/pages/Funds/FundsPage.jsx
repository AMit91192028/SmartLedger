import { useEffect, useState, useCallback } from 'react';
import { Wallet, Plus, Pencil, Trash2, Search } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import SummaryCard from '../../components/Common/SummaryCard';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import ConfirmDialog from '../../components/Common/ConfirmDialog';
import EmptyState from '../../components/Common/EmptyState';
import { PAYMENT_METHODS } from '../../utils/constants';
import { formatDate, formatDateInput, formatINRFromPaise, paiseToRupees } from '../../utils/formatters';
import './FundsPage.css';

const INITIAL_FORM = {
  amount: '',
  source: '',
  date: formatDateInput(new Date()),
  receivedFrom: '',
  paymentMethod: 'UPI',
  transactionId: '',
  description: '',
};

export default function FundsPage() {
  const { toast } = useToast();
  const [funds, setFunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchFunds = useCallback(async () => {
    try {
      const { data } = await api.get('/funds', {
        params: { search, paymentMethod: methodFilter },
      });
      setFunds(data.funds);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load funds.');
    } finally {
      setLoading(false);
    }
  }, [search, methodFilter, toast]);

  useEffect(() => {
    fetchFunds();
  }, [fetchFunds]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.amount || Number(form.amount) <= 0) {
      toast.error('Please enter a valid positive amount.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        await api.put(`/funds/${editingId}`, form);
        toast.success('Fund entry updated.');
      } else {
        await api.post('/funds', form);
        toast.success('Fund added to your balance.');
      }
      setForm(INITIAL_FORM);
      setEditingId(null);
      fetchFunds();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save fund entry.');
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (fund) => {
    setEditingId(fund._id);
    setForm({
      amount: String(paiseToRupees(fund.amountPaise)),
      source: fund.source,
      date: formatDateInput(fund.date),
      receivedFrom: fund.receivedFrom,
      paymentMethod: fund.paymentMethod,
      transactionId: fund.transactionId || '',
      description: fund.description || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/funds/${deleteTarget._id}`);
      toast.success('Fund entry deleted.');
      setDeleteTarget(null);
      fetchFunds();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete fund entry.');
    }
  };

  const totalFundsPaise = funds.reduce((sum, f) => sum + f.amountPaise, 0);

  return (
    <div className="funds-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Fund Management</h1>
          <p className="page-subtitle">
            Record incoming funds from salary, clients, refunds, or transfers
          </p>
        </div>
        <SummaryCard
          title="Filtered Funds Total"
          value={formatINRFromPaise(totalFundsPaise)}
          subtitle={`${funds.length} fund entries`}
          icon={Wallet}
          tone="income"
        />
      </div>

      <div className="card funds-form-card">
        <h3 className="card-title">{editingId ? 'Edit Fund Entry' : 'Add New Funds'}</h3>
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field">
              <label className="form-label">Amount (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                className="form-input"
                placeholder="e.g. 25000"
                value={form.amount}
                onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label">Source of Money *</label>
              <input
                type="text"
                className="form-input"
                placeholder="Salary, Freelance, Dividend, Savings..."
                value={form.source}
                onChange={(e) => setForm((p) => ({ ...p, source: e.target.value }))}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label">Date *</label>
              <input
                type="date"
                className="form-input"
                value={form.date}
                onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label">Received From *</label>
              <input
                type="text"
                className="form-input"
                placeholder="Employer, Client Name, Bank..."
                value={form.receivedFrom}
                onChange={(e) => setForm((p) => ({ ...p, receivedFrom: e.target.value }))}
                required
              />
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
              <label className="form-label">Reference / Transaction ID (optional)</label>
              <input
                type="text"
                className="form-input"
                placeholder="UTR / Ref Number"
                value={form.transactionId}
                onChange={(e) => setForm((p) => ({ ...p, transactionId: e.target.value }))}
              />
            </div>

            <div className="form-field full-width">
              <label className="form-label">Description</label>
              <input
                type="text"
                className="form-input"
                placeholder="Optional notes about this fund"
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              />
            </div>
          </div>

          <div className="funds-form-actions">
            {editingId && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setEditingId(null);
                  setForm(INITIAL_FORM);
                }}
              >
                Cancel Edit
              </button>
            )}
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Plus size={16} />
              <span>{submitting ? 'Saving...' : editingId ? 'Update Fund' : 'Add Fund'}</span>
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <div className="filter-bar">
          <div className="form-field funds-search-field">
            <label className="form-label">Search Funds</label>
            <div className="search-input-wrap">
              <Search size={16} className="search-input-icon" />
              <input
                type="text"
                className="form-input search-input"
                placeholder="Search source, sender, or ref..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="form-field">
            <label className="form-label">Payment Method</label>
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
          <LoadingSpinner label="Loading fund history..." />
        ) : funds.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No funds added yet"
            description="Add your first fund entry above to start tracking your available balance."
          />
        ) : (
          <>
            <div className="table-wrapper desktop-table-view">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Source</th>
                    <th>Received From</th>
                    <th>Method</th>
                    <th>Description</th>
                    <th className="text-right">Amount</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {funds.map((f) => (
                    <tr key={f._id}>
                      <td>{formatDate(f.date)}</td>
                      <td>
                        <strong>{f.source}</strong>
                      </td>
                      <td>{f.receivedFrom}</td>
                      <td>{f.paymentMethod}</td>
                      <td>{f.description || '—'}</td>
                      <td className="text-right amount-income">
                        +{formatINRFromPaise(f.amountPaise)}
                      </td>
                      <td className="text-right">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => startEdit(f)}
                            title="Edit"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setDeleteTarget(f)}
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
              {funds.map((f) => (
                <div key={f._id} className="tx-mobile-card">
                  <div className="tx-mobile-left">
                    <div className="tx-mobile-title">{f.source}</div>
                    <div className="tx-mobile-meta">
                      <span>{f.receivedFrom}</span>
                      <span>•</span>
                      <span>{formatDate(f.date)}</span>
                      <span>•</span>
                      <span>{f.paymentMethod}</span>
                    </div>
                  </div>
                  <div className="tx-mobile-right">
                    <div className="tx-mobile-amount amount-income">
                      +{formatINRFromPaise(f.amountPaise)}
                    </div>
                    <div className="tx-mobile-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => startEdit(f)}
                        title="Edit"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setDeleteTarget(f)}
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
        title="Delete Fund Entry"
        message={`Delete "${deleteTarget?.source}" (${formatINRFromPaise(
          deleteTarget?.amountPaise
        )})? This will update your remaining balance.`}
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

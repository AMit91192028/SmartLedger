import { useEffect, useState, useCallback } from 'react';
import { TrendingUp, Plus, Trash2 } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import SummaryCard from '../../components/Common/SummaryCard';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import StatusBadge from '../../components/Common/StatusBadge';
import EmptyState from '../../components/Common/EmptyState';
import ConfirmDialog from '../../components/Common/ConfirmDialog';
import { PAYMENT_METHODS } from '../../utils/constants';
import { formatDate, formatDateInput, formatINRFromPaise, paiseToRupees } from '../../utils/formatters';
import './InvestmentsPage.css';

export default function InvestmentsPage() {
  const { toast } = useToast();
  const [investments, setInvestments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState({
    recipient: '',
    amount: '',
    date: formatDateInput(new Date()),
    paymentMethod: 'UPI',
    transactionId: '',
    description: '',
  });

  const fetchInvestments = useCallback(async () => {
    try {
      const { data } = await api.get('/transactions', {
        params: { category: 'Investment' },
      });
      setInvestments(data.transactions);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load investments.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchInvestments();
  }, [fetchInvestments]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.amount || Number(form.amount) <= 0) {
      toast.error('Enter a valid investment amount.');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/transactions', {
        ...form,
        category: 'Investment',
        status: 'completed',
      });
      toast.success('Investment outflow recorded.');
      setForm({
        recipient: '',
        amount: '',
        date: formatDateInput(new Date()),
        paymentMethod: 'UPI',
        transactionId: '',
        description: '',
      });
      fetchInvestments();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save investment.');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/transactions/${deleteTarget._id}`);
      toast.success('Investment record deleted.');
      setDeleteTarget(null);
      fetchInvestments();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete record.');
    }
  };

  const completedInvestments = investments.filter((t) => t.status === 'completed');
  const totalInvestedPaise = completedInvestments.reduce((s, t) => s + t.amountPaise, 0);

  // Build cumulative investment chart
  let running = 0;
  const chartData = [...completedInvestments]
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .map((tx) => {
      running += tx.amountPaise;
      return {
        date: formatDate(tx.date),
        Cumulative: paiseToRupees(running),
      };
    });

  return (
    <div className="investments-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Investment Tracking</h1>
          <p className="page-subtitle">
            Monitor SIPs, stocks, mutual funds, and capital outflows (counted once in balance)
          </p>
        </div>
        <SummaryCard
          title="Total Investments"
          value={formatINRFromPaise(totalInvestedPaise)}
          subtitle={`${completedInvestments.length} completed entries`}
          icon={TrendingUp}
          tone="investment"
        />
      </div>

      <div className="investments-grid">
        <div className="card">
          <h3 className="card-title">Log New Investment Outflow</h3>
          <form className="inv-form" onSubmit={handleAdd}>
            <div className="form-field">
              <label className="form-label">Platform / Asset Name *</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Zerodha Coin, Groww SIP, PPF"
                value={form.recipient}
                onChange={(e) => setForm((p) => ({ ...p, recipient: e.target.value }))}
                required
              />
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label className="form-label">Amount (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="form-input"
                  value={form.amount}
                  onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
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
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label className="form-label">Method</label>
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
                <label className="form-label">Transaction ID</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Optional ref"
                  value={form.transactionId}
                  onChange={(e) => setForm((p) => ({ ...p, transactionId: e.target.value }))}
                />
              </div>
            </div>

            <div className="form-field">
              <label className="form-label">Notes</label>
              <input
                type="text"
                className="form-input"
                placeholder="e.g. Nifty 50 Index Fund monthly SIP"
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Plus size={16} />
              <span>{submitting ? 'Saving...' : 'Record Investment'}</span>
            </button>
          </form>
        </div>

        <div className="card">
          <h3 className="card-title">Cumulative Investment Growth</h3>
          {chartData.length === 0 ? (
            <EmptyState
              icon={TrendingUp}
              title="No investment data yet"
              description="Record an investment to visualize your cumulative allocation."
            />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="date" stroke="var(--text-muted)" />
                <YAxis stroke="var(--text-muted)" />
                <Tooltip
                  formatter={(val) => `₹${Number(val).toLocaleString('en-IN')}`}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-color)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="Cumulative"
                  stroke="#7c3aed"
                  fill="rgba(124, 58, 237, 0.2)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="card">
        <h3 className="card-title">Investment History</h3>
        {loading ? (
          <LoadingSpinner label="Loading investments..." />
        ) : investments.length === 0 ? (
          <EmptyState
            icon={TrendingUp}
            title="No investments recorded"
            description="Expenses categorized as Investment also appear here automatically."
          />
        ) : (
          <>
            <div className="table-wrapper desktop-table-view">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Platform / Asset</th>
                    <th>Method</th>
                    <th>Notes</th>
                    <th>Status</th>
                    <th className="text-right">Amount</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {investments.map((tx) => (
                    <tr key={tx._id}>
                      <td>{formatDate(tx.date)}</td>
                      <td>
                        <strong>{tx.recipient}</strong>
                      </td>
                      <td>{tx.paymentMethod}</td>
                      <td>{tx.description || '—'}</td>
                      <td>
                        <StatusBadge status={tx.status} />
                      </td>
                      <td className="text-right amount-investment">
                        -{formatINRFromPaise(tx.amountPaise)}
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setDeleteTarget(tx)}
                          title="Delete"
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mobile-card-list">
              {investments.map((tx) => (
                <div key={tx._id} className="tx-mobile-card">
                  <div className="tx-mobile-left">
                    <div className="tx-mobile-title">{tx.recipient}</div>
                    <div className="tx-mobile-meta">
                      <span>{formatDate(tx.date)}</span>
                      <span>•</span>
                      <span>{tx.paymentMethod}</span>
                    </div>
                  </div>
                  <div className="tx-mobile-right">
                    <div className="tx-mobile-amount amount-investment">
                      -{formatINRFromPaise(tx.amountPaise)}
                    </div>
                    <StatusBadge status={tx.status} />
                    <div className="tx-mobile-actions">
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
        title="Delete Investment"
        message={`Delete investment "${deleteTarget?.recipient}" (${formatINRFromPaise(
          deleteTarget?.amountPaise
        )})?`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

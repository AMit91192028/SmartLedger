import { useEffect, useState, useCallback } from 'react';
import { History, Download, Search, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import StatusBadge from '../../components/Common/StatusBadge';
import EmptyState from '../../components/Common/EmptyState';
import ConfirmDialog from '../../components/Common/ConfirmDialog';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS, TRANSACTION_STATUSES } from '../../utils/constants';
import { exportTransactionsToCsv, formatDate, formatINRFromPaise } from '../../utils/formatters';
import './TransactionsPage.css';

export default function TransactionsPage() {
  const { toast } = useToast();
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [filters, setFilters] = useState({
    search: '',
    category: 'all',
    paymentMethod: 'all',
    status: 'all',
    startDate: '',
    endDate: '',
  });

  const fetchHistory = useCallback(async () => {
    try {
      const { data } = await api.get('/transactions', { params: filters });
      setTransactions(data.transactions);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load transaction history.');
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/transactions/${deleteTarget._id}`);
      toast.success('Transaction deleted.');
      setDeleteTarget(null);
      fetchHistory();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete transaction.');
    }
  };

  return (
    <div className="transactions-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Transaction History</h1>
          <p className="page-subtitle">
            Complete searchable ledger of all manual and AI-scanned transactions
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={transactions.length === 0}
          onClick={() => exportTransactionsToCsv(transactions)}
        >
          <Download size={16} />
          <span>Export CSV</span>
        </button>
      </div>

      <div className="card">
        <div className="filter-bar">
          <div className="form-field tx-search-field">
            <label className="form-label">Search</label>
            <div className="search-input-wrap">
              <Search size={16} className="search-input-icon" />
              <input
                type="text"
                className="form-input search-input"
                placeholder="Recipient, description, UTR..."
                value={filters.search}
                onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
              />
            </div>
          </div>

          <div className="form-field">
            <label className="form-label">Category</label>
            <select
              className="form-select"
              value={filters.category}
              onChange={(e) => setFilters((p) => ({ ...p, category: e.target.value }))}
            >
              <option value="all">All</option>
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
              value={filters.paymentMethod}
              onChange={(e) => setFilters((p) => ({ ...p, paymentMethod: e.target.value }))}
            >
              <option value="all">All</option>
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
              value={filters.status}
              onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
            >
              <option value="all">All</option>
              {TRANSACTION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label">From</label>
            <input
              type="date"
              className="form-input"
              value={filters.startDate}
              onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value }))}
            />
          </div>

          <div className="form-field">
            <label className="form-label">To</label>
            <input
              type="date"
              className="form-input"
              value={filters.endDate}
              onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value }))}
            />
          </div>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading transactions..." />
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={History}
            title="No matching transactions"
            description="Try clearing your filters or record a new expense."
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
                    <th>Origin</th>
                    <th>Status</th>
                    <th className="text-right">Amount</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => (
                    <tr key={tx._id}>
                      <td>{formatDate(tx.date)}</td>
                      <td>
                        <strong>{tx.recipient}</strong>
                        {tx.transactionId && (
                          <div className="tx-id-sub">UTR: {tx.transactionId}</div>
                        )}
                      </td>
                      <td>{tx.category}</td>
                      <td>{tx.paymentMethod}</td>
                      <td>
                        <span className="origin-tag">
                          {tx.origin === 'ai_scanner' ? 'AI Scanner' : 'Manual'}
                        </span>
                      </td>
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
                      <span className="origin-tag">
                        {tx.origin === 'ai_scanner' ? 'AI' : 'Manual'}
                      </span>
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
        message={`Delete "${deleteTarget?.recipient}" (${formatINRFromPaise(
          deleteTarget?.amountPaise
        )})?`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

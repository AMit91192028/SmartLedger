import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Wallet,
  ArrowDownCircle,
  ArrowUpCircle,
  TrendingUp,
  Receipt,
  ScanLine,
  Plus,
  FileText,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import SummaryCard from '../../components/Common/SummaryCard';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import StatusBadge from '../../components/Common/StatusBadge';
import EmptyState from '../../components/Common/EmptyState';
import { formatDate, formatINRFromPaise, paiseToRupees } from '../../utils/formatters';
import { CHART_COLORS } from '../../utils/constants';
import './DashboardPage.css';

export default function DashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hideBalance, setHideBalance] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      try {
        const res = await api.get('/analytics/dashboard');
        if (active) setData(res.data);
      } catch (err) {
        if (active) toast.error(err.response?.data?.message || 'Failed to load dashboard.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDashboard();
    return () => {
      active = false;
    };
  }, [toast]);

  if (loading) return <LoadingSpinner label="Loading financial overview..." />;
  if (!data) return null;

  const { summary, monthlyOverview, categoryBreakdown, recentTransactions } = data;
  const clampedUtil = Math.min(100, Math.max(0, summary.utilizationPercent || 0));

  const monthlyChartData = monthlyOverview.map((m) => ({
    month: m.month,
    Funds: paiseToRupees(m.fundsPaise),
    Spent: paiseToRupees(m.spentPaise),
    Investments: paiseToRupees(m.investmentsPaise),
  }));

  const pieData = categoryBreakdown.map((c) => ({
    name: c.category,
    value: paiseToRupees(c.amountPaise),
  }));

  const maskVal = (formatted) => (hideBalance ? '₹ ••••••' : formatted);

  return (
    <div className="dashboard-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            Welcome back{user?.name ? `, ${user.name.split(' ')[0]}` : ''}
          </h1>
          <p className="page-subtitle">
            Your real-time balance, UPI outflows, and investment snapshot
          </p>
        </div>
      </div>

      {/* Hero Wallet / Check Balance Card (GPay & Paytm inspired) */}
      <section className="balance-hero-card">
        <div className="balance-hero-top">
          <div className="balance-hero-main">
            <div className="balance-hero-label-row">
              <span className="balance-hero-label">Available Remaining Balance</span>
              <button
                type="button"
                className="balance-eye-btn"
                onClick={() => setHideBalance((prev) => !prev)}
                aria-label={hideBalance ? 'Show balance' : 'Hide balance'}
                title={hideBalance ? 'Show balance' : 'Hide balance'}
              >
                {hideBalance ? <Eye size={16} /> : <EyeOff size={16} />}
                <span>{hideBalance ? 'Show' : 'Hide'}</span>
              </button>
            </div>
            <div className="balance-hero-amount">
              {maskVal(formatINRFromPaise(summary.remainingBalancePaise))}
            </div>
            <div className="balance-hero-status">
              <ShieldCheck size={15} />
              <span>
                {summary.remainingBalancePaise >= 0
                  ? `${(100 - clampedUtil).toFixed(1)}% of funds available`
                  : 'Outflows exceed available funds'}
              </span>
            </div>
          </div>

          <div className="balance-hero-actions">
            <Link to="/scanner" className="hero-action-btn hero-action-primary">
              <ScanLine size={18} />
              <span>Scan UPI</span>
            </Link>
            <Link to="/funds" className="hero-action-btn">
              <Plus size={18} />
              <span>Add Money</span>
            </Link>
            <Link to="/expenses" className="hero-action-btn">
              <ArrowUpCircle size={18} />
              <span>Add Expense</span>
            </Link>
            <Link to="/bills/new" className="hero-action-btn">
              <FileText size={18} />
              <span>Create Bill</span>
            </Link>
          </div>
        </div>

        <div className="balance-hero-util">
          <div className="utilization-header">
            <span className="utilization-caption">
              Spent {maskVal(formatINRFromPaise(summary.totalOutflowsPaise))} of{' '}
              {maskVal(formatINRFromPaise(summary.totalFundsPaise))}
            </span>
            <span className="utilization-percent">{summary.utilizationPercent}% used</span>
          </div>
          <div className="utilization-track">
            <div
              className={`utilization-fill ${
                summary.utilizationPercent > 90
                  ? 'danger'
                  : summary.utilizationPercent > 70
                    ? 'warning'
                    : 'healthy'
              }`}
              style={{ width: `${clampedUtil}%` }}
            />
          </div>
        </div>
      </section>

      <div className="summary-grid">
        <SummaryCard
          title="Total Funds Added"
          value={maskVal(formatINRFromPaise(summary.totalFundsPaise))}
          subtitle={`${summary.totalFundsCount} fund entries`}
          icon={ArrowDownCircle}
          tone="income"
        />
        <SummaryCard
          title="Total Money Spent"
          value={maskVal(formatINRFromPaise(summary.totalOutflowsPaise))}
          subtitle="Expenses + investments"
          icon={Wallet}
          tone="expense"
        />
        <SummaryCard
          title="Total Investments"
          value={maskVal(formatINRFromPaise(summary.totalInvestmentsPaise))}
          subtitle="Counted once in spent"
          icon={TrendingUp}
          tone="investment"
        />
        <SummaryCard
          title="Total Transactions"
          value={summary.totalTransactionsCount}
          subtitle={`${summary.completedTransactionsCount} completed`}
          icon={Receipt}
          tone="neutral"
        />
      </div>

      <div className="charts-grid">
        <div className="card">
          <h3 className="card-title">Monthly Funds vs Spending Overview</h3>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={monthlyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="month" stroke="var(--text-muted)" />
                <YAxis stroke="var(--text-muted)" />
                <Tooltip
                  formatter={(val) => `₹${Number(val).toLocaleString('en-IN')}`}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-color)',
                    color: 'var(--text-primary)',
                  }}
                />
                <Legend />
                <Bar dataKey="Funds" fill="#16a34a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Spent" fill="#dc2626" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Investments" fill="#7c3aed" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h3 className="card-title">Category-wise Expense Breakdown</h3>
          {pieData.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="No expenses recorded yet"
              description="Add a manual expense or scan a UPI screenshot to see your category breakdown."
            />
          ) : (
            <div className="chart-box">
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={95}
                    paddingAngle={2}
                  >
                    {pieData.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={CHART_COLORS[idx % CHART_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val) => `₹${Number(val).toLocaleString('en-IN')}`}
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-color)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="recent-header">
          <h3 className="card-title" style={{ margin: 0 }}>
            Recent Transactions
          </h3>
          <Link to="/transactions" className="btn btn-ghost btn-sm">
            View All
          </Link>
        </div>
        {recentTransactions.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No recent transactions"
            description="Your latest expenses and investments will appear here."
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
                  </tr>
                </thead>
                <tbody>
                  {recentTransactions.map((tx) => (
                    <tr key={tx._id}>
                      <td>{formatDate(tx.date)}</td>
                      <td>{tx.recipient}</td>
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mobile-card-list">
              {recentTransactions.map((tx) => (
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
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

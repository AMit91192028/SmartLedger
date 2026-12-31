import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Wallet,
  ArrowDownCircle,
  ArrowUpCircle,
  TrendingUp,
  Scale,
  Receipt,
  ScanLine,
  Plus,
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
import { useToast } from '../../context/ToastContext';
import SummaryCard from '../../components/Common/SummaryCard';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import StatusBadge from '../../components/Common/StatusBadge';
import EmptyState from '../../components/Common/EmptyState';
import { formatDate, formatINRFromPaise, paiseToRupees } from '../../utils/formatters';
import { CHART_COLORS } from '../../utils/constants';
import './DashboardPage.css';

export default function DashboardPage() {
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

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

  return (
    <div className="dashboard-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Financial Dashboard</h1>
          <p className="page-subtitle">
            Real-time overview of your funds, expenses, and investment outflows
          </p>
        </div>
        <div className="dashboard-quick-actions">
          <Link to="/funds" className="btn btn-secondary">
            <Plus size={16} />
            <span>Add Funds</span>
          </Link>
          <Link to="/expenses" className="btn btn-secondary">
            <Plus size={16} />
            <span>Add Expense</span>
          </Link>
          <Link to="/scanner" className="btn btn-primary">
            <ScanLine size={16} />
            <span>Scan UPI</span>
          </Link>
        </div>
      </div>

      <div className="summary-grid">
        <SummaryCard
          title="Total Available Funds"
          value={formatINRFromPaise(summary.totalFundsPaise)}
          subtitle={`From ${summary.totalFundsCount} fund entries`}
          icon={Wallet}
          tone="income"
        />
        <SummaryCard
          title="Total Funds Added"
          value={formatINRFromPaise(summary.totalFundsPaise)}
          subtitle="Confirmed incoming inflows"
          icon={ArrowDownCircle}
          tone="income"
        />
        <SummaryCard
          title="Total Money Spent"
          value={formatINRFromPaise(summary.totalOutflowsPaise)}
          subtitle="Expenses + investments (counted once)"
          icon={ArrowUpCircle}
          tone="expense"
        />
        <SummaryCard
          title="Remaining Balance"
          value={formatINRFromPaise(summary.remainingBalancePaise)}
          subtitle={
            summary.remainingBalancePaise >= 0
              ? 'Healthy positive balance'
              : 'Outflows exceed available funds'
          }
          icon={Scale}
          tone={summary.remainingBalancePaise >= 0 ? 'primary' : 'expense'}
        />
        <SummaryCard
          title="Total Investments"
          value={formatINRFromPaise(summary.totalInvestmentsPaise)}
          subtitle="Included once in total spent"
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

      <div className="card utilization-card">
        <div className="utilization-header">
          <div>
            <h3 className="card-title" style={{ marginBottom: 4 }}>
              Available Funds Utilization
            </h3>
            <span className="utilization-caption">
              {formatINRFromPaise(summary.totalOutflowsPaise)} spent of{' '}
              {formatINRFromPaise(summary.totalFundsPaise)}
            </span>
          </div>
          <span className="utilization-percent">{summary.utilizationPercent}%</span>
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
          <div className="table-wrapper">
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
        )}
      </div>
    </div>
  );
}

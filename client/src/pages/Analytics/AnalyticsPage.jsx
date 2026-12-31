import { useEffect, useState, useCallback } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import EmptyState from '../../components/Common/EmptyState';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS, CHART_COLORS } from '../../utils/constants';
import { formatINRFromPaise, paiseToRupees } from '../../utils/formatters';
import './AnalyticsPage.css';

export default function AnalyticsPage() {
  const { toast } = useToast();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    category: 'all',
    paymentMethod: 'all',
  });

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/analytics/report', { params: filters });
      setReport(data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  if (loading) return <LoadingSpinner label="Crunching financial analytics..." />;
  if (!report) return null;

  const monthlyData = report.monthlySeries.map((m) => ({
    month: m.month,
    Funds: paiseToRupees(m.fundsPaise),
    Expenses: paiseToRupees(m.expensesPaise),
    Investments: paiseToRupees(m.investmentsPaise),
    Balance: paiseToRupees(m.remainingBalancePaise),
  }));

  const dailyData = report.dailySpending.map((d) => ({
    date: d.date,
    Spent: paiseToRupees(d.spentPaise),
    Investments: paiseToRupees(d.investmentsPaise),
  }));

  const categoryData = report.categoryBreakdown.map((c) => ({
    name: c.category,
    value: paiseToRupees(c.amountPaise),
  }));

  const recipientData = report.topRecipients.map((r) => ({
    recipient: r.recipient.length > 16 ? `${r.recipient.slice(0, 15)}…` : r.recipient,
    Amount: paiseToRupees(r.amountPaise),
  }));

  return (
    <div className="analytics-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Analytics &amp; Reports</h1>
          <p className="page-subtitle">
            Interactive visualizations of funds, spending trends, investments, and top recipients
          </p>
        </div>
      </div>

      <div className="card analytics-filter-card">
        <div className="filter-bar" style={{ marginBottom: 0 }}>
          <div className="form-field">
            <label className="form-label">Start Date</label>
            <input
              type="date"
              className="form-input"
              value={filters.startDate}
              onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value }))}
            />
          </div>
          <div className="form-field">
            <label className="form-label">End Date</label>
            <input
              type="date"
              className="form-input"
              value={filters.endDate}
              onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value }))}
            />
          </div>
          <div className="form-field">
            <label className="form-label">Category</label>
            <select
              className="form-select"
              value={filters.category}
              onChange={(e) => setFilters((p) => ({ ...p, category: e.target.value }))}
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
            <label className="form-label">Payment Method</label>
            <select
              className="form-select"
              value={filters.paymentMethod}
              onChange={(e) => setFilters((p) => ({ ...p, paymentMethod: e.target.value }))}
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
      </div>

      <div className="analytics-kpis">
        <div className="card">
          <div className="kpi-label">Filtered Funds</div>
          <div className="kpi-val amount-income">
            {formatINRFromPaise(report.summary.totalFundsPaise)}
          </div>
        </div>
        <div className="card">
          <div className="kpi-label">Filtered Outflows</div>
          <div className="kpi-val amount-expense">
            {formatINRFromPaise(report.summary.totalOutflowsPaise)}
          </div>
        </div>
        <div className="card">
          <div className="kpi-label">Investment Outflows</div>
          <div className="kpi-val amount-investment">
            {formatINRFromPaise(report.summary.totalInvestmentsPaise)}
          </div>
        </div>
        <div className="card">
          <div className="kpi-label">Net Balance</div>
          <div className="kpi-val">
            {formatINRFromPaise(report.summary.remainingBalancePaise)}
          </div>
        </div>
      </div>

      <div className="analytics-charts-grid">
        <div className="card">
          <h3 className="card-title">Monthly Funds vs Expenses &amp; Investments</h3>
          {monthlyData.length === 0 ? (
            <EmptyState icon={BarChart3} title="No monthly data" />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="month" stroke="var(--text-muted)" />
                <YAxis stroke="var(--text-muted)" />
                <Tooltip formatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`} />
                <Legend />
                <Bar dataKey="Funds" fill="#16a34a" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Expenses" fill="#dc2626" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Investments" fill="#7c3aed" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card">
          <h3 className="card-title">Remaining Balance Trend</h3>
          {monthlyData.length === 0 ? (
            <EmptyState icon={BarChart3} title="No balance trend data" />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="month" stroke="var(--text-muted)" />
                <YAxis stroke="var(--text-muted)" />
                <Tooltip formatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`} />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="Balance"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card">
          <h3 className="card-title">Daily Spending</h3>
          {dailyData.length === 0 ? (
            <EmptyState icon={BarChart3} title="No daily spending data" />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="date" stroke="var(--text-muted)" />
                <YAxis stroke="var(--text-muted)" />
                <Tooltip formatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`} />
                <Legend />
                <Bar dataKey="Spent" fill="#dc2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card">
          <h3 className="card-title">Category-wise Spending</h3>
          {categoryData.length === 0 ? (
            <EmptyState icon={BarChart3} title="No category data" />
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={categoryData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={95}
                >
                  {categoryData.map((entry, idx) => (
                    <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card analytics-full-card">
          <h3 className="card-title">Top Spending by Recipient</h3>
          {recipientData.length === 0 ? (
            <EmptyState icon={BarChart3} title="No recipient data" />
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={recipientData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis type="number" stroke="var(--text-muted)" />
                <YAxis type="category" dataKey="recipient" width={140} stroke="var(--text-muted)" />
                <Tooltip formatter={(v) => `₹${Number(v).toLocaleString('en-IN')}`} />
                <Bar dataKey="Amount" fill="#2563eb" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}

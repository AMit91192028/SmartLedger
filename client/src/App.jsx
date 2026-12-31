import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import AppLayout from './components/Layout/AppLayout';
import ToastContainer from './components/Common/ToastContainer';
import LoadingSpinner from './components/Common/LoadingSpinner';

import LoginPage from './pages/Login/LoginPage';
import RegisterPage from './pages/Register/RegisterPage';
import DashboardPage from './pages/Dashboard/DashboardPage';
import FundsPage from './pages/Funds/FundsPage';
import ExpensesPage from './pages/Expenses/ExpensesPage';
import InvestmentsPage from './pages/Investments/InvestmentsPage';
import ScannerPage from './pages/Scanner/ScannerPage';
import TransactionsPage from './pages/Transactions/TransactionsPage';
import BillGeneratorPage from './pages/BillGenerator/BillGeneratorPage';
import BillHistoryPage from './pages/BillHistory/BillHistoryPage';
import AnalyticsPage from './pages/Analytics/AnalyticsPage';
import SettingsPage from './pages/Settings/SettingsPage';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <LoadingSpinner label="Verifying session..." />;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function PublicOnlyRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <LoadingSpinner label="Loading..." />;
  }
  if (user) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

export default function App() {
  return (
    <>
      <ToastContainer />
      <Routes>
        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <LoginPage />
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicOnlyRoute>
              <RegisterPage />
            </PublicOnlyRoute>
          }
        />

        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="funds" element={<FundsPage />} />
          <Route path="expenses" element={<ExpensesPage />} />
          <Route path="investments" element={<InvestmentsPage />} />
          <Route path="scanner" element={<ScannerPage />} />
          <Route path="transactions" element={<TransactionsPage />} />
          <Route path="bills/new" element={<BillGeneratorPage />} />
          <Route path="bills/history" element={<BillHistoryPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </>
  );
}

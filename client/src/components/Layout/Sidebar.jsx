import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Wallet,
  Receipt,
  TrendingUp,
  ScanLine,
  History,
  FileText,
  FolderClock,
  BarChart3,
  Settings,
  X,
  IndianRupee,
} from 'lucide-react';
import './Sidebar.css';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/funds', label: 'Fund Management', icon: Wallet },
  { to: '/expenses', label: 'Expense Management', icon: Receipt },
  { to: '/investments', label: 'Investment Tracking', icon: TrendingUp },
  { to: '/scanner', label: 'AI UPI Scanner', icon: ScanLine },
  { to: '/transactions', label: 'Transaction History', icon: History },
  { to: '/bills/new', label: 'Bill Generator', icon: FileText },
  { to: '/bills/history', label: 'Bill History', icon: FolderClock },
  { to: '/analytics', label: 'Analytics & Reports', icon: BarChart3 },
  { to: '/settings', label: 'Profile & Settings', icon: Settings },
];

export default function Sidebar({ open, onClose }) {
  return (
    <>
      {open && <div className="sidebar-backdrop no-print" onClick={onClose} />}
      <aside className={`sidebar no-print ${open ? 'sidebar-open' : ''}`}>
        <div className="sidebar-brand">
          <div className="sidebar-logo">
            <IndianRupee size={20} />
          </div>
          <div>
            <div className="sidebar-title">SmartLedger</div>
            <div className="sidebar-tagline">Expense & Investment</div>
          </div>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={onClose}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? 'sidebar-link-active' : ''}`
              }
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
}

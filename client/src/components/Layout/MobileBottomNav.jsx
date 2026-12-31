import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Wallet, ScanLine, Receipt, Menu } from 'lucide-react';
import './MobileBottomNav.css';

export default function MobileBottomNav({ onOpenMore }) {
  return (
    <nav className="mobile-bottom-nav no-print" aria-label="Mobile quick navigation">
      <NavLink
        to="/dashboard"
        className={({ isActive }) => `mbn-item ${isActive ? 'mbn-active' : ''}`}
      >
        <LayoutDashboard size={20} />
        <span>Home</span>
      </NavLink>

      <NavLink
        to="/funds"
        className={({ isActive }) => `mbn-item ${isActive ? 'mbn-active' : ''}`}
      >
        <Wallet size={20} />
        <span>Funds</span>
      </NavLink>

      <NavLink
        to="/scanner"
        className={({ isActive }) => `mbn-scan-btn ${isActive ? 'mbn-scan-active' : ''}`}
      >
        <div className="mbn-scan-circle">
          <ScanLine size={22} />
        </div>
        <span>Scan UPI</span>
      </NavLink>

      <NavLink
        to="/expenses"
        className={({ isActive }) => `mbn-item ${isActive ? 'mbn-active' : ''}`}
      >
        <Receipt size={20} />
        <span>Expenses</span>
      </NavLink>

      <button type="button" className="mbn-item mbn-more-btn" onClick={onOpenMore}>
        <Menu size={20} />
        <span>More</span>
      </button>
    </nav>
  );
}

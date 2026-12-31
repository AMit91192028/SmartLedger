import { Menu, Sun, Moon, LogOut, User as UserIcon, IndianRupee } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import './Header.css';

export default function Header({ onMenuClick }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="app-header no-print">
      <button
        type="button"
        className="header-menu-btn"
        onClick={onMenuClick}
        aria-label="Open navigation"
      >
        <Menu size={20} />
      </button>

      <div className="header-mobile-brand">
        <span className="header-mobile-logo">
          <IndianRupee size={15} />
        </span>
        <span className="header-mobile-title">SmartLedger</span>
      </div>

      <div className="header-spacer" />

      <div className="header-actions">
        <button
          type="button"
          className="header-icon-btn"
          onClick={toggleTheme}
          title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          aria-label="Toggle theme"
        >
          {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
        </button>

        <div className="header-user">
          <span className="header-user-avatar">
            <UserIcon size={15} />
          </span>
          <span className="header-user-name">{user?.name || 'User'}</span>
        </div>

        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={logout}
          title="Log out"
        >
          <LogOut size={16} />
          <span className="header-logout-text">Logout</span>
        </button>
      </div>
    </header>
  );
}

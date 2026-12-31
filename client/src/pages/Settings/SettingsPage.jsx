import { useState } from 'react';
import { Save, Download, Trash2, Sun, Moon } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import ConfirmDialog from '../../components/Common/ConfirmDialog';
import './SettingsPage.css';

export default function SettingsPage() {
  const { user, setUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();

  const [form, setForm] = useState({
    name: user?.name || '',
    businessName: user?.businessName || '',
    phone: user?.phone || '',
  });
  const [saving, setSaving] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/user/profile', {
        ...form,
        preferences: { theme },
      });
      setUser(data.user);
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportAll = async () => {
    try {
      const { data } = await api.get('/user/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `smartledger-export-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success('Your data export has been downloaded.');
    } catch {
      toast.error('Failed to export data.');
    }
  };

  const handleDeleteAllData = async () => {
    try {
      await api.delete('/user/financial-data');
      toast.success('All funds, transactions, and bills have been deleted.');
      setConfirmWipe(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete financial data.');
    }
  };

  return (
    <div className="settings-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Profile &amp; Settings</h1>
          <p className="page-subtitle">Manage your account details, appearance, and data privacy</p>
        </div>
      </div>

      <div className="settings-grid">
        <div className="card">
          <h3 className="card-title">Account Profile</h3>
          <form className="settings-form" onSubmit={handleSaveProfile}>
            <div className="form-field">
              <label className="form-label">Email Address</label>
              <input type="email" className="form-input" value={user?.email || ''} disabled />
            </div>

            <div className="form-field">
              <label className="form-label">Full Name *</label>
              <input
                type="text"
                className="form-input"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label">Business / Statement Name</label>
              <input
                type="text"
                className="form-input"
                value={form.businessName}
                onChange={(e) => setForm((p) => ({ ...p, businessName: e.target.value }))}
              />
            </div>

            <div className="form-field">
              <label className="form-label">Phone Number</label>
              <input
                type="text"
                className="form-input"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={16} />
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </form>
        </div>

        <div className="settings-side-stack">
          <div className="card">
            <h3 className="card-title">Appearance</h3>
            <p className="settings-desc">
              Switch between light and dark mode for comfortable viewing.
            </p>
            <button type="button" className="btn btn-secondary" onClick={toggleTheme}>
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              <span>Switch to {theme === 'light' ? 'Dark' : 'Light'} Mode</span>
            </button>
          </div>

          <div className="card">
            <h3 className="card-title">Data &amp; Privacy</h3>
            <p className="settings-desc">
              Export a full JSON backup of your funds, transactions, and bills, or permanently erase your financial records.
            </p>
            <div className="settings-privacy-actions">
              <button type="button" className="btn btn-secondary" onClick={handleExportAll}>
                <Download size={16} />
                <span>Export All Data (JSON)</span>
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => setConfirmWipe(true)}
              >
                <Trash2 size={16} />
                <span>Delete All Financial Data</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmWipe}
        title="Delete All Financial Data"
        message="This will permanently delete all your funds, transactions, investments, and generated bills. Your account login will remain active. Continue?"
        confirmLabel="Yes, Delete Everything"
        onConfirm={handleDeleteAllData}
        onCancel={() => setConfirmWipe(false)}
      />
    </div>
  );
}

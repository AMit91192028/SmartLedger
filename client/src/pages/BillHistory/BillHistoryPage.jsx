import { useEffect, useState, useRef, useCallback } from 'react';
import { FolderClock, Eye, Download, Printer, Trash2 } from 'lucide-react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import LoadingSpinner from '../../components/Common/LoadingSpinner';
import EmptyState from '../../components/Common/EmptyState';
import ConfirmDialog from '../../components/Common/ConfirmDialog';
import BillPreview from '../../components/Bill/BillPreview';
import { formatDate, formatINRFromPaise } from '../../utils/formatters';
import './BillHistoryPage.css';

export default function BillHistoryPage() {
  const { toast } = useToast();
  const previewRef = useRef(null);
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeBill, setActiveBill] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadBills = useCallback(async () => {
    try {
      const { data } = await api.get('/bills');
      setBills(data.bills);
      if (data.bills.length > 0 && !activeBill) {
        setActiveBill(data.bills[0]);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load bill history.');
    } finally {
      setLoading(false);
    }
  }, [toast, activeBill]);

  useEffect(() => {
    loadBills();
  }, [loadBills]);

  const handleDownloadPdf = async () => {
    if (!previewRef.current || !activeBill) return;
    const canvas = await html2canvas(previewRef.current, {
      scale: 2,
      backgroundColor: '#ffffff',
      windowWidth: 1024,
    });
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF('p', 'mm', 'a4');
    const w = pdf.internal.pageSize.getWidth();
    const h = (canvas.height * w) / canvas.width;
    pdf.addImage(imgData, 'PNG', 0, 0, w, h);
    pdf.save(`${activeBill.billNumber}.pdf`);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/bills/${deleteTarget._id}`);
      toast.success('Bill deleted.');
      if (activeBill?._id === deleteTarget._id) setActiveBill(null);
      setDeleteTarget(null);
      loadBills();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete bill.');
    }
  };

  if (loading) return <LoadingSpinner label="Loading saved bills..." />;

  return (
    <div className="bill-history-page">
      <div className="page-header no-print">
        <div>
          <h1 className="page-title">Bill History</h1>
          <p className="page-subtitle">View, re-download, print, or delete generated expense statements</p>
        </div>
      </div>

      {bills.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={FolderClock}
            title="No bills generated yet"
            description="Create a statement from the Bill Generator page to see it archived here."
          />
        </div>
      ) : (
        <div className="bill-history-layout">
          <div className="card bill-list-card no-print">
            <h3 className="card-title">Saved Bills ({bills.length})</h3>
            <div className="bill-list">
              {bills.map((b) => (
                <div
                  key={b._id}
                  className={`bill-list-item ${activeBill?._id === b._id ? 'active' : ''}`}
                >
                  <div className="bill-list-info" onClick={() => setActiveBill(b)}>
                    <div className="bill-list-num">{b.billNumber}</div>
                    <div className="bill-list-title">{b.title}</div>
                    <div className="bill-list-meta">
                      {formatDate(b.generatedAt)} • {formatINRFromPaise(b.totalExpenditurePaise)}
                    </div>
                  </div>
                  <div className="bill-list-actions">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setActiveBill(b)}
                      title="Preview"
                    >
                      <Eye size={15} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setDeleteTarget(b)}
                      title="Delete"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bill-preview-pane">
            {activeBill && (
              <>
                <div className="bill-history-toolbar no-print">
                  <button type="button" className="btn btn-primary" onClick={handleDownloadPdf}>
                    <Download size={16} />
                    <span>Download PDF</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => window.print()}
                  >
                    <Printer size={16} />
                    <span>Print</span>
                  </button>
                </div>
                <BillPreview ref={previewRef} bill={activeBill} />
              </>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Saved Bill"
        message={`Delete bill ${deleteTarget?.billNumber} ("${deleteTarget?.title}")?`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

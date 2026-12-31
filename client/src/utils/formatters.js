const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function paiseToRupees(paise) {
  return Number((Number(paise || 0) / 100).toFixed(2));
}

export function formatINRFromPaise(paise) {
  return inrFormatter.format(paiseToRupees(paise));
}

export function formatINR(rupees) {
  return inrFormatter.format(Number(rupees || 0));
}

export function formatDate(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateInput(dateInput) {
  if (!dateInput) return new Date().toISOString().slice(0, 10);
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  return d.toISOString().slice(0, 10);
}

export function formatDateTime(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function exportTransactionsToCsv(transactions = [], filename = 'smartledger-transactions.csv') {
  const headers = [
    'Date',
    'Recipient',
    'Category',
    'Payment Method',
    'Amount (INR)',
    'Status',
    'Transaction ID',
    'Description',
  ];

  const escapeCsv = (val) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = transactions.map((tx) => [
    formatDate(tx.date),
    tx.recipient,
    tx.category,
    tx.paymentMethod,
    paiseToRupees(tx.amountPaise).toFixed(2),
    tx.status || 'completed',
    tx.transactionId || '',
    tx.description || '',
  ]);

  const csvContent = [headers, ...rows]
    .map((row) => row.map(escapeCsv).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

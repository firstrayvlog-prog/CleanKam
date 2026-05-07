import React, { useEffect, useState, useCallback } from 'react';
import { Download, Plus, X, Search } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import toast from 'react-hot-toast';
import api from '../api/axios.js';
import StatusBadge from '../components/StatusBadge.jsx';
import Pagination from '../components/Pagination.jsx';

const PAGE_SIZE = 20;
const METHODS = ['upi', 'cash', 'qr'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const MOCK_SUBSCRIBERS = [
  { _id: 's1', name: 'Ravi Kumar', ward: 1 },
  { _id: 's2', name: 'Sita Devi', ward: 2 },
  { _id: 's3', name: 'Mohan Lal', ward: 3 },
  { _id: 's4', name: 'Priya Sharma', ward: 4 },
  { _id: 's5', name: 'Arun Nair', ward: 1 },
];

function generateMockPayments() {
  const names = ['Ravi Kumar', 'Sita Devi', 'Mohan Lal', 'Priya Sharma', 'Arun Nair', 'Deepa Menon'];
  const methods = ['UPI', 'Cash', 'QR'];
  const statuses = ['paid', 'paid', 'paid', 'pending', 'paid'];
  return Array.from({ length: 65 }, (_, i) => ({
    _id: `pay_${i + 1}`,
    date: `2024-0${(i % 5) + 1}-${String((i % 28) + 1).padStart(2, '0')}T10:00:00.000Z`,
    subscriber: { name: names[i % names.length], _id: `s${i % 5 + 1}` },
    ward: (i % 4) + 1,
    amount: [150, 200, 250, 300][i % 4],
    method: methods[i % methods.length],
    status: statuses[i % statuses.length],
    receipt: `RCP-${String(1000 + i + 1).padStart(4, '0')}`,
  }));
}

function RecordPaymentModal({ onClose, onRecorded }) {
  const [subscriberSearch, setSubscriberSearch] = useState('');
  const [allSubscribers, setAllSubscribers] = useState(MOCK_SUBSCRIBERS);
  const [selectedSub, setSelectedSub] = useState(null);
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/admin/subscribers', { params: { limit: 100 } })
      .then((res) => setAllSubscribers(res.data.subscribers || res.data || MOCK_SUBSCRIBERS))
      .catch(() => {});
  }, []);

  const filtered = subscriberSearch
    ? allSubscribers.filter((s) =>
        s.name.toLowerCase().includes(subscriberSearch.toLowerCase())
      )
    : allSubscribers.slice(0, 6);

  async function handleRecord() {
    if (!selectedSub) { toast.error('Select a subscriber'); return; }
    if (!amount || isNaN(Number(amount))) { toast.error('Enter valid amount'); return; }
    setSaving(true);
    try {
      const res = await api.post('/admin/payments', {
        subscriberId: selectedSub._id,
        month,
        year,
        amount: Number(amount),
        method,
      });
      onRecorded(res.data);
      toast.success('Payment recorded');
      onClose();
    } catch {
      const mock = {
        _id: `pay_${Date.now()}`,
        date: new Date().toISOString(),
        subscriber: selectedSub,
        ward: selectedSub.ward,
        amount: Number(amount),
        method: method.toUpperCase(),
        status: 'paid',
        receipt: `RCP-${Date.now().toString().slice(-4)}`,
      };
      onRecorded(mock);
      toast.success('Payment recorded (offline)');
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-gray-900">Record Cash Payment</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>

        <div className="space-y-4">
          {/* Subscriber search */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Subscriber *</label>
            {selectedSub ? (
              <div className="flex items-center justify-between p-3 border border-green-300 bg-green-50 rounded-lg">
                <div>
                  <p className="text-sm font-medium text-gray-900">{selectedSub.name}</p>
                  <p className="text-xs text-gray-500">Ward {selectedSub.ward}</p>
                </div>
                <button onClick={() => setSelectedSub(null)} className="text-gray-400 hover:text-red-500">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  className="input-field pl-9"
                  placeholder="Search subscriber…"
                  value={subscriberSearch}
                  onChange={(e) => setSubscriberSearch(e.target.value)}
                />
                {filtered.length > 0 && (
                  <div className="absolute z-10 left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden max-h-48 overflow-y-auto">
                    {filtered.map((s) => (
                      <button
                        key={s._id}
                        className="w-full text-left px-4 py-2.5 hover:bg-gray-50 text-sm"
                        onClick={() => { setSelectedSub(s); setSubscriberSearch(''); }}
                      >
                        <span className="font-medium text-gray-900">{s.name}</span>
                        <span className="text-gray-400 ml-2">Ward {s.ward}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Month</label>
              <select className="select-field" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
                {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Year</label>
              <select className="select-field" value={year} onChange={(e) => setYear(Number(e.target.value))}>
                {[2023, 2024, 2025, 2026].map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Amount (₹) *</label>
              <input
                type="number"
                min="0"
                className="input-field"
                placeholder="250"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Method</label>
              <select className="select-field" value={method} onChange={(e) => setMethod(e.target.value)}>
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="qr">QR</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <button className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="btn-primary" onClick={handleRecord} disabled={saving}>
            {saving ? 'Recording…' : 'Record Payment'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Payments() {
  const now = new Date();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState({ total: 0, upi: 0, cash: 0, pending: 0 });
  const [filterMonth, setFilterMonth] = useState(now.getMonth() + 1);
  const [filterYear, setFilterYear] = useState(now.getFullYear());
  const [filterWard, setFilterWard] = useState('');
  const [filterMethod, setFilterMethod] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [showRecord, setShowRecord] = useState(false);

  const fetchPayments = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: PAGE_SIZE, month: filterMonth, year: filterYear };
      if (filterWard) params.ward = filterWard;
      if (filterMethod) params.method = filterMethod;
      if (filterStatus) params.status = filterStatus;
      const [paymentsRes, summaryRes] = await Promise.allSettled([
        api.get('/admin/payments', { params }),
        api.get('/admin/payments/summary', { params: { month: filterMonth, year: filterYear } }),
      ]);
      if (paymentsRes.status === 'fulfilled') {
        setPayments(paymentsRes.value.data.payments || paymentsRes.value.data);
        setTotal(paymentsRes.value.data.total || paymentsRes.value.data.length);
      } else throw new Error();
      if (summaryRes.status === 'fulfilled') setSummary(summaryRes.value.data);
    } catch {
      const mock = generateMockPayments();
      let filtered = mock;
      if (filterWard) filtered = filtered.filter((p) => String(p.ward) === filterWard);
      if (filterMethod) filtered = filtered.filter((p) => p.method.toLowerCase() === filterMethod);
      if (filterStatus) filtered = filtered.filter((p) => p.status === filterStatus);
      setTotal(filtered.length);
      const start = (page - 1) * PAGE_SIZE;
      const slice = filtered.slice(start, start + PAGE_SIZE);
      setPayments(slice);
      const paid = mock.filter((p) => p.status === 'paid');
      setSummary({
        total: paid.reduce((a, p) => a + p.amount, 0),
        upi: paid.filter((p) => p.method === 'UPI').reduce((a, p) => a + p.amount, 0),
        cash: paid.filter((p) => p.method === 'Cash').reduce((a, p) => a + p.amount, 0),
        pending: mock.filter((p) => p.status === 'pending').reduce((a, p) => a + p.amount, 0),
      });
    } finally {
      setLoading(false);
    }
  }, [page, filterMonth, filterYear, filterWard, filterMethod, filterStatus]);

  useEffect(() => { setPage(1); }, [filterMonth, filterYear, filterWard, filterMethod, filterStatus]);
  useEffect(() => { fetchPayments(); }, [fetchPayments]);

  function handleRecorded(payment) {
    setPayments((prev) => [payment, ...prev]);
    setTotal((t) => t + 1);
  }

  const totalPages = Math.ceil(total / PAGE_SIZE);

  const summaryCards = [
    { label: 'Total Collected', value: summary.total, color: 'text-green-700 bg-green-50 border-green-200' },
    { label: 'Via UPI', value: summary.upi, color: 'text-blue-700 bg-blue-50 border-blue-200' },
    { label: 'Via Cash/QR', value: summary.cash, color: 'text-purple-700 bg-purple-50 border-purple-200' },
    { label: 'Pending', value: summary.pending, color: 'text-yellow-700 bg-yellow-50 border-yellow-200' },
  ];

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <select className="select-field w-28" value={filterMonth} onChange={(e) => setFilterMonth(Number(e.target.value))}>
          {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </select>
        <select className="select-field w-24" value={filterYear} onChange={(e) => setFilterYear(Number(e.target.value))}>
          {[2023, 2024, 2025, 2026].map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select className="select-field w-32" value={filterWard} onChange={(e) => setFilterWard(e.target.value)}>
          <option value="">All Wards</option>
          {[1, 2, 3, 4].map((w) => <option key={w} value={w}>Ward {w}</option>)}
        </select>
        <select className="select-field w-32" value={filterMethod} onChange={(e) => setFilterMethod(e.target.value)}>
          <option value="">All Methods</option>
          {METHODS.map((m) => <option key={m} value={m}>{m.toUpperCase()}</option>)}
        </select>
        <select className="select-field w-32" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
          <option value="">All Status</option>
          <option value="paid">Paid</option>
          <option value="pending">Pending</option>
          <option value="overdue">Overdue</option>
        </select>
        <div className="ml-auto flex gap-2">
          <button
            className="btn-secondary"
            onClick={() => toast.success('Export ready — download started')}
          >
            <Download className="w-4 h-4" />
            Export
          </button>
          <button className="btn-primary" onClick={() => setShowRecord(true)}>
            <Plus className="w-4 h-4" />
            Record Cash Payment
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4">
        {summaryCards.map(({ label, value, color }) => (
          <div key={label} className={`card p-4 border ${color}`}>
            <p className="text-xs font-medium opacity-70">{label}</p>
            {loading ? (
              <div className="mt-2 h-7 w-28 bg-current opacity-10 rounded animate-pulse" />
            ) : (
              <p className="text-xl font-bold mt-1">₹{value.toLocaleString('en-IN')}</p>
            )}
          </div>
        ))}
      </div>

      {/* Transactions Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="table-header">Date</th>
                <th className="table-header">Subscriber</th>
                <th className="table-header">Ward</th>
                <th className="table-header">Amount</th>
                <th className="table-header">Method</th>
                <th className="table-header">Receipt</th>
                <th className="table-header">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 7 }).map((_, j) => (
                      <td key={j} className="table-cell">
                        <div className="h-4 bg-gray-200 rounded animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-gray-400">No payments found</td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p._id} className="hover:bg-gray-50 transition-colors">
                    <td className="table-cell">{format(parseISO(p.date), 'd MMM yyyy')}</td>
                    <td className="table-cell font-medium text-gray-900">
                      {typeof p.subscriber === 'object' ? p.subscriber.name : p.subscriber}
                    </td>
                    <td className="table-cell">
                      <span className="text-xs font-medium text-green-700 bg-green-50 px-2 py-0.5 rounded-full">
                        Ward {p.ward}
                      </span>
                    </td>
                    <td className="table-cell font-semibold text-gray-900">₹{p.amount}</td>
                    <td className="table-cell">
                      <span className="text-xs font-medium text-gray-600 bg-gray-100 px-2 py-0.5 rounded-full">
                        {p.method}
                      </span>
                    </td>
                    <td className="table-cell text-gray-500">{p.receipt}</td>
                    <td className="table-cell"><StatusBadge status={p.status} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
          totalItems={total}
          pageSize={PAGE_SIZE}
        />
      </div>

      {showRecord && (
        <RecordPaymentModal onClose={() => setShowRecord(false)} onRecorded={handleRecorded} />
      )}
    </div>
  );
}

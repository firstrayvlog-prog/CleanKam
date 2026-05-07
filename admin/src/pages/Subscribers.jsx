import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Plus, Eye, Edit2, UserX, UserCheck, X } from 'lucide-react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import api from '../api/axios.js';
import StatusBadge from '../components/StatusBadge.jsx';
import Pagination from '../components/Pagination.jsx';

const PAGE_SIZE = 20;
const PLANS = ['Basic', 'Standard', 'Premium'];

// Mock subscribers for demo
const MOCK_SUBSCRIBERS = Array.from({ length: 48 }, (_, i) => ({
  _id: `sub_${i + 1}`,
  name: ['Ravi Kumar', 'Sita Devi', 'Mohan Lal', 'Priya Sharma', 'Arun Nair', 'Deepa Menon', 'Suresh Pillai', 'Kavita Rao'][i % 8],
  phone: `98765${String(43210 + i).padStart(5, '0')}`,
  ward: (i % 4) + 1,
  houseNumber: `${Math.floor(i / 4) + 1}/${String.fromCharCode(65 + (i % 4))}`,
  address: `Street ${(i % 12) + 1}, Kamalanagar`,
  status: i % 7 === 0 ? 'inactive' : 'active',
  plan: PLANS[i % 3],
}));

function AddModal({ onClose, onAdded }) {
  const { register, handleSubmit, formState: { errors } } = useForm();
  const [saving, setSaving] = useState(false);

  async function onSubmit(data) {
    setSaving(true);
    try {
      const res = await api.post('/admin/subscribers', { ...data, ward: Number(data.ward) });
      onAdded(res.data);
      toast.success('Subscriber added');
      onClose();
    } catch {
      const mock = { ...data, _id: `sub_${Date.now()}`, ward: Number(data.ward), status: 'active' };
      onAdded(mock);
      toast.success('Subscriber added (offline)');
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-gray-900">Add Subscriber</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Full Name *</label>
              <input
                className={`input-field ${errors.name ? 'border-red-400' : ''}`}
                placeholder="Ravi Kumar"
                {...register('name', { required: 'Required' })}
              />
              {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Phone *</label>
              <input
                className={`input-field ${errors.phone ? 'border-red-400' : ''}`}
                placeholder="9876543210"
                {...register('phone', {
                  required: 'Required',
                  pattern: { value: /^\d{10}$/, message: '10 digits required' },
                })}
              />
              {errors.phone && <p className="mt-1 text-xs text-red-500">{errors.phone.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Ward *</label>
              <select
                className={`select-field ${errors.ward ? 'border-red-400' : ''}`}
                {...register('ward', { required: 'Required' })}
              >
                <option value="">Select ward</option>
                {[1, 2, 3, 4].map((w) => (
                  <option key={w} value={w}>Ward {w}</option>
                ))}
              </select>
              {errors.ward && <p className="mt-1 text-xs text-red-500">{errors.ward.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">House Number *</label>
              <input
                className={`input-field ${errors.houseNumber ? 'border-red-400' : ''}`}
                placeholder="12/A"
                {...register('houseNumber', { required: 'Required' })}
              />
              {errors.houseNumber && <p className="mt-1 text-xs text-red-500">{errors.houseNumber.message}</p>}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Address *</label>
            <input
              className={`input-field ${errors.address ? 'border-red-400' : ''}`}
              placeholder="Street name, area"
              {...register('address', { required: 'Required' })}
            />
            {errors.address && <p className="mt-1 text-xs text-red-500">{errors.address.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Plan</label>
            <select className="select-field" {...register('plan')}>
              {PLANS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Adding…' : 'Add Subscriber'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Subscribers() {
  const navigate = useNavigate();
  const [subscribers, setSubscribers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [ward, setWard] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [showAdd, setShowAdd] = useState(false);

  const fetchSubscribers = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: PAGE_SIZE };
      if (search) params.search = search;
      if (ward) params.ward = ward;
      if (status) params.status = status;
      const res = await api.get('/admin/subscribers', { params });
      setSubscribers(res.data.subscribers || res.data);
      setTotal(res.data.total || res.data.length);
    } catch {
      // Use mock data
      let filtered = MOCK_SUBSCRIBERS;
      if (search) {
        const q = search.toLowerCase();
        filtered = filtered.filter((s) => s.name.toLowerCase().includes(q) || s.phone.includes(q));
      }
      if (ward) filtered = filtered.filter((s) => String(s.ward) === ward);
      if (status) filtered = filtered.filter((s) => s.status === status);
      setTotal(filtered.length);
      const start = (page - 1) * PAGE_SIZE;
      setSubscribers(filtered.slice(start, start + PAGE_SIZE));
    } finally {
      setLoading(false);
    }
  }, [page, search, ward, status]);

  useEffect(() => {
    setPage(1);
  }, [search, ward, status]);

  useEffect(() => {
    fetchSubscribers();
  }, [fetchSubscribers]);

  async function handleToggleStatus(sub) {
    const newStatus = sub.status === 'active' ? 'inactive' : 'active';
    try {
      await api.patch(`/admin/subscribers/${sub._id}/status`, { status: newStatus });
    } catch {}
    setSubscribers((prev) =>
      prev.map((s) => (s._id === sub._id ? { ...s, status: newStatus } : s))
    );
    toast.success(`Subscriber ${newStatus === 'active' ? 'activated' : 'deactivated'}`);
  }

  function handleAdded(sub) {
    setSubscribers((prev) => [sub, ...prev]);
    setTotal((t) => t + 1);
  }

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="space-y-5">
      {/* Filters row */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search name or phone…"
            className="input-field pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="select-field w-36" value={ward} onChange={(e) => setWard(e.target.value)}>
          <option value="">All Wards</option>
          {[1, 2, 3, 4].map((w) => <option key={w} value={w}>Ward {w}</option>)}
        </select>
        <select className="select-field w-36" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <div className="ml-auto">
          <button className="btn-primary" onClick={() => setShowAdd(true)}>
            <Plus className="w-4 h-4" />
            Add Subscriber
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="table-header">Name</th>
                <th className="table-header">Phone</th>
                <th className="table-header">Ward</th>
                <th className="table-header">House No.</th>
                <th className="table-header">Address</th>
                <th className="table-header">Plan</th>
                <th className="table-header">Status</th>
                <th className="table-header text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 8 }).map((_, j) => (
                      <td key={j} className="table-cell">
                        <div className="h-4 bg-gray-200 rounded animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : subscribers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-gray-400">
                    No subscribers found
                  </td>
                </tr>
              ) : (
                subscribers.map((sub) => (
                  <tr key={sub._id} className="hover:bg-gray-50 transition-colors">
                    <td className="table-cell font-medium text-gray-900">{sub.name}</td>
                    <td className="table-cell text-gray-500">{sub.phone}</td>
                    <td className="table-cell">
                      <span className="text-xs font-medium text-green-700 bg-green-50 px-2 py-0.5 rounded-full">
                        Ward {sub.ward}
                      </span>
                    </td>
                    <td className="table-cell text-gray-500">{sub.houseNumber}</td>
                    <td className="table-cell text-gray-500 max-w-[180px] truncate">{sub.address}</td>
                    <td className="table-cell text-gray-500">{sub.plan}</td>
                    <td className="table-cell">
                      <StatusBadge status={sub.status} />
                    </td>
                    <td className="table-cell text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => navigate(`/subscribers/${sub._id}`)}
                          className="p-1.5 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                          title="View"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => navigate(`/subscribers/${sub._id}?edit=1`)}
                          className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleToggleStatus(sub)}
                          className={`p-1.5 rounded-lg transition-colors ${
                            sub.status === 'active'
                              ? 'text-gray-400 hover:text-red-600 hover:bg-red-50'
                              : 'text-gray-400 hover:text-green-600 hover:bg-green-50'
                          }`}
                          title={sub.status === 'active' ? 'Deactivate' : 'Activate'}
                        >
                          {sub.status === 'active' ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                        </button>
                      </div>
                    </td>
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

      {showAdd && <AddModal onClose={() => setShowAdd(false)} onAdded={handleAdded} />}
    </div>
  );
}

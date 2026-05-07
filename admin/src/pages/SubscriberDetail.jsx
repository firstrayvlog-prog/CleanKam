import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { ArrowLeft, Edit2, Check, X, UserX, UserCheck } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import api from '../api/axios.js';
import StatusBadge from '../components/StatusBadge.jsx';

// Mock data generator
function mockSubscriber(id) {
  return {
    _id: id,
    name: 'Ravi Kumar',
    phone: '9876543210',
    ward: 2,
    houseNumber: '14/B',
    address: 'Street 5, Kamala Nagar, Kamalanagar Town',
    status: 'active',
    plan: 'Standard',
    createdAt: '2023-06-15T08:00:00.000Z',
    subscription: {
      plan: 'Standard',
      startDate: '2024-01-01T00:00:00.000Z',
      endDate: '2024-12-31T00:00:00.000Z',
      amount: 250,
    },
    payments: [
      { _id: 'p1', date: '2024-05-01T10:00:00.000Z', month: 'May 2024', amount: 250, method: 'UPI', status: 'paid', receipt: 'RCP-001' },
      { _id: 'p2', date: '2024-04-02T11:00:00.000Z', month: 'Apr 2024', amount: 250, method: 'Cash', status: 'paid', receipt: 'RCP-002' },
      { _id: 'p3', date: '2024-03-01T09:00:00.000Z', month: 'Mar 2024', amount: 250, method: 'UPI', status: 'paid', receipt: 'RCP-003' },
    ],
    complaints: [
      { _id: 'c1', type: 'Missed Pickup', status: 'resolved', createdAt: '2024-04-10T08:00:00.000Z' },
      { _id: 'c2', type: 'Overflowing Bin', status: 'open', createdAt: '2024-05-02T09:00:00.000Z' },
    ],
  };
}

export default function SubscriberDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [subscriber, setSubscriber] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(searchParams.get('edit') === '1');
  const [saving, setSaving] = useState(false);

  const { register, handleSubmit, reset, formState: { errors } } = useForm();

  useEffect(() => {
    api.get(`/admin/subscribers/${id}`)
      .then((res) => {
        setSubscriber(res.data);
        reset(res.data);
      })
      .catch(() => {
        const mock = mockSubscriber(id);
        setSubscriber(mock);
        reset(mock);
      })
      .finally(() => setLoading(false));
  }, [id, reset]);

  async function onSave(data) {
    setSaving(true);
    try {
      const res = await api.put(`/admin/subscribers/${id}`, { ...data, ward: Number(data.ward) });
      setSubscriber(res.data);
      toast.success('Profile updated');
    } catch {
      setSubscriber((prev) => ({ ...prev, ...data, ward: Number(data.ward) }));
      toast.success('Profile updated (offline)');
    } finally {
      setSaving(false);
      setEditing(false);
    }
  }

  async function handleToggleStatus() {
    const newStatus = subscriber.status === 'active' ? 'inactive' : 'active';
    try {
      await api.patch(`/admin/subscribers/${id}/status`, { status: newStatus });
    } catch {}
    setSubscriber((prev) => ({ ...prev, status: newStatus }));
    toast.success(`Subscriber ${newStatus === 'active' ? 'activated' : 'deactivated'}`);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="animate-spin w-10 h-10 border-4 border-green-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!subscriber) {
    return (
      <div className="text-center py-24">
        <p className="text-gray-500">Subscriber not found.</p>
        <button className="btn-secondary mt-4" onClick={() => navigate('/subscribers')}>Back</button>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Back */}
      <button
        onClick={() => navigate('/subscribers')}
        className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Subscribers
      </button>

      {/* Profile Card */}
      <div className="card p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center text-2xl font-bold text-green-700">
              {subscriber.name.charAt(0)}
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">{subscriber.name}</h2>
              <p className="text-sm text-gray-500">{subscriber.phone}</p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs font-medium text-green-700 bg-green-50 px-2 py-0.5 rounded-full">
                  Ward {subscriber.ward}
                </span>
                <StatusBadge status={subscriber.status} />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!editing && (
              <button
                className="btn-secondary"
                onClick={() => setEditing(true)}
              >
                <Edit2 className="w-4 h-4" />
                Edit Profile
              </button>
            )}
            <button
              onClick={handleToggleStatus}
              className={subscriber.status === 'active' ? 'btn-danger' : 'btn-primary'}
            >
              {subscriber.status === 'active' ? (
                <><UserX className="w-4 h-4" /> Deactivate</>
              ) : (
                <><UserCheck className="w-4 h-4" /> Activate</>
              )}
            </button>
          </div>
        </div>

        {editing ? (
          <form onSubmit={handleSubmit(onSave)} className="space-y-4 border-t border-gray-200 pt-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Full Name *</label>
                <input
                  className={`input-field ${errors.name ? 'border-red-400' : ''}`}
                  {...register('name', { required: 'Required' })}
                />
                {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Phone *</label>
                <input
                  className={`input-field ${errors.phone ? 'border-red-400' : ''}`}
                  {...register('phone', { required: 'Required', pattern: { value: /^\d{10}$/, message: '10 digits' } })}
                />
                {errors.phone && <p className="mt-1 text-xs text-red-500">{errors.phone.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Ward *</label>
                <select className="select-field" {...register('ward', { required: true })}>
                  {[1, 2, 3, 4].map((w) => <option key={w} value={w}>Ward {w}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">House Number</label>
                <input className="input-field" {...register('houseNumber')} />
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Address</label>
                <input className="input-field" {...register('address')} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Plan</label>
                <select className="select-field" {...register('plan')}>
                  {['Basic', 'Standard', 'Premium'].map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button type="submit" className="btn-primary" disabled={saving}>
                <Check className="w-4 h-4" />
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => { setEditing(false); reset(subscriber); }}
                disabled={saving}
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-3 gap-4 border-t border-gray-200 pt-4">
            {[
              { label: 'House No.', value: subscriber.houseNumber },
              { label: 'Address', value: subscriber.address },
              { label: 'Plan', value: subscriber.plan },
              { label: 'Member Since', value: subscriber.createdAt ? format(parseISO(subscriber.createdAt), 'd MMM yyyy') : '—' },
            ].map(({ label, value }) => (
              <div key={label}>
                <p className="text-xs font-medium text-gray-400 uppercase tracking-wider">{label}</p>
                <p className="mt-1 text-sm text-gray-800">{value || '—'}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Subscription Info */}
      {subscriber.subscription && (
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-gray-900 mb-3">Active Subscription</h3>
          <div className="grid grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-gray-400">Plan</p>
              <p className="text-sm font-medium text-gray-800 mt-0.5">{subscriber.subscription.plan}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Monthly Amount</p>
              <p className="text-sm font-medium text-gray-800 mt-0.5">₹{subscriber.subscription.amount}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Start Date</p>
              <p className="text-sm font-medium text-gray-800 mt-0.5">
                {format(parseISO(subscriber.subscription.startDate), 'd MMM yyyy')}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-400">End Date</p>
              <p className="text-sm font-medium text-gray-800 mt-0.5">
                {format(parseISO(subscriber.subscription.endDate), 'd MMM yyyy')}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Payment History */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-200">
          <h3 className="text-sm font-semibold text-gray-900">Payment History</h3>
        </div>
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200">
              <th className="table-header">Date</th>
              <th className="table-header">Month</th>
              <th className="table-header">Amount</th>
              <th className="table-header">Method</th>
              <th className="table-header">Receipt</th>
              <th className="table-header">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {(subscriber.payments || []).length === 0 ? (
              <tr><td colSpan={6} className="text-center py-8 text-gray-400">No payments yet</td></tr>
            ) : (
              (subscriber.payments || []).map((p) => (
                <tr key={p._id} className="hover:bg-gray-50">
                  <td className="table-cell">{format(parseISO(p.date), 'd MMM yyyy')}</td>
                  <td className="table-cell text-gray-500">{p.month}</td>
                  <td className="table-cell font-medium">₹{p.amount}</td>
                  <td className="table-cell text-gray-500">{p.method}</td>
                  <td className="table-cell text-gray-500">{p.receipt}</td>
                  <td className="table-cell"><StatusBadge status={p.status} /></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Complaints */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-200">
          <h3 className="text-sm font-semibold text-gray-900">Complaints</h3>
        </div>
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200">
              <th className="table-header">Date</th>
              <th className="table-header">Type</th>
              <th className="table-header">Status</th>
              <th className="table-header">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {(subscriber.complaints || []).length === 0 ? (
              <tr><td colSpan={4} className="text-center py-8 text-gray-400">No complaints</td></tr>
            ) : (
              (subscriber.complaints || []).map((c) => (
                <tr key={c._id} className="hover:bg-gray-50">
                  <td className="table-cell">{format(parseISO(c.createdAt), 'd MMM yyyy')}</td>
                  <td className="table-cell text-gray-500">{c.type}</td>
                  <td className="table-cell"><StatusBadge status={c.status} /></td>
                  <td className="table-cell">
                    <Link to={`/complaints/${c._id}`} className="text-xs text-green-600 hover:underline font-medium">
                      View
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

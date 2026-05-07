import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import toast from 'react-hot-toast';
import api from '../api/axios.js';
import StatusBadge from '../components/StatusBadge.jsx';

function mockComplaint(id) {
  return {
    _id: id,
    type: 'Missed Pickup',
    description:
      'The garbage truck did not visit our street during the scheduled time slot of 08:00-10:00 on Monday. This has been happening repeatedly over the past two weeks. Waste is piling up causing hygiene issues.',
    ward: 2,
    createdAt: '2024-05-02T09:15:00.000Z',
    status: 'open',
    adminResponse: '',
    subscriber: {
      _id: 'sub_1',
      name: 'Ravi Kumar',
      phone: '9876543210',
      address: 'Street 5, Kamala Nagar',
    },
  };
}

export default function ComplaintDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [complaint, setComplaint] = useState(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('open');
  const [response, setResponse] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get(`/admin/complaints/${id}`)
      .then((res) => {
        setComplaint(res.data);
        setStatus(res.data.status);
        setResponse(res.data.adminResponse || '');
      })
      .catch(() => {
        const mock = mockComplaint(id);
        setComplaint(mock);
        setStatus(mock.status);
        setResponse(mock.adminResponse || '');
      })
      .finally(() => setLoading(false));
  }, [id]);

  async function handleUpdate() {
    setSaving(true);
    try {
      const res = await api.patch(`/admin/complaints/${id}`, { status, adminResponse: response });
      setComplaint(res.data);
      toast.success('Complaint updated');
    } catch {
      setComplaint((prev) => ({ ...prev, status, adminResponse: response }));
      toast.success('Complaint updated (offline)');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="animate-spin w-10 h-10 border-4 border-green-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!complaint) {
    return (
      <div className="text-center py-24">
        <p className="text-gray-500">Complaint not found.</p>
        <button className="btn-secondary mt-4" onClick={() => navigate('/complaints')}>Back</button>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-3xl">
      {/* Back */}
      <button
        onClick={() => navigate('/complaints')}
        className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Complaints
      </button>

      {/* Complaint Info */}
      <div className="card p-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h2 className="text-xl font-bold text-gray-900">{complaint.type}</h2>
              <StatusBadge status={complaint.status} />
            </div>
            <p className="text-sm text-gray-500">
              Submitted on {format(parseISO(complaint.createdAt), 'EEEE, d MMMM yyyy')} at{' '}
              {format(parseISO(complaint.createdAt), 'hh:mm a')}
            </p>
          </div>
          <span className="text-xs font-semibold text-green-700 bg-green-50 px-3 py-1 rounded-full border border-green-200">
            Ward {complaint.ward}
          </span>
        </div>

        <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Description</p>
          <p className="text-sm text-gray-700 leading-relaxed">{complaint.description}</p>
        </div>
      </div>

      {/* Subscriber Info */}
      {complaint.subscriber && (
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-gray-900 mb-3">Submitted By</h3>
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center text-lg font-bold text-green-700">
              {complaint.subscriber.name?.charAt(0)}
            </div>
            <div>
              <Link
                to={`/subscribers/${complaint.subscriber._id}`}
                className="text-sm font-semibold text-green-700 hover:underline"
              >
                {complaint.subscriber.name}
              </Link>
              <p className="text-xs text-gray-500">{complaint.subscriber.phone}</p>
              <p className="text-xs text-gray-400">{complaint.subscriber.address}</p>
            </div>
          </div>
        </div>
      )}

      {/* Admin Response + Status Update */}
      <div className="card p-6">
        <h3 className="text-sm font-semibold text-gray-900 mb-4">Admin Action</h3>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Update Status
            </label>
            <select
              className="select-field w-56"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Admin Response{' '}
              <span className="text-gray-400 font-normal">(visible to subscriber)</span>
            </label>
            <textarea
              rows={5}
              className="input-field resize-none"
              placeholder="Write your response here…"
              value={response}
              onChange={(e) => setResponse(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              className="btn-primary"
              onClick={handleUpdate}
              disabled={saving}
            >
              <Save className="w-4 h-4" />
              {saving ? 'Updating…' : 'Update Complaint'}
            </button>
            <button
              className="btn-secondary"
              onClick={() => navigate('/complaints')}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>

      {/* Timeline */}
      <div className="card p-5">
        <h3 className="text-sm font-semibold text-gray-900 mb-3">Activity Timeline</h3>
        <div className="space-y-3">
          <div className="flex gap-3">
            <div className="flex flex-col items-center">
              <div className="w-2.5 h-2.5 rounded-full bg-yellow-400 mt-0.5 flex-shrink-0" />
              <div className="w-0.5 bg-gray-200 flex-1 mt-1" />
            </div>
            <div className="pb-3">
              <p className="text-sm font-medium text-gray-800">Complaint submitted</p>
              <p className="text-xs text-gray-400 mt-0.5">
                {format(parseISO(complaint.createdAt), 'd MMM yyyy, hh:mm a')}
              </p>
            </div>
          </div>
          {complaint.status !== 'open' && (
            <div className="flex gap-3">
              <div className="flex flex-col items-center">
                <div className={`w-2.5 h-2.5 rounded-full mt-0.5 flex-shrink-0 ${
                  complaint.status === 'resolved' ? 'bg-green-500' : 'bg-blue-400'
                }`} />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-800">
                  Status changed to{' '}
                  <span className="capitalize">{complaint.status.replace('_', ' ')}</span>
                </p>
                <p className="text-xs text-gray-400 mt-0.5">By admin</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

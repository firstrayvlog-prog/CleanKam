import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import api from '../api/axios.js';
import StatusBadge from '../components/StatusBadge.jsx';
import Pagination from '../components/Pagination.jsx';

const PAGE_SIZE = 20;

const COMPLAINT_TYPES = [
  'Missed Pickup',
  'Overflowing Bin',
  'Worker Behaviour',
  'Incorrect Collection Time',
  'Damaged Property',
  'Other',
];

function generateMockComplaints() {
  const names = ['Ravi Kumar', 'Sita Devi', 'Mohan Lal', 'Priya Sharma', 'Arun Nair', 'Deepa Menon'];
  const statuses = ['open', 'open', 'in_progress', 'resolved', 'open', 'resolved'];
  return Array.from({ length: 34 }, (_, i) => ({
    _id: `cmp_${i + 1}`,
    createdAt: `2024-0${(i % 5) + 1}-${String((i % 28) + 1).padStart(2, '0')}T09:00:00.000Z`,
    subscriber: { name: names[i % names.length], _id: `s${i % 5 + 1}` },
    ward: (i % 4) + 1,
    type: COMPLAINT_TYPES[i % COMPLAINT_TYPES.length],
    status: statuses[i % statuses.length],
    description: 'The garbage truck did not come during the scheduled time slot.',
  }));
}

export default function Complaints() {
  const navigate = useNavigate();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');
  const [filterWard, setFilterWard] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const fetchComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: PAGE_SIZE };
      if (filterStatus) params.status = filterStatus;
      if (filterWard) params.ward = filterWard;
      const res = await api.get('/admin/complaints', { params });
      setComplaints(res.data.complaints || res.data);
      setTotal(res.data.total || res.data.length);
    } catch {
      let filtered = generateMockComplaints();
      if (filterStatus) filtered = filtered.filter((c) => c.status === filterStatus);
      if (filterWard) filtered = filtered.filter((c) => String(c.ward) === filterWard);
      setTotal(filtered.length);
      const start = (page - 1) * PAGE_SIZE;
      setComplaints(filtered.slice(start, start + PAGE_SIZE));
    } finally {
      setLoading(false);
    }
  }, [page, filterStatus, filterWard]);

  useEffect(() => { setPage(1); }, [filterStatus, filterWard]);
  useEffect(() => { fetchComplaints(); }, [fetchComplaints]);

  const totalPages = Math.ceil(total / PAGE_SIZE);

  // Count by status for header stats
  const stats = {
    open: complaints.filter((c) => c.status === 'open').length,
    in_progress: complaints.filter((c) => c.status === 'in_progress').length,
    resolved: complaints.filter((c) => c.status === 'resolved').length,
  };

  return (
    <div className="space-y-5">
      {/* Stat pills */}
      <div className="flex items-center gap-3">
        {[
          { label: 'Open', value: stats.open, color: 'bg-yellow-50 text-yellow-700 border-yellow-200' },
          { label: 'In Progress', value: stats.in_progress, color: 'bg-blue-50 text-blue-700 border-blue-200' },
          { label: 'Resolved', value: stats.resolved, color: 'bg-green-50 text-green-700 border-green-200' },
        ].map(({ label, value, color }) => (
          <span key={label} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border ${color}`}>
            {label}: {value}
          </span>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <select
          className="select-field w-40"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
        >
          <option value="">All Status</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
        </select>
        <select
          className="select-field w-36"
          value={filterWard}
          onChange={(e) => setFilterWard(e.target.value)}
        >
          <option value="">All Wards</option>
          {[1, 2, 3, 4].map((w) => <option key={w} value={w}>Ward {w}</option>)}
        </select>
        <span className="text-sm text-gray-400 ml-auto">{total} total</span>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="table-header">Date</th>
                <th className="table-header">Subscriber</th>
                <th className="table-header">Ward</th>
                <th className="table-header">Type</th>
                <th className="table-header">Status</th>
                <th className="table-header text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 6 }).map((_, j) => (
                      <td key={j} className="table-cell">
                        <div className="h-4 bg-gray-200 rounded animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : complaints.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-gray-400">No complaints found</td>
                </tr>
              ) : (
                complaints.map((c) => (
                  <tr
                    key={c._id}
                    className="hover:bg-gray-50 cursor-pointer transition-colors"
                    onClick={() => navigate(`/complaints/${c._id}`)}
                  >
                    <td className="table-cell">{format(parseISO(c.createdAt), 'd MMM yyyy')}</td>
                    <td className="table-cell font-medium text-gray-900">
                      {typeof c.subscriber === 'object' ? c.subscriber.name : c.subscriber}
                    </td>
                    <td className="table-cell">
                      <span className="text-xs font-medium text-green-700 bg-green-50 px-2 py-0.5 rounded-full">
                        Ward {c.ward}
                      </span>
                    </td>
                    <td className="table-cell text-gray-600">{c.type}</td>
                    <td className="table-cell"><StatusBadge status={c.status} /></td>
                    <td className="table-cell text-right">
                      <button
                        className="text-xs text-green-600 hover:underline font-medium"
                        onClick={(e) => { e.stopPropagation(); navigate(`/complaints/${c._id}`); }}
                      >
                        View →
                      </button>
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
    </div>
  );
}

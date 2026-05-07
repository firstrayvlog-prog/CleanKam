import React from 'react';

const variants = {
  // Complaint statuses
  open: 'bg-yellow-100 text-yellow-800 border border-yellow-200',
  in_progress: 'bg-blue-100 text-blue-800 border border-blue-200',
  resolved: 'bg-green-100 text-green-800 border border-green-200',
  closed: 'bg-gray-100 text-gray-700 border border-gray-200',

  // Subscriber statuses
  active: 'bg-green-100 text-green-800 border border-green-200',
  inactive: 'bg-red-100 text-red-700 border border-red-200',

  // Payment statuses
  paid: 'bg-green-100 text-green-800 border border-green-200',
  pending: 'bg-yellow-100 text-yellow-800 border border-yellow-200',
  failed: 'bg-red-100 text-red-700 border border-red-200',
  overdue: 'bg-orange-100 text-orange-800 border border-orange-200',

  // Pickup statuses
  completed: 'bg-green-100 text-green-800 border border-green-200',
  missed: 'bg-red-100 text-red-700 border border-red-200',
  scheduled: 'bg-blue-100 text-blue-800 border border-blue-200',
};

const labels = {
  open: 'Open',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  closed: 'Closed',
  active: 'Active',
  inactive: 'Inactive',
  paid: 'Paid',
  pending: 'Pending',
  failed: 'Failed',
  overdue: 'Overdue',
  completed: 'Completed',
  missed: 'Missed',
  scheduled: 'Scheduled',
};

export default function StatusBadge({ status, className = '' }) {
  const key = (status || '').toLowerCase().replace(/\s+/g, '_');
  const colorClass = variants[key] || 'bg-gray-100 text-gray-700 border border-gray-200';
  const label = labels[key] || status || '—';

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${colorClass} ${className}`}
    >
      {label}
    </span>
  );
}

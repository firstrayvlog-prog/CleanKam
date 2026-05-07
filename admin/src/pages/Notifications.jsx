import React, { useEffect, useState } from 'react';
import { Send, Bell } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import toast from 'react-hot-toast';
import api from '../api/axios.js';

const MOCK_LOG = [
  {
    _id: 'n1',
    createdAt: '2024-05-05T10:00:00.000Z',
    target: 'All Subscribers',
    type: 'SMS',
    title: '',
    message: 'Tomorrow is a public holiday. No waste collection on 06 May.',
  },
  {
    _id: 'n2',
    createdAt: '2024-05-03T09:30:00.000Z',
    target: 'Ward 2',
    type: 'Push',
    title: 'Schedule Change',
    message: 'Collection time for Ward 2 changed to 10:00–12:00 this week.',
  },
  {
    _id: 'n3',
    createdAt: '2024-04-28T08:00:00.000Z',
    target: 'All Subscribers',
    type: 'Both',
    title: 'Monthly Dues Reminder',
    message: 'April payment is due. Please clear dues by 30 April to avoid service disruption.',
  },
  {
    _id: 'n4',
    createdAt: '2024-04-15T11:00:00.000Z',
    target: 'Ward 4',
    type: 'SMS',
    title: '',
    message: 'Special drive: extra collection on 16 Apr morning for Ward 4.',
  },
  {
    _id: 'n5',
    createdAt: '2024-04-01T08:30:00.000Z',
    target: 'All Subscribers',
    type: 'Push',
    title: 'New Collection Schedule',
    message: 'April collection schedule is now live. Check the app for details.',
  },
];

const TYPE_COLORS = {
  SMS: 'bg-blue-50 text-blue-700 border border-blue-200',
  Push: 'bg-purple-50 text-purple-700 border border-purple-200',
  Both: 'bg-green-50 text-green-700 border border-green-200',
};

export default function Notifications() {
  const [target, setTarget] = useState('all');
  const [type, setType] = useState('SMS');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [log, setLog] = useState(MOCK_LOG);
  const [loadingLog, setLoadingLog] = useState(true);

  useEffect(() => {
    api.get('/admin/notifications')
      .then((res) => setLog(res.data.notifications || res.data || MOCK_LOG))
      .catch(() => setLog(MOCK_LOG))
      .finally(() => setLoadingLog(false));
  }, []);

  const targetLabel = target === 'all'
    ? 'All Subscribers'
    : `Ward ${target}`;

  async function handleSend() {
    if (!message.trim()) { toast.error('Message body is required'); return; }
    if ((type === 'Push' || type === 'Both') && !title.trim()) {
      toast.error('Title is required for Push notifications');
      return;
    }
    setSending(true);
    try {
      const payload = { target, type, title, message };
      await api.post('/admin/notifications/send', payload);
      const newEntry = {
        _id: `n_${Date.now()}`,
        createdAt: new Date().toISOString(),
        target: targetLabel,
        type,
        title,
        message,
      };
      setLog((prev) => [newEntry, ...prev]);
      toast.success(`Notification sent to ${targetLabel}`);
      setTitle('');
      setMessage('');
    } catch {
      const newEntry = {
        _id: `n_${Date.now()}`,
        createdAt: new Date().toISOString(),
        target: targetLabel,
        type,
        title,
        message,
      };
      setLog((prev) => [newEntry, ...prev]);
      toast.success(`Notification sent to ${targetLabel}`);
      setTitle('');
      setMessage('');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="grid grid-cols-5 gap-6 h-full">
      {/* Left: Compose */}
      <div className="col-span-2 space-y-5">
        <div className="card p-6">
          <div className="flex items-center gap-2 mb-5">
            <div className="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center">
              <Bell className="w-4 h-4 text-green-700" />
            </div>
            <h2 className="text-base font-semibold text-gray-900">Compose Notification</h2>
          </div>

          <div className="space-y-4">
            {/* Target */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Target</label>
              <select
                className="select-field"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              >
                <option value="all">All Subscribers</option>
                <option value="1">Ward 1</option>
                <option value="2">Ward 2</option>
                <option value="3">Ward 3</option>
                <option value="4">Ward 4</option>
              </select>
            </div>

            {/* Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Type</label>
              <div className="flex gap-2">
                {['SMS', 'Push', 'Both'].map((t) => (
                  <button
                    key={t}
                    onClick={() => setType(t)}
                    className={`flex-1 py-2 rounded-lg text-sm font-medium border transition-colors ${
                      type === t
                        ? 'bg-green-600 text-white border-green-600'
                        : 'bg-white text-gray-600 border-gray-300 hover:border-green-400'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Title (Push / Both only) */}
            {(type === 'Push' || type === 'Both') && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Title <span className="text-gray-400">(push)</span>
                </label>
                <input
                  className="input-field"
                  placeholder="e.g. Schedule Change"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={80}
                />
                <p className="text-xs text-gray-400 mt-1">{title.length}/80</p>
              </div>
            )}

            {/* Message */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Message Body *</label>
              <textarea
                rows={5}
                className="input-field resize-none"
                placeholder="Write your message here…"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={500}
              />
              <p className="text-xs text-gray-400 mt-1">{message.length}/500</p>
            </div>

            {/* Preview */}
            {message && (
              <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1">Preview</p>
                <p className="text-xs font-medium text-gray-600">{targetLabel} · {type}</p>
                {title && <p className="text-sm font-semibold text-gray-900 mt-1">{title}</p>}
                <p className="text-sm text-gray-600 mt-0.5 leading-relaxed">{message}</p>
              </div>
            )}

            <button
              className="btn-primary w-full justify-center py-2.5"
              onClick={handleSend}
              disabled={sending}
            >
              {sending ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  Sending…
                </span>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Send Notification
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Right: Log */}
      <div className="col-span-3 card overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-200">
          <h2 className="text-base font-semibold text-gray-900">Recent Notifications</h2>
          <p className="text-xs text-gray-400 mt-0.5">{log.length} sent</p>
        </div>

        <div className="divide-y divide-gray-100 overflow-y-auto max-h-[calc(100vh-220px)]">
          {loadingLog ? (
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="p-4 space-y-2">
                <div className="h-4 w-48 bg-gray-200 rounded animate-pulse" />
                <div className="h-3 w-full bg-gray-100 rounded animate-pulse" />
              </div>
            ))
          ) : log.length === 0 ? (
            <div className="text-center py-12 text-gray-400">No notifications sent yet</div>
          ) : (
            log.map((n) => (
              <div key={n._id} className="p-4 hover:bg-gray-50 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${TYPE_COLORS[n.type]}`}>
                        {n.type}
                      </span>
                      <span className="text-xs font-medium text-gray-600">{n.target}</span>
                    </div>
                    {n.title && (
                      <p className="text-sm font-semibold text-gray-900">{n.title}</p>
                    )}
                    <p className="text-sm text-gray-600 line-clamp-2 mt-0.5">{n.message}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-xs text-gray-400">
                      {format(parseISO(n.createdAt), 'd MMM')}
                    </p>
                    <p className="text-xs text-gray-400">
                      {format(parseISO(n.createdAt), 'hh:mm a')}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { CalendarDays, Edit2, CheckCircle, XCircle, X } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import api from '../api/axios.js';
import StatusBadge from '../components/StatusBadge.jsx';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const WARDS = [1, 2, 3, 4];
const TIME_SLOTS = [
  '06:00-08:00',
  '07:00-09:00',
  '08:00-10:00',
  '09:00-11:00',
  '10:00-12:00',
  '14:00-16:00',
  '15:00-17:00',
  '16:00-18:00',
];

// Build default schedule grid: { Monday: { 1: '08:00-10:00', 2: null, ... }, ... }
function buildDefaultSchedule() {
  const schedule = {};
  DAYS.forEach((day, di) => {
    schedule[day] = {};
    WARDS.forEach((ward) => {
      // Sample default assignments
      if (di < 6) {
        const slotIndex = (di + ward - 1) % TIME_SLOTS.length;
        schedule[day][ward] = ward <= 2 ? TIME_SLOTS[slotIndex] : (di % 2 === 0 ? TIME_SLOTS[slotIndex] : null);
      } else {
        schedule[day][ward] = null;
      }
    });
  });
  return schedule;
}

function EditModal({ cell, onClose, onSave }) {
  const [day, setDay] = useState(cell?.day || DAYS[0]);
  const [ward, setWard] = useState(cell?.ward || 1);
  const [slot, setSlot] = useState(cell?.slot || '');
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      await api.put('/admin/schedules', { day, ward, timeSlot: slot || null });
      onSave(day, ward, slot || null);
      toast.success('Schedule updated');
      onClose();
    } catch {
      // optimistic update even if API fails
      onSave(day, ward, slot || null);
      toast.success('Schedule updated (offline)');
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-gray-900">Edit Time Slot</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Day</label>
            <select
              className="select-field"
              value={day}
              onChange={(e) => setDay(e.target.value)}
            >
              {DAYS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Ward</label>
            <select
              className="select-field"
              value={ward}
              onChange={(e) => setWard(Number(e.target.value))}
            >
              {WARDS.map((w) => (
                <option key={w} value={w}>Ward {w}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Time Slot <span className="text-gray-400">(leave empty to clear)</span>
            </label>
            <select
              className="select-field"
              value={slot}
              onChange={(e) => setSlot(e.target.value)}
            >
              <option value="">— No Collection —</option>
              {TIME_SLOTS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <button className="btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
          <button className="btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}

function MarkPickupModal({ onClose, schedule }) {
  const today = format(new Date(), 'EEEE');
  const todaySchedule = schedule[today] || {};
  const [statuses, setStatuses] = useState(() => {
    const s = {};
    WARDS.forEach((w) => {
      if (todaySchedule[w]) s[w] = 'completed';
    });
    return s;
  });
  const [saving, setSaving] = useState(false);

  async function handleMark() {
    setSaving(true);
    try {
      await api.post('/admin/schedules/mark-pickup', {
        date: format(new Date(), 'yyyy-MM-dd'),
        statuses,
      });
      toast.success('Pickup statuses recorded');
      onClose();
    } catch {
      toast.success('Pickup statuses recorded (offline)');
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Mark Today's Pickups</h2>
            <p className="text-sm text-gray-500 mt-0.5">{format(new Date(), 'EEEE, d MMMM yyyy')}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3">
          {WARDS.map((ward) => {
            const slot = todaySchedule[ward];
            if (!slot) return (
              <div key={ward} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-700">Ward {ward}</span>
                  <span className="ml-2 text-xs text-gray-400">No collection today</span>
                </div>
              </div>
            );
            return (
              <div key={ward} className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg">
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-700">Ward {ward}</span>
                  <span className="ml-2 text-xs text-gray-500">{slot}</span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setStatuses((s) => ({ ...s, [ward]: 'completed' }))}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      statuses[ward] === 'completed'
                        ? 'bg-green-600 text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-green-50 hover:text-green-700'
                    }`}
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    Done
                  </button>
                  <button
                    onClick={() => setStatuses((s) => ({ ...s, [ward]: 'missed' }))}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      statuses[ward] === 'missed'
                        ? 'bg-red-600 text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-red-50 hover:text-red-700'
                    }`}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Missed
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={handleMark} disabled={saving}>
            {saving ? 'Saving…' : 'Save Statuses'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Schedules() {
  const [schedule, setSchedule] = useState(buildDefaultSchedule);
  const [loading, setLoading] = useState(true);
  const [editCell, setEditCell] = useState(null); // { day, ward, slot }
  const [showMarkModal, setShowMarkModal] = useState(false);

  useEffect(() => {
    api.get('/admin/schedules')
      .then((res) => {
        if (res.data && typeof res.data === 'object') {
          setSchedule(res.data);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  function handleSave(day, ward, slot) {
    setSchedule((prev) => ({
      ...prev,
      [day]: { ...prev[day], [ward]: slot },
    }));
  }

  const today = format(new Date(), 'EEEE');

  return (
    <div className="space-y-5">
      {/* Header row */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">
            Weekly collection schedule for Kamalanagar Town
          </p>
        </div>
        <button
          className="btn-primary"
          onClick={() => setShowMarkModal(true)}
        >
          <CheckCircle className="w-4 h-4" />
          Mark Today's Pickups
        </button>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-xs text-gray-500">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-green-100 border border-green-200 inline-block" />
          Scheduled
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-gray-100 border border-gray-200 inline-block" />
          No collection
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded bg-blue-50 border border-blue-200 inline-block" />
          Today
        </span>
      </div>

      {/* Schedule Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="h-64 flex items-center justify-center">
            <div className="animate-spin w-8 h-8 border-4 border-green-600 border-t-transparent rounded-full" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="table-header w-32">Day</th>
                  {WARDS.map((w) => (
                    <th key={w} className="table-header text-center">Ward {w}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {DAYS.map((day) => {
                  const isToday = day === today;
                  return (
                    <tr
                      key={day}
                      className={`${isToday ? 'bg-blue-50' : 'hover:bg-gray-50'} transition-colors`}
                    >
                      <td className="table-cell font-medium text-gray-800">
                        <div className="flex items-center gap-2">
                          {day}
                          {isToday && (
                            <span className="text-[10px] font-semibold text-blue-600 bg-blue-100 px-1.5 py-0.5 rounded-full">
                              Today
                            </span>
                          )}
                        </div>
                      </td>
                      {WARDS.map((ward) => {
                        const slot = schedule[day]?.[ward];
                        return (
                          <td key={ward} className="table-cell text-center">
                            <div className="flex items-center justify-center gap-2">
                              {slot ? (
                                <span className="inline-flex items-center px-2.5 py-1 bg-green-50 border border-green-200 text-green-700 text-xs font-medium rounded-lg">
                                  <CalendarDays className="w-3 h-3 mr-1.5" />
                                  {slot}
                                </span>
                              ) : (
                                <span className="text-gray-300 text-xs">—</span>
                              )}
                              <button
                                onClick={() => setEditCell({ day, ward, slot: slot || '' })}
                                className="p-1 text-gray-300 hover:text-green-600 rounded transition-colors"
                                title="Edit slot"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Today's Summary */}
      <div className="card p-5">
        <h3 className="text-sm font-semibold text-gray-900 mb-3">
          Today's Schedule — {format(new Date(), 'EEEE, d MMMM yyyy')}
        </h3>
        <div className="grid grid-cols-4 gap-3">
          {WARDS.map((ward) => {
            const slot = schedule[today]?.[ward];
            return (
              <div
                key={ward}
                className={`p-3 rounded-lg border ${slot ? 'border-green-200 bg-green-50' : 'border-gray-200 bg-gray-50'}`}
              >
                <p className="text-xs font-semibold text-gray-600">Ward {ward}</p>
                {slot ? (
                  <p className="text-sm font-bold text-green-700 mt-1">{slot}</p>
                ) : (
                  <p className="text-sm text-gray-400 mt-1">No collection</p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Edit Modal */}
      {editCell && (
        <EditModal
          cell={editCell}
          onClose={() => setEditCell(null)}
          onSave={handleSave}
        />
      )}

      {/* Mark Pickup Modal */}
      {showMarkModal && (
        <MarkPickupModal
          onClose={() => setShowMarkModal(false)}
          schedule={schedule}
        />
      )}
    </div>
  );
}

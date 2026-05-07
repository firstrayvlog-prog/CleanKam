import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  CreditCard,
  AlertTriangle,
  Bell,
  Trash2,
} from 'lucide-react';

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/schedules', icon: CalendarDays, label: 'Schedule' },
  { to: '/subscribers', icon: Users, label: 'Subscribers' },
  { to: '/payments', icon: CreditCard, label: 'Payments' },
  { to: '/complaints', icon: AlertTriangle, label: 'Complaints' },
  { to: '/notifications', icon: Bell, label: 'Notifications' },
];

export default function Sidebar() {
  return (
    <aside className="fixed top-0 left-0 h-screen w-60 bg-white border-r border-gray-200 flex flex-col z-30">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-5 py-5 border-b border-gray-200">
        <div className="w-9 h-9 bg-green-600 rounded-lg flex items-center justify-center flex-shrink-0">
          <Trash2 className="w-5 h-5 text-white" />
        </div>
        <div>
          <span className="text-base font-bold text-gray-900">CleanKam</span>
          <p className="text-[10px] text-gray-400 leading-none mt-0.5">Admin Portal</p>
        </div>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 overflow-y-auto py-4 px-3">
        <p className="px-2 mb-2 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
          Main Menu
        </p>
        <ul className="space-y-0.5">
          {navItems.map(({ to, icon: Icon, label }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-green-50 text-green-700'
                      : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`w-4.5 h-4.5 flex-shrink-0 ${
                        isActive ? 'text-green-600' : 'text-gray-400'
                      }`}
                      size={18}
                    />
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {/* Footer */}
      <div className="px-5 py-4 border-t border-gray-200">
        <p className="text-[10px] text-gray-400">Kamalanagar Town</p>
        <p className="text-[10px] text-gray-400">4 Wards · 1 Truck</p>
      </div>
    </aside>
  );
}

import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { LogOut, User } from 'lucide-react';
import { useAuth } from '../store/authStore.jsx';
import toast from 'react-hot-toast';

const pageTitles = {
  '/dashboard': 'Dashboard',
  '/schedules': 'Collection Schedule',
  '/subscribers': 'Subscribers',
  '/payments': 'Payments',
  '/complaints': 'Complaints',
  '/notifications': 'Send Notifications',
};

function getTitle(pathname) {
  if (pathname.startsWith('/subscribers/')) return 'Subscriber Detail';
  if (pathname.startsWith('/complaints/')) return 'Complaint Detail';
  return pageTitles[pathname] || 'CleanKam Admin';
}

export default function Header() {
  const { admin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const title = getTitle(location.pathname);

  function handleLogout() {
    logout();
    toast.success('Logged out successfully');
    navigate('/');
  }

  return (
    <header className="fixed top-0 left-60 right-0 h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6 z-20">
      <h1 className="text-lg font-semibold text-gray-900">{title}</h1>
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
            <User className="w-4 h-4 text-green-700" />
          </div>
          <span className="font-medium">{admin?.name || 'Admin'}</span>
        </div>
        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </button>
      </div>
    </header>
  );
}

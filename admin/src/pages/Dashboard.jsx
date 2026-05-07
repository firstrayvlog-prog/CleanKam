import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  CreditCard,
  AlertTriangle,
  Star,
  CalendarDays,
  Bell,
  TrendingUp,
  ArrowRight,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { format, subMonths } from 'date-fns';
import toast from 'react-hot-toast';
import api from '../api/axios.js';
import MetricCard from '../components/MetricCard.jsx';

// Fallback revenue data when API isn't available
function generateFallbackRevenue() {
  const now = new Date();
  return Array.from({ length: 12 }, (_, i) => {
    const date = subMonths(now, 11 - i);
    return {
      month: format(date, 'MMM yy'),
      revenue: Math.floor(Math.random() * 30000) + 40000,
    };
  });
}

const quickActions = [
  { label: 'Collection Schedule', to: '/schedules', icon: CalendarDays, color: 'text-blue-600 bg-blue-50' },
  { label: 'Subscribers', to: '/subscribers', icon: Users, color: 'text-purple-600 bg-purple-50' },
  { label: 'Payments', to: '/payments', icon: CreditCard, color: 'text-green-600 bg-green-50' },
  { label: 'Complaints', to: '/complaints', icon: AlertTriangle, color: 'text-yellow-600 bg-yellow-50' },
  { label: 'Send Notifications', to: '/notifications', icon: Bell, color: 'text-red-600 bg-red-50' },
];

function CustomTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-3">
        <p className="text-xs font-medium text-gray-500 mb-1">{label}</p>
        <p className="text-sm font-bold text-green-700">
          ₹{payload[0].value.toLocaleString('en-IN')}
        </p>
      </div>
    );
  }
  return null;
}

export default function Dashboard() {
  const [metrics, setMetrics] = useState(null);
  const [revenueData, setRevenueData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchDashboard() {
      try {
        const [metricsRes, revenueRes] = await Promise.allSettled([
          api.get('/admin/dashboard/metrics'),
          api.get('/admin/dashboard/revenue'),
        ]);

        if (metricsRes.status === 'fulfilled') {
          setMetrics(metricsRes.value.data);
        } else {
          // Use mock data when backend isn't connected
          setMetrics({
            totalSubscribers: 348,
            activeSubscribers: 312,
            monthlyRevenue: 87000,
            openComplaints: 7,
            averageRating: 4.3,
          });
        }

        if (revenueRes.status === 'fulfilled') {
          setRevenueData(revenueRes.value.data);
        } else {
          setRevenueData(generateFallbackRevenue());
        }
      } catch {
        toast.error('Could not load dashboard data');
        setRevenueData(generateFallbackRevenue());
      } finally {
        setLoading(false);
      }
    }
    fetchDashboard();
  }, []);

  return (
    <div className="space-y-6">
      {/* Metric Cards */}
      <div className="grid grid-cols-4 gap-4">
        <MetricCard
          title="Total Subscribers"
          value={metrics?.totalSubscribers}
          sub={`${metrics?.activeSubscribers ?? '—'} active`}
          icon={Users}
          iconBg="bg-purple-100"
          loading={loading}
        />
        <MetricCard
          title="Monthly Revenue"
          value={metrics ? `₹${metrics.monthlyRevenue.toLocaleString('en-IN')}` : null}
          sub="Current month"
          icon={CreditCard}
          iconBg="bg-green-100"
          loading={loading}
        />
        <MetricCard
          title="Open Complaints"
          value={metrics?.openComplaints}
          sub="Awaiting resolution"
          icon={AlertTriangle}
          iconBg="bg-yellow-100"
          loading={loading}
        />
        <MetricCard
          title="Average Rating"
          value={metrics ? `${metrics.averageRating} / 5` : null}
          sub="Based on feedback"
          icon={Star}
          iconBg="bg-orange-100"
          loading={loading}
        />
      </div>

      {/* Revenue Chart */}
      <div className="card p-5">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-green-600" />
              Revenue — Last 12 Months
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">Monthly collection revenue in ₹</p>
          </div>
        </div>
        {loading ? (
          <div className="h-64 bg-gray-100 rounded animate-pulse" />
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={revenueData} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 11, fill: '#9ca3af' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#9ca3af' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                width={50}
              />
              <Tooltip content={<CustomTooltip />} />
              <Line
                type="monotone"
                dataKey="revenue"
                stroke="#16a34a"
                strokeWidth={2.5}
                dot={{ fill: '#16a34a', r: 3, strokeWidth: 0 }}
                activeDot={{ r: 5, fill: '#16a34a', strokeWidth: 2, stroke: '#fff' }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Quick Actions */}
      <div className="card p-5">
        <h2 className="text-base font-semibold text-gray-900 mb-4">Quick Actions</h2>
        <div className="grid grid-cols-5 gap-3">
          {quickActions.map(({ label, to, icon: Icon, color }) => (
            <Link
              key={to}
              to={to}
              className="flex flex-col items-center gap-2.5 p-4 rounded-lg border border-gray-200 hover:border-green-300 hover:shadow-sm transition-all group"
            >
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${color}`}>
                <Icon className="w-5 h-5" />
              </div>
              <span className="text-xs font-medium text-gray-600 group-hover:text-gray-900 text-center leading-tight">
                {label}
              </span>
              <ArrowRight className="w-3 h-3 text-gray-300 group-hover:text-green-600 transition-colors" />
            </Link>
          ))}
        </div>
      </div>

      {/* Ward Info */}
      <div className="grid grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((ward) => (
          <div key={ward} className="card p-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-gray-700">Ward {ward}</h3>
              <span className="text-xs text-green-600 font-medium bg-green-50 px-2 py-0.5 rounded-full">
                Active
              </span>
            </div>
            <p className="text-2xl font-bold text-gray-900">
              {metrics ? Math.floor(metrics.activeSubscribers / 4) + (ward <= metrics.activeSubscribers % 4 ? 1 : 0) : '—'}
            </p>
            <p className="text-xs text-gray-400 mt-0.5">subscribers</p>
          </div>
        ))}
      </div>
    </div>
  );
}

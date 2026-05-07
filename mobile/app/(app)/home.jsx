import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { format, isToday, parseISO, startOfWeek, addDays } from 'date-fns';
import useAuthStore from '../../store/authStore';
import api from '../../services/api';
import ScheduleCard from '../../components/ScheduleCard';
import LoadingSpinner from '../../components/LoadingSpinner';

const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getStatusStyle(status) {
  switch (status) {
    case 'active':
      return { bg: 'bg-green-100', text: 'text-green-700', label: 'Active' };
    case 'expired':
      return { bg: 'bg-red-100', text: 'text-red-700', label: 'Expired' };
    case 'pending':
      return { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'Pending' };
    default:
      return { bg: 'bg-gray-100', text: 'text-gray-600', label: status || 'N/A' };
  }
}

export default function HomeScreen() {
  const user = useAuthStore((state) => state.user);
  const [subscription, setSubscription] = useState(null);
  const [schedule, setSchedule] = useState([]);
  const [nextPickup, setNextPickup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [subRes, schedRes] = await Promise.allSettled([
        api.get('/subscribers/subscription'),
        api.get('/subscribers/schedule'),
      ]);

      if (subRes.status === 'fulfilled') {
        setSubscription(subRes.value.data);
      }

      if (schedRes.status === 'fulfilled') {
        const scheduleData = schedRes.value.data || [];
        setSchedule(scheduleData);
        const upcoming = scheduleData.find(
          (s) => new Date(s.date) >= new Date() && s.status !== 'completed'
        );
        setNextPickup(upcoming || null);
      }
    } catch (err) {
      // Silently fail; show mock data fallback
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  // Build this week's days (Mon - Sun) with schedule overlaid
  const weekDays = React.useMemo(() => {
    const start = startOfWeek(new Date(), { weekStartsOn: 1 }); // Monday
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(start, i);
      const dayName = DAYS_SHORT[date.getDay()];
      const dateStr = format(date, 'yyyy-MM-dd');
      const sched = schedule.find((s) => s.date && s.date.startsWith(dateStr));
      const today = isToday(date);
      const isPast = date < new Date() && !today;
      return {
        day: dayName,
        date,
        timeSlot: sched?.timeSlot || (sched ? '7–9 AM' : '--'),
        ward: sched?.ward || user?.ward,
        isToday: today,
        status: sched?.status || (isPast ? 'past' : 'upcoming'),
        hasPickup: !!sched,
      };
    });
  }, [schedule, user]);

  const statusStyle = getStatusStyle(subscription?.status);

  if (loading) {
    return <LoadingSpinner fullScreen message="Loading your dashboard..." />;
  }

  return (
    <ScrollView
      className="flex-1 bg-gray-50"
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#16a34a" />
      }
    >
      {/* Top header */}
      <View className="bg-green-600 pt-14 pb-6 px-6 rounded-b-3xl">
        <View className="flex-row items-start justify-between">
          <View className="flex-1">
            <Text className="text-green-100 text-sm">{getGreeting()},</Text>
            <Text className="text-white text-2xl font-bold mt-0.5" numberOfLines={1}>
              {user?.name || 'Subscriber'} 👋
            </Text>
            <Text className="text-green-200 text-xs mt-1">
              Ward {user?.ward || '—'} • Kamalanagar
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push('/(app)/notifications')}
            className="w-10 h-10 rounded-full bg-green-500 items-center justify-center"
          >
            <Text style={{ fontSize: 18 }}>🔔</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View className="px-5 py-5">
        {/* Subscription Status Card */}
        <View className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 mb-5">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-gray-700 font-semibold text-base">Subscription</Text>
            <View className={`${statusStyle.bg} px-3 py-1 rounded-full`}>
              <Text className={`${statusStyle.text} text-xs font-semibold`}>
                {statusStyle.label}
              </Text>
            </View>
          </View>
          {subscription ? (
            <View>
              <Text className="text-gray-900 font-bold text-lg">
                {subscription.planName || 'Monthly Plan'}
              </Text>
              <View className="flex-row items-center mt-2">
                <Text className="text-gray-500 text-sm">
                  Expires:{' '}
                  <Text className="text-gray-700 font-medium">
                    {subscription.expiryDate
                      ? format(parseISO(subscription.expiryDate), 'dd MMM yyyy')
                      : 'N/A'}
                  </Text>
                </Text>
              </View>
            </View>
          ) : (
            <View>
              <Text className="text-gray-500 text-sm">No active subscription</Text>
              <TouchableOpacity
                onPress={() => router.push('/(app)/plans')}
                className="mt-2"
              >
                <Text className="text-green-600 font-semibold text-sm">View Plans →</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Next Pickup Card */}
        {nextPickup ? (
          <View className="bg-green-50 rounded-2xl p-4 border border-green-200 mb-5">
            <View className="flex-row items-center mb-1">
              <Text style={{ fontSize: 16 }}>🚛</Text>
              <Text className="text-green-800 font-semibold text-sm ml-2">Next Pickup</Text>
            </View>
            <Text className="text-green-900 font-bold text-lg">
              {nextPickup.date
                ? format(
                    typeof nextPickup.date === 'string'
                      ? parseISO(nextPickup.date)
                      : nextPickup.date,
                    'EEEE, dd MMM'
                  )
                : 'Scheduled'}
            </Text>
            <Text className="text-green-700 text-sm mt-0.5">
              {nextPickup.timeSlot || '7:00 AM – 9:00 AM'} • Ward {nextPickup.ward || user?.ward}
            </Text>
          </View>
        ) : (
          <View className="bg-yellow-50 rounded-2xl p-4 border border-yellow-200 mb-5">
            <Text className="text-yellow-800 font-semibold text-sm">No upcoming pickups scheduled</Text>
            <Text className="text-yellow-700 text-xs mt-1">Check back later or contact support</Text>
          </View>
        )}

        {/* This Week's Schedule */}
        <View className="mb-5">
          <Text className="text-gray-900 font-bold text-base mb-3">This Week's Schedule</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row">
              {weekDays.map((item, idx) => (
                <ScheduleCard
                  key={idx}
                  day={item.day}
                  timeSlot={item.hasPickup ? item.timeSlot : '--'}
                  isToday={item.isToday}
                  status={item.status}
                  ward={item.hasPickup ? item.ward : null}
                />
              ))}
            </View>
          </ScrollView>
          <Text className="text-gray-400 text-xs mt-2 text-center">
            Read-only schedule • Contact admin to change
          </Text>
        </View>

        {/* Quick Actions */}
        <Text className="text-gray-900 font-bold text-base mb-3">Quick Actions</Text>
        <View className="flex-row gap-3 mb-2">
          <TouchableOpacity
            onPress={() => router.push('/(app)/rate-service')}
            className="flex-1 bg-white rounded-2xl p-4 items-center shadow-sm border border-gray-100"
          >
            <Text style={{ fontSize: 24, marginBottom: 4 }}>⭐</Text>
            <Text className="text-gray-700 text-xs font-medium text-center">Rate Service</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push('/(app)/report-issue')}
            className="flex-1 bg-white rounded-2xl p-4 items-center shadow-sm border border-gray-100"
          >
            <Text style={{ fontSize: 24, marginBottom: 4 }}>⚠️</Text>
            <Text className="text-gray-700 text-xs font-medium text-center">Report Issue</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push('/(app)/payment-detail')}
            className="flex-1 bg-green-600 rounded-2xl p-4 items-center shadow-sm"
          >
            <Text style={{ fontSize: 24, marginBottom: 4 }}>💰</Text>
            <Text className="text-white text-xs font-medium text-center">Pay Now</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={() => router.push('/(app)/plans')}
          className="bg-white rounded-2xl p-4 flex-row items-center justify-between shadow-sm border border-gray-100 mt-2 mb-6"
        >
          <View className="flex-row items-center">
            <Text style={{ fontSize: 20, marginRight: 10 }}>📋</Text>
            <View>
              <Text className="text-gray-900 font-semibold text-sm">View Available Plans</Text>
              <Text className="text-gray-400 text-xs">Monthly & Annual subscriptions</Text>
            </View>
          </View>
          <Text className="text-green-600 font-bold text-lg">→</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

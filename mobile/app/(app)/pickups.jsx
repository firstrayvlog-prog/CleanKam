import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { format, parseISO, isFuture, isPast } from 'date-fns';
import api from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';
import useAuthStore from '../../store/authStore';

const STATUS_CONFIG = {
  scheduled: { bg: 'bg-blue-100', text: 'text-blue-700', label: 'Scheduled', emoji: '🕐' },
  completed: { bg: 'bg-green-100', text: 'text-green-700', label: 'Completed', emoji: '✅' },
  missed: { bg: 'bg-red-100', text: 'text-red-700', label: 'Missed', emoji: '❌' },
  pending: { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'Pending', emoji: '⏳' },
};

function PickupItem({ pickup }) {
  const status = STATUS_CONFIG[pickup.status] || STATUS_CONFIG.scheduled;
  const dateObj = pickup.date ? parseISO(pickup.date) : null;

  return (
    <View className="bg-white rounded-2xl p-4 mb-3 shadow-sm border border-gray-100">
      <View className="flex-row items-start justify-between">
        <View className="flex-row items-center flex-1">
          <View className="w-10 h-10 rounded-full bg-gray-100 items-center justify-center mr-3">
            <Text style={{ fontSize: 18 }}>{status.emoji}</Text>
          </View>
          <View className="flex-1">
            <Text className="text-gray-900 font-semibold text-sm">
              {dateObj ? format(dateObj, 'EEEE, dd MMM yyyy') : 'N/A'}
            </Text>
            <Text className="text-gray-500 text-xs mt-0.5">
              {pickup.timeSlot || '7:00 AM – 9:00 AM'} • Ward {pickup.ward || '—'}
            </Text>
          </View>
        </View>
        <View className={`${status.bg} px-2 py-1 rounded-full`}>
          <Text className={`${status.text} text-xs font-semibold`}>{status.label}</Text>
        </View>
      </View>
      {pickup.notes ? (
        <Text className="text-gray-400 text-xs mt-2 ml-13">{pickup.notes}</Text>
      ) : null}
    </View>
  );
}

export default function PickupsScreen() {
  const user = useAuthStore((state) => state.user);
  const [pickups, setPickups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('upcoming'); // upcoming | past

  const fetchPickups = useCallback(async () => {
    try {
      const res = await api.get('/subscribers/pickups');
      setPickups(res.data || []);
    } catch (err) {
      // Use empty array on error
      setPickups([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchPickups();
  }, [fetchPickups]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchPickups();
  };

  const filteredPickups = pickups.filter((p) => {
    if (!p.date) return false;
    const date = parseISO(p.date);
    if (filter === 'upcoming') {
      return isFuture(date) || p.status === 'scheduled';
    }
    return isPast(date) || p.status === 'completed' || p.status === 'missed';
  });

  if (loading) {
    return <LoadingSpinner fullScreen message="Loading pickups..." />;
  }

  return (
    <View className="flex-1 bg-gray-50">
      {/* Header */}
      <View className="bg-white pt-14 pb-4 px-5 border-b border-gray-100">
        <Text className="text-2xl font-bold text-gray-900 mb-4">Pickups</Text>
        {/* Filter Toggle */}
        <View className="flex-row bg-gray-100 rounded-xl p-1">
          <TouchableOpacity
            onPress={() => setFilter('upcoming')}
            className={`flex-1 py-2 rounded-lg items-center ${
              filter === 'upcoming' ? 'bg-white shadow-sm' : ''
            }`}
          >
            <Text
              className={`text-sm font-semibold ${
                filter === 'upcoming' ? 'text-green-700' : 'text-gray-500'
              }`}
            >
              Upcoming
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setFilter('past')}
            className={`flex-1 py-2 rounded-lg items-center ${
              filter === 'past' ? 'bg-white shadow-sm' : ''
            }`}
          >
            <Text
              className={`text-sm font-semibold ${
                filter === 'past' ? 'text-green-700' : 'text-gray-500'
              }`}
            >
              Past
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        data={filteredPickups}
        keyExtractor={(item, idx) => item._id || item.id || String(idx)}
        renderItem={({ item }) => <PickupItem pickup={item} />}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#16a34a"
          />
        }
        ListEmptyComponent={
          <View className="py-16 items-center">
            <Text style={{ fontSize: 48, marginBottom: 12 }}>🚛</Text>
            <Text className="text-gray-500 font-medium text-base">
              No {filter} pickups
            </Text>
            <Text className="text-gray-400 text-sm mt-1 text-center px-8">
              {filter === 'upcoming'
                ? 'No scheduled pickups at this time'
                : 'No past pickup records found'}
            </Text>
          </View>
        }
      />
    </View>
  );
}

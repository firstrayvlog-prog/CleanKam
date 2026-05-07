import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { format, parseISO, formatDistanceToNow } from 'date-fns';
import api from '../../services/api';
import LoadingSpinner from '../../components/LoadingSpinner';

function NotificationItem({ notification, onMarkRead }) {
  const isUnread = !notification.isRead;

  const getNotifIcon = (type) => {
    switch (type) {
      case 'pickup': return '🚛';
      case 'payment': return '💳';
      case 'complaint': return '⚠️';
      case 'subscription': return '📋';
      case 'announcement': return '📢';
      default: return '🔔';
    }
  };

  const timeAgo = notification.createdAt
    ? formatDistanceToNow(parseISO(notification.createdAt), { addSuffix: true })
    : '';

  return (
    <TouchableOpacity
      onPress={() => isUnread && onMarkRead(notification._id || notification.id)}
      activeOpacity={0.7}
      className={`flex-row p-4 mb-2 rounded-2xl border ${
        isUnread
          ? 'bg-blue-50 border-blue-100'
          : 'bg-white border-gray-100'
      }`}
    >
      {/* Unread dot */}
      <View className="relative mr-3 mt-1">
        <View className="w-10 h-10 rounded-full bg-gray-100 items-center justify-center">
          <Text style={{ fontSize: 18 }}>{getNotifIcon(notification.type)}</Text>
        </View>
        {isUnread && (
          <View className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-blue-500 border-2 border-white" />
        )}
      </View>

      <View className="flex-1">
        <View className="flex-row items-start justify-between">
          <Text
            className={`font-semibold text-sm flex-1 mr-2 ${
              isUnread ? 'text-gray-900' : 'text-gray-700'
            }`}
            numberOfLines={1}
          >
            {notification.title || 'Notification'}
          </Text>
          <Text className="text-gray-400 text-xs">{timeAgo}</Text>
        </View>
        <Text className="text-gray-500 text-sm mt-0.5" numberOfLines={2}>
          {notification.body || notification.message || ''}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

export default function NotificationsScreen() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await api.get('/subscribers/notifications');
      setNotifications(res.data || []);
    } catch (err) {
      setNotifications([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchNotifications();
  };

  const handleMarkRead = async (id) => {
    try {
      await api.put(`/subscribers/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) =>
          (n._id || n.id) === id ? { ...n, isRead: true } : n
        )
      );
    } catch (err) {
      // Silently fail
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.put('/subscribers/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (err) {
      Alert.alert('Error', 'Could not mark all as read');
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  if (loading) {
    return <LoadingSpinner fullScreen message="Loading notifications..." />;
  }

  return (
    <View className="flex-1 bg-gray-50">
      {/* Header */}
      <View className="bg-white pt-14 pb-4 px-5 border-b border-gray-100">
        <View className="flex-row items-center justify-between">
          <View>
            <Text className="text-2xl font-bold text-gray-900">Notifications</Text>
            {unreadCount > 0 && (
              <Text className="text-blue-500 text-xs font-medium mt-0.5">
                {unreadCount} unread
              </Text>
            )}
          </View>
          {unreadCount > 0 && (
            <TouchableOpacity
              onPress={handleMarkAllRead}
              className="bg-blue-50 px-3 py-2 rounded-xl"
            >
              <Text className="text-blue-600 text-xs font-semibold">Mark all read</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <FlatList
        data={notifications}
        keyExtractor={(item, idx) => item._id || item.id || String(idx)}
        renderItem={({ item }) => (
          <NotificationItem notification={item} onMarkRead={handleMarkRead} />
        )}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#16a34a"
          />
        }
        ListEmptyComponent={
          <View className="py-20 items-center">
            <Text style={{ fontSize: 48, marginBottom: 12 }}>🔔</Text>
            <Text className="text-gray-500 font-medium text-base">No notifications yet</Text>
            <Text className="text-gray-400 text-sm mt-1 text-center px-8">
              You'll receive updates about pickups, payments and announcements here
            </Text>
          </View>
        }
      />
    </View>
  );
}

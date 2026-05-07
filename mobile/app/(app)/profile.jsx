import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import { format, parseISO } from 'date-fns';
import useAuthStore from '../../store/authStore';
import api from '../../services/api';
import Button from '../../components/Button';
import Input from '../../components/Input';
import LoadingSpinner from '../../components/LoadingSpinner';

function InitialsAvatar({ name, size = 'lg' }) {
  const initials = name
    ? name
        .split(' ')
        .slice(0, 2)
        .map((n) => n[0])
        .join('')
        .toUpperCase()
    : 'U';

  const sizeClass = size === 'lg' ? 'w-20 h-20' : 'w-12 h-12';
  const textClass = size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <View className={`${sizeClass} rounded-full bg-green-600 items-center justify-center`}>
      <Text className={`${textClass} font-bold text-white`}>{initials}</Text>
    </View>
  );
}

function ProfileRow({ label, value, emoji }) {
  return (
    <View className="flex-row items-center py-3 border-b border-gray-50">
      <Text style={{ fontSize: 18, marginRight: 12 }}>{emoji}</Text>
      <View className="flex-1">
        <Text className="text-gray-400 text-xs">{label}</Text>
        <Text className="text-gray-900 font-medium text-sm mt-0.5">{value || '—'}</Text>
      </View>
    </View>
  );
}

export default function ProfileScreen() {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const updateUser = useAuthStore((state) => state.updateUser);

  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: user?.name || '',
      email: user?.email || '',
      address: user?.address || '',
    },
  });

  useEffect(() => {
    const fetchSubscription = async () => {
      try {
        const res = await api.get('/subscribers/subscription');
        setSubscription(res.data);
      } catch (err) {
        // No subscription
      }
    };
    fetchSubscription();
  }, []);

  const openEditModal = () => {
    reset({
      name: user?.name || '',
      email: user?.email || '',
      address: user?.address || '',
    });
    setEditModalVisible(true);
  };

  const onSaveProfile = async (data) => {
    setLoading(true);
    try {
      const res = await api.put('/subscribers/me', {
        name: data.name,
        email: data.email || undefined,
        address: data.address,
      });
      updateUser(res.data?.user || { name: data.name, email: data.email, address: data.address });
      setEditModalVisible(false);
      Alert.alert('Success', 'Profile updated successfully');
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout from CleanKam?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/(auth)/otp-login');
          },
        },
      ]
    );
  };

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Header */}
        <View className="bg-green-600 pt-14 pb-10 px-5">
          <Text className="text-white text-xl font-bold mb-6">My Profile</Text>
          <View className="flex-row items-center">
            <InitialsAvatar name={user?.name} />
            <View className="ml-4 flex-1">
              <Text className="text-white font-bold text-xl" numberOfLines={1}>
                {user?.name || 'Subscriber'}
              </Text>
              <Text className="text-green-200 text-sm mt-0.5">+91 {user?.phone || '—'}</Text>
              <View className="flex-row items-center mt-2">
                {subscription?.status === 'active' ? (
                  <View className="bg-green-500 px-2 py-0.5 rounded-full">
                    <Text className="text-white text-xs font-semibold">✓ Active Plan</Text>
                  </View>
                ) : (
                  <View className="bg-yellow-400 px-2 py-0.5 rounded-full">
                    <Text className="text-yellow-900 text-xs font-semibold">No Active Plan</Text>
                  </View>
                )}
              </View>
            </View>
            <TouchableOpacity
              onPress={openEditModal}
              className="w-10 h-10 rounded-full bg-green-500 items-center justify-center"
            >
              <Text style={{ fontSize: 16 }}>✏️</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View className="px-5 -mt-4">
          {/* Subscription Card */}
          {subscription && (
            <View className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 mb-4">
              <Text className="text-gray-700 font-bold text-sm mb-3">Active Subscription</Text>
              <View className="flex-row items-center justify-between">
                <View>
                  <Text className="text-gray-900 font-bold text-base">
                    {subscription.planName || 'Monthly Plan'}
                  </Text>
                  <Text className="text-gray-400 text-xs mt-0.5">
                    Expires:{' '}
                    {subscription.expiryDate
                      ? format(parseISO(subscription.expiryDate), 'dd MMM yyyy')
                      : 'N/A'}
                  </Text>
                </View>
                <View className="bg-green-100 px-3 py-1.5 rounded-full">
                  <Text className="text-green-700 font-semibold text-xs">Active</Text>
                </View>
              </View>
            </View>
          )}

          {/* Profile Details */}
          <View className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 mb-4">
            <Text className="text-gray-700 font-bold text-sm mb-1">Personal Details</Text>
            <ProfileRow label="Full Name" value={user?.name} emoji="👤" />
            <ProfileRow label="Mobile Number" value={user?.phone ? `+91 ${user.phone}` : undefined} emoji="📱" />
            <ProfileRow label="Email" value={user?.email} emoji="📧" />
            <ProfileRow label="Ward" value={user?.ward ? `Ward ${user.ward}` : undefined} emoji="🏘️" />
            <ProfileRow label="House Number" value={user?.houseNumber} emoji="🏠" />
            <ProfileRow label="Address" value={user?.address} emoji="📍" />
          </View>

          {/* Quick Actions */}
          <View className="bg-white rounded-2xl shadow-sm border border-gray-100 mb-4 overflow-hidden">
            <TouchableOpacity
              onPress={() => router.push('/(app)/plans')}
              className="flex-row items-center px-4 py-3.5 border-b border-gray-50"
            >
              <Text style={{ fontSize: 18, marginRight: 12 }}>📋</Text>
              <Text className="text-gray-700 font-medium text-sm flex-1">View Plans</Text>
              <Text className="text-gray-400">›</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push('/(app)/payments')}
              className="flex-row items-center px-4 py-3.5 border-b border-gray-50"
            >
              <Text style={{ fontSize: 18, marginRight: 12 }}>💳</Text>
              <Text className="text-gray-700 font-medium text-sm flex-1">Payment History</Text>
              <Text className="text-gray-400">›</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => router.push('/(app)/notifications')}
              className="flex-row items-center px-4 py-3.5"
            >
              <Text style={{ fontSize: 18, marginRight: 12 }}>🔔</Text>
              <Text className="text-gray-700 font-medium text-sm flex-1">Notifications</Text>
              <Text className="text-gray-400">›</Text>
            </TouchableOpacity>
          </View>

          {/* Logout */}
          <TouchableOpacity
            onPress={handleLogout}
            className="bg-red-50 rounded-2xl p-4 flex-row items-center justify-center border border-red-100 mb-4"
          >
            <Text style={{ fontSize: 18, marginRight: 8 }}>🚪</Text>
            <Text className="text-red-600 font-semibold text-base">Logout</Text>
          </TouchableOpacity>

          <Text className="text-gray-400 text-xs text-center">
            CleanKam v1.0.0 • Kamalanagar Waste Management
          </Text>
        </View>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal
        visible={editModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            className="flex-1 bg-gray-50"
            contentContainerStyle={{ paddingBottom: 40 }}
            keyboardShouldPersistTaps="handled"
          >
            <View className="bg-white pt-6 pb-5 px-5 border-b border-gray-100">
              <View className="flex-row items-center justify-between mb-1">
                <Text className="text-xl font-bold text-gray-900">Edit Profile</Text>
                <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                  <Text className="text-gray-500 text-base">✕</Text>
                </TouchableOpacity>
              </View>
              <Text className="text-gray-500 text-sm">Update your personal information</Text>
            </View>

            <View className="px-5 py-5">
              <View className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                <Controller
                  control={control}
                  name="name"
                  rules={{
                    required: 'Name is required',
                    minLength: { value: 2, message: 'Name too short' },
                  }}
                  render={({ field: { onChange, value } }) => (
                    <Input
                      label="Full Name"
                      value={value}
                      onChangeText={onChange}
                      placeholder="Enter your full name"
                      error={errors.name?.message}
                    />
                  )}
                />

                <Controller
                  control={control}
                  name="email"
                  rules={{
                    pattern: {
                      value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                      message: 'Enter a valid email address',
                    },
                  }}
                  render={({ field: { onChange, value } }) => (
                    <Input
                      label="Email (Optional)"
                      value={value}
                      onChangeText={onChange}
                      placeholder="your@email.com"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      error={errors.email?.message}
                    />
                  )}
                />

                <Controller
                  control={control}
                  name="address"
                  rules={{
                    required: 'Address is required',
                    minLength: { value: 5, message: 'Address too short' },
                  }}
                  render={({ field: { onChange, value } }) => (
                    <Input
                      label="Address"
                      value={value}
                      onChangeText={onChange}
                      placeholder="Street, Area, Kamalanagar"
                      multiline
                      numberOfLines={3}
                      error={errors.address?.message}
                    />
                  )}
                />

                {/* Non-editable fields note */}
                <View className="bg-gray-50 rounded-xl p-3 mb-4">
                  <Text className="text-gray-500 text-xs text-center">
                    Phone number and ward cannot be changed.{'\n'}
                    Contact admin for changes.
                  </Text>
                </View>

                <Button
                  title="Save Changes"
                  onPress={handleSubmit(onSaveProfile)}
                  loading={loading}
                />
                <Button
                  title="Cancel"
                  onPress={() => setEditModalVisible(false)}
                  variant="outline"
                  className="mt-3"
                />
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

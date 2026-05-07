import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { useForm, Controller } from 'react-hook-form';
import Input from '../../components/Input';
import Button from '../../components/Button';
import api from '../../services/api';

const WARD_OPTIONS = [
  { label: 'Ward 1', value: '1' },
  { label: 'Ward 2', value: '2' },
  { label: 'Ward 3', value: '3' },
  { label: 'Ward 4', value: '4' },
];

export default function Register() {
  const [loading, setLoading] = useState(false);
  const [selectedWard, setSelectedWard] = useState('');
  const [wardError, setWardError] = useState('');

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: '',
      phone: '',
      houseNumber: '',
      address: '',
      password: '',
    },
  });

  const onRegister = async (data) => {
    if (!selectedWard) {
      setWardError('Please select your ward');
      return;
    }
    setWardError('');
    setLoading(true);
    try {
      await api.post('/auth/register', {
        name: data.name,
        phone: data.phone,
        ward: parseInt(selectedWard, 10),
        houseNumber: data.houseNumber,
        address: data.address,
        password: data.password || undefined,
      });
      Alert.alert(
        'Registration Successful',
        'Your account has been created. Please verify with OTP.',
        [{ text: 'OK', onPress: () => router.replace('/(auth)/otp-login') }]
      );
    } catch (err) {
      const msg = err.response?.data?.message || 'Registration failed. Try again.';
      Alert.alert('Error', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1"
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        className="flex-1 bg-gray-50"
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="px-6 py-10">
          {/* Header */}
          <View className="flex-row items-center mb-6 mt-4">
            <TouchableOpacity onPress={() => router.back()} className="mr-3">
              <Text className="text-green-600 text-base">← Back</Text>
            </TouchableOpacity>
            <Text className="text-2xl font-bold text-gray-900">Create Account</Text>
          </View>

          <Text className="text-gray-500 text-sm mb-8">
            Register to access CleanKam waste collection services in Kamalanagar
          </Text>

          {/* Form Card */}
          <View className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
            <Text className="text-base font-semibold text-gray-700 mb-4">
              Personal Information
            </Text>

            <Controller
              control={control}
              name="name"
              rules={{ required: 'Full name is required', minLength: { value: 2, message: 'Name too short' } }}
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
              name="phone"
              rules={{
                required: 'Phone number is required',
                pattern: { value: /^[6-9]\d{9}$/, message: 'Enter a valid 10-digit mobile number' },
              }}
              render={({ field: { onChange, value } }) => (
                <Input
                  label="Mobile Number"
                  value={value}
                  onChangeText={onChange}
                  placeholder="10-digit mobile number"
                  keyboardType="phone-pad"
                  maxLength={10}
                  error={errors.phone?.message}
                  autoCapitalize="none"
                />
              )}
            />

            <Text className="text-gray-700 font-medium text-sm mb-1">Ward Number</Text>
            <View className="flex-row gap-3 mb-4 flex-wrap">
              {WARD_OPTIONS.map((ward) => (
                <TouchableOpacity
                  key={ward.value}
                  onPress={() => {
                    setSelectedWard(ward.value);
                    setWardError('');
                  }}
                  className={`px-5 py-3 rounded-xl border ${
                    selectedWard === ward.value
                      ? 'bg-green-600 border-green-600'
                      : 'bg-white border-gray-300'
                  }`}
                >
                  <Text
                    className={`font-semibold text-sm ${
                      selectedWard === ward.value ? 'text-white' : 'text-gray-700'
                    }`}
                  >
                    {ward.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            {wardError ? (
              <Text className="text-red-500 text-xs mb-3 -mt-2">{wardError}</Text>
            ) : null}

            <Controller
              control={control}
              name="houseNumber"
              rules={{ required: 'House number is required' }}
              render={({ field: { onChange, value } }) => (
                <Input
                  label="House / Door Number"
                  value={value}
                  onChangeText={onChange}
                  placeholder="e.g. 12A, 45/B"
                  error={errors.houseNumber?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="address"
              rules={{ required: 'Address is required', minLength: { value: 5, message: 'Address too short' } }}
              render={({ field: { onChange, value } }) => (
                <Input
                  label="Full Address"
                  value={value}
                  onChangeText={onChange}
                  placeholder="Street, Area, Kamalanagar"
                  multiline
                  numberOfLines={3}
                  error={errors.address?.message}
                />
              )}
            />

            <Text className="text-base font-semibold text-gray-700 mb-4 mt-2">
              Password (Optional)
            </Text>

            <Controller
              control={control}
              name="password"
              rules={{
                minLength: { value: 6, message: 'Password must be at least 6 characters' },
              }}
              render={({ field: { onChange, value } }) => (
                <Input
                  label="Password"
                  value={value}
                  onChangeText={onChange}
                  placeholder="Set a password (optional)"
                  secureTextEntry
                  error={errors.password?.message}
                />
              )}
            />

            <Button
              title="Create Account"
              onPress={handleSubmit(onRegister)}
              loading={loading}
              className="mt-4"
            />
          </View>

          <View className="items-center mt-6">
            <TouchableOpacity onPress={() => router.push('/(auth)/otp-login')}>
              <Text className="text-gray-600 text-sm">
                Already have an account?{' '}
                <Text className="text-green-600 font-semibold">Login</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

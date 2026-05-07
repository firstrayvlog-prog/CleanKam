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
import useAuthStore from '../../store/authStore';

export default function PasswordLogin() {
  const [loading, setLoading] = useState(false);
  const login = useAuthStore((state) => state.login);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: { phone: '', password: '' },
  });

  const onLogin = async (data) => {
    setLoading(true);
    try {
      const res = await api.post('/auth/login', {
        phone: data.phone,
        password: data.password,
      });
      const { accessToken, refreshToken, user } = res.data;
      await login({ accessToken, refreshToken }, user);
      router.replace('/(app)/home');
    } catch (err) {
      const msg = err.response?.data?.message || 'Invalid phone or password.';
      Alert.alert('Login Failed', msg);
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
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="flex-1 px-6 py-12">
          {/* Header */}
          <View className="items-center mb-10 mt-8">
            <View className="w-20 h-20 rounded-full bg-green-600 items-center justify-center mb-4">
              <Text style={{ fontSize: 36 }}>🗑️</Text>
            </View>
            <Text className="text-3xl font-bold text-green-700">CleanKam</Text>
            <Text className="text-gray-500 text-sm mt-1">Kamalanagar Waste Management</Text>
          </View>

          {/* Card */}
          <View className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
            <View className="flex-row items-center mb-6">
              <TouchableOpacity onPress={() => router.back()} className="mr-3">
                <Text className="text-green-600 text-sm">← Back</Text>
              </TouchableOpacity>
              <View>
                <Text className="text-xl font-bold text-gray-900">Password Login</Text>
                <Text className="text-gray-500 text-sm mt-0.5">
                  Sign in with your phone and password
                </Text>
              </View>
            </View>

            <Controller
              control={control}
              name="phone"
              rules={{
                required: 'Phone number is required',
                pattern: {
                  value: /^[6-9]\d{9}$/,
                  message: 'Enter a valid 10-digit mobile number',
                },
              }}
              render={({ field: { onChange, value } }) => (
                <Input
                  label="Mobile Number"
                  value={value}
                  onChangeText={onChange}
                  placeholder="Enter 10-digit mobile number"
                  keyboardType="phone-pad"
                  maxLength={10}
                  error={errors.phone?.message}
                  autoCapitalize="none"
                />
              )}
            />

            <Controller
              control={control}
              name="password"
              rules={{
                required: 'Password is required',
                minLength: { value: 6, message: 'Password must be at least 6 characters' },
              }}
              render={({ field: { onChange, value } }) => (
                <Input
                  label="Password"
                  value={value}
                  onChangeText={onChange}
                  placeholder="Enter your password"
                  secureTextEntry
                  error={errors.password?.message}
                />
              )}
            />

            <Button
              title="Login"
              onPress={handleSubmit(onLogin)}
              loading={loading}
              className="mt-2"
            />
          </View>

          {/* Footer links */}
          <View className="mt-6 items-center gap-3">
            <TouchableOpacity onPress={() => router.push('/(auth)/otp-login')}>
              <Text className="text-gray-600 text-sm">
                Login with OTP instead{' '}
                <Text className="text-green-600 font-semibold">→</Text>
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => router.push('/(auth)/register')}>
              <Text className="text-gray-600 text-sm">
                New user?{' '}
                <Text className="text-green-600 font-semibold">Register here</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

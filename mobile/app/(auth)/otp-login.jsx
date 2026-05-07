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

export default function OtpLogin() {
  const [step, setStep] = useState(1); // 1 = phone, 2 = otp
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const login = useAuthStore((state) => state.login);

  const {
    control: phoneControl,
    handleSubmit: handlePhoneSubmit,
    formState: { errors: phoneErrors },
  } = useForm({ defaultValues: { phone: '' } });

  const {
    control: otpControl,
    handleSubmit: handleOtpSubmit,
    formState: { errors: otpErrors },
  } = useForm({ defaultValues: { otp: '' } });

  const onSendOtp = async (data) => {
    setLoading(true);
    try {
      await api.post('/auth/send-otp', { phone: data.phone });
      setPhone(data.phone);
      setStep(2);
      Alert.alert('OTP Sent', `OTP sent to ${data.phone}`);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to send OTP. Try again.';
      Alert.alert('Error', msg);
    } finally {
      setLoading(false);
    }
  };

  const onVerifyOtp = async (data) => {
    setLoading(true);
    try {
      const res = await api.post('/auth/verify-otp', { phone, otp: data.otp });
      const { accessToken, refreshToken, user } = res.data;
      await login({ accessToken, refreshToken }, user);
      router.replace('/(app)/home');
    } catch (err) {
      const msg = err.response?.data?.message || 'Invalid OTP. Try again.';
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
            {step === 1 ? (
              <>
                <Text className="text-xl font-bold text-gray-900 mb-1">Login with OTP</Text>
                <Text className="text-gray-500 text-sm mb-6">
                  Enter your registered mobile number
                </Text>

                <Controller
                  control={phoneControl}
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
                      error={phoneErrors.phone?.message}
                      autoCapitalize="none"
                    />
                  )}
                />

                <Button
                  title="Send OTP"
                  onPress={handlePhoneSubmit(onSendOtp)}
                  loading={loading}
                  className="mt-2"
                />
              </>
            ) : (
              <>
                <TouchableOpacity
                  onPress={() => setStep(1)}
                  className="flex-row items-center mb-4"
                >
                  <Text className="text-green-600 text-sm">← Back</Text>
                </TouchableOpacity>

                <Text className="text-xl font-bold text-gray-900 mb-1">Enter OTP</Text>
                <Text className="text-gray-500 text-sm mb-6">
                  OTP sent to <Text className="font-semibold text-gray-700">+91 {phone}</Text>
                </Text>

                <Controller
                  control={otpControl}
                  name="otp"
                  rules={{
                    required: 'OTP is required',
                    minLength: { value: 6, message: 'OTP must be 6 digits' },
                    maxLength: { value: 6, message: 'OTP must be 6 digits' },
                    pattern: { value: /^\d{6}$/, message: 'OTP must be 6 digits' },
                  }}
                  render={({ field: { onChange, value } }) => (
                    <Input
                      label="6-Digit OTP"
                      value={value}
                      onChangeText={onChange}
                      placeholder="Enter OTP"
                      keyboardType="number-pad"
                      maxLength={6}
                      error={otpErrors.otp?.message}
                      autoCapitalize="none"
                    />
                  )}
                />

                <Button
                  title="Verify & Login"
                  onPress={handleOtpSubmit(onVerifyOtp)}
                  loading={loading}
                  className="mt-2"
                />

                <TouchableOpacity
                  onPress={() => onSendOtp({ phone })}
                  className="items-center mt-4"
                  disabled={loading}
                >
                  <Text className="text-green-600 text-sm font-medium">Resend OTP</Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          {/* Footer links */}
          <View className="mt-6 items-center gap-3">
            <TouchableOpacity onPress={() => router.push('/(auth)/password-login')}>
              <Text className="text-gray-600 text-sm">
                Use Password Login{' '}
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

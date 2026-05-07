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
import api from '../../services/api';
import Button from '../../components/Button';
import Input from '../../components/Input';

const ISSUE_TYPES = [
  { id: 'missed_pickup', label: 'Missed Pickup', emoji: '🚛', description: 'Truck did not come' },
  { id: 'quality_issue', label: 'Quality Issue', emoji: '⚠️', description: 'Poor collection quality' },
  { id: 'staff_behavior', label: 'Staff Behavior', emoji: '👷', description: 'Staff conduct complaint' },
  { id: 'other', label: 'Other', emoji: '📋', description: 'Any other issue' },
];

export default function ReportIssueScreen() {
  const [selectedType, setSelectedType] = useState('');
  const [typeError, setTypeError] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: { description: '' },
  });

  const onSubmit = async (data) => {
    if (!selectedType) {
      setTypeError('Please select an issue type');
      return;
    }
    setTypeError('');
    setLoading(true);
    try {
      await api.post('/subscribers/complaints', {
        type: selectedType,
        description: data.description,
      });
      setSubmitted(true);
      reset();
      setSelectedType('');
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to submit complaint.');
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <View className="flex-1 bg-gray-50 items-center justify-center px-6">
        <View className="w-24 h-24 rounded-full bg-green-100 items-center justify-center mb-5">
          <Text style={{ fontSize: 44 }}>✅</Text>
        </View>
        <Text className="text-gray-900 font-bold text-xl text-center mb-2">
          Complaint Submitted!
        </Text>
        <Text className="text-gray-500 text-sm text-center mb-8 px-4">
          We have received your complaint and will resolve it within 24-48 hours.
          {'\n'}शिकायत दर्ज हो गई है।
        </Text>
        <TouchableOpacity
          onPress={() => setSubmitted(false)}
          className="bg-green-600 px-8 py-4 rounded-2xl mb-3 w-full items-center"
        >
          <Text className="text-white font-semibold text-base">Report Another Issue</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => router.replace('/(app)/home')}
          className="py-4 w-full items-center"
        >
          <Text className="text-green-600 font-semibold text-base">← Go to Home</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      className="flex-1"
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        className="flex-1 bg-gray-50"
        contentContainerStyle={{ paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View className="bg-white pt-14 pb-5 px-5 border-b border-gray-100">
          <TouchableOpacity onPress={() => router.back()} className="mb-3">
            <Text className="text-green-600 text-sm">← Back</Text>
          </TouchableOpacity>
          <Text className="text-2xl font-bold text-gray-900">Report Issue</Text>
          <Text className="text-gray-500 text-sm mt-1">
            समस्या दर्ज करें • Let us know what went wrong
          </Text>
        </View>

        <View className="px-5 py-5">
          {/* Issue Type Selection */}
          <Text className="text-gray-900 font-bold text-base mb-3">Issue Type</Text>
          <View className="gap-3 mb-2">
            {ISSUE_TYPES.map((type) => (
              <TouchableOpacity
                key={type.id}
                onPress={() => {
                  setSelectedType(type.id);
                  setTypeError('');
                }}
                className={`flex-row items-center p-4 rounded-2xl border-2 ${
                  selectedType === type.id
                    ? 'border-green-500 bg-green-50'
                    : 'border-gray-200 bg-white'
                }`}
              >
                <View
                  className={`w-10 h-10 rounded-full items-center justify-center mr-3 ${
                    selectedType === type.id ? 'bg-green-100' : 'bg-gray-100'
                  }`}
                >
                  <Text style={{ fontSize: 20 }}>{type.emoji}</Text>
                </View>
                <View className="flex-1">
                  <Text
                    className={`font-semibold text-sm ${
                      selectedType === type.id ? 'text-green-800' : 'text-gray-800'
                    }`}
                  >
                    {type.label}
                  </Text>
                  <Text className="text-gray-400 text-xs mt-0.5">{type.description}</Text>
                </View>
                {selectedType === type.id ? (
                  <View className="w-5 h-5 rounded-full bg-green-500 items-center justify-center">
                    <Text className="text-white text-xs">✓</Text>
                  </View>
                ) : (
                  <View className="w-5 h-5 rounded-full border-2 border-gray-300" />
                )}
              </TouchableOpacity>
            ))}
          </View>
          {typeError ? (
            <Text className="text-red-500 text-xs mb-3">{typeError}</Text>
          ) : null}

          {/* Description */}
          <View className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 mt-4">
            <Text className="text-gray-900 font-bold text-base mb-3">Description</Text>
            <Controller
              control={control}
              name="description"
              rules={{
                required: 'Please describe the issue',
                minLength: { value: 10, message: 'Description too short (min 10 characters)' },
              }}
              render={({ field: { onChange, value } }) => (
                <Input
                  label=""
                  value={value}
                  onChangeText={onChange}
                  placeholder="Describe the issue in detail... (e.g., Truck did not come on Monday, 5th May)"
                  multiline
                  numberOfLines={5}
                  error={errors.description?.message}
                />
              )}
            />
          </View>

          {/* Info note */}
          <View className="bg-blue-50 rounded-2xl p-4 border border-blue-100 mt-4 mb-4">
            <View className="flex-row items-start">
              <Text style={{ fontSize: 16, marginRight: 8, marginTop: 1 }}>ℹ️</Text>
              <Text className="text-blue-700 text-sm flex-1">
                Your complaint will be reviewed by our team and resolved within 24-48 working hours.
              </Text>
            </View>
          </View>

          <Button
            title="Submit Complaint"
            onPress={handleSubmit(onSubmit)}
            loading={loading}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

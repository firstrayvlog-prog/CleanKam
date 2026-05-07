import React, { useState, useEffect } from 'react';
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
import { format, startOfWeek, endOfWeek } from 'date-fns';
import api from '../../services/api';
import Button from '../../components/Button';
import Input from '../../components/Input';

function StarRating({ rating, onRate, readOnly = false }) {
  return (
    <View className="flex-row items-center justify-center gap-2">
      {[1, 2, 3, 4, 5].map((star) => (
        <TouchableOpacity
          key={star}
          onPress={() => !readOnly && onRate && onRate(star)}
          disabled={readOnly}
          activeOpacity={readOnly ? 1 : 0.7}
        >
          <Text
            style={{
              fontSize: 42,
              color: star <= rating ? '#FBBF24' : '#D1D5DB',
            }}
          >
            ★
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const RATING_LABELS = {
  0: 'Tap to rate',
  1: 'Very Poor 😞',
  2: 'Poor 😕',
  3: 'Average 😐',
  4: 'Good 😊',
  5: 'Excellent 🌟',
};

export default function RateServiceScreen() {
  const [rating, setRating] = useState(0);
  const [ratingError, setRatingError] = useState('');
  const [loading, setLoading] = useState(false);
  const [existingRating, setExistingRating] = useState(null);
  const [fetchingExisting, setFetchingExisting] = useState(true);
  const [submitted, setSubmitted] = useState(false);

  const now = new Date();
  const weekStart = startOfWeek(now, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(now, { weekStartsOn: 1 });

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({ defaultValues: { comment: '' } });

  useEffect(() => {
    const fetchExistingRating = async () => {
      try {
        const res = await api.get('/subscribers/ratings/current-week');
        if (res.data) {
          setExistingRating(res.data);
          setRating(res.data.rating || 0);
        }
      } catch (err) {
        // No existing rating or endpoint not available
      } finally {
        setFetchingExisting(false);
      }
    };
    fetchExistingRating();
  }, []);

  const onSubmit = async (data) => {
    if (rating === 0) {
      setRatingError('Please select a rating');
      return;
    }
    setRatingError('');
    setLoading(true);
    try {
      await api.post('/subscribers/ratings', {
        rating,
        comment: data.comment || undefined,
      });
      setSubmitted(true);
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to submit rating.');
    } finally {
      setLoading(false);
    }
  };

  if (fetchingExisting) {
    return (
      <View className="flex-1 bg-gray-50 items-center justify-center">
        <Text className="text-gray-400 text-sm">Loading...</Text>
      </View>
    );
  }

  if (submitted) {
    return (
      <View className="flex-1 bg-gray-50 items-center justify-center px-6">
        <View className="w-24 h-24 rounded-full bg-yellow-100 items-center justify-center mb-5">
          <Text style={{ fontSize: 44 }}>⭐</Text>
        </View>
        <Text className="text-gray-900 font-bold text-xl text-center mb-2">
          Thank You!
        </Text>
        <Text className="text-gray-500 text-sm text-center mb-2">
          Your rating has been submitted.
        </Text>
        <View className="flex-row mb-6">
          <StarRating rating={rating} readOnly />
        </View>
        <TouchableOpacity
          onPress={() => router.replace('/(app)/home')}
          className="bg-green-600 px-8 py-4 rounded-2xl w-full items-center"
        >
          <Text className="text-white font-semibold text-base">← Go to Home</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Read-only existing rating
  if (existingRating) {
    return (
      <View className="flex-1 bg-gray-50">
        <View className="bg-white pt-14 pb-5 px-5 border-b border-gray-100">
          <TouchableOpacity onPress={() => router.back()} className="mb-3">
            <Text className="text-green-600 text-sm">← Back</Text>
          </TouchableOpacity>
          <Text className="text-2xl font-bold text-gray-900">Rate Service</Text>
          <Text className="text-gray-500 text-sm mt-1">
            {format(weekStart, 'dd MMM')} – {format(weekEnd, 'dd MMM yyyy')}
          </Text>
        </View>

        <ScrollView contentContainerStyle={{ padding: 20 }}>
          <View className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 items-center">
            <View className="w-16 h-16 rounded-full bg-yellow-100 items-center justify-center mb-4">
              <Text style={{ fontSize: 32 }}>⭐</Text>
            </View>
            <Text className="text-gray-900 font-bold text-lg mb-1">This Week's Rating</Text>
            <Text className="text-gray-500 text-sm mb-4">
              You've already rated this week's service
            </Text>
            <StarRating rating={existingRating.rating || 0} readOnly />
            <Text className="text-yellow-600 font-semibold text-base mt-3">
              {RATING_LABELS[existingRating.rating || 0]}
            </Text>
            {existingRating.comment ? (
              <View className="bg-gray-50 rounded-xl p-3 mt-4 w-full">
                <Text className="text-gray-600 text-sm text-center">"{existingRating.comment}"</Text>
              </View>
            ) : null}
            <Text className="text-gray-400 text-xs mt-4 text-center">
              Ratings can only be submitted once per week
            </Text>
          </View>
        </ScrollView>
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
          <Text className="text-2xl font-bold text-gray-900">Rate Service</Text>
          <Text className="text-gray-500 text-sm mt-1">
            {format(weekStart, 'dd MMM')} – {format(weekEnd, 'dd MMM yyyy')}
          </Text>
        </View>

        <View className="px-5 py-6">
          {/* Rating Card */}
          <View className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 items-center mb-5">
            <Text className="text-gray-900 font-bold text-base mb-1">
              How was this week's service?
            </Text>
            <Text className="text-gray-500 text-sm mb-6 text-center">
              इस सप्ताह की सेवा कैसी थी?
            </Text>

            <StarRating rating={rating} onRate={(r) => { setRating(r); setRatingError(''); }} />

            <Text
              className={`font-semibold text-base mt-3 ${
                rating === 0 ? 'text-gray-400' : 'text-yellow-600'
              }`}
            >
              {RATING_LABELS[rating]}
            </Text>

            {ratingError ? (
              <Text className="text-red-500 text-xs mt-2">{ratingError}</Text>
            ) : null}
          </View>

          {/* Comment */}
          <View className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 mb-5">
            <Text className="text-gray-900 font-bold text-base mb-3">
              Additional Comments{' '}
              <Text className="text-gray-400 font-normal text-sm">(Optional)</Text>
            </Text>
            <Controller
              control={control}
              name="comment"
              render={({ field: { onChange, value } }) => (
                <Input
                  label=""
                  value={value}
                  onChangeText={onChange}
                  placeholder="Share your feedback... (e.g., Collector was very professional)"
                  multiline
                  numberOfLines={4}
                />
              )}
            />
          </View>

          {/* Rating guide */}
          <View className="bg-yellow-50 rounded-2xl p-4 border border-yellow-100 mb-5">
            <Text className="text-yellow-800 font-semibold text-sm mb-2">Rating Guide</Text>
            <View className="gap-1">
              {[5, 4, 3, 2, 1].map((r) => (
                <View key={r} className="flex-row items-center">
                  <Text className="text-yellow-500 w-8 font-bold text-sm">{r}★</Text>
                  <Text className="text-yellow-700 text-xs ml-1">{RATING_LABELS[r]}</Text>
                </View>
              ))}
            </View>
          </View>

          <Button
            title="Submit Rating"
            onPress={handleSubmit(onSubmit)}
            loading={loading}
            disabled={rating === 0}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

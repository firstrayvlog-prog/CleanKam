import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { router } from 'expo-router';
import api from '../../services/api';
import Button from '../../components/Button';
import LoadingSpinner from '../../components/LoadingSpinner';

const PLAN_COLORS = [
  { border: 'border-green-200', bg: 'bg-green-50', badge: 'bg-green-600', tag: 'Most Popular' },
  { border: 'border-blue-200', bg: 'bg-blue-50', badge: 'bg-blue-600', tag: 'Best Value' },
  { border: 'border-purple-200', bg: 'bg-purple-50', badge: 'bg-purple-600', tag: 'Premium' },
  { border: 'border-orange-200', bg: 'bg-orange-50', badge: 'bg-orange-600', tag: '' },
];

function PlanCard({ plan, colorScheme, onSubscribe }) {
  const color = colorScheme || PLAN_COLORS[0];

  return (
    <View className={`bg-white rounded-2xl p-5 mb-4 border ${color.border} shadow-sm`}>
      <View className="flex-row items-start justify-between mb-3">
        <View className="flex-1">
          <Text className="text-gray-900 font-bold text-lg">{plan.name}</Text>
          {plan.description ? (
            <Text className="text-gray-500 text-sm mt-1">{plan.description}</Text>
          ) : null}
        </View>
        {color.tag ? (
          <View className={`${color.badge} px-2 py-1 rounded-full ml-2`}>
            <Text className="text-white text-xs font-semibold">{color.tag}</Text>
          </View>
        ) : null}
      </View>

      <View className={`${color.bg} rounded-xl p-3 mb-4`}>
        <View className="flex-row items-baseline">
          <Text className="text-gray-500 text-sm">₹</Text>
          <Text className="text-gray-900 font-bold text-3xl mx-1">{plan.price}</Text>
          <Text className="text-gray-500 text-sm">/ {plan.durationLabel || `${plan.durationDays} days`}</Text>
        </View>
        <Text className="text-gray-400 text-xs mt-1">
          ≈ ₹{Math.round((plan.price / (plan.durationDays || 30)) * 30)}/month
        </Text>
      </View>

      {plan.features && plan.features.length > 0 ? (
        <View className="mb-4">
          {plan.features.map((f, i) => (
            <View key={i} className="flex-row items-center mb-1.5">
              <Text className="text-green-600 mr-2">✓</Text>
              <Text className="text-gray-600 text-sm">{f}</Text>
            </View>
          ))}
        </View>
      ) : (
        <View className="mb-4">
          <View className="flex-row items-center mb-1.5">
            <Text className="text-green-600 mr-2">✓</Text>
            <Text className="text-gray-600 text-sm">Daily waste collection</Text>
          </View>
          <View className="flex-row items-center mb-1.5">
            <Text className="text-green-600 mr-2">✓</Text>
            <Text className="text-gray-600 text-sm">Ward {plan.ward || 'all'} coverage</Text>
          </View>
          <View className="flex-row items-center mb-1.5">
            <Text className="text-green-600 mr-2">✓</Text>
            <Text className="text-gray-600 text-sm">Digital receipts</Text>
          </View>
        </View>
      )}

      <Button
        title="Subscribe Now"
        onPress={() => onSubscribe(plan)}
        variant="primary"
      />
    </View>
  );
}

export default function PlansScreen() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchPlans = async () => {
    try {
      const res = await api.get('/plans');
      setPlans(res.data || []);
    } catch (err) {
      // Fallback to sample plans
      setPlans([
        {
          _id: '1',
          name: 'Monthly Plan',
          price: 150,
          durationDays: 30,
          durationLabel: 'month',
          description: 'Perfect for regular households',
          features: [
            'Daily waste collection',
            'All 4 wards coverage',
            'Digital receipts',
            'Issue reporting',
          ],
        },
        {
          _id: '2',
          name: 'Quarterly Plan',
          price: 400,
          durationDays: 90,
          durationLabel: '3 months',
          description: 'Save more with quarterly plan',
          features: [
            'Daily waste collection',
            'All 4 wards coverage',
            'Digital receipts',
            'Priority support',
            'Save ₹50 vs monthly',
          ],
        },
        {
          _id: '3',
          name: 'Annual Plan',
          price: 1400,
          durationDays: 365,
          durationLabel: 'year',
          description: 'Best value for full year',
          features: [
            'Daily waste collection',
            'All 4 wards coverage',
            'Digital receipts',
            'Priority support',
            'Save ₹400 vs monthly',
            'Free complaint resolution',
          ],
        },
      ]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchPlans();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchPlans();
  };

  const handleSubscribe = (plan) => {
    router.push({
      pathname: '/(app)/payment-detail',
      params: {
        planId: plan._id || plan.id,
        planName: plan.name,
        amount: plan.price,
      },
    });
  };

  if (loading) {
    return <LoadingSpinner fullScreen message="Loading plans..." />;
  }

  return (
    <View className="flex-1 bg-gray-50">
      {/* Header */}
      <View className="bg-white pt-14 pb-5 px-5 border-b border-gray-100">
        <TouchableOpacity onPress={() => router.back()} className="mb-3">
          <Text className="text-green-600 text-sm">← Back</Text>
        </TouchableOpacity>
        <Text className="text-2xl font-bold text-gray-900">Subscription Plans</Text>
        <Text className="text-gray-500 text-sm mt-1">
          Choose the plan that works for you
        </Text>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#16a34a" />
        }
      >
        {/* Info banner */}
        <View className="bg-green-50 rounded-2xl p-4 border border-green-100 mb-5">
          <View className="flex-row items-center">
            <Text style={{ fontSize: 18, marginRight: 8 }}>🏙️</Text>
            <View className="flex-1">
              <Text className="text-green-800 font-semibold text-sm">Kamalanagar Service</Text>
              <Text className="text-green-600 text-xs mt-0.5">
                All plans cover all 4 wards with our single collection truck
              </Text>
            </View>
          </View>
        </View>

        {plans.map((plan, idx) => (
          <PlanCard
            key={plan._id || plan.id || idx}
            plan={plan}
            colorScheme={PLAN_COLORS[idx % PLAN_COLORS.length]}
            onSubscribe={handleSubscribe}
          />
        ))}
      </ScrollView>
    </View>
  );
}

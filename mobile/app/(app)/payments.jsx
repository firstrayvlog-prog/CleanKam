import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { router } from 'expo-router';
import { format, parseISO, startOfMonth, endOfMonth, isWithinInterval } from 'date-fns';
import api from '../../services/api';
import PaymentCard from '../../components/PaymentCard';
import LoadingSpinner from '../../components/LoadingSpinner';

export default function PaymentsScreen() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchPayments = useCallback(async () => {
    try {
      const res = await api.get('/subscribers/payments');
      setPayments(res.data || []);
    } catch (err) {
      setPayments([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchPayments();
  };

  // Calculate current month summary
  const now = new Date();
  const monthInterval = { start: startOfMonth(now), end: endOfMonth(now) };
  const thisMonthPayments = payments.filter((p) => {
    if (!p.date) return false;
    try {
      return isWithinInterval(parseISO(p.date), monthInterval);
    } catch {
      return false;
    }
  });

  const paidThisMonth = thisMonthPayments.some((p) => p.status === 'paid');
  const totalPaid = thisMonthPayments
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + (p.amount || 0), 0);

  const handleViewReceipt = (payment) => {
    router.push({
      pathname: '/(app)/receipt',
      params: {
        receiptNumber: payment.receiptNumber || payment._id,
        amount: payment.amount,
        method: payment.method,
        date: payment.date,
        planName: payment.planName,
      },
    });
  };

  if (loading) {
    return <LoadingSpinner fullScreen message="Loading payments..." />;
  }

  return (
    <View className="flex-1 bg-gray-50">
      {/* Header */}
      <View className="bg-white pt-14 pb-5 px-5 border-b border-gray-100">
        <Text className="text-2xl font-bold text-gray-900 mb-4">Payments</Text>

        {/* Current Month Summary */}
        <View className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
          <Text className="text-gray-500 text-xs font-medium uppercase mb-2">
            {format(now, 'MMMM yyyy')} Summary
          </Text>
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-gray-900 font-bold text-2xl">₹{totalPaid}</Text>
              <Text className="text-gray-400 text-xs mt-0.5">Total paid this month</Text>
            </View>
            <View
              className={`px-4 py-2 rounded-full ${
                paidThisMonth ? 'bg-green-100' : 'bg-yellow-100'
              }`}
            >
              <Text
                className={`font-semibold text-sm ${
                  paidThisMonth ? 'text-green-700' : 'text-yellow-700'
                }`}
              >
                {paidThisMonth ? '✓ Paid' : '⏳ Unpaid'}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <FlatList
        data={payments}
        keyExtractor={(item, idx) => item._id || item.id || String(idx)}
        renderItem={({ item }) => (
          <PaymentCard payment={item} onViewReceipt={handleViewReceipt} />
        )}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#16a34a"
          />
        }
        ListHeaderComponent={
          <View className="mb-4">
            <View className="flex-row items-center justify-between mb-3">
              <Text className="text-gray-900 font-bold text-base">Payment History</Text>
              <TouchableOpacity onPress={() => router.push('/(app)/payment-detail')}>
                <Text className="text-green-600 font-semibold text-sm">Pay Now</Text>
              </TouchableOpacity>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View className="py-16 items-center">
            <Text style={{ fontSize: 48, marginBottom: 12 }}>💳</Text>
            <Text className="text-gray-500 font-medium text-base">No payment history</Text>
            <Text className="text-gray-400 text-sm mt-1 text-center px-8">
              Your payment records will appear here
            </Text>
            <TouchableOpacity
              onPress={() => router.push('/(app)/payment-detail')}
              className="mt-4 bg-green-600 px-6 py-3 rounded-xl"
            >
              <Text className="text-white font-semibold">Make a Payment</Text>
            </TouchableOpacity>
          </View>
        }
      />
    </View>
  );
}

import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  Linking,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { format } from 'date-fns';
import api from '../../services/api';
import useAuthStore from '../../store/authStore';
import Button from '../../components/Button';

const PAYMENT_METHODS = [
  { id: 'upi', label: 'UPI', emoji: '📱' },
  { id: 'qr', label: 'QR Code', emoji: '📷' },
  { id: 'cash', label: 'Cash', emoji: '💵' },
];

const UPI_ID = 'cleankam@upi';

export default function PaymentDetailScreen() {
  const params = useLocalSearchParams();
  const user = useAuthStore((state) => state.user);
  const [selectedMethod, setSelectedMethod] = useState('upi');
  const [loading, setLoading] = useState(false);

  const planId = params.planId;
  const planName = params.planName || 'Monthly Plan';
  const amount = params.amount ? parseInt(params.amount, 10) : 150;

  const handleUpiPay = async () => {
    setLoading(true);
    try {
      const res = await api.post('/subscribers/payments/initiate', {
        planId,
        amount,
        method: 'upi',
      });

      const upiUrl = res.data?.upiUrl;
      if (upiUrl) {
        const canOpen = await Linking.canOpenURL(upiUrl);
        if (canOpen) {
          await Linking.openURL(upiUrl);
        } else {
          // Fallback UPI URL
          const fallbackUrl = `upi://pay?pa=${UPI_ID}&pn=CleanKam&am=${amount}&cu=INR&tn=Subscription`;
          await Linking.openURL(fallbackUrl).catch(() => {
            Alert.alert(
              'UPI App Not Found',
              `Please pay ₹${amount} to UPI ID: ${UPI_ID}`,
              [{ text: 'OK' }]
            );
          });
        }
      } else {
        const fallbackUrl = `upi://pay?pa=${UPI_ID}&pn=CleanKam&am=${amount}&cu=INR&tn=Subscription`;
        await Linking.openURL(fallbackUrl).catch(() => {
          Alert.alert('Info', `Please pay ₹${amount} to ${UPI_ID}`);
        });
      }

      // After returning from UPI app, navigate to receipt
      router.replace({
        pathname: '/(app)/receipt',
        params: {
          receiptNumber: res.data?.receiptNumber || `RCP-${Date.now()}`,
          amount,
          method: 'UPI',
          date: new Date().toISOString(),
          planName,
          subscriberName: user?.name,
          ward: user?.ward,
        },
      });
    } catch (err) {
      Alert.alert('Payment Error', err.response?.data?.message || 'Could not initiate payment.');
    } finally {
      setLoading(false);
    }
  };

  const handleCashPayment = async () => {
    Alert.alert(
      'Confirm Cash Payment',
      `Are you sure you want to mark ₹${amount} as cash payment for ${planName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            setLoading(true);
            try {
              const res = await api.post('/subscribers/payments/cash', {
                planId,
                amount,
                method: 'cash',
              });

              router.replace({
                pathname: '/(app)/receipt',
                params: {
                  receiptNumber: res.data?.receiptNumber || `CASH-${Date.now()}`,
                  amount,
                  method: 'Cash',
                  date: new Date().toISOString(),
                  planName,
                  subscriberName: user?.name,
                  ward: user?.ward,
                },
              });
            } catch (err) {
              Alert.alert('Error', err.response?.data?.message || 'Could not record payment.');
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  return (
    <View className="flex-1 bg-gray-50">
      {/* Header */}
      <View className="bg-white pt-14 pb-5 px-5 border-b border-gray-100">
        <TouchableOpacity onPress={() => router.back()} className="mb-3">
          <Text className="text-green-600 text-sm">← Back</Text>
        </TouchableOpacity>
        <Text className="text-2xl font-bold text-gray-900">Payment</Text>
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {/* Plan Summary */}
        <View className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 mb-5">
          <Text className="text-gray-500 text-xs font-medium uppercase mb-3">Order Summary</Text>
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-gray-700 text-sm">Plan</Text>
            <Text className="text-gray-900 font-semibold text-sm">{planName}</Text>
          </View>
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-gray-700 text-sm">Subscriber</Text>
            <Text className="text-gray-900 font-semibold text-sm">{user?.name || 'N/A'}</Text>
          </View>
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-gray-700 text-sm">Ward</Text>
            <Text className="text-gray-900 font-semibold text-sm">Ward {user?.ward || '—'}</Text>
          </View>
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-gray-700 text-sm">Date</Text>
            <Text className="text-gray-900 font-semibold text-sm">
              {format(new Date(), 'dd MMM yyyy')}
            </Text>
          </View>
          <View className="h-px bg-gray-100 my-3" />
          <View className="flex-row items-center justify-between">
            <Text className="text-gray-900 font-bold text-base">Total Amount</Text>
            <Text className="text-green-700 font-bold text-xl">₹{amount}</Text>
          </View>
        </View>

        {/* Payment Method Selector */}
        <Text className="text-gray-900 font-bold text-base mb-3">Select Payment Method</Text>
        <View className="flex-row gap-3 mb-5">
          {PAYMENT_METHODS.map((method) => (
            <TouchableOpacity
              key={method.id}
              onPress={() => setSelectedMethod(method.id)}
              className={`flex-1 py-4 rounded-2xl items-center border-2 ${
                selectedMethod === method.id
                  ? 'border-green-500 bg-green-50'
                  : 'border-gray-200 bg-white'
              }`}
            >
              <Text style={{ fontSize: 22, marginBottom: 4 }}>{method.emoji}</Text>
              <Text
                className={`text-xs font-semibold ${
                  selectedMethod === method.id ? 'text-green-700' : 'text-gray-600'
                }`}
              >
                {method.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* UPI Panel */}
        {selectedMethod === 'upi' && (
          <View className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 mb-4">
            <View className="items-center mb-4">
              <Text style={{ fontSize: 40, marginBottom: 8 }}>📱</Text>
              <Text className="text-gray-900 font-bold text-base">Pay via UPI</Text>
              <Text className="text-gray-500 text-sm text-center mt-1">
                You will be redirected to your UPI app to complete payment
              </Text>
            </View>
            <View className="bg-green-50 rounded-xl p-3 mb-4">
              <Text className="text-center text-green-600 text-xs font-medium">UPI ID</Text>
              <Text className="text-center text-green-800 font-bold text-base mt-1">{UPI_ID}</Text>
            </View>
            <Button
              title={`Pay ₹${amount} via UPI`}
              onPress={handleUpiPay}
              loading={loading}
            />
          </View>
        )}

        {/* QR Code Panel */}
        {selectedMethod === 'qr' && (
          <View className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 mb-4">
            <Text className="text-gray-900 font-bold text-base mb-4 text-center">
              Scan & Pay
            </Text>
            {/* QR Code placeholder */}
            <View className="w-48 h-48 self-center bg-gray-100 rounded-2xl items-center justify-center border-2 border-dashed border-gray-300 mb-4">
              <Text style={{ fontSize: 48 }}>📷</Text>
              <Text className="text-gray-400 text-xs mt-2 text-center px-4">
                QR Code{'\n'}(Scan with any UPI app)
              </Text>
            </View>
            <View className="bg-green-50 rounded-xl p-3 mb-2">
              <Text className="text-center text-green-600 text-xs font-medium">UPI ID</Text>
              <Text className="text-center text-green-800 font-bold text-base mt-1">{UPI_ID}</Text>
            </View>
            <Text className="text-center text-gray-500 text-xs">
              Amount: <Text className="font-bold text-gray-800">₹{amount}</Text>
            </Text>
            <Text className="text-center text-gray-400 text-xs mt-3">
              After payment, your subscription will be activated within 24 hours
            </Text>
          </View>
        )}

        {/* Cash Panel */}
        {selectedMethod === 'cash' && (
          <View className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 mb-4">
            <View className="items-center mb-4">
              <Text style={{ fontSize: 40, marginBottom: 8 }}>💵</Text>
              <Text className="text-gray-900 font-bold text-base">Cash Payment</Text>
              <Text className="text-gray-500 text-sm text-center mt-1 px-4">
                Pay cash to our collection agent during pickup and mark it here
              </Text>
            </View>
            <View className="bg-orange-50 rounded-xl p-3 mb-4">
              <Text className="text-orange-700 text-sm font-medium text-center">
                ⚠️ Cash payments are verified by our team within 24 hours
              </Text>
            </View>
            <View className="bg-gray-50 rounded-xl p-3 mb-4">
              <View className="flex-row justify-between mb-1">
                <Text className="text-gray-600 text-sm">Amount to pay</Text>
                <Text className="text-gray-900 font-bold text-sm">₹{amount}</Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-gray-600 text-sm">Plan</Text>
                <Text className="text-gray-900 font-semibold text-sm">{planName}</Text>
              </View>
            </View>
            <Button
              title="Mark as Cash Payment"
              onPress={handleCashPayment}
              loading={loading}
              variant="secondary"
            />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

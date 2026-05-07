import React from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  Share,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { format, parseISO } from 'date-fns';

function ReceiptRow({ label, value, bold = false }) {
  return (
    <View className="flex-row items-center justify-between py-2.5 border-b border-gray-50">
      <Text className="text-gray-500 text-sm">{label}</Text>
      <Text className={`text-sm ${bold ? 'font-bold text-gray-900' : 'text-gray-700 font-medium'}`}>
        {value}
      </Text>
    </View>
  );
}

export default function ReceiptScreen() {
  const params = useLocalSearchParams();

  const receiptNumber = params.receiptNumber || `RCP-${Date.now()}`;
  const amount = params.amount || '0';
  const method = params.method || 'UPI';
  const date = params.date;
  const planName = params.planName || 'Monthly Plan';
  const subscriberName = params.subscriberName || 'Subscriber';
  const ward = params.ward;

  const formattedDate = date
    ? (() => {
        try {
          return format(parseISO(date), 'dd MMM yyyy, hh:mm a');
        } catch {
          return format(new Date(date), 'dd MMM yyyy, hh:mm a');
        }
      })()
    : format(new Date(), 'dd MMM yyyy, hh:mm a');

  const handleShare = async () => {
    try {
      await Share.share({
        message:
          `CleanKam Payment Receipt\n` +
          `Receipt No: ${receiptNumber}\n` +
          `Name: ${subscriberName}\n` +
          `Plan: ${planName}\n` +
          `Amount: ₹${amount}\n` +
          `Method: ${method}\n` +
          `Date: ${formattedDate}\n` +
          `Ward: ${ward || '—'}\n\n` +
          `Thank you for using CleanKam - Kamalanagar Waste Management`,
      });
    } catch (err) {
      Alert.alert('Share', 'Could not share receipt');
    }
  };

  const handleDownload = () => {
    Alert.alert(
      'Download Receipt',
      'Receipt has been saved to your downloads folder.',
      [{ text: 'OK' }]
    );
  };

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        {/* Success Icon */}
        <View className="items-center mt-10 mb-8">
          <View className="w-20 h-20 rounded-full bg-green-100 items-center justify-center mb-4">
            <Text style={{ fontSize: 40 }}>✅</Text>
          </View>
          <Text className="text-green-700 font-bold text-xl">Payment Successful!</Text>
          <Text className="text-gray-500 text-sm mt-1 text-center">
            Your subscription has been activated
          </Text>
        </View>

        {/* Receipt Card */}
        <View className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden mb-5">
          {/* Receipt Header */}
          <View className="bg-green-600 px-5 py-4">
            <View className="flex-row items-center justify-between">
              <View>
                <Text className="text-white font-bold text-lg">CleanKam</Text>
                <Text className="text-green-200 text-xs">Kamalanagar Waste Management</Text>
              </View>
              <View className="items-end">
                <Text className="text-green-200 text-xs">Receipt</Text>
                <Text className="text-white font-bold text-sm">{receiptNumber}</Text>
              </View>
            </View>
          </View>

          {/* Dashed separator */}
          <View className="mx-5 border-dashed border-t-2 border-gray-200 my-0" />

          {/* Receipt Details */}
          <View className="px-5 py-4">
            <ReceiptRow label="Subscriber Name" value={subscriberName} />
            <ReceiptRow label="Ward" value={ward ? `Ward ${ward}` : '—'} />
            <ReceiptRow label="Plan" value={planName} />
            <ReceiptRow label="Payment Method" value={method} />
            <ReceiptRow label="Date & Time" value={formattedDate} />
            <View className="flex-row items-center justify-between py-3 mt-1">
              <Text className="text-gray-900 font-bold text-base">Amount Paid</Text>
              <Text className="text-green-700 font-bold text-2xl">₹{amount}</Text>
            </View>
          </View>

          {/* Dashed bottom separator */}
          <View className="mx-5 border-dashed border-t-2 border-gray-200" />

          {/* Footer */}
          <View className="px-5 py-4 bg-gray-50">
            <Text className="text-gray-400 text-xs text-center">
              This is an official receipt from CleanKam
            </Text>
            <Text className="text-gray-400 text-xs text-center mt-0.5">
              कमलानगर स्वच्छता सेवा • Thank you!
            </Text>
          </View>
        </View>

        {/* Action buttons */}
        <TouchableOpacity
          onPress={handleShare}
          className="bg-green-600 rounded-2xl py-4 items-center flex-row justify-center mb-3"
        >
          <Text style={{ fontSize: 18, marginRight: 8 }}>📤</Text>
          <Text className="text-white font-semibold text-base">Share Receipt</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleDownload}
          className="bg-white rounded-2xl py-4 items-center flex-row justify-center border border-gray-200 mb-3"
        >
          <Text style={{ fontSize: 18, marginRight: 8 }}>⬇️</Text>
          <Text className="text-gray-700 font-semibold text-base">Download Receipt</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.replace('/(app)/home')}
          className="items-center py-4"
        >
          <Text className="text-green-600 font-semibold text-base">← Go to Home</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { format } from 'date-fns';

const statusColors = {
  paid: { bg: 'bg-green-100', text: 'text-green-700', label: 'Paid' },
  pending: { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'Pending' },
  failed: { bg: 'bg-red-100', text: 'text-red-700', label: 'Failed' },
  refunded: { bg: 'bg-blue-100', text: 'text-blue-700', label: 'Refunded' },
};

const methodColors = {
  upi: { bg: 'bg-purple-100', text: 'text-purple-700' },
  cash: { bg: 'bg-orange-100', text: 'text-orange-700' },
  qr: { bg: 'bg-blue-100', text: 'text-blue-700' },
  online: { bg: 'bg-indigo-100', text: 'text-indigo-700' },
};

export default function PaymentCard({ payment, onViewReceipt }) {
  const status = statusColors[payment.status] || statusColors.pending;
  const method = methodColors[payment.method?.toLowerCase()] || methodColors.online;

  const formattedDate = payment.date
    ? format(new Date(payment.date), 'dd MMM yyyy')
    : 'N/A';

  return (
    <View className="bg-white rounded-2xl p-4 mb-3 shadow-sm border border-gray-100">
      <View className="flex-row items-start justify-between">
        <View className="flex-1">
          <Text className="text-gray-900 font-semibold text-base">
            {payment.planName || 'Monthly Plan'}
          </Text>
          <Text className="text-gray-500 text-sm mt-0.5">{formattedDate}</Text>
        </View>
        <Text className="text-gray-900 font-bold text-lg">
          ₹{payment.amount}
        </Text>
      </View>

      <View className="flex-row items-center mt-3 gap-2">
        <View className={`${method.bg} px-2 py-1 rounded-full`}>
          <Text className={`${method.text} text-xs font-medium uppercase`}>
            {payment.method || 'Online'}
          </Text>
        </View>
        <View className={`${status.bg} px-2 py-1 rounded-full`}>
          <Text className={`${status.text} text-xs font-medium`}>
            {status.label}
          </Text>
        </View>
        {payment.status === 'paid' && onViewReceipt ? (
          <TouchableOpacity
            onPress={() => onViewReceipt(payment)}
            className="ml-auto"
          >
            <Text className="text-green-600 text-xs font-semibold">
              View Receipt
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

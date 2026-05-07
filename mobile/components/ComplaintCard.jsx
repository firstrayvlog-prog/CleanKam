import React from 'react';
import { View, Text } from 'react-native';
import { format } from 'date-fns';

const issueTypeLabels = {
  missed_pickup: 'Missed Pickup',
  quality_issue: 'Quality Issue',
  staff_behavior: 'Staff Behavior',
  other: 'Other',
};

const statusColors = {
  open: { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'Open' },
  in_progress: { bg: 'bg-blue-100', text: 'text-blue-700', label: 'In Progress' },
  resolved: { bg: 'bg-green-100', text: 'text-green-700', label: 'Resolved' },
  closed: { bg: 'bg-gray-100', text: 'text-gray-600', label: 'Closed' },
};

export default function ComplaintCard({ complaint }) {
  const status = statusColors[complaint.status] || statusColors.open;
  const issueLabel = issueTypeLabels[complaint.type] || complaint.type || 'Issue';

  const formattedDate = complaint.createdAt
    ? format(new Date(complaint.createdAt), 'dd MMM yyyy')
    : 'N/A';

  return (
    <View className="bg-white rounded-2xl p-4 mb-3 shadow-sm border border-gray-100">
      <View className="flex-row items-start justify-between">
        <View className="flex-1 mr-2">
          <Text className="text-gray-900 font-semibold text-base">
            {issueLabel}
          </Text>
          <Text className="text-gray-500 text-sm mt-0.5">{formattedDate}</Text>
        </View>
        <View className={`${status.bg} px-2 py-1 rounded-full`}>
          <Text className={`${status.text} text-xs font-medium`}>
            {status.label}
          </Text>
        </View>
      </View>
      {complaint.description ? (
        <Text className="text-gray-600 text-sm mt-2" numberOfLines={2}>
          {complaint.description}
        </Text>
      ) : null}
    </View>
  );
}

import React from 'react';
import { View, Text } from 'react-native';

export default function ScheduleCard({ day, timeSlot, isToday = false, status = 'upcoming', ward }) {
  const isPast = status === 'past' || status === 'completed';
  const isMissed = status === 'missed';

  let containerClass = 'w-20 rounded-2xl p-3 items-center mr-3 border ';
  let dayTextClass = 'font-bold text-sm ';
  let timeTextClass = 'text-xs mt-1 text-center ';
  let wardTextClass = 'text-xs mt-1 text-center ';
  let dotClass = 'w-2 h-2 rounded-full mt-2 ';

  if (isToday) {
    containerClass += 'bg-green-600 border-green-600';
    dayTextClass += 'text-white';
    timeTextClass += 'text-green-100';
    wardTextClass += 'text-green-200';
    dotClass += 'bg-white';
  } else if (isMissed) {
    containerClass += 'bg-red-50 border-red-200';
    dayTextClass += 'text-red-700';
    timeTextClass += 'text-red-500';
    wardTextClass += 'text-red-400';
    dotClass += 'bg-red-400';
  } else if (isPast) {
    containerClass += 'bg-gray-100 border-gray-200';
    dayTextClass += 'text-gray-400';
    timeTextClass += 'text-gray-400';
    wardTextClass += 'text-gray-300';
    dotClass += 'bg-gray-300';
  } else {
    containerClass += 'bg-white border-green-200';
    dayTextClass += 'text-green-800';
    timeTextClass += 'text-green-600';
    wardTextClass += 'text-green-400';
    dotClass += 'bg-green-400';
  }

  return (
    <View className={containerClass}>
      <Text className={dayTextClass}>{day}</Text>
      <View className={dotClass} />
      <Text className={timeTextClass} numberOfLines={2}>
        {timeSlot}
      </Text>
      {ward ? (
        <Text className={wardTextClass} numberOfLines={1}>
          W{ward}
        </Text>
      ) : null}
    </View>
  );
}

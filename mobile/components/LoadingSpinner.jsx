import React from 'react';
import { View, ActivityIndicator, Text } from 'react-native';

export default function LoadingSpinner({ message = 'Loading...', fullScreen = false }) {
  if (fullScreen) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <ActivityIndicator size="large" color="#16a34a" />
        {message ? (
          <Text className="text-gray-500 mt-3 text-sm">{message}</Text>
        ) : null}
      </View>
    );
  }

  return (
    <View className="py-8 items-center justify-center">
      <ActivityIndicator size="small" color="#16a34a" />
      {message ? (
        <Text className="text-gray-400 mt-2 text-sm">{message}</Text>
      ) : null}
    </View>
  );
}

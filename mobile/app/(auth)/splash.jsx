import React, { useEffect } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import useAuthStore from '../../store/authStore';

export default function SplashScreen() {
  const { loadFromStorage } = useAuthStore();

  useEffect(() => {
    const init = async () => {
      const isLoggedIn = await loadFromStorage();
      await new Promise((resolve) => setTimeout(resolve, 2000));
      if (isLoggedIn) {
        router.replace('/(app)/home');
      } else {
        router.replace('/(auth)/otp-login');
      }
    };
    init();
  }, []);

  return (
    <View className="flex-1 bg-gray-50 items-center justify-center">
      {/* App Logo */}
      <View className="w-28 h-28 rounded-full bg-green-600 items-center justify-center shadow-lg mb-6">
        <Text style={{ fontSize: 52 }}>🗑️</Text>
      </View>

      {/* App Name */}
      <Text className="text-4xl font-bold text-green-700 tracking-wide">
        CleanKam
      </Text>

      {/* Subtitle */}
      <Text className="text-gray-500 text-base mt-2 text-center px-8">
        Kamalanagar Waste Management
      </Text>
      <Text className="text-gray-400 text-sm mt-1">
        कमलानगर स्वच्छता सेवा
      </Text>

      {/* Loading indicator */}
      <View className="absolute bottom-16">
        <ActivityIndicator size="small" color="#16a34a" />
        <Text className="text-gray-400 text-xs mt-2 text-center">Loading...</Text>
      </View>
    </View>
  );
}

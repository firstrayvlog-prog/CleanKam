import React, { useEffect } from 'react';
import { View } from 'react-native';
import { Redirect } from 'expo-router';
import useAuthStore from '../store/authStore';

export default function Index() {
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);

  // Always show splash first; splash will handle further navigation
  return <Redirect href="/(auth)/splash" />;
}

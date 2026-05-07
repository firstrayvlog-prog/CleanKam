import React from 'react';
import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="splash" />
      <Stack.Screen name="otp-login" />
      <Stack.Screen name="password-login" />
      <Stack.Screen name="register" />
    </Stack>
  );
}

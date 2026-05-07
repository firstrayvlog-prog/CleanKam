import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';

export default function Input({
  label,
  value,
  onChangeText,
  error,
  secureTextEntry = false,
  keyboardType = 'default',
  placeholder,
  editable = true,
  multiline = false,
  numberOfLines = 1,
  className = '',
  inputClassName = '',
  autoCapitalize = 'sentences',
  maxLength,
}) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = secureTextEntry;

  return (
    <View className={`mb-4 ${className}`}>
      {label ? (
        <Text className="text-gray-700 font-medium text-sm mb-1">{label}</Text>
      ) : null}
      <View
        className={`flex-row items-center border rounded-xl px-4 bg-white ${
          error ? 'border-red-400' : editable ? 'border-gray-300' : 'border-gray-200 bg-gray-50'
        }`}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#9ca3af"
          secureTextEntry={isPassword && !showPassword}
          keyboardType={keyboardType}
          editable={editable}
          multiline={multiline}
          numberOfLines={multiline ? numberOfLines : 1}
          autoCapitalize={autoCapitalize}
          maxLength={maxLength}
          className={`flex-1 text-gray-900 text-base py-3 ${
            multiline ? 'h-24 textAlignVertical-top' : ''
          } ${inputClassName}`}
          style={multiline ? { textAlignVertical: 'top', minHeight: 80 } : {}}
        />
        {isPassword ? (
          <TouchableOpacity onPress={() => setShowPassword(!showPassword)} className="ml-2 p-1">
            <Text className="text-green-600 text-sm font-medium">
              {showPassword ? 'Hide' : 'Show'}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
      {error ? (
        <Text className="text-red-500 text-xs mt-1">{error}</Text>
      ) : null}
    </View>
  );
}

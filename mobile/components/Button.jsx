import React from 'react';
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  View,
} from 'react-native';

const variantStyles = {
  primary: {
    container: 'bg-green-600 rounded-xl py-4 px-6 items-center justify-center flex-row',
    text: 'text-white font-semibold text-base',
    disabledContainer: 'bg-green-300',
  },
  secondary: {
    container: 'bg-green-100 rounded-xl py-4 px-6 items-center justify-center flex-row',
    text: 'text-green-700 font-semibold text-base',
    disabledContainer: 'bg-gray-100',
  },
  outline: {
    container: 'border-2 border-green-600 rounded-xl py-4 px-6 items-center justify-center flex-row bg-transparent',
    text: 'text-green-600 font-semibold text-base',
    disabledContainer: 'border-gray-300',
  },
  danger: {
    container: 'bg-red-600 rounded-xl py-4 px-6 items-center justify-center flex-row',
    text: 'text-white font-semibold text-base',
    disabledContainer: 'bg-red-300',
  },
};

export default function Button({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  className = '',
  textClassName = '',
}) {
  const styles = variantStyles[variant] || variantStyles.primary;
  const isDisabled = disabled || loading;

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      className={`${styles.container} ${isDisabled ? styles.disabledContainer : ''} ${className}`}
      activeOpacity={0.8}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'primary' || variant === 'danger' ? '#ffffff' : '#16a34a'}
          className="mr-2"
        />
      ) : null}
      <Text className={`${styles.text} ${textClassName}`}>{title}</Text>
    </TouchableOpacity>
  );
}

import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

const useAuthStore = create((set) => ({
  user: null,
  tokens: null,
  isLoggedIn: false,

  login: async (tokens, user) => {
    try {
      await AsyncStorage.setItem('tokens', JSON.stringify(tokens));
      await AsyncStorage.setItem('user', JSON.stringify(user));
    } catch (err) {
      console.error('Error saving auth data', err);
    }
    set({ tokens, user, isLoggedIn: true });
  },

  logout: async () => {
    try {
      await AsyncStorage.removeItem('tokens');
      await AsyncStorage.removeItem('user');
    } catch (err) {
      console.error('Error clearing auth data', err);
    }
    set({ tokens: null, user: null, isLoggedIn: false });
  },

  loadFromStorage: async () => {
    try {
      const tokensRaw = await AsyncStorage.getItem('tokens');
      const userRaw = await AsyncStorage.getItem('user');
      if (tokensRaw && userRaw) {
        const tokens = JSON.parse(tokensRaw);
        const user = JSON.parse(userRaw);
        set({ tokens, user, isLoggedIn: true });
        return true;
      }
    } catch (err) {
      console.error('Error loading auth from storage', err);
    }
    return false;
  },

  updateUser: (updatedUser) => {
    set((state) => {
      const newUser = { ...state.user, ...updatedUser };
      AsyncStorage.setItem('user', JSON.stringify(newUser)).catch(console.error);
      return { user: newUser };
    });
  },
}));

export default useAuthStore;

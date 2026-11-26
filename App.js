import React, { useState, useEffect } from 'react';
import { Text } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';

import HomeScreen from './screens/HomeScreen';
import ScanScreen from './screens/ScanScreen';
import MyDeskScreen from './screens/MyDeskScreen';
import AdminScreen from './screens/AdminScreen';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const Tab = createBottomTabNavigator();

export default function App() {
  const [activeDeskId, setActiveDeskIdState] = useState(null);

  // Uygulama açıldığında telefon hafızasından aktif masayı geri yükle
  useEffect(() => {
    const loadSavedDesk = async () => {
      try {
        const savedId = await AsyncStorage.getItem('ACTIVE_DESK_ID');
        if (savedId) {
          setActiveDeskIdState(savedId);
        }
      } catch (e) {
        console.log('Hafıza okuma hatası:', e);
      }
    };
    loadSavedDesk();
  }, []);

  // Aktif masayı hem state'e hem telefonun kalıcı hafızasına kaydet
  const setActiveDeskId = async (id) => {
    setActiveDeskIdState(id);
    try {
      if (id) {
        await AsyncStorage.setItem('ACTIVE_DESK_ID', id);
      } else {
        await AsyncStorage.removeItem('ACTIVE_DESK_ID');
      }
    } catch (e) {
      console.log('Hafıza yazma hatası:', e);
    }
  };

  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: '#1e3a8a',
          tabBarInactiveTintColor: '#64748b',
          tabBarStyle: { height: 65, paddingBottom: 8, paddingTop: 6 },
        }}
      >
        <Tab.Screen
          name="Kütüphane"
          component={HomeScreen}
          options={{ tabBarIcon: () => <Text style={{ fontSize: 20 }}>📚</Text> }}
        />

        <Tab.Screen
          name="QR Okut"
          options={{ tabBarIcon: () => <Text style={{ fontSize: 20 }}>📷</Text> }}
        >
          {(props) => <ScanScreen {...props} setActiveDeskId={setActiveDeskId} />}
        </Tab.Screen>

        <Tab.Screen
          name="Aktif Masam"
          options={{ tabBarIcon: () => <Text style={{ fontSize: 20 }}>🪑</Text> }}
        >
          {(props) => (
            <MyDeskScreen
              {...props}
              activeDeskId={activeDeskId}
              setActiveDeskId={setActiveDeskId}
            />
          )}
        </Tab.Screen>

        <Tab.Screen
          name="Masa Yönetimi"
          component={AdminScreen}
          options={{ tabBarIcon: () => <Text style={{ fontSize: 20 }}>⚙️</Text> }}
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
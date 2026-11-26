import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  SafeAreaView,
  Button,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Notifications from 'expo-notifications';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebaseConfig';

export default function ScanScreen({ setActiveDeskId, navigation }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scannedDesk, setScannedDesk] = useState(null);
  const [manualCode, setManualCode] = useState('');
  const [studentName, setStudentName] = useState('');
  const [selectedHours, setSelectedHours] = useState(2);
  const [loading, setLoading] = useState(false);

  // Okunan QR kodunun veritabanında olup olmadığını kontrol et
  const verifyDeskCode = async (rawCode) => {
    const cleanCode = rawCode.trim().toUpperCase();
    if (!cleanCode) return;

    // Web linki veya Expo QR kodu gibi içinde '/' geçen geçersiz QR'ları engelle
    if (cleanCode.includes('/')) {
      Alert.alert(
        'Geçersiz QR Kodu',
        'Okuttuğunuz kod bir KütüpSpot masa etiketi değil. Lütfen masadaki QR kodu okutun.'
      );
      return;
    }

    setLoading(true);
    try {
      const deskRef = doc(db, 'desks', cleanCode);
      const deskSnap = await getDoc(deskRef);

      if (!deskSnap.exists()) {
        Alert.alert('Geçersiz QR', `"${cleanCode}" adında bir alan sistemde kayıtlı değil.`);
        setLoading(false);
        return;
      }

      const data = deskSnap.data();
      const now = Date.now();

      if (data.status === 'occupied' && data.endTime > now) {
        Alert.alert('Masa Dolu', 'Bu alan şu an başka bir öğrenci tarafından kullanılıyor.');
        setLoading(false);
        return;
      }

      if (data.status === 'break' && data.endTime > now && data.breakEndTime > now) {
        Alert.alert(
          'Öğrenci Molada',
          'Bu masanın sahibi kısa molada. Mola süresi dolana kadar beklenmelidir.'
        );
        setLoading(false);
        return;
      }

      setScannedDesk({ id: cleanCode, ...data });
    } catch (err) {
      Alert.alert('Hata', 'Masa kontrol edilemedi: ' + err.message);
    }
    setLoading(false);
  };

  // Masayı rezerve et / Check-in yap (UPDATE)
  const handleCheckIn = async () => {
    if (!studentName.trim()) {
      Alert.alert('Eksik Bilgi', 'Lütfen adınızı veya rumuzunuzu yazın.');
      return;
    }

    const durationMs = selectedHours * 60 * 60 * 1000;
    const endTime = Date.now() + durationMs;

    try {
      await updateDoc(doc(db, 'desks', scannedDesk.id), {
        status: 'occupied',
        studentName: studentName.trim(),
        endTime: endTime,
        decibel: 35,
      });

      // Yerel Bildirim Planla (Yeni Expo SDK uyumlu)
      try {
        await Notifications.requestPermissionsAsync();
        await Notifications.scheduleNotificationAsync({
          content: {
            title: '⏰ KütüpSpot Süre Hatırlatması',
            body: `${scannedDesk.id} için seçtiğiniz ${selectedHours} saatlik süre dolmak üzere!`,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: Math.max(10, selectedHours * 3600 - 300),
          },
        });
      } catch (notifErr) {
        console.log('Bildirim uyarısı:', notifErr);
      }

      setActiveDeskId(scannedDesk.id);
      Alert.alert('Masa Kapıldı!', `${scannedDesk.id} artık sizin adınıza dolu görünüyor.`);
      setScannedDesk(null);
      navigation.navigate('Aktif Masam');
    } catch (error) {
      Alert.alert('Hata', 'Check-in yapılamadı: ' + error.message);
    }
  };

  if (!permission) return <View />;
  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.permText}>QR kod okutmak için kamera izni gerekiyor.</Text>
        <Button onPress={requestPermission} title="Kameraya İzin Ver" />
      </View>
    );
  }

  if (scannedDesk) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.confirmBox}>
          <Text style={styles.badge}>✅ MASA DOĞRULANDI</Text>
          <Text style={styles.deskTitle}>{scannedDesk.id.replace('_', ' ')}</Text>
          <Text style={styles.floorText}>{scannedDesk.floor}</Text>

          <Text style={styles.label}>Adınız / Öğrenci Rumuzunuz:</Text>
          <TextInput
            style={styles.input}
            placeholder="Örn: Ilgın Y."
            value={studentName}
            onChangeText={setStudentName}
          />

          <Text style={styles.label}>Tahmini Kalacağınız Süre:</Text>
          <View style={styles.hoursRow}>
            {[1, 2, 3, 4].map((hr) => (
              <TouchableOpacity
                key={hr}
                style={[styles.hourBtn, selectedHours === hr && styles.hourBtnActive]}
                onPress={() => setSelectedHours(hr)}
              >
                <Text style={[styles.hourText, selectedHours === hr && styles.hourTextActive]}>
                  {hr} Saat
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity style={styles.confirmBtn} onPress={handleCheckIn}>
            <Text style={styles.confirmBtnText}>Masayı Kullanmaya Başla</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.cancelBtn} onPress={() => setScannedDesk(null)}>
            <Text style={styles.cancelText}>İptal / Tekrar QR Okut</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.headerTitle}>Masadaki QR Kodu Okut</Text>
      <Text style={styles.headerSub}>Kamerayı masanın köşesindeki QR etikete tutun</Text>

      <View style={styles.cameraContainer}>
        <CameraView
          style={styles.camera}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => {
            if (!loading && data) verifyDeskCode(data);
          }}
        />
        <View style={styles.scanFrame} />
      </View>

      <View style={styles.manualBox}>
        <Text style={styles.manualLabel}>QR yoksa masa kodunu yazarak test edin:</Text>
        <View style={styles.manualRow}>
          <TextInput
            style={styles.manualInput}
            placeholder="Örn: MASA_01"
            value={manualCode}
            onChangeText={setManualCode}
            autoCapitalize="characters"
          />
          <TouchableOpacity
            style={styles.manualBtn}
            onPress={() => verifyDeskCode(manualCode)}
          >
            <Text style={styles.manualBtnText}>Seç</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  permText: { fontSize: 16, marginBottom: 12, textAlign: 'center' },
  headerTitle: { fontSize: 24, fontWeight: '800', color: '#1e3a8a', marginTop: 10 },
  headerSub: { fontSize: 13, color: '#64748b', marginBottom: 14 },
  cameraContainer: {
    height: 320,
    borderRadius: 20,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
  camera: { width: '100%', height: '100%' },
  scanFrame: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderWidth: 3,
    borderColor: '#22c55e',
    borderRadius: 16,
  },
  manualBox: { marginTop: 20, backgroundColor: '#fff', padding: 14, borderRadius: 14 },
  manualLabel: { fontSize: 13, color: '#475569', marginBottom: 8, fontWeight: '600' },
  manualRow: { flexDirection: 'row' },
  manualInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    padding: 10,
    marginRight: 8,
  },
  manualBtn: {
    backgroundColor: '#1e3a8a',
    paddingHorizontal: 20,
    justifyContent: 'center',
    borderRadius: 10,
  },
  manualBtnText: { color: '#fff', fontWeight: '700' },
  confirmBox: { backgroundColor: '#fff', padding: 20, borderRadius: 18, marginTop: 20 },
  badge: { color: '#16a34a', fontWeight: '800', fontSize: 13, marginBottom: 6 },
  deskTitle: { fontSize: 28, fontWeight: '800', color: '#0f172a' },
  floorText: { fontSize: 15, color: '#64748b', marginBottom: 20 },
  label: { fontSize: 14, fontWeight: '700', color: '#334155', marginBottom: 8, marginTop: 10 },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
    marginBottom: 10,
  },
  hoursRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 },
  hourBtn: {
    flex: 0.23,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    alignItems: 'center',
  },
  hourBtnActive: { backgroundColor: '#1e3a8a', borderColor: '#1e3a8a' },
  hourText: { fontWeight: '700', color: '#334155' },
  hourTextActive: { color: '#fff' },
  confirmBtn: { backgroundColor: '#22c55e', padding: 16, borderRadius: 12, alignItems: 'center' },
  confirmBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  cancelBtn: { marginTop: 14, alignItems: 'center' },
  cancelText: { color: '#64748b', fontWeight: '600' },
});
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, SafeAreaView } from 'react-native';
import { useAudioRecorder, AudioModule, RecordingPresets, setAudioModeAsync } from 'expo-audio';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { db } from '../firebaseConfig';

export default function MyDeskScreen({ activeDeskId, setActiveDeskId, navigation }) {
  const [deskData, setDeskData] = useState(null);
  const [measuring, setMeasuring] = useState(false);
  const [currentDb, setCurrentDb] = useState(null);

  const audioRecorder = useAudioRecorder({
    ...RecordingPresets.LOW_QUALITY,
    isMeteringEnabled: true,
  });

  useEffect(() => {
    if (!activeDeskId) {
      setDeskData(null);
      return;
    }
    const unsub = onSnapshot(doc(db, 'desks', activeDeskId), (docSnap) => {
      if (docSnap.exists()) {
        setDeskData({ id: docSnap.id, ...docSnap.data() });
      }
    });
    return () => unsub();
  }, [activeDeskId]);

  // Mikrofon ile Gerçek Ortam Gürültüsü (Desibel) Ölçümü
  const measureNoise = async () => {
    try {
      const status = await AudioModule.requestRecordingPermissionsAsync();
      if (!status.granted) {
        Alert.alert('İzin Gerekli', 'Ortam gürültüsünü ölçmek için mikrofon izni verin.');
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      setMeasuring(true);
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();

      let samples = [];

      // Her 250 ms'de bir getStatus() üzerinden gerçek metering (dBFS) değerini oku
      const interval = setInterval(() => {
        try {
          const recStatus = audioRecorder.getStatus();
          if (recStatus && typeof recStatus.metering === 'number' && recStatus.metering > -160) {
            samples.push(recStatus.metering);
          }
        } catch (e) {
          console.log('Metering okuma:', e);
        }
      }, 250);

      setTimeout(async () => {
        clearInterval(interval);
        await audioRecorder.stop();

        let normalizedDb = 35;

        if (samples.length > 0) {
          // Ölçülen örneklerin ortalaması ile en yüksek pik değerinin karışımını al
          const avgDbfs = samples.reduce((a, b) => a + b, 0) / samples.length;
          const peakDbfs = Math.max(...samples);
          const combinedDbfs = avgDbfs * 0.6 + peakDbfs * 0.4;

          // dBFS (-60 sessiz oda, -10 çok yüksek ses) -> 30 dB ile 95 dB arasına ölçekle
          normalizedDb = Math.round(((combinedDbfs + 65) / 65) * 65 + 30);
          normalizedDb = Math.min(95, Math.max(30, normalizedDb));
        }

        setCurrentDb(normalizedDb);
        setMeasuring(false);

        if (activeDeskId) {
          await updateDoc(doc(db, 'desks', activeDeskId), {
            decibel: normalizedDb,
          });
        }

        Alert.alert(
          'Ölçüm Tamamlandı',
          `Ortam ses seviyesi ${normalizedDb} dB olarak ölçüldü ve haritaya işlendi.`
        );
      }, 2500);
    } catch (error) {
      setMeasuring(false);
      Alert.alert('Hata', 'Ses ölçümü yapılamadı: ' + error.message);
    }
  };

  // Süreyi 1 Saat Uzat
  const handleExtendTime = async () => {
    if (!deskData) return;
    const newEnd = Math.max(Date.now(), deskData.endTime) + 3600 * 1000;
    await updateDoc(doc(db, 'desks', activeDeskId), { endTime: newEnd });
    Alert.alert('Süre Uzatıldı', 'Masanızdaki sürenize +1 saat eklendi.');
  };

  // Masadan Ayrıl (Boşa Çıkar)
  const handleLeaveDesk = async () => {
    await updateDoc(doc(db, 'desks', activeDeskId), {
      status: 'empty',
      studentName: '',
      endTime: 0,
      decibel: 0,
    });
    setActiveDeskId(null);
    Alert.alert('Teşekkürler!', 'Masa boşa çıkarıldı. Artık başka bir arkadaşımız oturabilir.');
    navigation.navigate('Kütüphane');
  };

  if (!activeDeskId || !deskData || deskData.status === 'empty') {
    return (
      <SafeAreaView style={styles.emptyContainer}>
        <Text style={styles.emptyIcon}>🪑</Text>
        <Text style={styles.emptyTitle}>Şu An Aktif Bir Masanız Yok</Text>
        <Text style={styles.emptySub}>
          Kütüphanede bir masaya oturduğunuzda "QR Okut" sekmesinden masayı kapabilir ve ortam
          gürültüsünü paylaşabilirsiniz.
        </Text>
        <TouchableOpacity
          style={styles.goScanBtn}
          onPress={() => navigation.navigate('QR Okut')}
        >
          <Text style={styles.goScanText}>QR Kod Okutmaya Git</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const endTimeFormatted = new Date(deskData.endTime).toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.headerTitle}>Aktif Masam</Text>

      <View style={styles.deskCard}>
        <Text style={styles.deskId}>{deskData.id.replace('_', ' ')}</Text>
        <Text style={styles.floor}>{deskData.floor}</Text>
        <Text style={styles.user}>👤 {deskData.studentName}</Text>
        <Text style={styles.time}>⏰ Bitiş Saati: {endTimeFormatted}</Text>
      </View>

      <View style={styles.noiseCard}>
        <Text style={styles.noiseTitle}>🎙️ Canlı Ortam Gürültü Radarı</Text>
        <Text style={styles.noiseDesc}>
          Ses kaydı alınmaz; yalnızca bulunduğunuz masanın desibel seviyesi ölçülerek diğer
          öğrencilere bilgi verilir.
        </Text>

        <Text style={styles.dbDisplay}>
          {currentDb ? `${currentDb} dB` : `${deskData.decibel || 35} dB`}
        </Text>

        <TouchableOpacity
          style={[styles.measureBtn, measuring && { backgroundColor: '#94a3b8' }]}
          onPress={measureNoise}
          disabled={measuring}
        >
          <Text style={styles.measureBtnText}>
            {measuring ? 'Ortam Dinleniyor (2.5 sn)...' : 'Şimdi Gürültü Ölç ve Paylaş'}
          </Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.extendBtn} onPress={handleExtendTime}>
        <Text style={styles.extendBtnText}>+1 Saat Süre Uzat</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.leaveBtn} onPress={handleLeaveDesk}>
        <Text style={styles.leaveBtnText}>Masadan Ayrıldım (Boşa Çıkar)</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', padding: 16 },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#f8fafc',
  },
  emptyIcon: { fontSize: 54, marginBottom: 12 },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: '#0f172a', marginBottom: 8 },
  emptySub: { fontSize: 14, color: '#64748b', textAlign: 'center', marginBottom: 24 },
  goScanBtn: { backgroundColor: '#1e3a8a', paddingHorizontal: 24, paddingVertical: 14, borderRadius: 12 },
  goScanText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  headerTitle: { fontSize: 26, fontWeight: '800', color: '#1e3a8a', marginTop: 10, marginBottom: 16 },
  deskCard: { backgroundColor: '#fff', padding: 20, borderRadius: 16, marginBottom: 16 },
  deskId: { fontSize: 26, fontWeight: '800', color: '#0f172a' },
  floor: { fontSize: 14, color: '#64748b', marginBottom: 10 },
  user: { fontSize: 15, fontWeight: '600', color: '#334155' },
  time: { fontSize: 16, fontWeight: '700', color: '#16a34a', marginTop: 4 },
  noiseCard: { backgroundColor: '#eff6ff', padding: 18, borderRadius: 16, marginBottom: 16 },
  noiseTitle: { fontSize: 17, fontWeight: '800', color: '#1e3a8a', marginBottom: 6 },
  noiseDesc: { fontSize: 12, color: '#475569', marginBottom: 12 },
  dbDisplay: {
    fontSize: 34,
    fontWeight: '800',
    color: '#1e3a8a',
    textAlign: 'center',
    marginVertical: 8,
  },
  measureBtn: { backgroundColor: '#2563eb', padding: 14, borderRadius: 12, alignItems: 'center' },
  measureBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  extendBtn: {
    backgroundColor: '#e0e7ff',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  extendBtnText: { color: '#1e3a8a', fontWeight: '700', fontSize: 15 },
  leaveBtn: { backgroundColor: '#ef4444', padding: 15, borderRadius: 12, alignItems: 'center' },
  leaveBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  SafeAreaView,
  ScrollView,
} from 'react-native';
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

      const interval = setInterval(() => {
        try {
          const recStatus = audioRecorder.getStatus();
          if (recStatus && typeof recStatus.metering === 'number' && recStatus.metering > -160) {
            samples.push(recStatus.metering);
          }
        } catch (e) {
          console.log('Metering:', e);
        }
      }, 250);

      setTimeout(async () => {
        clearInterval(interval);
        await audioRecorder.stop();

        let normalizedDb = 35;
        if (samples.length > 0) {
          const avgDbfs = samples.reduce((a, b) => a + b, 0) / samples.length;
          const peakDbfs = Math.max(...samples);
          const combinedDbfs = avgDbfs * 0.6 + peakDbfs * 0.4;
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

  // Molaya Çıktım (20 Dakika Süreli Mola)
  const handleTakeBreak = async () => {
    const breakEnd = Date.now() + 20 * 60 * 1000;
    await updateDoc(doc(db, 'desks', activeDeskId), {
      status: 'break',
      breakEndTime: breakEnd,
    });
    Alert.alert(
      '☕ Mola Başladı',
      'Masanız 20 dakika boyunca sizin adınıza molada görünecek. Süre dolmadan "Devam Et" butonuna basmayı unutmayın.'
    );
  };

  // Moladan Dönüş - Çalışmaya Devam Et
  const handleResumeStudy = async () => {
    await updateDoc(doc(db, 'desks', activeDeskId), {
      status: 'occupied',
      breakEndTime: 0,
    });
    Alert.alert('▶️ Hoş Geldiniz', 'Masanız tekrar aktif çalışma moduna alındı.');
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
      breakEndTime: 0,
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
          Kütüphanede bir masaya oturduğunuzda "QR Okut" sekmesinden masayı kapabilir, mola
          verebilir ve ortam gürültüsünü paylaşabilirsiniz.
        </Text>
        <TouchableOpacity style={styles.goScanBtn} onPress={() => navigation.navigate('QR Okut')}>
          <Text style={styles.goScanText}>QR Kod Okutmaya Git</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const endTimeFormatted = new Date(deskData.endTime).toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const breakTimeFormatted = deskData.breakEndTime
    ? new Date(deskData.breakEndTime).toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  const isOnBreak = deskData.status === 'break';

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <Text style={styles.headerTitle}>Aktif Masam</Text>

        <View style={[styles.deskCard, isOnBreak && { borderColor: '#f59e0b', borderWidth: 2 }]}>
          <View style={styles.cardTop}>
            <Text style={styles.deskId}>{deskData.id.replace('_', ' ')}</Text>
            <View style={[styles.statusBadge, isOnBreak ? styles.badgeBreak : styles.badgeActive]}>
              <Text style={styles.statusText}>{isOnBreak ? '☕ MOLADA' : '🟢 ÇALIŞIYOR'}</Text>
            </View>
          </View>

          <Text style={styles.floor}>
            🏛️ {deskData.libraryName || 'Merkez Kütüphane'} • {deskData.floor}
          </Text>
          <Text style={styles.catLabel}>📌 {deskData.category || 'Sessiz Salon'}</Text>
          <Text style={styles.user}>👤 {deskData.studentName}</Text>
          <Text style={styles.time}>⏰ Bitiş Saati: {endTimeFormatted}</Text>

          {isOnBreak && (
            <Text style={styles.breakInfo}>
              ⏳ Mola Bitişi: {breakTimeFormatted} (Dönmezseniz masa boşa düşer)
            </Text>
          )}
        </View>

        {/* Mola / Devam Et Kontrolü */}
        {isOnBreak ? (
          <TouchableOpacity style={styles.resumeBtn} onPress={handleResumeStudy}>
            <Text style={styles.resumeBtnText}>▶️ Moladan Döndüm (Devam Et)</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.breakBtn} onPress={handleTakeBreak}>
            <Text style={styles.breakBtnText}>☕ Molaya Çıktım (20 Dk Yerimi Koru)</Text>
          </TouchableOpacity>
        )}

        {/* Mikrofon Desibel Ölçer Kartı */}
        <View style={styles.noiseCard}>
          <Text style={styles.noiseTitle}>🎙️ Canlı Ortam Gürültü Radarı</Text>
          <Text style={styles.noiseDesc}>
            Ses kaydı alınmaz; yalnızca bulunduğunuz alanın desibel seviyesi ölçülerek diğer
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
        <View style={{ height: 30 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', paddingHorizontal: 16 },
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
  headerTitle: { fontSize: 26, fontWeight: '800', color: '#1e3a8a', marginTop: 12, marginBottom: 14 },
  deskCard: { backgroundColor: '#fff', padding: 18, borderRadius: 16, marginBottom: 14 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  deskId: { fontSize: 24, fontWeight: '800', color: '#0f172a' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  badgeActive: { backgroundColor: '#dcfce7' },
  badgeBreak: { backgroundColor: '#fef3c7' },
  statusText: { fontSize: 11, fontWeight: '800', color: '#0f172a' },
  floor: { fontSize: 13, color: '#64748b', marginTop: 4 },
  catLabel: { fontSize: 13, color: '#1e3a8a', fontWeight: '700', marginTop: 4, marginBottom: 8 },
  user: { fontSize: 14, fontWeight: '600', color: '#334155' },
  time: { fontSize: 15, fontWeight: '700', color: '#16a34a', marginTop: 4 },
  breakInfo: { fontSize: 13, fontWeight: '700', color: '#d97706', marginTop: 6 },
  breakBtn: {
    backgroundColor: '#f59e0b',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 14,
  },
  breakBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  resumeBtn: {
    backgroundColor: '#16a34a',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 14,
  },
  resumeBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  noiseCard: { backgroundColor: '#eff6ff', padding: 16, borderRadius: 16, marginBottom: 14 },
  noiseTitle: { fontSize: 16, fontWeight: '800', color: '#1e3a8a', marginBottom: 4 },
  noiseDesc: { fontSize: 12, color: '#475569', marginBottom: 10 },
  dbDisplay: {
    fontSize: 32,
    fontWeight: '800',
    color: '#1e3a8a',
    textAlign: 'center',
    marginVertical: 6,
  },
  measureBtn: { backgroundColor: '#2563eb', padding: 13, borderRadius: 12, alignItems: 'center' },
  measureBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  extendBtn: {
    backgroundColor: '#e0e7ff',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  extendBtnText: { color: '#1e3a8a', fontWeight: '700', fontSize: 15 },
  leaveBtn: { backgroundColor: '#ef4444', padding: 14, borderRadius: 12, alignItems: 'center' },
  leaveBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
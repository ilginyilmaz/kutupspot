import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, SafeAreaView, StatusBar } from 'react-native';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebaseConfig';

export default function HomeScreen() {
  const [desks, setDesks] = useState([]);
  const [now, setNow] = useState(Date.now());

  // Her 15 saniyede bir saati güncelle ki süresi biten masalar otomatik boşa düşsün
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  // Firebase Firestore'dan masaları canlı (real-time) dinle
  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'desks'), (snapshot) => {
      const list = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      // Masa numarasına göre sırala (MASA_01, MASA_02...)
      list.sort((a, b) => a.id.localeCompare(b.id));
      setDesks(list);
    });
    return () => unsubscribe();
  }, []);

  // İstatistik hesaplamaları
  const totalDesks = desks.length;
  const occupiedDesks = desks.filter(
    (d) => d.status === 'occupied' && d.endTime > now
  );
  const occupancyRate = totalDesks > 0 ? Math.round((occupiedDesks.length / totalDesks) * 100) : 0;

  // Ortalama Desibel Hesabı (Sadece dolu ve ölçüm yapılmış masalardan)
  const activeDecibels = occupiedDesks.filter((d) => d.decibel > 0).map((d) => d.decibel);
  const avgDecibel =
    activeDecibels.length > 0
      ? Math.round(activeDecibels.reduce((a, b) => a + b, 0) / activeDecibels.length)
      : 32; // Varsayılan sessiz kütüphane tabanı

  const getNoiseLabel = (dbVal) => {
    if (dbVal < 45) return { text: 'Çok Sessiz', color: '#16a34a' };
    if (dbVal < 65) return { text: 'Orta Sesli', color: '#d97706' };
    return { text: 'Gürültülü', color: '#dc2626' };
  };

  const noiseStatus = getNoiseLabel(avgDecibel);

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  };

  const renderDeskItem = ({ item }) => {
    const isOccupied = item.status === 'occupied' && item.endTime > now;

    return (
      <View style={[styles.card, isOccupied ? styles.cardOccupied : styles.cardEmpty]}>
        <View style={styles.cardHeader}>
          <Text style={styles.deskTitle}>{item.id.replace('_', ' ')}</Text>
          <View style={[styles.badge, isOccupied ? styles.badgeOccupied : styles.badgeEmpty]}>
            <Text style={styles.badgeText}>{isOccupied ? 'DOLU' : 'BOŞ'}</Text>
          </View>
        </View>

        <Text style={styles.floorText}>{item.floor || '1. Kat - Ana Salon'}</Text>

        {isOccupied ? (
          <View style={styles.occupiedDetails}>
            <Text style={styles.detailText}>👤 {item.studentName || 'Öğrenci'}</Text>
            <Text style={styles.timeText}>⏰ {formatTime(item.endTime)} civarı boşalacak</Text>
            {item.decibel > 0 && (
              <Text style={styles.dbText}>🔊 Masa Gürültüsü: {item.decibel} dB</Text>
            )}
          </View>
        ) : (
          <Text style={styles.availableText}>Şu an oturmaya uygun. QR okutup yer kapabilirsin.</Text>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <Text style={styles.headerTitle}>KütüpSpot</Text>
        <Text style={styles.headerSub}>Canlı Kütüphane Doluluk & Gürültü Radarı</Text>
      </View>

      {/* Üst Özet Kartları */}
      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Doluluk Oranı</Text>
          <Text style={styles.statValue}>%{occupancyRate}</Text>
          <Text style={styles.statSub}>
            {occupiedDesks.length} / {totalDesks} Masa Dolu
          </Text>
        </View>

        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Ortam Gürültüsü</Text>
          <Text style={[styles.statValue, { color: noiseStatus.color }]}>{avgDecibel} dB</Text>
          <Text style={[styles.statSub, { color: noiseStatus.color, fontWeight: '600' }]}>
            {noiseStatus.text}
          </Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Masalar ({totalDesks})</Text>

      <FlatList
        data={desks}
        keyExtractor={(item) => item.id}
        renderItem={renderDeskItem}
        contentContainerStyle={{ paddingBottom: 20 }}
        ListEmptyComponent={
          <Text style={styles.emptyList}>
            Henüz masa eklenmemiş. Sağ alttaki "Masa Yönetimi" sekmesinden örnek masalar ekleyin.
          </Text>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', paddingHorizontal: 16 },
  header: { marginTop: 12, marginBottom: 16 },
  headerTitle: { fontSize: 28, fontWeight: '800', color: '#1e3a8a' },
  headerSub: { fontSize: 13, color: '#64748b', marginTop: 2 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  statBox: {
    flex: 0.48,
    backgroundColor: '#ffffff',
    padding: 16,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  statLabel: { fontSize: 13, color: '#64748b', fontWeight: '600' },
  statValue: { fontSize: 28, fontWeight: '800', color: '#0f172a', marginVertical: 4 },
  statSub: { fontSize: 12, color: '#64748b' },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#0f172a', marginBottom: 10 },
  card: {
    backgroundColor: '#ffffff',
    padding: 16,
    borderRadius: 14,
    marginBottom: 12,
    borderLeftWidth: 6,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardEmpty: { borderLeftColor: '#22c55e' },
  cardOccupied: { borderLeftColor: '#ef4444' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  deskTitle: { fontSize: 18, fontWeight: '700', color: '#1e293b' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  badgeEmpty: { backgroundColor: '#dcfce7' },
  badgeOccupied: { backgroundColor: '#fee2e2' },
  badgeText: { fontSize: 12, fontWeight: '700', color: '#0f172a' },
  floorText: { fontSize: 13, color: '#64748b', marginTop: 4 },
  occupiedDetails: { marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  detailText: { fontSize: 14, color: '#334155', fontWeight: '500' },
  timeText: { fontSize: 14, color: '#dc2626', fontWeight: '700', marginTop: 3 },
  dbText: { fontSize: 13, color: '#475569', marginTop: 3 },
  availableText: { fontSize: 13, color: '#16a34a', marginTop: 8, fontWeight: '500' },
  emptyList: { textAlign: 'center', color: '#64748b', marginTop: 40, fontSize: 15 },
});
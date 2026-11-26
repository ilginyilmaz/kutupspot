import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  SafeAreaView,
  StatusBar,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebaseConfig';

const CATEGORIES = [
  'Tümü',
  'Sessiz Salon',
  'Bilgisayarlı Sınıf',
  'Ses Geçirmez Oda',
  'Grup Çalışma',
];

export default function HomeScreen() {
  const [desks, setDesks] = useState([]);
  const [now, setNow] = useState(Date.now());
  const [selectedLibrary, setSelectedLibrary] = useState('Tümü');
  const [selectedCategory, setSelectedCategory] = useState('Tümü');

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'desks'), (snapshot) => {
      const list = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      list.sort((a, b) => a.id.localeCompare(b.id));
      setDesks(list);
    });
    return () => unsubscribe();
  }, []);

  // Veritabanındaki benzersiz kütüphane isimlerini çıkar
  const libraries = ['Tümü', ...new Set(desks.map((d) => d.libraryName).filter(Boolean))];

  // Seçili Kütüphane ve Kategoriye göre masaları filtrele
  const filteredDesks = desks.filter((d) => {
    const libMatch = selectedLibrary === 'Tümü' || d.libraryName === selectedLibrary;
    const catMatch = selectedCategory === 'Tümü' || d.category === selectedCategory;
    return libMatch && catMatch;
  });

  // Filtrelenen alana göre Doluluk ve Boşluk İstatistikleri
  const totalDesks = filteredDesks.length;
  const activeDesks = filteredDesks.filter(
    (d) => (d.status === 'occupied' || d.status === 'break') && d.endTime > now
  );
  const emptyCount = totalDesks - activeDesks.length;
  const occupancyRate = totalDesks > 0 ? Math.round((activeDesks.length / totalDesks) * 100) : 0;

  // Ortalama Desibel Hesabı
  const activeDecibels = activeDesks.filter((d) => d.decibel > 0).map((d) => d.decibel);
  const avgDecibel =
    activeDecibels.length > 0
      ? Math.round(activeDecibels.reduce((a, b) => a + b, 0) / activeDecibels.length)
      : 32;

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
    const isTimeValid = item.endTime > now;
    const isBreak = item.status === 'break' && isTimeValid;
    const isOccupied = item.status === 'occupied' && isTimeValid;

    let cardStyle = styles.cardEmpty;
    let badgeStyle = styles.badgeEmpty;
    let badgeLabel = 'BOŞ';

    if (isBreak) {
      cardStyle = styles.cardBreak;
      badgeStyle = styles.badgeBreak;
      badgeLabel = '☕ MOLADA';
    } else if (isOccupied) {
      cardStyle = styles.cardOccupied;
      badgeStyle = styles.badgeOccupied;
      badgeLabel = 'DOLU';
    }

    return (
      <View style={[styles.card, cardStyle]}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.deskTitle}>{item.id.replace('_', ' ')}</Text>
            <Text style={styles.metaText}>
              🏛️ {item.libraryName || 'Merkez Kütüphane'} • {item.floor || '1. Kat'}
            </Text>
          </View>
          <View style={[styles.badge, badgeStyle]}>
            <Text style={styles.badgeText}>{badgeLabel}</Text>
          </View>
        </View>

        <View style={styles.categoryTag}>
          <Text style={styles.categoryTagText}>📌 {item.category || 'Sessiz Salon'}</Text>
        </View>

        {isBreak ? (
          <View style={styles.occupiedDetails}>
            <Text style={styles.detailText}>👤 {item.studentName} (Kısa Molada)</Text>
            {item.breakEndTime > now ? (
              <Text style={styles.breakTimeText}>
                ⏳ {formatTime(item.breakEndTime)} tarihine kadar dönmezse masa devralınabilir
              </Text>
            ) : (
              <Text style={styles.timeText}>
                ⚠️ Mola süresi doldu! QR okutarak masayı alabilirsiniz.
              </Text>
            )}
          </View>
        ) : isOccupied ? (
          <View style={styles.occupiedDetails}>
            <Text style={styles.detailText}>👤 {item.studentName || 'Öğrenci'}</Text>
            <Text style={styles.timeText}>⏰ {formatTime(item.endTime)} civarı boşalacak</Text>
            {item.decibel > 0 && (
              <Text style={styles.dbText}>🔊 Masa Gürültüsü: {item.decibel} dB</Text>
            )}
          </View>
        ) : (
          <Text style={styles.availableText}>
            ✅ Şu an boş. QR okutup hemen oturabilirsiniz.
          </Text>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <Text style={styles.headerTitle}>KütüpSpot</Text>
        <Text style={styles.headerSub}>Kategori Bazlı Canlı Doluluk & Gürültü Radarı</Text>
      </View>

      {/* Kütüphane Filtresi */}
      <View style={{ marginBottom: 8 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {libraries.map((lib) => (
            <TouchableOpacity
              key={lib}
              style={[styles.libChip, selectedLibrary === lib && styles.libChipActive]}
              onPress={() => setSelectedLibrary(lib)}
            >
              <Text style={[styles.libText, selectedLibrary === lib && styles.libTextActive]}>
                🏛️ {lib}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Kategori Filtresi */}
      <View style={{ marginBottom: 14 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat}
              style={[styles.catChip, selectedCategory === cat && styles.catChipActive]}
              onPress={() => setSelectedCategory(cat)}
            >
              <Text style={[styles.catText, selectedCategory === cat && styles.catTextActive]}>
                {cat}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Dinamik Özet Kartları (Seçilen Kategoriye Göre Değişir) */}
      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Seçili Alan Doluluğu</Text>
          <Text style={styles.statValue}>%{occupancyRate}</Text>
          <Text style={styles.statSub}>
            🟢 {emptyCount} Boş / 🔴 {activeDesks.length} Dolu
          </Text>
        </View>

        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Alan Gürültüsü</Text>
          <Text style={[styles.statValue, { color: noiseStatus.color }]}>{avgDecibel} dB</Text>
          <Text style={[styles.statSub, { color: noiseStatus.color, fontWeight: '600' }]}>
            {noiseStatus.text}
          </Text>
        </View>
      </View>

      <FlatList
        data={filteredDesks}
        keyExtractor={(item) => item.id}
        renderItem={renderDeskItem}
        contentContainerStyle={{ paddingBottom: 20 }}
        ListEmptyComponent={
          <Text style={styles.emptyList}>
            Bu kütüphane ve kategoride henüz tanımlı alan yok.
          </Text>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', paddingHorizontal: 16 },
  header: { marginTop: 10, marginBottom: 12 },
  headerTitle: { fontSize: 26, fontWeight: '800', color: '#1e3a8a' },
  headerSub: { fontSize: 12, color: '#64748b' },
  libChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#e2e8f0',
    marginRight: 8,
  },
  libChipActive: { backgroundColor: '#0f172a' },
  libText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  libTextActive: { color: '#fff' },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    marginRight: 8,
  },
  catChipActive: { backgroundColor: '#1e3a8a', borderColor: '#1e3a8a' },
  catText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  catTextActive: { color: '#fff' },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 },
  statBox: {
    flex: 0.48,
    backgroundColor: '#ffffff',
    padding: 14,
    borderRadius: 14,
    elevation: 2,
  },
  statLabel: { fontSize: 12, color: '#64748b', fontWeight: '600' },
  statValue: { fontSize: 26, fontWeight: '800', color: '#0f172a', marginVertical: 2 },
  statSub: { fontSize: 12, color: '#475569', fontWeight: '600' },
  card: {
    backgroundColor: '#ffffff',
    padding: 15,
    borderRadius: 14,
    marginBottom: 10,
    borderLeftWidth: 6,
    elevation: 2,
  },
  cardEmpty: { borderLeftColor: '#22c55e' },
  cardBreak: { borderLeftColor: '#f59e0b' },
  cardOccupied: { borderLeftColor: '#ef4444' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  deskTitle: { fontSize: 18, fontWeight: '800', color: '#1e293b' },
  metaText: { fontSize: 12, color: '#64748b', marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  badgeEmpty: { backgroundColor: '#dcfce7' },
  badgeBreak: { backgroundColor: '#fef3c7' },
  badgeOccupied: { backgroundColor: '#fee2e2' },
  badgeText: { fontSize: 11, fontWeight: '800', color: '#0f172a' },
  categoryTag: {
    alignSelf: 'flex-start',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 8,
  },
  categoryTagText: { fontSize: 12, fontWeight: '700', color: '#1e3a8a' },
  occupiedDetails: { marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  detailText: { fontSize: 13, color: '#334155', fontWeight: '600' },
  timeText: { fontSize: 13, color: '#dc2626', fontWeight: '700', marginTop: 3 },
  breakTimeText: { fontSize: 13, color: '#d97706', fontWeight: '700', marginTop: 3 },
  dbText: { fontSize: 12, color: '#475569', marginTop: 3 },
  availableText: { fontSize: 13, color: '#16a34a', marginTop: 8, fontWeight: '600' },
  emptyList: { textAlign: 'center', color: '#64748b', marginTop: 40, fontSize: 14 },
});
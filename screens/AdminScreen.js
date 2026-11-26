import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Alert,
  SafeAreaView,
  Modal,
  ScrollView,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { collection, doc, setDoc, updateDoc, deleteDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebaseConfig';

const CATEGORIES = [
  'Sessiz Salon',
  'Bilgisayarlı Sınıf',
  'Ses Geçirmez Oda',
  'Grup Çalışma',
];

export default function AdminScreen() {
  const [libraryName, setLibraryName] = useState('Merkez Kütüphane');
  const [floor, setFloor] = useState('1. Kat');
  const [category, setCategory] = useState('Sessiz Salon');
  const [deskCode, setDeskCode] = useState('');
  const [desks, setDesks] = useState([]);
  const [selectedQrDesk, setSelectedQrDesk] = useState(null);

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'desks'), (snapshot) => {
      const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => a.id.localeCompare(b.id));
      setDesks(list);
    });
    return () => unsubscribe();
  }, []);

  // Yeni Masa Ekleme (CREATE)
  const handleAddDesk = async () => {
    const cleanId = deskCode.trim().toUpperCase().replace(/\s+/g, '_');
    if (!cleanId) {
      Alert.alert('Hata', 'Lütfen bir masa/oda kodu girin (Örn: MASA_01 veya ODA_01)');
      return;
    }

    try {
      await setDoc(doc(db, 'desks', cleanId), {
        libraryName: libraryName.trim() || 'Merkez Kütüphane',
        floor: floor.trim() || '1. Kat',
        category: category,
        status: 'empty',
        studentName: '',
        endTime: 0,
        breakEndTime: 0,
        decibel: 0,
      });
      setDeskCode('');
      Alert.alert('Başarılı', `${cleanId} (${category}) sisteme eklendi!`);
    } catch (error) {
      Alert.alert('Hata', 'Masa eklenemedi: ' + error.message);
    }
  };

  // Tek Tuşla Farklı Kategorilerde 6 Örnek Alan Oluşturma
  const seedDemoDesks = async () => {
    const samples = [
      { id: 'MASA_01', libraryName: 'Merkez Kütüphane', floor: '1. Kat', category: 'Sessiz Salon' },
      { id: 'MASA_02', libraryName: 'Merkez Kütüphane', floor: '1. Kat', category: 'Sessiz Salon' },
      { id: 'PC_01', libraryName: 'Merkez Kütüphane', floor: '2. Kat', category: 'Bilgisayarlı Sınıf' },
      { id: 'PC_02', libraryName: 'Merkez Kütüphane', floor: '2. Kat', category: 'Bilgisayarlı Sınıf' },
      { id: 'ODA_01', libraryName: 'Merkez Kütüphane', floor: '3. Kat', category: 'Ses Geçirmez Oda' },
      { id: 'MUH_01', libraryName: 'Mühendislik Salonu', floor: 'Zemin Kat', category: 'Grup Çalışma' },
    ];
    for (const s of samples) {
      await setDoc(doc(db, 'desks', s.id), {
        libraryName: s.libraryName,
        floor: s.floor,
        category: s.category,
        status: 'empty',
        studentName: '',
        endTime: 0,
        breakEndTime: 0,
        decibel: 0,
      });
    }
    Alert.alert('Hazır', '2 Kütüphane ve 4 farklı kategoride 6 örnek alan yüklendi!');
  };

  // Zorla Boşa Çıkarma
  const handleResetDesk = async (id) => {
    await updateDoc(doc(db, 'desks', id), {
      status: 'empty',
      studentName: '',
      endTime: 0,
      breakEndTime: 0,
      decibel: 0,
    });
    Alert.alert('Sıfırlandı', `${id} tekrar BOŞ durumuna getirildi.`);
  };

  // Masa Silme
  const handleDeleteDesk = (id) => {
    Alert.alert('Alanı Sil', `${id} silinsin mi?`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          await deleteDoc(doc(db, 'desks', id));
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Alan & Masa Yönetimi</Text>
        <Text style={styles.sub}>Kütüphane, kat ve kategori bazlı masa/oda tanımlayın.</Text>

        <View style={styles.form}>
          <Text style={styles.label}>Kütüphane Adı:</Text>
          <TextInput
            style={styles.input}
            placeholder="Örn: Merkez Kütüphane"
            value={libraryName}
            onChangeText={setLibraryName}
          />

          <View style={styles.rowInputs}>
            <View style={{ flex: 0.45 }}>
              <Text style={styles.label}>Kat:</Text>
              <TextInput
                style={styles.input}
                placeholder="Örn: 1. Kat"
                value={floor}
                onChangeText={setFloor}
              />
            </View>
            <View style={{ flex: 0.52 }}>
              <Text style={styles.label}>Masa / Oda No:</Text>
              <TextInput
                style={styles.input}
                placeholder="Örn: PC_03 / ODA_02"
                value={deskCode}
                onChangeText={setDeskCode}
                autoCapitalize="characters"
              />
            </View>
          </View>

          <Text style={styles.label}>Kategori Seçin:</Text>
          <View style={styles.catGrid}>
            {CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[styles.catChip, category === cat && styles.catChipActive]}
                onPress={() => setCategory(cat)}
              >
                <Text style={[styles.catChipText, category === cat && styles.catChipTextActive]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity style={styles.addBtn} onPress={handleAddDesk}>
            <Text style={styles.btnText}>+ Yeni Masa / Oda Ekle</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.seedBtn} onPress={seedDemoDesks}>
            <Text style={styles.seedBtnText}>⚡ Örnek Kütüphane & Kategorileri Yükle</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.listHeader}>Kayıtlı Alanlar ({desks.length})</Text>

        {desks.map((item) => {
          const isOccupied =
            (item.status === 'occupied' || item.status === 'break') && item.endTime > Date.now();
          return (
            <View key={item.id} style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>
                  {item.id} {isOccupied ? '🔴' : '🟢'}
                </Text>
                <Text style={styles.rowSub}>
                  {item.libraryName} • {item.floor} • {item.category}
                </Text>
              </View>

              <View style={styles.actions}>
                <TouchableOpacity style={styles.qrBtn} onPress={() => setSelectedQrDesk(item)}>
                  <Text style={styles.qrText}>QR</Text>
                </TouchableOpacity>

                {isOccupied && (
                  <TouchableOpacity
                    style={styles.resetBtn}
                    onPress={() => handleResetDesk(item.id)}
                  >
                    <Text style={styles.resetText}>Boşalt</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity style={styles.delBtn} onPress={() => handleDeleteDesk(item.id)}>
                  <Text style={styles.delText}>Sil</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}
        <View style={{ height: 30 }} />
      </ScrollView>

      {/* QR Kod Gösterim Penceresi */}
      <Modal visible={!!selectedQrDesk} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{selectedQrDesk?.id.replace('_', ' ')}</Text>
            <Text style={styles.modalSub}>
              {selectedQrDesk?.libraryName} - {selectedQrDesk?.category}
            </Text>

            <View style={styles.qrWrapper}>
              {selectedQrDesk && (
                <QRCode value={selectedQrDesk.id} size={200} color="#0f172a" backgroundColor="#fff" />
              )}
            </View>

            <TouchableOpacity style={styles.closeModalBtn} onPress={() => setSelectedQrDesk(null)}>
              <Text style={styles.closeModalText}>Kapat</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', paddingHorizontal: 16 },
  title: { fontSize: 24, fontWeight: '800', color: '#1e3a8a', marginTop: 12 },
  sub: { fontSize: 13, color: '#64748b', marginBottom: 14 },
  form: { backgroundColor: '#fff', padding: 14, borderRadius: 16, marginBottom: 16 },
  label: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 4 },
  rowInputs: { flexDirection: 'row', justifyContent: 'space-between' },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
    fontSize: 14,
  },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 },
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  catChipActive: { backgroundColor: '#1e3a8a', borderColor: '#1e3a8a' },
  catChipText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  catChipTextActive: { color: '#fff' },
  addBtn: { backgroundColor: '#1e3a8a', padding: 13, borderRadius: 10, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  seedBtn: {
    marginTop: 8,
    backgroundColor: '#e0e7ff',
    padding: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  seedBtnText: { color: '#1e3a8a', fontWeight: '700', fontSize: 13 },
  listHeader: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 8 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
  },
  rowTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  rowSub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  actions: { flexDirection: 'row', gap: 5 },
  qrBtn: { backgroundColor: '#dbeafe', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8 },
  qrText: { color: '#1e3a8a', fontWeight: '800', fontSize: 12 },
  resetBtn: { backgroundColor: '#fef3c7', paddingHorizontal: 9, paddingVertical: 7, borderRadius: 8 },
  resetText: { color: '#b45309', fontWeight: '700', fontSize: 12 },
  delBtn: { backgroundColor: '#fee2e2', paddingHorizontal: 9, paddingVertical: 7, borderRadius: 8 },
  delText: { color: '#dc2626', fontWeight: '700', fontSize: 12 },
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: '#fff',
    width: '100%',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
  },
  modalTitle: { fontSize: 24, fontWeight: '800', color: '#1e3a8a' },
  modalSub: { fontSize: 14, color: '#64748b', marginBottom: 20, textAlign: 'center' },
  qrWrapper: {
    padding: 16,
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#e2e8f0',
    marginBottom: 20,
  },
  closeModalBtn: {
    backgroundColor: '#1e3a8a',
    width: '100%',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  closeModalText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
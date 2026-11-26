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
} from 'react-native';
import { collection, doc, setDoc, updateDoc, deleteDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebaseConfig';

export default function AdminScreen() {
  const [deskCode, setDeskCode] = useState('');
  const [floor, setFloor] = useState('1. Kat - Sessiz Salon');
  const [desks, setDesks] = useState([]);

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
      Alert.alert('Hata', 'Lütfen bir masa kodu girin (Örn: MASA_01)');
      return;
    }

    try {
      await setDoc(doc(db, 'desks', cleanId), {
        floor: floor.trim() || '1. Kat',
        status: 'empty',
        studentName: '',
        endTime: 0,
        decibel: 0,
      });
      setDeskCode('');
      Alert.alert('Başarılı', `${cleanId} sisteme eklendi!`);
    } catch (error) {
      Alert.alert('Hata', 'Masa eklenemedi: ' + error.message);
    }
  };

  // Tek Tuşla Örnek 4 Masa Oluşturma
  const seedDemoDesks = async () => {
    const samples = [
      { id: 'MASA_01', floor: '1. Kat - Sessiz Salon' },
      { id: 'MASA_02', floor: '1. Kat - Sessiz Salon' },
      { id: 'MASA_03', floor: '2. Kat - Grup Çalışma' },
      { id: 'MASA_04', floor: '2. Kat - Pencere Kenarı' },
    ];
    for (const s of samples) {
      await setDoc(doc(db, 'desks', s.id), {
        floor: s.floor,
        status: 'empty',
        studentName: '',
        endTime: 0,
        decibel: 0,
      });
    }
    Alert.alert('Hazır', '4 adet örnek masa sıfırlandı ve yüklendi!');
  };

  // Dolu Masayı Zorla Boşa Çıkarma (UPDATE)
  const handleResetDesk = async (id) => {
    await updateDoc(doc(db, 'desks', id), {
      status: 'empty',
      studentName: '',
      endTime: 0,
      decibel: 0,
    });
    Alert.alert('Sıfırlandı', `${id} tekrar BOŞ durumuna getirildi.`);
  };

  // Masa Silme (DELETE)
  const handleDeleteDesk = (id) => {
    Alert.alert('Masayı Sil', `${id} silinsin mi?`, [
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
      <Text style={styles.title}>Masa Yönetimi (CRUD)</Text>
      <Text style={styles.sub}>Masaları ekleyin, sıfırlayın veya silin.</Text>

      <View style={styles.form}>
        <TextInput
          style={styles.input}
          placeholder="Masa Kodu (Örn: MASA_05)"
          value={deskCode}
          onChangeText={setDeskCode}
          autoCapitalize="characters"
        />
        <TextInput
          style={styles.input}
          placeholder="Kat / Bölüm (Örn: 1. Kat - Sessiz)"
          value={floor}
          onChangeText={setFloor}
        />
        <TouchableOpacity style={styles.addBtn} onPress={handleAddDesk}>
          <Text style={styles.btnText}>+ Yeni Masa Ekle</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.seedBtn} onPress={seedDemoDesks}>
          <Text style={styles.seedBtnText}>⚡ Tüm Örnek Masaları Sıfırla / Yükle</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={desks}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => {
          const isOccupied = item.status === 'occupied' && item.endTime > Date.now();
          return (
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>
                  {item.id} {isOccupied ? '🔴' : '🟢'}
                </Text>
                <Text style={styles.rowSub}>{item.floor}</Text>
              </View>

              <View style={styles.actions}>
                {isOccupied && (
                  <TouchableOpacity
                    style={styles.resetBtn}
                    onPress={() => handleResetDesk(item.id)}
                  >
                    <Text style={styles.resetText}>Boşalt</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.delBtn}
                  onPress={() => handleDeleteDesk(item.id)}
                >
                  <Text style={styles.delText}>Sil</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', padding: 16 },
  title: { fontSize: 24, fontWeight: '800', color: '#1e3a8a', marginTop: 10 },
  sub: { fontSize: 13, color: '#64748b', marginBottom: 16 },
  form: { backgroundColor: '#fff', padding: 14, borderRadius: 14, marginBottom: 16 },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    fontSize: 15,
  },
  addBtn: {
    backgroundColor: '#1e3a8a',
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  seedBtn: {
    marginTop: 10,
    backgroundColor: '#e0e7ff',
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  seedBtnText: { color: '#1e3a8a', fontWeight: '700', fontSize: 14 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 12,
    marginBottom: 8,
  },
  rowTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  rowSub: { fontSize: 13, color: '#64748b' },
  actions: { flexDirection: 'row', gap: 8 },
  resetBtn: { backgroundColor: '#fef3c7', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  resetText: { color: '#b45309', fontWeight: '700' },
  delBtn: { backgroundColor: '#fee2e2', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  delText: { color: '#dc2626', fontWeight: '700' },
});
import React, { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useThemeStore } from '../../store/themeStore';
import { useSyncStore } from '../../store/syncStore';
import { createContact, deleteContact, getAllContacts } from '../../services/contactService';
import { deleteTemplate, getAllTemplates } from '../../services/templateService';
import { ContactRecord, ContactType, TemplateRecord } from '../../types';
import { Badge, Button, Card, EmptyState, Input } from '../../components/ui';

export function TemplatesPartiesScreen() {
  const { colors } = useThemeStore();
  const { refreshPendingCount } = useSyncStore();

  const [tab, setTab] = useState<'PARTIES' | 'TEMPLATES'>('PARTIES');
  const [contacts, setContacts] = useState<ContactRecord[]>([]);
  const [templates, setTemplates] = useState<TemplateRecord[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  // Add contact modal
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<ContactType>('CONSIGNEE');
  const [taxId, setTaxId] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    const [cRes, tRes] = await Promise.all([
      getAllContacts().catch(() => ({ contacts: [] })),
      getAllTemplates().catch(() => ({ templates: [] })),
    ]);
    setContacts(cRes.contacts);
    setTemplates(tRes.templates);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  const handleSaveContact = async () => {
    if (!name.trim()) {
      Alert.alert('Validation', 'Party name is required.');
      return;
    }
    setSaving(true);
    try {
      const res = await createContact({
        type,
        name: name.trim(),
        company: name.trim(),
        taxId: taxId.trim() || undefined,
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        address: address.trim() || undefined,
      });
      await refreshPendingCount();
      setModalOpen(false);
      setName('');
      setTaxId('');
      setPhone('');
      setEmail('');
      setAddress('');
      await loadAll();
      Alert.alert(res.queuedOffline ? 'Saved Offline' : 'Saved', 'Party synced to directory.');
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Unable to save party.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteContact = (c: ContactRecord) => {
    Alert.alert('Delete Party', `Delete ${c.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteContact(c.id);
          await loadAll();
        },
      },
    ]);
  };

  const handleDeleteTemplate = (t: TemplateRecord) => {
    Alert.alert('Delete Template', `Delete ${t.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteTemplate(t.id);
          await loadAll();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['bottom']}>
      <View style={styles.topBar}>
        <View style={[styles.segment, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TouchableOpacity
            onPress={() => setTab('PARTIES')}
            style={[styles.segBtn, tab === 'PARTIES' && { backgroundColor: colors.primary }]}
          >
            <Text style={{ color: tab === 'PARTIES' ? '#fff' : colors.textMuted, fontSize: 12, fontWeight: '700' }}>
              Parties ({contacts.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setTab('TEMPLATES')}
            style={[styles.segBtn, tab === 'TEMPLATES' && { backgroundColor: colors.primary }]}
          >
            <Text style={{ color: tab === 'TEMPLATES' ? '#fff' : colors.textMuted, fontSize: 12, fontWeight: '700' }}>
              Templates ({templates.length})
            </Text>
          </TouchableOpacity>
        </View>
        {tab === 'PARTIES' ? (
          <Button title="Add" icon="add" compact onPress={() => setModalOpen(true)} />
        ) : null}
      </View>

      {tab === 'PARTIES' ? (
        <FlatList
          data={contacts}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
          ListEmptyComponent={
            <EmptyState
              icon="people-outline"
              title="No parties yet"
              description="Add customers, shippers, consignees, or vendors synced with CargoMS Web."
              actionLabel="Add Party"
              onAction={() => setModalOpen(true)}
            />
          }
          renderItem={({ item }) => (
            <Card style={styles.card}>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { color: colors.text }]}>{item.name}</Text>
                  <Text style={[styles.meta, { color: colors.textMuted }]}>
                    {item.taxId ? `GSTIN: ${item.taxId}` : item.email || item.phone || 'No contact details'}
                  </Text>
                </View>
                <Badge label={item.type} tone="info" />
                <TouchableOpacity onPress={() => handleDeleteContact(item)} style={{ padding: 6 }}>
                  <Ionicons name="trash-outline" size={16} color={colors.danger} />
                </TouchableOpacity>
              </View>
            </Card>
          )}
        />
      ) : (
        <FlatList
          data={templates}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
          ListEmptyComponent={
            <EmptyState
              icon="bookmarks-outline"
              title="No templates synced"
              description="Templates saved on CargoMS Web or Desktop will appear here automatically."
            />
          }
          renderItem={({ item }) => (
            <Card style={styles.card}>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { color: colors.text }]}>{item.name}</Text>
                  <Text style={[styles.meta, { color: colors.textMuted }]}>
                    {item.documentType} {item.description ? `• ${item.description}` : ''}
                  </Text>
                </View>
                {item.isDefault ? <Badge label="Default" tone="success" /> : null}
                <TouchableOpacity onPress={() => handleDeleteTemplate(item)} style={{ padding: 6 }}>
                  <Ionicons name="trash-outline" size={16} color={colors.danger} />
                </TouchableOpacity>
              </View>
            </Card>
          )}
        />
      )}

      {/* Create Party Modal */}
      <Modal visible={modalOpen} animationType="slide" transparent>
        <View style={styles.backdrop}>
          <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.sheetHead}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>Add Party / Contact</Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
            <Input label="Company / Party Name" placeholder="Global Cargo Pvt Ltd" value={name} onChangeText={setName} />
            <View style={styles.typeRow}>
              {(['CONSIGNEE', 'SHIPPER', 'CARRIER', 'AGENT'] as ContactType[]).map((t) => {
                const active = type === t;
                return (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setType(t)}
                    style={[
                      styles.typeChip,
                      { backgroundColor: active ? colors.primary : colors.bgSecondary },
                    ]}
                  >
                    <Text style={{ color: active ? '#fff' : colors.textSecondary, fontSize: 10, fontWeight: '700' }}>
                      {t}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Input label="GSTIN / Tax ID" autoCapitalize="characters" value={taxId} onChangeText={setTaxId} />
            <Input label="Phone" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
            <Input label="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
            <Input label="Address" multiline value={address} onChangeText={setAddress} />
            <Button title="Save & Sync Party" loading={saving} onPress={handleSaveContact} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16, paddingBottom: 8 },
  segment: { flex: 1, flexDirection: 'row', padding: 4, borderRadius: 11, borderWidth: 1 },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  list: { padding: 16, paddingTop: 6, paddingBottom: 32 },
  card: { marginBottom: 10, padding: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontSize: 14, fontWeight: '700' },
  meta: { fontSize: 11, marginTop: 2 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, borderWidth: 1, padding: 20, paddingBottom: 32 },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sheetTitle: { fontSize: 17, fontWeight: '800' },
  typeRow: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  typeChip: { flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center' },
});

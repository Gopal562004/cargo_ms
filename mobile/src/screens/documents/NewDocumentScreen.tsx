import React from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';
import { DOCUMENT_CATEGORIES, DOCUMENT_TYPES } from '../../constants/cargo';
import {
  isDocumentTypeAllowed,
  isSubscriptionExpired,
} from '../../constants/permissions';
import { DocumentCategory } from '../../types';
import { Badge, Card } from '../../components/ui';

const CATEGORY_ORDER: DocumentCategory[] = ['AIR_FREIGHT', 'EDI', 'SEA_FREIGHT', 'OTHER'];

export function NewDocumentScreen({ navigation }: any) {
  const { colors } = useThemeStore();
  const { user } = useAuthStore();
  const expired = isSubscriptionExpired(user);

  const handleSelect = (docType: string, category: DocumentCategory) => {
    if (expired) {
      Alert.alert(
        'Subscription Expired',
        'Renew your plan on the CargoMS Web Portal and sync to create new documents.'
      );
      return;
    }
    if (!isDocumentTypeAllowed(user, docType)) {
      Alert.alert(
        'Access Restricted',
        'Your account does not have permission for this module. Contact your Master Admin.'
      );
      return;
    }
    navigation.navigate('DocumentDetail', {
      mode: 'create',
      documentType: docType,
      category,
      invoiceKind: docType === 'TAX_INVOICE' ? 'SALES' : undefined,
    });
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.intro, { color: colors.textMuted }]}>
          Select a freight, EDI, or billing document to create. Saved documents sync automatically with CargoMS Web & Desktop.
        </Text>

        {CATEGORY_ORDER.map((catId) => {
          const cat = DOCUMENT_CATEGORIES[catId];
          const types = Object.entries(DOCUMENT_TYPES).filter(
            ([typeKey, meta]) => meta.category === catId && isDocumentTypeAllowed(user, typeKey)
          );
          if (types.length === 0) return null;

          return (
            <View key={catId} style={styles.section}>
              <View style={styles.sectionHead}>
                <Ionicons name={cat.icon as any} size={17} color={colors.primaryText} />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>{cat.name}</Text>
              </View>

              <View style={styles.grid}>
                {types.map(([typeKey, meta]) => {
                  const allowed = !expired;
                  return (
                    <Card
                      key={typeKey}
                      onPress={() => handleSelect(typeKey, catId)}
                      style={[styles.typeCard, !allowed && { opacity: 0.55 }]}
                    >
                      <View style={styles.typeTop}>
                        <View style={[styles.typeIcon, { backgroundColor: colors.primarySoft }]}>
                          <Ionicons name={meta.icon as any} size={18} color={colors.primaryText} />
                        </View>
                        {!allowed ? (
                          <Badge label="Locked" tone="danger" />
                        ) : (
                          <Ionicons name="add-circle-outline" size={18} color={colors.textMuted} />
                        )}
                      </View>
                      <Text style={[styles.typeName, { color: colors.text }]} numberOfLines={2}>
                        {meta.name}
                      </Text>
                      <Text style={[styles.typeDesc, { color: colors.textMuted }]} numberOfLines={2}>
                        {meta.description}
                      </Text>
                    </Card>
                  );
                })}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 32 },
  intro: { fontSize: 13, lineHeight: 19, marginBottom: 14 },
  section: { marginBottom: 18 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeCard: { width: '48.5%', padding: 11 },
  typeTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 7 },
  typeIcon: { width: 32, height: 32, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  typeName: { fontSize: 13, fontWeight: '700', lineHeight: 17 },
  typeDesc: { fontSize: 11, marginTop: 3, lineHeight: 15 },
});

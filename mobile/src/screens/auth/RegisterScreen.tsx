import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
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
import { BrandLogo } from '../../components/BrandLogo';
import { Button, Card, Input } from '../../components/ui';

export function RegisterScreen({ navigation }: any) {
  const { colors } = useThemeStore();
  const { register } = useAuthStore();

  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRegister = async () => {
    setError('');
    if (!name.trim() || !email.trim() || password.length < 6) {
      setError('Enter your name, valid email, and a password of at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      await register({ name: name.trim(), email: email.trim(), password, company: company.trim() || undefined });
      Alert.alert(
        'Account Created',
        'Your CargoMS account is ready. Please sign in to start syncing.',
        [{ text: 'Sign In', onPress: () => navigation.goBack() }]
      );
    } catch (err: any) {
      setError(err?.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" bounces alwaysBounceVertical overScrollMode="always">
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color={colors.text} />
            <Text style={{ color: colors.text, fontWeight: '600', fontSize: 14 }}>Back to Sign In</Text>
          </TouchableOpacity>

          <BrandLogo size="sm" subtitle="Create Workspace" />

          <Text style={[styles.title, { color: colors.text }]}>Create CargoMS Account</Text>
          <Text style={[styles.sub, { color: colors.textMuted }]}>
            Your new account automatically works across Web, Desktop, and Mobile portals.
          </Text>

          <Card style={{ padding: 18 }}>
            {error ? (
              <View style={[styles.errorBox, { backgroundColor: colors.dangerSoft }]}>
                <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '600' }}>{error}</Text>
              </View>
            ) : null}

            <Input label="Full Name" placeholder="Rajesh Sharma" value={name} onChangeText={setName} />
            <Input label="Company Name (Optional)" placeholder="Global Freight Logistics" value={company} onChangeText={setCompany} />
            <Input
              label="Email Address"
              placeholder="name@company.com"
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />
            <Input
              label="Password"
              placeholder="Minimum 6 characters"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />

            <Button
              title={loading ? 'Creating...' : 'Create Account'}
              icon="person-add-outline"
              onPress={handleRegister}
              loading={loading}
              style={{ marginTop: 6 }}
            />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 40 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 20 },
  title: { fontSize: 25, fontWeight: '800', marginTop: 18 },
  sub: { fontSize: 13, lineHeight: 19, marginTop: 6, marginBottom: 18 },
  errorBox: { padding: 10, borderRadius: 10, marginBottom: 12 },
});

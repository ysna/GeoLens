import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button, Card, Chip, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { discoveryStyles as ds, HYPOTHESIS_LINE, MineralPicker, ReasonInput } from '@/lib/discovery-ui';
import { getMineral } from '@/lib/minerals';
import {
  ACID_OPTIONS,
  HARDNESS_OPTIONS,
  MAGNETIC_OPTIONS,
  STREAK_OPTIONS,
  STREAK_SWATCH,
  WEIGHT_OPTIONS,
  optionLabel,
} from '@/lib/observations';
import { MAX_PHOTOS, useSession } from '@/lib/session';
import type { Observations } from '@/lib/types';
import { useTheme } from '@/lib/use-theme';

type Field = Exclude<keyof Observations, 'memo'>;
const GROUPS: { key: Field; label: string; options: readonly string[] }[] = [
  { key: 'streak', label: 'Streak', options: STREAK_OPTIONS },
  { key: 'hardness', label: 'Hardness', options: HARDNESS_OPTIONS },
  { key: 'magnetic', label: 'Magnet', options: MAGNETIC_OPTIONS },
  { key: 'weight', label: 'Weight', options: WEIGHT_OPTIONS },
  { key: 'acid', label: 'Vinegar', options: ACID_OPTIONS },
];

/** Discovery for your own specimen: photos → your observations → your hypothesis → then GeoLens. */
export default function DiscoverSpecimen() {
  const { colors } = useTheme();
  const { photos, addPhotos, removePhoto, observations, setObservations } = useSession();
  const [pickId, setPickId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const full = photos.length >= MAX_PHOTOS;
  const pick = getMineral(pickId);

  async function add(source: 'camera' | 'library') {
    if (full) return;
    try {
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) return;
      }
      const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9 };
      const res =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(opts)
          : await ImagePicker.launchImageLibraryAsync({ ...opts, allowsMultipleSelection: true, selectionLimit: MAX_PHOTOS - photos.length });
      if (!res.canceled) addPhotos(res.assets.map((a) => ({ uri: a.uri, width: a.width, height: a.height })));
    } catch {
      Alert.alert("Couldn't load photos", 'Check that the app may use the camera and photos.');
    }
  }

  const toggle = (key: Field, v: string) => setObservations({ ...observations, [key]: observations[key] === v ? null : v });

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: 'Guess first' }} />
      <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={ds.container} keyboardShouldPersistTaps="handled">
        <T muted>{HYPOTHESIS_LINE}</T>

        <Card style={{ gap: Spacing.sm }}>
          <T variant="label">1 · Photos</T>
          <View style={styles.thumbs}>
            {photos.map((p, i) => (
              <View key={p.uri} style={[styles.thumb, { borderColor: colors.brand }]}>
                <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove photo ${i + 1}`}
                  hitSlop={12}
                  onPress={() => removePhoto(i)}
                  style={[styles.remove, { backgroundColor: colors.background }]}>
                  <Ionicons name="close" size={18} color={colors.text} />
                </Pressable>
              </View>
            ))}
          </View>
          {!full && (
            <View style={ds.row}>
              {Platform.OS !== 'web' && (
                <Button title="Camera" variant="secondary" style={{ flex: 1 }} icon={<Ionicons name="camera" size={20} color={colors.text} />} onPress={() => add('camera')} />
              )}
              <Button title="Choose from photos" variant="secondary" style={{ flex: 1 }} icon={<Ionicons name="images-outline" size={20} color={colors.text} />} onPress={() => add('library')} />
            </View>
          )}
        </Card>

        <Card style={{ gap: Spacing.md }}>
          <T variant="label">2 · Your observations</T>
          {GROUPS.map((g) => (
            <View key={g.key} style={{ gap: Spacing.xs }}>
              <T style={{ fontWeight: '800' }}>{g.label}</T>
              <View style={ds.chips} accessibilityRole="radiogroup" accessibilityLabel={g.label}>
                {g.options.map((o) => (
                  <Chip
                    key={o}
                    label={optionLabel(o)}
                    swatch={g.key === 'streak' ? STREAK_SWATCH[o] : undefined}
                    selected={observations[g.key] === o}
                    onPress={() => toggle(g.key, o)}
                  />
                ))}
              </View>
            </View>
          ))}
        </Card>

        <Card style={{ gap: Spacing.sm }}>
          <T variant="label">3 · Your hypothesis</T>
          <T variant="small" muted>
            Pick before you see GeoLens&apos;s answer.
          </T>
          {pick ? (
            <View style={[styles.picked, { backgroundColor: colors.brandSoft }]}>
              <Ionicons name="bulb" size={20} color={colors.accent} />
              <T style={{ flex: 1, fontWeight: '800' }}>{pick.name}</T>
              <Button title="Change" variant="ghost" onPress={() => setPickId(null)} />
            </View>
          ) : (
            <MineralPicker selected={pickId} onSelect={(m) => setPickId(m.id)} />
          )}
          <ReasonInput value={reason} onChange={setReason} />
        </Card>

        <Button
          title={!photos.length ? 'Add a photo first' : !pick ? 'Pick a hypothesis first' : 'Check with GeoLens'}
          disabled={!photos.length || !pick}
          icon={<Ionicons name="search" size={20} color={colors.accentText} />}
          onPress={() => router.push({ pathname: '/discovery/compare', params: { hypothesis: pickId!, reason: reason.trim() } })}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  thumbs: { flexDirection: 'row', gap: Spacing.sm },
  thumb: { width: 84, height: 84, borderRadius: Radius.md, borderWidth: 1.5, overflow: 'hidden' },
  remove: { position: 'absolute', top: 4, right: 4, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  picked: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, borderRadius: Radius.md, paddingLeft: Spacing.md },
});

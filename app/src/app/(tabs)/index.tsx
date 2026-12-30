import Ionicons from '@expo/vector-icons/Ionicons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useIsFocused } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { TrySampleCard } from '@/components/sample-ui';
import { Button, Card, T } from '@/components/ui';
import { EVIDENCE_LINE } from '@/constants/app-info';
import { Radius, Spacing } from '@/constants/theme';
import { MAX_PHOTOS, useSession } from '@/lib/session';
import { useStartSample } from '@/lib/use-sample';
import { useTheme } from '@/lib/use-theme';

/**
 * iOS: stay on the main lens. The default multi-lens camera hands close-ups to the ultra-wide lens, which
 * sits beside the main one. Suspected cause of centered specimens landing low in iPhone photos (Dec 2026).
 * The main lens can't focus closer than about 25 cm, which is why the photo tip gives a distance.
 */
const IOS_LENS = 'AVCaptureDeviceTypeBuiltInWideAngleCamera';

export default function CaptureScreen() {
  const { colors } = useTheme();
  const { photos, addPhotos, removePhoto } = useSession();
  const sample = useStartSample();
  const [permission, requestPermission] = useCameraPermissions();
  const [showTips, setShowTips] = useState(true);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  /** Discovery: record your own guess before GeoLens answers. */
  const [guessFirst, setGuessFirst] = useState(false);
  const cameraRef = useRef<CameraView>(null);
  const focused = useIsFocused();
  const full = photos.length >= MAX_PHOTOS;

  async function takePhoto() {
    if (!cameraRef.current || busy || full) return;
    setBusy(true);
    try {
      const pic = await cameraRef.current.takePictureAsync({ quality: 0.9, shutterSound: false });
      if (pic?.uri) addPhotos([{ uri: pic.uri, width: pic.width, height: pic.height }]);
    } catch {
      Alert.alert('Photo failed', "Couldn't take the photo. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function pickFromGallery() {
    if (full) return;
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: MAX_PHOTOS - photos.length,
        quality: 1,
      });
      if (!res.canceled) {
        addPhotos(res.assets.map((a) => ({ uri: a.uri, width: a.width, height: a.height })));
      }
    } catch {
      Alert.alert("Couldn't load photos", 'Check that the app is allowed to access your photos.');
    }
  }

  const granted = permission?.granted;

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.container}>
      <T variant="small" muted style={styles.motto}>
        {EVIDENCE_LINE}
      </T>
      <View style={[styles.preview, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
        {!permission ? null : granted && !cameraError ? (
          focused && (
            <CameraView
              ref={cameraRef}
              style={StyleSheet.absoluteFill}
              facing="back"
              selectedLens={Platform.OS === 'ios' ? IOS_LENS : undefined}
              onCameraReady={() => setReady(true)}
              onMountError={(e) => setCameraError(e.message || "Can't open the camera.")}
            />
          )
        ) : (
          <PermissionPanel
            error={cameraError}
            canAskAgain={permission.canAskAgain}
            onRequest={requestPermission}
          />
        )}

        {granted && !cameraError && showTips && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Hide photo tips"
            onPress={() => setShowTips(false)}
            style={styles.tips}>
            <T style={styles.tipsText}>☀️ Bright light · 10 in (25 cm) away · coin for scale</T>
          </Pressable>
        )}

        {granted && !cameraError && (
          <View style={styles.controls}>
            <RoundButton
              label="Choose from photos"
              icon="images-outline"
              onPress={pickFromGallery}
              disabled={full}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Take photo"
              disabled={!ready || busy || full}
              onPress={takePhoto}
              style={({ pressed }) => [
                styles.shutter,
                { borderColor: '#fff', opacity: !ready || full ? 0.4 : pressed || busy ? 0.6 : 1 },
              ]}>
              <View style={[styles.shutterInner, { backgroundColor: colors.brand }]} />
            </Pressable>
            <RoundButton
              label="Show photo tips"
              icon="help-circle-outline"
              onPress={() => setShowTips((v) => !v)}
            />
          </View>
        )}
      </View>

      <View style={styles.thumbRow}>
        {Array.from({ length: MAX_PHOTOS }).map((_, i) => {
          const p = photos[i];
          return (
            <View
              key={i}
              style={[styles.thumb, { borderColor: p ? colors.brand : colors.border, backgroundColor: colors.surface }]}>
              {p ? (
                <>
                  <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} contentFit="contain" />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove photo ${i + 1}`}
                    hitSlop={10}
                    onPress={() => removePhoto(i)}
                    style={[styles.remove, { backgroundColor: colors.background }]}>
                    <Ionicons name="close" size={20} color={colors.text} />
                  </Pressable>
                </>
              ) : (
                <Ionicons name="add" size={24} color={colors.textMuted} />
              )}
            </View>
          );
        })}
      </View>

      {!granted && (
        <Button
          title={full ? `Up to ${MAX_PHOTOS} photos` : 'Choose from photos'}
          variant="secondary"
          onPress={pickFromGallery}
          disabled={full}
          icon={<Ionicons name="images-outline" size={20} color={colors.text} />}
        />
      )}

      <TrySampleCard onPress={sample.start} busy={sample.busy} />

      <Button
        title={photos.length ? `Next (${photos.length}/${MAX_PHOTOS})` : 'Take a photo first'}
        disabled={photos.length === 0}
        onPress={() => router.push(guessFirst ? '/discovery/specimen' : '/observe')}
      />
      <T variant="small" muted style={{ textAlign: 'center' }}>
        Up to {MAX_PHOTOS} angles of one specimen
      </T>
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: guessFirst }}
        accessibilityLabel="Guess first"
        accessibilityHint="Write down your own guess before GeoLens answers"
        onPress={() => setGuessFirst((v) => !v)}
        style={[styles.guess, { borderColor: colors.border }]}>
        <Ionicons name="bulb-outline" size={20} color={colors.textMuted} />
        <View style={{ flex: 1 }}>
          <T style={{ fontWeight: '700' }}>Guess first</T>
          <T variant="small" muted>
            Your hypothesis, then the evidence
          </T>
        </View>
        <Switch
          value={guessFirst}
          onValueChange={setGuessFirst}
          trackColor={{ true: colors.primary, false: colors.border }}
          thumbColor={Platform.OS === 'android' ? '#ffffff' : undefined}
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
      </Pressable>
    </ScrollView>
  );
}

function PermissionPanel({
  error,
  canAskAgain,
  onRequest,
}: {
  error: string | null;
  canAskAgain: boolean;
  onRequest: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.permission}>
      <Card style={{ alignItems: 'center' }}>
        <View style={[styles.camBadge, { backgroundColor: colors.brandSoft }]}>
          <Ionicons name="camera" size={32} color={colors.brand} />
        </View>
        <T variant="h2" style={{ textAlign: 'center' }}>
          {error ? 'Camera unavailable' : 'Snap your specimen'}
        </T>
        <T muted style={{ textAlign: 'center' }}>
          {error ? 'Pick photos you already have instead.' : 'Allow the camera, or pick saved photos.'}
        </T>
        {!error &&
          (canAskAgain ? (
            <Button title="Allow camera" onPress={onRequest} />
          ) : (
            Platform.OS !== 'web' && (
              <Button title="Open Settings" variant="secondary" onPress={() => Linking.openSettings()} />
            )
          ))}
      </Card>
    </View>
  );
}

function RoundButton({
  label,
  icon,
  onPress,
  disabled,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.round, { opacity: disabled ? 0.4 : pressed ? 0.6 : 1 }]}>
      <Ionicons name={icon} size={26} color="#fff" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, paddingTop: Spacing.sm, gap: Spacing.lg },
  motto: { textAlign: 'center', fontWeight: '700', marginBottom: -Spacing.sm },
  preview: {
    aspectRatio: 3 / 4,
    width: '100%',
    maxHeight: 560,
    alignSelf: 'center',
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tips: {
    position: 'absolute',
    top: Spacing.md,
    left: Spacing.md,
    right: Spacing.md,
    backgroundColor: 'rgba(34,48,74,0.72)',
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 2,
  },
  tipsText: { color: '#ffffff', fontWeight: '600', textAlign: 'center' },
  controls: {
    position: 'absolute',
    bottom: Spacing.lg,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
  },
  shutter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: { width: 60, height: 60, borderRadius: 30 },
  round: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(34,48,74,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 52,
    paddingHorizontal: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  permission: { flex: 1, justifyContent: 'center', padding: Spacing.lg },
  camBadge: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  thumbRow: { flexDirection: 'row', gap: Spacing.md, justifyContent: 'center' },
  thumb: {
    width: 92,
    height: 92,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  remove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.9,
  },
});

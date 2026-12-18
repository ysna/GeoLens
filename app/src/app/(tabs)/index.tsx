import Ionicons from '@expo/vector-icons/Ionicons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useIsFocused } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button, Card, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { MAX_PHOTOS, useSession } from '@/lib/session';
import { useTheme } from '@/lib/use-theme';

export default function CaptureScreen() {
  const { colors } = useTheme();
  const { photos, addPhotos, removePhoto } = useSession();
  const [permission, requestPermission] = useCameraPermissions();
  const [showTips, setShowTips] = useState(true);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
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
      Alert.alert('촬영 실패', '사진을 찍지 못했어요. 다시 시도해 주세요.');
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
      Alert.alert('사진을 불러오지 못했어요', '사진 접근 권한을 확인해 주세요.');
    }
  }

  const granted = permission?.granted;

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.container}>
      <View style={[styles.preview, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
        {!permission ? null : granted && !cameraError ? (
          focused && (
            <CameraView
              ref={cameraRef}
              style={StyleSheet.absoluteFill}
              facing="back"
              onCameraReady={() => setReady(true)}
              onMountError={(e) => setCameraError(e.message || '카메라를 열 수 없어요.')}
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
            accessibilityLabel="촬영 팁 닫기"
            onPress={() => setShowTips(false)}
            style={styles.tips}>
            <T style={styles.tipsText}>💡 밝은 곳에서, 크기 비교용 동전을 옆에 두고 찍어 주세요</T>
            <T variant="small" style={[styles.tipsText, { opacity: 0.8 }]}>
              여러 각도로 최대 {MAX_PHOTOS}장 · 탭하여 닫기
            </T>
          </Pressable>
        )}

        {granted && !cameraError && (
          <View style={styles.controls}>
            <RoundButton
              label="갤러리에서 선택"
              icon="images-outline"
              onPress={pickFromGallery}
              disabled={full}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="사진 찍기"
              disabled={!ready || busy || full}
              onPress={takePhoto}
              style={({ pressed }) => [
                styles.shutter,
                { borderColor: '#fff', opacity: !ready || full ? 0.4 : pressed || busy ? 0.6 : 1 },
              ]}>
              <View style={[styles.shutterInner, { backgroundColor: colors.accent }]} />
            </Pressable>
            <RoundButton
              label="촬영 팁 보기"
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
              style={[styles.thumb, { borderColor: p ? colors.accent : colors.border, backgroundColor: colors.surface }]}>
              {p ? (
                <>
                  <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`사진 ${i + 1} 삭제`}
                    hitSlop={10}
                    onPress={() => removePhoto(i)}
                    style={[styles.remove, { backgroundColor: colors.background }]}>
                    <Ionicons name="close" size={20} color={colors.text} />
                  </Pressable>
                </>
              ) : (
                <T variant="small" muted>
                  {i + 1}
                </T>
              )}
            </View>
          );
        })}
      </View>

      {!granted && (
        <Button
          title={full ? `사진은 최대 ${MAX_PHOTOS}장` : '갤러리에서 사진 선택'}
          variant="secondary"
          onPress={pickFromGallery}
          disabled={full}
          icon={<Ionicons name="images-outline" size={20} color={colors.text} />}
        />
      )}

      <Button
        title={photos.length ? `다음 (${photos.length}/${MAX_PHOTOS})` : '사진을 먼저 찍어 주세요'}
        disabled={photos.length === 0}
        onPress={() => router.push('/observe')}
      />
      <T variant="small" muted style={{ textAlign: 'center' }}>
        같은 표본을 다른 각도에서 여러 장 찍으면 더 정확해요.
      </T>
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
  return (
    <View style={styles.permission}>
      <Card style={{ alignItems: 'center' }}>
        <Ionicons name="camera-outline" size={36} color="#d0742a" />
        <T variant="h2" style={{ textAlign: 'center' }}>
          {error ? '카메라를 사용할 수 없어요' : '카메라 권한이 필요해요'}
        </T>
        <T muted style={{ textAlign: 'center' }}>
          {error
            ? '갤러리에서 사진을 골라도 감별할 수 있어요.'
            : '광물을 촬영하려면 카메라 접근을 허용해 주세요. 허용하지 않아도 갤러리 사진으로 감별할 수 있어요.'}
        </T>
        {!error &&
          (canAskAgain ? (
            <Button title="카메라 권한 허용" onPress={onRequest} />
          ) : (
            Platform.OS !== 'web' && (
              <Button title="설정에서 권한 켜기" variant="secondary" onPress={() => Linking.openSettings()} />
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
  container: { padding: Spacing.lg, gap: Spacing.lg },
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
    backgroundColor: 'rgba(21,23,26,0.78)',
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 2,
  },
  tipsText: { color: '#ece8df' },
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
    backgroundColor: 'rgba(21,23,26,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permission: { flex: 1, justifyContent: 'center', padding: Spacing.lg },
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

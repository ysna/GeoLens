import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Card, LinkRow, T } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import {
  CLASSROOM_PACKAGE_PDF,
  CLASSROOM_TEACHER_GUIDE_PDF,
  classroomUrl,
  LESSONS,
  type Lesson,
  type LessonLink,
} from '@/lib/lessons';
import { useStartSample } from '@/lib/use-sample';
import { useTheme } from '@/lib/use-theme';

/** GeoLens Classroom: five free lessons, each linked to the screens it uses. */
export default function LessonsScreen() {
  const { colors } = useTheme();
  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: 'Lessons' }} />
      <T muted>Five free classroom lessons. Each one uses GeoLens screens below.</T>
      {LESSONS.map((l) => (
        <LessonCard key={l.n} lesson={l} />
      ))}
      <LinkRow
        title="Teacher materials (PDF)"
        icon="document-text-outline"
        onPress={() => Linking.openURL(classroomUrl(CLASSROOM_PACKAGE_PDF)).catch(() => undefined)}
      />
      <LinkRow
        title="Teacher guide (PDF)"
        icon="school-outline"
        onPress={() => Linking.openURL(classroomUrl(CLASSROOM_TEACHER_GUIDE_PDF)).catch(() => undefined)}
      />
      <T variant="small" muted style={{ textAlign: 'center' }}>
        Worksheets, assessment, answer key and safety guide are in the PDF.
      </T>
    </ScrollView>
  );
}

function LessonCard({ lesson }: { lesson: Lesson }) {
  const { colors } = useTheme();
  const sample = useStartSample();
  const open = (link: LessonLink) => (link.href === 'sample' ? sample.start() : router.push(link.href));
  return (
    <Card style={{ gap: Spacing.sm }}>
      <View style={styles.head}>
        <View style={[styles.num, { backgroundColor: colors.brandSoft }]}>
          <T style={{ fontWeight: '800', color: colors.accent }}>{lesson.n}</T>
        </View>
        <View style={{ flex: 1 }}>
          <T variant="h2">{lesson.title}</T>
          <T variant="small" muted>
            Grades {lesson.grades} · {lesson.minutes} min
          </T>
        </View>
      </View>
      <T>{lesson.goal}</T>
      <View style={styles.links}>
        {lesson.links.map((link) => (
          <Pressable
            key={link.label}
            accessibilityRole="link"
            accessibilityLabel={`Open ${link.label}`}
            onPress={() => open(link)}
            style={({ pressed }) => [
              styles.link,
              { backgroundColor: colors.surfaceAlt, opacity: pressed ? 0.7 : 1 },
            ]}>
            <T variant="small" style={{ fontWeight: '700', color: colors.accent }}>
              {link.label}
            </T>
            <Ionicons name="chevron-forward" size={14} color={colors.accent} />
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl * 2 },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  num: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    minHeight: 44,
  },
});

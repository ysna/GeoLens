import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, Card, CoralGradient, T } from '@/components/ui';
import { Palette, Radius, Spacing, TapTarget } from '@/constants/theme';
import { kv } from '@/lib/history-kv';
import { generateRound, getBestScore, saveBestScore, type Question } from '@/lib/quiz';
import { useTheme } from '@/lib/use-theme';

const ROUND = 10;

export default function QuizScreen() {
  const params = useLocalSearchParams<{ mineral?: string; seed?: string }>();
  const { colors } = useTheme();
  const [seed, setSeed] = useState(() => Number(params.seed) || Date.now() % 2147483647);
  const [include, setInclude] = useState<string | null>(params.mineral ? String(params.mineral) : null);
  const questions = useMemo(() => generateRound({ seed, count: ROUND, include }), [seed, include]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [done, setDone] = useState(false);
  const [newBest, setNewBest] = useState(false);

  useEffect(() => {
    getBestScore(kv).then(setBest).catch(() => {});
  }, []);

  const q = questions[index];

  function choose(i: number) {
    if (picked !== null) return;
    setPicked(i);
    if (i === q.answerIndex) setScore((s) => s + 1);
  }

  function next() {
    if (index + 1 >= questions.length) {
      setDone(true);
      setNewBest(score > best);
      saveBestScore(kv, score).then(setBest).catch(() => {});
      return;
    }
    setIndex(index + 1);
    setPicked(null);
  }

  function again() {
    setSeed((s) => (s * 48271 + 11) % 2147483647);
    setInclude(null);
    setIndex(0);
    setPicked(null);
    setScore(0);
    setDone(false);
    setNewBest(false);
  }

  if (!q && !done) {
    return (
      <View style={[styles.container, { flex: 1, backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: 'Mineral quiz' }} />
        <T>Couldn&apos;t build a quiz from the encyclopedia.</T>
      </View>
    );
  }

  if (done) {
    const total = questions.length;
    return (
      <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
        <Stack.Screen options={{ title: 'Mineral quiz' }} />
        <View style={styles.scoreHero} accessible accessibilityLabel={`Score ${score} of ${total}`}>
          <CoralGradient />
          <Ionicons name={score >= total * 0.8 ? 'trophy' : 'school'} size={40} color={Palette.light.text} />
          <Text style={styles.scoreBig}>
            {score}
            <Text style={styles.scoreOf}> / {total}</Text>
          </Text>
          <T style={{ color: Palette.light.text, fontWeight: '700' }}>{verdict(score, total)}</T>
        </View>
        <Card style={styles.bestRow}>
          <Ionicons name="ribbon-outline" size={22} color={colors.accent} />
          <T style={{ flex: 1, fontWeight: '700' }}>Best score</T>
          <T style={{ fontWeight: '800', color: colors.accent }}>
            {best} / {total}
          </T>
          {newBest && <T variant="small" style={{ color: colors.teal, fontWeight: '800' }}>New!</T>}
        </Card>
        <Button title="Play again" icon={<Ionicons name="refresh" size={20} color="#fff" />} onPress={again} />
        <Button title="Done" variant="ghost" onPress={() => router.back()} />
      </ScrollView>
    );
  }

  const answered = picked !== null;
  const correct = picked === q.answerIndex;

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: 'Mineral quiz' }} />

      <View style={styles.progressRow}>
        <T variant="label">
          Question {index + 1} of {questions.length}
        </T>
        <T variant="small" muted>
          Score {score}
        </T>
      </View>
      <View style={[styles.track, { backgroundColor: colors.surfaceAlt }]}>
        <View style={[styles.fill, { width: `${((index + (answered ? 1 : 0)) / questions.length) * 100}%`, backgroundColor: colors.brand }]} />
      </View>

      <QuestionCard q={q} />

      <View style={{ gap: Spacing.sm }} accessibilityRole="radiogroup">
        {q.options.map((o, i) => {
          const isAnswer = i === q.answerIndex;
          const isPicked = i === picked;
          const state = !answered ? 'idle' : isAnswer ? 'right' : isPicked ? 'wrong' : 'dim';
          const border = state === 'right' ? colors.ok : state === 'wrong' ? colors.danger : colors.border;
          const bg = state === 'right' ? colors.tealSoft : state === 'wrong' ? colors.dangerBg : colors.surface;
          return (
            <Pressable
              key={o.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: isPicked, disabled: answered }}
              accessibilityLabel={`${o.label}${state === 'right' ? ', correct answer' : state === 'wrong' ? ', wrong' : ''}`}
              disabled={answered}
              onPress={() => choose(i)}
              style={({ pressed }) => [
                styles.option,
                { borderColor: border, backgroundColor: bg, opacity: state === 'dim' ? 0.6 : pressed ? 0.8 : 1 },
              ]}>
              <View style={[styles.letter, { backgroundColor: state === 'idle' || state === 'dim' ? colors.surfaceAlt : border }]}>
                <Text style={{ fontWeight: '800', color: state === 'idle' || state === 'dim' ? colors.text : '#fff' }}>
                  {String.fromCharCode(65 + i)}
                </Text>
              </View>
              <Text style={[styles.optionText, { color: colors.text }]}>{o.label}</Text>
              {state === 'right' && <Ionicons name="checkmark-circle" size={24} color={colors.ok} />}
              {state === 'wrong' && <Ionicons name="close-circle" size={24} color={colors.danger} />}
            </Pressable>
          );
        })}
      </View>

      {answered && (
        <Card style={{ gap: Spacing.sm, borderColor: correct ? colors.ok : colors.danger }}>
          <View style={styles.feedbackHead} accessibilityLiveRegion="polite">
            <Ionicons name={correct ? 'checkmark-circle' : 'close-circle'} size={22} color={correct ? colors.ok : colors.danger} />
            <T style={{ fontWeight: '800', color: correct ? colors.ok : colors.danger }}>
              {correct ? 'Correct' : `Answer: ${q.options[q.answerIndex].label}`}
            </T>
          </View>
          <T>{q.explain[picked]}</T>
        </Card>
      )}

      {answered && (
        <Button
          title={index + 1 >= questions.length ? 'See score' : 'Next question'}
          icon={<Ionicons name="arrow-forward" size={20} color="#fff" />}
          onPress={next}
        />
      )}
    </ScrollView>
  );
}

function QuestionCard({ q }: { q: Question }) {
  const { colors } = useTheme();
  if (q.type === 'identify') {
    return (
      <Card style={{ gap: Spacing.md }}>
        <T variant="h2">{q.prompt}</T>
        <View style={styles.clues}>
          {q.clues.map((c) => (
            <View key={c.kind} style={[styles.clue, { backgroundColor: colors.brandSoft }]}>
              <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>{c.text}</Text>
            </View>
          ))}
        </View>
      </Card>
    );
  }
  return (
    <Card style={{ gap: Spacing.sm }}>
      <View style={styles.feedbackHead}>
        <Ionicons name="git-compare-outline" size={20} color={colors.accent} />
        <T variant="label">Tell them apart</T>
      </View>
      <T variant="h2">{q.prompt}</T>
    </Card>
  );
}

function verdict(score: number, total: number): string {
  const r = score / total;
  if (r === 1) return 'Perfect round!';
  if (r >= 0.8) return 'Field-ready.';
  if (r >= 0.5) return 'Good — keep testing.';
  return 'Keep exploring the encyclopedia.';
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.md, paddingBottom: Spacing.xxl * 2 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  clues: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  clue: { borderRadius: 999, paddingHorizontal: Spacing.md, paddingVertical: 8 },
  option: {
    minHeight: TapTarget + 4,
    borderWidth: 1.5,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  letter: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  optionText: { flex: 1, fontSize: 17, fontWeight: '700' },
  feedbackHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  scoreHero: {
    borderRadius: Radius.lg + 4,
    overflow: 'hidden',
    alignItems: 'center',
    paddingVertical: Spacing.xxl,
    gap: Spacing.sm,
  },
  scoreBig: { fontSize: 64, fontWeight: '800', color: Palette.light.text },
  scoreOf: { fontSize: 28, fontWeight: '700' },
  bestRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CollectingCard } from '@/components/collecting-card';
import { GeoTimeline } from '@/components/geo-timeline';
import { StateMineralRow } from '@/components/near-ui';
import { PlaceLinks, PlacesSection } from '@/components/places-section';
import { MineralChips } from '@/components/uses-ui';
import { Button, Card, T } from '@/components/ui';
import { Radius, Spacing, TapTarget } from '@/constants/theme';
import { geologicMapUrl, type Coords } from '@/lib/geo';
import { getCurrentCoords, LocationError } from '@/lib/location';
import { fetchBedrock, SCALE_LABEL, type BedrockUnit } from '@/lib/macrostrat';
import { nearScopes } from '@/lib/near-me';
import { isStateCode, stateAt, stateName, US_STATES } from '@/lib/us-states';
import { useTheme } from '@/lib/use-theme';

/**
 * Minerals near you. The state is worked out on the phone from bundled outlines; the location is
 * never sent to the GeoLens server or to the map: the map shows the whole state. Only "Show local geology" sends rounded coordinates to Macrostrat.
 */
export function NearView({ initialState }: { initialState?: string }) {
  const { colors } = useTheme();
  const initial = isStateCode(initialState) ? initialState.toUpperCase() : null;
  const [state, setState] = useState<string | null>(initial);
  const [coords, setCoords] = useState<Coords | null>(null);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const useLocation = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const c = await getCurrentCoords();
      const code = stateAt(c.lat, c.lon);
      setCoords(c);
      if (code) {
        setState(code);
        setPicking(false);
      } else {
        setState(null);
        setMsg("You seem to be outside the 50 states. Pick a state instead.");
        setPicking(true);
      }
    } catch (e) {
      setMsg(e instanceof LocationError ? 'Location is off. Pick a state instead.' : "Couldn't get your location. Pick a state instead.");
      setPicking(true);
    } finally {
      setBusy(false);
    }
  };

  const pick = (code: string) => {
    setState(code);
    setCoords(null);
    setPicking(false);
    setMsg(null);
  };

  const name = stateName(state);
  const fromLocation = !!coords && !!state;

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      <PlacesSection state={state} coords={coords} onState={pick} />

      {!state || picking ? (
        <Card>
          <View style={styles.row}>
            <View style={[styles.icon, { backgroundColor: colors.tealSoft }]}>
              <Ionicons name="navigate" size={22} color={colors.teal} />
            </View>
            <T variant="h2" style={{ flex: 1 }}>
              Where are you?
            </T>
          </View>
          <Button
            title="Use my location"
            loading={busy}
            onPress={useLocation}
            icon={<Ionicons name="locate" size={20} color={colors.accentText} />}
          />
          <T variant="small" muted>
            Your location stays on this phone. It only finds your state.
          </T>
          {!!msg && (
            <T variant="small" style={{ color: colors.danger }} accessibilityLiveRegion="polite">
              {msg}
            </T>
          )}
        </Card>
      ) : (
        <View style={[styles.stateBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name={fromLocation ? 'navigate' : 'map-outline'} size={20} color={colors.teal} />
          <View style={{ flex: 1 }}>
            <T variant="h2">{name}</T>
            <T variant="small" muted>
              {fromLocation ? 'From your location' : 'Chosen state'}
            </T>
          </View>
          <Button title="Change" variant="secondary" style={{ paddingHorizontal: Spacing.md }} onPress={() => setPicking(true)} />
        </View>
      )}

      {(picking || !state) && <StatePicker selected={state} onPick={pick} />}

      {state && !picking && coords && <BedrockCard coords={coords} />}

      {state && !picking && <StateLists code={state} name={name ?? state} />}

      {state && !picking && <PlaceLinks state={state} />}

      <CollectingCard />
    </ScrollView>
  );
}

function StatePicker({ selected, onPick }: { selected: string | null; onPick: (code: string) => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: Spacing.sm }}>
      <T variant="label">Or pick a state</T>
      <View style={styles.grid}>
        {US_STATES.map((s) => {
          const on = s.code === selected;
          return (
            <Pressable
              key={s.code}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={s.name}
              onPress={() => onPick(s.code)}
              style={({ pressed }) => [
                styles.stateBtn,
                { backgroundColor: on ? colors.primary : colors.surface, borderColor: on ? colors.primary : colors.border, opacity: pressed ? 0.75 : 1 },
              ]}>
              <Text style={{ color: on ? colors.accentText : colors.text, fontSize: 15, fontWeight: '600' }} numberOfLines={1}>
                {s.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Scopes (b) and (c): minerals recorded in the state, then the ones common almost everywhere. */
function StateLists({ code, name }: { code: string; name: string }) {
  const { inState, everywhere } = useMemo(() => nearScopes(code), [code]);
  return (
    <>
      <View style={{ gap: Spacing.sm }}>
        <T variant="label">Minerals recorded in {name}</T>
        <T variant="small" muted>
          Known occurrences in the state — not a guarantee you'll find them here.
        </T>
        {inState.length ? (
          inState.map((item) => <StateMineralRow key={item.mineral.id} item={item} state={code} stateLabel={name} />)
        ) : (
          <T muted>None listed for {name} yet.</T>
        )}
      </View>
      {everywhere.length > 0 && (
        <View style={{ gap: Spacing.sm }}>
          <T variant="label">Common almost everywhere in the US</T>
          <T variant="small" muted>
            Rock-forming minerals found in most states.
          </T>
          <MineralChips ids={everywhere.map((m) => m.id)} />
        </View>
      )}
    </>
  );
}

function BedrockCard({ coords }: { coords: Coords }) {
  const { colors } = useTheme();
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [unit, setUnit] = useState<BedrockUnit | null>(null);

  const load = async () => {
    setStatus('loading');
    try {
      setUnit(await fetchBedrock(coords.lat, coords.lon));
      setStatus('done');
    } catch {
      setStatus('error');
    }
  };

  return (
    <Card style={{ gap: Spacing.sm }}>
      <View style={styles.row}>
        <View style={[styles.icon, { backgroundColor: colors.brandSoft }]}>
          <Ionicons name="layers-outline" size={20} color={colors.accent} />
        </View>
        <T variant="h2" style={{ flex: 1 }}>
          Bedrock at this spot
        </T>
      </View>
      <T variant="small" muted>
        From the geologic map at your location.
      </T>
      {status === 'done' && unit && (
        <View style={{ gap: 2 }} accessibilityLiveRegion="polite">
          <T style={{ fontWeight: '700' }} selectable>
            {unit.name}
          </T>
          {!!unit.lithology && <T selectable>{unit.lithology}</T>}
          {!!unit.age && (
            <T variant="small" muted selectable>
              {unit.age}
            </T>
          )}
        </View>
      )}
      {status === 'done' && unit && <GeoTimeline bAge={unit.bAge} tAge={unit.tAge} label={unit.age} />}
      {status === 'done' && unit && (
        <View style={{ gap: 2 }}>
          <T variant="small" muted>
            Source: Macrostrat (macrostrat.org), compiled from published geologic maps.
          </T>
          {!!unit.scale && (
            <T variant="small" muted>
              Map scale: {SCALE_LABEL[unit.scale]}
            </T>
          )}
          <T variant="small" muted>
            Bedrock under your feet is not proof of where a loose specimen came from — rocks can be carried by rivers, glaciers, or people.
          </T>
        </View>
      )}
      {status === 'done' && !unit && <T muted>No mapped unit found here.</T>}
      {status === 'error' && <T style={{ color: colors.danger }}>Couldn't reach Macrostrat. This part needs a connection; the lists below work without one.</T>}
      {status !== 'done' && (
        <>
          <Button
            title="Show local geology"
            variant="secondary"
            loading={status === 'loading'}
            onPress={load}
            icon={<Ionicons name="layers-outline" size={18} color={colors.text} />}
          />
          <T variant="small" muted>
            This sends your approximate location to Macrostrat (University of Wisconsin–Madison).
          </T>
        </>
      )}
      <Pressable
        accessibilityRole="link"
        accessibilityHint="Opens a geologic map of this spot in your browser"
        onPress={() => Linking.openURL(geologicMapUrl(coords)).catch(() => undefined)}
        style={({ pressed }) => [styles.link, { opacity: pressed ? 0.7 : 1 }]}>
        <Ionicons name="map-outline" size={18} color={colors.accent} />
        <Text style={{ color: colors.accent, fontSize: 16, fontWeight: '700' }}>Open geologic map</Text>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: { padding: Spacing.lg, gap: Spacing.lg, paddingBottom: Spacing.xxl * 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  stateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.sm,
    paddingLeft: Spacing.lg,
    paddingRight: Spacing.sm,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  stateBtn: {
    width: '48.5%',
    minHeight: TapTarget,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
  },
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: TapTarget, alignSelf: 'flex-start' },
});

import { useLocalSearchParams } from 'expo-router';

import { NearView } from '@/components/near-view';

/** The Near you screen opened on top of a mineral page or lesson, so Back returns there. */
export default function MineralsNearScreen() {
  const { state } = useLocalSearchParams<{ state?: string }>();
  return <NearView initialState={state} />;
}

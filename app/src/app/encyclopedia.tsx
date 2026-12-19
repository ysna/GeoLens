import { Redirect } from 'expo-router';

/** Old address of the encyclopedia tab (now Learn); kept so saved links still open. */
export default function EncyclopediaRedirect() {
  return <Redirect href="/learn" />;
}

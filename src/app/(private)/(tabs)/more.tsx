import { useLocalSearchParams } from 'expo-router';

import { MoreScreen } from '~/screens/more/more.view';

export default function MoreTab() {
  const { section, request } = useLocalSearchParams<{ section?: string; request?: string }>();
  return <MoreScreen section={section === 'link' ? section : undefined} request={request} />;
}

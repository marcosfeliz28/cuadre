import { SafeAreaView } from 'react-native-safe-area-context';

import { HomeScreen } from '@/src/features/home/HomeScreen';

export default function IndexRoute(): React.JSX.Element {
  return <SafeAreaView style={{ flex: 1 }} edges={['top']}><HomeScreen /></SafeAreaView>;
}


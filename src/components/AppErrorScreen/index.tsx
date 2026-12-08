import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorCard } from '@/components/ui/error-card';

type AppErrorScreenProps = {
  onRetryPress?: () => void;
};

// The whole app's last resort: something went wrong that no screen handles. Shown by the root
// layout's ErrorBoundary instead of the app closing.
export function AppErrorScreen({ onRetryPress }: AppErrorScreenProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      className="flex-1 justify-center bg-bg px-5"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <ErrorCard
        title="Something went wrong"
        message="Ulama Moris ran into a problem. Try again, or close the app and open it again."
        isRetrying={false}
        onRetryPress={onRetryPress}
      />
    </View>
  );
}

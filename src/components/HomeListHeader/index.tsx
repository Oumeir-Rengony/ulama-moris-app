import type { ReactNode } from 'react';
import { View } from 'react-native';

import { HomeHeader } from '@/components/HomeHeader';
import { SearchFieldButton } from '@/components/Search/search-field-button';
import { Chip } from '@/components/ui/chip';
import { SectionHeader, SectionHeaderCount } from '@/components/ui/section-header';
import { Text } from '@/components/ui/text';

type HomeListHeaderProps = {
  // The Continue listening card, with its own top spacing. Left out (or rendering nothing) when
  // there is nothing to continue.
  // TODO(design): no empty state is designed for Continue listening.
  continueListening?: ReactNode;
  // "81 lectures". Left out until the first page has arrived.
  lectureCountLabel?: string;
  onSearchPress?: () => void;
};

// Everything on Home above the series chips: the list's header, which scrolls away.
// Spacing between sections, from the design: 24, 18, 24, 34, then 8 before the chips
// (HomeSeriesChips brings those 8).
export function HomeListHeader({ continueListening, lectureCountLabel, onSearchPress }: HomeListHeaderProps) {
  let countTrailing = null;
  if (lectureCountLabel !== undefined) {
    countTrailing = <SectionHeaderCount label={lectureCountLabel} />;
  }

  return (
    <View>
      <HomeHeader />

      <View className="mt-6 gap-1.5 px-gutter">
        <Text variant="bodySm" className="font-manrope-bold text-primary">
          Assalāmu ’alaykum
        </Text>
        <Text variant="h1" accessibilityRole="header">
          Nurture your heart with today’s reminders
        </Text>
      </View>

      <View className="mt-[18px] px-gutter">
        <SearchFieldButton label="Search by topic" onPress={onSearchPress} />
      </View>

      {continueListening}

      <View className="mt-[34px] px-gutter">
        <SectionHeader title="Latest lectures" trailing={countTrailing} />
      </View>
    </View>
  );
}

type HomeSeriesChipsProps = {
  seriesLabels: string[];
  selectedSeriesLabel: string;
  // Called with the label of the chip that was pressed.
  onSeriesPress?: (label: string) => void;
};

// The series chips under the header. They stick to the top of the list once the header has
// scrolled away, so they have their own background: the rows pass under them.
// 8 above the chips and 14 below, before the rows, from the design.
export function HomeSeriesChips({ seriesLabels, selectedSeriesLabel, onSeriesPress }: HomeSeriesChipsProps) {
  return (
    <View className="flex-row flex-wrap gap-2 bg-bg px-gutter pb-3.5 pt-2">
      {seriesLabels.map((label) => {
        function handlePress() {
          onSeriesPress?.(label);
        }
        return <Chip key={label} label={label} selected={label === selectedSeriesLabel} onPress={handlePress} />;
      })}
    </View>
  );
}

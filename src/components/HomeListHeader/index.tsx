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
  onSearchPress?: () => void;
};

// Everything on Home above "Latest lectures": the list's header, which scrolls away.
// Spacing between sections, from the design: 24, 18, 24, then 34 before "Latest lectures"
// (26 here, plus the 8 HomeLecturesBar has above its title).
export function HomeListHeader({ continueListening, onSearchPress }: HomeListHeaderProps) {
  return (
    <View className="pb-[26px]">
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
    </View>
  );
}

// The bar sticks to the top of the screen, so its text can't grow without hiding the rows:
// capped like the tab bar's labels.
const barMaxFontSizeMultiplier = 1.3;

type HomeLecturesBarProps = {
  // "81 lectures". Left out until the first page has arrived.
  lectureCountLabel?: string;
  seriesLabels: string[];
  selectedSeriesLabel: string;
  // Called with the label of the chip that was pressed.
  onSeriesPress?: (label: string) => void;
};

// "Latest lectures" with its count, and the series chips. Sticks to the top of the list once the
// header has scrolled away, so it has its own background: the rows pass under it.
// From the design: 8 between the title and the chips, 14 below the chips, before the rows.
// The 8 above the title is its room under the status bar once stuck.
export function HomeLecturesBar({
  lectureCountLabel,
  seriesLabels,
  selectedSeriesLabel,
  onSeriesPress,
}: HomeLecturesBarProps) {
  let countTrailing = null;
  if (lectureCountLabel !== undefined) {
    countTrailing = <SectionHeaderCount label={lectureCountLabel} maxFontSizeMultiplier={barMaxFontSizeMultiplier} />;
  }

  return (
    <View className="bg-bg px-gutter pb-3.5 pt-2">
      <SectionHeader
        title="Latest lectures"
        trailing={countTrailing}
        maxFontSizeMultiplier={barMaxFontSizeMultiplier}
      />

      <View className="mt-2 flex-row flex-wrap gap-2">
        {seriesLabels.map((label) => {
          function handlePress() {
            onSeriesPress?.(label);
          }
          return (
            <Chip
              key={label}
              label={label}
              selected={label === selectedSeriesLabel}
              onPress={handlePress}
              maxFontSizeMultiplier={barMaxFontSizeMultiplier}
            />
          );
        })}
      </View>
    </View>
  );
}

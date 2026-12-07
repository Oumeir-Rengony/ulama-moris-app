type SeriesSwitchOffsetInput = {
  // How far the list on screen is scrolled now.
  currentOffset: number;
  // Where the list being switched to was left, or 0 if it was never opened.
  targetSavedOffset: number;
  // The scroll offset at which the chips reach the top and stick: the height of everything above them.
  chipsStickAt: number;
};

// Home's series lists all start with the same header, so the chips sit at the same place in each.
// A chip tap must never move the chips out from under the finger:
// - Chips not stuck yet (part of the header is on screen): show the new list at exactly the same
//   offset, so the header and the chips look the same.
// - Chips stuck at the top: the new list goes back to where it was left if that was below the
//   chips, otherwise to its first rows, with the chips still stuck at the top.
export function pickSeriesSwitchOffset({
  currentOffset,
  targetSavedOffset,
  chipsStickAt,
}: SeriesSwitchOffsetInput): number {
  const areChipsStuck = currentOffset >= chipsStickAt;
  if (!areChipsStuck) {
    return currentOffset;
  }

  const wasTargetLeftBelowChips = targetSavedOffset >= chipsStickAt;
  if (wasTargetLeftBelowChips) {
    return targetSavedOffset;
  }

  return chipsStickAt;
}

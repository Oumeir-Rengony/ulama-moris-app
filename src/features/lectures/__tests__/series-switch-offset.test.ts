import { pickSeriesSwitchOffset } from '../series-switch-offset';

const chipsStickAt = 400;

describe('pickSeriesSwitchOffset', () => {
  it('keeps the same offset while the header is still on screen', () => {
    const offset = pickSeriesSwitchOffset({ currentOffset: 120, targetSavedOffset: 0, chipsStickAt });
    expect(offset).toBe(120);
  });

  it('keeps the same offset while the header is on screen, even if the other list was left further down', () => {
    const offset = pickSeriesSwitchOffset({ currentOffset: 120, targetSavedOffset: 2000, chipsStickAt });
    expect(offset).toBe(120);
  });

  it('goes back to where the other list was left when the chips are stuck and it was below them', () => {
    const offset = pickSeriesSwitchOffset({ currentOffset: 900, targetSavedOffset: 2000, chipsStickAt });
    expect(offset).toBe(2000);
  });

  it('shows the first rows under the stuck chips when the other list was never scrolled', () => {
    const offset = pickSeriesSwitchOffset({ currentOffset: 900, targetSavedOffset: 0, chipsStickAt });
    expect(offset).toBe(chipsStickAt);
  });

  it('treats the chips as stuck at exactly their sticking point', () => {
    const offset = pickSeriesSwitchOffset({ currentOffset: 400, targetSavedOffset: 50, chipsStickAt });
    expect(offset).toBe(chipsStickAt);
  });
});

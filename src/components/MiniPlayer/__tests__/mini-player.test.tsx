import { fireEvent, screen } from '@testing-library/react-native';

import { MiniPlayer } from '@/components/MiniPlayer';
import { ProgressBar } from '@/components/ui/progress-bar';
import { renderWithProviders } from '@/test-utils/render-with-providers';

const title = "Sacrifices of the Şahābā Radiyallāhu 'Anhum for Islam";
const author = 'Mawlana Zyad Ally Quenette';
const openLabel = `Open player: ${title}, ${author}`;
const progressLine = <ProgressBar progress={0.35} variant="miniLine" />;

describe('MiniPlayer', () => {
  it('shows the title and author', async () => {
    await renderWithProviders(<MiniPlayer title={title} author={author} playState="paused" progressLine={progressLine} />);
    expect(screen.getByText(title)).toBeOnTheScreen();
    expect(screen.getByText(author)).toBeOnTheScreen();
  });

  it('has no cover art or thumbnail', async () => {
    await renderWithProviders(<MiniPlayer title={title} author={author} playState="paused" progressLine={progressLine} />);
    expect(screen.queryByRole('image')).not.toBeOnTheScreen();

    // No image element of any kind, labelled or not.
    const imageElements = screen.container.queryAll((element) => element.type === 'Image');
    expect(imageElements).toHaveLength(0);
  });

  it('has the open button and play/pause, and no forward 15', async () => {
    await renderWithProviders(<MiniPlayer title={title} author={author} playState="playing" progressLine={progressLine} />);
    expect(screen.getByRole('button', { name: openLabel })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Skip forward 15 seconds' })).not.toBeOnTheScreen();
  });

  it('labels the toggle "Play" while paused', async () => {
    await renderWithProviders(<MiniPlayer title={title} author={author} playState="paused" progressLine={progressLine} />);
    expect(screen.getByRole('button', { name: 'Play' })).toBeOnTheScreen();
  });

  it('shows "Loading" in place of play/pause while the audio loads', async () => {
    await renderWithProviders(<MiniPlayer title={title} author={author} playState="loading" progressLine={progressLine} />);
    expect(screen.getByLabelText('Loading')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Play' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Pause' })).not.toBeOnTheScreen();
  });

  it('renders the progress line it is given', async () => {
    await renderWithProviders(<MiniPlayer title={title} author={author} playState="paused" progressLine={progressLine} />);
    expect(screen.getByRole('progressbar')).toHaveAccessibilityValue({ now: 35 });
  });

  it('calls the handler of each button', async () => {
    const handleOpen = jest.fn();
    const handleToggle = jest.fn();
    await renderWithProviders(
      <MiniPlayer
        title={title}
        author={author}
        playState="paused"
        progressLine={progressLine}
        onOpenPress={handleOpen}
        onTogglePress={handleToggle}
      />,
    );

    // "Open player" is for screen readers: activating it opens. A finger's tap is the player
    // surface's (its tap area under the bar).
    await fireEvent(screen.getByRole('button', { name: openLabel }), 'accessibilityAction', {
      nativeEvent: { actionName: 'activate' },
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Play' }));

    expect(handleOpen).toHaveBeenCalledTimes(1);
    expect(handleToggle).toHaveBeenCalledTimes(1);
  });

  it('lets touches through everywhere but play/pause, to the tap area drawn under it', async () => {
    await renderWithProviders(<MiniPlayer title={title} author={author} playState="paused" progressLine={progressLine} />);

    expect(screen.getByRole('button', { name: openLabel })).toHaveProp('pointerEvents', 'none');
  });

  it('has a close button after play/pause, which calls onDismiss', async () => {
    const handleDismiss = jest.fn();
    await renderWithProviders(
      <MiniPlayer title={title} author={author} playState="paused" progressLine={progressLine} onDismiss={handleDismiss} />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Stop and close player' }));
    expect(handleDismiss).toHaveBeenCalledTimes(1);
  });

  it('keeps the close button while the audio loads', async () => {
    await renderWithProviders(<MiniPlayer title={title} author={author} playState="loading" progressLine={progressLine} />);
    expect(screen.getByRole('button', { name: 'Stop and close player' })).toBeOnTheScreen();
  });

  describe('when the lecture did not load', () => {
    it('says so instead of the author and disables play, with no "Try again"', async () => {
      const handleToggle = jest.fn();
      await renderWithProviders(
        <MiniPlayer
          title={title}
          author={author}
          playState="failed"
          progressLine={progressLine}
          onTogglePress={handleToggle}
        />,
      );

      expect(screen.getByText('Didn’t load. Tap to open again.')).toBeOnTheScreen();
      expect(screen.queryByText(author)).toBeNull();
      expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();

      const playButton = screen.getByRole('button', { name: 'Play' });
      expect(playButton).toBeDisabled();
      await fireEvent.press(playButton);
      expect(handleToggle).not.toHaveBeenCalled();
    });

    it('can still be closed', async () => {
      const handleDismiss = jest.fn();
      await renderWithProviders(
        <MiniPlayer
          title={title}
          author={author}
          playState="failed"
          progressLine={progressLine}
          onDismiss={handleDismiss}
        />,
      );

      const closeButton = screen.getByRole('button', { name: 'Stop and close player' });
      expect(closeButton).toBeEnabled();
      await fireEvent.press(closeButton);
      expect(handleDismiss).toHaveBeenCalledTimes(1);
    });

    it('can still be opened', async () => {
      const handleOpen = jest.fn();
      await renderWithProviders(
        <MiniPlayer
          title={title}
          author={author}
          playState="failed"
          progressLine={progressLine}
          onOpenPress={handleOpen}
        />,
      );

      await fireEvent(screen.getByRole('button', { name: openLabel }), 'accessibilityAction', {
        nativeEvent: { actionName: 'activate' },
      });
      expect(handleOpen).toHaveBeenCalledTimes(1);
    });
  });
});

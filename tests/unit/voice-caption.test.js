import { afterEach, describe, expect, it, vi } from 'vitest';
import { VOICE_CAPTIONS, createVoiceCaption } from '../../src/ui/voice-caption.js';

describe('voice caption', () => {
  afterEach(() => vi.useRealTimers());

  it('has a short line for every station voice', () => {
    for (const name of ['announceArrive', 'announceDepart', 'conductor']) {
      expect(VOICE_CAPTIONS[name]).toBeTruthy();
      expect(VOICE_CAPTIONS[name].length).toBeLessThanOrEqual(40); // one line on a small phone
    }
  });

  it('shows while the voice plays, then hides; no name hides it at once', () => {
    vi.useFakeTimers();
    // A stand-in for the <p>: the caption sets innerHTML (the speaker icon), then appends the text.
    const el = {
      hidden: true,
      text: '',
      set innerHTML(_) {
        this.text = '';
      },
      append(t) {
        this.text += t;
      },
    };
    const caption = createVoiceCaption(el);
    caption.show('announceArrive', 5);
    expect(el.hidden).toBe(false);
    expect(el.text).toBe(VOICE_CAPTIONS.announceArrive);
    vi.advanceTimersByTime(5000);
    expect(el.hidden).toBe(false);
    vi.advanceTimersByTime(700);
    expect(el.hidden).toBe(true);
    caption.show('conductor', 1);
    caption.show(null);
    expect(el.hidden).toBe(true);
  });
});

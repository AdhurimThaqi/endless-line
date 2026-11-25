// AR hint while tracking the ticket (design spec, AR state machine):
// searching → "Point your camera at the ticket"; found → no hint;
// lost for more than 1 s → "Ticket lost…". A brief loss never flickers the hint.

export const HINTS = {
  searching: 'Point your camera at the ticket',
  lost: 'Ticket lost, point at it again',
};

const LOST_DELAY_MS = 1000;

/**
 * @param {{ show: (text: string | null) => void }} options
 */
export function createTrackingHint({ show }) {
  let timer = null;

  function cancel() {
    clearTimeout(timer);
    timer = null;
  }

  return {
    ready() {
      cancel();
      show(HINTS.searching);
    },
    found() {
      cancel();
      show(null);
    },
    lost() {
      cancel();
      timer = setTimeout(() => {
        timer = null;
        show(HINTS.lost);
      }, LOST_DELAY_MS);
    },
    stop: cancel,
  };
}

// MindAR sizes its tracker once, from the camera image at start. Turning the phone swaps the
// image between portrait and landscape, and the old tracker no longer finds the ticket.
// So when the camera image changes shape, MindAR is restarted (about a second).

/** True when the camera image is portrait and the tracker landscape, or the other way round. */
export function shapeChanged(video, controller) {
  if (!video?.videoWidth || !video?.videoHeight || !controller?.inputWidth || !controller?.inputHeight) return false;
  return video.videoWidth > video.videoHeight !== controller.inputWidth > controller.inputHeight;
}

/**
 * @param {{ scene: HTMLElement, canRestart: () => boolean, onRestart: () => void }} options
 *   canRestart: false while something else holds MindAR (inspect mode); call check() later.
 * @returns {{ check: () => void }}
 */
export function watchCameraShape({ scene, canRestart, onRestart }) {
  const system = scene.systems['mindar-image-system'];
  let restarting = false;

  function check() {
    if (restarting || !scene.isConnected || !canRestart()) return;
    if (!shapeChanged(system.video, system.controller)) return;
    restarting = true;
    onRestart();
    system.stop();
    system.start(); // new camera stream and tracker; emits arReady again
  }

  scene.addEventListener('arReady', () => {
    restarting = false;
    system.video?.addEventListener('resize', check); // the camera image changed size
    check(); // turned while starting
  });
  // Some browsers fire no video "resize" on rotation; the window always resizes.
  window.addEventListener('resize', () => setTimeout(check, 300));
  return { check };
}

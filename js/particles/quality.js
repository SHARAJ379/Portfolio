// Watches the frame rate and steps down when frames run slow: sharpness first, then the
// number of flakes. If a step brings nothing, the browser itself is holding the rate down
// (a battery saver, for example), so it steps back up and stops trying. A computer that only manages
// a few frames per second goes straight to the last level, and from there to the plain drawing.
const LEVELS = [{ sharp: 2, coarse: 1 }, { sharp: 1.25, coarse: 1 }, { sharp: 1, coarse: 1.6 }];
const SLOW = 1 / 45;     // s per frame, on average
const HOPELESS = 1 / 20; // slower than this at the last level: better to stand still
const SKIP = 10;         // the first frames after a start are always slow
const PATIENCE = 1;      // s, the longest that this skips

export function createQuality(onStep, onGiveUp) {
  let level = 0;
  let frames = 0;
  let measured = 0;
  let spent = 0;
  let before = 0; // the average that led to the last step
  let watching = true;
  let skipped = 0; // s
  let slept = false;

  return {
    get level() { return LEVELS[level]; },
    reset() { frames = measured = spent = skipped = 0; slept = false; },
    watch(seconds) {
      // One long gap means that the computer slept, which says nothing about its speed.
      if (seconds > 1 && !slept) { this.reset(); slept = true; return; }
      slept = false;
      if (!watching) return;
      if (skipped < PATIENCE && frames < SKIP) { frames++; skipped += seconds; return; }
      measured++;
      spent += seconds;
      if (measured < 60 && spent < 2) return;
      const average = spent / measured;
      this.reset();
      if (average < SLOW) return;

      if (average > HOPELESS) {
        if (level === LEVELS.length - 1) { watching = false; onGiveUp(); return; }
        level = LEVELS.length - 1;
        before = 0;
        onStep();
        return;
      }

      const helped = !before || average < before * 0.87;
      before = average;
      if (helped && level === LEVELS.length - 1) {
        watching = false;
        return;
      }
      level += helped ? 1 : -1;
      watching = helped;
      onStep();
    },
  };
}

// Watches the frame rate and steps down when frames run slow: sharpness first, then the
// number of flakes. If a step brings nothing, the browser itself is holding the rate down
// (a battery saver, for example), so it steps back up and stops trying.
const LEVELS = [{ sharp: 2, coarse: 1 }, { sharp: 1.25, coarse: 1 }, { sharp: 1, coarse: 1.6 }];
const SLOW = 1 / 45;     // s per frame, on average
const HOPELESS = 1 / 20; // slower than this at the last level: better to stand still
const SKIP = 10;         // the first frames after a start are always slow

export function createQuality(onStep, onGiveUp) {
  let level = 0;
  let frames = 0;
  let spent = 0;
  let before = 0; // the average that led to the last step
  let watching = true;

  return {
    get level() { return LEVELS[level]; },
    reset() { frames = spent = 0; },
    watch(seconds) {
      if (seconds > 1) { this.reset(); return; } // the computer slept; that says nothing about its speed
      if (!watching || ++frames <= SKIP) return;
      spent += seconds;
      if (frames < SKIP + 60 && spent < 2) return;
      const average = spent / (frames - SKIP);
      frames = spent = 0;
      if (average < SLOW) return;

      const helped = !before || average < before * 0.87;
      before = average;
      if (helped && level === LEVELS.length - 1) {
        watching = false;
        if (average > HOPELESS) onGiveUp();
        return;
      }
      level += helped ? 1 : -1;
      watching = helped;
      onStep();
    },
  };
}

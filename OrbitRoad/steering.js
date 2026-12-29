export const DEFAULT_SPEED = 60;
export const DEFAULT_GAIN = 1;
export const MAX_ROTATION = 180;

// Choose the equivalent angle closest to the previous continuous reading.
export function unwrapDegrees(raw, previous = 0) {
  return previous + ((((raw - previous) % 360) + 540) % 360) - 180;
}

// Signed heading change in radians per horizontal meter.
export function curvature(degrees, gain) {
  return (Math.max(-MAX_ROTATION, Math.min(MAX_ROTATION, degrees)) * gain) / 3600;
}

/** Mobile / touch detection for browser play. */

export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  const touchPoints = navigator.maxTouchPoints > 0;
  const narrow = window.innerWidth < 900 || window.innerHeight < 700;
  return !!(coarse || (touchPoints && narrow));
}

export function isPhonePortrait(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerHeight > window.innerWidth && window.innerWidth < 900;
}

export function prefersLargeUi(): boolean {
  return isTouchDevice();
}

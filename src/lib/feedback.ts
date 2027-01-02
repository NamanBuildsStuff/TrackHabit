/**
 * Clean, minimalist acoustic feedback (Web Audio API) & mobile haptics.
 * Zero external audio files — synthesized in real time with soft bell harmonics.
 */

let sharedAudioCtx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return null
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx()
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume()
    }
    return sharedAudioCtx
  } catch {
    return null
  }
}

let iosHapticLabel: HTMLLabelElement | null = null

/**
 * Triggers real native Taptic Engine haptics on iOS Safari 17.4+ via the
 * hidden `<input type="checkbox" switch>` trick (must run inside a user tap).
 */
function triggerIosSwitchHaptic() {
  if (typeof document === 'undefined') return
  try {
    if (!iosHapticLabel || !document.body.contains(iosHapticLabel)) {
      const id = 'th-ios-haptic-switch'
      const existing = document.getElementById(id)
      existing?.parentElement?.remove()

      const label = document.createElement('label')
      label.setAttribute('for', id)
      label.setAttribute('aria-hidden', 'true')
      label.style.position = 'fixed'
      label.style.left = '-9999px'
      label.style.top = '-9999px'
      label.style.opacity = '0'
      label.style.pointerEvents = 'none'

      const input = document.createElement('input')
      input.type = 'checkbox'
      input.id = id
      input.tabIndex = -1
      input.setAttribute('switch', '')
      label.appendChild(input)
      document.body.appendChild(label)
      iosHapticLabel = label
    }
    iosHapticLabel.click()
  } catch {
    // Ignore on unsupported browsers
  }
}

function triggerHaptic(pattern: number | number[], useIosTap = true) {
  let vibrated = false
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      vibrated = navigator.vibrate(pattern)
    } catch {
      // Ignore unsupported devices
    }
  }
  // On iOS Safari (no Vibration API), fire native Taptic Engine switch haptic
  if (!vibrated && useIosTap) {
    triggerIosSwitchHaptic()
  }
}

/**
 * Immediate synchronous haptic pulse on tapping/ticking a habit (works on Android & iOS Safari).
 */
export function triggerHabitTickHaptic() {
  triggerHaptic(18, true)
}

function playBellNote(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  volume: number,
  overtoneRatio = 2
) {
  const start = ctx.currentTime + startOffset

  const oscMain = ctx.createOscillator()
  const oscOver = ctx.createOscillator()
  const gainMain = ctx.createGain()
  const gainOver = ctx.createGain()

  oscMain.type = 'sine'
  oscMain.frequency.setValueAtTime(freq, start)

  oscOver.type = 'sine'
  oscOver.frequency.setValueAtTime(freq * overtoneRatio, start)

  // Soft crisp attack + silky exponential decay
  gainMain.gain.setValueAtTime(0.0001, start)
  gainMain.gain.linearRampToValueAtTime(volume, start + 0.01)
  gainMain.gain.exponentialRampToValueAtTime(0.0001, start + duration)

  gainOver.gain.setValueAtTime(0.0001, start)
  gainOver.gain.linearRampToValueAtTime(volume * 0.22, start + 0.008)
  gainOver.gain.exponentialRampToValueAtTime(0.0001, start + duration * 0.6)

  oscMain.connect(gainMain)
  oscOver.connect(gainOver)
  gainMain.connect(ctx.destination)
  gainOver.connect(ctx.destination)

  oscMain.start(start)
  oscOver.start(start)
  oscMain.stop(start + duration + 0.02)
  oscOver.stop(start + duration + 0.02)
}

/**
 * Clean crystalline "ting" when crossing off or logging a single habit.
 */
export function playHabitCompleteFeedback() {
  triggerHaptic(18, true)
  const ctx = getAudioContext()
  if (!ctx) return
  // Gentle two-part glass ting: B5 grace shimmer into crisp E6 bell
  playBellNote(ctx, 987.77, 0, 0.22, 0.055, 2)
  playBellNote(ctx, 1318.51, 0.045, 0.42, 0.085, 1.5)
}

/**
 * Subtle muted soft tap when unchecking a habit.
 */
export function playHabitUncheckFeedback() {
  triggerHaptic(8, true)
  const ctx = getAudioContext()
  if (!ctx) return
  playBellNote(ctx, 392.0, 0, 0.09, 0.03, 1)
}

/**
 * Subtle tactile tick when swiping calendar weeks/months or days on mobile.
 */
export function playSwipeTickFeedback() {
  triggerHaptic(8, false)
}

/**
 * Serene, uplifting congratulatory jingle when all daily habits are completed.
 */
export function playAllCompleteFeedback() {
  triggerHaptic([18, 46, 28], false)
  const ctx = getAudioContext()
  if (!ctx) return
  // Clean major-9th ascending glass arpeggio: C5 -> E5 -> G5 -> D6 -> C6 glow
  playBellNote(ctx, 523.25, 0.0, 0.45, 0.065, 2)
  playBellNote(ctx, 659.25, 0.075, 0.48, 0.07, 2)
  playBellNote(ctx, 783.99, 0.15, 0.55, 0.075, 2)
  playBellNote(ctx, 1046.5, 0.23, 0.85, 0.09, 1.5)
}

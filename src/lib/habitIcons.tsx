import {
  Apple,
  Bike,
  BookOpen,
  Brain,
  Check,
  Code2,
  Coffee,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Hash,
  HeartPulse,
  Leaf,
  Moon,
  Music,
  PenLine,
  PhoneOff,
  Pill,
  Scale,
  Sparkles,
  Sun,
  Target,
  Type,
  Wallet,
  Wind,
  type LucideIcon,
} from 'lucide-react'
import type { EmojiStyle, EntryType } from '../types/habit'

export interface VectorHabitIcon {
  id: string
  label: string
  icon: LucideIcon
}

export const VECTOR_HABIT_ICONS: VectorHabitIcon[] = [
  { id: 'icon:scale', label: 'Weight / Scale', icon: Scale },
  { id: 'icon:dumbbell', label: 'Gym / Workout', icon: Dumbbell },
  { id: 'icon:footprints', label: 'Walk / Run', icon: Footprints },
  { id: 'icon:droplets', label: 'Water / Hydration', icon: Droplets },
  { id: 'icon:book-open', label: 'Reading', icon: BookOpen },
  { id: 'icon:sparkles', label: 'Highlight / Gratitude', icon: Sparkles },
  { id: 'icon:wind', label: 'Meditate / Breathe', icon: Wind },
  { id: 'icon:heart-pulse', label: 'Cardio / Health', icon: HeartPulse },
  { id: 'icon:apple', label: 'Nutrition / Diet', icon: Apple },
  { id: 'icon:moon', label: 'Sleep', icon: Moon },
  { id: 'icon:sun', label: 'Morning Routine', icon: Sun },
  { id: 'icon:pen-line', label: 'Journal / Write', icon: PenLine },
  { id: 'icon:brain', label: 'Study / Focus', icon: Brain },
  { id: 'icon:code', label: 'Coding', icon: Code2 },
  { id: 'icon:target', label: 'Goal', icon: Target },
  { id: 'icon:flame', label: 'Energy / Streak', icon: Flame },
  { id: 'icon:bike', label: 'Cycling', icon: Bike },
  { id: 'icon:pill', label: 'Supplements', icon: Pill },
  { id: 'icon:coffee', label: 'Coffee / Caffeine', icon: Coffee },
  { id: 'icon:music', label: 'Music / Practice', icon: Music },
  { id: 'icon:smartphone-off', label: 'Screen Detox', icon: PhoneOff },
  { id: 'icon:leaf', label: 'Outdoors / Nature', icon: Leaf },
  { id: 'icon:wallet', label: 'Finance / Savings', icon: Wallet },
  { id: 'icon:check', label: 'General Check', icon: Check },
]

const ICON_BY_ID = new Map<string, LucideIcon>(VECTOR_HABIT_ICONS.map((v) => [v.id, v.icon]))

// Map legacy keyboard emojis seamlessly to crisp matching vector icons
const LEGACY_EMOJI_TO_VECTOR: Record<string, LucideIcon> = {
  '⚖️': Scale,
  '⚖': Scale,
  '🚶': Footprints,
  '🏃': Footprints,
  '💪': Dumbbell,
  '💧': Droplets,
  '📖': BookOpen,
  '✨': Sparkles,
  '🧘': Wind,
  '🥗': Apple,
  '😴': Moon,
  '✍️': PenLine,
  '✍': PenLine,
  '🎯': Target,
  '☀️': Sun,
  '☀': Sun,
  '🌙': Moon,
  '🧠': Brain,
  '💻': Code2,
  '🎸': Music,
  '🌿': Leaf,
  '☕': Coffee,
  '💊': Pill,
  '🚲': Bike,
  '📵': PhoneOff,
  '❤️': HeartPulse,
  '❤': HeartPulse,
}

export function resolveVectorIcon(emojiOrIconId: string | null | undefined, entryType: EntryType): LucideIcon | null {
  if (!emojiOrIconId || !emojiOrIconId.trim()) {
    if (entryType === 'number') return Hash
    if (entryType === 'text') return Type
    return Check
  }
  const key = emojiOrIconId.trim()
  if (ICON_BY_ID.has(key)) return ICON_BY_ID.get(key)!
  if (LEGACY_EMOJI_TO_VECTOR[key]) return LEGACY_EMOJI_TO_VECTOR[key]
  return null
}

interface HabitIconBadgeProps {
  emoji: string | null | undefined
  entryType: EntryType
  color: string
  emojiStyle: EmojiStyle
  size?: 'sm' | 'md'
}

/**
 * Renders a crisp light vector icon inside a colored (or grayscale) rounded logo box.
 * Falls back gracefully if the user manually entered a custom keyboard emoji.
 */
export function HabitIconBadge({
  emoji,
  entryType,
  color,
  emojiStyle,
  size = 'md',
}: HabitIconBadgeProps) {
  const VectorIcon = resolveVectorIcon(emoji, entryType)
  const isGray = emojiStyle === 'grayscale'
  const boxClass = size === 'sm' ? 'h-7 w-7 rounded-lg' : 'h-10 w-10 rounded-xl'
  const iconClass = size === 'sm' ? 'h-3.5 w-3.5' : 'h-[19px] w-[19px]'

  return (
    <div
      className={`flex shrink-0 items-center justify-center shadow-xs transition-colors ${boxClass}`}
      style={{
        backgroundColor: isGray ? '#27272a' : color,
        color: '#fafafa',
      }}
    >
      {VectorIcon ? (
        <VectorIcon className={`${iconClass} stroke-[2]`} />
      ) : (
        <span className={`text-base leading-none ${isGray ? 'emoji-grayscale' : ''}`}>
          {emoji}
        </span>
      )}
    </div>
  )
}

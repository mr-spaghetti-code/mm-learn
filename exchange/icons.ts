import {
  Play,
  CirclePlay,
  ChartNoAxesColumn,
  Trophy,
  BookOpen,
  Volume2,
  VolumeX,
  Settings,
  Maximize,
  Minimize,
  ChevronRight,
  ChevronLeft,
  ChevronsRight,
  ArrowRight,
  ArrowLeft,
  MapPin,
  Clock3,
  GraduationCap,
  X,
  RotateCcw,
  Pause,
  Radio,
  Activity,
  Target,
  Check,
  Download,
  SkipForward,
  Keyboard,
  History,
  Share2,
  Crosshair,
  TrendingUp,
  Layers,
  Shield,
  Eye,
  Info,
  SlidersHorizontal,
  SkipBack,
  FastForward,
  Globe,
  MoveHorizontal,
  Users,
  type IconNode,
} from 'lucide'
const glyph = {
  Play,
  CirclePlay,
  ChartNoAxesColumn,
  Trophy,
  BookOpen,
  Volume2,
  VolumeX,
  Settings,
  Maximize,
  Minimize,
  ChevronRight,
  ChevronLeft,
  ChevronsRight,
  ArrowRight,
  ArrowLeft,
  MapPin,
  Clock3,
  GraduationCap,
  X,
  RotateCcw,
  Pause,
  Radio,
  Activity,
  Target,
  Check,
  Download,
  SkipForward,
  Keyboard,
  History,
  Share2,
  Crosshair,
  TrendingUp,
  Layers,
  Shield,
  Eye,
  Info,
  SlidersHorizontal,
  SkipBack,
  FastForward,
  Globe,
  MoveHorizontal,
  Users,
}
export type Glyph = keyof typeof glyph
export function icon(key: Glyph, size = 20) {
  const parts: IconNode = glyph[key]
  return (
    '<svg aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" stroke="currentColor" fill="' +
    (key === 'Play' ? 'currentColor' : 'none') +
    '" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
    parts
      .map(
        ([tag, attr]) =>
          '<' +
          tag +
          ' ' +
          Object.entries(attr)
            .map(([k, v]) => k + '="' + v + '"')
            .join(' ') +
          '/>',
      )
      .join('') +
    '</svg>'
  )
}
export const brand = '<div class="brand"><img src="/mark.svg" alt="">MM<span>LEARN</span></div>'

import { type ContentIcon as ContentIconName } from '@up-skills-hub/shared';
import {
  Award,
  BarChart3,
  Briefcase,
  Building2,
  Compass,
  FileSpreadsheet,
  FolderCheck,
  Globe,
  GraduationCap,
  Handshake,
  Laptop,
  Layers,
  Layout,
  Lightbulb,
  type LucideIcon,
  type LucideProps,
  Megaphone,
  Palette,
  PenTool,
  Rocket,
  Server,
  ShieldCheck,
  Smartphone,
  Target,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react';

/** Maps the approved content icon keys (CONTENT_ICONS in @up-skills-hub/shared) to Lucide icons. */
const icons: Record<ContentIconName, LucideIcon> = {
  award: Award,
  'bar-chart': BarChart3,
  briefcase: Briefcase,
  building: Building2,
  compass: Compass,
  'file-spreadsheet': FileSpreadsheet,
  'folder-check': FolderCheck,
  globe: Globe,
  'graduation-cap': GraduationCap,
  handshake: Handshake,
  laptop: Laptop,
  layers: Layers,
  layout: Layout,
  lightbulb: Lightbulb,
  megaphone: Megaphone,
  palette: Palette,
  'pen-tool': PenTool,
  rocket: Rocket,
  server: Server,
  'shield-check': ShieldCheck,
  smartphone: Smartphone,
  target: Target,
  'trending-up': TrendingUp,
  users: Users,
  wrench: Wrench,
};

/** Renders the icon chosen for a piece of admin-managed content. Decorative by default. */
export function ContentIcon({ name, ...props }: { name: ContentIconName } & LucideProps) {
  const Icon = icons[name];
  return <Icon strokeWidth={1.75} aria-hidden {...props} />;
}

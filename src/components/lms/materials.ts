import { CircleHelp, Layers, LucideIcon, Network, Video } from 'lucide-react';
import type { MaterialType } from '../../types/Lms';

/** How each kind of material looks: its name, icon and Duolingo colour (kept clear of the ✓ green and ✗ red). */
export const MATERIALS: Record<MaterialType, { label: string; Icon: LucideIcon; base: string; shade: string }> = {
    video: { label: 'Video', Icon: Video, base: '#1CB0F6', shade: '#1899D6' },
    mind_map: { label: 'Mind Map', Icon: Network, base: '#CE82FF', shade: '#A568CC' },
    flash_cards: { label: 'Flash Cards', Icon: Layers, base: '#FF9600', shade: '#E08600' },
    quiz: { label: 'Quiz', Icon: CircleHelp, base: '#2B70C9', shade: '#1F58A6' },
};

export const MATERIAL_ORDER: MaterialType[] = ['video', 'mind_map', 'flash_cards', 'quiz'];

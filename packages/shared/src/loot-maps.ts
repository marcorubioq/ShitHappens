import { FACTORY_LAYOUT } from './factory-arena';
import type { FactoryLayout, LootMap } from './factory-arena';
import { TOWER_LAYOUT } from './tower-arena';
import { VAIVEN_LAYOUT } from './vaiven-arena';
import { ZIGZAG_LAYOUT } from './zigzag-arena';

const LAYOUTS: Readonly<Record<LootMap, FactoryLayout>> = {
  factory: FACTORY_LAYOUT,
  tower: TOWER_LAYOUT,
  zigzag: ZIGZAG_LAYOUT,
  vaiven: VAIVEN_LAYOUT,
};
/** The greybox El Botín is played on; La Fábrica unless another was chosen. */
export const lootLayout = (map?: LootMap): FactoryLayout =>
  LAYOUTS[map ?? 'factory'];

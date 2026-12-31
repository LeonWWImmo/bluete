import type { Bake } from '../domain/baking';
import { SAVOURY_BAKES } from './bakesSavoury';
import { SWEET_BAKES } from './bakesSweet';

/**
 * Eigene Backrezepte. IDs aus src/data/foods.json, Mengen für das ganze Blech. Die `id` ist auch der
 * Name des Bildes in public/backen und darf sich nicht mehr ändern.
 */
export const BAKES: readonly Bake[] = [...SWEET_BAKES, ...SAVOURY_BAKES];

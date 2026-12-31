import { allSavedBakes } from '../data/repository';
import { useRemembered } from './useRemembered';

/** Gemerkte Backideen, die neueste zuerst. */
export const useSavedBakes = (): readonly string[] => useRemembered('gemerkt', allSavedBakes) ?? [];

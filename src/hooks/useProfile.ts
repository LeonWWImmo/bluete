import { useSyncExternalStore } from 'react';
import { currentProfile, subscribeProfile } from '../data/profileStore';

/** Das Profil, sofort nach jeder Änderung. `undefined`, solange es lädt, `null`, wenn keines da ist. */
export const useProfile = () => useSyncExternalStore(subscribeProfile, currentProfile);

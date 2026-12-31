import { db } from './db';

export const markBackup = () => db.state.put({ id: 'sicherung', at: Date.now() });

const REMIND_AFTER_MS = 14 * 86_400_000;

/** Wann zuletzt gesichert wurde und ob es wieder Zeit ist. */
export async function backupStatus(now = Date.now()) {
  const last = (await db.state.get('sicherung'))?.at ?? null;
  const oldest = (await db.meals.orderBy('eatenAt').first())?.eatenAt;
  const since = last ?? oldest;
  return { last, isDue: since !== undefined && now - since > REMIND_AFTER_MS };
}

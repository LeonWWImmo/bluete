import Dexie, { type EntityTable } from 'dexie';
import type { DrinkDay } from '../domain/drinks';
import type { Recipe } from '../domain/recipes';
import type { ShoppingItem } from '../domain/shopping';
import type { Weight } from '../domain/weight';
import type { BloodValue } from '../domain/bloodMarkers';
import type { CycleDay } from '../domain/cycle';
import { findFood } from '../domain/foods';
import type { Meal, MealItem } from '../domain/meals';
import type { Profile } from '../domain/needs';
import type { PantryItem } from '../domain/pantry';
import type { Product } from '../domain/products';
import { completeValues } from '../domain/nutrients';
import type { Supplement } from '../domain/supplements';

export interface Photo {
  id: string;
  /** JPEG als Bytes: Safari kann Blobs nicht in jedem Modus in der Datenbank ablegen. */
  jpeg: ArrayBuffer;
  /** Bildvektor der Offline-Erkennung, um ähnliche Mahlzeiten wiederzufinden. */
  embedding?: Float32Array;
}

export const photoBlob = ({ jpeg }: Photo) => new Blob([jpeg], { type: 'image/jpeg' });

interface StoredProfile extends Profile {
  id: 'me';
}

/** Backidee mit Herz. */
export interface SavedBake {
  id: string;
  at: number;
}

/** Tier, das in den Garten eingezogen ist. Es bleibt für immer. */
export interface GardenGuest {
  id: string;
  at: number;
  /** Im Garten schon begrüsst. */
  seen: boolean;
}

/** Was die App sich über sich selbst merkt. Gehört nicht in die Sicherung. */
interface AppState {
  id: 'sicherung' | 'ergaenzt';
  at: number;
  /** Für welches Produktpaket es gilt. */
  version?: string;
}

// "strict": Chrome meldet erst Erfolg, wenn die Daten wirklich auf dem Speicher liegen.
export const db = new Dexie('bluete', { chromeTransactionDurability: 'strict' }) as Dexie & {
  meals: EntityTable<Meal, 'id'>;
  photos: EntityTable<Photo, 'id'>;
  products: EntityTable<Product, 'code'>;
  profile: EntityTable<StoredProfile, 'id'>;
  bloodValues: EntityTable<BloodValue, 'id'>;
  supplements: EntityTable<Supplement, 'id'>;
  cycleDays: EntityTable<CycleDay, 'day'>;
  recipes: EntityTable<Recipe, 'id'>;
  shopping: EntityTable<ShoppingItem, 'id'>;
  weights: EntityTable<Weight, 'day'>;
  drinks: EntityTable<DrinkDay, 'day'>;
  savedBakes: EntityTable<SavedBake, 'id'>;
  pantry: EntityTable<PantryItem, 'id'>;
  guests: EntityTable<GardenGuest, 'id'>;
  state: EntityTable<AppState, 'id'>;
};

db.version(1).stores({
  meals: 'id, day, status, eatenAt',
  photos: 'id',
  products: 'code',
  profile: 'id',
});

/** Füllt Werte nach, die es beim Eintragen in der App noch nicht gab. */
export const upgradeItem = (item: MealItem): MealItem => ({
  ...item,
  per100: completeValues(item.per100, findFood(item.foodId)?.per100),
});

db.version(2)
  .stores({ bloodValues: 'id, marker, day', supplements: 'id' })
  .upgrade(async (transaction) => {
    await transaction
      .table<Meal>('meals')
      .toCollection()
      .modify((meal) => {
        meal.items = meal.items.map(upgradeItem);
      });
    // Produkte werden mit allen Werten neu geladen, sobald sie wieder gescannt werden.
    await transaction.table('products').clear();
  });

db.version(3)
  .stores({ cycleDays: 'day' })
  .upgrade((transaction) =>
    // Fotos warten nicht mehr auf eine Auswertung im Netz, das Handy erkennt sie selbst.
    transaction
      .table<Meal>('meals')
      .where('status')
      .equals('waiting')
      .modify((meal) => {
        if (!meal.pendingCode) meal.status = 'review';
      }),
  );

db.version(4).stores({ recipes: 'id, createdAt', shopping: 'id', weights: 'day', drinks: 'day' });

/** Früher gab es mehrere Formen und Träger, heute nur noch Ja oder Nein. */
export const hadSickleCellDisease = (value: unknown) =>
  value === true || (typeof value === 'string' && value !== 'traeger');

db.version(5)
  .stores({ state: 'id' })
  .upgrade((transaction) =>
    transaction
      .table<StoredProfile>('profile')
      .toCollection()
      .modify(({ conditions }) => {
        if (conditions) conditions.sickleCell = hadSickleCellDisease(conditions.sickleCell);
      }),
  );

db.version(6).stores({ savedBakes: 'id, at' });

db.version(7).stores({ pantry: 'id, until', guests: 'id' });

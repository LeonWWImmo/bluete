import Dexie, { type EntityTable } from 'dexie';
import type { FoodId, Meal } from '../domain/meals';
import type { Profile } from '../domain/needs';
import type { NutrientValues } from '../domain/nutrients';

export interface Photo {
  id: string;
  /** JPEG als Bytes: Safari kann Blobs nicht in jedem Modus in der Datenbank ablegen. */
  jpeg: ArrayBuffer;
  /** Bildvektor der Offline-Erkennung, um ähnliche Mahlzeiten wiederzufinden. */
  embedding?: Float32Array;
}

export const photoBlob = ({ jpeg }: Photo) => new Blob([jpeg], { type: 'image/jpeg' });

/** Gescanntes Produkt, damit es beim nächsten Mal ohne Netz bekannt ist. */
export interface Product {
  code: string;
  foodId: FoodId;
  name: string;
  grams: number;
  per100: NutrientValues;
}

interface StoredProfile extends Profile {
  id: 'me';
}

export const db = new Dexie('bluete') as Dexie & {
  meals: EntityTable<Meal, 'id'>;
  photos: EntityTable<Photo, 'id'>;
  products: EntityTable<Product, 'code'>;
  profile: EntityTable<StoredProfile, 'id'>;
};

db.version(1).stores({
  meals: 'id, day, status, eatenAt',
  photos: 'id',
  products: 'code',
  profile: 'id',
});

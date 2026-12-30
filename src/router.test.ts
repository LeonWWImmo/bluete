import { expect, it } from 'vitest';
import { hrefFor, parseRoute } from './router';

it('liest Bildschirm und Zusatz aus der Adresse', () => {
  expect(parseRoute('#/blutwert/tsh')).toEqual({ screen: 'blutwert', param: 'tsh' });
  expect(parseRoute(hrefFor('mahlzeit', 'a/b c'))).toEqual({ screen: 'mahlzeit', param: 'a/b c' });
});

it('führt bei unbekannten oder kaputten Adressen nicht zum Absturz', () => {
  expect(parseRoute('')).toEqual({ screen: 'heute' });
  expect(parseRoute('#/gibtsnicht')).toEqual({ screen: 'heute' });
  expect(parseRoute('#/koerper/%E0%A4%A').screen).toBe('koerper');
});

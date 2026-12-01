import { describe, expect, test } from 'bun:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { OfferContact } from '../src/components/cells/OfferContact/OfferContact';
import { LocaleProvider } from '../src/components/providers/Locale/LocaleProvider';

const offer = {
  id: 'offer_1',
  seller: { handle: 'local-shop' },
  inventory_quantity: 2,
  calculated_price: { calculated_amount: 100, currency_code: 'inr' },
};
const render = value => renderToStaticMarkup(
  <LocaleProvider locale="in"><OfferContact offer={value} /></LocaleProvider>
);

describe('seller contact availability', () => {
  for (const [label, value, expected] of [
    ['missing offer', undefined, 'Not available'],
    ['missing price', { ...offer, calculated_price: null }, 'Not available'],
    ['missing seller', { ...offer, seller: null }, 'Not available'],
    ['missing seller handle', { ...offer, seller: {} }, 'Not available'],
    ['no stock', { ...offer, inventory_quantity: 0 }, 'Out of stock'],
    ['unknown stock', { ...offer, inventory_quantity: undefined }, 'Out of stock'],
  ]) {
    test(label, () => {
      const html = render(value);
      expect(html).toContain('disabled=""');
      expect(html).toContain(expected);
      expect(html).not.toContain('href=');
    });
  }
  test('available offer links to the specific local seller', () => {
    const html = render(offer);
    expect(html).toContain('href="/in/s/local-shop"');
    expect(html).toContain('Visit seller');
    expect(html).not.toContain('disabled');
  });
  test('zero is a valid price', () => {
    expect(render({ ...offer, calculated_price: { calculated_amount: 0 } })).toContain('href="/in/s/local-shop"');
  });
});

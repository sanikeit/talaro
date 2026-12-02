import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const src = path.join(root, 'src');
for (const removed of [
  'app/[locale]/(main)/cart', 'app/[locale]/(checkout)',
  'app/[locale]/(main)/order', 'app/[locale]/(main)/user/orders',
  'app/[locale]/(main)/user/returns', 'app/[locale]/(main)/user/messages', 'components/providers/Cart',
  'components/providers/TalkJs', 'lib/data/cart.ts', 'lib/data/orders.ts', 'lib/data/payment.ts',
  'lib/data/fulfillment.ts',
]) assert.equal(existsSync(path.join(src, removed)), false, `Transaction surface restored: ${removed}`);
for (const kept of [
  'app/search/page.tsx', 'app/sellers/page.tsx', 'app/s/[handle]/page.tsx',
  'app/h/[token]/page.tsx', 'app/become-a-seller/page.tsx',
  'components/hold/hold-modal.tsx', 'components/hold/hold-pass-content.tsx',
  'lib/whatsapp.ts',
]) assert.ok(existsSync(path.join(src, kept)), `Discovery/contact/hold surface removed: ${kept}`);
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(file) : [file];
  });
}
for (const file of walk(src).filter(file => /\.[jt]sx?$/.test(file))) {
  const source = readFileSync(file, 'utf8');
  assert.doesNotMatch(source, /sdk\.store\.(?:carts|orders|orderGroups|paymentCollections|paymentProviders|returns)\b/, file);
  assert.doesNotMatch(source, /(?:transferCart|useCartContext|CartProvider|_medusa_cart_id|@stripe\/|@talkjs\/|from ["']talkjs)/, file);
  assert.doesNotMatch(source, /(?:href[=:]\s*["'`])\/(?:cart|checkout|user\/orders|user\/returns)\b/, file);
  assert.doesNotMatch(source, /(?:from\s*|import\s*)["']@\/lib\/data\/(?:cart|orders|payment|fulfillment)["']/, file);
}
const deps = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).dependencies;
assert.equal(deps['@stripe/react-stripe-js'], undefined);
assert.equal(deps['@stripe/stripe-js'], undefined);
assert.equal(deps['talkjs'], undefined);
assert.equal(deps['@talkjs/react'], undefined);
console.log('Connector-only storefront checks passed.');

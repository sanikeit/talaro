import { GET as catalog } from '../public/products/route';
import { POST as requestSeller } from '../public/seller-requests/route';
import { GET as holdAvailability, POST as requestHold } from '../public/holds/route';
import { POST as confirmHold } from '../vendor/holds/[id]/confirm/route';
import { POST as invite } from '../vendor/invites/route';
import { isSellerQualifiedForQuota } from '../../utils/quota-qualification';
import { SELLER_HOLD_MODULE } from '../../modules/seller-hold';
import { SELLER_INVITE_MODULE } from '../../modules/seller-invite';
import { SELLER_REFERRAL_MODULE } from '../../modules/seller-referral';
import { asValue } from '@medusajs/framework/awilix';
import { ContainerRegistrationKeys, createMedusaContainer } from '@medusajs/framework/utils';

jest.mock('../../utils/rate-limiter', () => ({ applyRateLimit: () => true }));

function createMockPg({
  activeHolds = [] as any[],
  dailyHolds = [] as any[],
  holdRow = null as any,
  referralRow = null as any,
} = {}) {
  const inserts: any[] = [];
  const updates: any[] = [];
  const deletes: any[] = [];
  let inviteState = referralRow ? null : undefined as any;
  let referralState = referralRow ? { ...referralRow } : null;

  const makeTable = (table: string) => {
    const filters: Record<string, any> = {};
    let mode: "select" | "insert" | "update" | "delete" = "select";
    let payload: any;
    let isDailyQuery = false;

    const chain: any = {
      where(colOrObj: any, opOrVal?: any) {
        if (typeof colOrObj === "string" && colOrObj === "requested_at") isDailyQuery = true;
        else if (colOrObj && typeof colOrObj === "object") Object.assign(filters, colOrObj);
        return chain;
      },
      whereNull() { return chain; },
      whereIn() { return chain; },
      forUpdate() { return chain; },
      insert(data: any) { mode = "insert"; payload = data; inserts.push({ table, data }); return chain; },
      update(data: any) {
        mode = "update";
        payload = data;
        updates.push({ table, filters: { ...filters }, data });
        if (table === "seller_referral" && referralState) {
          if (filters.quota_generation === undefined || filters.quota_generation === referralState.quota_generation) {
            referralState = {
              ...referralState,
              ...data,
              invite_quota: typeof data.invite_quota === "number" ? data.invite_quota : referralState.invite_quota + 1,
            };
          }
        } else if (table === "seller_invite" && inviteState) {
          inviteState = { ...inviteState, ...data };
        }
        return chain;
      },
      delete() {
        mode = "delete";
        deletes.push({ table, filters: { ...filters } });
        return chain;
      },
      async returning() {
        if (mode === "insert") {
          const row = { ...payload };
          if (table === "seller_invite") inviteState = row;
          return [row];
        }
        if (mode === "update") {
          if (table === "stock_hold" && holdRow) return [{ ...holdRow, ...payload }];
          if (table === "seller_invite" && inviteState) return [inviteState];
        }
        if (mode === "delete" && table === "seller_invite" && inviteState) {
          const deleted = { ...inviteState };
          inviteState = null;
          return [deleted];
        }
        return [];
      },
      async first() {
        if (table === "stock_hold") return holdRow;
        if (table === "seller_referral") return referralState;
        return null;
      },
      then(resolve: any, reject?: any) {
        let out: any[] = [];
        if (table === "stock_hold") out = isDailyQuery ? dailyHolds : activeHolds;
        return Promise.resolve(out).then(resolve, reject);
      },
    };
    return chain;
  };

  const trx: any = (table: string) => makeTable(table);
  trx.raw = jest.fn(async () => ({ rows: [{ now: new Date().toISOString() }] }));
  trx.fn = { now: () => new Date() };
  const pg: any = (table: string) => makeTable(table);
  pg.fn = trx.fn;
  pg.transaction = async (fn: any) => fn(trx);

  return { pg, inserts, updates, deletes, getReferral: () => referralState, getInvite: () => inviteState };
}

function context(services: Record<string, unknown>, body: unknown = {}) {
  const scope = createMedusaContainer();
  for (const [key, value] of Object.entries(services)) {
    scope.register({ [key]: asValue(value) });
  }
  const resolveSpy = jest.spyOn(scope, 'resolve');
  const req = {
    scope,
    body,
    query: {},
    headers: {},
    params: { id: 'hold_1' },
    auth_context: { actor_id: 'member_1' },
    seller_context: { seller_id: 'seller_1' },
  };
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  return { req: req as any, res: res as any, scope: scope as any, resolveSpy };
}

beforeEach(() => { jest.useFakeTimers(); jest.setSystemTime(new Date('2026-11-30T12:00:00Z')); });
afterEach(() => jest.useRealTimers());

const validRequest = { business_name: ' Shop ', contact_name: 'Owner', phone: '98765 43210', city: 'Sirsa', pincode: '125055', shop_front_photo_url: 'https://example.com/shop.jpg', bill_book_photo_url: 'https://example.com/bill.jpg' };

describe('seller requests', () => {
  test.each([undefined, {}, { ...validRequest, phone: '123' }, { ...validRequest, bill_book_photo_url: 'javascript:alert(1)' }])('rejects invalid input before persistence: %j', async body => {
    const { req, res, resolveSpy } = context({}, body); req.body = body;
    await requestSeller(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(resolveSpy).not.toHaveBeenCalled();
  });
  test('normalizes phone and returns only the public receipt', async () => {
    const service = { listSellerRequests: jest.fn().mockResolvedValue([]), createSellerRequests: jest.fn().mockResolvedValue([{ id: 'request_1', status: 'pending', created_at: 'today', phone: 'secret' }]) };
    const { req, res } = context({ [SELLER_INVITE_MODULE]: service }, validRequest);
    await requestSeller(req, res);
    expect(service.createSellerRequests).toHaveBeenCalledWith([expect.objectContaining({ phone: '+919876543210', business_name: 'Shop', status: 'pending' })]);
    expect(res.json).toHaveBeenCalledWith({ seller_request: { id: 'request_1', status: 'pending', created_at: 'today' } });
  });
  test('blocks the fourth request within an hour', async () => {
    const service = { listSellerRequests: jest.fn().mockResolvedValue([{}, {}, {}]), createSellerRequests: jest.fn() };
    const { req, res } = context({ [SELLER_INVITE_MODULE]: service }, validRequest);
    await requestSeller(req, res);
    expect(res.status).toHaveBeenCalledWith(429);
    expect(service.createSellerRequests).not.toHaveBeenCalled();
  });
});

describe('holds', () => {
  test('blocks a third active hold without inserting a hold row', async () => {
    const mockPg = createMockPg({
      activeHolds: [
        { offer_id: 'other_1', buyer_phone: '+919876543210', status: 'requested' },
        { offer_id: 'other_2', buyer_phone: '+919876543210', status: 'confirmed' },
      ],
    });
    const graph = jest.fn().mockResolvedValue({ data: [offer()] });
    const { req, res } = context(
      { [ContainerRegistrationKeys.PG_CONNECTION]: mockPg.pg, [ContainerRegistrationKeys.QUERY]: { graph } },
      { offer_id: 'offer_1', buyer_phone: '9876543210' },
    );
    await expect(requestHold(req, res)).rejects.toMatchObject({
      message: expect.stringContaining('Active hold limit reached'),
    });
    expect(mockPg.inserts).toHaveLength(0);
  });
  test('does not allow another seller to confirm a hold', async () => {
    const mockPg = createMockPg({
      holdRow: { id: 'hold_1', seller_id: 'other', status: 'requested', expires_at: new Date('2026-12-01T00:00:00Z') },
    });
    const graph = jest.fn().mockResolvedValue({ data: [{ seller_id: 'seller_1', member_id: 'member_1' }] });
    const { req, res } = context({
      [ContainerRegistrationKeys.PG_CONNECTION]: mockPg.pg,
      [ContainerRegistrationKeys.QUERY]: { graph },
    });
    await expect(confirmHold(req, res)).rejects.toMatchObject({
      message: expect.stringContaining('Not authorized'),
    });
    expect(mockPg.updates).toHaveLength(0);
  });
  test.each(['cancelled', 'expired', 'picked_up', 'rejected', 'confirmed'])('cannot confirm %s hold', async status => {
    const mockPg = createMockPg({
      holdRow: { id: 'hold_1', seller_id: 'seller_1', status, expires_at: new Date('2026-12-01T00:00:00Z') },
    });
    const graph = jest.fn().mockResolvedValue({ data: [{ seller_id: 'seller_1', member_id: 'member_1' }] });
    const { req, res } = context({
      [ContainerRegistrationKeys.PG_CONNECTION]: mockPg.pg,
      [ContainerRegistrationKeys.QUERY]: { graph },
    });
    await expect(confirmHold(req, res)).rejects.toMatchObject({
      message: expect.any(String),
    });
    expect(mockPg.updates).toHaveLength(0);
  });
  test('confirmation starts a fresh 24-hour window', async () => {
    const mockPg = createMockPg({
      holdRow: { id: 'hold_1', seller_id: 'seller_1', status: 'requested', expires_at: new Date('2026-11-30T16:00:00Z') },
    });
    const graph = jest.fn().mockResolvedValue({ data: [{ seller_id: 'seller_1', member_id: 'member_1' }] });
    const { req, res } = context({
      [ContainerRegistrationKeys.PG_CONNECTION]: mockPg.pg,
      [ContainerRegistrationKeys.QUERY]: { graph },
    });
    await confirmHold(req, res);
    expect(mockPg.updates).toContainEqual(expect.objectContaining({
      table: 'stock_hold',
      data: expect.objectContaining({ status: 'confirmed', expires_at: new Date('2026-12-01T12:00:00Z') }),
    }));
  });
});

const offer = () => ({ id: 'offer_1', seller_id: 'seller_1', created_at: '2026-11-01', product: { id: 'product_1', title: 'Shoe', status: 'published', created_at: '2026-11-01' }, seller: { id: 'seller_1', status: 'open', handle: 'shop', name: 'Shop' }, prices: [{ amount: 100, currency_code: 'inr' }] });
describe('public catalog', () => {
  test.each(['closed seller', 'deleted seller', 'deleted product', 'deleted offer', 'no INR'])('hides %s', async condition => {
    const item: any = offer();
    if (condition === 'closed seller') item.seller.status = 'suspended';
    if (condition === 'deleted seller') item.seller.deleted_at = new Date();
    if (condition === 'deleted product') item.product.deleted_at = new Date();
    if (condition === 'deleted offer') item.deleted_at = new Date();
    if (condition === 'no INR') item.prices[0].currency_code = 'usd';
    const { req, res } = context({ [ContainerRegistrationKeys.QUERY]: { graph: jest.fn().mockResolvedValue({ data: [item] }) } });
    await catalog(req, res);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ products: [], count: 0 }));
  });
  test('keeps confirmed holds visible with a badge', async () => {
    const { req, res } = context({ [ContainerRegistrationKeys.QUERY]: { graph: jest.fn().mockResolvedValue({ data: [offer()] }) }, [SELLER_HOLD_MODULE]: { listStockHolds: jest.fn().mockResolvedValue([{ offer_id: 'offer_1', expires_at: '2026-12-01T12:00:00Z' }]) } });
    await catalog(req, res);
    expect(res.json.mock.calls[0][0].products[0].offers[0]).toEqual(expect.objectContaining({ id: 'offer_1', is_held: true }));
  });
  test('exposes quick listings with category, attributes and profile WhatsApp', async () => {
    const item: any = offer();
    item.metadata = { talaro_listing: true, talaro_category: 'tools-hardware', talaro_attributes: { brand: 'Bosch', power: '600W' }, price_mode: 'on_request', price_amount: null };
    item.seller.metadata = { whatsapp_phone: '+919876500000' };
    const { req, res } = context({ [ContainerRegistrationKeys.QUERY]: { graph: jest.fn().mockResolvedValue({ data: [item] }) } });
    await catalog(req, res);
    const product = res.json.mock.calls[0][0].products[0];
    expect(product).toEqual(expect.objectContaining({
      category: expect.objectContaining({ id: 'tools-hardware' }),
      attributes: { brand: 'Bosch', power: '600W' },
      price_mode: 'on_request',
      price_amount: null,
    }));
    expect(product.seller.whatsapp_phone).toBe('+919876500000');
  });
});

describe('referral qualification and invite issuance', () => {
  test.each([
    ['INCOMPLETE', 31, 3, false], ['VERIFIED', 29, 3, false], ['VERIFIED', 30, 2, false], ['VERIFIED', 30, 3, true],
  ])('%s seller aged %s days with %s offers qualifies: %s', async (tier, days, count, expected) => {
    const graph = jest.fn().mockResolvedValueOnce({ data: [{ created_at: new Date(Date.now() - Number(days) * 86400000) }] }).mockResolvedValueOnce({ data: Array.from({ length: Number(count) }, () => ({ status: 'active' })) });
    const { scope } = context({ [ContainerRegistrationKeys.QUERY]: { graph }, [SELLER_REFERRAL_MODULE]: { listSellerReferrals: jest.fn().mockResolvedValue([{ verification_tier: tier }]) } });
    expect(await isSellerQualifiedForQuota(scope, 'seller_1')).toBe(expected);
  });
  test('exhausted quota rejects issuance without creating an invite', async () => {
    const mockPg = createMockPg({
      referralRow: { id: 'ref_1', seller_id: 'seller_1', verification_tier: 'VERIFIED', invite_quota: 0, quota_generation: 0, invite_quota_resets_at: '2026-12-30T00:00:00Z' },
    });
    const graph = jest.fn()
      .mockResolvedValueOnce({ data: [{ created_at: new Date(Date.now() - 40 * 86400000) }] })
      .mockResolvedValueOnce({ data: [{ status: 'active' }, { status: 'active' }, { status: 'active' }] });
    const { req, res } = context({
      [ContainerRegistrationKeys.QUERY]: { graph },
      [ContainerRegistrationKeys.PG_CONNECTION]: mockPg.pg,
      [SELLER_REFERRAL_MODULE]: { listSellerReferrals: jest.fn().mockResolvedValue([{ verification_tier: 'VERIFIED' }]) },
    });
    await expect(invite(req, res)).rejects.toMatchObject({
      message: expect.stringContaining('no invite quota'),
    });
    expect(mockPg.inserts).toHaveLength(0);
  });
});

describe('invite creation compensation', () => {
  test.each([false, true])('link failure=%s preserves quota and invite consistency', async fail => {
    const mockPg = createMockPg({
      referralRow: { id: 'ref_1', seller_id: 'seller_1', verification_tier: 'VERIFIED', invite_quota: 2, quota_generation: 0, invite_quota_resets_at: '2026-12-30T00:00:00Z' },
    });
    const graph = jest.fn()
      .mockResolvedValueOnce({ data: [{ created_at: new Date(Date.now() - 40 * 86400000) }] })
      .mockResolvedValueOnce({ data: [{ status: 'active' }, { status: 'active' }, { status: 'active' }] });
    const link = {
      create: fail ? jest.fn().mockRejectedValue(new Error('link unavailable')) : jest.fn().mockResolvedValue(undefined),
      dismiss: jest.fn().mockResolvedValue(undefined),
    };
    const { req, res } = context({
      [ContainerRegistrationKeys.QUERY]: { graph },
      [ContainerRegistrationKeys.PG_CONNECTION]: mockPg.pg,
      [SELLER_REFERRAL_MODULE]: { listSellerReferrals: jest.fn().mockResolvedValue([{ verification_tier: 'VERIFIED' }]) },
      [ContainerRegistrationKeys.LINK]: link,
    });
    if (fail) {
      await expect(invite(req, res)).rejects.toMatchObject({
        message: expect.stringContaining('link unavailable'),
      });
      expect(mockPg.getInvite()).toBeNull();
      expect(mockPg.getReferral().invite_quota).toBe(2);
      expect(res.json).not.toHaveBeenCalled();
    } else {
      await invite(req, res);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(mockPg.getInvite()).toEqual(expect.objectContaining({ status: 'active', max_uses: 1, use_count: 0, referred_by_seller_id: 'seller_1' }));
      expect(mockPg.getReferral().invite_quota).toBe(1);
    }
  });
});


describe('hold availability capability', () => {
  it('reports implemented hold support without reading or mutating buyer data', async () => {
    const res = { setHeader: jest.fn(), status: jest.fn(), json: jest.fn() };
    res.status.mockReturnValue(res);
    await holdAvailability({} as any, res as any);
    expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ available: true });
  });
});

import { asValue } from "@medusajs/framework/awilix"
import { ContainerRegistrationKeys, createMedusaContainer } from "@medusajs/framework/utils"
import { AVAILABILITY_MODULE } from "../../modules/availability"
import { GET as publicCatalog } from "../public/products/route"
import { POST as reportUnavailable } from "../public/offers/[offer_id]/report-unavailable/route"
import { GET as sellerAvailability } from "../vendor/availability/route"
import { refreshAvailabilityStates } from "../../jobs/availability-freshness"

jest.mock("../../utils/rate-limiter", () => ({
  applyRateLimit: () => true,
  getClientIp: () => "127.0.0.1",
}))

const now = new Date("2026-12-14T12:00:00Z")

function request(services: Record<string, unknown>, body: unknown = {}) {
  const scope = createMedusaContainer()
  for (const [key, value] of Object.entries(services)) {
    scope.register({ [key]: asValue(value) })
  }
  return {
    scope,
    body,
    query: {},
    headers: {},
    params: { offer_id: "offer_1" },
    ip: "127.0.0.1",
    socket: { remoteAddress: "127.0.0.1" },
    auth_context: { actor_id: "member_1" },
    seller_context: { seller_id: "seller_1" },
  } as any
}

function response() {
  const res: any = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    setHeader: jest.fn(),
  }
  return res
}

beforeEach(() => {
  jest.useFakeTimers()
  jest.setSystemTime(now)
})
afterEach(() => jest.useRealTimers())

const publicOffer = () => ({
  id: "offer_1",
  seller_id: "seller_1",
  created_at: "2026-11-01",
  product: {
    id: "product_1",
    title: "Shoe",
    status: "published",
    created_at: "2026-11-01",
  },
  seller: {
    id: "seller_1",
    status: "open",
    handle: "shop",
    name: "Shop",
  },
  prices: [{ amount: 100, currency_code: "inr" }],
})

describe("public availability contract", () => {
  test("catalog exposes green state and last confirmation", async () => {
    const availability = {
      listOfferAvailabilities: jest.fn().mockResolvedValue([
        {
          offer_id: "offer_1",
          last_confirmed_at: "2026-12-14T10:00:00Z",
          status: "green",
        },
      ]),
    }
    const req = request({
      [ContainerRegistrationKeys.QUERY]: {
        graph: jest.fn().mockResolvedValue({ data: [publicOffer()] }),
      },
      [AVAILABILITY_MODULE]: availability,
    })
    const res = response()
    await publicCatalog(req, res)
    expect(res.json.mock.calls[0][0].products[0].offers[0]).toEqual(
      expect.objectContaining({
        id: "offer_1",
        availability_state: "green",
        last_confirmed_at: "2026-12-14T10:00:00.000Z",
      })
    )
  })

  test("unrecorded availability is red and never claims live stock", async () => {
    const req = request({
      [ContainerRegistrationKeys.QUERY]: {
        graph: jest.fn().mockResolvedValue({ data: [publicOffer()] }),
      },
      [AVAILABILITY_MODULE]: {
        listOfferAvailabilities: jest.fn().mockResolvedValue([]),
      },
    })
    const res = response()
    await publicCatalog(req, res)
    expect(res.json.mock.calls[0][0].products[0].offers[0]).toEqual(
      expect.objectContaining({ availability_state: "red", last_confirmed_at: null })
    )
  })

  test("a persisted buyer-report yellow overrides a fresh timestamp", async () => {
    const req = request({
      [ContainerRegistrationKeys.QUERY]: {
        graph: jest.fn().mockResolvedValue({ data: [publicOffer()] }),
      },
      [AVAILABILITY_MODULE]: {
        listOfferAvailabilities: jest.fn().mockResolvedValue([
          {
            offer_id: "offer_1",
            last_confirmed_at: "2026-12-14T10:00:00Z",
            status: "yellow",
            report_count: 1,
          },
        ]),
      },
    })
    const res = response()
    await publicCatalog(req, res)
    expect(res.json.mock.calls[0][0].products[0].offers[0]).toEqual(
      expect.objectContaining({ availability_state: "yellow" })
    )
  })
})

describe("availability reporting", () => {
  test("records a buyer report and moves a green offer to yellow", async () => {
    const update = jest.fn().mockResolvedValue([])
    const createReport = jest.fn().mockResolvedValue([])
    const createAvailability = jest.fn().mockResolvedValue([])
    const service = {
      listOfferAvailabilities: jest
        .fn()
        .mockResolvedValueOnce([
          {
            id: "oav_1",
            offer_id: "offer_1",
            seller_id: "seller_1",
            status: "green",
            report_count: 0,
            last_confirmed_at: "2026-12-14T10:00:00Z",
          },
        ])
        .mockResolvedValueOnce([
          {
            id: "oav_1",
            offer_id: "offer_1",
            seller_id: "seller_1",
            status: "yellow",
            last_confirmed_at: "2026-12-14T10:00:00Z",
          },
        ]),
      updateOfferAvailabilities: update,
      createAvailabilityReports: createReport,
      createOfferAvailabilities: createAvailability,
    }
    const req = request({
      [AVAILABILITY_MODULE]: service,
      [ContainerRegistrationKeys.QUERY]: {
        graph: jest.fn().mockResolvedValue({ data: [{ seller_id: "seller_1" }] }),
      },
    })
    const res = response()
    await reportUnavailable(req, res)

    expect(update).toHaveBeenCalledWith([
      expect.objectContaining({
        id: "oav_1",
        status: "yellow",
        report_count: 1,
      }),
    ])
    expect(createReport).toHaveBeenCalledWith([
      expect.objectContaining({
        offer_id: "offer_1",
        seller_id: "seller_1",
        status: "open",
      }),
    ])
    expect(createAvailability).not.toHaveBeenCalled()
    expect(res.status).toHaveBeenCalledWith(201)
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ reported: true })
    )
  })

  test("rejects reports for unknown offers", async () => {
    const req = request({
      [AVAILABILITY_MODULE]: { listOfferAvailabilities: jest.fn() },
      [ContainerRegistrationKeys.QUERY]: {
        graph: jest.fn().mockResolvedValue({ data: [] }),
      },
    })
    const res = response()
    await reportUnavailable(req, res)
    expect(res.status).toHaveBeenCalledWith(404)
  })
})

describe("vendor availability", () => {
  test("lists unconfirmed offers as red so a seller can confirm them", async () => {
    const req = request({
      [AVAILABILITY_MODULE]: {
        listOfferAvailabilities: jest.fn().mockResolvedValue([]),
      },
      [ContainerRegistrationKeys.QUERY]: {
        graph: jest.fn().mockResolvedValue({
          data: [
            {
              id: "offer_1",
              sku: "SKU-1",
              metadata: { talaro_listing: true },
              product: { title: "Shoe" },
            },
          ],
        }),
      },
    })
    const res = response()
    await sellerAvailability(req, res)
    expect(res.json).toHaveBeenCalledWith({
      availability: [
        expect.objectContaining({
          offer_id: "offer_1",
          title: "Shoe",
          state: "red",
        }),
      ],
    })
  })

  test("keeps the dashboard usable while availability records are unavailable", async () => {
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => undefined)
    const req = request({
      [AVAILABILITY_MODULE]: {
        listOfferAvailabilities: jest
          .fn()
          .mockRejectedValue(new Error("relation offer_availability does not exist")),
      },
      [ContainerRegistrationKeys.QUERY]: {
        graph: jest.fn().mockResolvedValue({
          data: [
            {
              id: "offer_1",
              metadata: { talaro_listing: true },
              product: { title: "Shoe" },
            },
          ],
        }),
      },
    })
    const res = response()

    await sellerAvailability(req, res)

    expect(res.json).toHaveBeenCalledWith({
      availability: [expect.objectContaining({ offer_id: "offer_1", state: "red" })],
    })
    errorSpy.mockRestore()
  })

  test("does not present generic demo offers as seller listings", async () => {
    const req = request({
      [AVAILABILITY_MODULE]: { listOfferAvailabilities: jest.fn().mockResolvedValue([]) },
      [ContainerRegistrationKeys.QUERY]: {
        graph: jest.fn().mockResolvedValue({
          data: [{ id: "demo_offer", product: { title: "Demo shoe" } }],
        }),
      },
    })
    const res = response()

    await sellerAvailability(req, res)

    expect(res.json).toHaveBeenCalledWith({ availability: [] })
  })
})

describe("availability freshness job", () => {
  test("persists yellow/red transitions once and is idempotent", async () => {
    const update = jest.fn().mockResolvedValue([])
    const service = {
      listOfferAvailabilities: jest.fn().mockResolvedValue([
        {
          id: "oav_green",
          status: "green",
          last_confirmed_at: "2026-12-14T10:00:00Z",
        },
        {
          id: "oav_yellow",
          status: "yellow",
          last_confirmed_at: "2026-11-10T00:00:00Z",
        },
        {
          id: "oav_red",
          status: "yellow",
          last_confirmed_at: "2026-11-01T00:00:00Z",
        },
      ]),
      updateOfferAvailabilities: update,
    }
    const scope = createMedusaContainer()
    scope.register({ [AVAILABILITY_MODULE]: asValue(service) })

    expect(await refreshAvailabilityStates(scope as any, now)).toBe(1)
    expect(update).toHaveBeenCalledTimes(1)
    expect(update).toHaveBeenCalledWith([
      { id: "oav_red", status: "red" },
    ])
  })
})

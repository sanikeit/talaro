import {
  availabilityPolicy,
  availabilityState,
} from "../availability"

describe("availability freshness", () => {
  const originalGreen = process.env.AVAILABILITY_GREEN_DAYS
  const originalYellow = process.env.AVAILABILITY_YELLOW_DAYS

  afterEach(() => {
    if (originalGreen === undefined) delete process.env.AVAILABILITY_GREEN_DAYS
    else process.env.AVAILABILITY_GREEN_DAYS = originalGreen
    if (originalYellow === undefined)
      delete process.env.AVAILABILITY_YELLOW_DAYS
    else process.env.AVAILABILITY_YELLOW_DAYS = originalYellow
  })

  test("defaults to 30 green days plus 10 yellow grace days", () => {
    delete process.env.AVAILABILITY_GREEN_DAYS
    delete process.env.AVAILABILITY_YELLOW_DAYS
    const now = new Date("2026-12-31T00:00:00Z")
    const policy = availabilityPolicy(now)
    expect(policy.greenDays).toBe(30)
    expect(policy.yellowDays).toBe(10)
    expect(availabilityState("2026-12-02T00:00:00Z", now)).toBe("green")
    // exactly 30 days old is yellow; exactly 40 days old is red
    expect(availabilityState("2026-12-01T00:00:00Z", now)).toBe("yellow")
    expect(availabilityState("2026-11-22T00:00:00Z", now)).toBe("yellow")
    expect(availabilityState("2026-11-21T00:00:00Z", now)).toBe("red")
  })

  test("red means unconfirmed, including when confirmation is absent", () => {
    expect(availabilityState(null)).toBe("red")
    expect(availabilityState(undefined)).toBe("red")
    expect(availabilityState("not-a-date")).toBe("red")
  })

  test("uses configured positive deadlines and ignores invalid values", () => {
    process.env.AVAILABILITY_GREEN_DAYS = "2"
    process.env.AVAILABILITY_YELLOW_DAYS = "1"
    const now = new Date("2026-12-10T00:00:00Z")
    expect(availabilityState("2026-12-08T00:00:00Z", now)).toBe("yellow")
    expect(availabilityState("2026-12-07T00:00:00Z", now)).toBe("red")

    process.env.AVAILABILITY_GREEN_DAYS = "-5"
    process.env.AVAILABILITY_YELLOW_DAYS = "nope"
    expect(availabilityPolicy(now).greenDays).toBe(30)
    expect(availabilityPolicy(now).yellowDays).toBe(10)
  })
})
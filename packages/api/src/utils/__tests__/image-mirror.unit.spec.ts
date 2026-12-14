import { normalizeImportUrl } from "../listing-scraper"
import { mirrorRemoteImage } from "../image-mirror"

describe("image mirroring", () => {
  test.each([
    "http://localhost:9000/a.jpg",
    "http://127.0.0.1/a.jpg",
    "http://192.168.1.20/a.jpg",
    "file:///etc/passwd",
  ])("blocks private or unsupported source %s", async (url) => {
    await expect(mirrorRemoteImage({} as any, url)).rejects.toThrow()
  })

  test("normalizes image URLs and rejects malformed ones", () => {
    expect(normalizeImportUrl("https://cdn.example.com/image.jpg#x")).toBe(
      "https://cdn.example.com/image.jpg"
    )
    expect(() => normalizeImportUrl("not-a-url")).toThrow("valid http")
  })
})

import { normalizeImportUrl } from "../listing-scraper"
import { mirrorRemoteImage } from "../image-mirror"

function imageResponse(body: Uint8Array, contentType = "image/jpeg") {
  return {
    ok: true,
    status: 200,
    headers: {
      get: (name: string) =>
        name.toLowerCase() === "content-type"
          ? contentType
          : name.toLowerCase() === "content-length"
            ? String(body.byteLength)
            : null,
    },
    body: {
      getReader: () => {
        let sent = false
        return {
          read: async () =>
            sent ? { done: true } : ((sent = true), { done: false, value: body }),
          cancel: async () => undefined,
        }
      },
    },
  }
}

describe("image mirroring", () => {
  const realFetch = global.fetch
  afterEach(() => {
    global.fetch = realFetch
    jest.restoreAllMocks()
  })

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

  test("downloads and uploads a validated image to Talaro storage", async () => {
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])
    global.fetch = jest.fn().mockResolvedValue(imageResponse(bytes)) as any
    const upload = jest.fn().mockResolvedValue({
      url: "http://localhost:9000/static/product.jpg",
    })
    const container = {
      resolve: jest.fn().mockReturnValue({ getProvider: () => ({ upload }) }),
    }

    const result = await mirrorRemoteImage(
      container as any,
      "https://example.com/products/drill.jpg"
    )

    expect(upload).toHaveBeenCalledWith({
      filename: "drill.jpg",
      mimeType: "image/jpeg",
      content: Buffer.from(bytes).toString("base64"),
      access: "public",
    })
    expect(result).toEqual({
      url: "http://localhost:9000/static/product.jpg",
      filename: "drill.jpg",
      mimeType: "image/jpeg",
      bytes: bytes.byteLength,
    })
  })

  test("rejects unsupported image content before upload", async () => {
    const bytes = new Uint8Array([1, 2, 3])
    global.fetch = jest
      .fn()
      .mockResolvedValue(imageResponse(bytes, "text/html")) as any
    await expect(
      mirrorRemoteImage({} as any, "https://example.com/page.html")
    ).rejects.toThrow("not a supported")
  })
})

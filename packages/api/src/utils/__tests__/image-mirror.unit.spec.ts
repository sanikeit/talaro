import sharp from "sharp"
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

async function sampleImage() {
  return sharp({
    create: {
      width: 2000,
      height: 1200,
      channels: 3,
      background: { r: 200, g: 80, b: 40 },
    },
  })
    .jpeg({ quality: 100 })
    .toBuffer()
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

  test("compresses to WebP, creates a card thumbnail, and uploads both", async () => {
    const bytes = await sampleImage()
    global.fetch = jest.fn().mockResolvedValue(imageResponse(bytes)) as any
    const upload = jest
      .fn()
      .mockResolvedValueOnce({
        key: "talaro-full.webp",
        url: "http://localhost:9000/static/talaro-full.webp",
      })
      .mockResolvedValueOnce({
        key: "talaro-card.webp",
        url: "http://localhost:9000/static/talaro-card.webp",
      })
    const service = {
      listImageAssets: jest.fn().mockResolvedValue([]),
      createImageAssets: jest.fn().mockResolvedValue([
        {
          id: "asset_1",
          image_url: "http://localhost:9000/static/talaro-full.webp",
          thumbnail_url: "http://localhost:9000/static/talaro-card.webp",
          image_file_key: "talaro-full.webp",
          thumbnail_file_key: "talaro-card.webp",
          mime_type: "image/webp",
          bytes: 1000,
          thumbnail_bytes: 300,
          width: 2000,
          height: 1200,
        },
      ]),
    }
    const container = {
      resolve: jest.fn((key: string) =>
        key === "catalog_import"
          ? service
          : { getProvider: () => ({ upload }) }
      ),
    }

    const result = await mirrorRemoteImage(
      container as any,
      "https://example.com/products/drill.jpg"
    )

    expect(upload).toHaveBeenCalledTimes(2)
    const [full, card] = upload.mock.calls.map(([input]) => input)
    expect(full.mimeType).toBe("image/webp")
    expect(card.mimeType).toBe("image/webp")
    expect(full.filename).toMatch(/\.webp$/)
    expect(card.filename).toMatch(/-card\.webp$/)
    expect(full.content).not.toBe(Buffer.from(bytes).toString("base64"))
    expect(result).toEqual(
      expect.objectContaining({
        url: "http://localhost:9000/static/talaro-full.webp",
        thumbnail_url: "http://localhost:9000/static/talaro-card.webp",
        mimeType: "image/webp",
        asset_id: "asset_1",
        deduplicated: false,
        width: 2000,
        height: 1200,
        bytes: 1000,
        thumbnail_bytes: 300,
      })
    )
    expect(result.bytes).toBeLessThan(bytes.byteLength)
    expect(result.thumbnail_bytes).toBeLessThan(result.bytes)
    expect(service.createImageAssets).toHaveBeenCalledWith([
      expect.objectContaining({
        content_hash: expect.any(String),
        image_url: "http://localhost:9000/static/talaro-full.webp",
        thumbnail_url: "http://localhost:9000/static/talaro-card.webp",
        mime_type: "image/webp",
      }),
    ])
  })

  test("reuses an existing asset for duplicate image bytes", async () => {
    const bytes = await sampleImage()
    global.fetch = jest.fn().mockResolvedValue(imageResponse(bytes)) as any
    const service = {
      listImageAssets: jest.fn().mockResolvedValue([
        {
          id: "existing_asset",
          image_url: "http://localhost:9000/static/existing.webp",
          thumbnail_url: "http://localhost:9000/static/existing-card.webp",
          image_file_key: "existing.webp",
          mime_type: "image/webp",
          bytes: 1234,
          thumbnail_bytes: 456,
          width: 2000,
          height: 1200,
        },
      ]),
      createImageAssets: jest.fn(),
    }
    const provider = { upload: jest.fn() }
    const container = {
      resolve: jest.fn((key: string) =>
        key === "catalog_import"
          ? service
          : { getProvider: () => provider }
      ),
    }

    const result = await mirrorRemoteImage(
      container as any,
      "https://example.com/products/drill.jpg"
    )

    expect(provider.upload).not.toHaveBeenCalled()
    expect(service.createImageAssets).not.toHaveBeenCalled()
    expect(result).toEqual(
      expect.objectContaining({
        url: "http://localhost:9000/static/existing.webp",
        thumbnail_url: "http://localhost:9000/static/existing-card.webp",
        asset_id: "existing_asset",
        deduplicated: true,
        bytes: 1234,
        thumbnail_bytes: 456,
      })
    )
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

  test("reuses a concurrently created asset and removes duplicate uploads", async () => {
    const bytes = await sampleImage()
    global.fetch = jest.fn().mockResolvedValue(imageResponse(bytes)) as any
    const existing = {
      id: "existing_asset",
      image_url: "http://localhost:9000/static/existing.webp",
      thumbnail_url: "http://localhost:9000/static/existing-card.webp",
      image_file_key: "existing.webp",
      thumbnail_file_key: "existing-card.webp",
      mime_type: "image/webp",
      bytes: 1234,
      thumbnail_bytes: 456,
      width: 2000,
      height: 1200,
    }
    const service = {
      listImageAssets: jest
        .fn()
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([existing]),
      createImageAssets: jest
        .fn()
        .mockRejectedValue(new Error("unique constraint")),
    }
    const deleteFiles = jest.fn().mockResolvedValue(undefined)
    const upload = jest
      .fn()
      .mockResolvedValueOnce({
        key: "duplicate-full.webp",
        url: "http://localhost:9000/static/duplicate-full.webp",
      })
      .mockResolvedValueOnce({
        key: "duplicate-card.webp",
        url: "http://localhost:9000/static/duplicate-card.webp",
      })
    const container = {
      resolve: jest.fn((key: string) =>
        key === "catalog_import"
          ? service
          : { getProvider: () => ({ upload, delete: deleteFiles }) }
      ),
    }

    const result = await mirrorRemoteImage(
      container as any,
      "https://example.com/products/drill.jpg"
    )

    expect(deleteFiles).toHaveBeenCalledWith([
      { fileKey: "duplicate-full.webp" },
      { fileKey: "duplicate-card.webp" },
    ])
    expect(result).toEqual(
      expect.objectContaining({
        url: existing.image_url,
        thumbnail_url: existing.thumbnail_url,
        asset_id: existing.id,
        deduplicated: true,
      })
    )
  })
})

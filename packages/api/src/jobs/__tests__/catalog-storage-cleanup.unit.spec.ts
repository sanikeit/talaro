import { cleanupCatalogStorage } from "../../jobs/catalog-storage-cleanup"
import { CATALOG_IMPORT_MODULE } from "../../modules/catalog-import"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

function service(overrides: Record<string, any> = {}) {
  return {
    listImportDrafts: jest.fn().mockResolvedValue([]),
    deleteImportDrafts: jest.fn().mockResolvedValue(undefined),
    listSourceRecords: jest.fn().mockResolvedValue([]),
    updateSourceRecords: jest.fn().mockResolvedValue(undefined),
    listImageAssets: jest.fn().mockResolvedValue([]),
    deleteImageAssets: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  }
}

function containerWith(service: any, query?: any) {
  const deleteFiles = jest.fn().mockResolvedValue(undefined)
  return {
    resolve: jest.fn((key: string) => {
      if (key === CATALOG_IMPORT_MODULE) return service
      if (key === "file") {
        return { getProvider: () => ({ delete: deleteFiles }) }
      }
      if (key === ContainerRegistrationKeys.QUERY) return query
      return null
    }),
    deleteFiles,
  }
}

describe("catalog storage cleanup", () => {
  test("removes stale drafts and trims old source raw text", async () => {
    const svc = service({
      listImportDrafts: jest.fn().mockResolvedValue([
        { id: "draft_old", status: "discarded" },
      ]),
      listSourceRecords: jest.fn().mockResolvedValue([
        { id: "source_old", raw_text: "x".repeat(1000) },
      ]),
    })
    const { resolve, deleteFiles } = containerWith(svc)
    const result = await cleanupCatalogStorage(
      { resolve } as any,
      30
    )

    expect(svc.deleteImportDrafts).toHaveBeenCalledWith(["draft_old"])
    expect(svc.updateSourceRecords).toHaveBeenCalledWith([
      { id: "source_old", raw_text: null },
    ])
    expect(result).toEqual({ drafts: 1, sourceRecords: 1, assets: 0 })
    expect(deleteFiles).not.toHaveBeenCalled()
  })

  test("deletes unreferenced image assets and their files", async () => {
    const svc = service({
      listImportDrafts: jest.fn().mockResolvedValue([]),
      listImageAssets: jest.fn().mockResolvedValue([
        {
          id: "asset_1",
          image_url: "http://localhost:9000/static/full.webp",
          thumbnail_url: "http://localhost:9000/static/card.webp",
          image_file_key: "full.webp",
          thumbnail_file_key: "card.webp",
        },
      ]),
    })
    const query = {
      graph: jest.fn().mockResolvedValue({
        data: [
          {
            thumbnail: "http://localhost:9000/static/other.webp",
            metadata: {},
          },
        ],
      }),
    }
    const { resolve, deleteFiles } = containerWith(svc, query)
    const result = await cleanupCatalogStorage({ resolve } as any, 30)

    expect(deleteFiles).toHaveBeenCalledWith([
      { fileKey: "full.webp" },
      { fileKey: "card.webp" },
    ])
    expect(svc.deleteImageAssets).toHaveBeenCalledWith(["asset_1"])
    expect(result.assets).toBe(1)
  })

  test("keeps assets still used by live products", async () => {
    const svc = service({
      listImageAssets: jest.fn().mockResolvedValue([
        {
          id: "asset_1",
          image_url: "http://localhost:9000/static/full.webp",
          thumbnail_url: "http://localhost:9000/static/card.webp",
          image_file_key: "full.webp",
          thumbnail_file_key: "card.webp",
        },
      ]),
      listImportDrafts: jest.fn().mockResolvedValue([]),
    })
    const query = {
      graph: jest.fn().mockResolvedValue({
        data: [
          {
            thumbnail: "http://localhost:9000/static/full.webp",
            metadata: {
              talaro_thumbnail: "http://localhost:9000/static/card.webp",
            },
          },
        ],
      }),
    }
    const { resolve, deleteFiles } = containerWith(svc, query)
    const result = await cleanupCatalogStorage({ resolve } as any, 30)

    expect(deleteFiles).not.toHaveBeenCalled()
    expect(svc.deleteImageAssets).not.toHaveBeenCalled()
    expect(result.assets).toBe(0)
  })
})

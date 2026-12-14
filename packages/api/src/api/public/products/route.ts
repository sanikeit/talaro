import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { applyRateLimit } from "../../../utils/rate-limiter";
import { SELLER_HOLD_MODULE } from "../../../modules/seller-hold";
import {
  availabilityPayload,
  listAvailabilityByOfferIds,
} from "../../../utils/availability";
import { publicListingMetadata } from "../../../utils/listing-catalog";

interface ProductSellerGroup {
  id: string;
  title: string;
  thumbnail: string | null;
  image_url: string | null;
  description: string | null;
  created_at: string;
  min_price: number;
  category: { id: string; label: string } | null;
  attributes: Record<string, string>;
  price_mode: "fixed" | "negotiable" | "starting_from" | "on_request";
  price_amount: number | null;
  seller: {
    id: string;
    handle: string;
    name: string;
    city: string | null;
    phone: string | null;
    whatsapp_phone: string | null;
  };
  offers: Array<{
    id: string;
    price: number;
    currency: string;
    stock_status: string;
    availability_state?: "green" | "yellow" | "red";
    last_confirmed_at?: string | null;
    is_held?: boolean;
    hold_expires_at?: string | null;
  }>;
}

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  if (!applyRateLimit(req, res, 60)) {
    return;
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);

  const q =
    typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : undefined;
  const sellerHandle =
    typeof req.query.seller_handle === "string"
      ? req.query.seller_handle.trim().toLowerCase()
      : undefined;
  const cityFilter =
    typeof req.query.city === "string" ? req.query.city.trim().toLowerCase() : undefined;
  const pincodeFilter =
    typeof req.query.pincode === "string" ? req.query.pincode.trim() : undefined;

  let limit = parseInt(req.query.limit as string, 10);
  if (isNaN(limit) || limit <= 0) {
    limit = 20;
  }
  if (limit > 100) {
    limit = 100;
  }

  let offset = parseInt(req.query.offset as string, 10);
  if (isNaN(offset) || offset < 0) {
    offset = 0;
  }

  const { data: offers } = await query.graph({
    entity: "offer",
    fields: [
      "id",
      "sku",
      "created_at",
      "deleted_at",
      "metadata",
      "product_id",
      "variant_id",
      "product.id",
      "product.title",
      "product.thumbnail",
      "product.description",
      "product.metadata",
      "product.status",
      "product.deleted_at",
      "product.created_at",
      "product.variants.id",
      "product.variants.sku",
      "product.variants.title",
      "prices.id",
      "prices.amount",
      "prices.currency_code",
      "prices.deleted_at",
      "seller.id",
      "seller.name",
      "seller.handle",
      "seller.phone",
      "seller.metadata",
      "seller.status",
      "seller.deleted_at",
      "seller.address.*",
    ],
    filters: {
      deleted_at: null,
    },
  });

  const matchingOffers = (offers || []).filter((offer: any) => {
    if (!offer || offer.deleted_at) return false;

    const seller = offer.seller;
    if (!seller || seller.status !== "open" || seller.deleted_at) {
      return false;
    }

    const product = offer.product;
    if (!product || product.deleted_at || product.status !== "published") {
      return false;
    }

    if (sellerHandle && seller.handle?.toLowerCase() !== sellerHandle) {
      return false;
    }

    if (cityFilter) {
      const sellerCity = seller.address?.city?.toLowerCase();
      if (!sellerCity || sellerCity !== cityFilter) {
        return false;
      }
    }

    if (pincodeFilter) {
      const sellerPincode = seller.address?.postal_code;
      if (!sellerPincode || sellerPincode !== pincodeFilter) {
        return false;
      }
    }

    if (q) {
      const titleMatch = product.title?.toLowerCase().includes(q);
      const offerSkuMatch = offer.sku?.toLowerCase().includes(q);
      const variantSkuMatch =
        Array.isArray(product.variants) &&
        product.variants.some((v: any) => v && v.sku?.toLowerCase().includes(q));

      if (!titleMatch && !offerSkuMatch && !variantSkuMatch) {
        return false;
      }
    }

    return true;
  });

  const groupMap = new Map<string, ProductSellerGroup>();

  for (const offer of matchingOffers) {
    const prod = offer.product;
    const seller = offer.seller;
    if (!prod || !seller) continue;

    const metadata = publicListingMetadata(
      offer.metadata ?? prod.metadata ?? {}
    );
    const inrPrices = Array.isArray(offer.prices)
      ? offer.prices.filter(
          (p: any) =>
            p &&
            !p.deleted_at &&
            typeof p.amount === "number" &&
            (p.currency_code || "").toLowerCase() === "inr"
        )
      : [];

    // Legacy offers without an INR price are not sellable public listings.
    // Price-on-request is allowed only when explicitly set on a quick listing.
    const isExplicitOnRequest = metadata.price_mode === "on_request" &&
      Boolean(offer.metadata?.talaro_listing)
    if (!isExplicitOnRequest && inrPrices.length === 0) {
      continue;
    }

    inrPrices.sort((a: any, b: any) => a.amount - b.amount);
    const offerPrice = inrPrices[0]?.amount ?? metadata.price_amount ?? 0;
    const offerCurrency = "inr";
    const key = `${prod.id}::${seller.id}`;

    let group = groupMap.get(key);
    if (!group) {
      group = {
        id: prod.id,
        title: prod.title || "",
        thumbnail:
          metadata.thumbnail || prod.thumbnail || null,
        image_url: prod.thumbnail || null,
        description: prod.description || null,
        created_at: prod.created_at
          ? new Date(prod.created_at).toISOString()
          : new Date(offer.created_at).toISOString(),
        min_price: Infinity,
        category: metadata.category,
        attributes: metadata.attributes,
        price_mode: metadata.price_mode,
        price_amount: metadata.price_amount,
        seller: {
          id: seller.id,
          handle: seller.handle,
          name: seller.name,
          city: seller.address?.city || null,
          phone: seller.phone || null,
          whatsapp_phone: String(
            seller.metadata?.whatsapp_phone || seller.phone || ""
          ) || null,
        },
        offers: [],
      };
      groupMap.set(key, group);
    }

    const currentGroup = groupMap.get(key)!;
    if (offerPrice < currentGroup.min_price) {
      currentGroup.min_price = offerPrice;
    }

    currentGroup.offers.push({
      id: offer.id,
      price: offerPrice,
      currency: offerCurrency,
      stock_status: "unknown",
    });
  }

  const allGroups = Array.from(groupMap.values()).filter(
    (g) => g.offers.length > 0
  );

  allGroups.sort((a, b) => {
    const priceA = a.min_price === Infinity ? 0 : a.min_price;
    const priceB = b.min_price === Infinity ? 0 : b.min_price;
    if (priceA !== priceB) {
      return priceA - priceB;
    }
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  const totalCount = allGroups.length;
  const pagedGroups = allGroups.slice(offset, offset + limit);

  const pageOfferIds = pagedGroups.flatMap((g) => g.offers.map((o) => o.id));
  const activeHoldMap = new Map<string, { expires_at: string }>();

  if (pageOfferIds.length > 0) {
    try {
      const sellerHoldService = req.scope.resolve(SELLER_HOLD_MODULE) as any;
      const now = new Date();
      const activeHolds = await sellerHoldService.listStockHolds({
        offer_id: pageOfferIds,
        status: "confirmed",
        expires_at: { $gt: now },
      });
      for (const h of activeHolds || []) {
        activeHoldMap.set(h.offer_id, {
          expires_at: h.expires_at ? new Date(h.expires_at).toISOString() : "",
        });
      }
    } catch (_e) {}
  }

  const availabilityMap = await listAvailabilityByOfferIds(
    req.scope,
    pageOfferIds
  );

  const products = pagedGroups.map((g) => {
    const enrichedOffers = g.offers.map((o) => {
      const holdInfo = activeHoldMap.get(o.id);
      const availability = availabilityPayload(availabilityMap.get(o.id));
      return {
        ...o,
        availability_state: availability.state,
        last_confirmed_at: availability.last_confirmed_at,
        is_held: Boolean(holdInfo),
        hold_expires_at: holdInfo ? holdInfo.expires_at : null,
      };
    });

    const isGroupHeld = enrichedOffers.some((o) => o.is_held);

    return {
      id: g.id,
      title: g.title,
      thumbnail: g.thumbnail,
      image_url: g.image_url,
      description: g.description,
      category: g.category,
      attributes: g.attributes,
      price_mode: g.price_mode,
      price_amount: g.price_amount,
      seller: g.seller,
      offers: enrichedOffers,
      matched_offer_count: enrichedOffers.length,
      is_held: isGroupHeld,
    };
  });

  res.json({
    products,
    count: totalCount,
    limit,
    offset,
  });
};

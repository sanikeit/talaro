import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { applyRateLimit } from "../../../../utils/rate-limiter";
import {
  availabilityPayload,
  listAvailabilityByOfferIds,
} from "../../../../utils/availability";
import { publicListingMetadata } from "../../../../utils/listing-catalog";

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  if (!applyRateLimit(req, res, 60)) {
    return;
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const handle = req.params.handle;

  if (!handle) {
    res.status(400).json({ message: "Handle is required" });
    return;
  }

  // 1. Resolve seller by handle
  const { data: sellers } = await query.graph({
    entity: "seller",
    fields: [
      "id",
      "name",
      "handle",
      "description",
      "logo",
      "banner",
      "phone",
      "metadata",
      "status",
      "created_at",
      "address.*",
      "seller_referral.*",
    ],
    filters: {
      handle,
    },
  });

  const seller = sellers?.[0];

  // Only open sellers are visible. Suspended/terminated/pending → 404.
  if (!seller || seller.status !== "open") {
    res.status(404).json({
      type: "not_found",
      message: `Seller with handle '${handle}' not found or not active.`,
    });
    return;
  }

  // 2. Load active offers for this seller to compute products array
  const { data: offers } = await query.graph({
    entity: "offer",
    fields: [
      "id",
      "product_id",
      "variant_id",
      "deleted_at",
      "metadata",
      "product.id",
      "product.title",
      "product.thumbnail",
      "product.metadata",
      "product.status",
      "product.variants.id",
      "prices.amount",
      "prices.currency_code",
      "prices.deleted_at",
    ],
    filters: {
      seller_id: seller.id,
      deleted_at: null,
    },
  });

  const availabilityMap = await listAvailabilityByOfferIds(
    req.scope,
    (offers || []).map((offer: any) => offer.id)
  );

  const productMap = new Map<
    string,
    {
      id: string;
      title: string;
      thumbnail: string | null;
      image_url: string | null;
      variants_count: number;
      offers_count: number;
      prices: { amount: number; currency: string }[];
      offers: {
        id: string;
        price: number;
        currency: string;
        availability_state: "green" | "yellow" | "red";
        last_confirmed_at: string | null;
      }[];
      category: { id: string; label: string };
      attributes: Record<string, string>;
      price_mode: "fixed" | "negotiable" | "starting_from" | "on_request";
      price_amount: number | null;
    }
  >();

  for (const offer of offers || []) {
    if (offer.deleted_at) continue;
    const prod = offer.product;
    if (!prod || prod.deleted_at || prod.status !== "published") continue;

    const metadata = publicListingMetadata(offer.metadata ?? prod.metadata);

    // Filter to INR prices only
    const inrPrices = Array.isArray(offer.prices)
      ? offer.prices.filter(
          (p: any) =>
            p &&
            !p.deleted_at &&
            typeof p.amount === "number" &&
            (p.currency_code || "").toLowerCase() === "inr"
        )
      : [];

    const isExplicitOnRequest =
      metadata.price_mode === "on_request" &&
      Boolean(offer.metadata?.talaro_listing);
    if (!isExplicitOnRequest && inrPrices.length === 0) {
      continue;
    }

    let entry = productMap.get(prod.id);
    if (!entry) {
      entry = {
        id: prod.id,
        title: prod.title || "",
        thumbnail: metadata.thumbnail || prod.thumbnail || null,
        image_url: prod.thumbnail || null,
        variants_count: Array.isArray(prod.variants) ? prod.variants.length : 1,
        offers_count: 0,
        prices: [],
        offers: [],
        category: metadata.category,
        attributes: metadata.attributes,
        price_mode: metadata.price_mode,
        price_amount: metadata.price_amount,
      };
      productMap.set(prod.id, entry);
    }

    const current = productMap.get(prod.id)!;
    current.offers_count += 1;
    const availability = availabilityPayload(availabilityMap.get(offer.id));
    current.offers.push({
      id: offer.id,
      price: inrPrices[0]?.amount ?? metadata.price_amount ?? 0,
      currency: "inr",
      availability_state: availability.state,
      last_confirmed_at: availability.last_confirmed_at,
    });

    for (const p of inrPrices) {
      if (!p) continue;
      current.prices.push({
        amount: p.amount,
        currency: "inr",
      });
    }
  }

  const products = Array.from(productMap.values()).map((p) => {
    const amounts = p.prices.map((pr) => pr.amount);
    const minPrice =
      amounts.length > 0 ? Math.min(...amounts) : (p.price_amount ?? 0);
    const maxPrice =
      amounts.length > 0 ? Math.max(...amounts) : (p.price_amount ?? 0);

    return {
      id: p.id,
      title: p.title,
      thumbnail: p.thumbnail,
      image_url: p.image_url,
      variants_count: p.variants_count,
      offers_count: p.offers_count,
      offers: p.offers,
      category: p.category ?? null,
      attributes: p.attributes ?? {},
      price_mode: p.price_mode ?? "on_request",
      price_amount: p.price_amount ?? null,
      min_price: minPrice,
      max_price: maxPrice,
      currency: "inr",
    };
  });

  res.json({
    seller: {
      id: seller.id,
      name: seller.name,
      handle: seller.handle,
      description: seller.description || null,
      logo: seller.logo || null,
      banner: seller.banner || null,
      city: seller.address?.city || null,
      pincode: seller.address?.postal_code || null,
      phone: seller.phone || null,
      whatsapp_phone:
        seller.metadata?.whatsapp_phone || seller.phone || null,
      delivery_available: false,
      verification_tier: seller.seller_referral?.verification_tier || "INCOMPLETE",
      created_at: new Date(seller.created_at).toISOString(),
    },
    products,
  });
};

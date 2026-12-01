import { ProductPageAccordion } from '@/components/molecules/ProductPageAccordion/ProductPageAccordion';

export const ProductDetailsShipping = () => (
  <ProductPageAccordion heading="Buying locally" defaultOpen={false}>
    <p className="product-details">
      Contact the seller on WhatsApp to confirm availability, pricing and pickup.
      Payment and any delivery or return arrangements are agreed directly with
      the shop. Talaro does not process payments or manage orders.
    </p>
  </ProductPageAccordion>
);

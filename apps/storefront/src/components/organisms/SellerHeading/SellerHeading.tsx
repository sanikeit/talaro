import { SellerInfo } from '@/components/molecules/SellerInfo/SellerInfo';
import { SellerDTO } from "@mercurjs/types"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { HttpTypes } from "@medusajs/types"

export const SellerHeading = ({
  seller,
  user,
  header,
}: {
  header: boolean
  seller: SellerDTO
  user: HttpTypes.StoreCustomer | null
}) => {
  return (
    <div className="border-b">
      <div className="flex flex-col md:flex-row justify-between">
        <div>
          <SellerInfo header={header} seller={seller} />
        </div>
        {seller.handle && (
          <LocalizedClientLink href={`/s/${seller.handle}`} className="p-5 md:ml-auto">
            Visit seller to contact on WhatsApp
          </LocalizedClientLink>
        )}
      </div>
      <div className="px-5 pb-5">
        <p
          dangerouslySetInnerHTML={{
            __html: seller.description ?? "",
          }}
          className="label-md"
        />
      </div>
    </div>
  )
}

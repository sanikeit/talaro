import { UserDropdown } from "@/components/cells/UserDropdown/UserDropdown"
import { retrieveCustomer } from "@/lib/data/customer"

export const HeaderAccount = async () => {
  const user = await retrieveCustomer().catch(() => null)
  const isLoggedIn = Boolean(user)

  return <UserDropdown isLoggedIn={isLoggedIn} />
}

export const HeaderAccountFallback = () => <UserDropdown isLoggedIn={false} />

"use client"

import {
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
  Transition,
} from "@headlessui/react"
import { Fragment, useMemo } from "react"
import ReactCountryFlag from "react-country-flag"
import { ChevronDown } from "lucide-react"

import { useRouter } from "next/navigation"
import { HttpTypes } from "@medusajs/types"

import { useLocale } from "@/components/providers/Locale/LocaleProvider"
import { toast } from "@/lib/helpers/toast"

type CountryOption = {
  country: string
  region: string
  label: string
}

type CountrySelectProps = {
  regions: HttpTypes.StoreRegion[]
}

const CountrySelect = ({ regions }: CountrySelectProps) => {
  const countryCode = useLocale()
  const router = useRouter()

  const options = useMemo(() => {
    return regions
      ?.map((r) => {
        return r.countries?.map((c) => ({
          country: c.iso_2 ?? "",
          region: r.id,
          label: c.display_name ?? "",
        }))
      })
      .flat()
      .filter((o): o is CountryOption => Boolean(o?.country))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [regions])

  const current = options?.find((o) => o.country === countryCode) || {
    country: countryCode || "in",
    region: "default",
    label: "India",
  }

  const handleChange = async (option: CountryOption) => {
    try {
      const currentPath = window.location.pathname.split(`/${countryCode}`)[1] ?? ""
      router.push(`/${option.country}${currentPath}${window.location.search}`)
      router.refresh()
    } catch (error: any) {
      toast.error({
        title: "Error switching region",
        description: error?.message || "Failed to update region. Please try again.",
      })
    }
  }

  if (!options || options.length <= 1) {
    return (
      <span
        className="hidden sm:inline-flex items-center gap-1.5 rounded-utility border border-border bg-component-primary px-2.5 py-2 text-xs font-medium text-ink"
        title={`Region: ${current.country.toUpperCase()}`}
      >
        {/* @ts-ignore */}
        <ReactCountryFlag
          alt={`${current.country.toUpperCase()} flag`}
          svg
          style={{ width: "15px", height: "15px" }}
          countryCode={current.country}
        />
        <span>{current.country.toUpperCase()}</span>
      </span>
    )
  }

  return (
    <div className="relative">
      <Listbox onChange={handleChange} defaultValue={current}>
        <ListboxButton
          aria-label="Select region"
          className="inline-flex h-10 items-center gap-1.5 rounded-utility border border-border bg-component-primary px-2.5 text-xs font-medium text-ink hover:bg-component-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring transition-colors"
        >
          {/* @ts-ignore */}
          <ReactCountryFlag
            alt={`${current.country.toUpperCase()} flag`}
            svg
            style={{ width: "15px", height: "15px" }}
            countryCode={current.country}
          />
          <span>{current.country.toUpperCase()}</span>
          <ChevronDown size={13} aria-hidden="true" className="text-ink-secondary" />
        </ListboxButton>

        <Transition
          as={Fragment}
          leave="transition ease-in duration-100"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <ListboxOptions className="no-scrollbar absolute right-0 mt-1.5 z-40 min-w-[7rem] overflow-auto rounded-card border border-border bg-surface py-1 text-xs text-ink shadow-card-hover max-h-60 focus:outline-none">
            {options.map((o) => (
              <ListboxOption
                key={`${o.region}-${o.country}`}
                value={o}
                className="cursor-pointer select-none px-3 py-2 flex items-center gap-2 hover:bg-component-primary data-[focus]:bg-component-primary"
              >
                {/* @ts-ignore */}
                <ReactCountryFlag
                  svg
                  style={{ width: "15px", height: "15px" }}
                  countryCode={o.country}
                />
                <span className="font-medium">{o.country.toUpperCase()}</span>
              </ListboxOption>
            ))}
          </ListboxOptions>
        </Transition>
      </Listbox>
    </div>
  )
}

export default CountrySelect

import { cn } from "@/lib/utils";

interface TalaroLogoProps {
  className?: string;
  showSubtext?: boolean;
}

export function TalaroLogo({ className, showSubtext = false }: TalaroLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        width="32"
        height="32"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2" y="2" width="32" height="32" rx="9" className="fill-[#c2410c] dark:fill-[#ea580c]" />
        <path
          d="M9.5 13.25C9.5 11.7312 10.7312 10.5 12.25 10.5H23.75C25.2688 10.5 26.5 11.7312 26.5 13.25V15.5H9.5V13.25Z"
          fill="#FAF8F4"
        />
        <path d="M16 15.5H20V26.5H16V15.5Z" fill="#FAF8F4" />
        <circle cx="24" cy="23.5" r="2.25" fill="#FDBA74" />
      </svg>
      <span className="flex flex-col leading-none">
        <span className="text-[1.25rem] font-bold tracking-[-0.03em] text-primary">
          talaro
        </span>
        {showSubtext && (
          <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-secondary mt-0.5">
            Local Commerce
          </span>
        )}
      </span>
    </span>
  );
}

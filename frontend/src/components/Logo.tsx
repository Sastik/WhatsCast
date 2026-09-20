import clsx from "clsx";
import { BRAND } from "../lib/brand";

interface LogoProps {
  size?: "sm" | "md";
  showText?: boolean;
}

/** Chat bubble + broadcast arcs — WhatsApp messaging, not a globe. */
export default function Logo({ size = "md", showText = true }: LogoProps) {
  const box = size === "sm" ? "w-8 h-8 rounded-lg" : "w-9 h-9 rounded-xl";
  const iconSize = size === "sm" ? 20 : 22;

  return (
    <div className="flex items-center gap-2.5">
      <div
        className={clsx(
          box,
          "bg-gradient-to-br from-[#25D366] to-brand-700 flex items-center justify-center shadow-sm shrink-0"
        )}
      >
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" aria-hidden>
          {/* broadcast arcs */}
          <path
            d="M12 4c3.2 0 5.8 2.1 6.7 5"
            stroke="white"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.55"
          />
          <path
            d="M12 7c1.8 0 3.3 1.2 3.8 2.8"
            stroke="white"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.75"
          />
          {/* chat bubble */}
          <path
            d="M5 10.5c0-2.5 2.5-4.5 7-4.5s7 2 7 4.5c0 2.3-2.2 4.2-5.2 4.5L11 18l-1.2-2.5C6.8 14.8 5 12.8 5 10.5z"
            fill="white"
          />
          {/* message lines */}
          <path d="M8.5 10h7M8.5 12.2h4.5" stroke="#128C7E" strokeWidth="1.1" strokeLinecap="round" />
        </svg>
      </div>
      {showText && (
        <div>
          <p
            className={clsx(
              "font-semibold text-ink tracking-tight leading-none",
              size === "sm" ? "text-sm" : "text-[15px]"
            )}
          >
            {BRAND.name}
          </p>
          <p className="text-[10px] text-ink-subtle font-medium mt-0.5">{BRAND.tagline}</p>
        </div>
      )}
    </div>
  );
}

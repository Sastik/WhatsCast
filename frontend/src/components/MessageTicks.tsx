interface MessageTicksProps {
  status: string;
}

/** WhatsApp-style delivery ticks for outbound messages. */
export default function MessageTicks({ status }: MessageTicksProps) {
  const normalized = status.toLowerCase();

  if (normalized === "failed") {
    return <span className="text-rose-500 text-[10px] font-bold" title="Failed">!</span>;
  }

  if (normalized === "read") {
    return (
      <span className="text-sky-500 text-[11px] leading-none tracking-tighter" title="Read">
        ✓✓
      </span>
    );
  }

  if (normalized === "delivered") {
    return (
      <span className="text-ink-faint text-[11px] leading-none tracking-tighter" title="Delivered">
        ✓✓
      </span>
    );
  }

  return (
    <span className="text-ink-faint text-[11px] leading-none" title="Sent">
      ✓
    </span>
  );
}

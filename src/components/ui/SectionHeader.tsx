interface SectionHeaderProps {
  title: string;
  accent?: string;
  subtitle: string;
  headingId: string;
  seasonTag?: string;
  seasonColor?: string;
}

export function SectionHeader({
  title,
  accent,
  subtitle,
  headingId,
  seasonTag,
  seasonColor,
}: SectionHeaderProps) {
  return (
    <div className="max-w-[740px]">
      {seasonTag ? (
        <div className="mb-4 inline-flex items-center gap-2 text-[12px] font-medium tracking-[0.04em] text-[var(--ink-soft)]">
          <span
            aria-hidden="true"
            className="inline-block h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: seasonColor ?? "var(--gold)" }}
          />
          <span>{seasonTag}</span>
        </div>
      ) : null}

      <h2
        id={headingId}
        className="text-[clamp(2rem,4.2vw,3.5rem)] font-medium leading-[1.02] tracking-[-0.032em] text-[var(--ink)]"
      >
        {title}
        {accent ? (
          <>
            {" "}
            <span className="font-serif italic font-normal text-[var(--gold)]">
              {accent}
            </span>
          </>
        ) : null}
      </h2>

      <p className="mt-5 max-w-[56ch] text-[15.5px] leading-[1.62] text-[var(--ink-soft)] sm:text-[16.5px]">
        {subtitle}
      </p>
    </div>
  );
}

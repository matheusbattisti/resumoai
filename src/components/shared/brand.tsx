import { cn } from "@/lib/utils";

type BrandProps = {
  className?: string;
  textClassName?: string;
};

export function Brand({ className, textClassName }: BrandProps) {
  return (
    <div
      className={cn(
        "inline-flex max-w-full items-center rounded-full border border-white/10 bg-white/5 px-6 py-3",
        className,
      )}
    >
      <span
        className={cn(
          "truncate text-4xl font-semibold tracking-tight text-white sm:text-6xl",
          textClassName,
        )}
      >
        ResumoAI
      </span>
    </div>
  );
}

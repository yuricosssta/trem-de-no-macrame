import { cn } from '@/lib/utils';

interface TremDeNoLogoProps {
  variant?: 'horizontal' | 'vertical' | 'symbol';
  loader?: boolean;
  animatedIntro?: boolean;
  className?: string;
}

export function TremDeNoLogo({
  variant = 'horizontal',
  loader = false,
  animatedIntro = false,
  className,
}: TremDeNoLogoProps) {
  if (variant === 'symbol') {
    return (
      <svg
        viewBox="0 0 48 64"
        fill="none"
        role="img"
        aria-label="símbolo folha trem de nó"
        className={cn('h-10 w-8', loader && 'leaf-loader-motion', className)}
      >
        <circle
          cx="24"
          cy="10"
          r="5"
          className="stroke-brand-oliva"
          strokeWidth="2.5"
        />
        <path
          d="M24 16C13 22 8 33 11 45C13 52 19 56 24 58C29 56 35 52 37 45C40 33 35 22 24 16Z"
          className="fill-brand-terracota"
        />
        <path
          d="M24 21V52"
          className="stroke-brand-areia"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="24" cy="28" r="2.6" className="fill-brand-areia" />
        <circle cx="24" cy="36" r="2.6" className="fill-brand-areia" />
        <circle cx="24" cy="44" r="2.6" className="fill-brand-areia" />
      </svg>
    );
  }

  if (variant === 'vertical') {
    return (
      <div
        className={cn(
          'inline-flex flex-col items-center gap-1 select-none',
          className,
        )}
      >
        <svg
          viewBox="0 0 192 128"
          fill="none"
          role="img"
          aria-label="trem de nó feito à mão"
          className="h-auto w-48"
        >
          <g className={cn(animatedIntro && 'about-logo-step-1')}>
            <path
              d="M44 16V60C44 65 40 69 35 69C29 69 27 65 27 60"
              className="stroke-brand-areia"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <path
              d="M35 30H54"
              className="stroke-brand-areia"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </g>
          <g
            className={cn(
              'leaf-pendulum-group',
              animatedIntro && 'about-logo-step-3',
            )}
          >
            <circle
              cx="27"
              cy="64"
              r="4.5"
              className="stroke-brand-oliva"
              strokeWidth="2"
            />
            <path
              d="M27 69C19 74 16 83 18 92C19 98 23 101 27 103C31 101 35 98 36 92C38 83 35 74 27 69Z"
              className="fill-brand-folha"
            />
            <path
              d="M27 73V98"
              className="stroke-brand-terracota"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle cx="27" cy="79" r="1.9" className="fill-brand-terracota" />
            <circle cx="27" cy="86" r="1.9" className="fill-brand-terracota" />
            <circle cx="27" cy="93" r="1.9" className="fill-brand-terracota" />
          </g>
          <text
            x="56"
            y="53"
            className={cn(
              'fill-brand-areia font-display text-[34px] font-light tracking-tight',
              animatedIntro && 'about-logo-step-1',
            )}
          >
            trem
          </text>
          <text
            x="118"
            y="82"
            className={cn(
              'fill-brand-areia font-display text-[30px] font-light tracking-tight',
              animatedIntro && 'about-logo-step-2',
            )}
          >
            de
          </text>
          <text
            x="56"
            y="95"
            className={cn(
              'fill-brand-areia font-display text-[34px] font-light tracking-tight',
              animatedIntro && 'about-logo-step-3',
            )}
          >
            nó
          </text>
          <text
            x="104"
            y="108"
            className={cn(
              'fill-surface-white font-handwriting text-[15px]',
              animatedIntro && 'about-logo-step-4',
            )}
          >
            feito à mão
          </text>
        </svg>
      </div>
    );
  }

  return (
    <span
      className={cn(
        'brand-logo-hover inline-flex items-center gap-2 select-none',
        className,
      )}
    >
      <svg
        viewBox="0 0 32 44"
        fill="none"
        aria-hidden="true"
        className="leaf-pendulum-group h-8 w-6 shrink-0"
      >
        <circle
          cx="16"
          cy="7"
          r="3.5"
          className="stroke-brand-oliva"
          strokeWidth="2"
        />
        <path
          d="M16 11C9 15 6 23 8 31C9 36 13 39 16 41C19 39 23 36 24 31C26 23 23 15 16 11Z"
          className="fill-brand-terracota"
        />
        <path
          d="M16 15V36"
          className="stroke-brand-areia"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <circle cx="16" cy="20" r="1.6" className="fill-brand-areia" />
        <circle cx="16" cy="26" r="1.6" className="fill-brand-areia" />
        <circle cx="16" cy="32" r="1.6" className="fill-brand-areia" />
      </svg>
      <span className="flex flex-col leading-none">
        <span className="font-display text-2xl font-light tracking-tight lowercase text-brand-cafe">
          trem de nó
        </span>
        <span className="hidden font-handwriting text-[11px] leading-tight text-brand-cafe-muted sm:inline">
          feito à mão
        </span>
      </span>
    </span>
  );
}

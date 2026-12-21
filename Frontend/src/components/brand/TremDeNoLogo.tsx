import React from 'react';
import { cn } from '@/lib/utils';

export interface TremDeNoLogoProps extends React.SVGProps<SVGSVGElement> {
  /** Variação estrutural da marca para cada contexto de uso */
  variant?: 'badge' | 'vertical' | 'horizontal' | 'symbol';
  /** Largura/altura base (aplicada em badge/vertical e opcional em symbol/horizontal) */
  size?: number | string;
  /** Esquema de contraste conforme a cor de fundo */
  tone?: 'on-terracota' | 'on-light';
  /** Balanço pendular contínuo para estados de carregamento (variante symbol) */
  loader?: boolean;
  /** Coreografia institucional executada na página Sobre Nós */
  animatedIntro?: boolean;
}

export function TremDeNoLogo({
  variant = 'badge',
  size = 200,
  tone,
  loader = false,
  animatedIntro = false,
  className,
  ...props
}: TremDeNoLogoProps) {
  const resolvedTone =
    tone ?? (variant === 'badge' || variant === 'vertical' ? 'on-terracota' : 'on-light');

  const isOnTerracota = resolvedTone === 'on-terracota';
  const wordStrokeClass = isOnTerracota ? 'stroke-brand-areia' : 'stroke-brand-cafe';
  const ringStrokeClass = isOnTerracota ? 'stroke-brand-areia' : 'stroke-brand-oliva';
  const leafFillClass = isOnTerracota ? 'fill-brand-folha' : 'fill-brand-terracota';
  const knotFillClass = isOnTerracota ? 'fill-brand-terracota' : 'fill-brand-areia';
  const knotStrokeClass = isOnTerracota ? 'stroke-brand-terracota' : 'stroke-brand-areia';
  const taglineFillClass = isOnTerracota ? 'fill-surface-white' : 'fill-brand-cafe-muted';

  if (variant === 'symbol') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 96"
        fill="none"
        role="img"
        aria-label="símbolo folha trem de nó"
        className={cn(
          'brand-logo-hover h-12 w-8 shrink-0 overflow-visible',
          loader && 'leaf-loader-motion',
          className,
        )}
        {...props}
      >
        <g className={cn(!loader && 'leaf-pendulum-group')}>
          <circle
            cx="32"
            cy="14"
            r="7.5"
            fill="none"
            strokeWidth="3.6"
            className={ringStrokeClass}
          />
          <path
            d="M 32 22 C 12 31, 10 62, 35 84 C 54 67, 52 35, 32 22 Z"
            className={leafFillClass}
          />
          <path
            d="M 32.5 31 L 35.5 74"
            strokeWidth="2.1"
            strokeLinecap="round"
            className={knotStrokeClass}
          />
          <ellipse cx="33.2" cy="40.5" rx="5.2" ry="2.7" className={knotFillClass} />
          <ellipse cx="34.1" cy="52" rx="5.6" ry="2.8" className={knotFillClass} />
          <ellipse cx="34.9" cy="63.5" rx="5.0" ry="2.6" className={knotFillClass} />
        </g>
      </svg>
    );
  }

  if (variant === 'horizontal') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 294 110"
        fill="none"
        role="img"
        aria-label="trem de nó"
        className={cn(
          'brand-logo-hover h-10 w-auto shrink-0 select-none overflow-visible sm:h-11',
          className,
        )}
        {...props}
      >
        {/* Folha pendurada no gancho da única letra 't' */}
        <g className="leaf-pendulum-group">
          <circle
            cx="19"
            cy="56"
            r="6.2"
            fill="none"
            strokeWidth="2.8"
            className={ringStrokeClass}
          />
          <path
            d="M 19 62.5 C 5 69, 4 91, 22 104 C 35 92, 34 71, 19 62.5 Z"
            className={leafFillClass}
          />
          <path
            d="M 19.5 69 L 21.8 96.5"
            strokeWidth="1.5"
            strokeLinecap="round"
            className={knotStrokeClass}
          />
          <ellipse cx="20" cy="75" rx="3.4" ry="1.8" className={knotFillClass} />
          <ellipse cx="20.6" cy="82.5" rx="3.7" ry="1.9" className={knotFillClass} />
          <ellipse cx="21.2" cy="90" rx="3.2" ry="1.7" className={knotFillClass} />
        </g>

        {/* Tipografia vetorial estilo Adelina — traço monolinear esguio */}
        <g
          fill="none"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={wordStrokeClass}
        >
          {/* 't' único com gancho curvo segurando a argola da folha */}
          <path d="M 32 10 L 32 49 C 32 56, 26 60, 21 59" />
          <path d="M 22 30 L 42 30" />

          {/* 'r' */}
          <path d="M 51 64 L 51 39 C 51 31, 57 27, 65 27" />

          {/* 'e' (trem) */}
          <path d="M 73 46 L 98 46 C 98 34, 92 27, 84 27 C 75 27, 70 35, 70 46 C 70 57, 76 64, 85 64 C 91 64, 96 61, 98 56" />

          {/* 'm' cuja perna direita desce formando a haste do 'd' */}
          <path d="M 108 64 L 108 40 C 108 31, 114 27, 121 27 C 128 27, 132 32, 132 40 L 132 64" />
          <path d="M 132 40 C 132 31, 139 27, 146 27 C 153 27, 158 32, 158 40 L 158 84" />

          {/* 'd' compartilhando a haste contínua do 'm' */}
          <path d="M 158 72 C 158 61, 152 55, 144 55 C 135 55, 130 62, 130 72 C 130 82, 136 88, 144 88 C 152 88, 158 82, 158 72" />

          {/* 'e' (de) */}
          <path d="M 171 71 L 195 71 C 195 61, 189 55, 181 55 C 172 55, 167 62, 167 72 C 167 82, 173 88, 182 88 C 188 88, 192 85, 195 80" />

          {/* 'n' (nó) */}
          <path d="M 216 64 L 216 40 C 216 31, 223 27, 231 27 C 239 27, 245 32, 245 40 L 245 64" />

          {/* 'ó' (nó) */}
          <ellipse cx="268" cy="46" rx="13" ry="18" />
          <path d="M 267 22 L 274 12" />
        </g>
      </svg>
    );
  }

  const isBadge = variant === 'badge';

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={isBadge ? '0 0 400 400' : '50 54 306 276'}
      width={size}
      height={isBadge ? size : undefined}
      fill="none"
      role="img"
      aria-label="trem de nó — feito à mão"
      className={cn(
        'brand-logo-hover h-auto select-none overflow-visible',
        className,
      )}
      {...props}
    >
      {/* Círculo terracota (apenas na variação badge/selo) */}
      {isBadge && (
        <circle cx="200" cy="200" r="190" className="fill-brand-terracota" />
      )}

      {/* Folha / pingente pendurada atrás do gancho do único 't' */}
      <g
        className={cn(
          'leaf-pendulum-group',
          animatedIntro && 'logo-leaf-drop',
        )}
      >
        {/* Argola superior */}
        <circle
          cx="90"
          cy="204"
          r="12"
          fill="none"
          strokeWidth="5"
          className={ringStrokeClass}
        />
        {/* Corpo da folha levemente inclinado como no original */}
        <path
          d="M 90 216 C 64 228, 63 274, 98 298 C 127 274, 124 230, 90 216 Z"
          className={leafFillClass}
        />
        {/* Costura central e 3 nós horizontais internos */}
        <path
          d="M 91 228 L 98 283"
          strokeWidth="2.4"
          strokeLinecap="round"
          className={knotStrokeClass}
        />
        <ellipse cx="92.6" cy="240" rx="5.2" ry="2.8" className={knotFillClass} />
        <ellipse cx="94.5" cy="255" rx="5.8" ry="3.0" className={knotFillClass} />
        <ellipse cx="96.3" cy="270" rx="5.0" ry="2.7" className={knotFillClass} />
      </g>

      {/* Tipografia vetorial estilo Adelina: "trem de nó" */}
      <g
        fill="none"
        strokeWidth="5.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={wordStrokeClass}
      >
        {/* Bloco 1: "trem" (haste única do 't' com gancho na argola da folha) */}
        <g className={cn(animatedIntro && 'logo-draw-step-1')}>
          <path d="M 108 68 L 108 186 C 108 200, 99 207, 92 206" />
          <path d="M 94 114 L 122 114" />

          {/* Letra 'r' esguia */}
          <path d="M 134 176 L 134 134 C 134 120, 144 114, 155 114" />

          {/* Letra 'e' (trem) alta e oval */}
          <path d="M 164 144 L 200 144 C 200 125, 191 114, 179 114 C 166 114, 159 127, 159 145 C 159 164, 168 176, 181 176 C 190 176, 196 171, 200 163" />

          {/* Letra 'm' (1º arco + início do 2º arco) */}
          <path d="M 212 176 L 212 136 C 212 120, 222 114, 232 114 C 243 114, 249 122, 249 136 L 249 176" />
        </g>

        {/* Bloco 2: continuação contínua da perna direita do 'm' formando a haste do 'd' + "e" */}
        <g className={cn(animatedIntro && 'logo-draw-step-2')}>
          <path d="M 249 136 C 249 120, 259 114, 270 114 C 281 114, 287 122, 287 136 L 287 232" />

          {/* Bojo do 'd' compartilhando a haste do 'm' */}
          <path d="M 287 206 C 287 188, 278 178, 266 178 C 253 178, 245 190, 245 206 C 245 222, 253 232, 266 232 C 278 232, 287 222, 287 206" />

          {/* Letra 'e' (de) */}
          <path d="M 300 205 L 336 205 C 336 188, 327 178, 315 178 C 302 178, 295 190, 295 206 C 295 222, 304 232, 317 232 C 325 232, 331 228, 335 221" />
        </g>

        {/* Bloco 3: "nó" com acento agudo */}
        <g className={cn(animatedIntro && 'logo-draw-step-3')}>
          <path d="M 156 286 L 156 244 C 156 228, 166 220, 178 220 C 190 220, 197 229, 197 244 L 197 286" />
          <ellipse cx="228" cy="253" rx="19" ry="32" />
          <path d="M 227 210 L 236 196" />
        </g>
      </g>

      {/* Assinatura manuscrita "feito à mão" (Architects Daughter) */}
      <g
        className={cn(
          'font-handwriting text-[25px] tracking-wide',
          taglineFillClass,
          animatedIntro && 'logo-draw-step-4',
        )}
      >
        <text x="258" y="276">feito</text>
        <text x="254" y="302">à mão</text>
      </g>
    </svg>
  );
}

export default TremDeNoLogo;

/** Etiqueta para productos con IVA tasa 0%. */
export function TasaCeroBadge({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-block align-middle ml-1.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 px-1.5 py-px text-[11px] font-semibold leading-tight ${className}`}
    >
      Tasa 0%
    </span>
  );
}

interface EditorialArrowProps {
  dir: 'ne' | 'right' | 'down' | 'left';
}

/**
 * Crisp inline vector arrows preventing iOS Safari from substituting chunky emoji glyphs
 * for Unicode arrow characters (↗, →, ↓, ←).
 */
export function EditorialArrow({ dir }: EditorialArrowProps) {
  const d =
    dir === 'ne'
      ? 'M3.2 8.8L8.8 3.2M4.4 3.2h4.4v4.4'
      : dir === 'right'
      ? 'M2 6h8M6.6 2.8L10 6l-3.4 3.2'
      : dir === 'down'
      ? 'M6 2v8M2.8 6.6L6 10l3.2-3.4'
      : 'M10 6H2M5.4 2.8L2 6l3.4 3.2';

  return (
    <svg
      viewBox="0 0 12 12"
      width="11"
      height="11"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="ed-arrow"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

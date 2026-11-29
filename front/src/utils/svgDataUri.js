/**
 * Преобразует SVG-разметку в data URI для использования в img src.
 * Вынесено в общую утилиту, чтобы не повторять encodeURIComponent
 * в каждом компоненте.
 */
export const svgDataUri = (svg) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

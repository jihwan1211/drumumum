export const coverPosition = (index: number) =>
  `${(index % 3) * 49.5 + 0.5}% ${Math.floor(index / 3) * 49.5 + 0.5}%`;

export const COLORS = {
  primary: '#ffb44d',
  forest: '#092224',
  paper: '#f3f1e7',
  mint: '#dcecdf',
} as const;

export type ColorName = keyof typeof COLORS;

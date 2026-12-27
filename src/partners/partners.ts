import companies from "./companies.json" with { type: "json" };

/** A company that has agreed to appear here. Add one with
 * `node scripts/partners.mjs add <folder> <slug>`. */
export type Partner = {
  slug: string;
  name: string;
  region: string;
  where: string;
  what: string;
  url: string;
  colour: string;
  ink: "light" | "dark";
  /** Pixel size of the logo file. */
  width: number;
  height: number;
};

export const PARTNERS = companies as Partner[];

const FEATURED = [0, 5, 13, 20];

/** Large tiles in a long wall; each needs smaller ones after it to pack. */
export const isFeatured = (index: number, total: number) =>
  total >= 12 && index <= total - 6 && FEATURED.includes(index);

import type { News } from "./moves";

/** The pet, for the others on the page (the shrine's fox kit), while it's there: where its middle is (CSS px from
 *  the page's left; null when it's put away), and to tell it something, as the hub's messages do, from there. */
export const present: { middle?: () => number | null; tell?: (news: News, x: number) => void } = {};

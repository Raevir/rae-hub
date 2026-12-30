/** What the hub's pet can stand on, along its top edge: spread on the element. It rocks under the pet. */
export const PET_FLOOR = { "data-pet-floor": "" };
/** The same for something with controls one is about to use (a message): it never rocks under the pet. */
export const STILL_FLOOR = { "data-pet-floor": "still" };
/** The same for a page's card: it stays where it is, and its top edge lights up where the pet comes down. */
export const LIT_FLOOR = { "data-pet-floor": "lit" };
/** Besides one of those: the card needs seeing to, and the pet comes to point that out, once for every `name`. */
export const urgentFloor = (name: string) => ({ "data-pet-urgent": name });
/** The same for a card with a frame of its own, this thick (px): that much of it lights up. */
export const framedFloor = (frame: number) => ({ ...LIT_FLOOR, "data-pet-frame": frame });

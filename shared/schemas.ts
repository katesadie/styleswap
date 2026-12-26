/** Validation shared by the browser and the server. */
import { z } from 'zod';
import * as c from './catalog.ts';

const hex = z.string().regex(/^#[0-9a-f]{6}$/i).transform((s) => s.toLowerCase());
const text = (max: number) => z.string().trim().min(1).max(max);

export const itemSpec = z.object({
  type: z.enum(c.TYPE_IDS), color: hex, accent: hex, pattern: z.enum(c.PATTERNS), finish: z.enum(c.FINISHES),
  neckline: z.enum(c.NECKLINES), sleeve: z.enum(c.SLEEVES), length: z.enum(c.LENGTHS), fit: z.enum(c.FITS), cut: z.enum(c.CUTS),
  graphic: z.enum(c.GRAPHICS), trim: z.boolean(), platform: z.boolean(),
}).strict();

export const avatar = z.object({
  body: z.enum(c.BODY_IDS), skin: hex, hair: z.enum(c.HAIR_IDS), fringe: z.enum(c.FRINGE_IDS), hairColor: hex, streaks: hex.nullable(),
  eyes: z.enum(c.EYE_IDS), eyeColor: hex, brows: z.enum(c.BROW_IDS), lips: hex, shadow: hex.nullable(),
  lashes: z.boolean(), blush: z.boolean(), freckles: z.boolean(), beautySpot: z.boolean(),
}).strict();

const day = z.iso.date();
export const login = z.object({ username: z.string().trim().toLowerCase().max(40), password: z.string().max(200) });
export const signup = z.object({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,20}$/, 'Use 3 to 20 letters, numbers or underscores.'),
  displayName: text(30), password: z.string().min(8, 'Use at least 8 characters.').max(200),
});
export const newItem = z.object({ name: text(60), description: z.string().trim().max(200).default(''), spec: itemSpec });
export const newOutfit = z.object({ name: text(40), itemIds: z.array(z.uuid()).min(1).max(20), tucked: z.boolean() });
export const friendCode = z.object({ code: z.string().trim().toUpperCase().max(20) });
export const newBorrow = z.object({ itemId: z.uuid(), from: day, until: day, note: z.string().trim().max(140).default('') })
  .refine((b) => b.from <= b.until, 'The return date must be after the start date.');

export interface Item { id: string; ownerId: string; name: string; description: string; spec: c.ItemSpec; wears: number }
export interface Outfit { id: string; name: string; tucked: boolean; items: Item[] }
export interface Person { id: string; username: string; displayName: string; avatar: c.Avatar }
export interface Me extends Person { friendCode: string; isDemo: boolean }
export type BorrowStatus = 'requested' | 'approved' | 'lent' | 'returned' | 'declined' | 'cancelled';
export interface Borrow { id: string; item: Item; owner: Person; borrower: Person; from: string; until: string; note: string; status: BorrowStatus }
export interface Friends { friends: Person[]; incoming: Person[]; outgoing: Person[] }
export interface State { me: Me; items: Item[]; outfits: Outfit[]; borrows: Borrow[]; friends: Friends }

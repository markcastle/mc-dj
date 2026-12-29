import { z } from 'zod';

/**
 * Profile schema v1: the file format that teaches MC-DJ about one controller.
 *
 * Objects are strict, so a misspelt field is reported instead of being ignored.
 * Rules that span several fields (such as "no two controls share an address")
 * cannot be expressed here and live in `contract.ts`.
 */

const channel = z.int().min(0).max(15);
const dataByte = z.int().min(0).max(127);
const identifier = z.string().min(1);

/** `[channel, note or CC number]`. Channels count from zero, as they do in the status byte. */
const address = z.tuple([channel, dataByte]);

const common = {
  id: identifier,
  deck: z.exactOptional(z.enum(['A', 'B'])),
  verified: z.exactOptional(z.boolean()),
};

const button = z.strictObject({
  ...common,
  type: z.literal('button'),
  in: address,
  led: z.exactOptional(z.strictObject({ note: dataByte, on: dataByte, off: dataByte })),
});

const absolute = z.strictObject({ ...common, type: z.literal('absolute'), in: address });

const absolute14 = z.strictObject({
  ...common,
  type: z.literal('absolute14'),
  msb: address,
  lsb: address,
});

const relative = z.strictObject({ ...common, type: z.literal('relative'), in: address });

const jog = z.strictObject({
  ...common,
  type: z.literal('jog'),
  surface: z.enum(['top', 'edge']),
  in: address,
  encoding: z.literal('twosComplement7'),
  touch: z.exactOptional(address),
  ticksPerRev: z.number().positive(),
});

const pad = z.strictObject({
  ...common,
  type: z.literal('pad'),
  index: z.int().min(0),
  in: address,
  modes: z
    .record(identifier, dataByte)
    .refine((modes) => Object.keys(modes).length > 0, 'A pad needs at least one mode'),
});

const isRegExpSource = (source: string): boolean => {
  try {
    new RegExp(source);
    return true;
  } catch {
    return false;
  }
};

const namePattern = identifier.refine(isRegExpSource, 'Not a valid regular expression');

/** The Zod schema behind {@link Profile}. Prefer `parseProfile`, which also checks the contract. */
export const profileSchema = z.strictObject({
  schemaVersion: z.literal(1),
  id: identifier,
  name: identifier,
  match: z.strictObject({ namePattern }),
  shiftChannels: z.exactOptional(z.array(z.strictObject({ from: channel, to: channel }))),
  init: z.exactOptional(z.array(z.tuple([z.int().min(0x80).max(0xef), dataByte, dataByte]))),
  controls: z.array(
    z.discriminatedUnion('type', [button, absolute, absolute14, relative, jog, pad]),
  ),
  bindings: z.record(identifier, identifier),
});

type DeepReadonly<T> = T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T;

/**
 * A controller described as data: what it sends, how to light it, and what each control does.
 *
 * `match.namePattern` is regular expression source, tested against the MIDI device name.
 * `shiftChannels` lists the channel each normal channel moves to while Shift is held.
 * `bindings` maps a control id to an app action id.
 */
export type Profile = DeepReadonly<z.infer<typeof profileSchema>>;

/** Any single control in a {@link Profile}. Switch on `type` to narrow it. */
export type Control = Profile['controls'][number];

/** Picks one control type out of {@link Control}, for example `ControlOf<'jog'>`. */
export type ControlOf<T extends Control['type']> = Extract<Control, { readonly type: T }>;

/** `[channel, number]`, with the channel counted from zero. */
export type ControlAddress = ControlOf<'button'>['in'];

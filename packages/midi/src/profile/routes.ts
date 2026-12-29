import { type AddressType, keyFor } from './address';
import type { Control, ControlAddress, ControlOf, Profile } from './schema';

/** What one incoming address means: which control it belongs to and which part of it. */
export type RouteTarget =
  | { readonly role: 'button'; readonly control: ControlOf<'button'> }
  | { readonly role: 'absolute'; readonly control: ControlOf<'absolute'> }
  | { readonly role: 'msb' | 'lsb'; readonly control: ControlOf<'absolute14'> }
  | { readonly role: 'relative'; readonly control: ControlOf<'relative'> }
  | { readonly role: 'jog' | 'touch'; readonly control: ControlOf<'jog'> }
  | { readonly role: 'pad'; readonly control: ControlOf<'pad'>; readonly mode: string };

/** A target plus whether this address is only used while Shift is held. */
export type Route = RouteTarget & { readonly shift: boolean };

/** One control's claim on one incoming address. */
export interface AddressClaim {
  readonly key: number;
  readonly type: AddressType;
  readonly channel: number;
  readonly number: number;
  readonly route: Route;
}

interface BaseClaim {
  readonly type: AddressType;
  readonly address: ControlAddress;
  readonly target: RouteTarget;
}

const baseClaims = (control: Control): readonly BaseClaim[] => {
  switch (control.type) {
    case 'button':
      return [{ type: 'note', address: control.in, target: { role: 'button', control } }];
    case 'absolute':
      return [
        { type: 'controlChange', address: control.in, target: { role: 'absolute', control } },
      ];
    case 'absolute14':
      return [
        { type: 'controlChange', address: control.msb, target: { role: 'msb', control } },
        { type: 'controlChange', address: control.lsb, target: { role: 'lsb', control } },
      ];
    case 'relative':
      return [
        { type: 'controlChange', address: control.in, target: { role: 'relative', control } },
      ];
    case 'jog': {
      const turn: BaseClaim = {
        type: 'controlChange',
        address: control.in,
        target: { role: 'jog', control },
      };
      return control.touch === undefined
        ? [turn]
        : [turn, { type: 'note', address: control.touch, target: { role: 'touch', control } }];
    }
    case 'pad':
      return Object.entries(control.modes).map(([mode, offset]) => ({
        type: 'note',
        address: [control.in[0], control.in[1] + offset],
        target: { role: 'pad', control, mode },
      }));
  }
};

/**
 * Lists every incoming address a profile uses, including the Shift layer.
 *
 * The contract check and the compiler both read this list, so they can never
 * disagree about which control owns an address.
 */
export const addressClaims = (profile: Profile): readonly AddressClaim[] =>
  profile.controls.flatMap(baseClaims).flatMap(({ type, address: [channel, number], target }) => {
    const claim = (onChannel: number, shift: boolean): AddressClaim => ({
      key: keyFor(type, onChannel, number),
      type,
      channel: onChannel,
      number,
      route: { ...target, shift },
    });
    const shifted = (profile.shiftChannels ?? []).filter(({ from }) => from === channel);
    return [claim(channel, false), ...shifted.map(({ to }) => claim(to, true))];
  });

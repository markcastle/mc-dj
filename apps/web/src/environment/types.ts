/** The parts of `navigator` that environment detection reads. Anything a browser may lack is optional. */
export interface NavigatorLike {
  readonly userAgent: string;
  readonly userAgentData?: {
    readonly brands: readonly { readonly brand: string; readonly version: string }[];
    readonly platform: string;
  };
  readonly requestMIDIAccess?: unknown;
  readonly storage?: { readonly getDirectory?: unknown };
  readonly gpu?: unknown;
  readonly wakeLock?: unknown;
  readonly permissions?: PermissionsLike;
}

/** The parts of `window` that environment detection reads. */
export interface WindowLike {
  readonly isSecureContext: boolean;
  readonly crossOriginIsolated: boolean;
  readonly AudioContext?: { readonly prototype: object } | undefined;
  readonly SharedArrayBuffer?: unknown;
  readonly showDirectoryPicker?: unknown;
}

/** The part of the Permissions API used here. Names are plain strings as browsers differ on them. */
export interface PermissionsLike {
  query(descriptor: { name: string }): Promise<{ readonly state: string }>;
}

/** The browser, as far as environment detection is concerned. */
export interface EnvironmentGlobals {
  readonly navigator: NavigatorLike;
  readonly window: WindowLike;
}

/** The result of looking for one thing MC-DJ relies on. */
export interface EnvironmentCheck {
  readonly id: string;
  readonly label: string;
  readonly available: boolean;
  /** `fail` when something required is missing, `warn` when something optional is. */
  readonly status: 'pass' | 'warn' | 'fail';
  /** One line on why MC-DJ needs it. */
  readonly why: string;
}

/** Everything that can be learnt about the environment without asking the user for anything. */
export interface EnvironmentFacts {
  readonly browser: { readonly name: string; readonly version: string };
  readonly os: string;
  readonly userAgent: string;
  readonly secureContext: EnvironmentCheck;
  readonly crossOriginIsolated: EnvironmentCheck;
  readonly features: readonly EnvironmentCheck[];
}

/** The permissions MC-DJ will ask for. */
export type PermissionId = 'midi' | 'microphone';

/** `unavailable` means the browser would not say, not that access is refused. */
export type PermissionAnswer = 'granted' | 'denied' | 'prompt' | 'unavailable';

export type PermissionAnswers = Readonly<Record<PermissionId, PermissionAnswer>>;

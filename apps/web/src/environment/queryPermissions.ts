import type { PermissionAnswer, PermissionAnswers, PermissionId, PermissionsLike } from './types';

const isKnownState = (state: string): state is Exclude<PermissionAnswer, 'unavailable'> =>
  state === 'granted' || state === 'denied' || state === 'prompt';

const queryPermission = async (
  permissions: PermissionsLike | undefined,
  name: PermissionId,
): Promise<PermissionAnswer> => {
  try {
    const state = (await permissions?.query({ name }))?.state;
    return state !== undefined && isKnownState(state) ? state : 'unavailable';
  } catch {
    // Some browsers reject permission names they do not know. That is an answer, not an error.
    return 'unavailable';
  }
};

/** Asks where each permission stands. It never prompts the user and never rejects. */
export const queryPermissions = async (
  permissions: PermissionsLike | undefined,
): Promise<PermissionAnswers> => {
  const [midi, microphone] = await Promise.all([
    queryPermission(permissions, 'midi'),
    queryPermission(permissions, 'microphone'),
  ]);
  return { midi, microphone };
};

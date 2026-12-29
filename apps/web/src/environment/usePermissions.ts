import { useEffect, useState } from 'react';
import { queryPermissions } from './queryPermissions';
import type { PermissionAnswers, PermissionsLike } from './types';

/** Where each permission stands, or `undefined` until the browser has answered. */
export const usePermissions = (
  permissions: PermissionsLike | undefined,
): PermissionAnswers | undefined => {
  const [answers, setAnswers] = useState<PermissionAnswers>();
  useEffect(() => {
    let isCurrent = true;
    void queryPermissions(permissions).then((next) => {
      if (isCurrent) setAnswers(next);
    });
    return () => {
      isCurrent = false;
    };
  }, [permissions]);
  return answers;
};

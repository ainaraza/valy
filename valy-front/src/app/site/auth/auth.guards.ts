import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from './auth.service';

/** Only a logged in user reaches the route; others go to the login page first. */
export const authGuard: CanActivateFn = async (_, state) => {
  const router = inject(Router);
  const user = await inject(AuthService).ensureLoaded();
  return user ? true : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

/** The login page is pointless once logged in. */
export const guestGuard: CanActivateFn = async () => {
  const router = inject(Router);
  const user = await inject(AuthService).ensureLoaded();
  return user ? router.createUrlTree(['/assistant']) : true;
};

/** Keeps a returnUrl inside the website: no other host, no protocol. */
export function safeReturnUrl(url: string | null | undefined): string {
  return url && url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/\\')
    ? url
    : '/assistant';
}

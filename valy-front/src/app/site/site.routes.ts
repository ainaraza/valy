import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './auth/auth.guards';
import { SiteLayout } from './layout/site-layout';

export const SITE_ROUTES: Routes = [
  {
    path: '',
    component: SiteLayout,
    children: [
      {
        path: '',
        title: 'Valy',
        loadComponent: () => import('./pages/home/home').then((m) => m.Home),
      },
      {
        path: 'assistant',
        title: 'Assistant · Valy',
        canActivate: [authGuard],
        loadComponent: () => import('./pages/assistant/assistant').then((m) => m.Assistant),
      },
      {
        path: 'about',
        title: 'About · Valy',
        loadComponent: () => import('./pages/about/about').then((m) => m.About),
      },
      {
        path: 'login',
        title: 'Log in · Valy',
        canActivate: [guestGuard],
        loadComponent: () => import('./pages/auth/login').then((m) => m.Login),
      },
      {
        path: 'forgot-password',
        title: 'Forgot password · Valy',
        loadComponent: () => import('./pages/auth/forgot-password').then((m) => m.ForgotPassword),
      },
      {
        path: 'reset-password',
        title: 'New password · Valy',
        loadComponent: () => import('./pages/auth/reset-password').then((m) => m.ResetPassword),
      },
      { path: '**', redirectTo: '' },
    ],
  },
];

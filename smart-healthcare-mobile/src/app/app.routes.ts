import { Routes } from '@angular/router';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthSessionService } from './core/auth-session.service';

const authGuard = (expectedRole: 'PATIENT' | 'MEDECIN') => () => {
  const session = inject(AuthSessionService);
  const router = inject(Router);
  const u = session.current;
  if (!u || !u.token) {
    return router.parseUrl('/login');
  }
  if (u.role !== expectedRole) {
    if (u.role === 'MEDECIN') return router.parseUrl('/medecin');
    if (u.role === 'PATIENT') return router.parseUrl('/patient');
    return router.parseUrl('/login');
  }
  return true;
};

export const routes: Routes = [
  { path: '', redirectTo: 'welcome', pathMatch: 'full' },
  {
    path: 'welcome',
    loadComponent: () => import('./pages/onboarding/mobile-onboarding.page').then(m => m.MobileOnboardingPage)
  },
  {
    path: 'login',
    loadComponent: () => import('./pages/auth/mobile-auth.page').then(m => m.MobileAuthPage)
  },
  {
    path: 'verify',
    loadComponent: () => import('./pages/verify/mobile-verify.page').then(m => m.MobileVerifyPage)
  },
  {
    path: 'patient',
    canActivate: [authGuard('PATIENT')],
    loadComponent: () => import('./pages/patient/patient-shell.page').then(m => m.PatientShellPage)
  },
  {
    path: 'medecin',
    canActivate: [authGuard('MEDECIN')],
    loadComponent: () => import('./pages/medecin/medecin-shell.page').then(m => m.MedecinShellPage)
  },
  { path: '**', redirectTo: 'welcome' }
];

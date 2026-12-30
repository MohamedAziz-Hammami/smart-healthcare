import { Routes } from '@angular/router';
import { LandingComponent } from './landing/landing.component';
import { LoginComponent } from './login/login.component';
import { authGuard } from './guards/auth.guard';
import { roleGuard } from './guards/role.guard';

export const routes: Routes = [
  { path: '',        component: LandingComponent, pathMatch: 'full' },
  { path: 'login',   component: LoginComponent },
  {
    path: 'fonctionnalites',
    loadComponent: () => import('./info/platform-info.component').then(m => m.PlatformInfoComponent),
    data: { topic: 'fonctionnalites' }
  },
  {
    path: 'portails',
    loadComponent: () => import('./info/platform-info.component').then(m => m.PlatformInfoComponent),
    data: { topic: 'portails' }
  },
  {
    path: 'architecture-ia',
    loadComponent: () => import('./info/platform-info.component').then(m => m.PlatformInfoComponent),
    data: { topic: 'architecture-ia' }
  },
  {
    path: 'verify',
    loadComponent: () => import('./verify/verify-portal.component').then(m => m.VerifyPortalComponent)
  },
  {
    path: 'patient',
    loadComponent: () => import('./patient/patient-dashboard/patient-dashboard').then(m => m.PatientDashboardComponent),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['PATIENT'] }
  },
  {
    path: 'medecin',
    loadComponent: () => import('./medecin/medecin-dashboard/medecin-dashboard').then(m => m.MedecinDashboardComponent),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['MEDECIN'] }
  },
  {
    path: 'admin',
    loadComponent: () => import('./admin/admin-dashboard/admin-dashboard').then(m => m.AdminDashboardComponent),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['ADMIN'] }
  },
  { path: '**', redirectTo: '' }
];

import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

export interface MobileUserSession {
  userId: string;
  nom: string;
  email: string;
  telephone?: string;
  role: 'PATIENT' | 'MEDECIN' | 'ADMIN' | string;
  token: string;
  statut?: string;
  dateNaissance?: string;
  sexe?: string;
  adresse?: string;
  groupeSanguin?: string;
  specialite?: string;
  anneesExperience?: number | string;
  adresseCabinet?: string;
  signatureData?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthSessionService {
  readonly user$ = new BehaviorSubject<MobileUserSession | null>(this.readStoredUser());

  constructor(private router: Router) {}

  private readStoredUser(): MobileUserSession | null {
    if (typeof localStorage === 'undefined') return null;
    try {
      const raw = localStorage.getItem('user');
      if (!raw) return null;
      const u = JSON.parse(raw);
      const id = u.userId || u.id || u._id || '';
      if (!id) return null;
      return { ...u, userId: id };
    } catch {
      return null;
    }
  }

  get current(): MobileUserSession | null {
    return this.user$.value || this.readStoredUser();
  }

  setSession(user: any): void {
    const cleanNom = (user.nom || '').replace(/^Dr\.\s*/i, '').trim();
    const session: MobileUserSession = {
      userId: user.userId || user.id || user._id || '',
      nom: user.role === 'MEDECIN' ? cleanNom : (user.nom || ''),
      email: user.email || '',
      telephone: user.telephone || '',
      role: (user.role || '').toUpperCase(),
      token: user.token || '',
      statut: user.statut || 'ACTIF',
      dateNaissance: user.dateNaissance || '',
      sexe: user.sexe || '',
      adresse: user.adresse || '',
      groupeSanguin: user.groupeSanguin || '',
      specialite: user.specialite || '',
      anneesExperience: user.anneesExperience || '',
      adresseCabinet: user.adresseCabinet || ''
    };
    localStorage.setItem('user', JSON.stringify(session));
    if (session.token) localStorage.setItem('token', session.token);
    this.user$.next(session);
  }

  updateStoredFields(partial: Partial<MobileUserSession>): void {
    const curr = this.current;
    if (!curr) return;
    const next = { ...curr, ...partial };
    localStorage.setItem('user', JSON.stringify(next));
    this.user$.next(next);
  }

  logout(): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('user');
      localStorage.removeItem('token');
    }
    this.user$.next(null);
    this.router.navigate(['/login']);
  }

  stripEmojis(value: string): string {
    if (!value) return '';
    return value
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }
}

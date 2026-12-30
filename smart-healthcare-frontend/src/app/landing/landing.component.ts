import { Component, Inject, OnDestroy, OnInit, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { IconComponent } from '../shared/components/icon/icon.component';
import { MedicalIllustrationComponent } from '../shared/components/medical-illustration/medical-illustration.component';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [CommonModule, RouterModule, IconComponent, MedicalIllustrationComponent],
  templateUrl: './landing.component.html',
  styleUrls: ['./landing.component.css']
})
export class LandingComponent implements OnInit, OnDestroy {
  isLoggedIn = false;
  dashboardRoute = '/login';
  userName = '';
  mobileMenuOpen = false;
  activeTelemetryIdx = 0;
  private telemetryTimer: any;

  readonly liveTelemetry = [
    { title: 'Moteur IA actif', sub: '132 symptômes analysés en temps réel' },
    { title: 'Ordonnances HMAC-SHA256', sub: 'QR & signature praticien vérifiables 1-clic' },
    { title: 'Téléconsultation WebRTC', sub: 'Appels vidéo HD & dossiers livrés inter-confrères' },
    { title: 'Hybride Local + Atlas', sub: 'Synchronisation clinique continue Web & Mobile' }
  ];

  readonly tickerItems = [
    'Pré-diagnostic IA (41 pathologies)',
    'Imagerie Médicale & Scanners',
    'Signature Manuscrite Praticien',
    'Ordonnances Scellées HMAC-SHA256',
    'Livraison Dossiers Inter-Confrères',
    'Téléconsultation WebRTC Temps Réel',
    'Pilulier Interactif & Rappels E-mail',
    'Passeport Santé Biométrique SH-ID'
  ];

  readonly features = [
    {
      icon: 'brain-circuit',
      tone: 'primary',
      title: 'Pré-diagnostic IA en français',
      description: 'Analyse conversationnelle des symptômes avec calcul de confiance, questions de clarification et orientation vers la spécialité adaptée.'
    },
    {
      icon: 'calendar-check',
      tone: 'teal',
      title: 'Rendez-vous & disponibilités',
      description: 'Recherche de médecins par spécialité, créneaux horaires en temps réel et suivi immédiat des confirmations.'
    },
    {
      icon: 'file-text',
      tone: 'primary',
      title: 'Ordonnances & dossiers sécurisés',
      description: 'Centralisation du dossier médical, antécédents, allergies et exportation instantanée des ordonnances en format PDF.'
    },
    {
      icon: 'shield-check',
      tone: 'teal',
      title: 'Validation & supervision médicale',
      description: 'Contrôle des justificatifs professionnels des praticiens et pilotage complet de l’activité clinique par l’administration.'
    }
  ];

  readonly portals = [
    {
      icon: 'heart-pulse',
      role: 'Espace Patient',
      subtitle: 'Suivi personnel et prise de rendez-vous',
      points: [
        'Assistant IA de pré-diagnostic interactif',
        'Prise de rendez-vous avec créneaux en direct',
        'Accès aux ordonnances PDF et historique complet'
      ],
      cta: 'Accéder en tant que patient',
      tab: 'signup'
    },
    {
      icon: 'stethoscope',
      role: 'Espace Médecin',
      subtitle: 'Consultations, planning et aide à la prescription',
      points: [
        'Validation des demandes de rendez-vous',
        'Dossiers médicaux et suggestions de prescription IA',
        'Gestion du planning hebdomadaire et indisponibilités'
      ],
      cta: 'Rejoindre en tant que médecin',
      tab: 'signup'
    },
    {
      icon: 'layout-dashboard',
      role: 'Administration',
      subtitle: 'Gouvernance clinique et statistiques',
      points: [
        'Vérification et validation des comptes médecins',
        'Gestion des spécialités et supervision des rendez-vous',
        'Tableaux de bord analytiques et rapports d’activité'
      ],
      cta: 'Connexion administrateur',
      tab: 'login'
    }
  ];

  constructor(
    @Inject(PLATFORM_ID) private platformId: object,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.telemetryTimer = setInterval(() => {
      this.activeTelemetryIdx = (this.activeTelemetryIdx + 1) % this.liveTelemetry.length;
      this.cdr.detectChanges();
    }, 3400);
    try {
      const token = localStorage.getItem('token');
      const rawUser = localStorage.getItem('user');
      if (rawUser) {
        const user = JSON.parse(rawUser);
        const role = (user?.role || '').toUpperCase();
        if (token || user?.token) {
          this.isLoggedIn = true;
          this.userName = user?.nom || '';
          if (role === 'ADMIN') this.dashboardRoute = '/admin';
          else if (role === 'MEDECIN') this.dashboardRoute = '/medecin';
          else this.dashboardRoute = '/patient';
        }
      }
    } catch {
      this.isLoggedIn = false;
    }
  }

  ngOnDestroy(): void {
    if (this.telemetryTimer) clearInterval(this.telemetryTimer);
  }

  goToAuth(tab: 'login' | 'signup' = 'login'): void {
    this.mobileMenuOpen = false;
    this.router.navigate(['/login'], tab === 'signup' ? { queryParams: { tab: 'signup' } } : undefined);
  }

  goToDashboard(): void {
    this.router.navigate([this.dashboardRoute]);
  }
}

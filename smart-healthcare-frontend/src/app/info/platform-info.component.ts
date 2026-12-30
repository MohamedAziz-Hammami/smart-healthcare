import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Subscription } from 'rxjs';
import { IconComponent } from '../shared/components/icon/icon.component';

export type InfoTopic = 'fonctionnalites' | 'portails' | 'architecture-ia';

@Component({
  selector: 'app-platform-info',
  standalone: true,
  imports: [CommonModule, RouterModule, IconComponent],
  templateUrl: './platform-info.component.html',
  styleUrls: ['./platform-info.component.css']
})
export class PlatformInfoComponent implements OnInit, OnDestroy {
  topic: InfoTopic = 'fonctionnalites';
  mobileMenuOpen = false;
  isLoggedIn = false;
  dashboardRoute = '/login';
  activeFeatureFilter: 'all' | 'ai' | 'clinical' | 'collab' = 'all';

  private sub?: Subscription;

  readonly featureModules = [
    {
      category: 'ai',
      icon: 'brain-circuit',
      badge: 'IA & Triage',
      title: 'Pré-diagnostic IA & Carte Corporelle',
      summary: 'Analyse conversationnelle en français basée sur 132 symptômes et 41 pathologies, avec score de confiance et niveau d\'urgence.',
      highlights: [
        'Sélection anatomique interactive (Face / Dos)',
        'Questions de clarification et détection de signaux d\'alerte',
        'Note clinique structurée SOAP générée en 1 clic pour le médecin'
      ]
    },
    {
      category: 'clinical',
      icon: 'folder-heart',
      badge: 'Dossier Clinique',
      title: 'Dossier Médical, Allergies & Imagerie Scanners',
      summary: 'Centralisation sécurisée du groupe sanguin, allergies, antécédents, traitements et clichés d\'imagerie (Scanner, IRM, Radio, PDF).',
      highlights: [
        'Édition médicale tracée par le praticien traitant',
        'Galerie imagerie médicale avec visionneuse Lightbox',
        'Alertes automatiques de contre-indication médicamenteuse'
      ]
    },
    {
      category: 'clinical',
      icon: 'pill',
      badge: 'Ordonnances',
      title: 'Ordonnances Numériques QR, Signature & Pilulier',
      summary: 'Ordonnances scellées HMAC-SHA256 avec signature manuscrite du médecin, vérification pharmacie anti-réutilisation et rappels patients.',
      highlights: [
        'Signature tracée ou importée dans le profil médecin',
        'Conversion automatique en timeline Matin / Midi / Soir / Nuit',
        'Renouvellement de traitement en 1 clic et alertes e-mail'
      ]
    },
    {
      category: 'collab',
      icon: 'share-2',
      badge: 'Collaboration',
      title: 'Livraison de Dossiers entre Confrères',
      summary: 'Transmission chiffrée d\'un dossier complet (notes cliniques, scanners, allergies et cachet du médecin) vers un confrère spécialiste.',
      highlights: [
        'Niveaux d\'urgence Standard, Prioritaire et Urgent',
        'Onglets Dossiers Reçus / Envoyés avec notifications temps réel',
        'Ouverture directe d\'une messagerie inter-médecins'
      ]
    },
    {
      category: 'collab',
      icon: 'video',
      badge: 'Télémédecine',
      title: 'Téléconsultation Vidéo WebRTC & Messagerie Temps Réel',
      summary: 'Appels audio/vidéo HD peer-to-peer avec signalisation STOMP WebSocket, partage de bilans PDF/images et modération intégrée.',
      highlights: [
        'Bannière d\'appel entrant en direct sur Web et Mobile',
        'Messagerie chiffrée Patient ↔ Médecin et Confrère ↔ Confrère',
        'Historique d\'appels structuré directement dans le fil'
      ]
    },
    {
      category: 'clinical',
      icon: 'shield-check',
      badge: 'Identité Urgence',
      title: 'Passeport Santé Biométrique QR (SH-ID)',
      summary: 'Carte vitale numérique d\'urgence accessible hors-connexion en salle d\'accueil ou SAMU selon les consentements choisis par le patient.',
      highlights: [
        'Contrôle granulaire : groupe sanguin, allergies, contact ICE',
        'Bouton d\'appel d\'urgence 1-tap pour le proche désigné',
        'Rotation instantanée ou suspension du QR code à tout moment'
      ]
    }
  ];

  readonly portalDetails = [
    {
      role: 'Portail Patient',
      tagline: 'Autonomie, suivi thérapeutique & pré-orientation intelligente',
      icon: 'heart-pulse',
      tone: 'blue',
      ctaLabel: 'Ouvrir l\'Espace Patient',
      ctaTab: 'signup' as const,
      workflows: [
        'Pré-bilan IA via Carte Corporelle ou saisie libre avant consultation',
        'Prise de RDV en ligne selon les créneaux temps réel des médecins',
        'Pilulier interactif quotidien avec série d\'observance & rappels e-mail',
        'Accès à ses ordonnances QR, scanners médicaux et Passeport Santé SH-ID'
      ],
      metrics: [
        { label: 'Symptômes couverts', value: '132' },
        { label: 'Vérification pharmacie', value: 'Instantanée' }
      ]
    },
    {
      role: 'Portail Médecin',
      tagline: 'Pilotage clinique complet, prescriptions signées & avis confraternels',
      icon: 'stethoscope',
      tone: 'teal',
      ctaLabel: 'Rejoindre en tant que Médecin',
      ctaTab: 'signup' as const,
      workflows: [
        'Tableau de bord analytique (courbes mensuelles, répartition, charge)',
        'Dossiers Patients éditables avec galerie d\'imagerie (Scanner, IRM, Radio)',
        'Génération de Notes SOAP par IA & signature manuscrite automatique',
        'Livraison de dossiers à un confrère & téléconsultation vidéo WebRTC'
      ],
      metrics: [
        { label: 'Notes cliniques', value: 'SOAP 1-clic' },
        { label: 'Transfert confrères', value: 'Temps réel' }
      ]
    },
    {
      role: 'Portail Administration',
      tagline: 'Gouvernance médicale, contrôle IA des diplômes & supervision',
      icon: 'layout-dashboard',
      tone: 'slate',
      ctaLabel: 'Accès Administrateur',
      ctaTab: 'login' as const,
      workflows: [
        'Vérification assistée par IA des diplômes lors de l\'inscription médecin',
        'Activation / suspension des praticiens et gestion des spécialités',
        'Configuration globale des règles de RDV, absences et créneaux',
        'Modération des signalements messagerie et audit des statistiques globales'
      ],
      metrics: [
        { label: 'Validation diplôme', value: 'IA + Admin' },
        { label: 'Contrôle d\'accès', value: 'RBAC JWT' }
      ]
    }
  ];

  readonly architectureLayers = [
    {
      layer: '01 · Interfaces Multi-Plateformes',
      icon: 'monitor',
      stack: 'Angular 19 · Capacitor 7 · Android APK',
      detail: 'Application Web responsive pour l\'exercice au cabinet et application mobile Android native synchronisée pour le suivi en mobilité.'
    },
    {
      layer: '02 · Cœur API & Temps Réel',
      icon: 'zap',
      stack: 'Spring Boot 3 · Spring Security JWT · WebSocket STOMP',
      detail: 'API REST sécurisée par rôle (PATIENT, MEDECIN, ADMIN), signalisation WebRTC et diffusion temps réel des messages, rappels et dossiers livrés.'
    },
    {
      layer: '03 · Moteur IA & Vision Clinique',
      icon: 'brain-circuit',
      stack: 'Python Flask · Random Forest · OCR & Vérification Diplômes',
      detail: 'Modèle entraîné sur 41 pathologies et 132 symptômes, génération de synthèses SOAP, contrôle d\'interactions médicamenteuses et audit des diplômes.'
    },
    {
      layer: '04 · Persistance Hybride & Cryptographie',
      icon: 'lock',
      stack: 'MongoDB Local ↔ MongoDB Atlas · HMAC-SHA256 · BCrypt',
      detail: 'Réplication bidirectionnelle continue entre serveur local et Cloud Atlas, scellement cryptographique anti-falsification des QR codes.'
    }
  ];

  readonly securityControls = [
    { title: 'Signature HMAC-SHA256', desc: 'Chaque ordonnance et passeport santé possède une empreinte cryptographique vérifiable publiquement sans connexion sur /verify.' },
    { title: 'Vérification IA des Praticiens', desc: 'Tout nouveau médecin téléverse son diplôme : notre modèle IA analyse l\'authenticité avant approbation finale par l\'administrateur.' },
    { title: 'Séparation stricte RBAC', desc: 'Jetons JWT signés avec contrôle granulaire des routes Spring Security pour Patient, Médecin et Administrateur.' },
    { title: 'WebRTC & Médias Chiffrés', desc: 'Flux vidéo peer-to-peer et stockage dédié sécurisé pour les bilans PDF, clichés médicaux et justificatifs.' }
  ];

  constructor(
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.sub = this.route.data.subscribe(data => {
      const t = data['topic'] as InfoTopic;
      if (t === 'fonctionnalites' || t === 'portails' || t === 'architecture-ia') {
        this.topic = t;
      }
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });

    if (typeof localStorage !== 'undefined') {
      try {
        const rawUser = localStorage.getItem('user');
        const token = localStorage.getItem('token');
        if (rawUser && (token || JSON.parse(rawUser)?.token)) {
          this.isLoggedIn = true;
          const role = (JSON.parse(rawUser)?.role || '').toUpperCase();
          this.dashboardRoute = role === 'ADMIN' ? '/admin' : role === 'MEDECIN' ? '/medecin' : '/patient';
        }
      } catch {}
    }
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  get filteredFeatures() {
    if (this.activeFeatureFilter === 'all') return this.featureModules;
    return this.featureModules.filter(f => f.category === this.activeFeatureFilter);
  }

  goToAuth(tab: 'login' | 'signup' = 'login'): void {
    this.mobileMenuOpen = false;
    this.router.navigate(['/login'], tab === 'signup' ? { queryParams: { tab: 'signup' } } : undefined);
  }

  goToDashboard(): void {
    this.router.navigate([this.dashboardRoute]);
  }
}

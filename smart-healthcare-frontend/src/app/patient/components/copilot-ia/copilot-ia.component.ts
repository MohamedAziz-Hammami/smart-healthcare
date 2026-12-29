import { Component, OnInit, Output, EventEmitter, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { IconComponent } from '../../../shared/components/icon/icon.component';

export interface BodyRegionSymptom {
  id: string;
  label: string;
  weight?: number;
}

export interface BodyRegion {
  id: string;
  label: string;
  subtitle: string;
  icon: string;
  symptoms: BodyRegionSymptom[];
}

export interface CopilotCandidate {
  disease: string;
  diseaseFr: string;
  confidence: number;
  specialist: string;
  urgency: string;
  description?: string;
}

export interface FeatureContribution {
  symptom: string;
  label: string;
  severity: string;
  clinicalWeight: number;
  impactPercent: number;
}

export interface CopilotTriage {
  level: 'EMERGENCY' | 'PRIORITY_24H' | 'ROUTINE';
  label: string;
  badge: string;
  action: string;
  reasons: string[];
}

export interface CopilotResult {
  disease: string;
  diseaseFr: string;
  disease_description?: string;
  confidence: number;
  specialist: string;
  duration: string;
  triage: CopilotTriage;
  likely_candidates: CopilotCandidate[];
  feature_contributions: FeatureContribution[];
  precautions: string[];
  symptoms_received: string[];
  suggested_medications?: any[];
}

export interface RegionCallout {
  id: string;
  code: string;
  shortLabel: string;
  x: number;
  y: number;
  lx: number;
  ly: number;
  side: 'left' | 'right';
}

export interface ClinicalPreset {
  id: string;
  label: string;
  regionId: string;
  view: 'front' | 'back';
  duration: string;
  symptoms: Array<{ id: string; severity: 'mild' | 'moderate' | 'severe' }>;
  redFlags?: Partial<CopilotIaComponent['redFlags']>;
}

@Component({
  selector: 'app-copilot-ia',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  templateUrl: './copilot-ia.component.html',
  styleUrls: ['./copilot-ia.component.css']
})
export class CopilotIaComponent implements OnInit {
  @Output() navigateToRdv = new EventEmitter<any>();
  @Output() openChatbot = new EventEmitter<void>();

  bodyView: 'front' | 'back' = 'front';
  activeRegionId: string = 'chest';
  hoveredRegionId: string | null = null;
  anatomyLayer: 'complete' | 'organs' | 'surface' = 'complete';
  scannerActive: boolean = true;
  symptomSearch: string = '';

  regions: BodyRegion[] = [];
  selectedSymptoms: string[] = [];
  severityMap: Record<string, 'mild' | 'moderate' | 'severe'> = {};
  duration: string = '2-3 jours';

  redFlags = {
    chestPainRadiation: false,
    severeDyspnea: false,
    neuroDeficit: false,
    uncontrolledBleeding: false,
    persistentHighFever: false
  };

  analyzing: boolean = false;
  errorMsg: string = '';
  result: CopilotResult | null = null;

  doctors: any[] = [];
  recommendedDoctors: any[] = [];
  doctorsLoading: boolean = false;

  readonly durations = ['< 24h', '2-3 jours', '1 semaine', '> 1 semaine'];

  readonly quickPresets: ClinicalPreset[] = [
    {
      id: 'cardiac',
      label: 'Douleur thoracique',
      regionId: 'chest',
      view: 'front',
      duration: '< 24h',
      symptoms: [
        { id: 'chest_pain', severity: 'severe' },
        { id: 'breathlessness', severity: 'severe' },
        { id: 'sweating', severity: 'moderate' }
      ],
      redFlags: { chestPainRadiation: true }
    },
    {
      id: 'resp',
      label: 'Syndrome grippal',
      regionId: 'ent',
      view: 'front',
      duration: '2-3 jours',
      symptoms: [
        { id: 'high_fever', severity: 'moderate' },
        { id: 'cough', severity: 'moderate' },
        { id: 'headache', severity: 'mild' },
        { id: 'runny_nose', severity: 'mild' }
      ]
    },
    {
      id: 'digestive',
      label: 'Troubles digestifs',
      regionId: 'abdomen',
      view: 'front',
      duration: '2-3 jours',
      symptoms: [
        { id: 'abdominal_pain', severity: 'moderate' },
        { id: 'nausea', severity: 'moderate' },
        { id: 'acidity', severity: 'mild' }
      ]
    },
    {
      id: 'lumbar',
      label: 'Douleur dorsale',
      regionId: 'musculoskeletal',
      view: 'back',
      duration: '1 semaine',
      symptoms: [
        { id: 'back_pain', severity: 'moderate' },
        { id: 'neck_pain', severity: 'mild' },
        { id: 'movement_stiffness', severity: 'moderate' }
      ]
    }
  ];

  private readonly regionIcons: Record<string, string> = {
    head: 'brain-circuit',
    ent: 'eye',
    chest: 'heart-pulse',
    abdomen: 'activity',
    urinary: 'droplet',
    musculoskeletal: 'sliders',
    skin: 'layers',
    general: 'thermometer'
  };

  private readonly fallbackRegions: BodyRegion[] = [
    {
      id: 'head',
      label: 'Tête & Neurologie',
      subtitle: 'Céphalées, vertiges, vision, vigilance',
      icon: 'brain-circuit',
      symptoms: [
        { id: 'headache', label: 'Maux de tête / céphalées', weight: 3 },
        { id: 'dizziness', label: 'Vertiges / étourdissements', weight: 4 },
        { id: 'blurred_and_distorted_vision', label: 'Vision floue ou déformée', weight: 5 },
        { id: 'slurred_speech', label: 'Élocution difficile', weight: 4 },
        { id: 'weakness_of_one_body_side', label: 'Faiblesse d\'un côté du corps', weight: 4 },
        { id: 'altered_sensorium', label: 'Confusion / trouble de la vigilance', weight: 2 }
      ]
    },
    {
      id: 'ent',
      label: 'Yeux, Nez & Gorge (ORL)',
      subtitle: 'Sinus, rhinite, gorge, yeux',
      icon: 'eye',
      symptoms: [
        { id: 'throat_irritation', label: 'Mal de gorge / irritation', weight: 4 },
        { id: 'runny_nose', label: 'Écoulement nasal', weight: 5 },
        { id: 'congestion', label: 'Nez bouché / congestion', weight: 5 },
        { id: 'continuous_sneezing', label: 'Éternuements continus', weight: 4 },
        { id: 'sinus_pressure', label: 'Pression des sinus', weight: 4 },
        { id: 'loss_of_smell', label: 'Perte de l\'odorat', weight: 3 }
      ]
    },
    {
      id: 'chest',
      label: 'Thorax, Cœur & Poumons',
      subtitle: 'Respiration, toux, palpitations, douleur thoracique',
      icon: 'heart-pulse',
      symptoms: [
        { id: 'chest_pain', label: 'Douleur ou oppression thoracique', weight: 7 },
        { id: 'breathlessness', label: 'Essoufflement / dyspnée', weight: 4 },
        { id: 'cough', label: 'Toux', weight: 4 },
        { id: 'phlegm', label: 'Toux grasse / expectorations', weight: 5 },
        { id: 'palpitations', label: 'Palpitations cardiaques', weight: 4 },
        { id: 'fast_heart_rate', label: 'Rythme cardiaque rapide', weight: 5 }
      ]
    },
    {
      id: 'abdomen',
      label: 'Abdomen & Digestion',
      subtitle: 'Estomac, transit, foie, nausées',
      icon: 'activity',
      symptoms: [
        { id: 'abdominal_pain', label: 'Douleur abdominale', weight: 4 },
        { id: 'stomach_pain', label: 'Douleur à l\'estomac', weight: 5 },
        { id: 'acidity', label: 'Acidité / brûlures gastriques', weight: 3 },
        { id: 'nausea', label: 'Nausées', weight: 5 },
        { id: 'vomiting', label: 'Vomissements', weight: 5 },
        { id: 'diarrhoea', label: 'Diarrhée', weight: 6 }
      ]
    },
    {
      id: 'urinary',
      label: 'Pelvis & Voies Urinaires',
      subtitle: 'Miction, rein, cycle',
      icon: 'droplet',
      symptoms: [
        { id: 'burning_micturition', label: 'Brûlures en urinant', weight: 6 },
        { id: 'continuous_feel_of_urine', label: 'Envie fréquente d\'uriner', weight: 6 },
        { id: 'dark_urine', label: 'Urines foncées', weight: 4 },
        { id: 'polyuria', label: 'Urines abondantes et fréquentes', weight: 4 }
      ]
    },
    {
      id: 'musculoskeletal',
      label: 'Dos, Muscles & Articulations',
      subtitle: 'Nuque, dos, genoux, mobilité',
      icon: 'sliders',
      symptoms: [
        { id: 'back_pain', label: 'Douleur dorsale / lombaire', weight: 3 },
        { id: 'neck_pain', label: 'Douleur cervicale / nuque', weight: 5 },
        { id: 'joint_pain', label: 'Douleurs articulaires', weight: 3 },
        { id: 'knee_pain', label: 'Douleur au genou', weight: 3 },
        { id: 'muscle_pain', label: 'Douleurs musculaires / courbatures', weight: 2 },
        { id: 'swelling_joints', label: 'Articulations gonflées', weight: 5 }
      ]
    },
    {
      id: 'skin',
      label: 'Peau & Phanères',
      subtitle: 'Éruptions, démangeaisons, ongles',
      icon: 'layers',
      symptoms: [
        { id: 'skin_rash', label: 'Éruption cutanée / plaques', weight: 3 },
        { id: 'itching', label: 'Démangeaisons cutanées', weight: 1 },
        { id: 'red_spots_over_body', label: 'Taches rouges diffuses', weight: 3 },
        { id: 'yellowish_skin', label: 'Teint ou peau jaunâtre', weight: 3 }
      ]
    },
    {
      id: 'general',
      label: 'État Général & Métabolisme',
      subtitle: 'Fièvre, fatigue, poids, métabolisme',
      icon: 'thermometer',
      symptoms: [
        { id: 'high_fever', label: 'Fièvre élevée (> 38.5°C)', weight: 7 },
        { id: 'mild_fever', label: 'Fièvre légère (fébricule)', weight: 5 },
        { id: 'chills', label: 'Frissons', weight: 3 },
        { id: 'sweating', label: 'Transpiration excessive', weight: 3 },
        { id: 'fatigue', label: 'Fatigue intense', weight: 4 },
        { id: 'weight_loss', label: 'Perte de poids inexpliquée', weight: 3 }
      ]
    }
  ];

  constructor(private http: HttpClient, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.regions = this.fallbackRegions;
    this.loadBodyMapSymptoms();
    this.loadDoctors();
  }

  loadBodyMapSymptoms(): void {
    this.http.get<any>(`${environment.aiUrl}/body-map-symptoms`).subscribe({
      next: (res) => this.applyBodyMapPayload(res),
      error: () => {
        this.http.get<any>(`${environment.apiUrl}/api/ai/body-map-symptoms`).subscribe({
          next: (res) => this.applyBodyMapPayload(res),
          error: () => {}
        });
      }
    });
  }

  private applyBodyMapPayload(res: any): void {
    if (res?.regions?.length) {
      this.regions = res.regions.map((r: any) => ({
        ...r,
        icon: this.regionIcons[r.id] || 'activity'
      }));
      this.cdr.detectChanges();
    }
  }

  loadDoctors(): void {
    this.doctorsLoading = true;
    this.http.get<any[]>(`${environment.apiUrl}/api/medecins`).subscribe({
      next: (list) => {
        this.doctors = (list || []).filter(d => (d.statut || '').toUpperCase() === 'ACTIF');
        this.doctorsLoading = false;
        if (this.result) {
          this.matchRecommendedDoctors(this.result.specialist);
        }
        this.cdr.detectChanges();
      },
      error: () => {
        this.doctorsLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  private readonly frontCallouts: Record<string, RegionCallout> = {
    head: { id: 'head', code: 'NEURO', shortLabel: 'CERVEAU & TÊTE', x: 190, y: 48, lx: 268, ly: 38, side: 'right' },
    ent: { id: 'ent', code: 'ORL', shortLabel: 'VOIES ORL', x: 190, y: 92, lx: 112, ly: 76, side: 'left' },
    chest: { id: 'chest', code: 'CARDIO', shortLabel: 'THORAX & CŒUR', x: 201, y: 171, lx: 268, ly: 138, side: 'right' },
    abdomen: { id: 'abdomen', code: 'DIGESTIF', shortLabel: 'ABDOMEN', x: 190, y: 238, lx: 112, ly: 232, side: 'left' },
    urinary: { id: 'urinary', code: 'URO', shortLabel: 'PELVIS & VESSIE', x: 190, y: 296, lx: 268, ly: 296, side: 'right' },
    musculoskeletal: { id: 'musculoskeletal', code: 'OSTÉO', shortLabel: 'ARTICULATIONS', x: 220, y: 412, lx: 268, ly: 400, side: 'right' },
    skin: { id: 'skin', code: 'DERM', shortLabel: 'PEAU & MEMBRES', x: 283, y: 256, lx: 268, ly: 206, side: 'right' },
    general: { id: 'general', code: 'SYST', shortLabel: 'ÉTAT GÉNÉRAL', x: 190, y: 148, lx: 112, ly: 148, side: 'left' }
  };

  private readonly backCallouts: Record<string, RegionCallout> = {
    head: { id: 'head', code: 'OCCIP', shortLabel: 'OCCIPUT', x: 190, y: 54, lx: 268, ly: 38, side: 'right' },
    musculoskeletal: { id: 'musculoskeletal', code: 'RACHIS', shortLabel: 'RACHIS & DOS', x: 190, y: 192, lx: 268, ly: 162, side: 'right' },
    urinary: { id: 'urinary', code: 'RÉNAL', shortLabel: 'ZONES RÉNALES', x: 168, y: 234, lx: 112, ly: 232, side: 'left' },
    skin: { id: 'skin', code: 'DERM', shortLabel: 'PEAU & MEMBRES', x: 97, y: 256, lx: 112, ly: 206, side: 'left' },
    general: { id: 'general', code: 'SYST', shortLabel: 'ÉTAT GÉNÉRAL', x: 190, y: 148, lx: 112, ly: 148, side: 'left' }
  };

  get activeRegion(): BodyRegion {
    return this.regions.find(r => r.id === this.activeRegionId) || this.regions[0];
  }

  get focusedRegion(): BodyRegion {
    const id = this.hoveredRegionId || this.activeRegionId;
    return this.regions.find(r => r.id === id) || this.activeRegion;
  }

  get activeCallout(): RegionCallout {
    const id = this.hoveredRegionId || this.activeRegionId;
    const map = this.bodyView === 'front' ? this.frontCallouts : this.backCallouts;
    return map[id] || (this.bodyView === 'front' ? this.frontCallouts['chest'] : this.backCallouts['musculoskeletal']);
  }

  get showOrgans(): boolean {
    return this.anatomyLayer === 'complete' || this.anatomyLayer === 'organs';
  }

  get showBiometrics(): boolean {
    return this.anatomyLayer === 'complete';
  }

  get overallSeverity(): 'none' | 'mild' | 'moderate' | 'severe' {
    if (this.selectedSymptoms.length === 0) return 'none';
    const values = this.selectedSymptoms.map(s => this.severityMap[s] || 'moderate');
    if (values.includes('severe') || Object.values(this.redFlags).some(Boolean)) return 'severe';
    if (values.includes('moderate')) return 'moderate';
    return 'mild';
  }

  get filteredRegionSymptoms(): BodyRegionSymptom[] {
    const q = this.symptomSearch.trim().toLowerCase();
    if (!q) {
      return this.activeRegion.symptoms || [];
    }
    const all: BodyRegionSymptom[] = [];
    const seen = new Set<string>();
    for (const r of this.regions) {
      for (const s of r.symptoms) {
        if (!seen.has(s.id) && (s.label.toLowerCase().includes(q) || s.id.toLowerCase().includes(q))) {
          seen.add(s.id);
          all.push(s);
        }
      }
    }
    return all;
  }

  get impactedRegionsCount(): number {
    return this.regions.filter(r => this.getRegionSelectedCount(r.id) > 0).length;
  }

  selectRegion(regionId: string): void {
    this.activeRegionId = regionId;
    this.symptomSearch = '';
  }

  setHoverRegion(regionId: string | null): void {
    this.hoveredRegionId = regionId;
  }

  setBodyView(view: 'front' | 'back'): void {
    this.bodyView = view;
    if (view === 'back' && !['head', 'musculoskeletal', 'skin', 'general', 'urinary'].includes(this.activeRegionId)) {
      this.activeRegionId = 'musculoskeletal';
    }
  }

  getRegionSelectedCount(regionId: string): number {
    const region = this.regions.find(r => r.id === regionId);
    if (!region) return 0;
    return region.symptoms.filter(s => this.selectedSymptoms.includes(s.id)).length;
  }

  getRegionSeverity(regionId: string): 'none' | 'mild' | 'moderate' | 'severe' {
    const region = this.regions.find(r => r.id === regionId);
    if (!region) return 'none';
    const selected = region.symptoms.filter(s => this.selectedSymptoms.includes(s.id));
    if (selected.length === 0) return 'none';
    let maxRank = 1;
    for (const s of selected) {
      const sev = this.severityMap[s.id] || 'moderate';
      if (sev === 'severe') maxRank = 3;
      else if (sev === 'moderate' && maxRank < 2) maxRank = 2;
    }
    return maxRank === 3 ? 'severe' : maxRank === 2 ? 'moderate' : 'mild';
  }

  applyPreset(preset: ClinicalPreset): void {
    this.selectedSymptoms = [];
    this.severityMap = {};
    this.redFlags = {
      chestPainRadiation: false,
      severeDyspnea: false,
      neuroDeficit: false,
      uncontrolledBleeding: false,
      persistentHighFever: false,
      ...(preset.redFlags || {})
    };
    this.bodyView = preset.view;
    this.activeRegionId = preset.regionId;
    this.duration = preset.duration;
    for (const item of preset.symptoms) {
      this.selectedSymptoms.push(item.id);
      this.severityMap[item.id] = item.severity;
    }
    this.analyze();
  }

  isSelected(symId: string): boolean {
    return this.selectedSymptoms.includes(symId);
  }

  toggleSymptom(symId: string): void {
    const idx = this.selectedSymptoms.indexOf(symId);
    if (idx >= 0) {
      this.selectedSymptoms.splice(idx, 1);
      delete this.severityMap[symId];
    } else {
      this.selectedSymptoms.push(symId);
      this.severityMap[symId] = 'moderate';
    }
    this.errorMsg = '';
  }

  removeSymptom(symId: string): void {
    this.selectedSymptoms = this.selectedSymptoms.filter(s => s !== symId);
    delete this.severityMap[symId];
  }

  setSeverity(symId: string, level: 'mild' | 'moderate' | 'severe'): void {
    this.severityMap[symId] = level;
  }

  getSymptomLabel(symId: string): string {
    for (const r of this.regions) {
      const match = r.symptoms.find(s => s.id === symId);
      if (match) return match.label;
    }
    return symId.replace(/_/g, ' ');
  }

  getSeverityLabel(sev?: string): string {
    if (sev === 'mild') return 'Léger';
    if (sev === 'severe') return 'Sévère';
    return 'Modéré';
  }

  getUrgencyFrench(urg: string): string {
    if (urg === 'HIGH') return 'Haute';
    if (urg === 'MEDIUM') return 'Modérée';
    return 'Standard';
  }

  getRingDashOffset(confidence: number): number {
    const clamped = Math.max(0, Math.min(confidence || 0, 100));
    const circumference = 263.89; // 2 * pi * 42
    return Number((circumference - (clamped / 100) * circumference).toFixed(2));
  }

  analyze(): void {
    if (this.selectedSymptoms.length === 0) {
      this.errorMsg = 'Sélectionnez au moins un symptôme sur la carte corporelle pour lancer l\'analyse.';
      return;
    }
    this.analyzing = true;
    this.errorMsg = '';

    const payload = {
      symptoms: this.selectedSymptoms,
      severityMap: this.severityMap,
      duration: this.duration,
      redFlags: this.redFlags
    };

    this.http.post<CopilotResult>(`${environment.aiUrl}/copilot-analyze`, payload).subscribe({
      next: (res) => this.handleAnalyzeSuccess(res),
      error: () => {
        this.http.post<CopilotResult>(`${environment.apiUrl}/api/ai/copilot-analyze`, payload).subscribe({
          next: (res) => this.handleAnalyzeSuccess(res),
          error: () => {
            this.analyzing = false;
            this.errorMsg = 'Le moteur DiagnoSense Copilot (port 5000) est momentanément indisponible.';
            this.cdr.detectChanges();
          }
        });
      }
    });
  }

  private handleAnalyzeSuccess(res: CopilotResult): void {
    this.result = res;
    this.analyzing = false;
    this.matchRecommendedDoctors(res.specialist);
    this.cdr.detectChanges();
  }

  private matchRecommendedDoctors(specialist: string): void {
    const target = (specialist || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const exact = this.doctors.filter(d => {
      const s = (d.specialite || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      return s && (s.includes(target) || target.includes(s));
    });
    const source = exact.length > 0 ? exact : this.doctors;
    this.recommendedDoctors = [...source]
      .sort((a, b) => (b.ratingMoyen || 0) - (a.ratingMoyen || 0))
      .slice(0, 3);
  }

  printSummary(): void {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }

  resetAll(): void {
    this.selectedSymptoms = [];
    this.severityMap = {};
    this.duration = '2-3 jours';
    this.redFlags = {
      chestPainRadiation: false,
      severeDyspnea: false,
      neuroDeficit: false,
      uncontrolledBleeding: false,
      persistentHighFever: false
    };
    this.result = null;
    this.recommendedDoctors = [];
    this.errorMsg = '';
  }

  bookWithDoctor(doctor: any): void {
    if (!this.result) return;
    const summaryLines = [
      `Triage : ${this.result.triage.label} | Durée : ${this.duration}`,
      `Hypothèses : ${(this.result.likely_candidates || []).map(c => `${c.diseaseFr} (${c.confidence}%)`).join(', ')}`
    ];
    this.navigateToRdv.emit({
      doctor,
      aiResult: {
        aiDiagnosis: this.result.disease,
        aiConfidence: (this.result.confidence || 0) / 100,
        symptomsReported: this.result.symptoms_received || this.selectedSymptoms,
        aiTriageLevel: this.result.triage.level,
        aiSummaryNote: summaryLines.join(' — ')
      }
    });
  }

  getInitial(name: string): string {
    return (name || 'M').replace(/^Dr\.\s*/i, '').trim().charAt(0).toUpperCase();
  }
}

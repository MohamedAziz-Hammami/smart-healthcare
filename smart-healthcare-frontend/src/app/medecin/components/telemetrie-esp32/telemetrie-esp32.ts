import { Component, OnInit, OnDestroy, Output, EventEmitter, ChangeDetectorRef, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { environment } from '../../../../environments/environment';

interface PatientRdvChoice {
  patientId: string;
  patientNom: string;
  rdvId: string;
  date: string;
  heure: string;
  motif: string;
  isToday: boolean;
  isPast: boolean;
  isNowWindow: boolean;
  groupeSanguin?: string;
  allergies?: string;
}

@Component({
  selector: 'app-telemetrie-esp32',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  templateUrl: './telemetrie-esp32.html',
  styleUrl: './telemetrie-esp32.css'
})
export class TelemetrieEsp32Component implements OnInit, OnDestroy {
  @Output() navigateTo = new EventEmitter<{ section: string; data?: any }>();

  medecinId: string = '';
  medecinNom: string = '';
  deviceId: string = 'ESP32-MED-01';

  // ESP32 link status
  espConnected: boolean = false;
  espMode: 'OFFLINE' | 'BANC_ESSAI' | 'HARDWARE_WIFI' = 'OFFLINE';
  batteryPercent: number = 88;

  // Consultation / RDV Patient selector
  rdvPatients: PatientRdvChoice[] = [];
  selectedRdv: PatientRdvChoice | null = null;
  rdvSearch: string = '';
  rdvFilter: 'UPCOMING' | 'ALL' | 'PAST' = 'UPCOMING';

  // 10-second Acquisition & Live Physiological State
  scanState: 'IDLE' | 'SCANNING' | 'COMPLETED' = 'IDLE';
  countdownSec: number = 10;
  progressPct: number = 0;

  // 4 Clinical Vitals
  liveBpm: number = 74;
  livePulseWaveBpm: number = 74;
  liveSpo2: number = 98.2;
  liveTempC: number = 36.7;
  liveEcgMv: number = 1.04;
  liveEcgRhythm: string = 'Rythme sinusal régulier';

  // Live animated oscilloscope paths (ECG + Pulse PPG)
  ecgSvgPath: string = '';
  ppgSvgPath: string = '';
  ecgHeadX: number = 420;
  ecgHeadY: number = 44;
  ppgHeadX: number = 320;
  ppgHeadY: number = 34;

  private ecgBuffer: number[] = [];
  private ppgBuffer: number[] = [];
  private wavePhase: number = 0;
  private liveTickCount: number = 0;

  // Captured 10s Stabilized Samples
  private bpmSamples: number[] = [];
  private spo2Samples: number[] = [];
  private tempSamples: number[] = [];

  capturedResult: {
    bpm: number;
    spo2: number;
    tempC: number;
    ecgRhythm: string;
    alertLevel: 'NORMAL' | 'VIGILANCE' | 'CRITIQUE';
    interpretation: string;
    timestamp: string;
  } | null = null;

  // Selective Dossier Save Options
  saveOpts = {
    bpm: true,
    spo2: true,
    temp: true,
    ecg: true,
    appendToAutresInfos: true
  };
  clinicalNotes: string = '';
  savingToDossier: boolean = false;
  savedToDossier: boolean = false;
  toast: { type: 'success' | 'error'; message: string } | null = null;

  private statusPollTimer: any;
  private scanTimer: any;
  private waveTimer: any;

  constructor(private http: HttpClient, private cdr: ChangeDetectorRef, private ngZone: NgZone) {}

  ngOnInit() {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem('user');
      if (raw) {
        const u = JSON.parse(raw);
        this.medecinId = u.userId || u.id || u._id || '';
        this.medecinNom = (u.nom || '').replace(/^Dr\.\s*/i, '').trim();
      }
    }

    this.initWaveBuffers();
    this.loadRdvPatients();
    this.pollEspStatus();

    this.statusPollTimer = setInterval(() => this.pollEspStatus(), 3500);
    // Smooth 65ms (~15 FPS) animation loop with explicit detectChanges so waves always glide
    this.waveTimer = setInterval(() => {
      this.ngZone.run(() => {
        this.tickWaveforms();
        this.cdr.detectChanges();
      });
    }, 65);
  }

  ngOnDestroy() {
    if (this.statusPollTimer) clearInterval(this.statusPollTimer);
    if (this.scanTimer) clearInterval(this.scanTimer);
    if (this.waveTimer) clearInterval(this.waveTimer);
  }

  private initWaveBuffers() {
    this.ecgBuffer = new Array(84).fill(52);
    this.ppgBuffer = new Array(64).fill(62);
    this.ecgSvgPath = this.buildPath(this.ecgBuffer, 420, 88);
    this.ppgSvgPath = this.buildPath(this.ppgBuffer, 320, 74);
  }

  loadRdvPatients() {
    if (!this.medecinId) return;
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const nowMins = now.getHours() * 60 + now.getMinutes();

    this.http.get<any[]>(`${environment.apiUrl}/api/rendezvous/medecin/${this.medecinId}`)
      .subscribe({
        next: (list) => {
          const confirmed = (list || []).filter(r => r.statut === 'CONFIRME' && r.patientId !== this.medecinId);
          const seenPatients = new Set<string>();
          const items: PatientRdvChoice[] = [];

          // Organize chronologically: Today / Upcoming nearest-first ascending, then Past descending
          confirmed.sort((a, b) => {
            const aDate = String(a.date || '').slice(0, 10);
            const bDate = String(b.date || '').slice(0, 10);
            const aUpcoming = aDate >= todayStr ? 0 : 1;
            const bUpcoming = bDate >= todayStr ? 0 : 1;
            if (aUpcoming !== bUpcoming) return aUpcoming - bUpcoming;
            if (aUpcoming === 0) {
              return `${aDate} ${a.heure || ''}`.localeCompare(`${bDate} ${b.heure || ''}`);
            }
            return `${bDate} ${b.heure || ''}`.localeCompare(`${aDate} ${a.heure || ''}`);
          });

          for (const r of confirmed) {
            if (!r.patientId || seenPatients.has(r.patientId)) continue;
            seenPatients.add(r.patientId);
            const dateClean = String(r.date || '').slice(0, 10);
            const [hh, mm] = String(r.heure || '00:00').split(':').map(n => parseInt(n, 10) || 0);
            const rdvMins = hh * 60 + mm;
            const isToday = dateClean === todayStr;
            const isPast = dateClean < todayStr;
            const isNowWindow = isToday && Math.abs(rdvMins - nowMins) <= 90;
            items.push({
              patientId: r.patientId,
              patientNom: r.patientNom || 'Patient',
              rdvId: r.id || r._id || '',
              date: dateClean,
              heure: r.heure || '',
              motif: r.motif || 'Consultation médicale',
              isToday,
              isPast,
              isNowWindow
            });
          }

          this.rdvPatients = items;
          // Auto-switch to ALL if no upcoming appointments exist
          if (items.length > 0 && !items.some(p => !p.isPast)) {
            this.rdvFilter = 'ALL';
          }
          const initial = this.filteredRdvPatients()[0] || items[0] || null;
          if (!this.selectedRdv && initial) {
            this.selectRdvPatient(initial);
          }
          this.cdr.detectChanges();
        },
        error: () => {}
      });
  }

  selectRdvPatient(item: PatientRdvChoice) {
    this.selectedRdv = item;
    this.savedToDossier = false;
    if (this.scanState === 'COMPLETED') {
      this.scanState = 'IDLE';
      this.capturedResult = null;
    }
    this.http.get<any>(`${environment.apiUrl}/api/dossier-medical/patient/${item.patientId}`)
      .subscribe({
        next: (d) => {
          item.groupeSanguin = d?.groupeSanguin || '';
          item.allergies = d?.allergies || '';
          this.cdr.detectChanges();
        },
        error: () => {}
      });
  }

  filteredRdvPatients(): PatientRdvChoice[] {
    let base = this.rdvPatients;
    if (this.rdvFilter === 'UPCOMING') base = base.filter(p => !p.isPast);
    else if (this.rdvFilter === 'PAST') base = base.filter(p => p.isPast);

    const q = this.rdvSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(p =>
      p.patientNom.toLowerCase().includes(q) ||
      p.date.includes(q) ||
      (p.motif || '').toLowerCase().includes(q)
    );
  }

  getUpcomingCount(): number {
    return this.rdvPatients.filter(p => !p.isPast).length;
  }

  getPastCount(): number {
    return this.rdvPatients.filter(p => p.isPast).length;
  }

  pollEspStatus() {
    this.http.get<any>(`${environment.apiUrl}/api/iot/status?deviceId=${this.deviceId}`)
      .subscribe({
        next: (res) => {
          this.espConnected = !!res?.connected;
          this.espMode = res?.mode || (this.espConnected ? 'BANC_ESSAI' : 'OFFLINE');
          this.batteryPercent = res?.batteryPercent ?? this.batteryPercent;

          if (this.espMode === 'HARDWARE_WIFI' && res?.sensors) {
            this.liveBpm = res.sensors.heartRateBpm ?? this.liveBpm;
            this.livePulseWaveBpm = res.sensors.pulseSensorBpm ?? this.liveBpm;
            this.liveSpo2 = res.sensors.spo2Percent ?? this.liveSpo2;
            this.liveTempC = res.sensors.temperatureC ?? this.liveTempC;
            this.liveEcgMv = res.sensors.ecgAmplitudeMv ?? this.liveEcgMv;
            this.liveEcgRhythm = res.sensors.ecgRhythm || this.liveEcgRhythm;
          }
          this.cdr.detectChanges();
        },
        error: () => {}
      });
  }

  toggleEspLink() {
    const nextConnected = !this.espConnected;
    this.http.post<any>(`${environment.apiUrl}/api/iot/devices/${this.deviceId}/simulation`, {
      connected: nextConnected
    }).subscribe({
      next: (res) => {
        this.espConnected = !!res?.connected;
        this.espMode = res?.mode || (nextConnected ? 'BANC_ESSAI' : 'OFFLINE');
        this.showToast(
          this.espConnected ? 'success' : 'error',
          this.espConnected
            ? 'Boîtier ESP32 connecté — Prêt pour le diagnostic patient.'
            : 'Boîtier ESP32 déconnecté.'
        );
        this.cdr.detectChanges();
      },
      error: () => this.showToast('error', 'Impossible de contacter le boîtier ESP32.')
    });
  }

  launchDiagnosticScan() {
    if (!this.selectedRdv) {
      this.showToast('error', 'Sélectionnez d\'abord un patient ayant un rendez-vous confirmé.');
      return;
    }
    if (!this.espConnected) {
      this.showToast('error', 'L\'ESP32 n\'est pas connecté. Connectez le boîtier avant de lancer le diagnostic.');
      return;
    }
    if (this.scanState === 'SCANNING') return;

    this.scanState = 'SCANNING';
    this.countdownSec = 10;
    this.progressPct = 0;
    this.capturedResult = null;
    this.savedToDossier = false;
    this.clinicalNotes = '';
    this.bpmSamples = [];
    this.spo2Samples = [];
    this.tempSamples = [];

    const startMs = Date.now();
    const durationMs = 10000;

    if (this.scanTimer) clearInterval(this.scanTimer);
    this.scanTimer = setInterval(() => {
      const elapsed = Date.now() - startMs;
      this.progressPct = Math.min(100, Math.round((elapsed / durationMs) * 100));
      this.countdownSec = Math.max(0, Math.ceil((durationMs - elapsed) / 1000));

      if (this.espMode === 'BANC_ESSAI') {
        const t = elapsed / 1000;
        const baseBpm = 72 + Math.round(Math.sin(t * 1.4) * 5 + (Math.random() - 0.5) * 3);
        this.liveBpm = baseBpm;
        this.livePulseWaveBpm = baseBpm + (Math.random() > 0.6 ? 1 : 0);
        this.liveSpo2 = Number((97.8 + Math.sin(t * 0.9) * 0.6 + Math.random() * 0.4).toFixed(1));
        this.liveTempC = Number((36.6 + Math.sin(t * 0.5) * 0.15 + Math.random() * 0.12).toFixed(1));
        this.liveEcgMv = Number((0.96 + Math.sin(t * 3.1) * 0.24).toFixed(2));
        this.liveEcgRhythm = baseBpm > 100 ? 'Tachycardie sinusale' : baseBpm < 55 ? 'Bradycardie sinusale' : 'Rythme sinusal régulier';
      }

      this.bpmSamples.push(this.liveBpm);
      this.spo2Samples.push(this.liveSpo2);
      this.tempSamples.push(this.liveTempC);

      if (elapsed >= durationMs) {
        clearInterval(this.scanTimer);
        this.scanTimer = null;
        this.finalizeDiagnostic();
      }
      this.cdr.detectChanges();
    }, 180);
  }

  private finalizeDiagnostic() {
    const avg = (arr: number[], fb: number) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : fb;
    const finalBpm = Math.round(avg(this.bpmSamples, this.liveBpm));
    const finalSpo2 = Number(avg(this.spo2Samples, this.liveSpo2).toFixed(1));
    const finalTemp = Number(avg(this.tempSamples, this.liveTempC).toFixed(1));

    let alertLevel: 'NORMAL' | 'VIGILANCE' | 'CRITIQUE' = 'NORMAL';
    const findings: string[] = [];

    if (finalSpo2 < 92) { alertLevel = 'CRITIQUE'; findings.push('Désaturation SpO₂ < 92%'); }
    else if (finalSpo2 < 95) { alertLevel = 'VIGILANCE'; findings.push('SpO₂ limite (92–94%)'); }

    if (finalTemp >= 38.5) { alertLevel = alertLevel === 'CRITIQUE' ? 'CRITIQUE' : 'VIGILANCE'; findings.push('Hyperthermie ≥ 38.5°C'); }
    else if (finalTemp >= 37.8 && alertLevel === 'NORMAL') { alertLevel = 'VIGILANCE'; findings.push('Fébricule modérée'); }

    if (finalBpm > 110 || finalBpm < 50) { alertLevel = alertLevel === 'CRITIQUE' ? 'CRITIQUE' : 'VIGILANCE'; findings.push(`Fréquence cardiaque atypique (${finalBpm} bpm)`); }

    const interpretation = findings.length
      ? findings.join(' · ')
      : 'Constantes hémodynamiques, respiratoires et thermiques stables dans les normes cliniques.';

    this.liveBpm = finalBpm;
    this.livePulseWaveBpm = finalBpm;
    this.liveSpo2 = finalSpo2;
    this.liveTempC = finalTemp;
    this.scanState = 'COMPLETED';
    this.capturedResult = {
      bpm: finalBpm,
      spo2: finalSpo2,
      tempC: finalTemp,
      ecgRhythm: this.liveEcgRhythm,
      alertLevel,
      interpretation,
      timestamp: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    };
    this.showToast('success', 'Diagnostic de 10 secondes terminé. Sélectionnez les mesures à enregistrer.');
  }

  saveCapturedToDossier() {
    if (!this.selectedRdv || !this.capturedResult) return;
    if (!this.saveOpts.bpm && !this.saveOpts.spo2 && !this.saveOpts.temp && !this.saveOpts.ecg) {
      this.showToast('error', 'Sélectionnez au moins une constante vitale à enregistrer.');
      return;
    }

    this.savingToDossier = true;
    const payload: any = {
      patientNom: this.selectedRdv.patientNom,
      medecinId: this.medecinId,
      medecinNom: this.medecinNom ? `Dr. ${this.medecinNom}` : 'Médecin',
      rdvId: this.selectedRdv.rdvId,
      deviceId: this.deviceId,
      batteryPercent: this.batteryPercent,
      alertLevel: this.capturedResult.alertLevel,
      notesCliniques: this.clinicalNotes.trim() || this.capturedResult.interpretation,
      appendToAutresInfos: this.saveOpts.appendToAutresInfos
    };
    if (this.saveOpts.bpm) payload.heartRateBpm = this.capturedResult.bpm;
    if (this.saveOpts.spo2) payload.spo2Percent = this.capturedResult.spo2;
    if (this.saveOpts.temp) payload.temperatureC = this.capturedResult.tempC;
    if (this.saveOpts.ecg) payload.ecgRhythm = this.capturedResult.ecgRhythm;

    this.http.post<any>(`${environment.apiUrl}/api/iot/save-to-dossier/${this.selectedRdv.patientId}`, payload)
      .subscribe({
        next: () => {
          this.savingToDossier = false;
          this.savedToDossier = true;
          this.showToast('success', `Constantes vitales enregistrées dans le dossier médical de ${this.selectedRdv?.patientNom}.`);
          this.cdr.detectChanges();
        },
        error: () => {
          this.savingToDossier = false;
          this.showToast('error', 'Erreur lors de l\'enregistrement dans le dossier médical.');
          this.cdr.detectChanges();
        }
      });
  }

  openSelectedPatientDossier() {
    if (!this.selectedRdv) return;
    this.navigateTo.emit({
      section: 'patients',
      data: { patientId: this.selectedRdv.patientId, patientNom: this.selectedRdv.patientNom }
    });
  }

  private tickWaveforms() {
    if (!this.espConnected) return;
    this.liveTickCount++;
    const stepAdvance = this.scanState === 'SCANNING' ? 2 : 1;
    this.wavePhase = (this.wavePhase + stepAdvance) % 24;

    // Gentle real-time micro-oscillation so vitals stay visibly alive even between scans
    if (this.espMode === 'BANC_ESSAI' && this.scanState === 'IDLE' && this.liveTickCount % 14 === 0) {
      const t = Date.now() / 1000;
      const b = 73 + Math.round(Math.sin(t * 0.9) * 2);
      this.liveBpm = b;
      this.livePulseWaveBpm = b;
      this.liveSpo2 = Number((98.1 + Math.sin(t * 0.6) * 0.3).toFixed(1));
      this.liveTempC = Number((36.7 + Math.sin(t * 0.3) * 0.1).toFixed(1));
      this.liveEcgMv = Number((1.02 + Math.sin(t * 2.2) * 0.08).toFixed(2));
    }

    const ecgCycle = [52, 52, 47, 45, 49, 52, 57, 14, 88, 40, 52, 52, 44, 39, 44, 52, 52, 52, 52, 52, 52, 52, 52, 52];
    const ppgCycle = [64, 61, 52, 36, 20, 14, 22, 32, 37, 34, 42, 50, 56, 61, 63, 64, 64, 64, 64, 64, 64, 64, 64, 64];

    const jitter = this.scanState === 'SCANNING' ? (Math.random() - 0.5) * 4 : (Math.random() - 0.5) * 1.4;
    const nextEcg = Math.max(8, Math.min(92, ecgCycle[this.wavePhase] + jitter));
    const nextPpg = Math.max(10, Math.min(86, ppgCycle[this.wavePhase] + jitter * 0.5));

    this.ecgBuffer = [...this.ecgBuffer.slice(1), nextEcg];
    this.ppgBuffer = [...this.ppgBuffer.slice(1), nextPpg];
    this.ecgSvgPath = this.buildPath(this.ecgBuffer, 420, 88);
    this.ppgSvgPath = this.buildPath(this.ppgBuffer, 320, 74);
    this.ecgHeadX = 420;
    this.ecgHeadY = Number(((nextEcg / 100) * 88).toFixed(1));
    this.ppgHeadX = 320;
    this.ppgHeadY = Number(((nextPpg / 100) * 74).toFixed(1));
  }

  private buildPath(values: number[], width: number, height: number): string {
    if (!values.length) return '';
    const step = width / (values.length - 1);
    return values
      .map((v, i) => `${i === 0 ? 'M' : 'L'} ${(i * step).toFixed(1)} ${((v / 100) * height).toFixed(1)}`)
      .join(' ');
  }

  getCountdownOffset(): number {
    const c = 2 * Math.PI * 36;
    return c - (this.progressPct / 100) * c;
  }

  getSpo2RingOffset(): number {
    const c = 2 * Math.PI * 28;
    if (!this.espConnected) return c;
    const pct = Math.min(100, Math.max(0, this.liveSpo2));
    return c - (pct / 100) * c;
  }

  getHeartBeatDurationSec(): string {
    if (!this.espConnected || this.livePulseWaveBpm <= 0) return '1s';
    const sec = Math.min(1.2, Math.max(0.55, 60 / this.livePulseWaveBpm));
    return `${sec.toFixed(2)}s`;
  }

  getInitial(name: string): string {
    return (name || 'P').charAt(0).toUpperCase();
  }

  getTempBarPct(): number {
    if (!this.espConnected) return 0;
    return Math.min(100, Math.max(4, ((this.liveTempC - 35) / 5) * 100));
  }

  getSpo2BarPct(): number {
    if (!this.espConnected) return 0;
    return Math.min(100, Math.max(0, ((this.liveSpo2 - 85) / 15) * 100));
  }

  getBatteryCells(): boolean[] {
    const cells = Math.round((this.batteryPercent / 100) * 4);
    return [1, 2, 3, 4].map(i => i <= cells);
  }

  private showToast(type: 'success' | 'error', message: string) {
    this.toast = { type, message };
    this.cdr.detectChanges();
    setTimeout(() => { this.toast = null; this.cdr.detectChanges(); }, 4000);
  }
}

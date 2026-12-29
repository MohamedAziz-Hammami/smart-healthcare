import { Component, Input, OnDestroy, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Subscription } from 'rxjs';
import { IconComponent } from '../../shared/icon.component';
import { MessagingRealtimeService } from '../../core/messaging-realtime.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-patient-pilulier-tab',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="m-toast m-toast-success" *ngIf="toast">
      <app-icon name="check-circle" [size]="16"></app-icon>
      <span>{{ toast }}</span>
    </div>

    <div class="mp-wrap">
      <!-- CLINICAL ADHERENCE RING CARD -->
      <div class="mp-hero">
        <div class="mp-hero-top">
          <div>
            <span class="mp-eyebrow">OBSERVANCE THÉRAPEUTIQUE</span>
            <h2>Pilulier &amp; Rappels E-mail</h2>
            <p>{{ dash.todayPending || 0 }} prise(s) restante(s) ce jour</p>
          </div>

          <div class="mp-ring-wrap">
            <svg viewBox="0 0 72 72" class="mp-ring-svg">
              <circle cx="36" cy="36" r="30" class="mp-ring-bg"></circle>
              <circle cx="36" cy="36" r="30" class="mp-ring-fg"
                [attr.stroke-dasharray]="188.5"
                [attr.stroke-dashoffset]="ringOffset"></circle>
            </svg>
            <div class="mp-ring-lbl">
              <strong>{{ dash.todayRate ?? 100 }}%</strong>
              <span>Jour</span>
            </div>
          </div>
        </div>

        <div class="mp-kpis">
          <div class="mp-kpi">
            <span>Aujourd'hui</span>
            <strong>{{ dash.todayTaken || 0 }} / {{ dash.todayTotal || 0 }}</strong>
          </div>
          <div class="mp-kpi">
            <span>Observance 14j</span>
            <strong>{{ dash.adherenceRate ?? 100 }}%</strong>
          </div>
          <div class="mp-kpi">
            <span>Série</span>
            <strong>{{ dash.streakDays || 0 }} j</strong>
          </div>
        </div>

        <div class="mp-hero-btns">
          <button type="button" class="mp-btn-glass" (click)="openEmailSheet()">
            <app-icon name="mail" [size]="15"></app-icon>
            <span>Boîte e-mails ({{ emails.length }})</span>
          </button>
          <button type="button" class="mp-btn-solid" [disabled]="sendingMail" (click)="sendManualReminder()">
            <app-icon [name]="sendingMail ? 'refresh' : 'send'" [size]="15"></app-icon>
            <span>{{ sendingMail ? 'Envoi...' : 'Rappel e-mail' }}</span>
          </button>
        </div>
      </div>

      <!-- DATE NAV -->
      <div class="m-card mp-date-bar">
        <button type="button" class="mp-nav" (click)="shiftDate(-1)"><app-icon name="chevron-left" [size]="18"></app-icon></button>
        <input type="date" [(ngModel)]="selectedDate" (change)="loadDashboard()" />
        <button type="button" class="mp-nav" (click)="shiftDate(1)"><app-icon name="chevron-right" [size]="18"></app-icon></button>
      </div>

      <!-- TODAY TIMELINE -->
      <div *ngIf="slotGroups.length === 0 && !loading" class="m-card mp-empty">
        <app-icon name="pill" [size]="28"></app-icon>
        <h4>Aucune prise pour cette date</h4>
        <p>Vos ordonnances contenant des médicaments sont planifiées ici automatiquement (Matin, Midi, Soir, Nuit).</p>
      </div>

      <div *ngFor="let grp of slotGroups" class="mp-slot-section">
        <div class="mp-slot-head">
          <span class="mp-slot-pill" [ngClass]="'sl-' + grp.key.toLowerCase()">
            <app-icon [name]="grp.icon" [size]="14"></app-icon>
            <span>{{ grp.label }} · {{ grp.time }}</span>
          </span>
        </div>

        <div class="m-card mp-dose-card" *ngFor="let d of grp.items" [class.pris]="d.status === 'PRIS'" [class.oublie]="d.status === 'OUBLIE'">
          <div class="mp-dose-top">
            <div>
              <strong>{{ d.medicament }}</strong>
              <span class="m-pill m-pill-teal" *ngIf="d.mealRelation">{{ d.mealRelation }}</span>
            </div>
            <span class="m-pill" [ngClass]="d.status === 'PRIS' ? 'm-pill-green' : d.status === 'OUBLIE' ? 'm-pill-red' : 'm-pill-muted'">
              {{ d.status === 'PRIS' ? 'Pris' : d.status === 'OUBLIE' ? 'Oublié' : 'À prendre' }}
            </span>
          </div>
          <div class="mp-dose-sub">Dr. {{ d.medecinNom }} · {{ d.posologie }}</div>
          <div class="mp-dose-btns">
            <button type="button" class="m-btn m-btn-sm" [ngClass]="d.status === 'PRIS' ? 'm-btn-success' : 'm-btn-outline'" style="flex:1" (click)="markDose(d, 'PRIS')">
              <app-icon name="check-circle" [size]="15"></app-icon>
              <span>Pris</span>
            </button>
            <button type="button" class="m-btn m-btn-sm" [ngClass]="d.status === 'OUBLIE' ? 'm-btn-danger' : 'm-btn-outline'" style="flex:1" (click)="markDose(d, 'OUBLIE')">
              <app-icon name="x-circle" [size]="15"></app-icon>
              <span>Oublié</span>
            </button>
          </div>
        </div>
      </div>

      <!-- 7-DAY TREND -->
      <div class="m-card mp-chart" *ngIf="dash.weeklyTrend?.length">
        <h3>Tendance d'observance sur 7 jours</h3>
        <div class="mp-bars">
          <div class="mp-bar-col" *ngFor="let day of dash.weeklyTrend">
            <span>{{ day.rate }}%</span>
            <div class="mp-bar-track">
              <div class="mp-bar-fill" [style.height.%]="day.scheduled > 0 ? Math.max(10, day.rate) : 5"></div>
            </div>
            <small>{{ day.dayLabel }}</small>
          </div>
        </div>
      </div>

      <!-- TREATMENTS & 1-CLICK RENEWAL -->
      <div class="m-card mp-treatments" *ngIf="dash.treatments?.length">
        <h3>Traitements &amp; Renouvellement 1-clic</h3>
        <div class="mp-tr-card" *ngFor="let tr of dash.treatments">
          <div class="mp-tr-top">
            <strong>Dr. {{ tr.medecinNom }}</strong>
            <span class="m-pill m-pill-blue" *ngIf="tr.verificationCode">{{ tr.verificationCode }}</span>
          </div>
          <div class="mp-tr-meds">
            <span class="m-pill m-pill-muted" *ngFor="let m of tr.medicaments">{{ m }}</span>
          </div>
          <div class="mp-tr-progress">
            <div class="mp-tr-bar"><div [style.width.%]="tr.progressPercent"></div></div>
            <span>Jour {{ tr.currentDay }}/{{ tr.totalDays }}</span>
          </div>
          <div>
            <span class="m-pill m-pill-amber" *ngIf="tr.renewalStatus === 'EN_ATTENTE'">Renouvellement en attente</span>
            <span class="m-pill m-pill-green" *ngIf="tr.renewalStatus === 'APPROUVE'">Renouvelé avec nouveau QR</span>
            <button *ngIf="tr.renewalStatus !== 'EN_ATTENTE'" type="button" class="m-btn m-btn-outline m-btn-sm" style="width:100%;margin-top:6px" (click)="requestRenewal(tr)">
              <app-icon name="refresh" [size]="14"></app-icon>
              <span>Demander un renouvellement (1 clic)</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- HTML EMAIL OUTBOX SHEET -->
    <div class="m-sheet-backdrop" *ngIf="showEmails" (click)="showEmails = false">
      <div class="m-sheet mp-email-sheet" (click)="$event.stopPropagation()">
        <div class="m-sheet-handle"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <h3 style="margin:0">Alertes e-mail cliniques</h3>
          <button type="button" class="m-btn m-btn-outline m-btn-sm" (click)="showEmails = false">Fermer</button>
        </div>

        <div *ngIf="emails.length === 0" style="font-size:13px;color:var(--sh-text-muted)">Aucun e-mail enregistré pour le moment.</div>

        <div class="m-hscroll" *ngIf="emails.length > 0" style="margin-bottom:10px">
          <button type="button" class="mp-em-pill" *ngFor="let em of emails" [class.active]="selectedEmail?.id === em.id" (click)="pickEmail(em)">
            {{ em.subject }}
          </button>
        </div>

        <iframe *ngIf="selectedEmail" class="mp-iframe" [srcdoc]="safeEmailHtml" sandbox="allow-same-origin" title="Aperçu e-mail"></iframe>
      </div>
    </div>
  `,
  styles: [`
    .mp-wrap{display:flex;flex-direction:column;gap:14px}
    .mp-hero{position:relative;overflow:hidden;padding:20px 18px;border-radius:28px;background:linear-gradient(155deg,#050A14 0%,#0E2538 56%,#095256 100%);color:#fff;box-shadow:0 20px 44px -12px rgba(5,10,20,.52);display:flex;flex-direction:column;gap:13px}
    .mp-hero::before{content:'';position:absolute;width:180px;height:180px;right:-40px;top:-60px;border-radius:50%;background:radial-gradient(circle,rgba(0,229,192,.26) 0%,transparent 70%);pointer-events:none}
    .mp-hero-top{position:relative;z-index:2;display:flex;justify-content:space-between;align-items:center;gap:10px}
    .mp-eyebrow{font-size:9.5px;font-weight:800;letter-spacing:.14em;color:#5EEAD4}
    .mp-hero h2{margin:3px 0 3px;font-size:20px;font-weight:800}
    .mp-hero p{margin:0;font-size:12px;color:#CBD5E1}
    .mp-ring-wrap{position:relative;width:74px;height:74px;flex-shrink:0}
    .mp-ring-svg{width:74px;height:74px;transform:rotate(-90deg)}
    .mp-ring-bg{fill:none;stroke:rgba(255,255,255,.15);stroke-width:6.5}
    .mp-ring-fg{fill:none;stroke:#00E5C0;stroke-width:6.5;stroke-linecap:round;transition:stroke-dashoffset .4s ease}
    .mp-ring-lbl{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1}
    .mp-ring-lbl strong{font-size:15.5px;font-weight:800}
    .mp-ring-lbl span{font-size:9.5px;color:#94A3B8}
    .mp-kpis{position:relative;z-index:2;display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
    .mp-kpi{padding:10px 8px;border-radius:15px;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.1);text-align:center}
    .mp-kpi span{display:block;font-size:10.5px;color:#94A3B8}
    .mp-kpi strong{font-size:16.5px;font-weight:800;color:#fff}
    .mp-hero-btns{position:relative;z-index:2;display:flex;gap:8px}
    .mp-btn-glass,.mp-btn-solid{flex:1;min-height:42px;border-radius:14px;font-size:12.5px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;border:none}
    .mp-btn-glass{background:rgba(255,255,255,.12);color:#fff;border:1px solid rgba(255,255,255,.18)}
    .mp-btn-solid{background:linear-gradient(135deg,#00E5C0,#38BDF8);color:#050A14}
    .mp-date-bar{padding:9px 12px;display:flex;align-items:center;justify-content:space-between;border-radius:18px}
    .mp-date-bar input{border:none;font-size:14px;font-weight:800;background:transparent;outline:none;color:var(--sh-text)}
    .mp-nav{width:36px;height:36px;border-radius:11px;border:1px solid var(--sh-border);background:#F8FAFC;display:flex;align-items:center;justify-content:center;cursor:pointer}
    .mp-empty{padding:32px 18px;text-align:center;color:var(--sh-text-muted);display:flex;flex-direction:column;align-items:center;gap:6px}
    .mp-slot-section{display:flex;flex-direction:column;gap:9px;padding-left:12px;border-left:2.5px solid #CBD5E1}
    .mp-slot-pill{display:inline-flex;align-items:center;gap:6px;padding:6px 13px;border-radius:999px;font-size:12px;font-weight:800}
    .sl-matin{background:#FFFBEB;color:#B45309;border:1px solid #FDE68A}
    .sl-midi{background:#EFF6FF;color:#1D4ED8;border:1px solid #BFDBFE}
    .sl-soir{background:#F5F3FF;color:#6D28D9;border:1px solid #DDD6FE}
    .sl-nuit{background:#0F172A;color:#E2E8F0}
    .mp-dose-card{padding:15px;display:flex;flex-direction:column;gap:9px}
    .mp-dose-card.pris{background:linear-gradient(135deg,#ECFDF5,#F0FDF4);border-color:#A7F3D0}
    .mp-dose-card.oublie{background:#FFF1F2;border-color:#FECDD3}
    .mp-dose-top{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}
    .mp-dose-top strong{font-size:15.5px;font-weight:800;margin-right:6px}
    .mp-dose-sub{font-size:12px;color:var(--sh-text-muted)}
    .mp-dose-btns{display:flex;gap:8px}
    .mp-chart,.mp-treatments{padding:18px;display:flex;flex-direction:column;gap:12px}
    .mp-chart h3,.mp-treatments h3{margin:0;font-size:16px;font-weight:800}
    .mp-bars{display:grid;grid-template-columns:repeat(7,1fr);gap:7px;align-items:end}
    .mp-bar-col{display:flex;flex-direction:column;align-items:center;gap:4px;font-size:10.5px;font-weight:700}
    .mp-bar-track{width:100%;max-width:26px;height:82px;border-radius:9px;background:#F1F5F9;display:flex;align-items:flex-end;overflow:hidden}
    .mp-bar-fill{width:100%;background:linear-gradient(180deg,#00E5C0,#2563EB);border-radius:9px 9px 0 0}
    .mp-tr-card{padding:14px;border-radius:18px;background:#F8FAFC;border:1px solid var(--sh-border);display:flex;flex-direction:column;gap:9px}
    .mp-tr-top{display:flex;justify-content:space-between;align-items:center}
    .mp-tr-meds{display:flex;flex-wrap:wrap;gap:6px}
    .mp-tr-progress{display:flex;align-items:center;gap:8px;font-size:11.5px;font-weight:700}
    .mp-tr-bar{flex:1;height:7px;border-radius:999px;background:#E2E8F0;overflow:hidden}
    .mp-tr-bar div{height:100%;background:linear-gradient(90deg,#00B89C,#2563EB);border-radius:999px}
    .mp-email-sheet{height:82vh;display:flex;flex-direction:column}
    .mp-em-pill{border:1px solid var(--sh-border);background:#F8FAFC;padding:6px 11px;border-radius:999px;font-size:11.5px;font-weight:700;white-space:nowrap;cursor:pointer}
    .mp-em-pill.active{background:var(--sh-primary);color:#fff;border-color:var(--sh-primary)}
    .mp-iframe{flex:1;width:100%;border:1px solid var(--sh-border);border-radius:14px;background:#fff}
  `]
})
export class PatientPilulierTabComponent implements OnInit, OnDestroy {
  @Input() userId = '';
  readonly Math = Math;

  selectedDate = '';
  loading = true;
  sendingMail = false;
  dash: any = {};
  emails: any[] = [];
  showEmails = false;
  selectedEmail: any = null;
  safeEmailHtml: SafeHtml = '';
  toast = '';

  private sub: Subscription | null = null;
  private readonly slots = [
    { key: 'MATIN', label: 'Matin', time: '08:00', icon: 'sunrise' },
    { key: 'MIDI', label: 'Midi', time: '12:30', icon: 'sun' },
    { key: 'SOIR', label: 'Soir', time: '19:30', icon: 'sunset' },
    { key: 'NUIT', label: 'Nuit', time: '22:00', icon: 'moon' }
  ];

  constructor(private http: HttpClient, private sanitizer: DomSanitizer, private rt: MessagingRealtimeService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    const d = new Date();
    this.selectedDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    this.loadDashboard();
    this.loadEmails();
    this.sub = this.rt.inboxEvents$.subscribe(ev => {
      if (ev.event === 'MEDICATION_REMINDER') {
        this.loadEmails();
        this.loadDashboard();
        this.flash(ev.titre || 'Rappel médicamenteux envoyé par e-mail');
      }
    });
  }

  get ringOffset(): number {
    const pct = Math.max(0, Math.min(100, this.dash?.todayRate ?? 100));
    return Number((188.5 - (pct / 100) * 188.5).toFixed(2));
  }

  loadDashboard(): void {
    if (!this.userId) return;
    this.http.get<any>(`${environment.apiUrl}/api/medication-tracker/patient/${this.userId}/today?date=${this.selectedDate}`).subscribe({
      next: d => { this.dash = d || {}; this.loading = false; this.cdr.detectChanges(); },
      error: () => { this.loading = false; this.cdr.detectChanges(); }
    });
  }

  loadEmails(): void {
    if (!this.userId) return;
    this.http.get<any[]>(`${environment.apiUrl}/api/medication-tracker/patient/${this.userId}/emails`).subscribe({
      next: list => {
        this.emails = list || [];
        if (this.emails.length && !this.selectedEmail) this.pickEmail(this.emails[0]);
        this.cdr.detectChanges();
      }
    });
  }

  get slotGroups(): any[] {
    const list: any[] = this.dash?.timeline || [];
    return this.slots.map(s => ({ ...s, items: list.filter(i => i.doseSlot === s.key) })).filter(g => g.items.length > 0);
  }

  shiftDate(delta: number): void {
    const d = new Date(this.selectedDate + 'T12:00:00');
    d.setDate(d.getDate() + delta);
    this.selectedDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    this.loadDashboard();
  }

  markDose(item: any, status: 'PRIS' | 'OUBLIE'): void {
    this.http.post<any>(`${environment.apiUrl}/api/medication-tracker/dose`, {
      patientId: this.userId,
      prescriptionId: item.prescriptionId,
      medicament: item.medicament,
      doseSlot: item.doseSlot,
      scheduledDate: this.selectedDate,
      status
    }).subscribe({
      next: d => {
        this.dash = d;
        this.flash(`${item.medicament} marqué : ${status === 'PRIS' ? 'Pris' : 'Oublié'}`);
      }
    });
  }

  sendManualReminder(): void {
    this.sendingMail = true;
    this.http.post<any>(`${environment.apiUrl}/api/medication-tracker/patient/${this.userId}/send-reminder`, {}).subscribe({
      next: res => {
        this.sendingMail = false;
        if (res?.email) { this.emails = [res.email, ...this.emails]; this.pickEmail(res.email); }
        this.flash(res?.message || 'E-mail de rappel envoyé.');
      },
      error: err => { this.sendingMail = false; this.flash(err?.error?.message || 'Aucune ordonnance active.'); }
    });
  }

  requestRenewal(tr: any): void {
    this.http.post<any>(`${environment.apiUrl}/api/medication-tracker/renewals`, {
      prescriptionId: tr.prescriptionId,
      note: 'Demande mobile en 1 clic.'
    }).subscribe({
      next: req => {
        tr.renewalStatus = req?.status || 'EN_ATTENTE';
        this.flash(`Demande transmise à Dr. ${tr.medecinNom}`);
      }
    });
  }

  openEmailSheet(): void {
    this.showEmails = true;
    if (this.emails.length && !this.selectedEmail) this.pickEmail(this.emails[0]);
  }

  pickEmail(em: any): void {
    this.selectedEmail = em;
    this.safeEmailHtml = this.sanitizer.bypassSecurityTrustHtml(em?.htmlBody || '<p>Aucun contenu HTML</p>');
    this.cdr.detectChanges();
  }

  private flash(msg: string): void {
    this.toast = msg;
    this.cdr.detectChanges();
    setTimeout(() => { this.toast = ''; this.cdr.detectChanges(); }, 3400);
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }
}

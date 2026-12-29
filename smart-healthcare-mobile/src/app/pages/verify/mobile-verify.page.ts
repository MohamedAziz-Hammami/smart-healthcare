import { Component, ElementRef, OnDestroy, OnInit, ViewChild, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { IconComponent } from '../../shared/icon.component';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-mobile-verify',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="mv-page">
      <div class="mv-head">
        <button type="button" class="mv-back" (click)="goBack()" aria-label="Retour">
          <app-icon name="chevron-left" [size]="20"></app-icon>
        </button>
        <div>
          <span class="mv-tag">PORTAIL CRYPTOGRAPHIQUE</span>
          <h2>Vérification QR Médical</h2>
        </div>
      </div>

      <div class="mv-body">
        <div class="m-card mv-card">
          <div class="mv-seg">
            <button type="button" [class.active]="kind === 'rx'" (click)="kind = 'rx'; result = null">Ordonnance (SH-RX)</button>
            <button type="button" [class.active]="kind === 'id'" (click)="kind = 'id'; result = null">Passeport Santé (SH-ID)</button>
          </div>

          <div class="mv-input-row">
            <input type="text" class="m-input" [(ngModel)]="code" [placeholder]="kind === 'rx' ? 'SH-RX-XXXX-XXXX-XXXX' : 'SH-ID-XXXX-XXXX-XXXX'" />
            <button type="button" class="m-btn m-btn-primary" (click)="verify()" [disabled]="loading || !code.trim()">
              <app-icon name="search" [size]="17"></app-icon>
            </button>
          </div>

          <button type="button" class="m-btn m-btn-teal" style="width:100%" (click)="toggleScanner()">
            <app-icon name="qr-code" [size]="18"></app-icon>
            <span>{{ scanning ? 'Arrêter la caméra' : 'Scanner un QR code par caméra' }}</span>
          </button>

          <div class="mv-cam-box" *ngIf="scanning">
            <video #scanVideo autoplay playsinline muted></video>
            <div class="mv-cam-reticle"><div class="mv-cam-laser"></div></div>
            <span class="mv-cam-hint">{{ scanHint }}</span>
          </div>
        </div>

        <div class="m-card mv-res" *ngIf="result">
          <div class="mv-verdict" [ngClass]="result.authentic && (result.verdict === 'VALID' || result.verdict === 'ACTIVE') ? 'ok' : 'bad'">
            <app-icon [name]="result.authentic ? 'shield-check' : 'alert-triangle'" [size]="20"></app-icon>
            <div>
              <strong>{{ result.verdict }}</strong>
              <p>{{ result.message }}</p>
            </div>
          </div>

          <ng-container *ngIf="kind === 'rx' && result.found">
            <div class="mv-row"><span>Prescripteur</span><strong>Dr. {{ result.medecinNom }} ({{ result.specialite }})</strong></div>
            <div class="mv-row"><span>Patient</span><strong>{{ result.patientNomMasked }}</strong></div>
            <div class="mv-row"><span>Validité</span><strong>{{ result.date }} -> {{ result.expiresAt }}</strong></div>
            <div class="mv-meds" *ngIf="result.medicaments?.length">
              <span class="m-pill m-pill-blue" *ngFor="let m of result.medicaments">{{ m }}</span>
            </div>
            <div *ngIf="result.verdict === 'VALID'" class="mv-dispense">
              <input type="text" class="m-input" [(ngModel)]="pharmacyName" placeholder="Nom de l'officine / pharmacie" />
              <button type="button" class="m-btn m-btn-success" style="width:100%" (click)="dispense()">
                <app-icon name="check-circle" [size]="17"></app-icon>
                <span>Valider délivrance en pharmacie</span>
              </button>
            </div>
          </ng-container>

          <ng-container *ngIf="kind === 'id' && result.found && result.verdict === 'ACTIVE'">
            <div class="mv-row"><span>Patient</span><strong>{{ result.patientNom }}</strong></div>
            <div class="mv-row"><span>Groupe sanguin</span><strong>{{ result.bloodGroup || '—' }}</strong></div>
            <div class="mv-row"><span>Allergies</span><strong>{{ result.allergies || 'Aucune' }}</strong></div>
            <div class="mv-row"><span>Antécédents</span><strong>{{ result.antecedents || 'Aucun' }}</strong></div>
            <div class="mv-row"><span>Traitement</span><strong>{{ result.traitementActuel || 'Aucun' }}</strong></div>
            <div class="mv-row" *ngIf="result.emergencyContactName">
              <span>Contact urgence</span><strong>{{ result.emergencyContactName }} · {{ result.emergencyContactPhone }}</strong>
            </div>
          </ng-container>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host{display:block;height:100%;overflow:hidden}
    .mv-page{height:100%;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-y:contain;background:var(--sh-bg);padding-bottom:calc(44px + env(safe-area-inset-bottom,0px))}
    .mv-head{display:flex;align-items:center;gap:12px;padding:calc(18px + env(safe-area-inset-top,0px)) 16px 24px;background:linear-gradient(135deg,#4338CA 0%,#4F46E5 50%,#0EA5E9 100%);color:#fff;border-radius:0 0 30px 30px;box-shadow:0 16px 34px -10px rgba(79,70,229,.35)}
    .mv-back{width:40px;height:40px;border-radius:13px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.16);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer}
    .mv-tag{font-size:9.5px;font-weight:800;letter-spacing:.12em;color:rgba(255,255,255,.85)}
    .mv-head h2{margin:2px 0 0;font-size:19px;font-weight:800}
    .mv-body{max-width:500px;margin:-12px auto 0;padding:0 14px;display:flex;flex-direction:column;gap:14px}
    .mv-card,.mv-res{padding:18px;display:flex;flex-direction:column;gap:13px;border-radius:26px}
    .mv-seg{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:4px;border-radius:15px;background:#F1F5F9}
    .mv-seg button{border:none;min-height:38px;border-radius:11px;background:transparent;font-weight:700;font-size:12.5px;color:#64748B;cursor:pointer;transition:all .18s ease}
    .mv-seg button.active{background:#FFFFFF;color:#4F46E5;font-weight:800;box-shadow:0 4px 12px rgba(15,23,42,.08)}
    .mv-input-row{display:flex;gap:8px}
    .mv-cam-box{position:relative;border-radius:18px;overflow:hidden;background:#050A14;border:1px solid rgba(0,229,192,.35)}
    .mv-cam-box video{width:100%;max-height:240px;object-fit:cover;display:block}
    .mv-cam-reticle{position:absolute;inset:18px 28px 42px;border:2px solid rgba(0,229,192,.65);border-radius:16px;pointer-events:none;overflow:hidden;box-shadow:inset 0 0 24px rgba(0,229,192,.16)}
    .mv-cam-laser{position:absolute;left:0;right:0;height:2px;background:linear-gradient(90deg,transparent,#00E5C0,transparent);box-shadow:0 0 12px #00E5C0;animation:mvSweep 2.2s ease-in-out infinite}
    @keyframes mvSweep{0%,100%{top:8%}50%{top:90%}}
    .mv-cam-hint{display:block;padding:8px;text-align:center;font-size:12px;color:#5EEAD4;background:rgba(5,10,20,.85)}
    .mv-verdict{display:flex;align-items:flex-start;gap:10px;padding:13px;border-radius:16px}
    .mv-verdict.ok{background:var(--sh-emerald-soft);color:var(--sh-emerald);border:1px solid #A7F3D0}
    .mv-verdict.bad{background:var(--sh-amber-soft);color:var(--sh-amber);border:1px solid #FDE68A}
    .mv-verdict p{margin:2px 0 0;font-size:12.5px}
    .mv-row{display:flex;justify-content:space-between;gap:12px;font-size:13px;padding:7px 0;border-bottom:1px solid var(--sh-border)}
    .mv-row span{color:var(--sh-text-muted)}
    .mv-meds{display:flex;flex-wrap:wrap;gap:6px}
    .mv-dispense{display:flex;flex-direction:column;gap:8px;margin-top:6px}
  `]
})
export class MobileVerifyPage implements OnInit, OnDestroy {
  @ViewChild('scanVideo') scanVideo?: ElementRef<HTMLVideoElement>;

  kind: 'rx' | 'id' = 'rx';
  code = '';
  pharmacyName = 'Pharmacie Centrale Tunis';
  loading = false;
  result: any = null;

  scanning = false;
  scanHint = 'Placez le code QR face à la caméra...';
  private stream: MediaStream | null = null;
  private scanTimer: any = null;

  constructor(private http: HttpClient, private route: ActivatedRoute, private router: Router, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.route.queryParams.subscribe(p => {
      if (p['rx']) { this.kind = 'rx'; this.code = p['rx']; this.verify(); }
      else if (p['id']) { this.kind = 'id'; this.code = p['id']; this.verify(); }
    });
  }

  verify(): void {
    const c = this.code.trim().toUpperCase();
    if (!c) return;
    if (c.startsWith('SH-ID')) this.kind = 'id';
    else if (c.startsWith('SH-RX')) this.kind = 'rx';
    this.loading = true;
    const ep = this.kind === 'rx' ? `prescription/${c}` : `passport/${c}`;
    this.http.get<any>(`${environment.apiUrl}/api/verify/${ep}`).subscribe({
      next: r => { this.loading = false; this.result = r; this.cdr.detectChanges(); },
      error: () => { this.loading = false; this.cdr.detectChanges(); }
    });
  }

  dispense(): void {
    if (!this.result?.code) return;
    this.http.post<any>(`${environment.apiUrl}/api/verify/prescription/${this.result.code}/dispense`, {
      pharmacyName: this.pharmacyName || 'Pharmacie Officinale'
    }).subscribe({ next: r => { this.result = r; this.cdr.detectChanges(); } });
  }

  async toggleScanner(): Promise<void> {
    if (this.scanning) { this.stopScanner(); return; }
    if (!navigator?.mediaDevices?.getUserMedia) {
      this.scanHint = 'Caméra indisponible sur ce navigateur.';
      return;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      this.scanning = true;
      this.cdr.detectChanges();
      setTimeout(() => {
        if (this.scanVideo?.nativeElement) this.scanVideo.nativeElement.srcObject = this.stream;
        this.startBarcodeLoop();
      }, 100);
    } catch {
      this.scanning = false;
    }
  }

  private startBarcodeLoop(): void {
    const ctor = (window as any).BarcodeDetector;
    if (!ctor) {
      this.scanHint = 'Caméra active. Saisissez le code ci-dessus si la détection auto n’est pas supportée.';
      return;
    }
    const detector = new ctor({ formats: ['qr_code'] });
    this.scanTimer = setInterval(async () => {
      if (!this.scanning || !this.scanVideo?.nativeElement) return;
      try {
        const codes = await detector.detect(this.scanVideo.nativeElement);
        if (codes?.length && codes[0].rawValue) {
          this.handleScannedPayload(codes[0].rawValue);
        }
      } catch {}
    }, 450);
  }

  private handleScannedPayload(raw: string): void {
    this.stopScanner();
    const rxMatch = raw.match(/SH-RX-[A-Z0-9-]+/i);
    const idMatch = raw.match(/SH-ID-[A-Z0-9-]+/i);
    if (rxMatch) { this.kind = 'rx'; this.code = rxMatch[0].toUpperCase(); }
    else if (idMatch) { this.kind = 'id'; this.code = idMatch[0].toUpperCase(); }
    else this.code = raw.trim();
    this.verify();
  }

  private stopScanner(): void {
    this.scanning = false;
    if (this.scanTimer) { clearInterval(this.scanTimer); this.scanTimer = null; }
    this.stream?.getTracks().forEach(t => t.stop());
    this.stream = null;
  }

  goBack(): void {
    window.history.length > 1 ? window.history.back() : this.router.navigate(['/login']);
  }

  ngOnDestroy(): void {
    this.stopScanner();
  }
}

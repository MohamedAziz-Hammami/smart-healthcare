import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { AuthSessionService } from '../../core/auth-session.service';
import { IconComponent } from '../../shared/icon.component';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-mobile-auth',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  template: `
    <div class="ma-shell">
      <div class="ma-hero">
        <div class="ma-hero-top">
          <div class="ma-brand">
            <div class="ma-logo"><app-icon name="heart-pulse" [size]="22"></app-icon></div>
            <div>
              <span class="ma-brand-tag">MOBILE EDITION</span>
              <h1>SmartHealthCare</h1>
            </div>
          </div>
          <div class="ma-hero-btns">
            <button type="button" class="ma-ghost" (click)="goWelcome()" aria-label="Présentation">
              <app-icon name="layers" [size]="18"></app-icon>
            </button>
            <button type="button" class="ma-ghost" (click)="goVerify()" aria-label="Scanner QR">
              <app-icon name="qr-code" [size]="18"></app-icon>
            </button>
            <button type="button" class="ma-ghost" (click)="openServerSheet()" aria-label="Serveur API">
              <app-icon name="settings" [size]="18"></app-icon>
            </button>
          </div>
        </div>
        <p class="ma-hero-sub">Espace Patient &amp; Cabinet Médecin — Pilulier IA, Téléconsultation HD &amp; Ordonnances QR</p>

        <div class="ma-seg" *ngIf="mode !== 'forgot'">
          <button type="button" [class.active]="mode === 'login'" (click)="switchMode('login')">Connexion</button>
          <button type="button" [class.active]="mode === 'signup'" (click)="switchMode('signup')">Créer un compte</button>
        </div>
      </div>

      <div class="ma-body">
        <!-- LOGIN -->
        <form *ngIf="mode === 'login'" class="m-card ma-card" (ngSubmit)="onLogin()">
          <div>
            <span class="ma-card-kicker">ACCÈS SÉCURISÉ</span>
            <h2>Bon retour</h2>
            <p class="ma-desc">Connectez-vous à votre dossier ou cabinet médical</p>
          </div>

          <div class="ma-field">
            <label>Adresse e-mail</label>
            <div class="ma-in-ic">
              <app-icon name="mail" [size]="16"></app-icon>
              <input type="email" class="m-input" [(ngModel)]="loginEmail" name="loginEmail" placeholder="exemple@email.com" required />
            </div>
          </div>

          <div class="ma-field">
            <label>Mot de passe</label>
            <div class="ma-pw-wrap">
              <div class="ma-in-ic">
                <app-icon name="shield-check" [size]="16"></app-icon>
                <input [type]="showPw ? 'text' : 'password'" class="m-input" [(ngModel)]="loginPassword" name="loginPassword" placeholder="Votre mot de passe" required />
              </div>
              <button type="button" class="ma-pw-btn" (click)="showPw = !showPw">
                <app-icon [name]="showPw ? 'eye-off' : 'eye'" [size]="17"></app-icon>
              </button>
            </div>
          </div>

          <div class="ma-alert ma-err" *ngIf="errorMsg">
            <div>{{ errorMsg }}</div>
            <button *ngIf="networkError" type="button" class="ma-err-cfg" (click)="openServerSheet()">
              Configurer l'URL Cloud ou IP du serveur
            </button>
          </div>
          <div class="ma-alert ma-ok" *ngIf="successMsg">{{ successMsg }}</div>

          <button type="submit" class="m-btn m-btn-primary ma-submit" [disabled]="busy">
            <app-icon [name]="busy ? 'refresh' : 'check-circle'" [size]="17"></app-icon>
            <span>{{ busy ? 'Connexion...' : 'Se connecter' }}</span>
          </button>

          <div class="ma-links">
            <button type="button" class="ma-link-btn" (click)="switchMode('forgot')">Mot de passe oublié ?</button>
            <button type="button" class="ma-link-btn" (click)="goVerify()">Vérifier un QR pharmacie</button>
          </div>

          <button type="button" class="ma-host-pill" (click)="openServerSheet()">
            <app-icon name="wifi" [size]="14"></app-icon>
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Serveur : {{ currentApiUrl }}</span>
            <strong style="margin-left:auto;flex-shrink:0">Modifier</strong>
          </button>
        </form>

        <!-- FORGOT / RESET PASSWORD -->
        <div *ngIf="mode === 'forgot'" class="m-card ma-card">
          <div class="ma-row-head">
            <button type="button" class="ma-back-sm" (click)="switchMode('login')">
              <app-icon name="chevron-left" [size]="18"></app-icon>
            </button>
            <h2>Réinitialiser le mot de passe</h2>
          </div>

          <div *ngIf="!resetTokenReceived" style="display:flex;flex-direction:column;gap:12px">
            <p class="ma-desc">Saisissez votre adresse e-mail pour générer un jeton de récupération.</p>
            <div class="ma-field">
              <label>E-mail</label>
              <input type="email" class="m-input" [(ngModel)]="forgotEmail" placeholder="votre@email.com" />
            </div>
            <div class="ma-alert ma-err" *ngIf="errorMsg">{{ errorMsg }}</div>
            <button type="button" class="m-btn m-btn-primary ma-submit" [disabled]="busy" (click)="requestReset()">
              <span>Générer le jeton</span>
            </button>
          </div>

          <div *ngIf="resetTokenReceived" style="display:flex;flex-direction:column;gap:12px">
            <p class="ma-desc">Jeton prêt. Choisissez votre nouveau mot de passe :</p>
            <div class="ma-field">
              <label>Jeton</label>
              <input type="text" class="m-input" [(ngModel)]="resetToken" />
            </div>
            <div class="ma-field">
              <label>Nouveau mot de passe</label>
              <input type="password" class="m-input" [(ngModel)]="resetNewPw" placeholder="Min. 6 caractères" />
            </div>
            <div class="ma-alert ma-err" *ngIf="errorMsg">{{ errorMsg }}</div>
            <div class="ma-alert ma-ok" *ngIf="successMsg">{{ successMsg }}</div>
            <button type="button" class="m-btn m-btn-success ma-submit" [disabled]="busy" (click)="confirmReset()">
              <span>Valider le nouveau mot de passe</span>
            </button>
          </div>
        </div>

        <!-- 3-STEP SLIDING REGISTRATION WIZARD -->
        <div *ngIf="mode === 'signup'" class="m-card ma-card">
          <div class="ma-wiz-head">
            <div>
              <span class="ma-card-kicker">ÉTAPE {{ regStep }} SUR 3</span>
              <h2>{{ regStep === 1 ? 'Profil & Coordonnées' : regStep === 2 ? 'Identité & Sécurité' : reg.role === 'MEDECIN' ? 'Diplôme IA & Cabinet' : 'Profil Santé' }}</h2>
            </div>
            <div class="ma-wiz-dots">
              <button type="button" *ngFor="let st of [1,2,3]" [class.active]="regStep === st" [class.done]="regStep > st" (click)="jumpStep(st)">{{ st }}</button>
            </div>
          </div>

          <div class="ma-wiz-bar"><div [style.width.%]="(regStep / 3) * 100"></div></div>

          <!-- SLIDE VIEWPORT -->
          <div class="ma-wiz-viewport">
            <div class="ma-wiz-track" [style.transform]="'translateX(-' + ((regStep - 1) * 100) + '%)'">
              <!-- STEP 1: ROLE + CONTACT -->
              <div class="ma-wiz-slide">
                <div class="ma-role-grid">
                  <button type="button" class="ma-role-card" [class.active]="reg.role === 'PATIENT'" (click)="reg.role = 'PATIENT'">
                    <div class="ma-rc-ic"><app-icon name="user" [size]="19"></app-icon></div>
                    <strong>Patient</strong>
                    <span>RDV, Pilulier &amp; IA</span>
                  </button>
                  <button type="button" class="ma-role-card" [class.active]="reg.role === 'MEDECIN'" (click)="reg.role = 'MEDECIN'">
                    <div class="ma-rc-ic"><app-icon name="stethoscope" [size]="19"></app-icon></div>
                    <strong>Médecin</strong>
                    <span>Agenda, Rx &amp; Appels</span>
                  </button>
                </div>

                <div class="ma-field">
                  <label>Nom complet *</label>
                  <input type="text" class="m-input" [(ngModel)]="reg.nom" name="rNom" placeholder="Nom et prénom" />
                </div>
                <div class="ma-field">
                  <label>Adresse e-mail *</label>
                  <input type="email" class="m-input" [(ngModel)]="reg.email" name="rEmail" placeholder="email@exemple.com" />
                </div>
                <div class="ma-field">
                  <label>Téléphone *</label>
                  <input type="tel" class="m-input" [(ngModel)]="reg.telephone" name="rTel" placeholder="+216 XX XXX XXX" />
                </div>
              </div>

              <!-- STEP 2: SEX, DOB, PASSWORDS -->
              <div class="ma-wiz-slide">
                <div class="ma-field">
                  <label>Sexe *</label>
                  <div class="ma-pill-pick">
                    <button type="button" [class.active]="reg.sexe === 'Homme'" (click)="reg.sexe = 'Homme'">Homme</button>
                    <button type="button" [class.active]="reg.sexe === 'Femme'" (click)="reg.sexe = 'Femme'">Femme</button>
                  </div>
                </div>

                <div class="ma-field">
                  <label>Date de naissance (18+ ans) *</label>
                  <input type="date" class="m-input" [(ngModel)]="reg.dateNaissance" name="rDob" />
                </div>

                <div class="ma-field">
                  <label>Mot de passe * (8+ car., Maj, chiffre, symbole)</label>
                  <input type="password" class="m-input" [(ngModel)]="reg.motDePasse" name="rPw" placeholder="Ex : Sante2026@" />
                </div>

                <div class="ma-field">
                  <label>Confirmer le mot de passe *</label>
                  <input type="password" class="m-input" [(ngModel)]="reg.confirmPw" name="rPw2" placeholder="Ressaisir le mot de passe" />
                </div>
              </div>

              <!-- STEP 3: CLINICAL OR DOCTOR DIPLOMA -->
              <div class="ma-wiz-slide">
                <ng-container *ngIf="reg.role === 'PATIENT'">
                  <div class="ma-field">
                    <label>Ville / Adresse *</label>
                    <input type="text" class="m-input" [(ngModel)]="reg.adresse" name="rAdr" placeholder="Ex : Tunis, Centre Urbain" />
                  </div>
                  <div class="ma-field">
                    <label>Groupe sanguin</label>
                    <div class="ma-blood-grid">
                      <button type="button" *ngFor="let g of bloodGroups" [class.active]="reg.groupeSanguin === g" (click)="reg.groupeSanguin = g">
                        {{ g }}
                      </button>
                    </div>
                  </div>
                </ng-container>

                <ng-container *ngIf="reg.role === 'MEDECIN'">
                  <div class="ma-field">
                    <label>Spécialité médicale *</label>
                    <select class="m-select" [(ngModel)]="reg.specialite" name="rSpec">
                      <option value="">Choisir une spécialité...</option>
                      <option *ngFor="let s of specialites" [value]="s">{{ s }}</option>
                    </select>
                  </div>

                  <div class="ma-grid-2">
                    <div class="ma-field">
                      <label>Expérience (ans)</label>
                      <input type="number" min="0" max="60" class="m-input" [(ngModel)]="reg.anneesExperience" name="rExp" />
                    </div>
                    <div class="ma-field">
                      <label>Cabinet *</label>
                      <input type="text" class="m-input" [(ngModel)]="reg.adresseCabinet" name="rCab" placeholder="Adresse cabinet" />
                    </div>
                  </div>

                  <div class="ma-field">
                    <label>Diplôme médical (IA DocGuard) *</label>
                    <input type="file" #dipFile (change)="onDiplomaPicked($event)" accept=".pdf,.jpg,.jpeg,.png" hidden />
                    <button type="button" class="ma-upload-box" (click)="dipFile.click()">
                      <app-icon name="upload" [size]="20"></app-icon>
                      <div>
                        <strong>{{ diplomaFileName || 'Importer votre diplôme' }}</strong>
                        <span>Format PDF, JPG ou PNG · Analyse IA automatique</span>
                      </div>
                    </button>
                  </div>
                </ng-container>
              </div>
            </div>
          </div>

          <div class="ma-alert ma-err" *ngIf="errorMsg">
            <div>{{ errorMsg }}</div>
            <button *ngIf="networkError" type="button" class="ma-err-cfg" (click)="openServerSheet()">
              Configurer l'URL Cloud ou IP du serveur
            </button>
          </div>
          <div class="ma-alert ma-ok" *ngIf="successMsg">{{ successMsg }}</div>

          <div class="ma-wiz-nav">
            <button *ngIf="regStep > 1" type="button" class="m-btn m-btn-outline" style="flex:1" (click)="prevStep()">
              <app-icon name="chevron-left" [size]="16"></app-icon>
              <span>Précédent</span>
            </button>
            <button *ngIf="regStep < 3" type="button" class="m-btn m-btn-primary" style="flex:2" (click)="nextStep()">
              <span>Suivant ({{ regStep }}/3)</span>
              <app-icon name="arrow-right" [size]="16"></app-icon>
            </button>
            <button *ngIf="regStep === 3" type="button" class="m-btn m-btn-primary" style="flex:2" [disabled]="busy" (click)="onSignup()">
              <app-icon [name]="busy ? 'refresh' : 'check-circle'" [size]="17"></app-icon>
              <span>{{ busy ? 'Création...' : 'Créer mon compte' }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- SERVER HOST SHEET (CLOUD URL OR LAN IP / EMULATOR) -->
    <div class="m-sheet-backdrop" *ngIf="showServerSheet" (click)="showServerSheet = false">
      <div class="m-sheet" (click)="$event.stopPropagation()">
        <div class="m-sheet-handle"></div>
        <h3>Serveur Backend (Cloud ou Local)</h3>
        <p style="font-size:12.5px;color:var(--sh-text-muted);margin:4px 0 10px">
          Collez une <strong>URL Cloud HTTPS</strong> (ex : <code>https://smarthealth-api.onrender.com</code>) pour être indépendant de votre PC, ou une IP Wi-Fi (<code>192.168.1.14</code>) / Émulateur (<code>10.0.2.2</code>).
        </p>
        <div class="ma-presets">
          <button type="button" class="ma-preset" (click)="pickHostPreset('https://smarthealthcare-backend-lm9a.onrender.com')">Cloud Render (Indépendant)</button>
          <button type="button" class="ma-preset" (click)="pickHostPreset('192.168.1.14')">Wi-Fi PC (192.168.1.14)</button>
          <button type="button" class="ma-preset" (click)="pickHostPreset('10.0.2.2')">Émulateur (10.0.2.2)</button>
        </div>
        <input type="text" class="m-input" [(ngModel)]="serverHostInput" placeholder="https://mon-serveur.onrender.com ou 192.168.1.14" />
        <p style="font-size:11.5px;color:var(--sh-primary);margin-top:8px;word-break:break-all">Actif : {{ currentApiUrl }}</p>
        <div *ngIf="serverTestMsg" class="ma-alert" [class.ma-ok]="serverTestOk" [class.ma-err]="!serverTestOk" style="margin-top:8px">
          {{ serverTestMsg }}
        </div>
        <div style="display:flex;gap:8px;margin-top:14px">
          <button type="button" class="m-btn m-btn-outline" style="flex:1" (click)="testServerHost()" [disabled]="testingServer">
            {{ testingServer ? 'Test...' : 'Tester' }}
          </button>
          <button type="button" class="m-btn m-btn-outline" (click)="clearServerHost()">Auto</button>
          <button type="button" class="m-btn m-btn-primary" style="flex:1.2" (click)="saveServerHost()">Enregistrer</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host{display:block;height:100%;overflow:hidden}
    .ma-shell{
      height:100%;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-y:contain;
      background:var(--sh-bg);padding-bottom:calc(48px + env(safe-area-inset-bottom,0px));
    }
    .ma-hero{
      position:relative;overflow:hidden;
      background:linear-gradient(155deg,#050A14 0%,#0E1D3A 55%,#0C4A5E 100%);
      color:#fff;padding:calc(22px + env(safe-area-inset-top,0px)) 18px 28px;
      border-radius:0 0 34px 34px;box-shadow:0 18px 40px -10px rgba(5,10,20,.45);
    }
    .ma-hero::before{
      content:'';position:absolute;width:190px;height:190px;right:-40px;top:-60px;border-radius:50%;
      background:radial-gradient(circle,rgba(0,229,192,.26) 0%,transparent 70%);pointer-events:none;
    }
    .ma-hero-top{position:relative;z-index:2;display:flex;align-items:center;justify-content:space-between;gap:12px}
    .ma-brand{display:flex;align-items:center;gap:11px}
    .ma-logo{width:44px;height:44px;border-radius:14px;background:linear-gradient(135deg,#00E5C0,#2563EB);color:#050A14;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 20px rgba(0,229,192,.3)}
    .ma-brand-tag{display:block;font-size:9px;font-weight:800;letter-spacing:.14em;color:#5EEAD4}
    .ma-brand h1{margin:0;font-size:21px;font-weight:800}
    .ma-hero-btns{display:flex;gap:7px}
    .ma-ghost{width:38px;height:38px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.08);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;backdrop-filter:blur(8px)}
    .ma-hero-sub{position:relative;z-index:2;margin:11px 0 16px;font-size:12.5px;color:#CBD5E1;line-height:1.45}
    .ma-seg{position:relative;z-index:2;display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:5px;border-radius:16px;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.12)}
    .ma-seg button{border:none;min-height:40px;border-radius:12px;background:transparent;color:rgba(255,255,255,.78);font-weight:700;font-size:13.5px;cursor:pointer;transition:all .18s ease}
    .ma-seg button.active{background:linear-gradient(135deg,#00E5C0,#38BDF8);color:#050A14;font-weight:800;box-shadow:0 6px 16px rgba(0,229,192,.3)}

    .ma-body{position:relative;z-index:3;max-width:480px;margin:-14px auto 0;padding:0 15px}
    .ma-card{padding:20px;display:flex;flex-direction:column;gap:14px;border-radius:28px;box-shadow:0 20px 44px -14px rgba(6,11,22,.16)}
    .ma-card-kicker{display:block;font-size:10px;font-weight:800;letter-spacing:.12em;color:var(--sh-mint);margin-bottom:2px}
    .ma-card h2{margin:0;font-size:20px;font-weight:800}
    .ma-desc{margin:2px 0 0;font-size:12.5px;color:var(--sh-text-muted)}

    .ma-field{display:flex;flex-direction:column;gap:5px}
    .ma-field label{font-size:12px;font-weight:700;color:var(--sh-text-secondary)}
    .ma-in-ic{position:relative;display:flex;align-items:center}
    .ma-in-ic app-icon{position:absolute;left:13px;color:var(--sh-text-muted);pointer-events:none}
    .ma-in-ic .m-input{padding-left:38px}
    .ma-pw-wrap{position:relative}
    .ma-pw-wrap .m-input{padding-right:42px}
    .ma-pw-btn{position:absolute;right:8px;top:50%;transform:translateY(-50%);border:none;background:transparent;color:var(--sh-text-muted);cursor:pointer;display:flex}

    .ma-submit{width:100%;min-height:48px;font-size:14.5px}
    .ma-alert{padding:10px 12px;border-radius:14px;font-size:12.5px;font-weight:700}
    .ma-err{background:var(--sh-rose-soft);color:var(--sh-rose);border:1px solid #FECDD3}
    .ma-err-cfg{margin-top:8px;width:100%;padding:8px 10px;border-radius:10px;border:1px solid #FDA4AF;background:#fff;color:#BE123C;font-weight:800;font-size:12px;cursor:pointer}
    .ma-ok{background:var(--sh-emerald-soft);color:var(--sh-emerald);border:1px solid #A7F3D0}

    .ma-links{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}
    .ma-link-btn{border:none;background:transparent;color:var(--sh-primary);font-size:12.5px;font-weight:700;cursor:pointer;padding:4px 0}
    .ma-host-pill{display:flex;align-items:center;gap:7px;width:100%;padding:10px 12px;border-radius:14px;border:1px dashed #CBD5E1;background:#F8FAFC;color:var(--sh-text-secondary);font-size:11.5px;font-weight:700;cursor:pointer}
    .ma-host-pill strong{color:var(--sh-mint)}
    .ma-presets{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 10px}
    .ma-preset{padding:7px 11px;border-radius:999px;border:1px solid var(--sh-border);background:#F1F5F9;color:var(--sh-text);font-size:11.5px;font-weight:700;cursor:pointer}

    .ma-row-head{display:flex;align-items:center;gap:10px}
    .ma-back-sm{width:34px;height:34px;border-radius:11px;border:1px solid var(--sh-border);background:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer}

    .ma-wiz-head{display:flex;justify-content:space-between;align-items:center;gap:10px}
    .ma-wiz-dots{display:flex;gap:6px}
    .ma-wiz-dots button{
      width:30px;height:30px;border-radius:999px;border:1.5px solid var(--sh-border);background:#F8FAFC;
      color:var(--sh-text-muted);font-size:12px;font-weight:800;cursor:pointer;transition:all .2s ease;
    }
    .ma-wiz-dots button.active{background:#060B16;border-color:#060B16;color:#00E5C0;box-shadow:0 6px 14px rgba(6,11,22,.28)}
    .ma-wiz-dots button.done{background:var(--sh-teal-soft);border-color:var(--sh-mint);color:#0F766E}
    .ma-wiz-bar{height:5px;border-radius:999px;background:#E2E8F0;overflow:hidden}
    .ma-wiz-bar div{height:100%;background:linear-gradient(90deg,#00E5C0,#2563EB);border-radius:999px;transition:width .28s cubic-bezier(.22,1,.36,1)}
    .ma-wiz-viewport{overflow:hidden;width:100%}
    .ma-wiz-track{display:flex;width:100%;transition:transform .32s cubic-bezier(.22,1,.36,1);align-items:flex-start}
    .ma-wiz-slide{flex:0 0 100%;width:100%;display:flex;flex-direction:column;gap:12px;padding:2px 1px}
    .ma-wiz-nav{display:flex;gap:8px;padding-top:4px}

    .ma-role-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .ma-role-card{
      padding:13px;border-radius:18px;border:1.5px solid var(--sh-border);background:#F8FAFC;
      display:flex;flex-direction:column;align-items:flex-start;gap:4px;cursor:pointer;text-align:left;color:var(--sh-text);transition:all .16s ease;
    }
    .ma-rc-ic{width:36px;height:36px;border-radius:11px;background:#E2E8F0;color:#334155;display:flex;align-items:center;justify-content:center;margin-bottom:2px}
    .ma-role-card.active{border-color:#060B16;background:linear-gradient(145deg,#070D19,#112447);color:#FFFFFF;box-shadow:0 12px 24px -8px rgba(7,13,25,.35)}
    .ma-role-card.active .ma-rc-ic{background:#00E5C0;color:#050A14}
    .ma-role-card span{font-size:11.5px;color:var(--sh-text-muted)}
    .ma-role-card.active span{color:#CBD5E1}

    .ma-pill-pick{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    .ma-pill-pick button{min-height:44px;border-radius:13px;border:1.5px solid var(--sh-border);background:#F8FAFC;font-weight:700;font-size:13.5px;cursor:pointer}
    .ma-pill-pick button.active{border-color:#060B16;background:#060B16;color:#00E5C0}

    .ma-blood-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
    .ma-blood-grid button{min-height:42px;border-radius:12px;border:1.5px solid var(--sh-border);background:#F8FAFC;font-weight:800;font-size:13px;cursor:pointer}
    .ma-blood-grid button.active{border-color:var(--sh-rose);background:var(--sh-rose-soft);color:var(--sh-rose)}

    .ma-upload-box{
      width:100%;padding:14px;border-radius:16px;border:1.5px dashed #0D9488;background:#F0FDFA;
      color:#0F766E;display:flex;align-items:center;gap:12px;text-align:left;cursor:pointer;
    }
    .ma-upload-box strong{display:block;font-size:13px}
    .ma-upload-box span{font-size:11.5px;color:var(--sh-text-muted)}

    .ma-grid-2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    @media(max-width:360px){.ma-grid-2{grid-template-columns:1fr}}
  `]
})
export class MobileAuthPage implements OnInit {
  mode: 'login' | 'signup' | 'forgot' = 'login';
  regStep: 1 | 2 | 3 = 1;

  loginEmail = '';
  loginPassword = '';
  showPw = false;
  busy = false;
  errorMsg = '';
  successMsg = '';
  networkError = false;

  forgotEmail = '';
  resetTokenReceived = false;
  resetToken = '';
  resetNewPw = '';

  reg: any = {
    role: 'PATIENT', nom: '', email: '', telephone: '', sexe: '', dateNaissance: '',
    motDePasse: '', confirmPw: '', adresse: '', groupeSanguin: '',
    specialite: '', anneesExperience: 5, adresseCabinet: ''
  };
  diplomaFile: File | null = null;
  diplomaFileName = '';

  showServerSheet = false;
  serverHostInput = '';
  testingServer = false;
  serverTestMsg = '';
  serverTestOk = false;

  readonly bloodGroups = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
  readonly specialites = [
    'Cardiologie', 'Dermatologie', 'Endocrinologie', 'Gastro-entérologie',
    'Gynécologie', 'Médecine générale', 'Neurologie', 'Ophtalmologie',
    'ORL', 'Orthopédie', 'Pédiatrie', 'Pneumologie', 'Psychiatrie', 'Rhumatologie', 'Urologie'
  ];

  constructor(
    private http: HttpClient,
    private router: Router,
    private session: AuthSessionService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    if (typeof localStorage !== 'undefined') {
      this.serverHostInput = localStorage.getItem('sh_server_host') || '';
    }
    const existing = this.session.current;
    if (existing?.token) {
      if (existing.role === 'PATIENT') this.router.navigate(['/patient']);
      else if (existing.role === 'MEDECIN') this.router.navigate(['/medecin']);
      return;
    }
    void this.autoDetectReachableHost();
  }

  get currentApiUrl(): string {
    return environment.apiUrl;
  }

  private normalizeTarget(raw: string): string {
    const trimmed = raw.trim().replace(/\/+$/, '');
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed)) {
      return trimmed;
    }
    return trimmed.replace(/:\d+.*$/, '').replace(/\/.*$/, '').trim();
  }

  private buildProbeUrl(target: string): string {
    return /^https?:\/\//i.test(target)
      ? `${target}/api/system-config`
      : `http://${target}:8081/api/system-config`;
  }

  private async probeHost(target: string, timeoutMs = 2000): Promise<boolean> {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), timeoutMs);
      const res = await fetch(this.buildProbeUrl(target), { signal: ctrl.signal });
      clearTimeout(t);
      return res.ok;
    } catch {
      return false;
    }
  }

  private async autoDetectReachableHost(): Promise<void> {
    if (typeof window === 'undefined') return;
    // Wake up active server (Cloud Render default or user override)
    await this.probeHost(this.currentApiUrl, 12000);
  }

  openServerSheet(): void {
    this.serverTestMsg = '';
    this.serverHostInput = (typeof localStorage !== 'undefined' ? localStorage.getItem('sh_server_host') : '') || '';
    this.showServerSheet = true;
    this.cdr.detectChanges();
  }

  pickHostPreset(host: string): void {
    this.serverHostInput = host;
    this.serverTestMsg = '';
    this.cdr.detectChanges();
  }

  async testServerHost(): Promise<void> {
    const clean = this.normalizeTarget(this.serverHostInput) || 'https://smarthealthcare-backend-lm9a.onrender.com';
    this.serverHostInput = clean;
    this.testingServer = true;
    this.serverTestMsg = '';
    const ok = await this.probeHost(clean, 15000);
    this.testingServer = false;
    this.serverTestOk = ok;
    const url = /^https?:\/\//i.test(clean) ? clean : `http://${clean}:8081`;
    this.serverTestMsg = ok
      ? `Connexion réussie à ${url}`
      : `Impossible de joindre ${url}. Vérifiez l'adresse ou votre connexion Internet/Wi-Fi.`;
    this.cdr.detectChanges();
  }

  switchMode(m: 'login' | 'signup' | 'forgot'): void {
    this.mode = m;
    if (m === 'signup') this.regStep = 1;
    this.errorMsg = '';
    this.networkError = false;
    this.successMsg = '';
    this.cdr.detectChanges();
  }

  goVerify(): void {
    this.router.navigate(['/verify']);
  }

  goWelcome(): void {
    this.router.navigate(['/welcome']);
  }

  saveServerHost(): void {
    const clean = this.normalizeTarget(this.serverHostInput);
    if (clean) localStorage.setItem('sh_server_host', clean);
    else localStorage.removeItem('sh_server_host');
    this.serverHostInput = clean;
    this.networkError = false;
    this.errorMsg = '';
    this.showServerSheet = false;
    this.cdr.detectChanges();
  }

  clearServerHost(): void {
    this.serverHostInput = '';
    localStorage.removeItem('sh_server_host');
    this.showServerSheet = false;
    void this.autoDetectReachableHost();
    this.cdr.detectChanges();
  }

  jumpStep(st: number): void {
    if (st <= this.regStep) {
      this.regStep = st as 1 | 2 | 3;
      this.errorMsg = '';
    }
  }

  prevStep(): void {
    this.errorMsg = '';
    if (this.regStep > 1) this.regStep = (this.regStep - 1) as 1 | 2 | 3;
  }

  nextStep(): void {
    this.errorMsg = '';
    if (this.regStep === 1) {
      if (!this.reg.nom.trim() || !this.reg.email.trim() || !this.reg.telephone.trim()) {
        this.errorMsg = 'Veuillez remplir nom, e-mail et téléphone.';
        return;
      }
      this.regStep = 2;
      return;
    }
    if (this.regStep === 2) {
      if (!this.reg.sexe || !this.reg.dateNaissance || !this.reg.motDePasse) {
        this.errorMsg = 'Veuillez choisir le sexe, la date de naissance et le mot de passe.';
        return;
      }
      if (this.reg.motDePasse !== this.reg.confirmPw) {
        this.errorMsg = 'Les mots de passe ne correspondent pas.';
        return;
      }
      this.regStep = 3;
    }
  }

  onLogin(): void {
    this.errorMsg = '';
    this.networkError = false;
    this.successMsg = '';
    if (!this.loginEmail.trim() || !this.loginPassword) {
      this.errorMsg = 'Veuillez saisir votre e-mail et mot de passe.';
      return;
    }
    this.busy = true;
    this.http.post<any>(`${environment.apiUrl}/api/auth/login`, {
      email: this.loginEmail.trim(),
      motDePasse: this.loginPassword
    }).subscribe({
      next: res => {
        this.busy = false;
        if (!res?.success) {
          this.errorMsg = res?.message || 'Identifiants invalides.';
          this.cdr.detectChanges();
          return;
        }
        if (res.role === 'ADMIN') {
          this.errorMsg = 'L’espace Administrateur est réservé au portail web desktop.';
          this.cdr.detectChanges();
          return;
        }
        this.session.setSession(res);
        this.router.navigate([res.role === 'MEDECIN' ? '/medecin' : '/patient']);
      },
      error: err => {
        this.busy = false;
        this.networkError = !err?.status || err.status === 0;
        this.errorMsg = err?.error?.message || 'Impossible de joindre le serveur (' + environment.apiUrl + ').';
        this.cdr.detectChanges();
      }
    });
  }

  requestReset(): void {
    this.errorMsg = '';
    if (!this.forgotEmail.trim()) {
      this.errorMsg = 'Saisissez votre adresse e-mail.';
      return;
    }
    this.busy = true;
    this.http.post<any>(`${environment.apiUrl}/api/password-reset/forgot`, { email: this.forgotEmail.trim() }).subscribe({
      next: res => {
        this.busy = false;
        if (res?.resetToken) {
          this.resetToken = res.resetToken;
          this.resetTokenReceived = true;
        } else {
          this.errorMsg = res?.message || 'Aucun compte associé.';
        }
        this.cdr.detectChanges();
      },
      error: err => {
        this.busy = false;
        this.errorMsg = err?.error?.message || 'Erreur lors de la demande.';
        this.cdr.detectChanges();
      }
    });
  }

  confirmReset(): void {
    this.errorMsg = '';
    if (!this.resetToken.trim() || this.resetNewPw.length < 6) {
      this.errorMsg = 'Jeton et mot de passe (min 6 caractères) requis.';
      return;
    }
    this.busy = true;
    this.http.post<any>(`${environment.apiUrl}/api/password-reset/reset`, {
      token: this.resetToken.trim(),
      newPassword: this.resetNewPw
    }).subscribe({
      next: res => {
        this.busy = false;
        if (res?.success) {
          this.successMsg = 'Mot de passe modifié. Connectez-vous !';
          setTimeout(() => this.switchMode('login'), 1500);
        } else {
          this.errorMsg = res?.message || 'Échec de la réinitialisation.';
        }
        this.cdr.detectChanges();
      },
      error: () => {
        this.busy = false;
        this.errorMsg = 'Jeton invalide ou expiré.';
        this.cdr.detectChanges();
      }
    });
  }

  onDiplomaPicked(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const f = input.files?.[0];
    if (!f) return;
    this.diplomaFile = f;
    this.diplomaFileName = f.name;
    this.cdr.detectChanges();
  }

  onSignup(): void {
    this.errorMsg = '';
    this.networkError = false;
    this.successMsg = '';
    if (this.reg.role === 'MEDECIN' && (!this.reg.specialite || !this.reg.adresseCabinet || !this.diplomaFile)) {
      this.errorMsg = 'Spécialité, cabinet et diplôme médical requis pour un médecin.';
      return;
    }

    this.busy = true;
    if (this.reg.role === 'MEDECIN' && this.diplomaFile) {
      const fd = new FormData();
      fd.append('file', this.diplomaFile);
      this.http.post<any>(`${environment.apiUrl}/api/auth/upload-diploma`, fd).subscribe({
        next: up => this.submitRegistration(up?.url || up?.fileUrl || ''),
        error: err => {
          this.busy = false;
          this.networkError = !err?.status || err.status === 0;
          this.errorMsg = err?.error?.message || 'Échec du téléversement du diplôme.';
          this.cdr.detectChanges();
        }
      });
    } else {
      this.submitRegistration('');
    }
  }

  private submitRegistration(docUrl: string): void {
    const payload: any = {
      nom: this.reg.nom.trim(),
      email: this.reg.email.trim(),
      motDePasse: this.reg.motDePasse,
      telephone: this.reg.telephone.trim(),
      sexe: this.reg.sexe,
      dateNaissance: this.reg.dateNaissance,
      role: this.reg.role,
      statut: this.reg.role === 'MEDECIN' ? 'EN_ATTENTE' : 'ACTIF'
    };
    if (this.reg.role === 'PATIENT') {
      payload.adresse = this.reg.adresse || 'Tunis';
      payload.groupeSanguin = this.reg.groupeSanguin || 'O+';
    } else {
      payload.specialite = this.reg.specialite;
      payload.anneesExperience = Number(this.reg.anneesExperience || 1);
      payload.adresseCabinet = this.reg.adresseCabinet;
      payload.documentProfessionnel = docUrl;
    }

    this.http.post<any>(`${environment.apiUrl}/api/auth/register`, payload).subscribe({
      next: res => {
        this.busy = false;
        if (!res?.success) {
          this.errorMsg = res?.message || 'Inscription impossible.';
          this.cdr.detectChanges();
          return;
        }
        if (res.role === 'PATIENT' && res.token) {
          this.session.setSession(res);
          this.router.navigate(['/patient']);
        } else {
          this.successMsg = 'Compte médecin créé ! Diplôme vérifié par l’IA DocGuard et transmis à l’administrateur.';
          setTimeout(() => this.switchMode('login'), 2600);
        }
        this.cdr.detectChanges();
      },
      error: err => {
        this.busy = false;
        this.networkError = !err?.status || err.status === 0;
        this.errorMsg = err?.error?.message || 'Erreur lors de la création du compte.';
        this.cdr.detectChanges();
      }
    });
  }
}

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
      <header class="ma-hero">
        <div class="ma-hero-top">
          <div class="ma-brand">
            <div class="ma-logo"><app-icon name="heart-pulse" [size]="21"></app-icon></div>
            <div>
              <span class="ma-brand-tag">SANTÉ CONNECTÉE</span>
              <h1>SmartHealthCare</h1>
            </div>
          </div>
          <div class="ma-hero-btns">
            <button type="button" class="ma-ghost" (click)="goWelcome()" aria-label="Présentation">
              <app-icon name="layers" [size]="17"></app-icon>
            </button>
            <button type="button" class="ma-ghost" (click)="goVerify()" aria-label="Scanner QR">
              <app-icon name="qr-code" [size]="17"></app-icon>
            </button>
            <button type="button" class="ma-ghost" (click)="openServerSheet()" aria-label="Serveur API">
              <app-icon name="settings" [size]="17"></app-icon>
            </button>
          </div>
        </div>

        <div class="ma-seg" *ngIf="mode !== 'forgot'">
          <button type="button" [class.active]="mode === 'login'" (click)="switchMode('login')">Connexion</button>
          <button type="button" [class.active]="mode === 'signup'" (click)="switchMode('signup')">Créer un compte</button>
        </div>
      </header>

      <main class="ma-body">
        <!-- ================= LOGIN ================= -->
        <form *ngIf="mode === 'login'" class="ma-panel ma-anim" (ngSubmit)="onLogin()">
          <div class="ma-head-copy">
            <h2>Bon retour</h2>
            <p class="ma-desc">Connectez-vous pour accéder à votre espace Patient ou Médecin.</p>
          </div>

          <div class="ma-field">
            <label>Adresse e-mail</label>
            <div class="ma-in-ic">
              <app-icon name="mail" [size]="17"></app-icon>
              <input type="email" class="m-input" [(ngModel)]="loginEmail" name="loginEmail" placeholder="exemple@email.com" autocomplete="email" required />
            </div>
          </div>

          <div class="ma-field">
            <label>Mot de passe</label>
            <div class="ma-in-ic has-end">
              <app-icon name="lock" [size]="17"></app-icon>
              <input [type]="showPw ? 'text' : 'password'" class="m-input" [(ngModel)]="loginPassword" name="loginPassword" placeholder="Votre mot de passe" autocomplete="current-password" required />
              <button type="button" class="ma-pw-btn" (click)="showPw = !showPw" aria-label="Afficher">
                <app-icon [name]="showPw ? 'eye-off' : 'eye'" [size]="17"></app-icon>
              </button>
            </div>
          </div>

          <div class="ma-links">
            <button type="button" class="ma-link-btn" (click)="switchMode('forgot')">Mot de passe oublié ?</button>
            <button type="button" class="ma-link-btn muted" (click)="goVerify()">
              <app-icon name="qr-code" [size]="14"></app-icon>
              <span>Vérifier QR</span>
            </button>
          </div>

          <div class="ma-alert ma-err" *ngIf="errorMsg">
            <div>{{ errorMsg }}</div>
            <button *ngIf="networkError" type="button" class="ma-err-cfg" (click)="openServerSheet()">
              Vérifier le serveur cloud
            </button>
          </div>
          <div class="ma-alert ma-ok" *ngIf="successMsg">{{ successMsg }}</div>

          <button type="submit" class="m-btn m-btn-primary ma-submit" [disabled]="busy">
            <span>{{ busy ? 'Connexion en cours...' : 'Se connecter' }}</span>
            <app-icon [name]="busy ? 'refresh' : 'arrow-right'" [size]="18"></app-icon>
          </button>

          <div class="ma-footer-switch">
            <span>Nouveau sur SmartHealthCare ?</span>
            <button type="button" (click)="switchMode('signup')">Ouvrir un compte</button>
          </div>

          <p class="ma-cloud-note">
            <span class="ma-dot-live"></span> Chiffrement TLS &amp; Synchronisation Cloud
          </p>
        </form>

        <!-- ================= FORGOT PASSWORD ================= -->
        <div *ngIf="mode === 'forgot'" class="ma-panel ma-anim">
          <div class="ma-row-head">
            <button type="button" class="ma-back-sm" (click)="switchMode('login')">
              <app-icon name="chevron-left" [size]="18"></app-icon>
            </button>
            <div>
              <h2>Récupération</h2>
              <p class="ma-desc">Réinitialisez votre mot de passe en toute sécurité</p>
            </div>
          </div>

          <div *ngIf="!resetTokenReceived" class="ma-stack">
            <div class="ma-field">
              <label>Adresse e-mail du compte</label>
              <div class="ma-in-ic">
                <app-icon name="mail" [size]="17"></app-icon>
                <input type="email" class="m-input" [(ngModel)]="forgotEmail" placeholder="votre@email.com" />
              </div>
            </div>
            <div class="ma-alert ma-err" *ngIf="errorMsg">{{ errorMsg }}</div>
            <button type="button" class="m-btn m-btn-primary ma-submit" [disabled]="busy" (click)="requestReset()">
              <span>Envoyer le code de récupération</span>
            </button>
          </div>

          <div *ngIf="resetTokenReceived" class="ma-stack">
            <div class="ma-field">
              <label>Jeton de récupération</label>
              <input type="text" class="m-input" [(ngModel)]="resetToken" />
            </div>
            <div class="ma-field">
              <label>Nouveau mot de passe</label>
              <input type="password" class="m-input" [(ngModel)]="resetNewPw" placeholder="Min. 6 caractères" />
            </div>
            <div class="ma-alert ma-err" *ngIf="errorMsg">{{ errorMsg }}</div>
            <div class="ma-alert ma-ok" *ngIf="successMsg">{{ successMsg }}</div>
            <button type="button" class="m-btn m-btn-success ma-submit" [disabled]="busy" (click)="confirmReset()">
              <span>Mettre à jour le mot de passe</span>
            </button>
          </div>
        </div>

        <!-- ================= CLEAN 3-STEP SLIDING SIGNUP ================= -->
        <div *ngIf="mode === 'signup'" class="ma-panel">
          <div class="ma-stepper">
            <button type="button" class="ma-step-tab" [class.active]="regStep === 1" [class.done]="regStep > 1" (click)="jumpStep(1)">
              <span class="ma-st-num">{{ regStep > 1 ? 'OK' : '1' }}</span>
              <span>Profil</span>
            </button>
            <div class="ma-st-line" [class.done]="regStep > 1"></div>
            <button type="button" class="ma-step-tab" [class.active]="regStep === 2" [class.done]="regStep > 2" (click)="jumpStep(2)">
              <span class="ma-st-num">{{ regStep > 2 ? 'OK' : '2' }}</span>
              <span>Sécurité</span>
            </button>
            <div class="ma-st-line" [class.done]="regStep > 2"></div>
            <button type="button" class="ma-step-tab" [class.active]="regStep === 3" (click)="jumpStep(3)">
              <span class="ma-st-num">3</span>
              <span>{{ reg.role === 'MEDECIN' ? 'Cabinet' : 'Santé' }}</span>
            </button>
          </div>

          <div class="ma-head-copy" style="margin-bottom:2px">
            <h2>{{ regStep === 1 ? 'Créons votre profil' : regStep === 2 ? 'Identité & accès' : reg.role === 'MEDECIN' ? 'Cabinet & Diplôme IA' : 'Informations santé' }}</h2>
            <p class="ma-desc">{{ regStep === 1 ? 'Choisissez votre rôle et vos coordonnées de contact.' : regStep === 2 ? 'Renseignez votre date de naissance et mot de passe.' : reg.role === 'MEDECIN' ? 'Vérification automatique de votre diplôme par DocGuard IA.' : 'Ces informations facilitent votre prise en charge médicale.' }}</p>
          </div>

          <!-- STEP 1 -->
          <div *ngIf="regStep === 1" class="ma-stack ma-slide-anim">
            <div class="ma-role-grid">
              <button type="button" class="ma-role-card" [class.active]="reg.role === 'PATIENT'" (click)="reg.role = 'PATIENT'">
                <div class="ma-role-top">
                  <div class="ma-rc-ic"><app-icon name="user" [size]="18"></app-icon></div>
                  <span class="ma-radio"><span *ngIf="reg.role === 'PATIENT'"></span></span>
                </div>
                <strong>Patient</strong>
                <span>RDV, Pilulier &amp; IA</span>
              </button>
              <button type="button" class="ma-role-card" [class.active]="reg.role === 'MEDECIN'" (click)="reg.role = 'MEDECIN'">
                <div class="ma-role-top">
                  <div class="ma-rc-ic"><app-icon name="stethoscope" [size]="18"></app-icon></div>
                  <span class="ma-radio"><span *ngIf="reg.role === 'MEDECIN'"></span></span>
                </div>
                <strong>Médecin</strong>
                <span>Agenda, Rx &amp; Appels</span>
              </button>
            </div>

            <div class="ma-field">
              <label>Nom complet *</label>
              <div class="ma-in-ic">
                <app-icon name="user" [size]="17"></app-icon>
                <input type="text" class="m-input" [(ngModel)]="reg.nom" name="rNom" placeholder="Ex : Ahmed Ben Salah" />
              </div>
            </div>

            <div class="ma-field">
              <label>Adresse e-mail *</label>
              <div class="ma-in-ic">
                <app-icon name="mail" [size]="17"></app-icon>
                <input type="email" class="m-input" [(ngModel)]="reg.email" name="rEmail" placeholder="email@exemple.com" />
              </div>
            </div>

            <div class="ma-field">
              <label>Téléphone *</label>
              <div class="ma-in-ic">
                <app-icon name="phone" [size]="17"></app-icon>
                <input type="tel" class="m-input" [(ngModel)]="reg.telephone" name="rTel" placeholder="+216 XX XXX XXX" />
              </div>
            </div>
          </div>

          <!-- STEP 2 -->
          <div *ngIf="regStep === 2" class="ma-stack ma-slide-anim">
            <div class="ma-field">
              <label>Sexe *</label>
              <div class="ma-pill-pick">
                <button type="button" [class.active]="reg.sexe === 'Homme'" (click)="reg.sexe = 'Homme'">Homme</button>
                <button type="button" [class.active]="reg.sexe === 'Femme'" (click)="reg.sexe = 'Femme'">Femme</button>
              </div>
            </div>

            <div class="ma-field">
              <label>Date de naissance (18+ ans) *</label>
              <div class="ma-in-ic">
                <app-icon name="calendar" [size]="17"></app-icon>
                <input type="date" class="m-input" [(ngModel)]="reg.dateNaissance" name="rDob" />
              </div>
            </div>

            <div class="ma-field">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <label>Mot de passe *</label>
                <span class="ma-pw-badge" [ngClass]="pwStrengthClass">{{ pwStrengthLabel }}</span>
              </div>
              <div class="ma-in-ic has-end">
                <app-icon name="lock" [size]="17"></app-icon>
                <input [type]="showRegPw ? 'text' : 'password'" class="m-input" [(ngModel)]="reg.motDePasse" name="rPw" placeholder="Min. 8 car., Maj, chiffre, symbole" />
                <button type="button" class="ma-pw-btn" (click)="showRegPw = !showRegPw">
                  <app-icon [name]="showRegPw ? 'eye-off' : 'eye'" [size]="17"></app-icon>
                </button>
              </div>
            </div>

            <div class="ma-field">
              <label>Confirmer le mot de passe *</label>
              <div class="ma-in-ic">
                <app-icon name="shield-check" [size]="17"></app-icon>
                <input [type]="showRegPw ? 'text' : 'password'" class="m-input" [(ngModel)]="reg.confirmPw" name="rPw2" placeholder="Ressaisir le mot de passe" />
              </div>
            </div>
          </div>

          <!-- STEP 3 -->
          <div *ngIf="regStep === 3" class="ma-stack ma-slide-anim">
            <ng-container *ngIf="reg.role === 'PATIENT'">
              <div class="ma-field">
                <label>Ville / Adresse *</label>
                <div class="ma-in-ic">
                  <app-icon name="map-pin" [size]="17"></app-icon>
                  <input type="text" class="m-input" [(ngModel)]="reg.adresse" name="rAdr" placeholder="Ex : Tunis, Centre Urbain" />
                </div>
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
                  <label>Adresse cabinet *</label>
                  <input type="text" class="m-input" [(ngModel)]="reg.adresseCabinet" name="rCab" placeholder="Ex : Lac 2, Tunis" />
                </div>
              </div>

              <div class="ma-field">
                <label>Diplôme médical (IA DocGuard) *</label>
                <input type="file" #dipFile (change)="onDiplomaPicked($event)" accept=".pdf,.jpg,.jpeg,.png" hidden />
                <button type="button" class="ma-upload-box" [class.picked]="!!diplomaFileName" (click)="dipFile.click()">
                  <div class="ma-up-ic"><app-icon [name]="diplomaFileName ? 'check-circle' : 'upload'" [size]="20"></app-icon></div>
                  <div style="flex:1;min-width:0">
                    <strong>{{ diplomaFileName || 'Importer votre diplôme médical' }}</strong>
                    <span>Format PDF, JPG ou PNG · Analyse IA instantanée</span>
                  </div>
                </button>
              </div>
            </ng-container>
          </div>

          <div class="ma-alert ma-err" *ngIf="errorMsg">
            <div>{{ errorMsg }}</div>
            <button *ngIf="networkError" type="button" class="ma-err-cfg" (click)="openServerSheet()">
              Vérifier le serveur cloud
            </button>
          </div>
          <div class="ma-alert ma-ok" *ngIf="successMsg">{{ successMsg }}</div>

          <!-- CLEAN BALANCED WIZARD FOOTER -->
          <div class="ma-wiz-nav" [class.single]="regStep === 1">
            <button *ngIf="regStep > 1" type="button" class="m-btn m-btn-outline ma-nav-back" (click)="prevStep()">
              <app-icon name="chevron-left" [size]="17"></app-icon>
              <span>Retour</span>
            </button>
            <button *ngIf="regStep < 3" type="button" class="m-btn m-btn-primary ma-nav-next" (click)="nextStep()">
              <span>Continuer</span>
              <app-icon name="arrow-right" [size]="17"></app-icon>
            </button>
            <button *ngIf="regStep === 3" type="button" class="m-btn m-btn-primary ma-nav-next" [disabled]="busy" (click)="onSignup()">
              <app-icon [name]="busy ? 'refresh' : 'check-circle'" [size]="17"></app-icon>
              <span>{{ busy ? 'Création...' : 'Créer mon compte' }}</span>
            </button>
          </div>

          <div class="ma-footer-switch">
            <span>Déjà inscrit ?</span>
            <button type="button" (click)="switchMode('login')">Se connecter</button>
          </div>
        </div>
      </main>
    </div>

    <!-- SERVER HOST SHEET -->
    <div class="m-sheet-backdrop" *ngIf="showServerSheet" (click)="showServerSheet = false">
      <div class="m-sheet" (click)="$event.stopPropagation()">
        <div class="m-sheet-handle"></div>
        <h3>Serveur Backend (Cloud ou Local)</h3>
        <p style="font-size:12.5px;color:var(--sh-text-muted);margin:4px 0 10px">
          Par défaut l'application utilise le serveur Cloud partagé. Vous pouvez basculer vers un serveur local Wi-Fi ou émulateur pour le développement.
        </p>
        <div class="ma-presets">
          <button type="button" class="ma-preset" (click)="pickHostPreset('https://smarthealthcare-backend-lm9a.onrender.com')">Cloud Render</button>
          <button type="button" class="ma-preset" (click)="pickHostPreset('192.168.1.14')">Wi-Fi PC</button>
          <button type="button" class="ma-preset" (click)="pickHostPreset('10.0.2.2')">Émulateur</button>
        </div>
        <input type="text" class="m-input" [(ngModel)]="serverHostInput" placeholder="https://smarthealthcare-backend-lm9a.onrender.com" />
        <p style="font-size:11.5px;color:var(--sh-primary);margin-top:8px;word-break:break-all">Actif : {{ currentApiUrl }}</p>
        <div *ngIf="serverTestMsg" class="ma-alert" [class.ma-ok]="serverTestOk" [class.ma-err]="!serverTestOk" style="margin-top:8px">
          {{ serverTestMsg }}
        </div>
        <div style="display:grid;grid-template-columns:1fr auto 1.2fr;gap:8px;margin-top:14px">
          <button type="button" class="m-btn m-btn-outline" (click)="testServerHost()" [disabled]="testingServer">
            {{ testingServer ? 'Test...' : 'Tester' }}
          </button>
          <button type="button" class="m-btn m-btn-outline" (click)="clearServerHost()">Auto</button>
          <button type="button" class="m-btn m-btn-primary" (click)="saveServerHost()">Enregistrer</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host{display:block;height:100%;overflow:hidden}
    .ma-shell{height:100%;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-y:contain;background:#FFFFFF;display:flex;flex-direction:column}

    .ma-hero{
      position:relative;overflow:hidden;flex-shrink:0;
      background:linear-gradient(135deg,#3730A3 0%,#4F46E5 52%,#0EA5E9 100%);
      color:#fff;padding:calc(20px + env(safe-area-inset-top,0px)) 20px 38px;
    }
    .ma-hero::before{content:'';position:absolute;width:220px;height:220px;right:-70px;top:-70px;border-radius:50%;background:rgba(255,255,255,.12);pointer-events:none}
    .ma-hero-top{position:relative;z-index:2;display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px}
    .ma-brand{display:flex;align-items:center;gap:11px}
    .ma-logo{width:42px;height:42px;border-radius:14px;background:rgba(255,255,255,.22);backdrop-filter:blur(8px);color:#fff;display:flex;align-items:center;justify-content:center}
    .ma-brand-tag{display:block;font-size:9px;font-weight:800;letter-spacing:.14em;opacity:.85}
    .ma-brand h1{margin:0;font-size:20px;font-weight:800;letter-spacing:-.02em}
    .ma-hero-btns{display:flex;gap:7px}
    .ma-ghost{width:38px;height:38px;border-radius:12px;border:none;background:rgba(255,255,255,.16);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;backdrop-filter:blur(8px)}

    .ma-seg{position:relative;z-index:2;display:grid;grid-template-columns:1fr 1fr;gap:5px;padding:5px;border-radius:16px;background:rgba(15,23,42,.18)}
    .ma-seg button{border:none;min-height:42px;border-radius:12px;background:transparent;color:rgba(255,255,255,.88);font-weight:700;font-size:13.5px;cursor:pointer;transition:all .2s ease}
    .ma-seg button.active{background:#FFFFFF;color:#4338CA;font-weight:800;box-shadow:0 6px 16px rgba(15,23,42,.16)}

    .ma-body{
      position:relative;z-index:3;flex:1;width:100%;max-width:480px;margin:-22px auto 0;
      background:#FFFFFF;border-radius:30px 30px 0 0;padding:24px 20px calc(36px + env(safe-area-inset-bottom,0px));
    }
    .ma-panel,.ma-stack{display:flex;flex-direction:column;gap:14px}
    .ma-anim{animation:mFadeSlide .22s ease}
    .ma-slide-anim{animation:maStepSlide .24s cubic-bezier(.22,1,.36,1)}
    @keyframes maStepSlide{from{opacity:0;transform:translateX(14px)}to{opacity:1;transform:translateX(0)}}

    .ma-head-copy h2,.ma-row-head h2{margin:0;font-size:23px;font-weight:800;letter-spacing:-.02em;color:#0F172A}
    .ma-desc{margin:3px 0 0;font-size:13px;color:var(--sh-text-muted);line-height:1.4}

    .ma-field{display:flex;flex-direction:column;gap:6px}
    .ma-field label{font-size:12.5px;font-weight:700;color:#334155}
    .ma-in-ic{position:relative;display:flex;align-items:center}
    .ma-in-ic > app-icon{position:absolute;left:14px;color:var(--sh-text-muted);pointer-events:none}
    .ma-in-ic .m-input{padding-left:42px}
    .ma-in-ic.has-end .m-input{padding-right:44px}
    .ma-pw-btn{position:absolute;right:8px;top:50%;transform:translateY(-50%);width:34px;height:34px;border:none;border-radius:10px;background:transparent;color:var(--sh-text-muted);cursor:pointer;display:flex;align-items:center;justify-content:center}

    .ma-links{display:flex;justify-content:space-between;align-items:center;gap:8px}
    .ma-link-btn{border:none;background:transparent;color:var(--sh-primary);font-size:13px;font-weight:700;cursor:pointer;padding:2px 0;display:inline-flex;align-items:center;gap:5px}
    .ma-link-btn.muted{color:var(--sh-text-secondary)}

    .ma-submit{width:100%;min-height:52px;border-radius:16px;font-size:15px}
    .ma-alert{padding:11px 13px;border-radius:14px;font-size:12.5px;font-weight:700}
    .ma-err{background:var(--sh-rose-soft);color:#BE123C;border:1px solid #FECDD3}
    .ma-err-cfg{margin-top:8px;width:100%;padding:8px 10px;border-radius:10px;border:1px solid #FDA4AF;background:#fff;color:#BE123C;font-weight:800;font-size:12px;cursor:pointer}
    .ma-ok{background:var(--sh-emerald-soft);color:#047857;border:1px solid #A7F3D0}

    .ma-footer-switch{display:flex;justify-content:center;align-items:center;gap:6px;padding-top:4px;font-size:13px;color:var(--sh-text-muted)}
    .ma-footer-switch button{border:none;background:transparent;color:var(--sh-primary);font-weight:800;font-size:13px;cursor:pointer;padding:2px 4px}
    .ma-cloud-note{margin:2px 0 0;display:flex;align-items:center;justify-content:center;gap:7px;font-size:11.5px;color:var(--sh-text-muted);font-weight:600}
    .ma-dot-live{width:7px;height:7px;border-radius:50%;background:#10B981;box-shadow:0 0 8px rgba(16,185,129,.7)}
    .ma-presets{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 10px}
    .ma-preset{padding:7px 12px;border-radius:999px;border:1px solid var(--sh-border);background:#F1F5F9;color:var(--sh-text);font-size:12px;font-weight:700;cursor:pointer}

    .ma-row-head{display:flex;align-items:center;gap:12px}
    .ma-back-sm{width:40px;height:40px;border-radius:13px;border:none;background:#F1F5F9;color:#0F172A;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0}

    /* CLEAN PRO STEPPER */
    .ma-stepper{display:flex;align-items:center;gap:6px;padding:10px 12px;border-radius:18px;background:#F8FAFC}
    .ma-step-tab{display:inline-flex;align-items:center;gap:6px;border:none;background:transparent;padding:4px 6px;border-radius:10px;font-size:12px;font-weight:700;color:#94A3B8;cursor:pointer;white-space:nowrap}
    .ma-st-num{width:22px;height:22px;border-radius:999px;background:#E2E8F0;color:#64748B;font-size:10.5px;font-weight:800;display:inline-flex;align-items:center;justify-content:center}
    .ma-step-tab.active{color:#0F172A}
    .ma-step-tab.active .ma-st-num{background:#4F46E5;color:#FFFFFF;box-shadow:0 4px 10px rgba(79,70,229,.35)}
    .ma-step-tab.done{color:#047857}
    .ma-step-tab.done .ma-st-num{background:#D1FAE5;color:#047857;font-size:9px}
    .ma-st-line{flex:1;height:2px;border-radius:999px;background:#E2E8F0;transition:background .25s ease}
    .ma-st-line.done{background:#10B981}

    .ma-role-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .ma-role-card{
      padding:14px;border-radius:20px;border:2px solid #E2E8F0;background:#FFFFFF;
      display:flex;flex-direction:column;align-items:flex-start;gap:3px;cursor:pointer;text-align:left;color:var(--sh-text);transition:all .18s ease;
    }
    .ma-role-top{width:100%;display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}
    .ma-rc-ic{width:38px;height:38px;border-radius:12px;background:#F1F5F9;color:#475569;display:flex;align-items:center;justify-content:center}
    .ma-radio{width:18px;height:18px;border-radius:50%;border:2px solid #CBD5E1;display:flex;align-items:center;justify-content:center}
    .ma-radio span{width:8px;height:8px;border-radius:50%;background:#4F46E5}
    .ma-role-card.active{border-color:#4F46E5;background:#EEF2FF}
    .ma-role-card.active .ma-rc-ic{background:#4F46E5;color:#fff}
    .ma-role-card.active .ma-radio{border-color:#4F46E5}
    .ma-role-card strong{font-size:14.5px;font-weight:800}
    .ma-role-card span{font-size:11.5px;color:var(--sh-text-muted)}

    .ma-pill-pick{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .ma-pill-pick button{min-height:46px;border-radius:15px;border:2px solid #E2E8F0;background:#FFFFFF;font-weight:700;font-size:13.5px;color:#334155;cursor:pointer;transition:all .16s ease}
    .ma-pill-pick button.active{border-color:#4F46E5;background:#EEF2FF;color:#4338CA}

    .ma-pw-badge{font-size:10.5px;font-weight:800;padding:2px 8px;border-radius:999px}
    .ma-pw-badge.weak{background:#FFF1F2;color:#BE123C}
    .ma-pw-badge.mid{background:#FFFBEB;color:#B45309}
    .ma-pw-badge.good{background:#ECFDF5;color:#047857}

    .ma-blood-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
    .ma-blood-grid button{min-height:44px;border-radius:14px;border:2px solid #E2E8F0;background:#FFFFFF;font-weight:800;font-size:13.5px;color:#334155;cursor:pointer;transition:all .15s ease}
    .ma-blood-grid button.active{border-color:#F43F5E;background:#FFF1F2;color:#E11D48}

    .ma-upload-box{
      width:100%;padding:14px;border-radius:18px;border:2px dashed #818CF8;background:#EEF2FF;
      color:#3730A3;display:flex;align-items:center;gap:12px;text-align:left;cursor:pointer;
    }
    .ma-upload-box.picked{border-style:solid;border-color:#10B981;background:#ECFDF5;color:#047857}
    .ma-up-ic{width:40px;height:40px;border-radius:12px;background:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0}
    .ma-upload-box strong{display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .ma-upload-box span{font-size:11.5px;color:var(--sh-text-muted)}

    .ma-grid-2{display:grid;grid-template-columns:1fr 1.35fr;gap:10px}
    @media(max-width:360px){.ma-grid-2{grid-template-columns:1fr}}

    /* BALANCED UNIFORM NAV FOOTER */
    .ma-wiz-nav{display:grid;grid-template-columns:1fr 1.6fr;gap:10px;padding-top:4px}
    .ma-wiz-nav.single{grid-template-columns:1fr}
    .ma-nav-back,.ma-nav-next{min-height:50px;border-radius:16px;width:100%}
  `]
})
export class MobileAuthPage implements OnInit {
  mode: 'login' | 'signup' | 'forgot' = 'login';
  regStep: 1 | 2 | 3 = 1;

  loginEmail = '';
  loginPassword = '';
  showPw = false;
  showRegPw = false;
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

  get pwStrengthLabel(): string {
    const p = this.reg.motDePasse || '';
    if (!p) return 'Requis';
    let score = 0;
    if (p.length >= 8) score++;
    if (/[A-Z]/.test(p) && /[0-9]/.test(p)) score++;
    if (/[^A-Za-z0-9]/.test(p)) score++;
    return score >= 3 ? 'Sécurisé' : score === 2 ? 'Moyen' : 'Faible';
  }

  get pwStrengthClass(): string {
    const l = this.pwStrengthLabel;
    return l === 'Sécurisé' ? 'good' : l === 'Moyen' ? 'mid' : 'weak';
  }

  private normalizeTarget(raw: string): string {
    const trimmed = raw.trim().replace(/\/+$/, '');
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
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
      : `Impossible de joindre ${url}. Vérifiez l'adresse ou votre connexion Internet.`;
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

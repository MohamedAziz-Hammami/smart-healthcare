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
    <div class="m-toast" [ngClass]="'m-toast-' + toast.type" *ngIf="toast">
      <app-icon [name]="toast.type === 'error' ? 'alert-circle' : 'check-circle'" [size]="16"></app-icon>
      <span>{{ toast.text }}</span>
    </div>

    <div class="au-page">
      <!-- CLEAN MINIMALIST TOP NAV BAR (NO BULKY BANNER) -->
      <header class="au-nav">
        <button type="button" class="au-back-pill" (click)="handleTopBack()">
          <app-icon name="chevron-left" [size]="16"></app-icon>
          <span>{{ view === 'forgot' ? 'Connexion' : (mode === 'register' && regStep > 1 ? 'Étape ' + (regStep - 1) : 'Découvrir') }}</span>
        </button>

        <div class="au-nav-tools">
          <button type="button" class="au-tool-btn" (click)="router.navigate(['/verify'])" aria-label="Scanner QR">
            <app-icon name="qr-code" [size]="17"></app-icon>
          </button>
          <button type="button" class="au-tool-btn" (click)="openServerSheet()" aria-label="Serveur Cloud">
            <app-icon name="wifi" [size]="16"></app-icon>
            <span class="au-status-dot" [class.ok]="cloudOnline === true" [class.err]="cloudOnline === false"></span>
          </button>
        </div>
      </header>

      <!-- MAIN SCROLLABLE BODY -->
      <div class="au-scroll">
        <div class="au-container">
          <!-- BRAND + EDITORIAL HEADING -->
          <div class="au-brand-head">
            <div class="au-mark">
              <app-icon name="heart-pulse" [size]="22"></app-icon>
            </div>
            <div class="au-brand-text">
              <span class="au-kicker">SMARTHEALTHCARE CLOUD</span>
              <h1 *ngIf="view === 'auth' && mode === 'login'">Content de vous revoir</h1>
              <h1 *ngIf="view === 'auth' && mode === 'register'">Créer votre compte</h1>
              <h1 *ngIf="view === 'forgot'">Réinitialiser l'accès</h1>
              <p *ngIf="view === 'auth' && mode === 'login'">Connectez-vous pour accéder à votre espace patient ou cabinet médical.</p>
              <p *ngIf="view === 'auth' && mode === 'register'">Inscription rapide en 3 étapes · Données synchronisées Web &amp; Mobile.</p>
              <p *ngIf="view === 'forgot'">Recevez un jeton sécurisé et définissez un nouveau mot de passe.</p>
            </div>
          </div>

          <!-- CRISP PILL SEGMENTED SWITCH -->
          <div class="au-seg" *ngIf="view === 'auth'">
            <button type="button" [class.active]="mode === 'login'" (click)="switchMode('login')">Se connecter</button>
            <button type="button" [class.active]="mode === 'register'" (click)="switchMode('register')">Créer un compte</button>
          </div>

          <!-- ================= LOGIN VIEW ================= -->
          <form *ngIf="view === 'auth' && mode === 'login'" (ngSubmit)="submitLogin()" class="au-form">
            <div class="au-field">
              <label for="login-email">Adresse e-mail</label>
              <div class="au-input-wrap">
                <span class="au-lead-ic"><app-icon name="mail" [size]="17"></app-icon></span>
                <input id="login-email" type="email" [(ngModel)]="loginForm.email" name="email"
                  placeholder="nom@exemple.com" autocomplete="email" required />
              </div>
            </div>

            <div class="au-field">
              <div class="au-lbl-row">
                <label for="login-pass">Mot de passe</label>
                <button type="button" class="au-link-sm" (click)="openForgot()">Mot de passe oublié ?</button>
              </div>
              <div class="au-input-wrap">
                <span class="au-lead-ic"><app-icon name="lock" [size]="17"></app-icon></span>
                <input id="login-pass" [type]="showPass ? 'text' : 'password'" [(ngModel)]="loginForm.motDePasse" name="motDePasse"
                  placeholder="Votre mot de passe" autocomplete="current-password" required />
                <button type="button" class="au-eye-btn" (click)="showPass = !showPass" aria-label="Afficher le mot de passe">
                  <app-icon [name]="showPass ? 'eye-off' : 'eye'" [size]="17"></app-icon>
                </button>
              </div>
            </div>

            <button type="submit" class="m-btn m-btn-primary au-submit" [disabled]="loading">
              <span>{{ loading ? 'Connexion en cours...' : 'Se connecter' }}</span>
              <app-icon name="arrow-right" [size]="18" *ngIf="!loading"></app-icon>
            </button>

            <div class="au-trust-strip">
              <div class="au-trust-item">
                <app-icon name="shield-check" [size]="15"></app-icon>
                <span>Connexion TLS &amp; JWT chiffrée</span>
              </div>
              <button type="button" class="au-qr-link" (click)="router.navigate(['/verify'])">
                <app-icon name="qr-code" [size]="15"></app-icon>
                <span>Vérifier QR Pharmacie</span>
              </button>
            </div>
          </form>

          <!-- ================= SIGNUP 3-STEP WIZARD ================= -->
          <div *ngIf="view === 'auth' && mode === 'register'" class="au-wizard">
            <!-- CLEAN STEPPER HEADER -->
            <div class="au-stepper">
              <div class="au-step" [class.active]="regStep === 1" [class.done]="regStep > 1" (click)="regStep > 1 && goToStep(1)">
                <span class="au-step-num">
                  <app-icon *ngIf="regStep > 1" name="check" [size]="12"></app-icon>
                  <ng-container *ngIf="regStep <= 1">1</ng-container>
                </span>
                <span class="au-step-lbl">Profil</span>
              </div>
              <div class="au-step-line" [class.done]="regStep > 1"></div>
              <div class="au-step" [class.active]="regStep === 2" [class.done]="regStep > 2" (click)="regStep > 2 && goToStep(2)">
                <span class="au-step-num">
                  <app-icon *ngIf="regStep > 2" name="check" [size]="12"></app-icon>
                  <ng-container *ngIf="regStep <= 2">2</ng-container>
                </span>
                <span class="au-step-lbl">Détails</span>
              </div>
              <div class="au-step-line" [class.done]="regStep > 2"></div>
              <div class="au-step" [class.active]="regStep === 3">
                <span class="au-step-num">3</span>
                <span class="au-step-lbl">Sécurité</span>
              </div>
            </div>

            <!-- STEP 1: ROLE + IDENTITE -->
            <div *ngIf="regStep === 1" class="au-step-pane">
              <div class="au-field">
                <label>Je m'inscris en tant que</label>
                <div class="au-role-grid">
                  <button type="button" class="au-role-card" [class.active]="regForm.role === 'PATIENT'" (click)="regForm.role = 'PATIENT'">
                    <div class="au-role-top">
                      <div class="au-role-ic blue"><app-icon name="user" [size]="20"></app-icon></div>
                      <span class="au-role-check" *ngIf="regForm.role === 'PATIENT'"><app-icon name="check" [size]="12"></app-icon></span>
                    </div>
                    <strong>Patient</strong>
                    <span>RDV, Pilulier &amp; IA</span>
                  </button>

                  <button type="button" class="au-role-card" [class.active]="regForm.role === 'MEDECIN'" (click)="regForm.role = 'MEDECIN'">
                    <div class="au-role-top">
                      <div class="au-role-ic teal"><app-icon name="stethoscope" [size]="20"></app-icon></div>
                      <span class="au-role-check teal" *ngIf="regForm.role === 'MEDECIN'"><app-icon name="check" [size]="12"></app-icon></span>
                    </div>
                    <strong>Médecin</strong>
                    <span>Cabinet &amp; Ordonnances</span>
                  </button>
                </div>
              </div>

              <div class="au-field">
                <label for="reg-nom">Nom complet</label>
                <div class="au-input-wrap">
                  <span class="au-lead-ic"><app-icon name="user" [size]="17"></app-icon></span>
                  <input id="reg-nom" type="text" [(ngModel)]="regForm.nom" name="nom"
                    [placeholder]="regForm.role === 'MEDECIN' ? 'Ex : Dr. Nadia Ben Ali' : 'Ex : Karim Trabelsi'" />
                </div>
              </div>

              <div class="au-two-col">
                <div class="au-field">
                  <label>Genre</label>
                  <div class="au-gender-seg">
                    <button type="button" [class.active]="regForm.sexe === 'Homme'" (click)="regForm.sexe = 'Homme'">Homme</button>
                    <button type="button" [class.active]="regForm.sexe === 'Femme'" (click)="regForm.sexe = 'Femme'">Femme</button>
                  </div>
                </div>
                <div class="au-field">
                  <label for="reg-dob">Naissance</label>
                  <input id="reg-dob" type="date" class="m-input au-compact-input" [(ngModel)]="regForm.dateNaissance" name="dateNaissance" />
                </div>
              </div>
            </div>

            <!-- STEP 2: CONTACT + MEDICAL / PRO -->
            <div *ngIf="regStep === 2" class="au-step-pane">
              <div class="au-field">
                <label for="reg-email">Adresse e-mail professionnelle ou personnelle</label>
                <div class="au-input-wrap">
                  <span class="au-lead-ic"><app-icon name="mail" [size]="17"></app-icon></span>
                  <input id="reg-email" type="email" [(ngModel)]="regForm.email" name="regEmail" placeholder="nom@exemple.com" />
                </div>
              </div>

              <div class="au-field">
                <label for="reg-tel">Numéro de téléphone</label>
                <div class="au-input-wrap">
                  <span class="au-lead-ic"><app-icon name="phone" [size]="17"></app-icon></span>
                  <input id="reg-tel" type="tel" [(ngModel)]="regForm.telephone" name="telephone" placeholder="+216 XX XXX XXX" />
                </div>
              </div>

              <!-- PATIENT BRANCH -->
              <ng-container *ngIf="regForm.role === 'PATIENT'">
                <div class="au-field">
                  <label>Groupe sanguin <span class="au-opt">(optionnel)</span></label>
                  <div class="au-blood-grid">
                    <button type="button" class="au-blood-chip" *ngFor="let g of bloodGroups"
                      [class.active]="regForm.groupeSanguin === g" (click)="regForm.groupeSanguin = regForm.groupeSanguin === g ? '' : g">
                      {{ g }}
                    </button>
                  </div>
                </div>

                <div class="au-field">
                  <label for="reg-adr">Ville / Adresse</label>
                  <div class="au-input-wrap">
                    <span class="au-lead-ic"><app-icon name="map-pin" [size]="17"></app-icon></span>
                    <input id="reg-adr" type="text" [(ngModel)]="regForm.adresse" name="adresse" placeholder="Ex : Tunis, Les Berges du Lac" />
                  </div>
                </div>
              </ng-container>

              <!-- MEDECIN BRANCH -->
              <ng-container *ngIf="regForm.role === 'MEDECIN'">
                <div class="au-two-col">
                  <div class="au-field">
                    <label for="reg-spec">Spécialité</label>
                    <select id="reg-spec" class="m-select au-compact-input" [(ngModel)]="regForm.specialite" name="specialite">
                      <option value="">Choisir...</option>
                      <option *ngFor="let s of specialites" [value]="s">{{ s }}</option>
                    </select>
                  </div>
                  <div class="au-field">
                    <label for="reg-exp">Expérience (ans)</label>
                    <input id="reg-exp" type="number" min="0" max="60" class="m-input au-compact-input"
                      [(ngModel)]="regForm.anneesExperience" name="anneesExperience" placeholder="Ex : 8" />
                  </div>
                </div>

                <div class="au-field">
                  <label for="reg-cab">Adresse du cabinet</label>
                  <div class="au-input-wrap">
                    <span class="au-lead-ic"><app-icon name="map-pin" [size]="17"></app-icon></span>
                    <input id="reg-cab" type="text" [(ngModel)]="regForm.adresseCabinet" name="adresseCabinet" placeholder="Ex : Centre Médical Pasteur, Tunis" />
                  </div>
                </div>

                <div class="au-field">
                  <label>Diplôme ou carte professionnelle <span class="au-opt">(analyse IA)</span></label>
                  <label class="au-upload-zone" [class.uploaded]="!!regForm.documentProfessionnel">
                    <input type="file" accept=".pdf,.png,.jpg,.jpeg" (change)="onDiplomaSelected($event)" hidden />
                    <div class="au-upload-ic">
                      <app-icon [name]="regForm.documentProfessionnel ? 'check-circle' : 'upload'" [size]="20"></app-icon>
                    </div>
                    <div class="au-upload-txt">
                      <strong>{{ diplomaUploading ? 'Envoi sécurisé en cours...' : (diplomaFileName || 'Importer votre diplôme') }}</strong>
                      <span>{{ regForm.documentProfessionnel ? 'Document vérifié et prêt pour validation' : 'Formats PDF, JPG ou PNG · Max 8 Mo' }}</span>
                    </div>
                  </label>
                </div>
              </ng-container>
            </div>

            <!-- STEP 3: SECURITY -->
            <div *ngIf="regStep === 3" class="au-step-pane">
              <div class="au-summary-card">
                <div class="au-sum-av" [class.teal]="regForm.role === 'MEDECIN'">
                  {{ (regForm.nom || 'U')[0].toUpperCase() }}
                </div>
                <div class="au-sum-meta">
                  <strong>{{ regForm.role === 'MEDECIN' ? 'Dr. ' : '' }}{{ regForm.nom }}</strong>
                  <span>{{ regForm.email }} · {{ regForm.role === 'MEDECIN' ? (regForm.specialite || 'Médecin') : 'Compte Patient' }}</span>
                </div>
                <span class="m-pill" [ngClass]="regForm.role === 'MEDECIN' ? 'm-pill-teal' : 'm-pill-blue'">
                  {{ regForm.role === 'MEDECIN' ? 'Praticien' : 'Patient' }}
                </span>
              </div>

              <div class="au-field">
                <label for="reg-pass">Mot de passe</label>
                <div class="au-input-wrap">
                  <span class="au-lead-ic"><app-icon name="lock" [size]="17"></app-icon></span>
                  <input id="reg-pass" [type]="showPass ? 'text' : 'password'" [(ngModel)]="regForm.motDePasse" name="regPass"
                    placeholder="Minimum 6 caractères" autocomplete="new-password" />
                  <button type="button" class="au-eye-btn" (click)="showPass = !showPass">
                    <app-icon [name]="showPass ? 'eye-off' : 'eye'" [size]="17"></app-icon>
                  </button>
                </div>
                <div class="au-strength-bars">
                  <span [class.on]="passwordStrength >= 1" [class.strong]="passwordStrength >= 3"></span>
                  <span [class.on]="passwordStrength >= 2" [class.strong]="passwordStrength >= 3"></span>
                  <span [class.on]="passwordStrength >= 3" [class.strong]="passwordStrength >= 3"></span>
                  <span [class.on]="passwordStrength >= 4" [class.strong]="passwordStrength >= 4"></span>
                </div>
              </div>

              <div class="au-field">
                <label for="reg-pass2">Confirmer le mot de passe</label>
                <div class="au-input-wrap">
                  <span class="au-lead-ic"><app-icon name="shield-check" [size]="17"></app-icon></span>
                  <input id="reg-pass2" [type]="showPass ? 'text' : 'password'" [(ngModel)]="confirmPassword" name="confirmPassword"
                    placeholder="Retapez votre mot de passe" autocomplete="new-password" />
                </div>
                <span class="au-match-msg" *ngIf="confirmPassword" [class.ok]="confirmPassword === regForm.motDePasse" [class.bad]="confirmPassword !== regForm.motDePasse">
                  {{ confirmPassword === regForm.motDePasse ? 'Les mots de passe correspondent.' : 'Les mots de passe ne correspondent pas.' }}
                </span>
              </div>

              <div class="au-info-box" *ngIf="regForm.role === 'MEDECIN'">
                <app-icon name="info" [size]="16"></app-icon>
                <span>Votre diplôme sera vérifié par notre modèle IA puis validé par l'administrateur avant l'activation du cabinet.</span>
              </div>
            </div>
          </div>

          <!-- ================= FORGOT PASSWORD VIEW ================= -->
          <div *ngIf="view === 'forgot'" class="au-form">
            <div class="au-field">
              <label for="fp-email">Adresse e-mail du compte</label>
              <div class="au-input-wrap">
                <span class="au-lead-ic"><app-icon name="mail" [size]="17"></app-icon></span>
                <input id="fp-email" type="email" [(ngModel)]="forgotEmail" name="forgotEmail" placeholder="nom@exemple.com" />
              </div>
            </div>

            <button type="button" class="m-btn m-btn-outline au-submit" (click)="sendForgotToken()" [disabled]="loading">
              <span>{{ loading ? 'Génération...' : 'Générer un jeton de réinitialisation' }}</span>
            </button>

            <ng-container *ngIf="resetStage === 2">
              <div class="au-field">
                <label for="fp-token">Jeton reçu</label>
                <input id="fp-token" type="text" class="m-input" [(ngModel)]="resetToken" name="resetToken" placeholder="Collez le jeton" />
              </div>
              <div class="au-field">
                <label for="fp-newpass">Nouveau mot de passe</label>
                <input id="fp-newpass" type="password" class="m-input" [(ngModel)]="resetNewPassword" name="resetNewPassword" placeholder="Minimum 6 caractères" />
              </div>
              <button type="button" class="m-btn m-btn-primary au-submit" (click)="submitResetPassword()" [disabled]="loading">
                <span>Valider le nouveau mot de passe</span>
              </button>
            </ng-container>
          </div>
        </div>
      </div>

      <!-- ORGANIZED DOCKED ACTION FOOTER FOR SIGNUP WIZARD -->
      <footer class="au-wizard-dock" *ngIf="view === 'auth' && mode === 'register'">
        <div class="au-dock-inner" [class.single]="regStep === 1">
          <button *ngIf="regStep > 1" type="button" class="m-btn m-btn-outline" (click)="prevRegStep()" [disabled]="loading">
            <app-icon name="chevron-left" [size]="17"></app-icon>
            <span>Précédent</span>
          </button>

          <button *ngIf="regStep < 3" type="button" class="m-btn m-btn-primary" (click)="nextRegStep()">
            <span>Continuer</span>
            <app-icon name="arrow-right" [size]="17"></app-icon>
          </button>

          <button *ngIf="regStep === 3" type="button" class="m-btn m-btn-primary" (click)="submitRegister()" [disabled]="loading || diplomaUploading">
            <span>{{ loading ? 'Création...' : 'Créer mon compte' }}</span>
            <app-icon name="check-circle" [size]="17" *ngIf="!loading"></app-icon>
          </button>
        </div>
      </footer>
    </div>

    <!-- CLOUD SERVER CONFIG BOTTOM SHEET -->
    <div class="m-sheet-backdrop" *ngIf="showServerSheet" (click)="showServerSheet = false">
      <div class="m-sheet" (click)="$event.stopPropagation()">
        <div class="m-sheet-handle"></div>
        <h3 style="margin:0 0 6px;font-size:17px;font-weight:800">Connexion Cloud &amp; Serveur</h3>
        <p style="margin:0 0 14px;font-size:12.5px;color:#64748B">
          Par défaut l'application utilise le serveur Cloud partagé (MongoDB Atlas + Render) afin de synchroniser Web et Mobile en direct.
        </p>

        <div class="au-field" style="margin-bottom:12px">
          <label for="srv-url">URL du serveur API</label>
          <input id="srv-url" type="text" class="m-input" [(ngModel)]="serverInput"
            placeholder="https://smarthealthcare-backend-lm9a.onrender.com" />
        </div>

        <div class="au-srv-presets">
          <button type="button" class="m-btn m-btn-outline m-btn-sm" (click)="useDefaultCloud()">Cloud Officiel</button>
          <button type="button" class="m-btn m-btn-outline m-btn-sm" (click)="testServerPing()">Tester ping</button>
        </div>

        <div class="au-srv-status" *ngIf="pingMessage">{{ pingMessage }}</div>

        <button type="button" class="m-btn m-btn-primary" style="width:100%;margin-top:14px" (click)="saveServerUrl()">
          Enregistrer cette configuration
        </button>
      </div>
    </div>
  `,
  styles: [`
    :host{display:block;height:100%;overflow:hidden}
    .au-page{
      height:100%;display:flex;flex-direction:column;
      background:radial-gradient(circle at 92% 4%, rgba(15,98,254,.07), transparent 44%), #FFFFFF;
      overflow:hidden;
    }

    .au-nav{
      display:flex;align-items:center;justify-content:space-between;flex-shrink:0;
      padding:calc(14px + env(safe-area-inset-top,0px)) 18px 8px;
      background:rgba(255,255,255,.92);backdrop-filter:blur(10px);
    }
    .au-back-pill{
      display:inline-flex;align-items:center;gap:5px;padding:7px 12px 7px 9px;
      border-radius:999px;border:1px solid #E2E8F0;background:#F8FAFC;
      color:#0F172A;font-size:12.5px;font-weight:700;cursor:pointer;
    }
    .au-nav-tools{display:flex;align-items:center;gap:8px}
    .au-tool-btn{
      position:relative;width:38px;height:38px;border-radius:12px;
      border:1px solid #E2E8F0;background:#FFFFFF;color:#334155;
      display:flex;align-items:center;justify-content:center;cursor:pointer;
    }
    .au-status-dot{
      position:absolute;top:6px;right:6px;width:7px;height:7px;border-radius:999px;
      background:#94A3B8;border:1.5px solid #FFFFFF;
    }
    .au-status-dot.ok{background:#10B981}
    .au-status-dot.err{background:#E11D48}

    .au-scroll{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch}
    .au-container{max-width:440px;margin:0 auto;padding:12px 20px 28px;display:flex;flex-direction:column;gap:18px}

    .au-brand-head{display:flex;flex-direction:column;gap:12px}
    .au-mark{
      width:44px;height:44px;border-radius:14px;
      background:linear-gradient(135deg,#0F62FE 0%,#0284C7 100%);
      color:#FFFFFF;display:flex;align-items:center;justify-content:center;
      box-shadow:0 10px 24px -8px rgba(15,98,254,.55);
    }
    .au-kicker{display:block;font-size:10.5px;font-weight:800;letter-spacing:.12em;color:#0F62FE;margin-bottom:4px}
    .au-brand-text h1{margin:0 0 4px;font-size:24px;font-weight:800;letter-spacing:-.025em;color:#0F172A;line-height:1.15}
    .au-brand-text p{margin:0;font-size:13px;line-height:1.45;color:#64748B}

    .au-seg{
      display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;
      border-radius:14px;background:#F1F5F9;border:1px solid #E2E8F0;
    }
    .au-seg button{
      border:none;border-radius:10px;padding:10px 12px;font-family:inherit;
      font-size:13px;font-weight:700;color:#64748B;background:transparent;cursor:pointer;
      transition:all .18s ease;
    }
    .au-seg button.active{
      background:#FFFFFF;color:#0F172A;
      box-shadow:0 2px 8px rgba(15,23,42,.08);
    }

    .au-form,.au-wizard{display:flex;flex-direction:column;gap:15px}
    .au-step-pane{display:flex;flex-direction:column;gap:14px;animation:mFadeSlide .2s ease}

    .au-field{display:flex;flex-direction:column;gap:6px}
    .au-field label{font-size:12.5px;font-weight:700;color:#1E293B}
    .au-opt{font-weight:500;color:#94A3B8}
    .au-lbl-row{display:flex;align-items:center;justify-content:space-between}
    .au-link-sm{border:none;background:none;padding:0;font-family:inherit;font-size:12px;font-weight:700;color:#0F62FE;cursor:pointer}

    .au-input-wrap{
      position:relative;display:flex;align-items:center;
      height:50px;border-radius:14px;border:1.5px solid #CBD5E1;background:#FFFFFF;
      transition:border-color .18s ease, box-shadow .18s ease;
    }
    .au-input-wrap:focus-within{
      border-color:#0F62FE;box-shadow:0 0 0 4px rgba(15,98,254,.11);
    }
    .au-lead-ic{
      width:42px;height:100%;display:flex;align-items:center;justify-content:center;
      color:#64748B;flex-shrink:0;
    }
    .au-input-wrap input{
      flex:1;min-width:0;height:100%;border:none;outline:none;background:transparent;
      font-family:inherit;font-size:14px;font-weight:500;color:#0F172A;padding-right:12px;
    }
    .au-input-wrap input::placeholder{color:#94A3B8;font-weight:400}
    .au-eye-btn{
      width:42px;height:100%;border:none;background:transparent;color:#64748B;
      display:flex;align-items:center;justify-content:center;cursor:pointer;
    }

    .au-compact-input{min-height:46px;padding:9px 12px;font-size:13.5px}
    .au-submit{width:100%;min-height:52px;margin-top:4px;font-size:14.5px}

    .au-trust-strip{
      display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;
      padding-top:10px;border-top:1px solid #F1F5F9;margin-top:4px;
    }
    .au-trust-item{display:flex;align-items:center;gap:6px;font-size:11.5px;font-weight:600;color:#64748B}
    .au-qr-link{
      display:inline-flex;align-items:center;gap:5px;border:none;background:#EDF5FF;
      color:#0043CE;padding:6px 11px;border-radius:999px;font-family:inherit;font-size:11.5px;font-weight:700;cursor:pointer;
    }

    /* STEPPER */
    .au-stepper{
      display:flex;align-items:center;justify-content:space-between;gap:8px;
      padding:10px 12px;border-radius:14px;background:#F8FAFC;border:1px solid #E2E8F0;
    }
    .au-step{display:flex;align-items:center;gap:6px;cursor:default}
    .au-step.done{cursor:pointer}
    .au-step-num{
      width:24px;height:24px;border-radius:999px;font-size:11.5px;font-weight:800;
      display:flex;align-items:center;justify-content:center;
      background:#E2E8F0;color:#64748B;transition:all .2s ease;
    }
    .au-step.active .au-step-num{background:#0F62FE;color:#FFFFFF;box-shadow:0 4px 12px rgba(15,98,254,.35)}
    .au-step.done .au-step-num{background:#059669;color:#FFFFFF}
    .au-step-lbl{font-size:12px;font-weight:700;color:#64748B}
    .au-step.active .au-step-lbl,.au-step.done .au-step-lbl{color:#0F172A}
    .au-step-line{flex:1;height:2px;border-radius:99px;background:#E2E8F0}
    .au-step-line.done{background:#059669}

    /* ROLE CARDS */
    .au-role-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .au-role-card{
      text-align:left;padding:13px;border-radius:16px;border:1.5px solid #E2E8F0;
      background:#FFFFFF;display:flex;flex-direction:column;gap:4px;cursor:pointer;
      transition:all .18s ease;
    }
    .au-role-card.active{border-color:#0F62FE;background:#F5F9FF;box-shadow:0 8px 20px -10px rgba(15,98,254,.35)}
    .au-role-top{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:4px}
    .au-role-ic{
      width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;
    }
    .au-role-ic.blue{background:#EDF5FF;color:#0F62FE}
    .au-role-ic.teal{background:#CCFBF1;color:#0F766E}
    .au-role-check{
      width:20px;height:20px;border-radius:999px;background:#0F62FE;color:#fff;
      display:flex;align-items:center;justify-content:center;
    }
    .au-role-check.teal{background:#0D9488}
    .au-role-card strong{font-size:14px;font-weight:800;color:#0F172A}
    .au-role-card span{font-size:11.5px;color:#64748B}

    .au-two-col{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .au-gender-seg{
      display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:3px;height:46px;
      border-radius:14px;background:#F1F5F9;border:1px solid #E2E8F0;
    }
    .au-gender-seg button{
      border:none;border-radius:10px;background:transparent;color:#64748B;
      font-family:inherit;font-size:13px;font-weight:700;cursor:pointer;
    }
    .au-gender-seg button.active{background:#FFFFFF;color:#0F172A;box-shadow:0 2px 6px rgba(15,23,42,.08)}

    .au-blood-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}
    .au-blood-chip{
      height:38px;border-radius:11px;border:1.5px solid #E2E8F0;background:#FFFFFF;
      font-family:inherit;font-size:12.5px;font-weight:700;color:#334155;cursor:pointer;
    }
    .au-blood-chip.active{border-color:#0F62FE;background:#EDF5FF;color:#0043CE}

    .au-upload-zone{
      display:flex;align-items:center;gap:12px;padding:13px 14px;border-radius:16px;
      border:1.5px dashed #94A3B8;background:#F8FAFC;cursor:pointer;transition:all .18s ease;
    }
    .au-upload-zone.uploaded{border-style:solid;border-color:#059669;background:#ECFDF5}
    .au-upload-ic{
      width:40px;height:40px;border-radius:12px;background:#FFFFFF;border:1px solid #E2E8F0;
      color:#0F62FE;display:flex;align-items:center;justify-content:center;flex-shrink:0;
    }
    .au-upload-zone.uploaded .au-upload-ic{color:#059669;border-color:#A7F3D0}
    .au-upload-txt strong{display:block;font-size:13px;color:#0F172A}
    .au-upload-txt span{display:block;font-size:11.5px;color:#64748B}

    .au-summary-card{
      display:flex;align-items:center;gap:11px;padding:12px 14px;border-radius:16px;
      background:#F8FAFC;border:1px solid #E2E8F0;
    }
    .au-sum-av{
      width:38px;height:38px;border-radius:12px;background:#0F62FE;color:#fff;
      font-weight:800;font-size:15px;display:flex;align-items:center;justify-content:center;flex-shrink:0;
    }
    .au-sum-av.teal{background:#0D9488}
    .au-sum-meta{flex:1;min-width:0}
    .au-sum-meta strong{display:block;font-size:13.5px;color:#0F172A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .au-sum-meta span{display:block;font-size:11.5px;color:#64748B;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

    .au-strength-bars{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin-top:2px}
    .au-strength-bars span{height:4px;border-radius:99px;background:#E2E8F0;transition:background .2s ease}
    .au-strength-bars span.on{background:#F59E0B}
    .au-strength-bars span.strong{background:#059669}

    .au-match-msg{font-size:11.5px;font-weight:600}
    .au-match-msg.ok{color:#059669}
    .au-match-msg.bad{color:#E11D48}

    .au-info-box{
      display:flex;align-items:flex-start;gap:9px;padding:12px;border-radius:14px;
      background:#F0FDFA;border:1px solid #99F6E4;color:#0F766E;font-size:12px;font-weight:600;
    }

    /* DOCKED ORGANIZED FOOTER BUTTONS */
    .au-wizard-dock{
      position:relative;z-index:20;
      flex-shrink:0;background:#FFFFFF;border-top:1px solid #E2E8F0;
      padding:12px 20px calc(16px + env(safe-area-inset-bottom,0px));
    }
    .au-dock-inner{
      max-width:440px;margin:0 auto;display:grid;grid-template-columns:1fr 1.6fr;gap:10px;
    }
    .au-dock-inner.single{grid-template-columns:1fr}
    .au-dock-inner .m-btn{width:100%;min-height:50px}

    .au-srv-presets{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    .au-srv-status{
      margin-top:10px;padding:10px 12px;border-radius:12px;
      background:#F8FAFC;border:1px solid #E2E8F0;font-size:12px;font-weight:600;color:#0F172A;
    }
  `]
})
export class MobileAuthPage implements OnInit {
  view: 'auth' | 'forgot' = 'auth';
  mode: 'login' | 'register' = 'login';
  regStep = 1;
  showPass = false;
  loading = false;
  diplomaUploading = false;
  diplomaFileName = '';
  confirmPassword = '';

  cloudOnline: boolean | null = null;
  showServerSheet = false;
  serverInput = environment.apiUrl;
  pingMessage = '';

  toast: { type: 'success' | 'error' | 'info'; text: string } | null = null;

  loginForm = { email: '', motDePasse: '' };

  regForm: any = {
    role: 'PATIENT',
    nom: '',
    sexe: 'Homme',
    dateNaissance: '',
    email: '',
    telephone: '',
    adresse: '',
    groupeSanguin: '',
    specialite: '',
    anneesExperience: '',
    adresseCabinet: '',
    documentProfessionnel: '',
    motDePasse: ''
  };

  forgotEmail = '';
  resetStage = 1;
  resetToken = '';
  resetNewPassword = '';

  readonly bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  readonly specialites = [
    'Médecine Générale',
    'Cardiologie',
    'Dermatologie',
    'Pédiatrie',
    'Gynécologie',
    'Neurologie',
    'Ophtalmologie',
    'Orthopédie',
    'ORL',
    'Pneumologie',
    'Gastro-entérologie',
    'Endocrinologie',
    'Psychiatrie',
    'Radiologie'
  ];

  constructor(
    private http: HttpClient,
    private session: AuthSessionService,
    public router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const u = this.session.current;
    if (u?.token) {
      if (u.role === 'PATIENT') this.router.navigate(['/patient']);
      else if (u.role === 'MEDECIN') this.router.navigate(['/medecin']);
    }
    this.checkCloudHealth();
  }

  get passwordStrength(): number {
    const p = this.regForm.motDePasse || '';
    let s = 0;
    if (p.length >= 6) s++;
    if (p.length >= 8) s++;
    if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
    if (/[0-9!@#$%^&*]/.test(p)) s++;
    return s;
  }

  switchMode(next: 'login' | 'register'): void {
    this.mode = next;
    this.view = 'auth';
    this.regStep = 1;
  }

  handleTopBack(): void {
    if (this.view === 'forgot') {
      this.view = 'auth';
      return;
    }
    if (this.mode === 'register' && this.regStep > 1) {
      this.regStep--;
      return;
    }
    this.router.navigate(['/welcome']);
  }

  openForgot(): void {
    this.forgotEmail = this.loginForm.email || '';
    this.resetStage = 1;
    this.view = 'forgot';
  }

  goToStep(s: number): void {
    this.regStep = s;
  }

  prevRegStep(): void {
    if (this.regStep > 1) this.regStep--;
  }

  nextRegStep(): void {
    if (this.regStep === 1) {
      if (!this.regForm.nom?.trim()) {
        this.notify('error', 'Veuillez saisir votre nom complet.');
        return;
      }
      this.regStep = 2;
      return;
    }
    if (this.regStep === 2) {
      if (!this.regForm.email?.trim() || !this.regForm.email.includes('@')) {
        this.notify('error', 'Veuillez saisir une adresse e-mail valide.');
        return;
      }
      if (!this.regForm.telephone?.trim()) {
        this.notify('error', 'Veuillez renseigner votre numéro de téléphone.');
        return;
      }
      if (this.regForm.role === 'MEDECIN' && !this.regForm.specialite) {
        this.notify('error', 'Veuillez sélectionner votre spécialité médicale.');
        return;
      }
      this.regStep = 3;
    }
  }

  submitLogin(): void {
    const email = (this.loginForm.email || '').trim();
    const motDePasse = this.loginForm.motDePasse || '';
    if (!email || !motDePasse) {
      this.notify('error', 'E-mail et mot de passe requis.');
      return;
    }

    this.loading = true;
    this.http.post<any>(`${environment.apiUrl}/api/auth/login`, { email, motDePasse }).subscribe({
      next: res => {
        this.loading = false;
        if (!res?.success || !res?.token) {
          this.notify('error', res?.message || 'E-mail ou mot de passe incorrect.');
          this.cdr.detectChanges();
          return;
        }
        this.session.setSession(res);
        const role = (res.role || '').toUpperCase();
        if (role === 'MEDECIN') this.router.navigate(['/medecin']);
        else if (role === 'PATIENT') this.router.navigate(['/patient']);
        else {
          this.notify('info', 'Ce compte Administrateur est géré depuis le portail web.');
          this.session.logout();
        }
        this.cdr.detectChanges();
      },
      error: err => {
        this.loading = false;
        this.notify('error', err?.error?.message || 'Identifiants invalides ou serveur injoignable.');
        this.cdr.detectChanges();
      }
    });
  }

  onDiplomaSelected(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.diplomaUploading = true;
    this.diplomaFileName = file.name;
    const fd = new FormData();
    fd.append('file', file);

    this.http.post<any>(`${environment.apiUrl}/api/auth/upload-diploma`, fd).subscribe({
      next: res => {
        this.diplomaUploading = false;
        this.regForm.documentProfessionnel = res?.url || '';
        this.notify('success', 'Diplôme téléversé avec succès.');
        this.cdr.detectChanges();
      },
      error: err => {
        this.diplomaUploading = false;
        this.diplomaFileName = '';
        this.notify('error', err?.error?.message || 'Échec du téléversement du diplôme.');
        this.cdr.detectChanges();
      }
    });
  }

  submitRegister(): void {
    if ((this.regForm.motDePasse || '').length < 6) {
      this.notify('error', 'Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    if (this.regForm.motDePasse !== this.confirmPassword) {
      this.notify('error', 'Les mots de passe ne correspondent pas.');
      return;
    }

    const payload: any = {
      nom: this.regForm.nom.trim(),
      email: this.regForm.email.trim(),
      motDePasse: this.regForm.motDePasse,
      telephone: this.regForm.telephone.trim(),
      sexe: this.regForm.sexe,
      dateNaissance: this.regForm.dateNaissance || undefined,
      role: this.regForm.role
    };

    if (this.regForm.role === 'PATIENT') {
      payload.adresse = this.regForm.adresse || undefined;
      payload.groupeSanguin = this.regForm.groupeSanguin || undefined;
    } else {
      payload.specialite = this.regForm.specialite;
      payload.anneesExperience = this.regForm.anneesExperience ? Number(this.regForm.anneesExperience) : undefined;
      payload.adresseCabinet = this.regForm.adresseCabinet || undefined;
      payload.documentProfessionnel = this.regForm.documentProfessionnel || undefined;
    }

    this.loading = true;
    this.http.post<any>(`${environment.apiUrl}/api/auth/register`, payload).subscribe({
      next: res => {
        this.loading = false;
        if (res?.success === false) {
          this.notify('error', res?.message || 'Impossible de créer ce compte.');
          this.cdr.detectChanges();
          return;
        }
        if (this.regForm.role === 'MEDECIN' || !res?.token) {
          this.notify('success', res?.message || 'Compte créé ! En attente de validation IA / Admin.');
          this.switchMode('login');
          this.loginForm.email = payload.email;
        } else {
          this.session.setSession(res);
          this.router.navigate(['/patient']);
        }
        this.cdr.detectChanges();
      },
      error: err => {
        this.loading = false;
        this.notify('error', err?.error?.message || 'Impossible de créer ce compte.');
        this.cdr.detectChanges();
      }
    });
  }

  sendForgotToken(): void {
    const email = (this.forgotEmail || '').trim();
    if (!email) {
      this.notify('error', 'Entrez votre adresse e-mail.');
      return;
    }
    this.loading = true;
    this.http.post<any>(`${environment.apiUrl}/api/auth/forgot-password`, { email }).subscribe({
      next: res => {
        this.loading = false;
        this.resetStage = 2;
        if (res?.resetToken) this.resetToken = res.resetToken;
        this.notify('success', 'Jeton généré. Définissez votre nouveau mot de passe.');
        this.cdr.detectChanges();
      },
      error: err => {
        this.loading = false;
        this.notify('error', err?.error?.message || 'Erreur lors de la demande.');
        this.cdr.detectChanges();
      }
    });
  }

  submitResetPassword(): void {
    if (!this.resetToken.trim() || (this.resetNewPassword || '').length < 6) {
      this.notify('error', 'Jeton et mot de passe (6+ car.) requis.');
      return;
    }
    this.loading = true;
    this.http.post<any>(`${environment.apiUrl}/api/auth/reset-password`, {
      token: this.resetToken.trim(),
      newPassword: this.resetNewPassword
    }).subscribe({
      next: () => {
        this.loading = false;
        this.view = 'auth';
        this.mode = 'login';
        this.loginForm.email = this.forgotEmail;
        this.notify('success', 'Mot de passe mis à jour. Connectez-vous.');
        this.cdr.detectChanges();
      },
      error: err => {
        this.loading = false;
        this.notify('error', err?.error?.message || 'Jeton invalide ou expiré.');
        this.cdr.detectChanges();
      }
    });
  }

  checkCloudHealth(): void {
    this.http.get(`${environment.apiUrl}/api/system-config/global`).subscribe({
      next: () => { this.cloudOnline = true; this.cdr.detectChanges(); },
      error: () => { this.cloudOnline = false; this.cdr.detectChanges(); }
    });
  }

  openServerSheet(): void {
    this.serverInput = environment.apiUrl;
    this.pingMessage = '';
    this.showServerSheet = true;
  }

  useDefaultCloud(): void {
    this.serverInput = 'https://smarthealthcare-backend-lm9a.onrender.com';
  }

  testServerPing(): void {
    const clean = (this.serverInput || '').trim().replace(/\/+$/, '');
    this.pingMessage = 'Test en cours...';
    const target = /^https?:\/\//i.test(clean) ? clean : `http://${clean}:8081`;
    this.http.get<any>(`${target}/api/system-config/global`).subscribe({
      next: () => {
        this.pingMessage = 'Serveur Cloud actif et synchronisé (HTTP 200 OK).';
        this.cdr.detectChanges();
      },
      error: () => {
        this.pingMessage = 'Serveur injoignable ou en cours de démarrage (Render Cold Start 30s).';
        this.cdr.detectChanges();
      }
    });
  }

  saveServerUrl(): void {
    const clean = (this.serverInput || '').trim().replace(/\/+$/, '');
    if (clean && typeof localStorage !== 'undefined') {
      localStorage.setItem('sh_server_host', clean);
      localStorage.setItem('sh_cloud_v1', '1');
    }
    this.showServerSheet = false;
    this.checkCloudHealth();
    this.notify('success', 'Serveur mis à jour : ' + environment.apiUrl);
  }

  private notify(type: 'success' | 'error' | 'info', text: string): void {
    this.toast = { type, text };
    setTimeout(() => { this.toast = null; this.cdr.detectChanges(); }, 4200);
  }
}

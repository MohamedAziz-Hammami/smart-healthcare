import { Component, Output, EventEmitter, ViewEncapsulation, OnInit, Inject, PLATFORM_ID, ChangeDetectorRef } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-login-form',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  templateUrl: './login-form.component.html',
  styleUrls: ['./login-form.component.css'],
  encapsulation: ViewEncapsulation.None
})
export class LoginFormComponent implements OnInit {

  email: string = '';
  password: string = '';
  showPassword: boolean = false;
  errorMessage: string = '';
  successMessage: string = '';
  isLoading: boolean = false;

  @Output() switchToForgot = new EventEmitter<void>();
  @Output() switchToSignup = new EventEmitter<void>();

  constructor(
    private router: Router,
    private http: HttpClient,
    private cdr: ChangeDetectorRef,
    @Inject(PLATFORM_ID) private platformId: object
  ) {}

  ngOnInit() {
    if (!isPlatformBrowser(this.platformId)) return;
    const notice = sessionStorage.getItem('authNotice');
    if (notice) {
      this.successMessage = notice;
      sessionStorage.removeItem('authNotice');
    }
  }

  togglePassword() {
    this.showPassword = !this.showPassword;
  }

  onLogin() {
    this.errorMessage = '';
    this.successMessage = '';

    if (!this.email || !this.password) {
      this.errorMessage = 'Veuillez entrer votre email et votre mot de passe.';
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(this.email)) {
      this.errorMessage = 'Format d\'email invalide.';
      return;
    }

    this.isLoading = true;

    this.http.post<any>(`${environment.apiUrl}/api/auth/login`, {
      email: this.email,
      motDePasse: this.password
    }).subscribe({
      next: (response) => {
        this.isLoading = false;

        if (response.success) {
          const userData = {
            userId: response.userId,
            nom: (response.nom || '').replace(/^Dr\.\s*/i, ''),
            email: response.email,
            telephone: response.telephone || '',
            role: response.role,
            token: response.token || '',
            statut: response.statut || '',
            dateNaissance: response.dateNaissance || '',
            sexe: response.sexe || '',
            adresse: response.adresse || '',
            groupeSanguin: response.groupeSanguin || '',
            specialite: response.specialite || '',
            anneesExperience: response.anneesExperience || '',
            adresseCabinet: response.adresseCabinet || ''
          };

          localStorage.setItem('user', JSON.stringify(userData));
          if (response.token) {
            localStorage.setItem('token', response.token);
          } else {
            localStorage.removeItem('token');
          }

          if (response.role === 'ADMIN') {
            this.router.navigate(['/admin']);
          } else if (response.role === 'MEDECIN') {
            this.router.navigate(['/medecin']);
          } else {
            this.router.navigate(['/patient']);
          }
        } else {
          this.errorMessage = response.message || 'Identifiants invalides.';
          this.cdr.detectChanges();
        }
      },
      error: (err) => {
        this.isLoading = false;
        this.errorMessage = err?.error?.message || 'Impossible de contacter le serveur.';
        this.cdr.detectChanges();
      }
    });
  }

  goToForgotPassword() {
    this.switchToForgot.emit();
  }

  goToSignup() {
    this.switchToSignup.emit();
  }
}

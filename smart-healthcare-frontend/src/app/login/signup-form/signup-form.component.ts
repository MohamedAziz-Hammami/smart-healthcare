import { Component, Output, EventEmitter, ViewEncapsulation, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { timeout } from 'rxjs';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-signup-form',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  templateUrl: './signup-form.component.html',
  styleUrls: ['./signup-form.component.css'],
  encapsulation: ViewEncapsulation.None
})
export class SignupFormComponent implements OnInit {
  name: string = '';
  email: string = '';
  password: string = '';
  passwordConfirm: string = '';
  phone: string = '';
  dateNaissance: string = '';
  age: string = '—';
  ageNumber: number = 0;
  sexe: string = '';
  role: string = '';
  adressePatient: string = '';
  groupeSanguin: string = '';
  specialite: string = '';
  experience: number | null = null;
  adresseMedecin: string = '';
  file: File | null = null;
  fileName: string = '';
  uploadingFile: boolean = false;
  documentUrl: string = '';
  showPassword: boolean = false;
  showPasswordConfirm: boolean = false;
  passwordStrength: string = '';
  message: string = '';
  messageType: string = '';
  isLoading: boolean = false;
  readonly CLOUD_NAME = 'ds5bzalt5';
  readonly UPLOAD_PRESET = 'TEST111';
  specialites: string[] = [];

  @Output() switchToLogin = new EventEmitter<void>();

  constructor(private router: Router, private http: HttpClient) {}

  ngOnInit() {
    this.loadSpecialites();
  }

  loadSpecialites() {
    this.setDefaultSpecialites();
    if (typeof localStorage !== 'undefined') {
      const token = localStorage.getItem('token');
      const userStr = localStorage.getItem('user');
      const isAdmin = userStr ? JSON.parse(userStr)?.role === 'ADMIN' : false;
      if (token && isAdmin) {
        this.http.get<any[]>(`${environment.apiUrl}/api/admin/specialties`).subscribe({
          next: (data) => {
            const fetched = (data || []).map((s: any) => s.name || s).filter((n: any) => !!n);
            if (fetched.length > 0) this.specialites = fetched;
          },
          error: () => {}
        });
      }
    }
  }

  setDefaultSpecialites() {
    this.specialites = [
      'Cardiologie', 'Dermatologie', 'Gastro-entérologie', 'Médecine générale',
      'Neurologie', 'Ophtalmologie', 'Orthopédie', 'Pédiatrie', 'Psychiatrie',
      'Rhumatologie', 'Urologie', 'ORL', 'Gynécologie',
      'Endocrinologie', 'Pneumologie', 'Dentiste'
    ].sort();
  }

  getExperienceLabel(): string {
    const y = this.experience ?? 0;
    if (y <= 0) return '';
    return "ans d'expérience";
  }

  getExperienceClass(): string {
    const y = this.experience ?? 0;
    if (y <= 0) return '';
    if (y >= 20) return 'tier-legend';
    if (y >= 15) return 'tier-master';
    if (y >= 10) return 'tier-gold';
    if (y >= 6) return 'tier-expert';
    if (y >= 3) return 'tier-confirm';
    return 'tier-debut';
  }

  togglePassword(field: string) {
    if (field === 'password') { this.showPassword = !this.showPassword; }
    else { this.showPasswordConfirm = !this.showPasswordConfirm; }
  }

  checkPasswordStrength() {
    const password = this.password;
    if (password.length === 0) { this.passwordStrength = ''; return; }
    let strength = 0;
    if (password.length >= 8) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^A-Za-z0-9]/.test(password)) strength++;
    if (strength <= 1) this.passwordStrength = 'weak';
    else if (strength <= 3) this.passwordStrength = 'medium';
    else this.passwordStrength = 'strong';
  }

  calculateAge() {
    if (!this.dateNaissance) { this.age = '—'; this.ageNumber = 0; return; }
    const birthDate = new Date(this.dateNaissance);
    const today = new Date();
    let calculatedAge = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) { calculatedAge--; }
    this.ageNumber = calculatedAge;
    this.age = calculatedAge + ' ans';
  }

  isAgeValid(): boolean { return this.ageNumber >= 18 && this.ageNumber > 0; }
  showAgeError(): boolean { return this.dateNaissance !== '' && this.ageNumber < 18; }

  formatPhone() {
    let value = this.phone.replace(/\D/g, '');
    if (value.startsWith('216')) value = value.substring(3);
    if (value.length <= 2) this.phone = value ? '+216 ' + value : '';
    else if (value.length <= 5) this.phone = '+216 ' + value.slice(0, 2) + ' ' + value.slice(2);
    else this.phone = '+216 ' + value.slice(0, 2) + ' ' + value.slice(2, 5) + ' ' + value.slice(5, 8);
  }

  passwordsMatch(): boolean { return this.password === this.passwordConfirm && this.passwordConfirm.length > 0; }

  onFileChange(event: any) {
    if (event.target.files.length > 0) {
      const selectedFile = event.target.files[0];
      const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
      if (!allowed.includes(selectedFile.type)) { this.message = 'Format autorisé : PDF, JPG, PNG uniquement.'; this.messageType = 'error'; return; }
      if (selectedFile.size > 5 * 1024 * 1024) { this.message = 'Taille maximale du fichier : 5 Mo.'; this.messageType = 'error'; return; }
      this.file = selectedFile;
      this.fileName = selectedFile.name;
      this.message = '';
    }
  }

  uploadDocumentToServer(): Promise<string> {
    return new Promise((resolve, reject) => {
      if (!this.file) { resolve(''); return; }
      this.uploadingFile = true;
      const formData = new FormData();
      formData.append('file', this.file);
      this.http.post<any>(`${environment.apiUrl}/api/auth/upload-diploma`, formData)
        .pipe(timeout(45000))
        .subscribe({
          next: (r) => { this.uploadingFile = false; resolve(r.url); },
          error: (e) => { this.uploadingFile = false; reject(e); }
        });
    });
  }

  async onRegister() {
    this.message = '';
    if (!this.name || !this.email || !this.phone || !this.password || !this.passwordConfirm || !this.role) {
      this.message = 'Veuillez remplir tous les champs obligatoires.';
      this.messageType = 'error';
      return;
    }
    const re = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    if (!re.test(this.password)) {
      this.message = 'Mot de passe invalide (8 caractères min., majuscule, chiffre, caractère spécial).';
      this.messageType = 'error';
      return;
    }
    if (this.password !== this.passwordConfirm) {
      this.message = 'Les mots de passe ne correspondent pas.';
      this.messageType = 'error';
      return;
    }
    if (!this.dateNaissance || !this.sexe) {
      this.message = 'La date de naissance et le sexe sont requis.';
      this.messageType = 'error';
      return;
    }
    if (this.ageNumber < 18) {
      this.message = 'Vous devez avoir au moins 18 ans.';
      this.messageType = 'error';
      return;
    }
    if (this.role === 'patient' && (!this.adressePatient || !this.groupeSanguin)) {
      this.message = 'Adresse et groupe sanguin requis.';
      this.messageType = 'error';
      return;
    }
    if (this.role === 'medecin' && (!this.specialite || !this.experience || !this.adresseMedecin)) {
      this.message = 'Tous les champs professionnels médecin sont requis.';
      this.messageType = 'error';
      return;
    }
    if (this.role === 'medecin' && !this.file) {
      this.message = 'Document professionnel requis.';
      this.messageType = 'error';
      return;
    }

    let documentUrl = '';
    if (this.role === 'medecin' && this.file) {
      try {
        documentUrl = await this.uploadDocumentToServer();
      } catch {
        this.isLoading = false;
        this.message = 'Erreur lors du téléversement du document.';
        this.messageType = 'error';
        return;
      }
    }

    this.isLoading = true;
    const d: any = {
      nom: this.name,
      email: this.email,
      motDePasse: this.password,
      telephone: this.phone,
      sexe: this.sexe,
      dateNaissance: this.dateNaissance,
      role: this.role.toUpperCase(),
      statut: this.role === 'medecin' ? 'EN_ATTENTE' : 'ACTIF'
    };
    if (this.role === 'patient') {
      d.adresse = this.adressePatient;
      d.groupeSanguin = this.groupeSanguin;
    }
    if (this.role === 'medecin') {
      d.specialite = this.specialite;
      d.anneesExperience = this.experience;
      d.adresseCabinet = this.adresseMedecin;
      d.documentProfessionnel = documentUrl;
    }

    this.http.post<any>(`${environment.apiUrl}/api/auth/register`, d)
      .pipe(timeout(30000))
      .subscribe({
        next: (r) => {
          this.isLoading = false;
          if (r.success) {
            if (r.role === 'PATIENT') {
              localStorage.setItem('user', JSON.stringify({
                userId: r.userId, nom: r.nom, email: r.email, telephone: r.telephone,
                role: r.role, statut: r.statut, dateNaissance: r.dateNaissance,
                sexe: r.sexe, adresse: r.adresse, groupeSanguin: r.groupeSanguin, token: r.token || ''
              }));
              if (r.token) { localStorage.setItem('token', r.token); }
              else { localStorage.removeItem('token'); }
              this.message = 'Compte créé avec succès. Bienvenue ' + r.nom + '.';
              this.messageType = 'success';
            } else if (r.role === 'MEDECIN') {
              this.message = 'Demande envoyée avec succès. Votre compte est en attente de validation (24 à 48h).';
              this.messageType = 'pending';
              sessionStorage.setItem('authNotice', 'Votre compte médecin a été créé et est actuellement en attente de validation par l\'administration (délai estimé : 24 à 48 heures).');
            }
            setTimeout(() => { this.resetForm(); this.switchToLogin.emit(); }, 3000);
          } else {
            this.message = r.message;
            this.messageType = 'error';
          }
        },
        error: (e) => {
          this.isLoading = false;
          this.message = e.error?.message || 'Erreur lors de l\'inscription.';
          this.messageType = 'error';
        }
      });
  }

  resetForm() {
    this.name = ''; this.email = ''; this.password = ''; this.passwordConfirm = ''; this.phone = '';
    this.dateNaissance = ''; this.age = '—'; this.ageNumber = 0; this.sexe = ''; this.role = '';
    this.adressePatient = ''; this.groupeSanguin = ''; this.specialite = ''; this.experience = null;
    this.adresseMedecin = ''; this.file = null; this.fileName = ''; this.documentUrl = '';
    this.passwordStrength = ''; this.message = '';
  }

  goToLogin() { this.switchToLogin.emit(); }
}

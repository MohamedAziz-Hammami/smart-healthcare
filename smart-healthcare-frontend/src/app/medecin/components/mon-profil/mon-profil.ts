import { Component, OnInit, ChangeDetectorRef, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-mon-profil',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  templateUrl: './mon-profil.html',
  styleUrl: './mon-profil.css'
})
export class MonProfilComponent implements OnInit {
  medecinId: string = '';
  editMode: boolean = false;
  toast: any = null;

  showPasswordModal = false;
  passwordData = { currentPassword: '', newPassword: '', confirmPassword: '' };
  showCurrentPassword = false;
  showNewPassword = false;
  showConfirmPassword = false;

  showDeleteModal = false;
  deletePassword = '';
  showDeletePassword = false;

  profil: any = {
    nom: '', email: '', telephone: '',
    specialite: '', anneesExperience: '', adresseCabinet: ''
  };

  editData: any = {};

  @ViewChild('sigCanvas') sigCanvas?: ElementRef<HTMLCanvasElement>;
  signatureData: string = '';
  signatureInk: string = '#172b4d';
  signatureSaving: boolean = false;
  hasDrawnStroke: boolean = false;
  private isDrawing = false;
  private lastX = 0;
  private lastY = 0;

  constructor(private http: HttpClient, private router: Router, private cdr: ChangeDetectorRef) {}

  ngOnInit() {
    if (typeof localStorage !== 'undefined') {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr);
        this.medecinId = user.userId || user.id || user._id || '';
        this.profil = {
          nom: (user.nom || '').replace(/^Dr\.\s*/i, '').trim(),
          email: user.email || '',
          telephone: user.telephone || '',
          specialite: user.specialite || '',
          anneesExperience: user.anneesExperience || '',
          adresseCabinet: user.adresseCabinet || ''
        };
        this.signatureData = user.signatureData || '';
      }
    }
    this.loadProfil();
  }

  loadProfil() {
    if (!this.medecinId) return;
    this.http.get<any>(`${environment.apiUrl}/api/medecins/${this.medecinId}`)
      .subscribe({
        next: (data) => {
          this.profil = {
            nom: (data.nom || '').replace(/^Dr\.\s*/i, '').trim(),
            email: data.email || '',
            telephone: data.telephone || '',
            specialite: data.specialite || '',
            anneesExperience: data.anneesExperience || '',
            adresseCabinet: data.adresseCabinet || ''
          };
          this.signatureData = data.signatureData || '';
          this.syncLocalUser({ signatureData: this.signatureData });
          this.cdr.detectChanges();
        },
        error: (err) => console.error('Erreur profil:', err)
      });
  }

  startEdit() {
    this.editData = { ...this.profil };
    this.editMode = true;
  }

  cancelEdit() {
    this.editMode = false;
  }

  saveEdit() {
    this.http.put(`${environment.apiUrl}/api/medecins/${this.medecinId}/profil`, this.editData)
      .subscribe({
        next: (data: any) => {
          this.profil = {
            nom: (data.nom || '').replace(/^Dr\.\s*/i, '').trim(),
            email: data.email || '',
            telephone: data.telephone || '',
            specialite: data.specialite || '',
            anneesExperience: data.anneesExperience || '',
            adresseCabinet: data.adresseCabinet || ''
          };
          if (typeof localStorage !== 'undefined') {
            const userStr = localStorage.getItem('user');
            if (userStr) {
              const user = JSON.parse(userStr);
              user.nom = this.profil.nom;
              user.telephone = this.profil.telephone;
              user.specialite = this.profil.specialite;
              user.anneesExperience = this.profil.anneesExperience;
              user.adresseCabinet = this.profil.adresseCabinet;
              localStorage.setItem('user', JSON.stringify(user));
            }
          }
          this.editMode = false;
          this.showToast('success', 'Profil mis à jour avec succès.');
          this.cdr.detectChanges();
        },
        error: () => this.showToast('error', 'Erreur lors de la mise à jour du profil.')
      });
  }

  openPasswordModal() { this.showPasswordModal = true; }
  closePasswordModal() {
    this.showPasswordModal = false;
    this.passwordData = { currentPassword: '', newPassword: '', confirmPassword: '' };
    this.showCurrentPassword = false;
    this.showNewPassword = false;
    this.showConfirmPassword = false;
  }

  togglePassword(field: 'current' | 'new' | 'confirm' | 'delete') {
    if (field === 'current') this.showCurrentPassword = !this.showCurrentPassword;
    if (field === 'new') this.showNewPassword = !this.showNewPassword;
    if (field === 'confirm') this.showConfirmPassword = !this.showConfirmPassword;
    if (field === 'delete') this.showDeletePassword = !this.showDeletePassword;
  }

  savePassword() {
    if (!this.passwordData.currentPassword || !this.passwordData.newPassword || !this.passwordData.confirmPassword) {
      this.showToast('error', 'Veuillez remplir tous les champs du mot de passe.');
      return;
    }
    if (this.passwordData.newPassword !== this.passwordData.confirmPassword) {
      this.showToast('error', 'Les nouveaux mots de passe ne correspondent pas.');
      return;
    }
    if (this.passwordData.newPassword.length < 6) {
      this.showToast('error', 'Le nouveau mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    this.http.put(`${environment.apiUrl}/api/users/${this.medecinId}/change-password`, {
      currentPassword: this.passwordData.currentPassword,
      newPassword: this.passwordData.newPassword
    }, { responseType: 'text' }).subscribe({
      next: () => { this.closePasswordModal(); this.showToast('success', 'Mot de passe modifié avec succès.'); },
      error: (err) => this.showToast('error', this.extractErrorMessage(err, 'Mot de passe actuel incorrect.'))
    });
  }

  openDeleteModal() { this.showDeleteModal = true; }
  closeDeleteModal() {
    this.showDeleteModal = false;
    this.deletePassword = '';
    this.showDeletePassword = false;
  }

  confirmDelete() {
    this.http.request('DELETE', `${environment.apiUrl}/api/users/${this.medecinId}/delete-self`, {
      body: { password: this.deletePassword },
      responseType: 'text'
    }).subscribe({
      next: () => {
        if (typeof localStorage !== 'undefined') localStorage.clear();
        this.router.navigate(['/login']);
      },
      error: (err) => this.showToast('error', this.extractErrorMessage(err, 'Mot de passe incorrect.'))
    });
  }

  private extractErrorMessage(err: any, fallback: string): string {
    if (typeof err?.error === 'string' && err.error.trim()) return err.error;
    if (typeof err?.error?.message === 'string' && err.error.message.trim()) return err.error.message;
    if (typeof err?.message === 'string' && err.message.trim()) return err.message;
    return fallback;
  }

  showToast(type: string, message: string) {
    this.toast = { type, message };
    this.cdr.detectChanges();
    setTimeout(() => { this.toast = null; this.cdr.detectChanges(); }, 3500);
  }

  getInitials(): string {
    return (this.profil.nom || 'DR').split(' ')
      .map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);
  }

  private getCanvasPoint(evt: PointerEvent): { x: number; y: number } {
    const canvas = this.sigCanvas?.nativeElement;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / (rect.width || 1);
    const scaleY = canvas.height / (rect.height || 1);
    return {
      x: (evt.clientX - rect.left) * scaleX,
      y: (evt.clientY - rect.top) * scaleY
    };
  }

  onSigPointerDown(evt: PointerEvent) {
    const canvas = this.sigCanvas?.nativeElement;
    if (!canvas) return;
    canvas.setPointerCapture?.(evt.pointerId);
    const pt = this.getCanvasPoint(evt);
    this.isDrawing = true;
    this.lastX = pt.x;
    this.lastY = pt.y;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = this.signatureInk;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 1.4, 0, Math.PI * 2);
      ctx.fill();
      this.hasDrawnStroke = true;
    }
  }

  onSigPointerMove(evt: PointerEvent) {
    if (!this.isDrawing) return;
    const canvas = this.sigCanvas?.nativeElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const pt = this.getCanvasPoint(evt);
    ctx.strokeStyle = this.signatureInk;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(this.lastX, this.lastY);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    this.lastX = pt.x;
    this.lastY = pt.y;
    this.hasDrawnStroke = true;
  }

  onSigPointerUp() {
    this.isDrawing = false;
  }

  clearSignatureCanvas() {
    const canvas = this.sigCanvas?.nativeElement;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    this.hasDrawnStroke = false;
  }

  setSignatureInk(color: string) {
    this.signatureInk = color;
  }

  saveDrawnSignature() {
    const canvas = this.sigCanvas?.nativeElement;
    if (!canvas || !this.hasDrawnStroke) {
      this.showToast('error', 'Veuillez tracer votre signature avant de l\'enregistrer.');
      return;
    }
    const dataUrl = canvas.toDataURL('image/png');
    this.persistSignature(dataUrl);
  }

  onSignatureFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.showToast('error', 'Format invalide. Veuillez importer une image PNG ou JPG.');
      input.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 520;
        const maxH = 190;
        const ratio = Math.min(maxW / img.width, maxH / img.height, 1);
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        const off = document.createElement('canvas');
        off.width = w;
        off.height = h;
        const ctx = off.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          this.persistSignature(off.toDataURL('image/png'));
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  deleteSignature() {
    this.persistSignature('');
  }

  private persistSignature(dataUrl: string) {
    if (!this.medecinId) return;
    this.signatureSaving = true;
    this.http.put<any>(`${environment.apiUrl}/api/medecins/${this.medecinId}/signature`, {
      signatureData: dataUrl
    }).subscribe({
      next: (res) => {
        this.signatureSaving = false;
        this.signatureData = res?.signatureData ?? dataUrl;
        this.clearSignatureCanvas();
        this.syncLocalUser({ signatureData: this.signatureData });
        this.showToast('success', dataUrl
          ? 'Signature médicale enregistrée. Elle figurera sur vos ordonnances et dossiers livrés.'
          : 'Signature médicale supprimée.');
        this.cdr.detectChanges();
      },
      error: () => {
        this.signatureSaving = false;
        this.showToast('error', 'Impossible d\'enregistrer la signature.');
        this.cdr.detectChanges();
      }
    });
  }

  private syncLocalUser(patch: Record<string, any>) {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem('user');
    if (!raw) return;
    try {
      const u = JSON.parse(raw);
      localStorage.setItem('user', JSON.stringify({ ...u, ...patch }));
    } catch {}
  }
}

import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

/**
 * Resolves the active Wi-Fi LAN origin for generated QR verification links
 * even when the portal is opened from localhost or after a Wi-Fi IP change.
 */
@Injectable({ providedIn: 'root' })
export class LanOriginService {
  private resolvedOrigin: string | null = null;
  private inflight = false;

  constructor(private http: HttpClient) {}

  getOrigin(): string {
    if (typeof window !== 'undefined') {
      const host = window.location.hostname;
      if (host && host !== 'localhost' && host !== '127.0.0.1') {
        return window.location.origin;
      }
    }
    return this.resolvedOrigin || environment.lanOrigin;
  }

  refresh(onUpdate?: () => void): void {
    if (typeof window !== 'undefined') {
      const host = window.location.hostname;
      if (host && host !== 'localhost' && host !== '127.0.0.1') {
        this.resolvedOrigin = window.location.origin;
        return;
      }
    }
    if (this.resolvedOrigin || this.inflight) return;
    this.inflight = true;
    this.http.get<{ frontendOrigin?: string }>(`${environment.apiUrl}/api/verify/lan-origin`).subscribe({
      next: (res) => {
        if (res?.frontendOrigin && !res.frontendOrigin.includes('127.0.0.1')) {
          this.resolvedOrigin = res.frontendOrigin;
        }
        this.inflight = false;
        onUpdate?.();
      },
      error: () => {
        this.inflight = false;
      }
    });
  }
}

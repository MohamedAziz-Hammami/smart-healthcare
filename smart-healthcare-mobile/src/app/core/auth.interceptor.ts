import { HttpInterceptorFn } from '@angular/common/http';
import { environment } from '../../environments/environment';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token =
    typeof localStorage !== 'undefined'
      ? localStorage.getItem('token') || (() => {
          try {
            const raw = localStorage.getItem('user');
            return raw ? JSON.parse(raw)?.token : null;
          } catch {
            return null;
          }
        })()
      : null;

  const isPublicAuth =
    req.url.includes('/api/auth/login') ||
    req.url.includes('/api/auth/register') ||
    req.url.includes('/api/password-reset/') ||
    req.url.includes('/api/verify/');

  const isBackendApi =
    req.url.startsWith(environment.apiUrl) ||
    req.url.includes('/api/') ||
    /:8081(\/|$)/.test(req.url);

  if (!token || !isBackendApi || isPublicAuth) {
    return next(req);
  }

  return next(
    req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    })
  );
};

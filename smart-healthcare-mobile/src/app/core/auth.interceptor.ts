import { HttpInterceptorFn } from '@angular/common/http';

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

  const isApi = /:8081(\/|$)/.test(req.url) || req.url.startsWith('/api/');
  if (!token || !isApi) {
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

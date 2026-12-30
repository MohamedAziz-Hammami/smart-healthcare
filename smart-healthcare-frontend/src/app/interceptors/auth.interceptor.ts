import { HttpInterceptorFn } from '@angular/common/http';
import { environment } from '../../environments/environment';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const host =
    typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : 'localhost';

  // Rewrite any legacy hardcoded localhost/127.0.0.1 backend URLs to configured API URL
  let targetUrl = req.url;
  if (/^http:\/\/(localhost|127\.0\.0\.1):8081(\/|$)/.test(targetUrl)) {
    targetUrl = targetUrl.replace(/^http:\/\/(localhost|127\.0\.0\.1):8081/, environment.apiUrl);
  }
  if (host !== 'localhost' && host !== '127.0.0.1') {
    targetUrl = targetUrl
      .replace(/^http:\/\/(localhost|127\.0\.0\.1):5000/, `http://${host}:5000`);
  }

  const forwardedReq = targetUrl !== req.url ? req.clone({ url: targetUrl }) : req;

  const isBackendRequest =
    forwardedReq.url.startsWith(environment.apiUrl) ||
    /^https?:\/\/[^/]+:8081(\/|$)/.test(forwardedReq.url) ||
    forwardedReq.url.startsWith('/api/');
  if (!isBackendRequest) {
    return next(forwardedReq);
  }

  const isPublicAuthEndpoint = /\/api\/(auth\/login|auth\/register|password-reset\/|verify\/)/.test(
    forwardedReq.url
  );
  if (isPublicAuthEndpoint) {
    return next(forwardedReq);
  }

  const userRaw = localStorage.getItem('user');
  if (!userRaw) {
    return next(forwardedReq);
  }

  try {
    const user = JSON.parse(userRaw);
    const token = localStorage.getItem('token') || user?.token;
    if (!token) {
      return next(forwardedReq);
    }

    const authReq = forwardedReq.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    });
    return next(authReq);
  } catch {
    return next(forwardedReq);
  }
};

import { HttpInterceptorFn } from '@angular/common/http';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const host =
    typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : 'localhost';

  // Rewrite any hardcoded localhost/127.0.0.1 backend URLs when accessed over Wi-Fi LAN IP
  let targetUrl = req.url;
  if (host !== 'localhost' && host !== '127.0.0.1') {
    targetUrl = targetUrl
      .replace(/^http:\/\/(localhost|127\.0\.0\.1):8081/, `http://${host}:8081`)
      .replace(/^http:\/\/(localhost|127\.0\.0\.1):5000/, `http://${host}:5000`);
  }

  const forwardedReq = targetUrl !== req.url ? req.clone({ url: targetUrl }) : req;

  const isBackendRequest =
    /^http:\/\/[^/]+:8081(\/|$)/.test(forwardedReq.url) || forwardedReq.url.startsWith('/api/');
  if (!isBackendRequest) {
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

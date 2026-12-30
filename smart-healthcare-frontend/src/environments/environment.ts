const currentHost =
  typeof window !== 'undefined' && window.location?.hostname
    ? window.location.hostname
    : 'localhost';

export const environment = {
  production: false,
  apiUrl: 'https://smarthealthcare-backend-lm9a.onrender.com',
  wsUrl: 'wss://smarthealthcare-backend-lm9a.onrender.com/ws',
  aiUrl: `http://${currentHost}:5000`,
  lanOrigin: 'http://10.100.59.173:4200'
};

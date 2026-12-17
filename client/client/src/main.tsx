import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { AnnouncerProvider } from './components/AnnouncerProvider.tsx';
import { AuthProvider } from './components/AuthProvider.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AnnouncerProvider>
      <AuthProvider>
        <App />
      </AuthProvider>
    </AnnouncerProvider>
  </StrictMode>,
);

// Service worker only in production builds, so dev never serves stale files.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => console.warn('Service worker registration failed', err));
  });
}

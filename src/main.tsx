import { useProgressStore } from './store/useProgressStore';
import { startStudentArchive } from './recording/studentArchive';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-700.css';
import '@fontsource/ibm-plex-sans-arabic/latin-400.css';
import '@fontsource/ibm-plex-sans-arabic/latin-500.css';
import '@fontsource/ibm-plex-sans-arabic/latin-600.css';
import '@fontsource/ibm-plex-sans-arabic/latin-700.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-600.css';
import './styles/tokens.css';
import './packs/cpp/theme.css';
import './styles.css';
import './styles/lesson.css';
import './styles/coach.css';
import './styles/teacher-hand.css';
import './styles/design-system.css';
import './styles/reviewers.css';
import './styles/challenge-theme.css';
import './styles/challenge-desktop.css';
import './styles/coach-identity.css';
import './styles/challenge-mobile.css';
import './styles/coach-reading.css';
import { installTelemetry } from './engine/telemetry';

startStudentArchive(() => useProgressStore.getState().studentName);
installTelemetry();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').then((registration) => registration.update());
  });
}

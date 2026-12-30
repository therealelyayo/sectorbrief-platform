import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles/design-system.css';
import { PlatformProvider } from './context/PlatformContext.jsx';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <PlatformProvider>
      <App />
    </PlatformProvider>
  </React.StrictMode>
);

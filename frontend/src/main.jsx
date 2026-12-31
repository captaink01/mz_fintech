import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import './index.css';
import Tour from './pages/Tour.jsx';
const previewOnly = import.meta.env.VITE_TOUR_ONLY;

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {previewOnly || location.pathname === '/tour' ? (
      <Tour previewOnly={previewOnly} />
    ) : (
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    )}
  </React.StrictMode>,
);

import React from 'react';
import ReactDOM from 'react-dom/client';
import OutputApp from './OutputApp';
import './styles/output.css';

const rootElement = document.getElementById('root');

if (rootElement) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <OutputApp />
    </React.StrictMode>
  );
}

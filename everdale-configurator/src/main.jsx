import React from 'react';
import { createRoot } from 'react-dom/client';
const root = createRoot(document.getElementById('root'));
if (
  location.pathname.startsWith('/showroom') ||
  (location.pathname === '/' && !location.search)
) {
  import('./showroom/Showroom').then(({ default: Showroom }) =>
    root.render(<Showroom />),
  );
} else {
  Promise.all([import('./App'), import('./index.css')]).then(
    ([{ default: App }]) => root.render(<App />),
  );
}

import React from 'react';
import { createRoot } from 'react-dom/client';
const query = new URLSearchParams(location.search);
const legacy = ['product', 'purchaseMode', 'width', 'finish', 'tab'].some(key => query.has(key));
const root = createRoot(document.getElementById('root'));
if (
  location.pathname.startsWith('/showroom') ||
  (location.pathname === '/' && !legacy)
) {
  import('./showroom/Showroom').then(({ default: Showroom }) =>
    root.render(<Showroom />),
  );
} else {
  Promise.all([import('./App'), import('./index.css')]).then(
    ([{ default: App }]) => root.render(<App />),
  );
}

import React from 'react';
import { createRoot } from 'react-dom/client';

const showroom = /^\/showroom(?:\/|$)/.test(location.pathname);
const Page = React.lazy(() =>
  showroom
    ? import('./showroom/Showroom')
    : Promise.all([import('./App'), import('./index.css')]).then(
        ([app]) => app,
      ),
);

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <React.Suspense fallback={null}>
      <Page />
    </React.Suspense>
  </React.StrictMode>,
);

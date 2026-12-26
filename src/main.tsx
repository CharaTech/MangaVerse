import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import './index.css';
import App from './App.tsx';

// Mount the React application inside StrictMode on the root element
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

/* Scroll detection for scrollbar effects */
let scrollTimeout: ReturnType<typeof setTimeout> | null = null;

/**
 * Toggles the scrolling body class with a debounce so it clears once scrolling stops.
 */
const onScroll = () => {
  // Flag the page as scrolling so scrollbar effects activate
  document.body.classList.add('scrolling');
  // Restart the idle timer so the class survives continuous scrolling
  if (scrollTimeout) clearTimeout(scrollTimeout);
  scrollTimeout = setTimeout(() => {
    // Drop the scrolling class after 300ms without new scroll events
    document.body.classList.remove('scrolling');
    scrollTimeout = null;
  }, 300);
};

// Listen for scroll events passively to drive the scrollbar effects
document.addEventListener('scroll', onScroll, { passive: true });

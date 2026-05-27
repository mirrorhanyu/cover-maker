import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Register font using the FontFace API with a single-word alias.
// Using 115-Black (the heaviest weight available) for maximum visual impact.
const FONT_ALIAS = 'AlibabaPuHuiTi3Black';

const fontFace = new FontFace(
  FONT_ALIAS,
  "url('/fonts/AlibabaPuHuiTi-3-115-Black.woff2') format('woff2'), url('/fonts/AlibabaPuHuiTi-3-115-Black.ttf') format('truetype')",
);

fontFace.load().then((loaded) => {
  document.fonts.add(loaded);
  console.log(`[Font] "${FONT_ALIAS}" loaded — status: ${loaded.status}`);
}).catch((err) => {
  console.error(`[Font] Failed to load "${FONT_ALIAS}":`, err);
});

// Wait for ALL fonts to be ready, then mount the app.
document.fonts.ready.then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
});

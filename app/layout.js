import { Inter, Pixelify_Sans } from 'next/font/google';
import './design/palette.css';
import './style.css';
import './design/geometry.css';
import './design/stages.css';

// Game pairing: a pixel font (Pixelify Sans) for titles, the HUD and numbers; Inter for reading.
const pixel = Pixelify_Sans({ subsets: ['latin'], weight: ['400', '600', '700'], variable: '--font-pixel', display: 'swap' });
const sans = Inter({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-sans', display: 'swap' });

export const metadata = {
  title: 'Scranton Scattered',
  description: 'Thirteen case files, three hearts and one hidden sentence. An office treasure hunt.'
};

export default function Layout({ children }) {
  return <html lang="en" className={`theme-light ${pixel.variable} ${sans.variable}`}>
    <body>{children}</body>
  </html>;
}

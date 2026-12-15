import { Fraunces, Inter } from 'next/font/google';
import './design/palette.css';
import './style.css';
import './design/geometry.css';
import './design/stages.css';

// Literary-journal pairing: a light display serif (Fraunces, weight 400) for headlines and passages, Inter for everything else.
const serif = Fraunces({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-serif', display: 'swap' });
const sans = Inter({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-sans', display: 'swap' });

export const metadata = {
  title: 'The Sentence Hunt | Scranton Edition',
  description: 'Thirteen case files. Three hearts. One golden ticket.'
};

export default function Layout({ children }) {
  return <html lang="en" className={`${serif.variable} ${sans.variable}`}>
    <body>{children}</body>
  </html>;
}

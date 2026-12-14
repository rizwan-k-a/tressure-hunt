import { Archivo, DM_Sans, IBM_Plex_Mono } from 'next/font/google';
import './design/palette.css';
import './style.css';
import './design/geometry.css';
import './design/stages.css';

const archivo = Archivo({ subsets: ['latin'], weight: ['700', '800', '900'], variable: '--font-archivo', display: 'swap' });
const dmSans = DM_Sans({ subsets: ['latin'], weight: ['400', '500', '700'], variable: '--font-dm-sans', display: 'swap' });
const plexMono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['500', '600'], variable: '--font-plex-mono', display: 'swap' });

export const metadata = {
  title: 'The Sentence Hunt | Scranton Edition',
  description: 'Thirteen case files. Three hearts. One golden ticket.'
};

export default function Layout({ children }) {
  return <html lang="en" className={`${archivo.variable} ${dmSans.variable} ${plexMono.variable}`}>
    <body>{children}</body>
  </html>;
}

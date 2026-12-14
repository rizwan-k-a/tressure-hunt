import { Noto_Serif, Poppins } from 'next/font/google';
import './design/palette.css';
import './style.css';
import './design/geometry.css';
import './design/stages.css';

// CRED-style pairing: a serif for headlines, a geometric sans (Poppins) for everything else, numbers included.
const serif = Noto_Serif({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-serif', display: 'swap' });
const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-poppins', display: 'swap' });

export const metadata = {
  title: 'The Sentence Hunt | Scranton Edition',
  description: 'Thirteen case files. Three hearts. One golden ticket.'
};

export default function Layout({ children }) {
  return <html lang="en" className={`${serif.variable} ${poppins.variable}`}>
    <body>{children}</body>
  </html>;
}

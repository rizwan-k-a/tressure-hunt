import './style.css';

export const metadata = {
  title: 'The Sentence Hunt | Scranton Edition',
  description: 'Thirteen case files. Three hearts. One golden ticket.'
};

export default function Layout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}

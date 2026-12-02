import { Footer } from '@/components/organisms/Footer/Footer';
import { Header } from '@/components/organisms/Header/Header';

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh flex flex-col bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-action focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-action-on-primary"
      >
        Skip to main content
      </a>
      <Header />
      <div id="main-content" className="flex-1 flex flex-col">
        {children}
      </div>
      <Footer />
    </div>
  );
}

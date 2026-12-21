import type { Metadata } from 'next';
import {
  Architects_Daughter,
  DM_Sans,
  Plus_Jakarta_Sans,
  Quicksand,
} from 'next/font/google';
import { AppProviders } from '@/components/providers/app-providers';
import './globals.css';
import { SpeedInsights } from "@vercel/speed-insights/next"

const quicksand = Quicksand({
  subsets: ['latin'],
  weight: ['300', '400', '500', '700'],
  variable: '--font-quicksand',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '600', '800'],
  variable: '--font-plus-jakarta',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  variable: '--font-dm-sans',
});

const architectsDaughter = Architects_Daughter({
  subsets: ['latin'],
  weight: ['400'],
  variable: '--font-architects-daughter',
});

export const metadata: Metadata = {
  title: 'trem de nó — feito à mão',
  description:
    'gostinho de praia em Minas, jeitinho mineiro na Bahia. peças em macramê para decoração, mesa posta e bolsas feitas nó por nó.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="pt-BR"
      className={`${quicksand.variable} ${plusJakartaSans.variable} ${dmSans.variable} ${architectsDaughter.variable}`}
    >
      <SpeedInsights />
      <body className="min-h-screen bg-background text-foreground font-sans antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}

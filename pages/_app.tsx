/**
 * @author Hudson Silva Borges
 */
import type { AppProps } from 'next/app';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useEffect } from 'react';

import Analytics from '../components/analytics';
import Footer from '../components/footer';
import Header from '../components/header';
import * as gtag from '../lib/gtag';
import { basePath } from '../next.config';
import { ConfigProvider } from '../providers/ConfigProvider';
import { SessionProvider } from '../providers/SessionProvider';
import { styled } from '../stitches.config';
import '../styles/globals.css';

const Grid = styled('div', {
  display: 'flex',
  flexDirection: 'column',
  maxWidth: 'calc(100% - 15px)',
  height: '100%',
  width: '100%',
});

const MainContent = styled('main', { flexGrow: 1 });

export default function App({ Component, pageProps }: AppProps) {
  const router = useRouter();

  useEffect(() => {
    const handleRouteChange = (url) => {
      gtag.pageview(url);
    };
    router.events.on('routeChangeComplete', handleRouteChange);
    return () => {
      router.events.off('routeChangeComplete', handleRouteChange);
    };
  }, [router.events]);

  return (
    <>
      <Head>
        <link rel="shortcut icon" href={`${basePath}/favicon.ico`} type="image/x-icon" />
        <link rel="describedby" href={`${basePath}/llms.txt`} />

        <meta
          property="og:image"
          content="https://hsborges.github.io/bibtex-normalizer/images/social-card.png"
        />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta
          property="og:image:alt"
          content="A BibTeX entry before and after it is normalized: aligned and sorted fields, the author as Knuth, Donald E., and no keywords"
        />
        <meta name="twitter:card" content="summary_large_image" />
        <meta property="og:site_name" content="BibTeX Normalizer" />
        <meta property="og:type" content="website" />
        <meta property="og:locale" content="en_US" />

        <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
      </Head>
      <ConfigProvider>
        <SessionProvider>
          <Grid>
            <Header />
            <MainContent>
              <Component {...pageProps} />
            </MainContent>
            <Footer />
          </Grid>
        </SessionProvider>
      </ConfigProvider>
      <Analytics />
    </>
  );
}

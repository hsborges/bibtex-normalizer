import Head from 'next/head';

const SITE_URL = 'https://hsborges.github.io/bibtex-normalizer';

/** Tags that identify a page to search engines and in shared links. `path` starts with a slash. */
export default function PageHead(props: { title: string; description: string; path: string }) {
  const url = `${SITE_URL}${props.path}`;

  return (
    <Head>
      <title>{props.title}</title>
      <meta name="description" content={props.description} />
      <link rel="canonical" href={url} />
      <meta property="og:title" content={props.title} />
      <meta property="og:description" content={props.description} />
      <meta property="og:url" content={url} />
    </Head>
  );
}

<script lang="ts">
  import { resolveSeoMeta, type SeoMetaInput } from '#lib/domain/seo/metadata.ts';
  import { serializeJsonLd, type JsonLdGraph } from '#lib/domain/seo/structured-data.ts';

  type Props = SeoMetaInput & {
    readonly canonicalPath?: string;
    readonly jsonLd?: JsonLdGraph | Record<string, unknown> | null;
  };

  let {
    title,
    description,
    path,
    canonicalPath,
    origin,
    robots,
    ogType,
    ogLocale,
    ogTitle,
    ogDescription,
    image,
    imageAlt,
    twitterCard,
    alternates,
    jsonLd = null,
  }: Props = $props();

  const isNoindex = $derived(
    typeof robots === 'string' && robots.trim().toLowerCase().startsWith('noindex'),
  );

  const effectiveCanonicalPath = $derived(
    !isNoindex && typeof canonicalPath === 'string' && canonicalPath.trim().length > 0
      ? canonicalPath
      : path,
  );

  const meta = $derived(
    resolveSeoMeta({
      title,
      description,
      path: effectiveCanonicalPath,
      origin,
      robots,
      ogType,
      ogLocale,
      ogTitle,
      ogDescription,
      image,
      imageAlt,
      twitterCard,
      alternates,
    }),
  );

  const jsonLdScript = $derived(
    jsonLd
      ? '<script type="application/ld+json">' + serializeJsonLd(jsonLd) + '</' + 'script>'
      : '',
  );
</script>

<svelte:head>
  <title>{meta.title}</title>
  <meta name="description" content={meta.description} />
  <meta name="robots" content={meta.robots} />
  <link rel="canonical" href={meta.canonicalUrl} />
  {#each meta.alternates as alt (alt.lang)}
    <link rel="alternate" hreflang={alt.lang} href={alt.href} />
  {/each}
  <meta property="og:site_name" content={meta.siteName} />
  <meta property="og:type" content={meta.ogType} />
  <meta property="og:locale" content={meta.ogLocale} />
  <meta property="og:title" content={meta.ogTitle} />
  <meta property="og:description" content={meta.ogDescription} />
  <meta property="og:url" content={meta.ogUrl} />
  <meta property="og:image" content={meta.imageUrl} />
  <meta property="og:image:width" content={String(meta.imageWidth)} />
  <meta property="og:image:height" content={String(meta.imageHeight)} />
  <meta property="og:image:alt" content={meta.imageAlt} />
  <meta name="twitter:card" content={meta.twitterCard} />
  <meta name="twitter:title" content={meta.ogTitle} />
  <meta name="twitter:description" content={meta.ogDescription} />
  <meta name="twitter:image" content={meta.imageUrl} />
  <meta name="twitter:image:alt" content={meta.imageAlt} />
  {#if jsonLdScript}
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    {@html jsonLdScript}
  {/if}
</svelte:head>

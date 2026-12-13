<script lang="ts">
  import type { Path } from '$app/types';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { locales, localizeHref } from '#lib/paraglide/runtime.js';
  import favicon from '#lib/assets/favicon.svg';
  import { initTheme } from '#lib/client/theme.svelte.ts';
  import '@fontsource/outfit/500.css';
  import '@fontsource/outfit/600.css';
  import '@fontsource/outfit/700.css';
  import '@fontsource/plus-jakarta-sans/400.css';
  import '@fontsource/plus-jakarta-sans/500.css';
  import '@fontsource/plus-jakarta-sans/600.css';
  import '@fontsource/plus-jakarta-sans/700.css';
  import '../app.css';
  import Footer from '#lib/components/organisms/Footer.svelte';
  import Navbar from '#lib/components/organisms/Navbar.svelte';
  import NavDrawer from '#lib/components/organisms/NavDrawer.svelte';
  import type { LayoutProps } from './$types';

  let { data, children }: LayoutProps = $props();

  let isDrawerOpen = $state(false);
  let isAccountMenuOpen = $state(false);
  let menuButtonEl: HTMLButtonElement | undefined = $state();

  const isActiveLesson = $derived(page.url.pathname.startsWith('/learn/'));
  const isStudySurface = $derived(page.url.pathname === '/learn' || isActiveLesson);

  $effect(() => initTheme(data.initialTheme));

  function toggleDrawer() {
    const next = !isDrawerOpen;
    if (next) {
      isAccountMenuOpen = false;
    }
    isDrawerOpen = next;
  }

  function handleAccountMenuChange(open: boolean) {
    if (open) {
      isDrawerOpen = false;
    }
  }
</script>

<svelte:head><link rel="icon" href={favicon} /></svelte:head>

<div
  class="app-shell"
  class:app-shell--lesson={isActiveLesson}
  data-surface={isStudySurface ? 'study' : undefined}
>
  {#if isActiveLesson}
    <div class="lesson-viewport">
      {@render children()}
    </div>
  {:else}
    <Navbar
      user={data.user}
      roles={data.roles}
      isAdmin={data.isAdmin}
      {isDrawerOpen}
      bind:accountMenuOpen={isAccountMenuOpen}
      bind:menuButtonEl
      onMenuClick={toggleDrawer}
      onAccountMenuChange={handleAccountMenuChange}
    />
    <NavDrawer
      isOpen={isDrawerOpen}
      onClose={() => (isDrawerOpen = false)}
      returnFocusTo={menuButtonEl ?? null}
    />

    <main class="main-content">
      {@render children()}
    </main>

    <Footer />
  {/if}
</div>

<div style="display:none">
  {#each locales as locale (locale)}
    <a href={resolve(localizeHref(page.url.pathname, { locale }).replace(/^\/+/, '') as Path)}>
      {locale}
    </a>
  {/each}
</div>

<style>
  .app-shell {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    background-color: var(--color-bg);
    color: var(--color-text);
  }

  .app-shell--lesson {
    min-height: 100svh;
  }

  .lesson-viewport {
    flex: 1 0 auto;
    width: 100%;
    min-height: 100svh;
    display: flex;
    flex-direction: column;
  }

  .main-content {
    flex: 1 0 auto;
    width: 100%;
    max-width: 1360px;
    margin: 0 auto;
    padding: var(--space-xl) var(--space-lg);
  }

  @media (max-width: 640px) {
    .main-content {
      padding: var(--space-lg) var(--space-md);
    }
  }
</style>

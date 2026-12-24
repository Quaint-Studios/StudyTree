<script lang="ts">
  import { untrack } from 'svelte';
  import { Info } from '@lucide/svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import PressCopyButton from '#lib/components/organisms/press/PressCopyButton.svelte';
  import PressMediaFallback from '#lib/components/organisms/press/PressMediaFallback.svelte';
  import PressSection from '#lib/components/organisms/press/PressSection.svelte';
  import type { AnalyticsEventPropsMap } from '#lib/domain/analytics/index.ts';
  import {
    PRESS_MEDIA_UNAVAILABLE_NOTICE,
    PRESS_SCREENSHOTS,
    PRESS_VIDEO_LOOPS,
  } from '#lib/domain/press/press-kit-data.ts';

  type Props = {
    safeId: string;
    isActive?: boolean;
    prefersReducedMotion: boolean;
    copiedKey: string | null;
    failedScreenshots: Record<string, boolean>;
    failedVideos: Record<string, boolean>;
    onScreenshotError: (id: string) => void;
    onVideoError: (id: string) => void;
    onCopy: (
      key: string,
      text: string,
      announcement: string,
      analyticsItem: AnalyticsEventPropsMap['Press Copy Action']['item'],
    ) => void;
    onTrackDownload: (asset: AnalyticsEventPropsMap['Press Kit Downloaded']['asset']) => void;
  };

  let {
    safeId,
    isActive = true,
    prefersReducedMotion,
    copiedKey,
    failedScreenshots,
    failedVideos,
    onScreenshotError,
    onVideoError,
    onCopy,
    onTrackDownload,
  }: Props = $props();

  const WEBP_URL_PATTERN = /\.webp(?:$|[?#])/i;

  let imgEls: (HTMLImageElement | undefined)[] = $state([]);
  let videoEls: (HTMLVideoElement | undefined)[] = $state([]);
  let webpFailed = $state<Record<string, boolean>>({});

  $effect(() => {
    const cleanups: Array<() => void> = [];

    for (let idx = 0; idx < PRESS_SCREENSHOTS.length; idx += 1) {
      const img = imgEls[idx];
      const shot = PRESS_SCREENSHOTS[idx];
      if (!img || !shot) continue;

      const handleError = () => {
        const isWebpSource = !img.currentSrc || WEBP_URL_PATTERN.test(img.currentSrc);
        const canFallbackToPng = untrack(() => !webpFailed[shot.id]);
        if (canFallbackToPng && isWebpSource) {
          webpFailed[shot.id] = true;
          return;
        }
        onScreenshotError(shot.id);
      };
      img.addEventListener('error', handleError);
      cleanups.push(() => {
        img.removeEventListener('error', handleError);
      });

      if (
        img.complete &&
        img.naturalWidth === 0 &&
        Boolean(img.currentSrc || img.getAttribute('src'))
      ) {
        handleError();
      }
    }

    for (let idx = 0; idx < PRESS_VIDEO_LOOPS.length; idx += 1) {
      const video = videoEls[idx];
      const loop = PRESS_VIDEO_LOOPS[idx];
      if (!video || !loop) continue;

      const handleError = () => {
        onVideoError(loop.id);
      };
      video.addEventListener('error', handleError);
      cleanups.push(() => {
        video.removeEventListener('error', handleError);
      });

      if (video.error) {
        handleError();
      }
    }

    return () => {
      for (const cleanup of cleanups) {
        cleanup();
      }
    };
  });

  $effect(() => {
    const canObserve = isActive && typeof IntersectionObserver === 'function';
    const shouldPlay = isActive && !prefersReducedMotion;

    if (!canObserve) {
      for (const video of videoEls) {
        if (video && !video.paused) {
          video.pause();
        }
      }
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const video = entry.target as HTMLVideoElement;
          if (entry.isIntersecting) {
            if (video.preload === 'none') {
              video.preload = 'metadata';
            }
            if (shouldPlay) {
              const playResult = video.play?.();
              if (playResult && typeof playResult.catch === 'function') {
                playResult.catch(() => {
                  // Ignore browser autoplay policy rejections.
                });
              }
            } else if (!video.paused) {
              video.pause();
            }
          } else if (!video.paused) {
            video.pause();
          }
        }
      },
      { rootMargin: '120px 0px', threshold: 0.25 },
    );

    const observedVideos: HTMLVideoElement[] = [];
    for (const video of videoEls) {
      if (!video) continue;
      observedVideos.push(video);
      observer.observe(video);
      if (!shouldPlay && !video.paused) {
        video.pause();
      }
    }

    return () => {
      observer.disconnect();
      for (const video of observedVideos) {
        if (!video.paused) {
          video.pause();
        }
      }
    };
  });
</script>

<PressSection
  id="sec-screenshots"
  title="Product screenshots"
  description="Unedited desktop captures from live StudyTree routes in Light and Dark themes, paired with ready-to-copy accessibility alt text."
>
  <div class="gallery-grid">
    {#each PRESS_SCREENSHOTS as shot, idx (shot.id)}
      {@const shotAltKey = `shot-alt-${shot.id}`}
      {@const isFailed = Boolean(failedScreenshots[shot.id])}
      <article class="media-card">
        <div class="media-card__frame">
          {#if !isFailed}
            {#if !webpFailed[shot.id]}
              <picture class="media-card__picture">
                <source
                  type="image/webp"
                  srcset={shot.previewWebpSrcset}
                  sizes="(max-width: 780px) calc(100vw - 32px), 520px"
                />
                <img
                  bind:this={imgEls[idx]}
                  class="media-card__img"
                  src={shot.url}
                  alt={shot.altText}
                  width="2880"
                  height="1800"
                  loading="lazy"
                  decoding="async"
                />
              </picture>
            {:else}
              <img
                bind:this={imgEls[idx]}
                class="media-card__img"
                src={shot.url}
                alt={shot.altText}
                width="2880"
                height="1800"
                loading="lazy"
                decoding="async"
              />
            {/if}
          {:else}
            <PressMediaFallback
              kind={shot.previewKind}
              prefix="{safeId}-{shot.id}"
              theme={shot.theme}
            />
          {/if}
        </div>

        {#if isFailed}
          <div class="media-notice" role="status">
            <Info size={14} strokeWidth={2} aria-hidden="true" />
            <span>{PRESS_MEDIA_UNAVAILABLE_NOTICE}</span>
          </div>
        {/if}

        <div class="media-card__foot">
          <div class="media-card__top">
            <div class="media-card__heading">
              <h3 class="media-card__title">{shot.title}</h3>
              <p class="media-card__meta">{shot.meta}</p>
            </div>
            <div class="btn-pair">
              <PressCopyButton
                copied={copiedKey === shotAltKey}
                label="Copy Alt Text"
                onclick={() =>
                  onCopy(
                    shotAltKey,
                    shot.altText,
                    `Copied alt text for ${shot.title}.`,
                    'alt_text',
                  )}
              />
              <!-- eslint-disable svelte/no-navigation-without-resolve -->
              <Button
                variant="outline"
                size="xs"
                href={shot.url}
                download={shot.filename}
                target="_blank"
                rel="noopener"
                onclick={() => onTrackDownload('still')}
              >
                Download PNG
              </Button>
              <!-- eslint-enable svelte/no-navigation-without-resolve -->
            </div>
          </div>
          <p class="alt-box">
            <strong class="alt-box__label">Alt text:</strong>
            {shot.altText}
          </p>
        </div>
      </article>
    {/each}
  </div>
</PressSection>

<PressSection
  id="sec-videos"
  title="Silent UI video loops"
  description="Silent-first H.264 MP4 clips ready for press articles, Bluesky, X, LinkedIn, Reddit, and educator guides."
>
  <div class="gallery-grid">
    {#each PRESS_VIDEO_LOOPS as loop, idx (loop.id)}
      {@const loopAltKey = `loop-alt-${loop.id}`}
      {@const isFailed = Boolean(failedVideos[loop.id])}
      <article class="media-card">
        <div class="media-card__frame">
          {#if !isFailed}
            <video
              bind:this={videoEls[idx]}
              class="media-card__video"
              src={loop.url}
              poster={loop.posterUrl}
              muted
              loop
              playsinline
              controls
              preload="none"
              aria-label={loop.title}
            ></video>
          {:else}
            <PressMediaFallback kind={loop.previewKind} prefix="{safeId}-{loop.id}" />
          {/if}
          <span class="pill pill--brand media-card__badge">
            {loop.durationLabel} | Silent MP4
          </span>
        </div>

        {#if isFailed}
          <div class="media-notice" role="status">
            <Info size={14} strokeWidth={2} aria-hidden="true" />
            <span>{PRESS_MEDIA_UNAVAILABLE_NOTICE}</span>
          </div>
        {/if}

        <div class="media-card__foot">
          <div class="media-card__top">
            <div class="media-card__heading">
              <h3 class="media-card__title">{loop.title}</h3>
              <p class="media-card__meta">{loop.meta}</p>
            </div>
            <div class="btn-pair">
              <PressCopyButton
                copied={copiedKey === loopAltKey}
                label="Copy Alt Text"
                onclick={() =>
                  onCopy(
                    loopAltKey,
                    loop.altText,
                    `Copied alt text for ${loop.title}.`,
                    'alt_text',
                  )}
              />
              <!-- eslint-disable svelte/no-navigation-without-resolve -->
              <Button
                variant="outline"
                size="xs"
                href={loop.url}
                download={loop.filename}
                target="_blank"
                rel="noopener"
                onclick={() => onTrackDownload('video')}
              >
                Download MP4
              </Button>
              <!-- eslint-enable svelte/no-navigation-without-resolve -->
            </div>
          </div>
          <p class="alt-box">
            <strong class="alt-box__label">Alt text:</strong>
            {loop.altText}
          </p>
        </div>
      </article>
    {/each}
  </div>
</PressSection>

<style>
  .gallery-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }

  .media-card {
    border: 1px solid var(--color-border);
    border-radius: 14px;
    overflow: hidden;
    background-color: var(--color-surface);
    display: flex;
    flex-direction: column;
  }

  .media-card__frame {
    aspect-ratio: 16 / 10;
    background-color: var(--color-surface-subtle);
    border-bottom: 1px solid var(--color-border-subtle);
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 12px;
  }

  .media-card__picture {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
  }

  .media-card__img,
  .media-card__video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .media-card__badge {
    position: absolute;
    top: 10px;
    right: 10px;
    z-index: 2;
  }

  .media-notice {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 9px 14px;
    font-size: 12px;
    line-height: 1.45;
    background-color: var(--color-info-subtle);
    border-bottom: 1px solid var(--color-info-border);
    color: var(--color-info-fg);
  }

  .media-notice :global(svg) {
    flex-shrink: 0;
    margin-top: 2px;
  }

  .media-card__foot {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    flex: 1 1 auto;
  }

  .media-card__top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px 12px;
    flex-wrap: wrap;
  }

  .media-card__heading {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .media-card__title {
    font-family: var(--font-display);
    font-size: 0.90625rem;
    font-weight: 700;
    color: var(--color-text);
  }

  .media-card__meta {
    font-size: 12px;
    color: var(--color-text-muted);
  }

  .alt-box {
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border-subtle);
    border-radius: 9px;
    padding: 9px 11px;
    font-size: 12px;
    line-height: 1.5;
    color: var(--color-text-secondary);
    margin-top: auto;
  }

  .alt-box__label {
    color: var(--color-text);
    font-weight: 600;
  }

  @media (max-width: 768px) {
    .gallery-grid {
      grid-template-columns: 1fr;
    }
  }
</style>

<script lang="ts">
  import { Check, Copy, Maximize2, Printer } from '@lucide/svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import QrCodeSvg from '#lib/components/atoms/QrCodeSvg.svelte';
  import ModalDialog from '#lib/components/molecules/ModalDialog.svelte';

  type Props = {
    url: string;
    displayUrl: string;
    modalTitle?: string;
  };

  let { url, displayUrl, modalTitle = 'Scan to open StudyTree' }: Props = $props();

  let fullscreenOpen = $state(false);
  let copied = $state(false);

  async function handleCopy() {
    try {
      await navigator.clipboard?.writeText(url);
      copied = true;
      setTimeout(() => {
        copied = false;
      }, 1800);
    } catch {
      copied = false;
    }
  }

  function handlePrint() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }
</script>

<div class="qr-card">
  <button
    type="button"
    class="qr-card__frame"
    aria-label={`Open fullscreen QR code for ${displayUrl}`}
    onclick={() => {
      fullscreenOpen = true;
    }}
  >
    <QrCodeSvg value={url} label={`QR code for ${url}`} class="qr-card__svg" />
  </button>

  <div class="qr-card__url">{displayUrl}</div>

  <div class="qr-card__actions">
    <Button
      type="button"
      variant="outline"
      size="sm"
      onclick={() => {
        fullscreenOpen = true;
      }}
    >
      <Maximize2 size={14} strokeWidth={2} aria-hidden="true" />
      <span>Fullscreen QR</span>
    </Button>
    <Button type="button" variant="outline" size="sm" onclick={() => void handleCopy()}>
      {#if copied}
        <Check size={14} strokeWidth={2.2} aria-hidden="true" />
        <span>Copied</span>
      {:else}
        <Copy size={14} strokeWidth={2} aria-hidden="true" />
        <span>Copy link</span>
      {/if}
    </Button>
    <Button type="button" variant="outline" size="sm" onclick={handlePrint}>
      <Printer size={14} strokeWidth={2} aria-hidden="true" />
      <span>Print card</span>
    </Button>
  </div>
</div>

<ModalDialog
  open={fullscreenOpen}
  title={modalTitle}
  titleId="qr-fullscreen-title"
  maxWidth="380px"
  onclose={() => {
    fullscreenOpen = false;
  }}
>
  <div class="qr-modal-content">
    <div class="qr-modal-frame">
      <QrCodeSvg value={url} label={`Fullscreen QR code for ${url}`} class="qr-modal-svg" />
    </div>
    <div class="qr-modal-url">{url}</div>
    <p class="qr-modal-hint">
      Point any phone camera at this code to open the parent playtest page directly.
    </p>
  </div>

  {#snippet actions()}
    <Button
      type="button"
      variant="outline"
      size="md"
      onclick={() => {
        fullscreenOpen = false;
      }}
    >
      Close
    </Button>
  {/snippet}
</ModalDialog>

<style>
  .qr-card {
    width: 100%;
    max-width: 100%;
    min-width: 0;
    background: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 14px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    text-align: center;
  }

  .qr-card__frame {
    background: #ffffff;
    padding: 10px;
    border-radius: var(--radius-md);
    border: 1px solid var(--color-border);
    display: inline-flex;
    cursor: pointer;
    width: 176px;
    max-width: 100%;
    height: 176px;
    align-items: center;
    justify-content: center;
  }

  .qr-card__frame:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .qr-card__url {
    font-family: var(--font-mono);
    font-size: 12.5px;
    font-weight: 600;
    color: var(--color-text);
  }

  .qr-card__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
    width: 100%;
  }

  .qr-modal-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    text-align: center;
  }

  .qr-modal-frame {
    background: #ffffff;
    padding: 12px;
    border-radius: var(--radius-md);
    border: 1px solid var(--color-border);
    width: 260px;
    max-width: 100%;
  }

  .qr-modal-url {
    font-family: var(--font-mono);
    font-size: 14px;
    font-weight: 700;
    color: var(--color-brand-subtle-fg);
    background: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    padding: 5px 12px;
    border-radius: var(--radius-full);
  }

  .qr-modal-hint {
    font-size: 13.5px;
    color: var(--color-text-secondary);
    line-height: 1.5;
  }

  @media print {
    .qr-card__actions {
      display: none !important;
    }

    .qr-card {
      background: #ffffff !important;
      border-color: #d6d1c7 !important;
      padding: 8px !important;
      gap: 4px !important;
    }

    .qr-card__frame {
      width: 106px !important;
      height: 106px !important;
      padding: 5px !important;
    }

    .qr-card__url {
      font-size: 9.5px !important;
    }
  }
</style>

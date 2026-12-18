<script lang="ts">
  import { buildQrPathData, encodeQrVersion2M } from '#lib/domain/qr/encode.ts';

  type Props = {
    value: string;
    label: string;
    quietZone?: number;
    class?: string;
  };

  let { value, label, quietZone = 4, class: className = '' }: Props = $props();

  const matrix = $derived(encodeQrVersion2M(value));
  const dimension = $derived(matrix.size + quietZone * 2);
  const pathData = $derived(buildQrPathData(matrix, quietZone));
</script>

<svg
  xmlns="http://www.w3.org/2000/svg"
  viewBox={`0 0 ${dimension} ${dimension}`}
  role="img"
  aria-label={label}
  class={`qr-svg ${className}`.trim()}
>
  <rect width={dimension} height={dimension} fill="#ffffff" />
  <path d={pathData} fill="#0d2806" />
</svg>

<style>
  .qr-svg {
    display: block;
    width: 100%;
    height: auto;
    shape-rendering: crispEdges;
  }
</style>

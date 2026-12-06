import { CAPTURE_LIMITS } from './evidence';
import type { GuidelinePdf } from './pdf';

/** Load pdfjs-dist and PDF capture adapters on demand so initial GuidelineWorkspace stays lean. */
export async function loadPdfEngine() {
  const [{ openGuidelinePdf }, { capturePdfPagesV2 }, { default: workerSrc }] = await Promise.all([
    import('./pdf'),
    import('./pdfV2'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  return { openGuidelinePdf, capturePdfPagesV2, workerSrc };
}

export async function openGuidelinePdfFile(
  file: File,
  signal?: AbortSignal
): Promise<GuidelinePdf> {
  signal?.throwIfAborted();
  if (file.size > CAPTURE_LIMITS.pdfBytes) throw new Error('Choose a PDF smaller than 50 MiB.');
  const [{ openGuidelinePdf, workerSrc }, buffer] = await Promise.all([
    loadPdfEngine(),
    file.arrayBuffer(),
  ]);
  return openGuidelinePdf(new Uint8Array(buffer), file.name, {
    workerSrc,
    standardFontDataUrl: `${import.meta.env.BASE_URL}pdf-fonts/`,
    signal,
  });
}

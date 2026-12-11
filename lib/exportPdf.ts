/** 16:9 slide in CSS pixels; must match `.stats-pdf` in globals.css. */
export const PDF_SLIDE_WIDTH = 1280;
export const PDF_SLIDE_HEIGHT = 720;

const MIN_LINK_SIZE = 24;

async function waitForImages(element: HTMLElement): Promise<void> {
  const images = Array.from(element.querySelectorAll("img"));
  await Promise.all(
    images.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete && img.naturalWidth > 0) {
            resolve();
            return;
          }
          img.addEventListener("load", () => resolve(), { once: true });
          img.addEventListener("error", () => resolve(), { once: true });
        }),
    ),
  );
}

/** Background images are not covered by waitForImages, so preload them explicitly. */
async function preloadBackgrounds(element: HTMLElement): Promise<void> {
  const urls = Array.from(element.querySelectorAll<HTMLElement>("[data-pdf-bg]"))
    .map((node) => node.dataset.pdfBg ?? "")
    .filter(Boolean);
  await Promise.all(
    urls.map(
      (url) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = url;
        }),
    ),
  );
}

/** Rasterises each slide into one page of a single landscape PDF, keeping clickable video links. */
export async function exportStatsSlidesToPdf(slides: HTMLElement[], filename: string): Promise<void> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);

  await Promise.all(slides.flatMap((slide) => [waitForImages(slide), preloadBackgrounds(slide)]));
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "px",
    format: [PDF_SLIDE_WIDTH, PDF_SLIDE_HEIGHT],
    hotfixes: ["px_scaling"],
    compress: true,
  });

  for (const [index, slide] of slides.entries()) {
    const sheetRect = slide.getBoundingClientRect();
    const links = Array.from(slide.querySelectorAll<HTMLAnchorElement>("a[data-pdf-link]"))
      .map((node) => ({
        url: node.dataset.pdfLink || node.href,
        rect: node.getBoundingClientRect(),
      }))
      .filter((link) => link.url.startsWith("http"));

    const canvas = await html2canvas(slide, {
      scale: 2.5,
      width: PDF_SLIDE_WIDTH,
      height: PDF_SLIDE_HEIGHT,
      useCORS: true,
      backgroundColor: "#ffffff",
      logging: false,
    });

    if (index > 0) pdf.addPage([PDF_SLIDE_WIDTH, PDF_SLIDE_HEIGHT], "landscape");
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, PDF_SLIDE_WIDTH, PDF_SLIDE_HEIGHT);

    for (const link of links) {
      // Small markers (heatmap chance markers, play icons) get a click area of at least 24px around their centre.
      const width = Math.max(link.rect.width, MIN_LINK_SIZE);
      const height = Math.max(link.rect.height, MIN_LINK_SIZE);
      const left = link.rect.left - sheetRect.left - (width - link.rect.width) / 2;
      const top = link.rect.top - sheetRect.top - (height - link.rect.height) / 2;
      pdf.link(left, top, width, height, { url: link.url });
    }
  }

  pdf.save(filename);
}

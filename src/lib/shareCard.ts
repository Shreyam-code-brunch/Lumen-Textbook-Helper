import { StudySet } from '../types/study';
import { formatSubjectLabel } from '../data/samples';

export function buildStudySetShareText(set: StudySet): string {
  const title = set.topic || formatSubjectLabel(set.subject);
  const lines = [
    `📚 ${title} (${formatSubjectLabel(set.subject)})`,
    '',
    ...(set.summary ? ['Summary:', set.summary.slice(0, 420), ''] : []),
    'Key Cheat Sheet:',
    ...set.cheatSheet.map((b, i) => `${i + 1}. ${b}`),
    '',
    'Memory Rap:',
    ...set.rapLines,
    '',
    '— Created with Lumen Textbook Helper',
  ];
  return lines.join('\n');
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const words = text.split(/\s+/);
  let line = '';
  let linesDrawn = 0;
  let currY = y;

  for (let i = 0; i < words.length; i += 1) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      linesDrawn += 1;
      if (linesDrawn >= maxLines) {
        ctx.fillText(`${line.slice(0, Math.max(0, line.length - 3))}...`, x, currY);
        return currY + lineHeight;
      }
      ctx.fillText(line, x, currY);
      line = words[i];
      currY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line && linesDrawn < maxLines) {
    ctx.fillText(line, x, currY);
    currY += lineHeight;
  }
  return currY;
}

export async function downloadStudyShareCardPng(set: StudySet): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas unavailable');
  }

  // Cream parchment background with burgundy-gold editorial border
  ctx.fillStyle = '#fbf5ea';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Header band
  const headerGrad = ctx.createLinearGradient(0, 0, canvas.width, 0);
  headerGrad.addColorStop(0, '#641c32');
  headerGrad.addColorStop(0.65, '#4c1426');
  headerGrad.addColorStop(1, '#202b43');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, canvas.width, 168);

  // Gold accent stripe
  ctx.fillStyle = '#d4af61';
  ctx.fillRect(0, 168, canvas.width, 6);

  // Subtle frame
  ctx.strokeStyle = 'rgba(212,175,97,0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 198, canvas.width - 48, 412);

  // Subject tag
  ctx.fillStyle = '#e8cd8b';
  ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(formatSubjectLabel(set.subject).toUpperCase(), 56, 62);

  // Title
  const title = set.topic || set.rapLines[0];
  ctx.fillStyle = '#f5ebd7';
  ctx.font = '700 38px "Bricolage Grotesque", "Plus Jakarta Sans", system-ui, sans-serif';
  wrapCanvasText(ctx, title, 56, 118, canvas.width - 112, 46, 1);

  // Cheat sheet heading
  let y = 236;
  ctx.fillStyle = '#641c32';
  ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('KEY REVISION POINTS', 56, y);
  y += 34;

  ctx.fillStyle = '#202b43';
  ctx.font = '500 21px "Plus Jakarta Sans", system-ui, sans-serif';
  for (let i = 0; i < Math.min(3, set.cheatSheet.length); i += 1) {
    ctx.fillStyle = '#641c32';
    ctx.fillText(`0${i + 1}`, 56, y);
    ctx.fillStyle = '#202b43';
    y = wrapCanvasText(ctx, set.cheatSheet[i], 102, y, canvas.width - 166, 28, 2);
    y += 12;
  }

  // Rap quote strip (guaranteed clear of bullet lines above)
  const rapBoxY = Math.max(Math.min(y + 10, 496), 472);
  ctx.fillStyle = '#f5ebd7';
  ctx.fillRect(56, rapBoxY, canvas.width - 112, 92);
  ctx.fillStyle = '#641c32';
  ctx.fillRect(56, rapBoxY, 6, 92);
  ctx.font = 'italic 600 19px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#481224';
  const rapLine1 = set.rapLines[0] || '';
  const rapLine2 = set.rapLines[1] || '';
  const rapTextY = rapBoxY + (rapLine2 ? 36 : 52);
  if (rapLine1) {
    ctx.fillText(`“${rapLine1.slice(0, 76)}${rapLine1.length > 76 ? '…' : ''}”`, 78, rapTextY);
  }
  if (rapLine2) {
    ctx.fillText(`“${rapLine2.slice(0, 76)}${rapLine2.length > 76 ? '…' : ''}”`, 78, rapTextY + 32);
  }

  // Footer
  ctx.fillStyle = '#64748b';
  ctx.font = '600 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Lumen Textbook Helper · Understand. Remember. Master.', 56, 646);

  const safeName =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'lumen-study-card';
  const filename = `${safeName}-card.png`;

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Could not export card image'));
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      resolve(filename);
    }, 'image/png');
  });
}

export async function shareStudySetNativeOrCopy(set: StudySet): Promise<'shared' | 'copied'> {
  const title = set.topic || formatSubjectLabel(set.subject);
  const text = buildStudySetShareText(set);
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: `${title} — Lumen Study Card`, text });
      return 'shared';
    } catch {
      // User canceled or unsupported payload — fall back to clipboard copy
    }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return 'copied';
    } catch {
      // Fallback for restricted iframe clipboard permissions
    }
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(textarea);
  if (!ok) {
    throw new Error('Clipboard unavailable');
  }
  return 'copied';
}

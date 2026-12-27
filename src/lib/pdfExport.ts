import { jsPDF } from 'jspdf';
import { formatSubjectLabel } from '../data/samples';
import { LANGUAGE_MAP, OPTION_KEYS, OptionKey, StudySet } from '../types/study';

function sanitizePdfText(input: string): string {
  return (input || '')
    .replace(/[\u2018\u2019\u201A\u201B\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F\u2033]/g, '"')
    .replace(/[\u2013\u2014]/g, ' - ')
    .replace(/\u2212/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '-')
    .replace(/\u00A0/g, ' ')
    .replace(/\u2192/g, '->')
    .replace(/\u2260/g, '!=')
    .replace(/\u2264/g, '<=')
    .replace(/\u2265/g, '>=')
    .replace(/\u2248/g, '~')
    .replace(/\u221E/g, 'inf')
    .replace(/\u221A/g, 'sqrt')
    .replace(/\u03C0/g, 'pi')
    .replace(/\u03B8/g, 'theta')
    .replace(/\u03A9/g, 'ohm')
    .replace(/\u0394/g, 'delta')
    .replace(/\u03B1/g, 'alpha')
    .replace(/\u03B2/g, 'beta')
    .replace(/\u2080/g, '0')
    .replace(/\u2081/g, '1')
    .replace(/\u2082/g, '2')
    .replace(/\u2083/g, '3')
    .replace(/\u2084/g, '4')
    .replace(/\u2085/g, '5')
    .replace(/\u2086/g, '6')
    .replace(/\u2087/g, '7')
    .replace(/\u2088/g, '8')
    .replace(/\u2089/g, '9')
    .replace(/[^\x20-\x7E\xA1-\xFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'study-set'
  );
}

function needsIndicCanvasRenderer(studySet: StudySet): boolean {
  if (studySet.language === 'bn' || studySet.language === 'hi') return true;
  const combined = [
    studySet.subject,
    studySet.topic ?? '',
    studySet.summary ?? '',
    studySet.sourceText,
    ...studySet.rapLines,
    ...studySet.cheatSheet,
    ...studySet.quiz.flatMap((q) => [q.question, ...q.options, q.explanation]),
  ].join(' ');
  return /[\u0900-\u0DFF]/.test(combined);
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = (text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

async function generateIndicPdfReport(
  studySet: StudySet,
  quizSelections: Record<string, OptionKey>,
  filename: string
): Promise<string> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with available fonts
    }
  }

  // A4 logical dimensions in pt scaled 2x for sharp retina PDF output
  const PAGE_W = 595;
  const PAGE_H = 842;
  const SCALE = 2;
  const MARGIN = 44;
  const CONTENT_W = PAGE_W - MARGIN * 2;
  const BOTTOM_LIMIT = PAGE_H - 46;

  const fontStack =
    '"Noto Sans Bengali", "Noto Sans Devanagari", "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';

  const pages: HTMLCanvasElement[] = [];
  const createPage = () => {
    const nextCanvas = document.createElement('canvas');
    nextCanvas.width = PAGE_W * SCALE;
    nextCanvas.height = PAGE_H * SCALE;
    const nextCtx = nextCanvas.getContext('2d');
    if (!nextCtx) {
      throw new Error('Could not initialize canvas for PDF rendering.');
    }
    nextCtx.scale(SCALE, SCALE);
    nextCtx.fillStyle = '#ffffff';
    nextCtx.fillRect(0, 0, PAGE_W, PAGE_H);
    nextCtx.textBaseline = 'top';
    pages.push(nextCanvas);
    return nextCtx;
  };

  let ctx: CanvasRenderingContext2D = createPage();
  let y = MARGIN;

  const newPage = () => {
    ctx = createPage();
    y = MARGIN;
  };

  const ensureSpace = (needed: number) => {
    if (y + needed > BOTTOM_LIMIT) newPage();
  };

  const setFont = (size: number, weight: '400' | '600' | '700' = '400') => {
    ctx.font = `${weight} ${size}px ${fontStack}`;
  };

  const drawSectionHeading = (kicker: string, title: string) => {
    ensureSpace(46);
    setFont(8.5, '700');
    ctx.fillStyle = '#2563eb';
    ctx.fillText(kicker.toUpperCase(), MARGIN, y);
    y += 13;

    setFont(14, '700');
    ctx.fillStyle = '#182230';
    ctx.fillText(title, MARGIN, y);
    y += 22;

    ctx.strokeStyle = '#d4dde8';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(MARGIN, y);
    ctx.lineTo(PAGE_W - MARGIN, y);
    ctx.stroke();
    y += 12;
  };

  const subjectLabel = formatSubjectLabel(studySet.subject);
  const topicLabel = studySet.topic || '';
  const langLabel = LANGUAGE_MAP[studySet.language || 'en'].label;
  const dateText = new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(studySet.createdAt));

  const totalQuestions = studySet.quiz.length;
  const answeredCount = studySet.quiz.filter((q) => Boolean(quizSelections[q.id])).length;
  const correctCount = studySet.quiz.filter(
    (q) => quizSelections[q.id] === q.correctOption
  ).length;
  const incorrectCount = answeredCount - correctCount;
  const accuracyPct =
    answeredCount > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  let summaryMessage = 'Quiz not attempted yet. Complete the questions below or use the answer key.';
  if (answeredCount === totalQuestions) {
    summaryMessage =
      correctCount === 3
        ? 'Excellent recall — all three concepts from the passage mastered.'
        : correctCount === 2
          ? 'Strong effort — review the missed explanation below to lock it in.'
          : 'Good first pass — re-read the 4-bar rap and cheat sheet, then retry.';
  } else if (answeredCount > 0) {
    summaryMessage = `Partial attempt (${answeredCount} of ${totalQuestions} answered).`;
  }

  // Top Accent Bar
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(MARGIN, y, CONTENT_W, 4);
  y += 14;

  // Brand Header
  setFont(20, '700');
  ctx.fillStyle = '#182230';
  ctx.fillText('Lumen Textbook Helper', MARGIN, y);

  setFont(9.5, '600');
  ctx.fillStyle = '#526071';
  ctx.textAlign = 'right';
  ctx.fillText('Study & Quiz Performance Report', PAGE_W - MARGIN, y + 6);
  ctx.textAlign = 'left';
  y += 28;

  setFont(9.5, '400');
  ctx.fillStyle = '#526071';
  const metaText = topicLabel
    ? `${subjectLabel} · ${topicLabel} · ${langLabel} · ${dateText}`
    : `${subjectLabel} · ${langLabel} · ${dateText}`;
  const metaLines = wrapCanvasText(ctx, metaText, CONTENT_W);
  metaLines.forEach((line) => {
    ctx.fillText(line, MARGIN, y);
    y += 15;
  });
  y += 10;

  // Quiz Results Summary Box
  const bannerH = 72;
  ensureSpace(bannerH + 16);
  drawRoundedRectPath(ctx, MARGIN, y, CONTENT_W, bannerH, 8);
  ctx.fillStyle = answeredCount > 0 ? '#eff4ff' : '#f8fafd';
  ctx.fill();
  ctx.strokeStyle = answeredCount > 0 ? '#2563eb' : '#d4dde8';
  ctx.lineWidth = 1;
  ctx.stroke();

  setFont(8.5, '700');
  ctx.fillStyle = '#2563eb';
  ctx.fillText('QUIZ RESULTS SUMMARY', MARGIN + 16, y + 12);

  setFont(22, '700');
  ctx.fillStyle = '#182230';
  ctx.fillText(
    answeredCount > 0 ? `${correctCount} / ${totalQuestions}` : '-- / 3',
    MARGIN + 16,
    y + 30
  );

  setFont(10.5, '700');
  ctx.fillStyle = '#182230';
  const statLine =
    answeredCount > 0
      ? `${accuracyPct}% Score  |  Correct: ${correctCount}  |  Incorrect: ${incorrectCount}  |  Unanswered: ${totalQuestions - answeredCount}`
      : 'Not Attempted Yet';
  ctx.fillText(statLine, MARGIN + 98, y + 25);

  setFont(9, '400');
  ctx.fillStyle = '#526071';
  const sumLines = wrapCanvasText(ctx, summaryMessage, CONTENT_W - 114);
  sumLines.forEach((l, i) => {
    ctx.fillText(l, MARGIN + 98, y + 42 + i * 13);
  });

  y += bannerH + 22;

  // Optional Textbook Summary before Rap
  if (studySet.summary) {
    drawSectionHeading('Overview', 'Textbook Summary');
    setFont(10.5, '400');
    const sumTextLines = wrapCanvasText(ctx, studySet.summary, CONTENT_W - 24);
    const sumBoxH = sumTextLines.length * 16.5 + 18;
    ensureSpace(sumBoxH + 14);
    drawRoundedRectPath(ctx, MARGIN, y, CONTENT_W, sumBoxH, 6);
    ctx.fillStyle = '#f8fafd';
    ctx.fill();
    ctx.strokeStyle = '#d4dde8';
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.fillStyle = '#182230';
    sumTextLines.forEach((l, li) => {
      ctx.fillText(l, MARGIN + 12, y + 9 + li * 16.5);
    });
    y += sumBoxH + 20;
  }

  // Section 1: 4-Bar Rap
  drawSectionHeading('Section 1', 'Rap Your Chapter (4-Bar Verse)');
  setFont(11, '600');
  const rapPad = 14;
  const rapLineH = 18;
  const rapLayouts = studySet.rapLines.map((line) =>
    wrapCanvasText(ctx, line, CONTENT_W - rapPad * 2 - 28)
  );
  const rapBoxH =
    rapPad * 2 +
    rapLayouts.reduce((s, lines, idx) => s + lines.length * rapLineH + 6 + (idx === 2 ? 10 : 0), 0) -
    6;

  ensureSpace(rapBoxH + 16);
  drawRoundedRectPath(ctx, MARGIN, y, CONTENT_W, rapBoxH, 8);
  ctx.fillStyle = '#f8fafd';
  ctx.fill();
  ctx.strokeStyle = '#d4dde8';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  let ry = y + rapPad;
  rapLayouts.forEach((lines, idx) => {
    if (idx === 2) {
      ctx.strokeStyle = '#d4dde8';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(MARGIN + rapPad, ry + 2);
      ctx.lineTo(PAGE_W - MARGIN - rapPad, ry + 2);
      ctx.stroke();
      ry += 10;
    }
    setFont(9.5, '700');
    ctx.fillStyle = '#2563eb';
    ctx.fillText(`0${idx + 1}`, MARGIN + rapPad, ry + 2);

    setFont(11, '600');
    ctx.fillStyle = '#182230';
    lines.forEach((line) => {
      ctx.fillText(line, MARGIN + rapPad + 26, ry);
      ry += rapLineH;
    });
    ry += 6;
  });
  y += rapBoxH + 22;

  // Section 2: 3-Bullet Cheat Sheet
  drawSectionHeading('Section 2', 'Quick Revision Cheat Sheet (3 Points)');
  studySet.cheatSheet.forEach((bullet, idx) => {
    setFont(10.5, '400');
    const lines = wrapCanvasText(ctx, bullet, CONTENT_W - 42);
    const boxH = lines.length * 16.5 + 18;
    ensureSpace(boxH + 8);

    drawRoundedRectPath(ctx, MARGIN, y, CONTENT_W, boxH, 6);
    ctx.fillStyle = '#f8fafd';
    ctx.fill();
    ctx.strokeStyle = '#d4dde8';
    ctx.lineWidth = 0.7;
    ctx.stroke();

    setFont(10, '700');
    ctx.fillStyle = '#2563eb';
    ctx.fillText(`${idx + 1}.`, MARGIN + 12, y + 10);

    setFont(10.5, '400');
    ctx.fillStyle = '#182230';
    lines.forEach((l, li) => {
      ctx.fillText(l, MARGIN + 30, y + 9 + li * 16.5);
    });
    y += boxH + 8;
  });

  y += 14;

  // Section 3: Detailed Quiz Report
  drawSectionHeading('Section 3', 'Quiz Breakdown & Detailed Report');

  studySet.quiz.forEach((q, qIdx) => {
    const picked = quizSelections[q.id];
    const isAnswered = Boolean(picked);
    const isCorrect = picked === q.correctOption;

    setFont(10.5, '700');
    const qLines = wrapCanvasText(ctx, `Q${qIdx + 1}. ${q.question}`, CONTENT_W - 102);

    const optLayouts = q.options.map((opt, optIdx) => {
      setFont(9.5, '400');
      const key = OPTION_KEYS[optIdx];
      let suffix = '';
      if (isAnswered) {
        if (q.correctOption === key) suffix = ' [Correct]';
        else if (picked === key) suffix = ' [Your Answer]';
      }
      return wrapCanvasText(ctx, `${key}. ${opt}${suffix}`, CONTENT_W - 38);
    });

    setFont(9, '400');
    const expText = `Explanation: ${q.explanation}`;
    const expLines = wrapCanvasText(ctx, expText, CONTENT_W - 36);

    const cardH =
      14 +
      qLines.length * 16 +
      8 +
      optLayouts.reduce((s, ls) => s + ls.length * 14.5 + 5, 0) +
      (isAnswered ? 12 + expLines.length * 14 + 12 : 8);

    ensureSpace(cardH + 12);

    drawRoundedRectPath(ctx, MARGIN, y, CONTENT_W, cardH, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#d4dde8';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Status label pill top-right
    const statusLabel = isAnswered ? (isCorrect ? 'CORRECT' : 'INCORRECT') : 'UNANSWERED';
    const statusBg = isAnswered ? (isCorrect ? '#ecfdf5' : '#fef2f2') : '#fef6e4';
    const statusFg = isAnswered ? (isCorrect ? '#059669' : '#dc2626') : '#b45309';
    drawRoundedRectPath(ctx, PAGE_W - MARGIN - 86, y + 10, 74, 17, 4);
    ctx.fillStyle = statusBg;
    ctx.fill();
    setFont(7.5, '700');
    ctx.fillStyle = statusFg;
    ctx.textAlign = 'center';
    ctx.fillText(statusLabel, PAGE_W - MARGIN - 49, y + 14.5);
    ctx.textAlign = 'left';

    let qy = y + 12;
    setFont(10.5, '700');
    ctx.fillStyle = '#182230';
    qLines.forEach((l) => {
      ctx.fillText(l, MARGIN + 12, qy);
      qy += 16;
    });
    qy += 6;

    optLayouts.forEach((lines, optIdx) => {
      const key = OPTION_KEYS[optIdx];
      const isRight = q.correctOption === key;
      const isPick = picked === key;
      let color = '#182230';
      let weight: '400' | '600' | '700' = '400';
      if (isAnswered) {
        if (isRight) {
          color = '#059669';
          weight = '700';
        } else if (isPick) {
          color = '#dc2626';
          weight = '700';
        } else {
          color = '#526071';
        }
      }
      setFont(9.5, weight);
      ctx.fillStyle = color;
      lines.forEach((l) => {
        ctx.fillText(l, MARGIN + 20, qy);
        qy += 14.5;
      });
      qy += 5;
    });

    if (isAnswered) {
      qy += 4;
      const expBoxH = expLines.length * 14 + 12;
      drawRoundedRectPath(ctx, MARGIN + 12, qy, CONTENT_W - 24, expBoxH, 5);
      ctx.fillStyle = isCorrect ? '#ecfdf5' : '#fef2f2';
      ctx.fill();
      setFont(9, '400');
      ctx.fillStyle = isCorrect ? '#047857' : '#b91c1c';
      expLines.forEach((l, li) => {
        ctx.fillText(l, MARGIN + 18, qy + 6 + li * 14);
      });
    }

    y += cardH + 12;
  });

  // Reference Answer Key if not all questions answered
  if (answeredCount < totalQuestions) {
    ensureSpace(64);
    setFont(10.5, '700');
    ctx.fillStyle = '#182230';
    ctx.fillText('Answer Key (Reference)', MARGIN, y);
    y += 18;
    studySet.quiz.forEach((q, idx) => {
      setFont(9, '400');
      ctx.fillStyle = '#526071';
      const kLines = wrapCanvasText(ctx, `Q${idx + 1}: ${q.correctOption} — ${q.explanation}`, CONTENT_W);
      ensureSpace(kLines.length * 14 + 4);
      kLines.forEach((l) => {
        ctx.fillText(l, MARGIN, y);
        y += 14;
      });
      y += 4;
    });
    y += 10;
  }

  // Source Passage Reference
  ensureSpace(56);
  ctx.strokeStyle = '#d4dde8';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(MARGIN, y);
  ctx.lineTo(PAGE_W - MARGIN, y);
  ctx.stroke();
  y += 10;

  setFont(8.5, '700');
  ctx.fillStyle = '#526071';
  ctx.fillText('SOURCE PASSAGE REFERENCE', MARGIN, y);
  y += 14;

  setFont(8.5, '400');
  ctx.fillStyle = '#526071';
  const excerpt =
    studySet.sourceText.length > 650
      ? `${studySet.sourceText.slice(0, 650).trim()}...`
      : studySet.sourceText;
  const srcLines = wrapCanvasText(ctx, excerpt, CONTENT_W);
  srcLines.forEach((line) => {
    ensureSpace(13);
    ctx.fillText(line, MARGIN, y);
    y += 13;
  });

  // Stamp page footers and compile into jsPDF
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const totalPages = pages.length;

  pages.forEach((pageCanvas, idx) => {
    const pCtx = pageCanvas.getContext('2d');
    if (pCtx) {
      pCtx.strokeStyle = '#d4dde8';
      pCtx.lineWidth = 0.6;
      pCtx.beginPath();
      pCtx.moveTo(MARGIN, PAGE_H - 34);
      pCtx.lineTo(PAGE_W - MARGIN, PAGE_H - 34);
      pCtx.stroke();

      pCtx.font = `400 8px ${fontStack}`;
      pCtx.fillStyle = '#526071';
      pCtx.textAlign = 'left';
      pCtx.textBaseline = 'top';
      pCtx.fillText('Lumen Textbook Helper — Study & Quiz Report', MARGIN, PAGE_H - 25);
      pCtx.textAlign = 'right';
      pCtx.fillText(`Page ${idx + 1} of ${totalPages}`, PAGE_W - MARGIN, PAGE_H - 25);
    }

    if (idx > 0) doc.addPage();
    doc.addImage(pageCanvas.toDataURL('image/png'), 'PNG', 0, 0, PAGE_W, PAGE_H, undefined, 'FAST');
  });

  doc.save(filename);
  return filename;
}

export async function downloadStudyPdfReport(
  studySet: StudySet,
  quizSelections: Record<string, OptionKey>
): Promise<string> {
  const langSuffix = studySet.language && studySet.language !== 'en' ? `-${studySet.language}` : '';
  const safeSubject = slugify(formatSubjectLabel(studySet.subject));
  const filename = `lumen-textbook-helper-${safeSubject}${langSuffix}-report.pdf`;

  if (needsIndicCanvasRenderer(studySet)) {
    return generateIndicPdfReport(studySet, quizSelections, filename);
  }

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const contentWidth = pageWidth - margin * 2;
  const bottomLimit = pageHeight - 48;

  const ink = [24, 34, 48] as const;
  const muted = [82, 96, 113] as const;
  const rule = [212, 221, 232] as const;
  const paper = [248, 250, 253] as const;
  const cobalt = [37, 99, 235] as const;
  const cobaltSoft = [239, 244, 255] as const;
  const emerald = [5, 150, 105] as const;
  const emeraldSoft = [236, 253, 245] as const;
  const coral = [220, 38, 38] as const;
  const coralSoft = [254, 242, 242] as const;
  const amber = [180, 83, 9] as const;
  const amberSoft = [254, 246, 228] as const;

  let y = margin;

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > bottomLimit) {
      doc.addPage();
      y = margin;
    }
  };

  const drawSectionHeading = (kicker: string, title: string) => {
    ensureSpace(46);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...cobalt);
    doc.text(sanitizePdfText(kicker.toUpperCase()), margin, y);
    y += 16;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...ink);
    doc.text(sanitizePdfText(title), margin, y);
    y += 10;

    doc.setDrawColor(...rule);
    doc.setLineWidth(0.75);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
  };

  const subjectLabel = sanitizePdfText(formatSubjectLabel(studySet.subject));
  const topicLabel = studySet.topic ? sanitizePdfText(studySet.topic) : '';
  const dateText = sanitizePdfText(
    new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(studySet.createdAt))
  );

  const totalQuestions = studySet.quiz.length;
  const answeredCount = studySet.quiz.filter((q) => Boolean(quizSelections[q.id])).length;
  const correctCount = studySet.quiz.filter(
    (q) => quizSelections[q.id] === q.correctOption
  ).length;
  const incorrectCount = answeredCount - correctCount;
  const accuracyPct =
    answeredCount > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  let summaryMessage = 'Quiz not attempted yet. Complete the questions below or use the answer key.';
  if (answeredCount === totalQuestions) {
    summaryMessage =
      correctCount === 3
        ? 'Excellent recall - all three concepts from the passage mastered.'
        : correctCount === 2
          ? 'Strong effort - review the missed explanation below to lock it in.'
          : 'Good first pass - re-read the 4-bar rap and cheat sheet, then retry.';
  } else if (answeredCount > 0) {
    summaryMessage = `Partial attempt (${answeredCount} of ${totalQuestions} answered). Finish the remaining questions to complete your score.`;
  }

  // Top Header Band
  doc.setFillColor(...cobalt);
  doc.rect(margin, y, contentWidth, 4, 'F');
  y += 22;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(...ink);
  doc.text('Lumen Textbook Helper', margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...muted);
  doc.text('Study & Quiz Performance Report', pageWidth - margin, y - 3, { align: 'right' });
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...muted);
  const metaLine = topicLabel
    ? `Subject: ${subjectLabel}   |   Topic: ${topicLabel}   |   ${dateText}`
    : `Subject: ${subjectLabel}   |   ${dateText}`;
  const metaWrapped = doc.splitTextToSize(metaLine, contentWidth);
  doc.text(metaWrapped, margin, y);
  y += metaWrapped.length * 14 + 8;

  // Quiz Results Summary Banner
  const bannerHeight = 68;
  ensureSpace(bannerHeight + 14);
  const bannerBg: readonly [number, number, number] = answeredCount > 0 ? cobaltSoft : paper;
  const bannerBorder: readonly [number, number, number] = answeredCount > 0 ? cobalt : rule;
  doc.setFillColor(bannerBg[0], bannerBg[1], bannerBg[2]);
  doc.setDrawColor(bannerBorder[0], bannerBorder[1], bannerBorder[2]);
  doc.setLineWidth(0.9);
  doc.roundedRect(margin, y, contentWidth, bannerHeight, 8, 8, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...cobalt);
  doc.text('QUIZ RESULTS SUMMARY', margin + 16, y + 20);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(...ink);
  const scoreDisplay = answeredCount > 0 ? `${correctCount} / ${totalQuestions}` : '-- / 3';
  doc.text(scoreDisplay, margin + 16, y + 46);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...ink);
  const statLine =
    answeredCount > 0
      ? `${accuracyPct}% Score   |   Correct: ${correctCount}   |   Incorrect: ${incorrectCount}   |   Unanswered: ${totalQuestions - answeredCount}`
      : 'Not Attempted Yet';
  doc.text(statLine, margin + 96, y + 32);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...muted);
  const summaryLines = doc.splitTextToSize(sanitizePdfText(summaryMessage), contentWidth - 112);
  doc.text(summaryLines, margin + 96, y + 47);

  y += bannerHeight + 24;

  // Optional Textbook Summary before Rap
  if (studySet.summary) {
    drawSectionHeading('Overview', 'Textbook Summary');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const sumTextLines = doc.splitTextToSize(sanitizePdfText(studySet.summary), contentWidth - 24);
    const sumBoxH = sumTextLines.length * 14 + 16;
    ensureSpace(sumBoxH + 12);
    doc.setFillColor(...paper);
    doc.setDrawColor(...rule);
    doc.setLineWidth(0.6);
    doc.roundedRect(margin, y, contentWidth, sumBoxH, 6, 6, 'FD');
    doc.setTextColor(...ink);
    doc.text(sumTextLines, margin + 12, y + 17);
    y += sumBoxH + 20;
  }

  // Section 1: 4-Bar Educational Rap
  drawSectionHeading('Section 1', 'Rap Your Chapter (4-Bar Verse)');

  const rapPadding = 12;
  const lineGap = 6;
  const rapLineLayouts = studySet.rapLines.map((line) =>
    doc.splitTextToSize(sanitizePdfText(line), contentWidth - rapPadding * 2 - 28)
  );
  const totalRapHeight =
    rapLineLayouts.reduce((sum, lines, idx) => {
      const coupletExtra = idx === 2 ? 8 : 0;
      return sum + lines.length * 14 + lineGap + coupletExtra;
    }, 0) +
    rapPadding * 2 -
    lineGap;

  ensureSpace(totalRapHeight + 12);
  doc.setFillColor(...paper);
  doc.setDrawColor(...rule);
  doc.setLineWidth(0.75);
  doc.roundedRect(margin, y, contentWidth, totalRapHeight, 8, 8, 'FD');

  let ry = y + rapPadding + 11;
  rapLineLayouts.forEach((lines, idx) => {
    if (idx === 2) {
      doc.setDrawColor(...rule);
      doc.setLineWidth(0.5);
      doc.line(margin + rapPadding, ry - 9, pageWidth - margin - rapPadding, ry - 9);
      ry += 8;
    }
    doc.setFont('courier', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...cobalt);
    doc.text(`0${idx + 1}`, margin + rapPadding, ry);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...ink);
    doc.text(lines, margin + rapPadding + 24, ry);
    ry += lines.length * 14 + lineGap;
  });

  y += totalRapHeight + 22;

  // Section 2: 3-Bullet Cheat Sheet
  drawSectionHeading('Section 2', 'Quick Revision Cheat Sheet (3 Points)');

  studySet.cheatSheet.forEach((bullet, idx) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const wrapped = doc.splitTextToSize(sanitizePdfText(bullet), contentWidth - 28);
    const itemHeight = wrapped.length * 14 + 14;
    ensureSpace(itemHeight + 6);

    doc.setFillColor(...paper);
    doc.setDrawColor(...rule);
    doc.setLineWidth(0.6);
    doc.roundedRect(margin, y, contentWidth, itemHeight, 6, 6, 'FD');

    doc.setFont('courier', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...cobalt);
    doc.text(`${idx + 1}.`, margin + 10, y + 17);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...ink);
    doc.text(wrapped, margin + 26, y + 17);

    y += itemHeight + 7;
  });

  y += 15;

  // Section 3: Detailed Quiz Breakdown & Report
  drawSectionHeading('Section 3', 'Quiz Breakdown & Detailed Report');

  studySet.quiz.forEach((q, qIdx) => {
    const picked = quizSelections[q.id];
    const isAnswered = Boolean(picked);
    const isCorrect = picked === q.correctOption;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    const qLines = doc.splitTextToSize(
      `Q${qIdx + 1}. ${sanitizePdfText(q.question)}`,
      contentWidth - 88
    );

    const optLayouts = q.options.map((opt, optIdx) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      return doc.splitTextToSize(
        `${OPTION_KEYS[optIdx]}. ${sanitizePdfText(opt)}`,
        contentWidth - 34
      );
    });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const explanationText = isAnswered
      ? `Explanation: ${sanitizePdfText(q.explanation)}`
      : `Correct Answer: ${q.correctOption} - ${sanitizePdfText(q.explanation)}`;
    const expLines = doc.splitTextToSize(explanationText, contentWidth - 28);

    const cardHeight =
      14 +
      qLines.length * 14 +
      8 +
      optLayouts.reduce((s, l) => s + l.length * 12.5 + 4, 0) +
      (isAnswered ? 10 + expLines.length * 12 + 12 : 10);

    ensureSpace(cardHeight + 10);

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...rule);
    doc.setLineWidth(0.75);
    doc.roundedRect(margin, y, contentWidth, cardHeight, 8, 8, 'FD');

    let qy = y + 20;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...ink);
    doc.text(qLines, margin + 12, qy);

    const statusLabel = isAnswered ? (isCorrect ? 'CORRECT' : 'INCORRECT') : 'UNANSWERED';
    const statusColor: readonly [number, number, number] = isAnswered
      ? isCorrect
        ? emerald
        : coral
      : amber;
    const statusBg: readonly [number, number, number] = isAnswered
      ? isCorrect
        ? emeraldSoft
        : coralSoft
      : amberSoft;
    const badgeW = 72;
    doc.setFillColor(statusBg[0], statusBg[1], statusBg[2]);
    doc.roundedRect(pageWidth - margin - badgeW - 10, y + 10, badgeW, 17, 4, 4, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(statusColor[0], statusColor[1], statusColor[2]);
    doc.text(statusLabel, pageWidth - margin - badgeW / 2 - 10, y + 21.5, {
      align: 'center',
    });

    qy += qLines.length * 14 + 6;

    optLayouts.forEach((optLines, optIdx) => {
      const key = OPTION_KEYS[optIdx];
      const isUserPick = picked === key;
      const isRight = q.correctOption === key;

      let marker = '';
      let textColor: readonly [number, number, number] = ink;
      if (isAnswered) {
        if (isRight) {
          marker = '  [Correct]';
          textColor = emerald;
        } else if (isUserPick && !isRight) {
          marker = '  [Your Answer]';
          textColor = coral;
        } else {
          textColor = muted;
        }
      }

      doc.setFont('helvetica', isAnswered && (isRight || isUserPick) ? 'bold' : 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(...textColor);
      const rendered = optLines.map((line: string, i: number) =>
        i === optLines.length - 1 ? `${line}${marker}` : line
      );
      doc.text(rendered, margin + 20, qy);
      qy += optLines.length * 12.5 + 4;
    });

    if (isAnswered) {
      qy += 4;
      const expBg: readonly [number, number, number] = isCorrect ? emeraldSoft : coralSoft;
      const expText: readonly [number, number, number] = isCorrect ? emerald : coral;
      doc.setFillColor(expBg[0], expBg[1], expBg[2]);
      doc.roundedRect(margin + 10, qy - 8, contentWidth - 20, expLines.length * 12 + 12, 5, 5, 'F');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(expText[0], expText[1], expText[2]);
      doc.text(expLines, margin + 16, qy + 4);
    }

    y += cardHeight + 12;
  });

  if (answeredCount < totalQuestions) {
    ensureSpace(80);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...ink);
    doc.text('Answer Key (Reference)', margin, y + 6);
    y += 18;
    studySet.quiz.forEach((q, idx) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...muted);
      const keyLines = doc.splitTextToSize(
        `Q${idx + 1}: ${q.correctOption} - ${sanitizePdfText(q.explanation)}`,
        contentWidth
      );
      ensureSpace(keyLines.length * 12 + 4);
      doc.text(keyLines, margin, y);
      y += keyLines.length * 12 + 4;
    });
    y += 10;
  }

  ensureSpace(64);
  doc.setDrawColor(...rule);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 14;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...muted);
  doc.text('SOURCE PASSAGE REFERENCE', margin, y);
  y += 12;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...muted);
  const cleanSource = sanitizePdfText(studySet.sourceText);
  const sourceExcerpt =
    cleanSource.length > 700 ? `${cleanSource.slice(0, 700).trim()}...` : cleanSource;
  const sourceLines = doc.splitTextToSize(sourceExcerpt, contentWidth);
  sourceLines.forEach((line: string) => {
    ensureSpace(12);
    doc.text(line, margin, y);
    y += 11;
  });

  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setDrawColor(...rule);
    doc.setLineWidth(0.5);
    doc.line(margin, pageHeight - 34, pageWidth - margin, pageHeight - 34);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...muted);
    doc.text('Lumen Textbook Helper - Study & Quiz Report', margin, pageHeight - 20);
    doc.text(`Page ${p} of ${pageCount}`, pageWidth - margin, pageHeight - 20, {
      align: 'right',
    });
  }

  doc.save(filename);
  return filename;
}

export interface RevisionSheetMistake {
  subject: string;
  concept: string;
  question: string;
  correctOption: string;
  explanation?: string;
}

async function generateIndicRevisionSheetPdf(
  studySet: StudySet | null,
  mistakes: RevisionSheetMistake[],
  filename: string
): Promise<string> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with available fonts
    }
  }
  const PAGE_W = 595;
  const PAGE_H = 842;
  const SCALE = 2;
  const MARGIN = 40;
  const CONTENT_W = PAGE_W - MARGIN * 2;
  const BOTTOM = PAGE_H - 44;
  const fontStack =
    '"Noto Sans Bengali", "Noto Sans Devanagari", "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';

  const pages: HTMLCanvasElement[] = [];
  const createPage = () => {
    const c = document.createElement('canvas');
    c.width = PAGE_W * SCALE;
    c.height = PAGE_H * SCALE;
    const g = c.getContext('2d');
    if (!g) throw new Error('Could not initialize canvas for PDF rendering.');
    g.scale(SCALE, SCALE);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, PAGE_W, PAGE_H);
    g.textBaseline = 'top';
    pages.push(c);
    return g;
  };

  let ctx = createPage();
  let y = MARGIN;
  const ensure = (h: number) => {
    if (y + h > BOTTOM) {
      ctx = createPage();
      y = MARGIN;
    }
  };
  const setFont = (size: number, weight: '400' | '600' | '700' = '400') => {
    ctx.font = `${weight} ${size}px ${fontStack}`;
  };
  const drawHeading = (title: string) => {
    ensure(34);
    setFont(12, '700');
    ctx.fillStyle = '#641c32';
    ctx.fillText(title, MARGIN, y);
    y += 18;
    ctx.strokeStyle = '#d8cebc';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(MARGIN, y);
    ctx.lineTo(PAGE_W - MARGIN, y);
    ctx.stroke();
    y += 10;
  };

  ctx.fillStyle = '#641c32';
  ctx.fillRect(MARGIN, y, CONTENT_W, 5);
  y += 14;
  setFont(18, '700');
  ctx.fillStyle = '#202b43';
  ctx.fillText('Exam-Morning Revision Sheet', MARGIN, y);
  setFont(9, '400');
  ctx.fillStyle = '#526071';
  ctx.textAlign = 'right';
  ctx.fillText('Lumen Textbook Helper', PAGE_W - MARGIN, y + 6);
  ctx.textAlign = 'left';
  y += 26;

  if (studySet) {
    setFont(9.5, '400');
    ctx.fillStyle = '#526071';
    ctx.fillText(
      `${formatSubjectLabel(studySet.subject)} · ${studySet.topic || 'Chapter Notes'} · ${new Date().toLocaleDateString()}`,
      MARGIN,
      y
    );
    y += 20;

    if (studySet.summary) {
      drawHeading('1. Chapter Snapshot');
      setFont(9.5, '400');
      const lines = wrapCanvasText(ctx, studySet.summary, CONTENT_W - 20);
      const boxH = lines.length * 14 + 14;
      ensure(boxH + 8);
      drawRoundedRectPath(ctx, MARGIN, y, CONTENT_W, boxH, 6);
      ctx.fillStyle = '#faf4e8';
      ctx.fill();
      ctx.fillStyle = '#202b43';
      lines.forEach((l, i) => ctx.fillText(l, MARGIN + 10, y + 7 + i * 14));
      y += boxH + 14;
    }

    drawHeading('2. Key Takeaways & Cheat Sheet');
    studySet.cheatSheet.forEach((pt, idx) => {
      setFont(9.5, '400');
      const lines = wrapCanvasText(ctx, `${idx + 1}. ${pt}`, CONTENT_W - 8);
      ensure(lines.length * 14 + 6);
      ctx.fillStyle = '#202b43';
      lines.forEach((l, i) => ctx.fillText(l, MARGIN + 4, y + i * 14));
      y += lines.length * 14 + 6;
    });
    y += 8;

    drawHeading('3. Memory Verse (4-Bar Mnemonic)');
    setFont(9.5, '600');
    studySet.rapLines.forEach((line, idx) => {
      const lines = wrapCanvasText(ctx, `0${idx + 1}. ${line}`, CONTENT_W - 14);
      ensure(lines.length * 14 + 5);
      ctx.fillStyle = '#202b43';
      lines.forEach((l, i) => ctx.fillText(l, MARGIN + 6, y + i * 14));
      y += lines.length * 14 + 5;
    });
    y += 10;

    if (studySet.flashcards && studySet.flashcards.length > 0) {
      drawHeading(`4. Quick-Flip Flashcards (${studySet.flashcards.length})`);
      studySet.flashcards.forEach((card, idx) => {
        setFont(9, '700');
        const qLines = wrapCanvasText(ctx, `Q${idx + 1}. ${card.front}`, CONTENT_W - 18);
        setFont(9, '400');
        const aLines = wrapCanvasText(ctx, `A: ${card.back}`, CONTENT_W - 18);
        const cardH = (qLines.length + aLines.length) * 13 + 14;
        ensure(cardH + 6);
        drawRoundedRectPath(ctx, MARGIN, y, CONTENT_W, cardH, 5);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#d8cebc';
        ctx.lineWidth = 0.7;
        ctx.stroke();
        setFont(9, '700');
        ctx.fillStyle = '#202b43';
        qLines.forEach((l, i) => ctx.fillText(l, MARGIN + 9, y + 6 + i * 13));
        setFont(9, '400');
        ctx.fillStyle = '#526071';
        aLines.forEach((l, i) => ctx.fillText(l, MARGIN + 9, y + 6 + (qLines.length + i) * 13 + 2));
        y += cardH + 6;
      });
      y += 8;
    }
  }

  if (mistakes.length > 0) {
    drawHeading(`${studySet ? '5. ' : ''}Unresolved Mistake Notebook (${mistakes.length})`);
    mistakes.slice(0, 20).forEach((m, idx) => {
      setFont(9, '700');
      const hLines = wrapCanvasText(ctx, `${idx + 1}. [${m.subject} · ${m.concept}] ${m.question}`, CONTENT_W - 18);
      setFont(9, '400');
      const eLines = wrapCanvasText(ctx, `Answer: ${m.correctOption}${m.explanation ? ` — ${m.explanation}` : ''}`, CONTENT_W - 18);
      const bH = (hLines.length + eLines.length) * 13 + 14;
      ensure(bH + 6);
      drawRoundedRectPath(ctx, MARGIN, y, CONTENT_W, bH, 5);
      ctx.fillStyle = '#fff8f7';
      ctx.fill();
      ctx.strokeStyle = '#ebc8c6';
      ctx.lineWidth = 0.7;
      ctx.stroke();
      setFont(9, '700');
      ctx.fillStyle = '#202b43';
      hLines.forEach((l, i) => ctx.fillText(l, MARGIN + 9, y + 6 + i * 13));
      setFont(9, '400');
      ctx.fillStyle = '#057857';
      eLines.forEach((l, i) => ctx.fillText(l, MARGIN + 9, y + 6 + (hLines.length + i) * 13 + 2));
      y += bH + 6;
    });
  }

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  pages.forEach((canvas, idx) => {
    const pCtx = canvas.getContext('2d');
    if (pCtx) {
      pCtx.strokeStyle = '#d8cebc';
      pCtx.lineWidth = 0.6;
      pCtx.beginPath();
      pCtx.moveTo(MARGIN, PAGE_H - 30);
      pCtx.lineTo(PAGE_W - MARGIN, PAGE_H - 30);
      pCtx.stroke();
      pCtx.font = `400 8px ${fontStack}`;
      pCtx.fillStyle = '#526071';
      pCtx.textAlign = 'left';
      pCtx.textBaseline = 'top';
      pCtx.fillText('Lumen Textbook Helper - Printable Exam-Morning Revision Sheet', MARGIN, PAGE_H - 22);
      pCtx.textAlign = 'right';
      pCtx.fillText(`Page ${idx + 1} of ${pages.length}`, PAGE_W - MARGIN, PAGE_H - 22);
    }
    if (idx > 0) doc.addPage();
    doc.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, PAGE_W, PAGE_H, undefined, 'FAST');
  });
  doc.save(filename);
  return filename;
}

export async function downloadExamRevisionSheetPdf(
  studySet: StudySet | null,
  mistakes: RevisionSheetMistake[]
): Promise<string> {
  const titleSlug = studySet ? slugify(studySet.topic || formatSubjectLabel(studySet.subject)) : 'all-subjects';
  const filename = `lumen-revision-sheet-${titleSlug}.pdf`;

  const combinedText = [
    studySet?.topic || '',
    studySet?.summary || '',
    ...(studySet?.cheatSheet || []),
    ...(studySet?.rapLines || []),
    ...(studySet?.flashcards?.flatMap((c) => [c.front, c.back]) || []),
    ...mistakes.flatMap((m) => [m.question, m.explanation || '']),
  ].join(' ');
  if (
    (studySet && (studySet.language === 'bn' || studySet.language === 'hi')) ||
    /[\u0900-\u0DFF]/.test(combinedText)
  ) {
    return generateIndicRevisionSheetPdf(studySet, mistakes, filename);
  }

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  const contentWidth = pageWidth - margin * 2;
  const bottomLimit = pageHeight - 44;

  const burgundy = [100, 28, 50] as const;
  const ink = [32, 43, 67] as const;
  const muted = [82, 96, 113] as const;
  const rule = [216, 206, 188] as const;
  const cream = [250, 244, 232] as const;
  const emerald = [5, 120, 87] as const;

  let y = margin;
  const ensureSpace = (h: number) => {
    if (y + h > bottomLimit) {
      doc.addPage();
      y = margin;
    }
  };

  const drawHeading = (text: string) => {
    ensureSpace(34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...burgundy);
    doc.text(sanitizePdfText(text), margin, y);
    y += 6;
    doc.setDrawColor(...rule);
    doc.setLineWidth(0.8);
    doc.line(margin, y, pageWidth - margin, y);
    y += 14;
  };

  // Top banner
  doc.setFillColor(...burgundy);
  doc.rect(margin, y, contentWidth, 5, 'F');
  y += 22;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...ink);
  doc.text('Exam-Morning Revision Sheet', margin, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...muted);
  doc.text('Lumen Textbook Helper', pageWidth - margin, y - 2, { align: 'right' });
  y += 16;

  const subtitle = studySet
    ? `${formatSubjectLabel(studySet.subject)}  |  ${studySet.topic || 'Chapter Notes'}  |  ${new Date().toLocaleDateString()}`
    : `Cross-Subject Mistake Review  |  ${new Date().toLocaleDateString()}`;
  doc.setFontSize(9.5);
  doc.setTextColor(...muted);
  doc.text(sanitizePdfText(subtitle), margin, y);
  y += 22;

  if (studySet) {
    if (studySet.summary) {
      drawHeading('1. Chapter Snapshot');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      const sumLines = doc.splitTextToSize(sanitizePdfText(studySet.summary), contentWidth - 20);
      const boxH = sumLines.length * 13.5 + 16;
      ensureSpace(boxH + 10);
      doc.setFillColor(...cream);
      doc.setDrawColor(...rule);
      doc.roundedRect(margin, y, contentWidth, boxH, 6, 6, 'FD');
      doc.setTextColor(...ink);
      doc.text(sumLines, margin + 10, y + 16);
      y += boxH + 16;
    }

    drawHeading('2. Key Takeaways & Cheat Sheet');
    studySet.cheatSheet.forEach((point, i) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      const lines = doc.splitTextToSize(`${i + 1}. ${sanitizePdfText(point)}`, contentWidth - 10);
      ensureSpace(lines.length * 13 + 8);
      doc.setTextColor(...ink);
      doc.text(lines, margin + 4, y);
      y += lines.length * 13 + 7;
    });
    y += 8;

    drawHeading('3. Memory Verse (4-Bar Mnemonic)');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    const rapHeight = studySet.rapLines.length * 15 + 16;
    ensureSpace(rapHeight + 10);
    doc.setFillColor(...cream);
    doc.roundedRect(margin, y, contentWidth, rapHeight, 6, 6, 'F');
    let ry = y + 17;
    studySet.rapLines.forEach((line, idx) => {
      doc.setTextColor(...burgundy);
      doc.text(`0${idx + 1}`, margin + 10, ry);
      doc.setTextColor(...ink);
      const rLines = doc.splitTextToSize(sanitizePdfText(line), contentWidth - 42);
      doc.text(rLines[0] || '', margin + 30, ry);
      ry += 15;
    });
    y += rapHeight + 18;

    if (studySet.flashcards && studySet.flashcards.length > 0) {
      drawHeading(`4. Quick-Flip Flashcards (${studySet.flashcards.length})`);
      studySet.flashcards.forEach((card, idx) => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        const qLines = doc.splitTextToSize(
          `Q${idx + 1}. ${sanitizePdfText(card.front)}`,
          contentWidth - 20
        );
        doc.setFont('helvetica', 'normal');
        const aLines = doc.splitTextToSize(
          `A: ${sanitizePdfText(card.back)}`,
          contentWidth - 20
        );
        const cardH = (qLines.length + aLines.length) * 12.5 + 16;
        ensureSpace(cardH + 6);
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(...rule);
        doc.roundedRect(margin, y, contentWidth, cardH, 5, 5, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...ink);
        doc.text(qLines, margin + 10, y + 14);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...muted);
        doc.text(aLines, margin + 10, y + 14 + qLines.length * 12.5 + 2);
        y += cardH + 6;
      });
      y += 10;
    }
  }

  if (mistakes.length > 0) {
    drawHeading(
      `${studySet ? '5. ' : ''}Unresolved Mistake Notebook (${mistakes.length})`
    );
    mistakes.slice(0, 20).forEach((m, idx) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      const header = sanitizePdfText(`${idx + 1}. [${m.subject} · ${m.concept}] ${m.question}`);
      const hLines = doc.splitTextToSize(header, contentWidth - 20);
      doc.setFont('helvetica', 'normal');
      const expText = sanitizePdfText(
        `Answer: ${m.correctOption}${m.explanation ? ` — ${m.explanation}` : ''}`
      );
      const eLines = doc.splitTextToSize(expText, contentWidth - 20);
      const bH = (hLines.length + eLines.length) * 12.5 + 16;
      ensureSpace(bH + 6);
      doc.setFillColor(255, 248, 247);
      doc.setDrawColor(235, 200, 198);
      doc.roundedRect(margin, y, contentWidth, bH, 5, 5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...ink);
      doc.text(hLines, margin + 10, y + 14);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...emerald);
      doc.text(eLines, margin + 10, y + 14 + hLines.length * 12.5 + 2);
      y += bH + 6;
    });
  }

  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(...rule);
    doc.line(margin, pageHeight - 30, pageWidth - margin, pageHeight - 30);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...muted);
    doc.text('Lumen Textbook Helper - Printable Exam-Morning Revision Sheet', margin, pageHeight - 18);
    doc.text(`Page ${p} of ${pageCount}`, pageWidth - margin, pageHeight - 18, { align: 'right' });
  }

  doc.save(filename);
  return filename;
}


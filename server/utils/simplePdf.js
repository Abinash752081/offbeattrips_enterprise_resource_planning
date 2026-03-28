const QRCode = require('qrcode');

const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN_X = 46;
const TOP_MARGIN = 48;
const BOTTOM_MARGIN = 98;
const CONTENT_WIDTH = PAGE_WIDTH - (MARGIN_X * 2);
const HEADER_HEIGHT = 110;
const CARD_GAP = 16;
const FOOTER_BOX_HEIGHT = 54;

const BASE_COLORS = {
  white: [1, 1, 1],
  ink: [0.11, 0.15, 0.2],
  slate: [0.35, 0.4, 0.47],
  border: [0.83, 0.88, 0.91]
};

const THEMES = {
  booking: {
    headerFill: [0.04, 0.10, 0.19],
    accent: [0.00, 0.65, 0.58],
    accentSoft: [0.91, 0.98, 0.97],
    accentStrong: [0.00, 0.53, 0.46],
    cardFill: [0.97, 0.99, 0.99],
    panelFill: [0.95, 0.99, 0.98],
    mutedFill: [0.98, 0.98, 0.99],
    quoteFill: [0.98, 0.99, 1.00],
    supportFill: [0.94, 0.96, 0.99],
    subtitle: [0.78, 0.84, 0.89],
    tag: [0.62, 0.76, 0.74],
    badgeFill: [0.00, 0.65, 0.58],
    title: [1, 1, 1],
    body: [0.11, 0.15, 0.2],
    titleDark: [0.04, 0.10, 0.19]
  },
  proposal: {
    headerFill: [0.20, 0.14, 0.09],
    accent: [0.84, 0.56, 0.20],
    accentSoft: [1.00, 0.97, 0.93],
    accentStrong: [0.70, 0.43, 0.15],
    cardFill: [0.99, 0.97, 0.93],
    panelFill: [1.00, 0.98, 0.95],
    mutedFill: [0.99, 0.99, 0.98],
    quoteFill: [1.00, 0.98, 0.94],
    supportFill: [0.97, 0.95, 0.90],
    subtitle: [0.92, 0.83, 0.73],
    tag: [0.89, 0.76, 0.60],
    badgeFill: [0.84, 0.56, 0.20],
    title: [1, 1, 1],
    body: [0.18, 0.14, 0.11],
    titleDark: [0.20, 0.14, 0.09]
  }
};

function sanitizeText(value = '') {
  return String(value || '')
    .replace(/\r\n/g, '\n')
    .replace(/\u2013|\u2014/g, '-')
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u201c|\u201d/g, '"')
    .replace(/\u2022/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, '');
}

function escapePdfText(value = '') {
  return sanitizeText(value)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function estimateTextWidth(text, fontSize) {
  let width = 0;

  for (const char of text) {
    if (char === ' ') {
      width += fontSize * 0.28;
    } else if ('il.,:;!|'.includes(char)) {
      width += fontSize * 0.22;
    } else if ('MW@#%&'.includes(char)) {
      width += fontSize * 0.82;
    } else if (/[A-Z0-9]/.test(char)) {
      width += fontSize * 0.62;
    } else {
      width += fontSize * 0.52;
    }
  }

  return width;
}

function wrapText(text, fontSize, maxWidth) {
  const paragraphs = sanitizeText(text).split('\n');
  const lines = [];

  for (const paragraph of paragraphs) {
    const trimmed = paragraph.trim();

    if (!trimmed) {
      lines.push('');
      continue;
    }

    const words = trimmed.split(/\s+/);
    let current = '';

    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (estimateTextWidth(next, fontSize) <= maxWidth) {
        current = next;
        continue;
      }

      if (current) {
        lines.push(current);
      }

      if (estimateTextWidth(word, fontSize) <= maxWidth) {
        current = word;
        continue;
      }

      let partial = '';
      for (const char of word) {
        const attempt = partial + char;
        if (estimateTextWidth(attempt, fontSize) <= maxWidth) {
          partial = attempt;
        } else {
          if (partial) lines.push(partial);
          partial = char;
        }
      }
      current = partial;
    }

    if (current) lines.push(current);
  }

  return lines;
}

function colorCommand(mode, color) {
  return `${color[0].toFixed(2)} ${color[1].toFixed(2)} ${color[2].toFixed(2)} ${mode}`;
}

function textCommand(text, x, y, fontKey, fontSize, color) {
  return [
    colorCommand('rg', color),
    `BT /${fontKey} ${fontSize} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${escapePdfText(text)}) Tj ET`
  ].join('\n');
}

function rotatedTextCommand(text, x, y, angleDeg, fontKey, fontSize, color) {
  const angle = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  return [
    colorCommand('rg', color),
    `BT /${fontKey} ${fontSize} Tf ${cos.toFixed(4)} ${sin.toFixed(4)} ${(-sin).toFixed(4)} ${cos.toFixed(4)} ${x.toFixed(2)} ${y.toFixed(2)} Tm (${escapePdfText(text)}) Tj ET`
  ].join('\n');
}

function rotatedRectCommand(centerX, centerY, width, height, angleDeg, strokeColor, lineWidth = 1) {
  const angle = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  return [
    'q',
    colorCommand('RG', strokeColor),
    `${lineWidth} w`,
    `${cos.toFixed(4)} ${sin.toFixed(4)} ${(-sin).toFixed(4)} ${cos.toFixed(4)} ${centerX.toFixed(2)} ${centerY.toFixed(2)} cm`,
    `${(-width / 2).toFixed(2)} ${(-height / 2).toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re S`,
    'Q'
  ].join('\n');
}

function rectCommand(x, y, width, height, fillColor, strokeColor = null, lineWidth = 1) {
  const commands = [colorCommand('rg', fillColor)];

  if (strokeColor) {
    commands.push(colorCommand('RG', strokeColor));
    commands.push(`${lineWidth} w`);
    commands.push(`${x.toFixed(2)} ${y.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re B`);
  } else {
    commands.push(`${x.toFixed(2)} ${y.toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re f`);
  }

  return commands.join('\n');
}

function fillPathCommand(pathSpec, fillColor) {
  return [
    colorCommand('rg', fillColor),
    pathSpec,
    'f'
  ].join('\n');
}

function lineCommand(x1, y1, x2, y2, strokeColor, lineWidth = 1) {
  return [
    colorCommand('RG', strokeColor),
    `${lineWidth} w`,
    `${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`
  ].join('\n');
}

function getTheme(themeName) {
  return {
    ...(THEMES[themeName] || THEMES.booking),
    themeName: themeName || 'booking'
  };
}

function getFooterMeta(doc) {
  return {
    title: sanitizeText(doc.footerTitle || 'OffbeatTrips Partner Desk'),
    support: sanitizeText(doc.footerSupport || 'Support: ops@offbeattrips.in'),
    socials: sanitizeText(doc.footerSocials || 'LinkedIn | Instagram | X | Facebook | WhatsApp | YouTube'),
    website: sanitizeText(doc.footerWebsite || 'www.offbeattrips.in')
  };
}

function circlePath(cx, cy, r) {
  const k = 0.552284749831;
  const c = r * k;

  return [
    `${(cx + r).toFixed(2)} ${cy.toFixed(2)} m`,
    `${(cx + r).toFixed(2)} ${(cy + c).toFixed(2)} ${(cx + c).toFixed(2)} ${(cy + r).toFixed(2)} ${cx.toFixed(2)} ${(cy + r).toFixed(2)} c`,
    `${(cx - c).toFixed(2)} ${(cy + r).toFixed(2)} ${(cx - r).toFixed(2)} ${(cy + c).toFixed(2)} ${(cx - r).toFixed(2)} ${cy.toFixed(2)} c`,
    `${(cx - r).toFixed(2)} ${(cy - c).toFixed(2)} ${(cx - c).toFixed(2)} ${(cy - r).toFixed(2)} ${cx.toFixed(2)} ${(cy - r).toFixed(2)} c`,
    `${(cx + c).toFixed(2)} ${(cy - r).toFixed(2)} ${(cx + r).toFixed(2)} ${(cy - c).toFixed(2)} ${(cx + r).toFixed(2)} ${cy.toFixed(2)} c`
  ].join('\n');
}

function mapSvgPoint(x, y, left, bottom, size) {
  const scale = size / 120;
  return {
    x: left + (x * scale),
    y: bottom + ((120 - y) * scale)
  };
}

function drawLogoMark(page, left, bottom, size) {
  const scale = size / 120;
  const bg = [0.06, 0.60, 0.65];
  const dark = [0.04, 0.34, 0.44];
  const centerX = left + (size / 2);
  const centerY = bottom + (size / 2);

  page.commands.push(fillPathCommand(circlePath(centerX, centerY, size / 2), bg));

  const outerCenter = mapSvgPoint(60, 52, left, bottom, size);
  const innerCenter = mapSvgPoint(60, 52, left, bottom, size);
  page.commands.push(fillPathCommand(circlePath(outerCenter.x, outerCenter.y, 18 * scale), BASE_COLORS.white));
  page.commands.push(fillPathCommand(circlePath(innerCenter.x, innerCenter.y, 10 * scale), dark));

  const p1 = mapSvgPoint(40, 60, left, bottom, size);
  const c1 = mapSvgPoint(60, 40, left, bottom, size);
  const c2 = mapSvgPoint(70, 24, left, bottom, size);
  const p2 = mapSvgPoint(40, 6, left, bottom, size);
  const c3 = mapSvgPoint(10, 24, left, bottom, size);
  const c4 = mapSvgPoint(20, 40, left, bottom, size);

  page.commands.push(fillPathCommand([
    `${p1.x.toFixed(2)} ${p1.y.toFixed(2)} m`,
    `${c1.x.toFixed(2)} ${c1.y.toFixed(2)} ${c2.x.toFixed(2)} ${c2.y.toFixed(2)} ${p2.x.toFixed(2)} ${p2.y.toFixed(2)} c`,
    `${c3.x.toFixed(2)} ${c3.y.toFixed(2)} ${c4.x.toFixed(2)} ${c4.y.toFixed(2)} ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} c`
  ].join('\n'), [1, 1, 1]));
}

function createPage(doc, theme) {
  const headerBottom = PAGE_HEIGHT - TOP_MARGIN - HEADER_HEIGHT;
  const page = {
    commands: [],
    cursorY: headerBottom - 24
  };
  const logoSize = 30;
  const logoGap = 12;
  const offText = 'Offbeat';
  const tripsText = 'Trips';
  const wordmarkSize = 32;
  const offWidth = estimateTextWidth(offText, wordmarkSize);
  const tripsWidth = estimateTextWidth(tripsText, wordmarkSize);
  const totalWidth = logoSize + logoGap + offWidth + tripsWidth;
  const wordmarkX = MARGIN_X + ((CONTENT_WIDTH - totalWidth) / 2);
  const subtitleText = 'Your Reason to Travel';
  const subtitleWidth = estimateTextWidth(subtitleText, 12);
  const subtitleX = MARGIN_X + ((CONTENT_WIDTH - subtitleWidth) / 2);
  const docTypeText = sanitizeText(doc.subtitle || '');
  const docTypeWidth = estimateTextWidth(docTypeText, 10.5);
  const docTypeX = MARGIN_X + ((CONTENT_WIDTH - docTypeWidth) / 2);

  page.commands.push(rectCommand(MARGIN_X, headerBottom, CONTENT_WIDTH, HEADER_HEIGHT, theme.headerFill));
  page.commands.push(rectCommand(MARGIN_X, headerBottom, CONTENT_WIDTH, 7, theme.accent));
  drawLogoMark(page, wordmarkX, headerBottom + 58, logoSize);
  page.commands.push(textCommand(offText, wordmarkX + logoSize + logoGap, headerBottom + 66, 'F2', wordmarkSize, theme.title));
  page.commands.push(textCommand(tripsText, wordmarkX + logoSize + logoGap + offWidth, headerBottom + 66, 'F2', wordmarkSize, theme.accent));
  page.commands.push(textCommand(subtitleText, subtitleX, headerBottom + 38, 'F3', 12, theme.subtitle));
  page.commands.push(textCommand(docTypeText, docTypeX, headerBottom + 18, 'F1', 10.5, theme.tag));

  if (doc.badge) {
    const badgeText = sanitizeText(doc.badge);
    const badgeWidth = Math.max(78, estimateTextWidth(badgeText, 9) + 22);
    const badgeX = PAGE_WIDTH - MARGIN_X - badgeWidth - 18;
    const badgeY = headerBottom + 49;
    page.commands.push(rectCommand(badgeX, badgeY, badgeWidth, 20, theme.badgeFill));
    page.commands.push(textCommand(badgeText, badgeX + 11, badgeY + 6, 'F2', 9, BASE_COLORS.white));
  }

  page.commands.push(lineCommand(MARGIN_X, headerBottom - 8, PAGE_WIDTH - MARGIN_X, headerBottom - 8, BASE_COLORS.border, 1));

  if (doc.watermark) {
    const stampColor = theme.themeName === 'proposal' ? [0.82, 0.68, 0.50] : [0.66, 0.82, 0.79];
    const centerX = PAGE_WIDTH / 2;
    const centerY = PAGE_HEIGHT / 2 + 10;
    page.commands.push(rotatedRectCommand(centerX, centerY, 250, 82, 32, stampColor, 4));
    page.commands.push(rotatedRectCommand(centerX, centerY, 232, 64, 32, stampColor, 1.8));
    page.commands.push(
      rotatedTextCommand(
        sanitizeText(doc.watermark),
        PAGE_WIDTH / 2 - 88,
        PAGE_HEIGHT / 2 - 2,
        32,
        'F2',
        40,
        stampColor
      )
    );
  }

  return page;
}

function drawWrappedText(page, text, x, topY, width, options = {}) {
  const fontKey = options.fontKey || 'F1';
  const fontSize = options.fontSize || 11;
  const color = options.color || BASE_COLORS.ink;
  const lineGap = options.lineGap || 4;
  const lineHeight = fontSize + lineGap;
  const lines = wrapText(text, fontSize, width);
  let y = topY;

  for (const line of lines) {
    page.commands.push(textCommand(line, x, y, fontKey, fontSize, color));
    y -= lineHeight;
  }

  return {
    bottomY: y,
    height: lines.length * lineHeight
  };
}

function measureWrappedHeight(text, fontSize, width, lineGap = 4) {
  return wrapText(text, fontSize, width).length * (fontSize + lineGap);
}

function getPanelColors(tone, theme) {
  if (tone === 'quote') {
    return { fill: theme.quoteFill, accent: theme.accentStrong, title: theme.titleDark, bodyFont: 'F3' };
  }
  if (tone === 'support') {
    return { fill: theme.supportFill, accent: theme.titleDark, title: theme.titleDark, bodyFont: 'F1' };
  }
  if (tone === 'muted') {
    return { fill: theme.mutedFill, accent: BASE_COLORS.border, title: theme.titleDark, bodyFont: 'F1' };
  }
  return { fill: theme.panelFill, accent: theme.accent, title: theme.titleDark, bodyFont: 'F1' };
}

function buildPanelTextLines(block) {
  const lines = [];
  for (const line of block.lines || []) {
    if (line) lines.push(line);
  }
  for (const item of block.list || []) {
    if (item) lines.push(`- ${item}`);
  }
  return lines;
}

function drawQrMatrix(page, qrText, x, y, size, theme) {
  const qr = QRCode.create(sanitizeText(qrText || ''), { errorCorrectionLevel: 'M' });
  const matrixSize = qr.modules.size;
  const cellSize = size / matrixSize;

  page.commands.push(rectCommand(x, y, size, size, BASE_COLORS.white, BASE_COLORS.border));

  for (let row = 0; row < matrixSize; row += 1) {
    for (let col = 0; col < matrixSize; col += 1) {
      if (!qr.modules.get(col, row)) continue;
      page.commands.push(
        rectCommand(
          x + (col * cellSize),
          y + size - ((row + 1) * cellSize),
          cellSize,
          cellSize,
          theme.titleDark
        )
      );
    }
  }
}

function measureHero(block) {
  const qrSize = block.qrText ? 102 : 0;
  const gap = block.qrText ? 22 : 0;
  const innerWidth = CONTENT_WIDTH - 36 - gap - qrSize;
  let height = 34;
  height += measureWrappedHeight(block.title || '', 14, innerWidth, 5);
  height += measureWrappedHeight(block.subtitle || '', 11, innerWidth, 5);

  for (const line of block.lines || []) {
    height += measureWrappedHeight(line, 10.5, innerWidth, 5);
  }

  height += 26;
  return Math.max(height, qrSize ? qrSize + 34 : height);
}

function drawHero(page, block, topY, theme) {
  const heroHeight = measureHero(block);
  const boxY = topY - heroHeight;
  const innerX = MARGIN_X + 18;
  const qrSize = block.qrText ? 102 : 0;
  const gap = block.qrText ? 22 : 0;
  const textWidth = CONTENT_WIDTH - 36 - qrSize - gap;
  const qrX = MARGIN_X + CONTENT_WIDTH - 18 - qrSize;
  const qrY = boxY + ((heroHeight - qrSize) / 2);
  let cursorY = topY - 22;

  page.commands.push(rectCommand(MARGIN_X, boxY, CONTENT_WIDTH, heroHeight, theme.accentSoft, BASE_COLORS.border));
  page.commands.push(rectCommand(MARGIN_X, topY - 5, CONTENT_WIDTH, 5, theme.accent));

  const titleDraw = drawWrappedText(page, block.title || '', innerX, cursorY, textWidth, {
    fontKey: 'F2',
    fontSize: 14,
    color: theme.titleDark,
    lineGap: 5
  });
  cursorY = titleDraw.bottomY - 2;

  if (block.subtitle) {
    const subtitleDraw = drawWrappedText(page, block.subtitle, innerX, cursorY, textWidth, {
      fontKey: 'F3',
      fontSize: 11,
      color: theme.accentStrong,
      lineGap: 5
    });
    cursorY = subtitleDraw.bottomY - 4;
  }

  for (const line of block.lines || []) {
    const lineDraw = drawWrappedText(page, line, innerX, cursorY, textWidth, {
      fontKey: 'F1',
      fontSize: 10.5,
      color: theme.body,
      lineGap: 5
    });
    cursorY = lineDraw.bottomY - 1;
  }

  if (block.qrText) {
    drawQrMatrix(page, block.qrText, qrX, qrY, qrSize, theme);
    page.commands.push(textCommand(sanitizeText(block.qrLabel || 'Scan to verify'), qrX + 8, qrY - 14, 'F1', 8.5, theme.accentStrong));
  }

  return heroHeight;
}

function measurePanel(block) {
  const innerWidth = CONTENT_WIDTH - 36;
  const lines = buildPanelTextLines(block);
  let height = 38;
  height += measureWrappedHeight(block.title || '', 12.5, innerWidth, 5);

  for (const line of lines) {
    height += measureWrappedHeight(line, 10.5, innerWidth, 5);
  }

  if (lines.length) height += 12;
  return height + 16;
}

function drawPanel(page, block, topY, theme) {
  const panelHeight = measurePanel(block);
  const panelY = topY - panelHeight;
  const palette = getPanelColors(block.tone, theme);
  const innerX = MARGIN_X + 18;
  const innerWidth = CONTENT_WIDTH - 36;
  let cursorY = topY - 24;

  page.commands.push(rectCommand(MARGIN_X, panelY, CONTENT_WIDTH, panelHeight, palette.fill, BASE_COLORS.border));
  page.commands.push(rectCommand(MARGIN_X, topY - 5, CONTENT_WIDTH, 5, palette.accent));

  const titleDraw = drawWrappedText(page, block.title || '', innerX, cursorY, innerWidth, {
    fontKey: 'F2',
    fontSize: 12.5,
    color: palette.title,
    lineGap: 5
  });
  cursorY = titleDraw.bottomY - 4;

  for (const line of buildPanelTextLines(block)) {
    const textDraw = drawWrappedText(page, line, innerX, cursorY, innerWidth, {
      fontKey: palette.bodyFont,
      fontSize: 10.5,
      color: theme.body,
      lineGap: 5
    });
    cursorY = textDraw.bottomY - 1;
  }

  return panelHeight;
}

function getCardsForRow(cards, startIndex) {
  return cards.slice(startIndex, startIndex + 2);
}

function measureCard(card, width) {
  const innerWidth = width - 28;
  let height = 34;
  height += measureWrappedHeight(card.title || '', 11.5, innerWidth, 5);

  for (const line of card.lines || []) {
    height += measureWrappedHeight(line, 10, innerWidth, 5);
  }

  return height + 18;
}

function drawCard(page, card, x, topY, width, height, theme) {
  const cardY = topY - height;
  const innerX = x + 14;
  const innerWidth = width - 28;
  let cursorY = topY - 22;

  page.commands.push(rectCommand(x, cardY, width, height, theme.cardFill, BASE_COLORS.border));
  page.commands.push(rectCommand(x, topY - 4, width, 4, theme.accent));

  const titleDraw = drawWrappedText(page, card.title || '', innerX, cursorY, innerWidth, {
    fontKey: 'F2',
    fontSize: 11.5,
    color: theme.titleDark,
    lineGap: 5
  });
  cursorY = titleDraw.bottomY - 4;

  for (const line of card.lines || []) {
    const lineDraw = drawWrappedText(page, line, innerX, cursorY, innerWidth, {
      fontKey: 'F1',
      fontSize: 10,
      color: theme.body,
      lineGap: 5
    });
    cursorY = lineDraw.bottomY - 1;
  }
}

function measureCardsRow(cards) {
  const width = cards.length === 1 ? CONTENT_WIDTH : (CONTENT_WIDTH - CARD_GAP) / 2;
  return Math.max(...cards.map((card) => measureCard(card, width)));
}

function drawCardsRow(page, cards, topY, theme) {
  const rowHeight = measureCardsRow(cards);
  const width = cards.length === 1 ? CONTENT_WIDTH : (CONTENT_WIDTH - CARD_GAP) / 2;

  cards.forEach((card, index) => {
    const x = cards.length === 1 ? MARGIN_X : MARGIN_X + (index * (width + CARD_GAP));
    drawCard(page, card, x, topY, width, rowHeight, theme);
  });

  return rowHeight;
}

function buildPdfBuffer(doc) {
  const theme = getTheme(doc.theme);
  const pages = [];
  let currentPage = null;

  function ensurePage(spaceNeeded = 0) {
    if (!currentPage) {
      currentPage = createPage(doc, theme);
      pages.push(currentPage);
    }

    if (currentPage.cursorY - spaceNeeded < BOTTOM_MARGIN + 18) {
      currentPage = createPage(doc, theme);
      pages.push(currentPage);
    }
  }

  function addHeroBlock(block) {
    const height = measureHero(block) + 18;
    ensurePage(height);
    const drawnHeight = drawHero(currentPage, block, currentPage.cursorY, theme);
    currentPage.cursorY -= drawnHeight + 18;
  }

  function addPanelBlock(block) {
    const height = measurePanel(block) + 18;
    ensurePage(height);
    const drawnHeight = drawPanel(currentPage, block, currentPage.cursorY, theme);
    currentPage.cursorY -= drawnHeight + 18;
  }

  function addCardsBlock(block) {
    const cards = block.cards || [];

    for (let index = 0; index < cards.length; index += 2) {
      const rowCards = getCardsForRow(cards, index);
      const rowHeight = measureCardsRow(rowCards) + 18;
      ensurePage(rowHeight);
      const drawnHeight = drawCardsRow(currentPage, rowCards, currentPage.cursorY, theme);
      currentPage.cursorY -= drawnHeight + 18;
    }
  }

  for (const block of doc.blocks || []) {
    if (block.type === 'hero') {
      addHeroBlock(block);
      continue;
    }

    if (block.type === 'cards') {
      addCardsBlock(block);
      continue;
    }

    if (block.type === 'panel') {
      addPanelBlock(block);
      continue;
    }

    if (block.type === 'spacer') {
      ensurePage();
      currentPage.cursorY -= block.size || 8;
    }
  }

  if (pages.length === 0) {
    currentPage = createPage(doc, theme);
    pages.push(currentPage);
    addPanelBlock({ type: 'panel', title: 'Document', lines: ['No content available.'] });
  }

  const fontRegularObject = 3;
  const fontBoldObject = 4;
  const fontItalicObject = 5;
  const pageObjectNumbers = [];
  const contentObjectNumbers = [];
  let nextObjectNumber = 6;

  for (let index = 0; index < pages.length; index += 1) {
    pageObjectNumbers.push(nextObjectNumber);
    contentObjectNumbers.push(nextObjectNumber + 1);
    nextObjectNumber += 2;
  }

  const objects = [];
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Count ${pages.length} /Kids [${pageObjectNumbers.map((id) => `${id} 0 R`).join(' ')}] >>`;
  objects[fontRegularObject] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  objects[fontBoldObject] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';
  objects[fontItalicObject] = '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Italic >>';

  pages.forEach((page, index) => {
    const footerMeta = getFooterMeta(doc);
    const footerBoxY = 22;
    const titleSize = 10;
    const supportSize = 8.5;
    const socialSize = 8.5;
    const websiteSize = 8.5;
    const titleX = MARGIN_X + ((CONTENT_WIDTH - estimateTextWidth(footerMeta.title, titleSize)) / 2);
    const supportX = MARGIN_X + ((CONTENT_WIDTH - estimateTextWidth(footerMeta.support, supportSize)) / 2);
    const socialsX = MARGIN_X + ((CONTENT_WIDTH - estimateTextWidth(footerMeta.socials, socialSize)) / 2);
    const websiteX = MARGIN_X + ((CONTENT_WIDTH - estimateTextWidth(footerMeta.website, websiteSize)) / 2);
    const footerCommands = [
      rectCommand(MARGIN_X, footerBoxY, CONTENT_WIDTH, FOOTER_BOX_HEIGHT, theme.headerFill),
      rectCommand(MARGIN_X, footerBoxY + FOOTER_BOX_HEIGHT - 4, CONTENT_WIDTH, 4, theme.accent),
      textCommand(footerMeta.title, titleX, footerBoxY + 38, 'F2', titleSize, BASE_COLORS.white),
      textCommand(footerMeta.support, supportX, footerBoxY + 25, 'F1', supportSize, theme.subtitle),
      textCommand(footerMeta.socials, socialsX, footerBoxY + 10, 'F1', socialSize, [0.80, 0.84, 0.88]),
      textCommand(footerMeta.website, websiteX, footerBoxY - 9, 'F1', websiteSize, BASE_COLORS.slate),
      textCommand(sanitizeText(doc.footerText || 'Generated by OffbeatTrips'), MARGIN_X, footerBoxY + FOOTER_BOX_HEIGHT + 10, 'F1', 8.5, BASE_COLORS.slate),
      textCommand(`Page ${index + 1} of ${pages.length}`, PAGE_WIDTH - MARGIN_X - 52, footerBoxY + FOOTER_BOX_HEIGHT + 10, 'F1', 8.5, BASE_COLORS.slate)
    ];

    const stream = [...page.commands, ...footerCommands].join('\n');
    const pageObjectNumber = pageObjectNumbers[index];
    const contentObjectNumber = contentObjectNumbers[index];

    objects[pageObjectNumber] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 ${fontRegularObject} 0 R /F2 ${fontBoldObject} 0 R /F3 ${fontItalicObject} 0 R >> >> /Contents ${contentObjectNumber} 0 R >>`;
    objects[contentObjectNumber] = `<< /Length ${Buffer.byteLength(stream, 'utf8')} >>\nstream\n${stream}\nendstream`;
  });

  let pdf = '%PDF-1.4\n';
  const offsets = [0];

  for (let objectNumber = 1; objectNumber < objects.length; objectNumber += 1) {
    offsets[objectNumber] = Buffer.byteLength(pdf, 'utf8');
    pdf += `${objectNumber} 0 obj\n${objects[objectNumber]}\nendobj\n`;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length}\n`;
  pdf += '0000000000 65535 f \n';

  for (let objectNumber = 1; objectNumber < objects.length; objectNumber += 1) {
    pdf += `${String(offsets[objectNumber]).padStart(10, '0')} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return Buffer.from(pdf, 'utf8');
}

module.exports = {
  buildPdfBuffer
};

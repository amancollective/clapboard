// Saves a script in formats other apps open: Fountain text, and Final Draft
// (.fdx) for productions that need it.

import { plain } from './fountain.js';

const xml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

function para(type, text, extra = '') {
  const lines = String(text).split('\n');
  return `    <Paragraph Type="${type}"${extra}>\n${lines.map((l, i) => `      <Text>${xml(l)}${i < lines.length - 1 ? '' : ''}</Text>`).join('\n')}\n    </Paragraph>`;
}

export function toFDX(parsed) {
  const out = [];
  for (const el of parsed.elements) {
    switch (el.type) {
      case 'scene': out.push(para('Scene Heading', el.text, el.number ? ` Number="${xml(el.number)}"` : '')); break;
      case 'action': out.push(para('Action', plain(el.text))); break;
      case 'centered': out.push(para('Action', plain(el.text), ' Alignment="Center"')); break;
      case 'lyrics': out.push(para('Lyrics', plain(el.text))); break;
      case 'transition': out.push(para('Transition', el.text)); break;
      case 'page_break': out.push('    <Paragraph Type="Action" StartsNewPage="Yes"><Text></Text></Paragraph>'); break;
      case 'dialogue': {
        const parts = [para('Character', el.character + (el.extension ? ` (${el.extension})` : ''))];
        for (const p of el.lines) parts.push(para(p.type === 'parenthetical' ? 'Parenthetical' : 'Dialogue', plain(p.text)));
        out.push(parts.join('\n'));
        break;
      }
      default: break;
    }
  }
  const t = parsed.title || {};
  const titlePage = t.title ? `  <TitlePage>\n    <Content>\n${[t.title, t.credit, t.author || t.authors, t['draft date'], t.contact].filter(Boolean).map((v) => para('Action', plain(v), ' Alignment="Center"')).join('\n')}\n    </Content>\n  </TitlePage>\n` : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="no" ?>\n<FinalDraft DocumentType="Script" Template="No" Version="5">\n  <Content>\n${out.join('\n')}\n  </Content>\n${titlePage}</FinalDraft>\n`;
}

// A safe file name from the script's title.
export function fileName(title, ext) {
  const base = plain(title || 'Untitled').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'untitled';
  return `${base.slice(0, 60)}.${ext}`;
}

import { chinese } from '../content/chinese';

const key = 'nyusim.language';
let zh = false;
try { zh = localStorage.getItem(key) === 'zh-CN'; } catch { /* Session only. */ }

export function currentLanguage() { return zh ? 'zh-CN' : 'en'; }

export function localize(text: string) {
  return zh ? chinese(text) : text;
}

// Keep the original on the display node only. Game IDs, saves and callbacks stay
// in English, even when several different strings have the same translation.
const originals = new WeakMap<Node, { source: string; shown: string }>();
function paint(node: Node) {
  const value = node.nodeValue;
  if (!value) return;
  const old = originals.get(node);
  if (old && value === old.shown && zh) return;
  const source = old && value === old.shown ? old.source : value;
  const shown = zh && node.parentElement?.hasAttribute('data-music-combo') ? '连击' : localize(source);
  if (shown !== source) originals.set(node, { source, shown });
  else originals.delete(node);
  if (shown !== value) node.nodeValue = shown;
}

function render(node: Node) {
  if (node instanceof Text) return paint(node);
  if (node instanceof SVGSVGElement) {
    // City names are SVG text, while the pins above the map are HTML.
    node.querySelectorAll('text').forEach(label => label.childNodes.forEach(render));
    return;
  }
  if (!(node instanceof HTMLElement) || node.translate === false) return;
  for (const name of ['aria-label', 'aria-description', 'title', 'placeholder', 'alt']) {
    const attr = node.getAttributeNode(name);
    if (attr) paint(attr);
  }
  node.childNodes.forEach(render);
}

// The airport and game both build screens from HTML fragments and text nodes.
// Observe only their overlays, and only while Chinese is enabled.
const overlays = '#opening, #loading, #ui, .first-night, .morning-room, .square-show';
function observeOverlay(node: Node) {
  if (!(node instanceof HTMLElement) || !node.matches(overlays)) return;
  render(node);
  if (zh) observer.observe(node, {
    subtree: true, childList: true, characterData: true,
    attributeFilter: ['aria-label', 'aria-description', 'title', 'placeholder', 'alt'],
  });
}

const observer = new MutationObserver(records => {
  for (const record of records) {
    // Some story scenes mount directly beside the game canvas.
    if (record.target === document.body) {
      record.addedNodes.forEach(observeOverlay);
      continue;
    }
    if (!record.target.isConnected || record.target.parentElement?.translate === false) continue;
    if (record.type === 'attributes') {
      const attr = (record.target as Element).getAttributeNode(record.attributeName!);
      if (attr) paint(attr);
    } else if (record.type === 'characterData') paint(record.target);
    else if ((record.target as HTMLElement).translate !== false) record.addedNodes.forEach(render);
  }
});

export function applyLanguage() {
  observer.disconnect();
  for (const [label, source] of canvasLabels) label.setText(localize(source));
  document.documentElement.lang = currentLanguage();
  document.title = zh ? 'NYU Sim · 华盛顿广场生存记' : 'NYU Sim: Survive the Square';
  document.querySelectorAll<HTMLButtonElement>('.language-toggle').forEach(updateButton);
  document.querySelectorAll(overlays).forEach(observeOverlay);
  if (zh) observer.observe(document.body, { childList: true });
}

function updateButton(button: HTMLButtonElement) {
  button.lang = zh ? 'en' : 'zh-CN';
  button.textContent = zh ? 'English' : '简体中文';
  button.title = zh ? 'Switch to English' : '切换到简体中文';
}

export function languageButton() {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'language-toggle';
  button.translate = false;
  updateButton(button);
  button.onkeydown = e => {
    if (e.key === ' ' || e.key === 'Enter') e.stopPropagation();
  };
  button.onclick = e => {
    e.stopPropagation();
    zh = !zh;
    try { localStorage.setItem(key, zh ? 'zh-CN' : 'en'); } catch { /* Session only. */ }
    applyLanguage();
    if (e.detail) button.blur();
  };
  return button;
}

// Canvas labels are outside the DOM observer. Retain their source until Phaser
// releases the label, including short-lived NPC speech bubbles.
const canvasLabels = new Map<Phaser.GameObjects.Text, string>();

export function localizeLabel(label: Phaser.GameObjects.Text) {
  const source = label.text;
  canvasLabels.set(label, source);
  label.once('destroy', () => canvasLabels.delete(label));
  label.setText(localize(source));
}

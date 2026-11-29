import { ComboItemDetail, MenuItem } from '../types';

export function parseComboText(text: string): ComboItemDetail[] {
  if (!text || !text.trim()) return [];
  const hasExplicitSeparator = /[+;\n]/.test(text);
  const parts = hasExplicitSeparator ? text.split(/[+;\n]+/) : text.split(/,+/);

  return parts
    .map((raw) => raw.trim())
    .filter(Boolean)
    .map((entry) => {
      const match = entry.match(/^(\d+(?:[.,]\d+)?)\s+(.+)$/);
      if (match) {
        return {
          quantity: match[1],
          name: match[2].trim(),
        };
      }
      return {
        quantity: '1 phần',
        name: entry,
      };
    });
}

export function getComboComponents(
  item?: Pick<MenuItem, 'isCombo' | 'comboItems' | 'description'>
): ComboItemDetail[] {
  if (!item) return [];
  if (item.comboItems && item.comboItems.length > 0) {
    return item.comboItems;
  }
  return parseComboText(item.description || '');
}

export function formatComboComponentsText(items?: ComboItemDetail[]): string {
  if (!items || items.length === 0) return '';
  return items
    .map((it) => (it.quantity ? `${it.quantity} ${it.name}` : it.name))
    .join('\n');
}

import rawCatalog from "emojibase-data/en/data.json" with { type: "json" };
import messages from "emojibase-data/en/messages.json" with { type: "json" };

export interface CatalogEmoji {
  readonly id: string;
  readonly emoji: string;
  readonly name: string;
  readonly keywords: readonly string[];
  readonly category: string;
}

// Emojibase omits FE0F in some IDs while preserving it in the rendered emoji.
// Normalize only lookup keys; output always uses the original complete sequence.
const lookupId = (id: string) => id.replace(/-FE0F/g, "");
const entries = new Set(rawCatalog.map((entry) => lookupId(entry.hexcode)));
const categories = new Map(messages.groups.map((group) => [group.order, group.message]));

function hasBase(id: string): boolean {
  const withoutGender = id.replace(/-200D-264[02](?:-FE0F)?(?=-|$)/g, "");
  const withoutHair = withoutGender.replace(/-200D-1F9B[0-3](?=-|$)/g, "");
  const neutralPerson = withoutHair.replace(/^(1F468|1F469)(?=-200D)/, "1F9D1");
  return [withoutGender, withoutHair, neutralPerson].some((base) => base !== id && entries.has(lookupId(base)));
}

const catalog: readonly CatalogEmoji[] = Object.freeze(
  rawCatalog
    .filter((entry) => entry.group !== 2 && !/[\u{1F3FB}-\u{1F3FF}]/u.test(entry.emoji) && !hasBase(entry.hexcode))
    .map((entry) => Object.freeze({
      id: entry.hexcode,
      emoji: entry.emoji,
      name: entry.label,
      keywords: Object.freeze(entry.tags ?? []),
      category: categories.get(entry.group ?? -1) ?? "other",
    })),
);

/** Every subject in the installed Emojibase catalog, without equivalent variants. */
export function getCatalog(): readonly CatalogEmoji[] {
  return catalog;
}

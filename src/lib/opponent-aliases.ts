import { normalizeOpponentName } from '@/lib/match-search';

export interface OpponentAliasGroup {
    canonical: string;
    aliases: string[];
}

export interface OpponentAliasResult {
    groups: OpponentAliasGroup[];
    error?: string;
}

/** 1行につき「統合後のチーム名 = 別名1、別名2」。別グループの重複・循環は拒否する。 */
export function parseOpponentAliases(value = ''): OpponentAliasResult {
    const groups = new Map<string, OpponentAliasGroup>();
    for (const [index, raw] of value.split(/\r?\n/).entries()) {
        const line = raw.trim();
        if (!line) continue;
        const fields = line.split(/[=＝]/);
        const canonical = fields[0].trim();
        const key = normalizeOpponentName(canonical);
        const aliases = fields[1]?.split(/[,，、]/).map(name => name.trim()).filter(Boolean) ?? [];
        if (fields.length !== 2 || !key || !aliases.length) {
            return { groups: [], error: `${index + 1}行目は「統合後のチーム名 = 別名」の形式で入力してください。` };
        }
        const group = groups.get(key) ?? { canonical, aliases: [] };
        const existing = new Set(group.aliases.map(normalizeOpponentName));
        for (const alias of aliases) {
            const aliasKey = normalizeOpponentName(alias);
            if (aliasKey !== key && !existing.has(aliasKey)) {
                group.aliases.push(alias);
                existing.add(aliasKey);
            }
        }
        groups.set(key, group);
    }

    const owners = new Map<string, string>();
    for (const [key, group] of groups) {
        for (const name of [group.canonical, ...group.aliases]) {
            const normalized = normalizeOpponentName(name);
            const owner = owners.get(normalized);
            if (owner && owner !== key) {
                return { groups: [], error: `「${name}」が複数の統合グループにあります。どちらか一方にまとめてください。` };
            }
            owners.set(normalized, key);
        }
    }
    return { groups: [...groups.values()].filter(group => group.aliases.length > 0) };
}

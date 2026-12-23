export const bareChatId = value => String(value ?? '').replace(/\.jsonl$/i, '');
export const chatKey = ref => JSON.stringify([ref.kind, String(ref.owner), bareChatId(ref.chat)]);
export const textOf = message => typeof message?.mes === 'string' ? message.mes : '';

export function normalizeArchive(payload) {
    if (!Array.isArray(payload)) throw new Error('聊天存档格式无效');
    // JSONL archives can have a metadata header absent from the live chat array.
    return payload[0] && !('mes' in payload[0]) && ('chat_metadata' in payload[0] || 'user_name' in payload[0])
        ? payload.slice(1) : payload;
}

export function floorRecord(ref, message, floor) {
    return { ref, floor, name: String(message.name ?? ''), date: message.send_date ?? null,
        user: Boolean(message.is_user), hidden: Boolean(message.is_system), text: textOf(message) };
}

function fingerprint(text) {
    let hash = 2166136261;
    for (let index = 0; index < text.length; index++) hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
    return text.length + ':' + (hash >>> 0).toString(16);
}

export function bookmarkRecord(ref, message, floor) {
    const record = floorRecord(ref,message,floor);
    return {...record,signature:fingerprint(record.text),text:record.text.slice(0,500)};
}

export function resolveFloor(record, messages) {
    const sameIdentity = message => message && Boolean(message.is_user) === record.user
        && String(message.name ?? '') === record.name && (message.send_date ?? null) === record.date;
    const matchesText = message => record.signature
        ? fingerprint(textOf(message)) === record.signature && textOf(message).startsWith(record.text)
        : textOf(message) === record.text;
    const original = messages[record.floor];
    if (sameIdentity(original) && matchesText(original)) return record.floor;
    const exact = messages.flatMap((message, floor) => sameIdentity(message) && matchesText(message) ? [floor] : []);
    if (exact.length === 1) return exact[0];
    if (record.date !== null) {
        const candidates = messages.flatMap((message, floor) => sameIdentity(message) ? [floor] : []);
        if (candidates.length === 1) return candidates[0];
    }
    return -1;
}

export function findFloors(ref, messages, query) {
    const term = query.trim();
    const numeric = /^#?\d+$/.test(term) ? Number(term.replace('#', '')) : null;
    return messages.flatMap((message, floor) => {
        if (numeric !== null ? floor !== numeric : !textOf(message).toLocaleLowerCase().includes(term.toLocaleLowerCase())) return [];
        const record = floorRecord(ref, message, floor);
        const previous = floor > 0 && messages[floor-1] ? floorRecord(ref,messages[floor-1],floor-1) : null;
        return [{...record,previous}];
    });
}

export function stripTags(text, tags) {
    const targets = new Set(tags.map(tag => tag.toLowerCase()));
    const stack = [];
    let output = '';
    let last = 0;
    const pattern = /<\s*(\/?)\s*([\p{L}\p{N}_:.-]+)(?=[\s/>])(?:[^>"']|"[^"]*"|'[^']*')*>/gu;
    for (const match of text.matchAll(pattern)) {
        if (!stack.length) output += text.slice(last, match.index);
        const name = match[2].toLowerCase();
        if (targets.has(name)) {
            if (match[1]) {
                const index = stack.lastIndexOf(name);
                if (index >= 0) stack.splice(index);
            } else if (!match[0].endsWith('/>')) stack.push(name);
        } else if (!stack.length) output += match[0];
        last = match.index + match[0].length;
    }
    return stack.length ? output.trim() : (output + text.slice(last)).trim();
}

export function exportText(messages, options) {
    return messages.flatMap((message, floor) => {
        if (floor < options.start || floor > options.end || (!options.hidden && message.is_system)) return [];
        let raw = textOf(message);
        if (options.contentOnly && !message.is_user) {
            const sections = [...raw.matchAll(/<content\b[^>]*>([\s\S]*?)<\/content\s*>/gi)];
            if (sections.length) raw = sections.map(section => section[1]).join('\n\n');
        }
        const content = stripTags(raw, options.tags);
        if (!content) return [];
        const heading = [options.floor ? '#' + floor : '', options.name ? message.name : '',
            options.date ? message.send_date : ''].filter(Boolean).join(' ');
        return [heading ? heading + '\n' + content : content];
    }).join('\n\n');
}

function localDay(date) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}

export async function calculateStats(archives, now = new Date(), parseDate = value => new Date(value)) {
    const owners = new Map(), days = new Set(), hours = Array(24).fill(0);
    let words = 0, floors = 0, chats = 0, longest = null;
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    for await (const {ref, messages} of archives) {
        if (!messages.length) continue;
        const owner = JSON.stringify([ref.kind, ref.owner]);
        const entry = owners.get(owner) ?? {ref, words:0, floors:0, chats:0, longest:0, days:0, earliest:Infinity};
        chats++; entry.chats++;
        floors += messages.length; entry.floors += messages.length;
        entry.longest = Math.max(entry.longest, messages.length);
        if (!longest || messages.length > longest.floors) longest = {ref, floors:messages.length};
        for (const message of messages) {
            const length = [...textOf(message).replace(/\s/gu,'')].length;
            words += length; entry.words += length;
            if (message.send_date == null || message.send_date === '') continue;
            const date = parseDate(message.send_date);
            if (!(date instanceof Date) || !Number.isFinite(date.getTime()) || date > now) continue;
            const day = localDay(date);
            days.add(day);
            hours[date.getHours()]++;
            entry.earliest = Math.min(entry.earliest, Date.parse(day));
        }
        entry.days = Number.isFinite(entry.earliest) ? Math.floor((today - entry.earliest) / 86400000) + 1 : 0;
        owners.set(owner, entry);
    }
    let streak = 0, longestStreak = 0, previous = -Infinity;
    for (const day of [...days].sort()) {
        const time = Date.parse(day);
        streak = time - previous === 86400000 ? streak + 1 : 1;
        longestStreak = Math.max(longestStreak, streak);
        previous = time;
    }
    const mostActiveHour = hours.some(Boolean) ? hours.indexOf(Math.max(...hours)) : null;
    return {words, floors, chats, activeDays:days.size, owners:[...owners.values()], longest, longestStreak, mostActiveHour};
}


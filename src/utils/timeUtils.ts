import { LyricLine } from '../types';

/**
 * Formats seconds into [mm:ss.xx] LRC format
 */
export const formatLrcTime = (seconds: number | null): string => {
    if (seconds === null || seconds < 0) return "[--:--.--]";

    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    const ms = Math.floor((seconds - Math.floor(seconds)) * 100);

    const mStr = m.toString().padStart(2, '0');
    const sStr = s.toString().padStart(2, '0');
    const msStr = ms.toString().padStart(2, '0');

    return `[${mStr}:${sStr}.${msStr}]`;
};

/**
 * Parses a full LRC file content into LyricLine array
 */
export const parseLrcFile = (lrcContent: string): LyricLine[] => {
    // Remove markdown code blocks if AI added them
    const cleanContent = lrcContent.replace(/```lrc/g, '').replace(/```/g, '').trim();
    const lines = cleanContent.split('\n');
    const lyricLines: LyricLine[] = [];
    const timeRegex = /\[(\d{1,2}):(\d{1,2}(?:\.\d{1,3})?)\]/;

    lines.forEach((line, index) => {
        const trimmed = line.trim();
        if (!trimmed) return;

        // Skip metadata tags like [ti:Title]
        if (trimmed.startsWith('[') && trimmed.includes(':') && !/\d/.test(trimmed.split(':')[0])) {
            return;
        }

        const match = trimmed.match(timeRegex);
        let time: number | null = null;
        let text = trimmed;

        if (match) {
            const minutes = parseFloat(match[1]);
            const seconds = parseFloat(match[2]);
            time = minutes * 60 + seconds;
            // Remove timestamp from text
            text = trimmed.replace(timeRegex, '').trim();
        } else {
            // Line without timestamp
            text = trimmed;
        }

        if (text) {
            lyricLines.push({
                id: `line-parsed-${index}-${Date.now()}`,
                text,
                time
            });
        }
    });

    return lyricLines;
};

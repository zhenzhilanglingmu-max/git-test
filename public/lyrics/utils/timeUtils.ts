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
 * Formats seconds into mm:ss display format
 */
export const formatDisplayTime = (seconds: number): string => {
  if (isNaN(seconds) || seconds < 0) return "00:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

/**
 * Parses a time string (e.g. "01:23.45", "[01:23.45]", "83.45") into seconds
 */
export const parseTimeString = (timeStr: string): number | null => {
  // Remove brackets if present
  const cleanStr = timeStr.replace(/[\[\]]/g, '').trim();
  
  if (!cleanStr || cleanStr === '--:--.--') return null;

  // Try parsing MM:SS.xx or MM:SS
  const parts = cleanStr.split(':');
  
  if (parts.length === 2) {
    const minutes = parseFloat(parts[0]);
    const seconds = parseFloat(parts[1]);
    if (!isNaN(minutes) && !isNaN(seconds)) {
      return minutes * 60 + seconds;
    }
  } else if (parts.length === 1) {
    // Try parsing raw seconds
    const seconds = parseFloat(parts[0]);
    if (!isNaN(seconds)) {
      return seconds;
    }
  }

  return null;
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

/**
 * Generate the final LRC file content
 */
export const generateLrcFileContent = (lyrics: { time: number | null, text: string }[], metadata?: { title?: string, artist?: string }): string => {
  let content = "";
  if (metadata?.title) content += `[ti:${metadata.title}]\n`;
  if (metadata?.artist) content += `[ar:${metadata.artist}]\n`;
  
  // Basic offset
  content += `[offset:0]\n`;

  lyrics.forEach(line => {
    if (line.time !== null) {
      // LRC standard usually requires 2 decimal places for centiseconds
      const tag = formatLrcTime(line.time);
      content += `${tag}${line.text}\n`;
    }
  });

  return content;
};
export interface LyricLine {
    id: string;
    text: string;
    time: number | null; // Seconds, null if not synced yet
}

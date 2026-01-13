export interface LyricLine {
  id: string;
  text: string;
  time: number | null; // Seconds, null if not synced yet
}

export enum AppMode {
  UPLOAD = 'UPLOAD',
  EDIT_TEXT = 'EDIT_TEXT',
  SYNC = 'SYNC'
}

export interface AudioMetadata {
  name: string;
  duration: number;
  url: string;
  type: string;
}

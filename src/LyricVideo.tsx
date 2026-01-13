import React, { useEffect, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig, Video } from 'remotion';
import { parseLrcFile } from './utils/timeUtils';
import { LyricLine } from './types';

import './style.css'; // We will create this

export const LyricVideo: React.FC = () => {
    const [handle] = useState(() => delayRender());
    const [lyrics, setLyrics] = useState<LyricLine[]>([]);
    const { fps } = useVideoConfig();
    const frame = useCurrentFrame();
    const currentTime = frame / fps;

    useEffect(() => {
        fetch(staticFile('lyrics.lrc'))
            .then((res) => res.text())
            .then((text) => {
                const parsed = parseLrcFile(text);

                // Auto-timing logic
                // We should ideally get this from video metadata or props, but for now we distribute evenly
                // if timestamps are missing.

                const linesWithTime = parsed.map((line, index) => {
                    if (line.time !== null) return line;

                    // Distribute evenly across the video duration
                    // Assuming the video is roughly 30s or we use the composition duration
                    // Let's use a safe default or try to get it from config if possible, 
                    // but useVideoConfig is available here.

                    // Note: We can't easily get video duration dynamically here without metadata, 
                    // so we'll use a fixed duration or the composition duration.
                    // The composition is 900 frames @ 30fps = 30s.
                    const totalDuration = 30;
                    const timePerLine = totalDuration / parsed.length;
                    return {
                        ...line,
                        time: index * timePerLine
                    };
                });

                setLyrics(linesWithTime);
                continueRender(handle);
            })
            .catch((err) => {
                console.error('Error loading lyrics:', err);
                continueRender(handle);
            });
    }, [handle]);

    // Find the current lyric
    const currentLyricIndex = lyrics.findIndex((line, index) => {
        const nextLine = lyrics[index + 1];
        if (line.time === null) return false; // Should not happen after auto-timing

        if (line.time <= currentTime) {
            if (!nextLine || nextLine.time === null || nextLine.time > currentTime) {
                return true;
            }
        }
        return false;
    });

    const currentLyric = lyrics[currentLyricIndex];

    return (
        <AbsoluteFill style={{ backgroundColor: 'black' }}>
            <Video src={staticFile('video.mp4')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />

            <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', pointerEvents: 'none' }}>
                {currentLyric && (
                    <div className="lyric-text">
                        {currentLyric.text}
                    </div>
                )}
            </AbsoluteFill>
        </AbsoluteFill>
    );
};

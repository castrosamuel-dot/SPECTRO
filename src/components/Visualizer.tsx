import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { AudioEngine } from '../lib/AudioEngine';
import { getNoteFromFrequency } from '../lib/musicUtils';

interface VisualizerProps {
    audioEngine: AudioEngine;
    mode: 'spectrum' | 'waterfall' | 'oscilloscope' | 'xy';
    scale: 'linear' | 'log';
    colorScheme: 'magma' | 'neon' | 'matrix' | 'grayscale' | 'infrared' | 'ultraviolet' | 'plasma' | 'xray';
    showMusicalGrid: boolean;
    bassAttenuation: boolean;
}

// Pre-computed color lookup tables for each scheme (256 values)
const COLOR_LUT_SIZE = 256;

const buildColorLUT = (scheme: string): string[] => {
    const lut: string[] = new Array(COLOR_LUT_SIZE);
    for (let i = 0; i < COLOR_LUT_SIZE; i++) {
        const value = i / 255;
        lut[i] = computeColor(value, scheme);
    }
    return lut;
};

const computeColor = (value: number, scheme: string): string => {
    if (scheme === 'magma') {
        const r = Math.min(255, value * 255 * 2) | 0;
        const g = Math.min(255, value * 255) | 0;
        const b = Math.min(255, value * 255 * 0.5) | 0;
        return `rgb(${r},${g},${b})`;
    } else if (scheme === 'neon') {
        return `hsl(${(value * 300) | 0},100%,50%)`;
    } else if (scheme === 'matrix') {
        return `hsl(120,100%,${(value * 50) | 0}%)`;
    } else if (scheme === 'infrared') {
        return `hsl(${(value * 60) | 0},100%,${(value * 50) | 0}%)`;
    } else if (scheme === 'ultraviolet') {
        return `hsl(${(270 + value * 60) | 0},100%,${(value * 60) | 0}%)`;
    } else if (scheme === 'plasma') {
        return `hsl(${(value * 360) | 0},100%,50%)`;
    } else if (scheme === 'xray') {
        return `hsl(220,100%,${(20 + value * 80) | 0}%)`;
    }
    // Grayscale
    const v = (value * 255) | 0;
    return `rgb(${v},${v},${v})`;
};

// Traktor removed
// Pre-build all color LUTs at module load
const COLOR_LUTS: Record<string, string[]> = {
    magma: buildColorLUT('magma'),
    neon: buildColorLUT('neon'),
    matrix: buildColorLUT('matrix'),
    grayscale: buildColorLUT('grayscale'),
    infrared: buildColorLUT('infrared'),
    ultraviolet: buildColorLUT('ultraviolet'),
    plasma: buildColorLUT('plasma'),
    xray: buildColorLUT('xray'),
};

const Visualizer: React.FC<VisualizerProps> = ({ audioEngine, mode, scale, colorScheme, showMusicalGrid, bassAttenuation }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const offscreenCanvasRef = useRef<OffscreenCanvas | null>(null);
    const gridCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const [hoverInfo, setHoverInfo] = useState<{ freq: number, note: string } | null>(null);

    // View range state
    const [viewRange, setViewRange] = useState({ min: 20, max: 22050 });

    // Marker state
    const [marker, setMarker] = useState<{ freq: number, x: number } | null>(null);

    // Memoized frequency conversion functions
    const xToFreq = useCallback((x: number, width: number) => {
        const { min, max } = viewRange;
        return min * Math.pow(max / min, x / width);
    }, [viewRange]);

    const freqToX = useCallback((freq: number, width: number) => {
        const { min, max } = viewRange;
        if (freq < min) return -100;
        return width * (Math.log(freq / min) / Math.log(max / min));
    }, [viewRange]);

    // Get color from LUT (fast path)
    const getColorFast = useCallback((value: number, scheme: string): string => {
        const idx = Math.min(255, Math.max(0, (value * 255) | 0));
        return COLOR_LUTS[scheme]?.[idx] ?? COLOR_LUTS.grayscale[idx];
    }, []);

    // Pre-compute bass attenuation factors
    const bassAttenuationFactors = useMemo(() => {
        const factors = new Float32Array(15);
        for (let i = 0; i < 15; i++) {
            factors[i] = 0.2 + (i / 15) * 0.8;
        }
        return factors;
    }, []);

    // Initialize offscreen canvas for waterfall
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        // Create offscreen canvas for waterfall double-buffering
        if (typeof OffscreenCanvas !== 'undefined') {
            offscreenCanvasRef.current = new OffscreenCanvas(canvas.width, canvas.height);
        }

        // Create grid cache canvas
        gridCanvasRef.current = document.createElement('canvas');
        gridCanvasRef.current.width = canvas.width;
        gridCanvasRef.current.height = canvas.height;
    }, []);

    // Redraw grid cache when viewRange changes
    useEffect(() => {
        const gridCanvas = gridCanvasRef.current;
        if (!gridCanvas) return;

        const ctx = gridCanvas.getContext('2d', { alpha: true });
        if (!ctx) return;

        const width = gridCanvas.width;
        const height = gridCanvas.height;

        ctx.clearRect(0, 0, width, height);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 1;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.font = '10px sans-serif';

        const frequencies = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];

        for (const freq of frequencies) {
            const x = freqToX(freq, width);
            if (x >= 0 && x <= width) {
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, height);
                ctx.stroke();

                const label = freq >= 1000 ? `${freq / 1000}k` : `${freq}`;
                ctx.fillText(label, x + 2, height - 10);
            }
        }
    }, [viewRange, freqToX]);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        // Use alpha: false for opaque canvas (better performance)
        const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
        if (!ctx) return;

        let animationId: number;
        let lastFrameTime = 0;
        const targetFPS = 60;
        const frameInterval = 1000 / targetFPS;

        // Reusable ImageData for waterfall (avoid allocations)
        let waterfallImageData: ImageData | null = null;

        const drawSpectrumLog = (data: Uint8Array, width: number, height: number, sampleRate: number) => {
            const dataLen = data.length;
            const binToFreq = sampleRate / (dataLen * 2);

            for (let x = 0; x < width; x++) {
                const fStart = xToFreq(x, width);
                const fEnd = xToFreq(x + 1, width);

                const binStart = Math.max(0, Math.min((fStart / binToFreq) | 0, dataLen - 1));
                const binEnd = Math.max(0, Math.min(Math.ceil(fEnd / binToFreq), dataLen));

                let value = 0;
                let count = 0;

                for (let b = binStart; b < binEnd; b++) {
                    let v = data[b];
                    if (bassAttenuation && b < 15) {
                        v = (v * bassAttenuationFactors[b]) | 0;
                    }
                    if (v > value) value = v;
                    count++;
                }

                if (count === 0 && binStart < dataLen) {
                    let v = data[binStart];
                    if (bassAttenuation && binStart < 15) {
                        v = (v * bassAttenuationFactors[binStart]) | 0;
                    }
                    value = v;
                }

                const barHeight = (value / 255) * height;
                ctx.fillStyle = getColorFast(value / 255, colorScheme);
                ctx.fillRect(x, height - barHeight, 1, barHeight);
            }
        };

        const drawOscilloscope = (data: Uint8Array, width: number, height: number) => {
            ctx.lineWidth = 2;
            ctx.strokeStyle = getColorFast(1, colorScheme);
            ctx.beginPath();

            const dataLen = data.length;
            const sliceWidth = width / dataLen;
            let x = 0;

            for (let i = 0; i < dataLen; i++) {
                const v = data[i] / 128.0;
                const y = v * height / 2;

                if (i === 0) {
                    ctx.moveTo(x, y);
                } else {
                    ctx.lineTo(x, y);
                }
                x += sliceWidth;
            }

            ctx.lineTo(width, height / 2);
            ctx.stroke();
        };

        const drawXYOscilloscope = (width: number, height: number) => {
            const dataL = audioEngine.getLeftTimeDomainData();
            const dataR = audioEngine.getRightTimeDomainData();
            
            const len = dataL.length;
            if (len === 0) return;

            // Fade effect
            ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
            ctx.fillRect(0, 0, width, height);

            ctx.lineWidth = 1;
            ctx.strokeStyle = getColorFast(1, colorScheme);
            ctx.beginPath();

            // Center of screen
            const cx = width / 2;
            const cy = height / 2;
            
            // Scaling factor (adjust based on amplitude)
            const scale = Math.min(width, height) / 2;

            for (let i = 0; i < len; i++) {
                // Normalize 0..255 to -1..1
                const vL = (dataL[i] - 128) / 128;
                const vR = (dataR[i] - 128) / 128;

                // X/Y plot
                // To rotate 45 degrees for better "stereo field" visualization:
                // x' = (x + y) * 0.707
                // y' = (y - x) * 0.707
                // But standard X/Y is usually L on X (or -X) and R on Y.
                // Let's do L = -X, R = Y (Goniometer style often rotates 45 deg)
                
                // Simple X/Y:
                // const x = cx + vL * scale;
                // const y = cy - vR * scale; // Invert Y because canvas Y is down

                // 45-degree rotated (Goniometer style - vertical is center/mono)
                // Mono (L=R) should be vertical line
                // Side (L=-R) should be horizontal line
                
                const x = cx + ((vL - vR) * scale); // Side difference on X
                const y = cy - ((vL + vR) * scale); // Mid sum on Y

                if (i === 0) {
                    ctx.moveTo(x, y);
                } else {
                    ctx.lineTo(x, y);
                }
            }
            ctx.stroke();
        };

        const drawWaterfallFast = (data: Uint8Array, width: number, height: number, sampleRate: number) => {
            // Use offscreen canvas for efficient scrolling
            const offscreen = offscreenCanvasRef.current;

            if (offscreen) {
                const offCtx = offscreen.getContext('2d');
                if (offCtx) {
                    // Copy current canvas to offscreen
                    offCtx.drawImage(canvas, 0, 0);
                    // Clear main canvas
                    ctx.fillStyle = '#000';
                    ctx.fillRect(0, 0, width, height);
                    // Draw offscreen shifted down by 1 pixel
                    ctx.drawImage(offscreen, 0, 1);
                }
            } else {
                // Fallback: use getImageData/putImageData (still faster than creating canvas each frame)
                if (!waterfallImageData || waterfallImageData.width !== width) {
                    waterfallImageData = ctx.getImageData(0, 0, width, height);
                } else {
                    waterfallImageData = ctx.getImageData(0, 0, width, height - 1);
                    ctx.putImageData(waterfallImageData, 0, 1);
                }
            }

            // Draw new line at top
            const dataLen = data.length;
            const binToFreq = sampleRate / (dataLen * 2);

            for (let x = 0; x < width; x++) {
                const fStart = xToFreq(x, width);
                const fEnd = xToFreq(x + 1, width);

                const binStart = Math.max(0, Math.min((fStart / binToFreq) | 0, dataLen - 1));
                const binEnd = Math.max(0, Math.min(Math.ceil(fEnd / binToFreq), dataLen));

                let value = 0;
                let count = 0;

                for (let b = binStart; b < binEnd; b++) {
                    let v = data[b];
                    if (bassAttenuation && b < 15) {
                        v = (v * bassAttenuationFactors[b]) | 0;
                    }
                    if (v > value) value = v;
                    count++;
                }

                if (count === 0 && binStart < dataLen) {
                    let v = data[binStart];
                    if (bassAttenuation && binStart < 15) {
                        v = (v * bassAttenuationFactors[binStart]) | 0;
                    }
                    value = v;
                }

                ctx.fillStyle = getColorFast(value / 255, colorScheme);
                ctx.fillRect(x, 0, 1, 1);
            }
        };

        const drawMarker = (width: number, height: number) => {
            if (!marker) return;
            const x = freqToX(marker.freq, width);

            if (x >= 0 && x <= width) {
                ctx.strokeStyle = 'rgba(255, 0, 0, 0.8)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, height);
                ctx.stroke();

                ctx.fillStyle = 'rgba(255, 0, 0, 1)';
                const noteInfo = getNoteFromFrequency(marker.freq);
                ctx.fillText(`${marker.freq.toFixed(1)}Hz (${noteInfo.note}${noteInfo.octave})`, x + 5, 20);
            }
        };

        const render = (currentTime: number) => {
            animationId = requestAnimationFrame(render);

            // Frame rate limiting
            const elapsed = currentTime - lastFrameTime;
            if (elapsed < frameInterval) return;
            lastFrameTime = currentTime - (elapsed % frameInterval);

            const width = canvas.width;
            const height = canvas.height;

            // Clear (except waterfall and xy which handle their own clearing/fading)
            if (mode !== 'waterfall' && mode !== 'xy') {
                ctx.fillStyle = '#000';
                ctx.fillRect(0, 0, width, height);
            }

            // Get data
            const freqData = audioEngine.getFrequencyData();
            const timeData = audioEngine.getTimeDomainData();
            const sampleRate = audioEngine.getSampleRate();

            if (mode === 'spectrum') {
                drawSpectrumLog(freqData, width, height, sampleRate);
            } else if (mode === 'oscilloscope') {
                drawOscilloscope(timeData, width, height);
            } else if (mode === 'waterfall') {
                drawWaterfallFast(freqData, width, height, sampleRate);
            } else if (mode === 'xy') {
                drawXYOscilloscope(width, height);
            }

            // Draw cached grid (blit from grid canvas)
            if (showMusicalGrid && mode !== 'waterfall' && mode !== 'xy' && gridCanvasRef.current) {
                ctx.drawImage(gridCanvasRef.current, 0, 0);
            }

            // Draw marker
            if (marker && mode !== 'oscilloscope' && mode !== 'xy') {
                drawMarker(width, height);
            }
        };

        animationId = requestAnimationFrame(render);

        return () => cancelAnimationFrame(animationId);
    }, [audioEngine, mode, scale, colorScheme, showMusicalGrid, bassAttenuation, viewRange, marker, xToFreq, freqToX, getColorFast, bassAttenuationFactors]);

    const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();

        const scaleX = canvas.width / rect.width;
        const x = (e.clientX - rect.left) * scaleX;
        const width = canvas.width;

        const frequency = xToFreq(x, width);
        const noteInfo = getNoteFromFrequency(frequency);

        setHoverInfo({ freq: frequency, note: `${noteInfo.note}${noteInfo.octave}` });
    }, [xToFreq]);

    const handleMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
        if (e.button === 0) {
            const canvas = canvasRef.current;
            if (!canvas) return;
            const rect = canvas.getBoundingClientRect();

            const scaleX = canvas.width / rect.width;
            const x = (e.clientX - rect.left) * scaleX;
            const width = canvas.width;

            const frequency = xToFreq(x, width);
            setMarker({ freq: frequency, x: x });
        }
    }, [xToFreq]);

    const handleContextMenu = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
        e.preventDefault();
        setMarker(null);
    }, []);

    const handleDoubleClick = useCallback(() => {
        setMarker(null);
    }, []);

    const handleWheel = useCallback((e: React.WheelEvent<HTMLCanvasElement>) => {
        if (mode === 'oscilloscope') return;

        const canvas = canvasRef.current;
        if (!canvas) return;
        const width = canvas.width;

        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const x = (e.clientX - rect.left) * scaleX;
        const mouseFreq = xToFreq(x, width);

        const zoomFactor = e.deltaY < 0 ? 0.9 : 1.1;

        const L_min = Math.log(viewRange.min);
        const L_max = Math.log(viewRange.max);
        const L_mouse = Math.log(mouseFreq);

        const ratio = (L_mouse - L_min) / (L_max - L_min);

        const L_span = L_max - L_min;
        const new_L_span = L_span * zoomFactor;

        const new_L_min = L_mouse - ratio * new_L_span;
        const new_L_max = new_L_min + new_L_span;

        let newMin = Math.exp(new_L_min);
        let newMax = Math.exp(new_L_max);

        // Clamping
        if (newMin < 20) newMin = 20;
        if (newMax > 24000) newMax = 24000;
        if (newMax <= newMin) newMax = newMin + 100;

        setViewRange({ min: newMin, max: newMax });
    }, [mode, viewRange, xToFreq]);

    const handleMouseLeave = useCallback(() => {
        setHoverInfo(null);
    }, []);

    return (
        <div className="relative w-full h-full bg-black rounded-lg overflow-hidden border border-gray-800">
            <canvas
                ref={canvasRef}
                width={1024}
                height={512}
                className="w-full h-full cursor-crosshair"
                onMouseMove={handleMouseMove}
                onMouseLeave={handleMouseLeave}
                onMouseDown={handleMouseDown}
                onContextMenu={handleContextMenu}
                onDoubleClick={handleDoubleClick}
                onWheel={handleWheel}
            />
            {hoverInfo && (
                <div className="absolute top-2 right-2 bg-black/80 text-white p-2 text-xs rounded border border-gray-700 pointer-events-none">
                    <span className="font-bold text-yellow-400">{hoverInfo.note}</span>
                    <span className="ml-2 text-gray-300">{hoverInfo.freq.toFixed(1)} Hz</span>
                </div>
            )}
        </div>
    );
};

export default React.memo(Visualizer);

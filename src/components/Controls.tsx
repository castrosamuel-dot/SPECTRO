import React, { useRef, useCallback } from 'react';
import { Play, Pause, Mic, FileAudio, Activity, Waves, AlignJustify, Target } from 'lucide-react';

interface ControlsProps {
    onPlay: () => void;
    onPause: () => void;
    onMic: () => void;
    onFile: (file: File) => void;
    currentMode: string;
    setMode: (mode: 'spectrum' | 'waterfall' | 'oscilloscope' | 'xy') => void;
    colorScheme: string;
    setColorScheme: (scheme: 'magma' | 'neon' | 'matrix' | 'grayscale' | 'infrared' | 'ultraviolet' | 'plasma' | 'xray') => void;
    bassAttenuation: boolean;
    setBassAttenuation: (v: boolean) => void;
}

const Controls: React.FC<ControlsProps> = ({
    onPlay, onPause, onMic, onFile,
    currentMode, setMode,
    colorScheme, setColorScheme,
    bassAttenuation, setBassAttenuation
}) => {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileClick = useCallback(() => {
        fileInputRef.current?.click();
    }, []);

    const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            onFile(e.target.files[0]);
            // Reset input to allow selecting the same file again
            e.target.value = '';
        }
    }, [onFile]);

    const handleModeSpectrum = useCallback(() => setMode('spectrum'), [setMode]);
    const handleModeOscilloscope = useCallback(() => setMode('oscilloscope'), [setMode]);
    const handleModeWaterfall = useCallback(() => setMode('waterfall'), [setMode]);
    const handleModeXY = useCallback(() => setMode('xy'), [setMode]);

    const handleBassToggle = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        setBassAttenuation(e.target.checked);
    }, [setBassAttenuation]);

    const handleColorChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
        setColorScheme(e.target.value as 'magma' | 'neon' | 'matrix' | 'grayscale' | 'infrared' | 'ultraviolet' | 'plasma' | 'xray');
    }, [setColorScheme]);

    return (
        <div className="flex flex-col gap-4 p-4 bg-zinc-900 border-r border-zinc-800 w-64 h-full">
            <h1 className="text-xl font-bold text-white mb-4">SPECTRO</h1>

            <div className="flex gap-2">
                <button onClick={onPlay} className="p-2 bg-green-600 rounded hover:bg-green-700 transition-colors">
                    <Play size={20} />
                </button>
                <button onClick={onPause} className="p-2 bg-yellow-600 rounded hover:bg-yellow-700 transition-colors">
                    <Pause size={20} />
                </button>
            </div>

            <div className="flex flex-col gap-2">
                <h2 className="text-sm text-zinc-400 font-semibold uppercase">Source</h2>
                <button onClick={onMic} className="flex items-center gap-2 p-2 bg-zinc-800 rounded hover:bg-zinc-700 text-sm transition-colors">
                    <Mic size={16} /> Microphone
                </button>
                <button onClick={handleFileClick} className="flex items-center gap-2 p-2 bg-zinc-800 rounded hover:bg-zinc-700 text-sm transition-colors">
                    <FileAudio size={16} /> Load File
                </button>
                <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept="audio/*"
                    onChange={handleFileChange}
                />
            </div>

            <div className="flex flex-col gap-2">
                <h2 className="text-sm text-zinc-400 font-semibold uppercase">Mode</h2>
                <button
                    onClick={handleModeSpectrum}
                    className={`flex items-center gap-2 p-2 rounded text-sm transition-colors ${currentMode === 'spectrum' ? 'bg-blue-600' : 'bg-zinc-800 hover:bg-zinc-700'}`}
                >
                    <Activity size={16} /> Spectrum
                </button>
                <button
                    onClick={handleModeOscilloscope}
                    className={`flex items-center gap-2 p-2 rounded text-sm transition-colors ${currentMode === 'oscilloscope' ? 'bg-blue-600' : 'bg-zinc-800 hover:bg-zinc-700'}`}
                >
                    <Waves size={16} /> Oscilloscope
                </button>
                <button
                    onClick={handleModeWaterfall}
                    className={`flex items-center gap-2 p-2 rounded text-sm transition-colors ${currentMode === 'waterfall' ? 'bg-blue-600' : 'bg-zinc-800 hover:bg-zinc-700'}`}
                >
                    <AlignJustify size={16} /> Waterfall
                </button>
                <button
                    onClick={handleModeXY}
                    className={`flex items-center gap-2 p-2 rounded text-sm transition-colors ${currentMode === 'xy' ? 'bg-blue-600' : 'bg-zinc-800 hover:bg-zinc-700'}`}
                >
                    <Target size={16} /> Stereo X/Y
                </button>
            </div>

            <div className="flex flex-col gap-2">
                <h2 className="text-sm text-zinc-400 font-semibold uppercase">Settings</h2>
                <label className="flex items-center gap-2 p-2 bg-zinc-800 rounded hover:bg-zinc-700 text-sm cursor-pointer transition-colors">
                    <input
                        type="checkbox"
                        checked={bassAttenuation}
                        onChange={handleBassToggle}
                        className="rounded bg-zinc-700 border-zinc-600 text-blue-600 focus:ring-blue-500"
                    />
                    Low Cut Filter
                </label>
            </div>

            <div className="flex flex-col gap-2">
                <h2 className="text-sm text-zinc-400 font-semibold uppercase">Theme</h2>
                <select
                    value={colorScheme}
                    onChange={handleColorChange}
                    className="p-2 bg-zinc-800 rounded text-sm border border-zinc-700 text-white"
                >
                    <option value="magma">Magma</option>
                    <option value="neon">Neon</option>
                    <option value="matrix">Matrix</option>
                    <option value="infrared">Infrared</option>
                    <option value="ultraviolet">Ultraviolet</option>
                    <option value="plasma">Plasma</option>
                    <option value="xray">X-Ray</option>
                    <option value="grayscale">Grayscale</option>
                </select>
            </div>
        </div>
    );
};

export default React.memo(Controls);

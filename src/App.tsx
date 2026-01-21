import { useState, useEffect, useCallback, useMemo } from 'react';
import { AudioEngine } from './lib/AudioEngine';
import type { AudioDevice } from './lib/AudioEngine';
import Visualizer from './components/Visualizer';
import Controls from './components/Controls';
import DeviceSelector from './components/DeviceSelector';

function App() {
    const [mode, setMode] = useState<'spectrum' | 'waterfall' | 'oscilloscope' | 'xy'>('spectrum');
    const [colorScheme, setColorScheme] = useState<'magma' | 'neon' | 'matrix' | 'grayscale' | 'infrared' | 'ultraviolet' | 'plasma' | 'xray'>('matrix');
    const [bassAttenuation, setBassAttenuation] = useState<boolean>(false);
    
    // Device selection state
    const [isDeviceModalOpen, setIsDeviceModalOpen] = useState(false);
    const [audioDevices, setAudioDevices] = useState<AudioDevice[]>([]);

    // Memoize AudioEngine to prevent recreation on re-renders
    const audioEngine = useMemo(() => new AudioEngine(), []);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            audioEngine.dispose();
        };
    }, [audioEngine]);

    // Memoized callbacks for Controls
    const handlePlay = useCallback(async () => {
        audioEngine.play();
    }, [audioEngine]);

    const handlePause = useCallback(() => {
        audioEngine.pause();
    }, [audioEngine]);

    const handleMicClick = useCallback(async () => {
        try {
            // Get devices and show modal
            const devices = await audioEngine.getAudioDevices();
            setAudioDevices(devices);
            setIsDeviceModalOpen(true);
        } catch (err) {
            console.error('Failed to get audio devices:', err);
            // Fallback to default if enumeration fails
            audioEngine.initMicrophone().catch(e => console.error('Fallback init failed:', e));
        }
    }, [audioEngine]);

    const handleDeviceSelect = useCallback((deviceId: string) => {
        audioEngine.initMicrophone(deviceId).then(() => {
            setIsDeviceModalOpen(false);
        }).catch(err => {
            console.error('Failed to init microphone:', err);
        });
    }, [audioEngine]);

    const handleFile = useCallback(async (file: File) => {
        audioEngine.loadFile(file).catch(err => console.error('File load failed:', err));
    }, [audioEngine]);

    return (
        <div className="flex h-screen w-screen bg-black text-white overflow-hidden">
            <Controls
                onPlay={handlePlay}
                onPause={handlePause}
                onMic={handleMicClick}
                onFile={handleFile}
                currentMode={mode}
                setMode={setMode}
                colorScheme={colorScheme}
                setColorScheme={setColorScheme}
                bassAttenuation={bassAttenuation}
                setBassAttenuation={setBassAttenuation}
            />
            <div className="flex-1 p-4 flex flex-col">
                <Visualizer
                    audioEngine={audioEngine}
                    mode={mode}
                    scale="log"
                    colorScheme={colorScheme}
                    showMusicalGrid={true}
                    bassAttenuation={bassAttenuation}
                />
            </div>
            
            <DeviceSelector 
                isOpen={isDeviceModalOpen}
                onClose={() => setIsDeviceModalOpen(false)}
                onSelect={handleDeviceSelect}
                devices={audioDevices}
            />
        </div>
    );
}

export default App;


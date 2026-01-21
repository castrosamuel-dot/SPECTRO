export interface AudioDevice {
    deviceId: string;
    label: string;
    kind: string;
}

export class AudioEngine {
    private audioContext: AudioContext | null = null;
    private analyserL: AnalyserNode | null = null;
    private analyserR: AnalyserNode | null = null;
    private splitter: ChannelSplitterNode | null = null;
    private source: MediaStreamAudioSourceNode | MediaElementAudioSourceNode | null = null;
    private audioElement: HTMLAudioElement | null = null;
    
    // Arrays
    private dataArrayL: Uint8Array;
    private dataArrayR: Uint8Array;
    private timeDataArrayL: Uint8Array;
    private timeDataArrayR: Uint8Array;
    
    private fftSize: number = 2048;
    private currentObjectUrl: string | null = null;
    private currentStream: MediaStream | null = null;
    private initialized: boolean = false;

    constructor() {
        // Pre-allocate typed arrays with default size
        const defaultBinCount = this.fftSize / 2;
        this.dataArrayL = new Uint8Array(defaultBinCount);
        this.dataArrayR = new Uint8Array(defaultBinCount);
        this.timeDataArrayL = new Uint8Array(defaultBinCount);
        this.timeDataArrayR = new Uint8Array(defaultBinCount);
        console.log('[AudioEngine] Created (not yet initialized)');
    }

    private async ensureInitialized(): Promise<void> {
        if (this.initialized && this.audioContext && this.analyserL && this.analyserR) {
            // Resume if suspended
            if (this.audioContext.state === 'suspended') {
                console.log('[AudioEngine] Resuming suspended context...');
                await this.audioContext.resume();
            }
            return;
        }

        console.log('[AudioEngine] Initializing audio context...');

        // Create audio context on user gesture
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        this.audioContext = new AudioContextClass({
            latencyHint: 'interactive',
        });

        // Create splitter
        this.splitter = this.audioContext.createChannelSplitter(2);

        // Create analysers
        this.analyserL = this.audioContext.createAnalyser();
        this.analyserR = this.audioContext.createAnalyser();

        // Configure L
        this.analyserL.fftSize = this.fftSize;
        this.analyserL.smoothingTimeConstant = 0.8;
        this.analyserL.minDecibels = -90;
        this.analyserL.maxDecibels = -10;

        // Configure R
        this.analyserR.fftSize = this.fftSize;
        this.analyserR.smoothingTimeConstant = 0.8;
        this.analyserR.minDecibels = -90;
        this.analyserR.maxDecibels = -10;

        // Connect splitter to analysers
        this.splitter.connect(this.analyserL, 0, 0);
        this.splitter.connect(this.analyserR, 1, 0);

        // Reallocate arrays with actual bin count
        const bufferLength = this.analyserL.frequencyBinCount;
        this.dataArrayL = new Uint8Array(bufferLength);
        this.dataArrayR = new Uint8Array(bufferLength);
        this.timeDataArrayL = new Uint8Array(bufferLength);
        this.timeDataArrayR = new Uint8Array(bufferLength);

        this.initialized = true;
        console.log('[AudioEngine] Initialized with sample rate:', this.audioContext.sampleRate);
    }

    async getAudioDevices(): Promise<AudioDevice[]> {
        try {
            // Request permission first to get device labels
            await navigator.mediaDevices.getUserMedia({ audio: true });

            const devices = await navigator.mediaDevices.enumerateDevices();
            const audioInputs = devices
                .filter(device => device.kind === 'audioinput')
                .map(device => ({
                    deviceId: device.deviceId,
                    label: device.label || `Microphone ${device.deviceId.slice(0, 8)}`,
                    kind: device.kind,
                }));

            console.log('[AudioEngine] Found audio devices:', audioInputs);
            return audioInputs;
        } catch (err) {
            console.error('[AudioEngine] Error enumerating devices:', err);
            throw err;
        }
    }

    async initMicrophone(deviceId?: string): Promise<void> {
        console.log('[AudioEngine] Initializing microphone...', deviceId ? `Device: ${deviceId}` : 'Default device');

        await this.ensureInitialized();

        if (!this.audioContext || !this.analyserL) {
            throw new Error('Audio context not initialized');
        }

        try {
            // Build constraints
            const audioConstraints: MediaTrackConstraints = {
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false,
                channelCount: 2 // Request stereo
            };

            if (deviceId) {
                audioConstraints.deviceId = { exact: deviceId };
            }

            const stream = await navigator.mediaDevices.getUserMedia({
                audio: audioConstraints,
                video: false
            });

            console.log('[AudioEngine] Microphone access granted');

            // Clean up previous source
            this.disconnectSource();
            this.cleanupAudioElement();

            // Store stream reference for cleanup
            this.currentStream = stream;

            // Create and connect source
            this.source = this.audioContext.createMediaStreamSource(stream);
            // Connect source to splitter
            if (this.splitter) {
                this.source.connect(this.splitter);
            }

            // Make sure analysers are NOT connected to destination (no feedback)
            try {
                this.analyserL?.disconnect(this.audioContext.destination);
                this.analyserR?.disconnect(this.audioContext.destination);
            } catch {
                // Already disconnected - that's fine
            }

            console.log('[AudioEngine] Microphone connected successfully');
            console.log('[AudioEngine] Context state:', this.audioContext.state);
        } catch (err) {
            console.error('[AudioEngine] Error accessing microphone:', err);
            throw err;
        }
    }

    async loadFile(file: File): Promise<void> {
        console.log('[AudioEngine] Loading file:', file.name);

        await this.ensureInitialized();

        if (!this.audioContext || !this.splitter) {
            throw new Error('Audio context not initialized');
        }

        // Clean up previous resources
        this.disconnectSource();
        this.cleanupAudioElement();

        // Create object URL
        this.currentObjectUrl = URL.createObjectURL(file);
        console.log('[AudioEngine] Created object URL');

        // Create audio element
        this.audioElement = new Audio();
        this.audioElement.loop = true;
        this.audioElement.preload = 'auto';
        this.audioElement.crossOrigin = 'anonymous';

        // Set up event listeners BEFORE setting src
        const loadPromise = new Promise<void>((resolve, reject) => {
            if (!this.audioElement) {
                reject(new Error('No audio element'));
                return;
            }

            const onCanPlay = () => {
                console.log('[AudioEngine] Audio ready to play');
                resolve();
            };

            const onError = (e: Event) => {
                console.error('[AudioEngine] Audio load error:', e);
                reject(new Error('Failed to load audio file'));
            };

            this.audioElement.addEventListener('canplaythrough', onCanPlay, { once: true });
            this.audioElement.addEventListener('error', onError, { once: true });
            
            this.audioElement.load();
        });

        // Set source
        this.audioElement.src = this.currentObjectUrl;

        // Wait for ready
        await loadPromise;

        // Create source and connect
        this.source = this.audioContext.createMediaElementSource(this.audioElement);
        this.source.connect(this.splitter);
        // Also connect to destination for playback
        this.source.connect(this.audioContext.destination);

        console.log('[AudioEngine] Starting playback...');
        await this.audioElement.play();
        console.log('[AudioEngine] Playback started');
    }

    private disconnectSource(): void {
        if (this.source) {
            try {
                this.source.disconnect();
            } catch {
                // Ignore
            }
            this.source = null;
        }

        if (this.currentStream) {
            this.currentStream.getTracks().forEach(track => {
                track.stop();
                console.log('[AudioEngine] Stopped track:', track.label);
            });
            this.currentStream = null;
        }
    }

    private cleanupAudioElement(): void {
        if (this.audioElement) {
            this.audioElement.pause();
            this.audioElement.src = '';
            this.audioElement.load();
            this.audioElement = null;
        }

        if (this.currentObjectUrl) {
            URL.revokeObjectURL(this.currentObjectUrl);
            this.currentObjectUrl = null;
        }
    }

    // Default mono getter (returns L channel or average)
    getFrequencyData(): Uint8Array {
        if (this.analyserL) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            this.analyserL.getByteFrequencyData(this.dataArrayL as any);
        }
        return this.dataArrayL;
    }

    getRightFrequencyData(): Uint8Array {
        if (this.analyserR) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            this.analyserR.getByteFrequencyData(this.dataArrayR as any);
        }
        return this.dataArrayR;
    }

    getTimeDomainData(): Uint8Array {
        if (this.analyserL) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            this.analyserL.getByteTimeDomainData(this.timeDataArrayL as any);
        }
        return this.timeDataArrayL;
    }
    
    // Stereo getters
    getLeftTimeDomainData(): Uint8Array {
        if (this.analyserL) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            this.analyserL.getByteTimeDomainData(this.timeDataArrayL as any);
        }
        return this.timeDataArrayL;
    }

    getRightTimeDomainData(): Uint8Array {
        if (this.analyserR) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            this.analyserR.getByteTimeDomainData(this.timeDataArrayR as any);
        }
        return this.timeDataArrayR;
    }

    getSampleRate(): number {
        return this.audioContext?.sampleRate ?? 44100;
    }

    getState(): string {
        return this.audioContext?.state ?? 'closed';
    }

    isInitialized(): boolean {
        return this.initialized;
    }

    async play(): Promise<void> {
        if (this.audioContext?.state === 'suspended') {
            await this.audioContext.resume();
        }
        if (this.audioElement) {
            await this.audioElement.play();
        }
    }

    pause(): void {
        this.audioElement?.pause();
    }

    dispose(): void {
        this.disconnectSource();
        this.cleanupAudioElement();

        if (this.audioContext && this.audioContext.state !== 'closed') {
            this.audioContext.close();
        }

        this.audioContext = null;
        this.analyserL = null;
        this.analyserR = null;
        this.splitter = null;
        this.initialized = false;
    }
}
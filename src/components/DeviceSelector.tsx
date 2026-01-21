import React from 'react';
import { X, Mic } from 'lucide-react';
import type { AudioDevice } from '../lib/AudioEngine';

interface DeviceSelectorProps {
    isOpen: boolean;
    onClose: () => void;
    onSelect: (deviceId: string) => void;
    devices: AudioDevice[];
}

const DeviceSelector: React.FC<DeviceSelectorProps> = ({ isOpen, onClose, onSelect, devices }) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
            <div className="bg-zinc-900 border border-zinc-700 rounded-lg max-w-md w-full shadow-2xl">
                <div className="flex items-center justify-between p-4 border-b border-zinc-700">
                    <h2 className="text-white font-bold flex items-center gap-2">
                        <Mic size={20} className="text-blue-500" />
                        Select Audio Input
                    </h2>
                    <button onClick={onClose} className="text-zinc-400 hover:text-white transition-colors">
                        <X size={20} />
                    </button>
                </div>
                
                <div className="p-4 flex flex-col gap-2 max-h-[60vh] overflow-y-auto">
                    {devices.length === 0 ? (
                        <div className="text-center py-8 text-zinc-500">
                            No input devices found. <br/>
                            Please check your microphone permissions.
                        </div>
                    ) : (
                        devices.map((device) => (
                            <button
                                key={device.deviceId}
                                onClick={() => onSelect(device.deviceId)}
                                className="text-left p-3 rounded bg-zinc-800 hover:bg-zinc-700 text-white transition-colors border border-transparent hover:border-zinc-600 flex flex-col"
                            >
                                <span className="font-medium">{device.label}</span>
                                <span className="text-xs text-zinc-500 mt-1 truncate">{device.deviceId}</span>
                            </button>
                        ))
                    )}
                </div>

                <div className="p-4 border-t border-zinc-700 flex justify-end">
                    <button 
                        onClick={onClose}
                        className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded transition-colors text-sm"
                    >
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    );
};

export default DeviceSelector;

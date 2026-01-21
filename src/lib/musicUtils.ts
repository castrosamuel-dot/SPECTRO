export const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export function getNoteFromFrequency(frequency: number): { note: string, octave: number, cents: number } {
    const noteNum = 12 * (Math.log(frequency / 440) / Math.log(2));
    const midiNote = Math.round(noteNum) + 69;
    
    const noteIndex = midiNote % 12;
    const octave = Math.floor(midiNote / 12) - 1;
    const cents = Math.floor((noteNum - Math.round(noteNum)) * 100);

    return {
        note: NOTES[noteIndex] || "?",
        octave,
        cents
    };
}

export function getFrequencyFromNote(note: string, octave: number): number {
    const noteIndex = NOTES.indexOf(note);
    const midiNote = noteIndex + (octave + 1) * 12;
    return 440 * Math.pow(2, (midiNote - 69) / 12);
}

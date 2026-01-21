# SPECTRO

A professional-grade, real-time audio visualization and analysis tool built as a cross-platform desktop application.

## Features

- **Multiple Visualization Modes**: Spectrum Analyzer, Oscilloscope, and Waterfall View
- **Audio Sources**: Microphone input and audio file playback
- **9 Color Schemes**: Magma, Neon, Matrix, Traktor Spectral, Infrared, Ultraviolet, Plasma, X-Ray, Grayscale
- **Interactive Analysis**: Click to set frequency markers with musical note identification
- **Zoom Controls**: Mouse wheel zoom on frequency ranges
- **Musical Grid Overlay**: Logarithmic frequency grid with standard markers (20Hz - 20kHz)
- **Bass Attenuation Filter**: Toggle low-cut filtering for clearer visualization

## Tech Stack

- **Desktop**: Electron 40
- **Frontend**: React 19 + TypeScript
- **Build**: Vite (Rolldown)
- **Styling**: Tailwind CSS
- **Audio**: Web Audio API

## Getting Started

```bash
# Install dependencies
npm install

# Run in development mode
npm run dev

# Build for production
npm run build
```

## Credits & Acknowledgments

### Inspirations

- **Native Instruments Traktor** - The "Traktor Spectral" color scheme is inspired by the spectral display in [Traktor DJ software](https://www.native-instruments.com/en/products/traktor/)

### Standards & References

- **ISO 16:1975** - Standard musical pitch (A4 = 440 Hz) used for frequency-to-note conversion
- **Web Audio API** - [MDN Web Audio API Documentation](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)

### Built With

- [Electron](https://www.electronjs.org/) - Cross-platform desktop framework
- [React](https://react.dev/) - UI framework
- [Vite](https://vite.dev/) - Build tool
- [Tailwind CSS](https://tailwindcss.com/) - Utility-first CSS framework
- [Lucide React](https://lucide.dev/) - Icon library

## License

[Add your license here]

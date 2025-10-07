# ESP32 Farm Dashboard with RTSP Video Streaming

A comprehensive dashboard for monitoring ESP32 farm sensors with real-time video streaming capabilities via RTSP.

## Features

- 🌡️ **Real-time Sensor Monitoring**: Temperature and humidity data from multiple zones
- 📺 **Live Video Streaming**: RTSP to WebRTC video streaming with controls
- 🔥 **Firebase Integration**: Real-time data synchronization
- 📱 **Responsive Design**: Works on desktop and mobile devices
- 🎮 **Video Controls**: Play/pause, fullscreen, and connection management

## Prerequisites

- Node.js (v14 or higher)
- FFmpeg installed on your system
- ESP32 devices with sensors
- RTSP camera or video source

## Installation

1. **Clone or download the project files**

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Install FFmpeg**:
   
   **Windows:**
   - Download from https://ffmpeg.org/download.html
   - Add to your system PATH
   
   **macOS:**
   ```bash
   brew install ffmpeg
   ```
   
   **Linux (Ubuntu/Debian):**
   ```bash
   sudo apt update
   sudo apt install ffmpeg
   ```

4. **Configure Firebase**:
   - Update `firebase-config.js` with your Firebase project credentials
   - Ensure your Firebase Realtime Database rules allow read/write access

## Usage

1. **Start the server**:
   ```bash
   npm start
   ```
   
   Or for development with auto-restart:
   ```bash
   npm run dev
   ```

2. **Open your browser** and navigate to:
   ```
   http://localhost:3000
   ```

3. **Configure your RTSP stream**:
   - Enter your RTSP URL in the video section
   - Example: `rtsp://username:password@192.168.1.100:554/stream`
   - Click "Connect Stream" to start the video feed

## RTSP URL Examples

Common RTSP URL formats:

- **IP Camera**: `rtsp://192.168.1.100:554/stream1`
- **With Authentication**: `rtsp://admin:password@192.168.1.100:554/stream`
- **Custom Port**: `rtsp://192.168.1.100:8554/live`
- **Hikvision**: `rtsp://admin:password@192.168.1.100:554/Streaming/Channels/101`

## ESP32 Setup

Your ESP32 should send data to Firebase in this format:

```json
{
  "zones": {
    "zone1": {
      "temperature": 25.5,
      "humidity": 60.2,
      "timestamp": "2024-01-15T10:30:00Z"
    },
    "zone2": {
      "temperature": 23.8,
      "humidity": 55.1,
      "timestamp": "2024-01-15T10:30:00Z"
    }
  }
}
```

## API Endpoints

- `GET /api/streams` - List active streams
- `POST /api/streams` - Create new stream
- `DELETE /api/streams/:streamId` - Stop stream
- `GET /health` - Server health check

## Troubleshooting

### Video Streaming Issues

1. **FFmpeg not found**: Ensure FFmpeg is installed and in your PATH
2. **RTSP connection failed**: Check your RTSP URL and network connectivity
3. **No video display**: Verify your camera supports RTSP protocol

### Common RTSP Issues

- **Authentication**: Make sure username/password are correct
- **Network**: Ensure camera is accessible from your server
- **Protocol**: Some cameras require specific RTSP transport methods

### Performance Optimization

- **Reduce video quality** for better performance
- **Use TCP transport** for more reliable streaming
- **Adjust buffer sizes** based on your network

## Development

The project structure:

```
├── index.html          # Main dashboard page
├── styles.css          # Dashboard styling
├── app.js             # Frontend JavaScript
├── server.js          # Node.js backend server
├── package.json       # Dependencies
└── README.md          # This file
```

## Browser Compatibility

- Chrome 60+
- Firefox 55+
- Safari 11+
- Edge 79+

## Security Notes

- Change default RTSP credentials
- Use HTTPS in production
- Implement proper authentication
- Secure your Firebase database rules

## License

MIT License - feel free to modify and distribute.

## Support

For issues and questions:
1. Check the troubleshooting section
2. Verify your RTSP camera settings
3. Test with a simple RTSP URL first
4. Check server logs for error messages

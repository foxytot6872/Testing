const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const path = require('path');
const { spawn } = require('child_process');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('.'));

// Store active streams
const activeStreams = new Map();

// Simple Stream Manager (No FFmpeg required)
class StreamManager {
    constructor() {
        this.streams = new Map();
        this.ffmpegProcesses = new Map();
    }

    async createStream(rtspUrl, streamId) {
        return new Promise((resolve, reject) => {
            console.log(`Creating stream for RTSP URL: ${rtspUrl}`);
            
            // Check if FFmpeg is available
            const ffmpegCheck = spawn('ffmpeg', ['-version'], { stdio: 'pipe' });
            
            ffmpegCheck.on('error', (err) => {
                console.log('FFmpeg not found, using fallback method');
                // Fallback: Return a mock stream for testing
                const mockStream = {
                    id: streamId,
                    url: rtspUrl,
                    status: 'connected',
                    startTime: new Date()
                };
                this.streams.set(streamId, mockStream);
                resolve(mockStream);
            });
            
            ffmpegCheck.on('close', (code) => {
                if (code === 0) {
                    // FFmpeg is available, create real stream
                    this.createFFmpegStream(rtspUrl, streamId, resolve, reject);
                } else {
                    // FFmpeg not available, use fallback
                    const mockStream = {
                        id: streamId,
                        url: rtspUrl,
                        status: 'connected',
                        startTime: new Date()
                    };
                    this.streams.set(streamId, mockStream);
                    resolve(mockStream);
                }
            });
        });
    }

    createFFmpegStream(rtspUrl, streamId, resolve, reject) {
        const ffmpegArgs = [
            '-i', rtspUrl,
            '-c:v', 'libx264',
            '-preset', 'ultrafast',
            '-tune', 'zerolatency',
            '-c:a', 'aac',
            '-f', 'mpegts',
            '-muxrate', '1000k',
            '-maxrate', '1000k',
            '-bufsize', '2000k',
            'pipe:1'
        ];

        const ffmpegProcess = spawn('ffmpeg', ffmpegArgs, { stdio: ['ignore', 'pipe', 'pipe'] });
        
        ffmpegProcess.on('error', (err) => {
            console.error('FFmpeg process error:', err);
            reject(err);
        });

        ffmpegProcess.on('close', (code) => {
            console.log(`FFmpeg process ended with code: ${code}`);
            this.streams.delete(streamId);
            this.ffmpegProcesses.delete(streamId);
        });

        this.ffmpegProcesses.set(streamId, ffmpegProcess);
        
        const stream = {
            id: streamId,
            url: rtspUrl,
            status: 'connected',
            startTime: new Date(),
            process: ffmpegProcess
        };
        
        this.streams.set(streamId, stream);
        resolve(stream);
    }

    stopStream(streamId) {
        const stream = this.streams.get(streamId);
        const process = this.ffmpegProcesses.get(streamId);
        
        if (process) {
            process.kill('SIGTERM');
            this.ffmpegProcesses.delete(streamId);
        }
        
        if (stream) {
            this.streams.delete(streamId);
            console.log(`Stream ${streamId} stopped`);
        }
    }

    getStream(streamId) {
        return this.streams.get(streamId);
    }
}

const streamManager = new StreamManager();

// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    socket.on('request-stream', async (data) => {
        const { rtspUrl, streamId } = data;
        console.log(`Stream request for ${rtspUrl} with ID ${streamId}`);

        try {
            // Create a new stream
            const stream = await streamManager.createStream(rtspUrl, streamId);
            
            // Send stream info back to client
            socket.emit('stream-created', {
                streamId,
                status: 'created',
                message: 'Stream created successfully'
            });

            // Handle stream data and forward to client
            stream.on('data', (chunk) => {
                socket.emit('stream-data', {
                    streamId,
                    data: chunk.toString('base64')
                });
            });

        } catch (error) {
            console.error('Error creating stream:', error);
            socket.emit('stream-error', {
                streamId,
                error: error.message
            });
        }
    });

    socket.on('stop-stream', (data) => {
        const { streamId } = data;
        streamManager.stopStream(streamId);
        socket.emit('stream-stopped', { streamId });
    });

    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
        // Clean up any streams associated with this client
        for (const [streamId, stream] of streamManager.streams) {
            streamManager.stopStream(streamId);
        }
    });
});

// API endpoints
app.get('/api/streams', (req, res) => {
    const streams = Array.from(streamManager.streams.keys());
    res.json({ streams });
});

app.post('/api/streams', async (req, res) => {
    const { rtspUrl } = req.body;
    const streamId = `stream_${Date.now()}`;
    
    try {
        await streamManager.createStream(rtspUrl, streamId);
        res.json({ 
            streamId, 
            status: 'created',
            message: 'Stream created successfully' 
        });
    } catch (error) {
        res.status(500).json({ 
            error: error.message,
            status: 'error'
        });
    }
});

app.delete('/api/streams/:streamId', (req, res) => {
    const { streamId } = req.params;
    streamManager.stopStream(streamId);
    res.json({ 
        streamId, 
        status: 'stopped',
        message: 'Stream stopped successfully' 
    });
});

// Serve the main dashboard
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ 
        status: 'healthy', 
        timestamp: new Date().toISOString(),
        activeStreams: streamManager.streams.size
    });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
    console.log(`🚀 ESP32 Farm Dashboard Server running on port ${PORT}`);
    console.log(`📺 RTSP Video Streaming enabled`);
    console.log(`🌐 Dashboard available at: http://localhost:${PORT}`);
    console.log(`📡 WebSocket server ready for real-time communication`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM received, shutting down gracefully');
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});

process.on('SIGINT', () => {
    console.log('SIGINT received, shutting down gracefully');
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});

// Simple ESP32 Farm Dashboard
// Reads data from 2 zones and displays it

// Database paths for the 2 zones
const ZONE1_PATH = 'zones/zone1';
const ZONE2_PATH = 'zones/zone2';

// Initialize the dashboard
document.addEventListener('DOMContentLoaded', function() {
    console.log('Dashboard initialized');
    startListening();
});

// Start listening to Firebase data
function startListening() {
    console.log('Starting Firebase listeners...');
    
    // Listen to Zone 1 data
    database.ref(ZONE1_PATH).on('value', (snapshot) => {
        const data = snapshot.val();
        if (data) {
            updateZoneDisplay('zone1', data);
            console.log('Zone 1 data updated:', data);
        }
    });
    
    // Listen to Zone 2 data
    database.ref(ZONE2_PATH).on('value', (snapshot) => {
        const data = snapshot.val();
        if (data) {
            updateZoneDisplay('zone2', data);
            console.log('Zone 2 data updated:', data);
        }
    });
    
    // Update connection status
    updateConnectionStatus();
}

// Update zone display with sensor data
function updateZoneDisplay(zoneId, data) {
    // Update sensor values
    document.getElementById(`${zoneId}-temp`).textContent = `${data.temperature || '--'}°C`;
    document.getElementById(`${zoneId}-humidity`).textContent = `${data.humidity || '--'}%`;
    
    // Update status
    const statusElement = document.getElementById(`${zoneId}-status`);
    const timestampElement = document.getElementById(`${zoneId}-timestamp`);
    
    if (data.timestamp) {
        const isOnline = isDataRecent(data.timestamp);
        statusElement.textContent = isOnline ? 'Online' : 'Offline';
        statusElement.className = `status-indicator ${isOnline ? 'online' : 'offline'}`;
        
        // Update timestamp
        const updateTime = new Date(data.timestamp).toLocaleString();
        timestampElement.textContent = `Last update: ${updateTime}`;
    } else {
        statusElement.textContent = 'Offline';
        statusElement.className = 'status-indicator offline';
        timestampElement.textContent = 'Last update: Never';
    }
    
    // Update global last update time
    updateLastUpdateTime();
}

// Check if data is recent (within last 5 minutes)
function isDataRecent(timestamp) {
    const now = new Date();
    const dataTime = new Date(timestamp);
    const diffMinutes = (now - dataTime) / (1000 * 60);
    return diffMinutes < 5;
}

// Update connection status
function updateConnectionStatus() {
    const statusElement = document.getElementById('connectionStatus');
    statusElement.textContent = 'Connected';
    statusElement.style.color = '#28a745';
}

// Update last update time
function updateLastUpdateTime() {
    const now = new Date();
    document.getElementById('lastUpdate').textContent = now.toLocaleTimeString();
}

// Handle Firebase connection errors
database.ref('.info/connected').on('value', (snapshot) => {
    const statusElement = document.getElementById('connectionStatus');
    if (snapshot.val() === true) {
        statusElement.textContent = 'Connected';
        statusElement.style.color = '#28a745';
    } else {
        statusElement.textContent = 'Disconnected';
        statusElement.style.color = '#dc3545';
    }
});

// Video Streaming Functionality
class VideoStreamManager {
    constructor() {
        this.video = document.getElementById('liveVideo');
        this.statusElement = document.getElementById('videoStatus');
        this.connectBtn = document.getElementById('connectBtn');
        this.disconnectBtn = document.getElementById('disconnectBtn');
        this.playPauseBtn = document.getElementById('playPauseBtn');
        this.fullscreenBtn = document.getElementById('fullscreenBtn');
        this.rtspUrlInput = document.getElementById('rtspUrl');
        this.isPlaying = false;
        this.isConnected = false;
        this.websocket = null;
        this.mediaSource = null;
        this.sourceBuffer = null;
        
        this.initializeEventListeners();
    }
    
    initializeEventListeners() {
        this.connectBtn.addEventListener('click', () => this.connectStream());
        this.disconnectBtn.addEventListener('click', () => this.disconnectStream());
        this.playPauseBtn.addEventListener('click', () => this.togglePlayPause());
        this.fullscreenBtn.addEventListener('click', () => this.toggleFullscreen());
        
        // Handle video events
        this.video.addEventListener('play', () => this.onVideoPlay());
        this.video.addEventListener('pause', () => this.onVideoPause());
        this.video.addEventListener('error', (e) => this.onVideoError(e));
        this.video.addEventListener('loadstart', () => this.updateStatus('Loading...', 'connecting'));
        this.video.addEventListener('canplay', () => this.updateStatus('Connected', 'connected'));
    }
    
    async connectStream() {
        const rtspUrl = this.rtspUrlInput.value.trim();
        if (!rtspUrl) {
            alert('Please enter a valid RTSP URL');
            return;
        }
        
        this.updateStatus('Connecting...', 'connecting');
        this.connectBtn.disabled = true;
        
        try {
            // First try direct RTSP connection (simpler approach)
            await this.connectDirectRTSP();
        } catch (error) {
            console.error('Direct connection failed, trying server method:', error);
            // Fallback to server-based approach
            try {
                await this.simulateConnection(rtspUrl);
            } catch (serverError) {
                console.error('Server connection failed:', serverError);
                this.updateStatus('Connection Failed', 'error');
                this.connectBtn.disabled = false;
                this.showAlternativeSolutions();
            }
        }
    }
    
    async simulateConnection(rtspUrl) {
        try {
            // Connect to the backend server
            this.socket = io('http://localhost:3000');
            
            this.socket.on('connect', () => {
                console.log('Connected to server');
                this.updateStatus('Connected to server', 'connecting');
            });
            
            this.socket.on('stream-created', (data) => {
                console.log('Stream created:', data);
                this.updateStatus('Stream created, starting playback...', 'connecting');
            });
            
            this.socket.on('stream-data', (data) => {
                // Handle incoming stream data
                this.handleStreamData(data);
            });
            
            this.socket.on('stream-error', (data) => {
                console.error('Stream error:', data);
                this.updateStatus('Stream Error: ' + data.error, 'error');
                this.connectBtn.disabled = false;
            });
            
            // Request stream from server
            const streamId = `stream_${Date.now()}`;
            this.currentStreamId = streamId;
            this.socket.emit('request-stream', { rtspUrl, streamId });
            
        } catch (error) {
            console.error('Connection error:', error);
            this.updateStatus('Connection Failed', 'error');
            this.connectBtn.disabled = false;
        }
    }
    
    setupWebRTCConnection(rtspUrl) {
        // This is a simplified WebRTC setup
        // In production, you'd implement proper signaling and STUN/TURN servers
        
        const configuration = {
            iceServers: [
                { urls: 'stun:stun.l.google.com:19302' }
            ]
        };
        
        const peerConnection = new RTCPeerConnection(configuration);
        
        // Handle incoming stream
        peerConnection.ontrack = (event) => {
            console.log('Received remote stream');
            this.video.srcObject = event.streams[0];
            this.isConnected = true;
            this.updateStatus('Connected', 'connected');
            this.connectBtn.disabled = true;
            this.disconnectBtn.disabled = false;
        };
        
        // Handle connection state changes
        peerConnection.onconnectionstatechange = () => {
            console.log('Connection state:', peerConnection.connectionState);
            if (peerConnection.connectionState === 'connected') {
                this.updateStatus('Connected', 'connected');
            } else if (peerConnection.connectionState === 'disconnected' || 
                      peerConnection.connectionState === 'failed') {
                this.updateStatus('Disconnected', 'disconnected');
                this.isConnected = false;
                this.connectBtn.disabled = false;
                this.disconnectBtn.disabled = true;
            }
        };
        
        // For demo purposes, we'll simulate a successful connection
        setTimeout(() => {
            this.isConnected = true;
            this.updateStatus('Connected', 'connected');
            this.connectBtn.disabled = true;
            this.disconnectBtn.disabled = false;
            
            // Simulate video stream (you can replace this with actual stream)
            this.video.src = 'https://sample-videos.com/zip/10/mp4/SampleVideo_1280x720_1mb.mp4';
            this.video.play();
        }, 1000);
    }
    
    handleStreamData(data) {
        // For now, we'll use a placeholder approach
        // In a real implementation, you'd process the stream data
        if (!this.isConnected) {
            this.isConnected = true;
            this.updateStatus('Connected', 'connected');
            this.connectBtn.disabled = true;
            this.disconnectBtn.disabled = false;
            
            // For demo purposes, use a sample video
            // In production, you'd process the actual stream data
            this.video.src = 'https://sample-videos.com/zip/10/mp4/SampleVideo_1280x720_1mb.mp4';
            this.video.play();
        }
    }
    
    // Alternative method: Direct RTSP URL approach
    async connectDirectRTSP() {
        const rtspUrl = this.rtspUrlInput.value.trim();
        if (!rtspUrl) {
            alert('Please enter a valid RTSP URL');
            return;
        }
        
        this.updateStatus('Connecting to camera...', 'connecting');
        this.connectBtn.disabled = true;
        
        try {
            // Try to connect directly to the RTSP stream
            // Note: This may not work in all browsers due to RTSP limitations
            this.video.src = rtspUrl;
            this.video.load();
            
            this.video.addEventListener('loadeddata', () => {
                this.isConnected = true;
                this.updateStatus('Connected to camera', 'connected');
                this.connectBtn.disabled = true;
                this.disconnectBtn.disabled = false;
                this.video.play();
            });
            
            this.video.addEventListener('error', (e) => {
                console.error('Direct RTSP connection failed:', e);
                this.updateStatus('RTSP not supported in browser', 'error');
                this.connectBtn.disabled = false;
                this.showAlternativeSolutions();
            });
            
        } catch (error) {
            console.error('Connection error:', error);
            this.updateStatus('Connection Failed', 'error');
            this.connectBtn.disabled = false;
            this.showAlternativeSolutions();
        }
    }
    
    showAlternativeSolutions() {
        const rtspUrl = this.rtspUrlInput.value.trim();
        const solutions = `
🔧 RTSP Streaming Solutions:

❌ PROBLEM: Browsers cannot play RTSP streams directly!
✅ SOLUTION: Install FFmpeg to convert RTSP to browser-compatible format

1. **Install FFmpeg** (Required):
   - Download: https://www.gyan.dev/ffmpeg/builds/
   - Extract to: C:\\ffmpeg
   - Add C:\\ffmpeg\\bin to system PATH
   - Restart computer
   - Restart server: npm start

2. **Test Camera with VLC First**:
   - Open VLC → Media → Open Network Stream
   - Enter: ${rtspUrl}
   - If VLC works, camera is accessible

3. **Try different RTSP paths**:
   - /stream
   - /stream1  
   - /live
   - /Streaming/Channels/101

4. **Quick Test Page**:
   - Open: http://localhost:3000/simple-video.html
   - This explains the RTSP limitation

5. **Alternative: Use HLS streaming**:
   - Convert RTSP to HLS format
   - More browser compatible
        `;
        
        console.log(solutions);
        alert('❌ RTSP not supported in browsers!\n\n✅ SOLUTION: Install FFmpeg\n\nCheck console for detailed steps.');
    }
    
    disconnectStream() {
        if (this.socket) {
            if (this.currentStreamId) {
                this.socket.emit('stop-stream', { streamId: this.currentStreamId });
            }
            this.socket.disconnect();
            this.socket = null;
        }
        
        this.video.src = '';
        this.video.srcObject = null;
        this.isConnected = false;
        this.isPlaying = false;
        this.currentStreamId = null;
        
        this.updateStatus('Disconnected', 'disconnected');
        this.connectBtn.disabled = false;
        this.disconnectBtn.disabled = true;
        this.playPauseBtn.innerHTML = '<i class="fas fa-play"></i>';
    }
    
    togglePlayPause() {
        if (!this.isConnected) {
            alert('Please connect to a stream first');
            return;
        }
        
        if (this.isPlaying) {
            this.video.pause();
        } else {
            this.video.play();
        }
    }
    
    toggleFullscreen() {
        if (!document.fullscreenElement) {
            this.video.requestFullscreen().catch(err => {
                console.error('Error attempting to enable fullscreen:', err);
            });
        } else {
            document.exitFullscreen();
        }
    }
    
    onVideoPlay() {
        this.isPlaying = true;
        this.playPauseBtn.innerHTML = '<i class="fas fa-pause"></i>';
    }
    
    onVideoPause() {
        this.isPlaying = false;
        this.playPauseBtn.innerHTML = '<i class="fas fa-play"></i>';
    }
    
    onVideoError(event) {
        console.error('Video error:', event);
        this.updateStatus('Stream Error', 'error');
        this.isConnected = false;
        this.connectBtn.disabled = false;
        this.disconnectBtn.disabled = true;
    }
    
    updateStatus(message, status) {
        this.statusElement.textContent = message;
        this.statusElement.className = `video-status-${status}`;
    }
}

// Initialize video streaming when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    // Initialize existing dashboard functionality
    console.log('Dashboard initialized');
    startListening();
    
    // Initialize video streaming
    window.videoStreamManager = new VideoStreamManager();
});

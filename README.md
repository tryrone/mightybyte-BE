# MightyByte URL Shortener

A TypeScript/Node.js backend application that shortens URLs and delivers results via Server-Sent Events (SSE) for real-time communication.

## Features

- **URL Shortening**: Generates 5-character alphanumeric codes for URLs
- **SSE Delivery**: Sends shortened URLs to clients via Server-Sent Events (not HTTP response)
- **Real-time Communication**: Unidirectional real-time updates from server to client
- **File-based Persistence**: Stores URL mappings in JSON files (no database required)
- **Connection Management**: Handles SSE connections with automatic heartbeat and cleanup
- **Validation**: Comprehensive URL and input validation
- **Health Monitoring**: Built-in health check and statistics endpoints

## Architecture

The application consists of three main components:

1. **HTTP Server** (Express.js): Handles URL shortening requests and retrieval
2. **SSE Service**: Manages client connections and delivers results via Server-Sent Events
3. **File Storage**: Persists URL mappings asynchronously

## Installation

1. Clone the repository
2. Install dependencies:

```bash
npm install
```

3. Build the TypeScript code:

```bash
npm run build
```

## Running the Application

### Development Mode

```bash
npm run dev
```

### Production Mode

```bash
npm run build
npm start
```

The application will start:

- HTTP Server on port 3000
- SSE endpoint available at `/events`

## API Endpoints

### GET /events

Establishes a Server-Sent Events connection for real-time delivery.

**Response:** SSE stream with connection event containing client ID

### POST /url

Shortens a URL and delivers the result via SSE.

**Request Body:**

```json
{
  "url": "classcalc.com",
  "clientId": "your-sse-client-id"
}
```

**HTTP Response (202 Accepted):**

```json
{
  "message": "URL shortening request processed. Result delivered via SSE.",
  "status": "delivered"
}
```

**SSE Message (delivered to client):**

```
event: shortenedUrl
data: {
  "deliveryId": "unique-delivery-id",
  "data": {
    "shortenedURL": "http://localhost:3000/a2b34"
  }
}
```

### GET /:shortCode

Retrieves the original URL for a given short code.

**Response:**

```json
{
  "url": "classcalc.com"
}
```

### GET /health

Health check endpoint.

**Response:**

```json
{
  "status": "healthy",
  "timestamp": "2023-10-01T12:00:00.000Z",
  "connectedClients": 2,
  "pendingDeliveries": 0,
  "totalMappings": 15
}
```

### GET /stats

Statistics and debugging information.

## Server-Sent Events (SSE) Protocol

### Client Connection

When a client connects to the SSE endpoint at `/events`, they receive their client ID:

```
event: connection
data: {
  "clientId": "uuid-client-id"
}
```

### Shortened URL Delivery

The server delivers shortened URLs via SSE events:

```
event: shortenedUrl
data: {
  "deliveryId": "unique-delivery-id",
  "data": {
    "shortenedURL": "http://localhost:3000/a2b34"
  }
}
```

### Heartbeat

The server sends periodic heartbeat events to maintain connection:

```
event: heartbeat
data: {
  "timestamp": "2023-10-01T12:00:00.000Z"
}
```

### Browser Usage

```javascript
const eventSource = new EventSource("/events");

eventSource.addEventListener("connection", (event) => {
  const data = JSON.parse(event.data);
  console.log("Client ID:", data.clientId);
});

eventSource.addEventListener("shortenedUrl", (event) => {
  const data = JSON.parse(event.data);
  console.log("Shortened URL:", data.data.shortenedURL);
});
```

## Connection Management

- Automatic heartbeat every 30 seconds to maintain connection
- Cleanup of stale connections after 5 minutes of inactivity
- Graceful handling of client disconnections
- Built-in browser reconnection support with SSE

## Data Persistence

URL mappings are stored in `./data/urls.json`:

```json
[
  {
    "shortCode": "a2b34",
    "originalUrl": "classcalc.com",
    "createdAt": "2023-10-01T12:00:00.000Z"
  }
]
```

## Environment Variables

- `HTTP_PORT`: HTTP server port (default: 3000)
- `NODE_ENV`: Environment mode (development/production)

## Example Usage

1. Start the server:

```bash
npm run dev
```

2. Connect to SSE at `http://localhost:3000/events`

3. Send POST request to shorten URL:

```bash
curl -X POST http://localhost:3000/url \
  -H "Content-Type: application/json" \
  -d '{"url": "classcalc.com", "clientId": "your-client-id"}'
```

4. Receive shortened URL via SSE

5. Access shortened URL:

```bash
curl http://localhost:3000/a2b34
```

## Testing

### Automated Test Client

A test client is included (`sse-test-client.js`) that demonstrates the full SSE workflow:

```bash
# Install node-fetch for the test client
npm install

# Run the test client (make sure server is running first)
npm run test-sse
```

The test client will:

1. Connect to the SSE endpoint
2. Send URL shortening requests
3. Receive shortened URLs via SSE events
4. Test the shortened URLs by making GET requests

### Browser Demo

Open `sse-demo.html` in your browser for an interactive SSE demonstration with a web interface.

### Manual Testing

The application includes comprehensive error handling and validation. Test various scenarios:

- Invalid URLs
- Missing client IDs
- Disconnected SSE clients
- Duplicate short codes (handled automatically)
- Network interruptions (SSE auto-reconnection)

## Security Considerations

- Input validation for all endpoints
- URL format validation
- Rate limiting (can be added)
- CORS configuration
- Graceful error handling

## Performance

- In-memory caching for fast lookups
- Asynchronous file operations
- Efficient SSE connection management
- Automatic cleanup of stale connections

## Monitoring

Use the `/health` and `/stats` endpoints to monitor:

- Application health
- Connected SSE clients
- Total URL mappings
- System performance

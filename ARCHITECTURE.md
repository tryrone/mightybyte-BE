# MightyByte URL Shortener - Architecture Overview

## Challenge Requirements ✅

All requirements have been successfully implemented with Server-Sent Events (SSE):

1. **✅ POST /url endpoint** - Receives URL parameter and shortens it
2. **✅ 5-character random code** - Alphanumeric code generation with collision detection
3. **✅ Server base URL appending** - Constructs full shortened URLs dynamically
4. **✅ URL association and persistence** - File-based storage with async operations
5. **✅ SSE delivery** - Results delivered via Server-Sent Events, not HTTP response
6. **✅ Real-time communication** - Unidirectional real-time updates from server to client
7. **✅ Connection resilience** - Automatic reconnection and heartbeat mechanism
8. **✅ GET endpoint** - Retrieves original URL as JSON object

## Technical Implementation

### Core Components

#### 1. UrlService (`src/urlService.ts`)

- **Purpose**: URL shortening logic and persistence
- **Key Features**:
  - 5-character alphanumeric code generation
  - Collision detection with retry logic
  - File-based JSON storage (`./data/urls.json`)
  - URL validation
  - Async read/write operations

#### 2. SSEService (`src/sseService.ts`)

- **Purpose**: Server-Sent Events connection management and delivery
- **Key Features**:
  - Client connection tracking with unique IDs
  - Real-time message delivery via SSE
  - Automatic heartbeat mechanism (30-second intervals)
  - Connection health monitoring and cleanup
  - Graceful handling of client disconnections

#### 3. Express Server (`src/server.ts`)

- **Purpose**: HTTP endpoints and application orchestration
- **Key Features**:
  - GET `/events` - SSE connection endpoint
  - POST `/url` - URL shortening (requires SSE clientId)
  - GET `/:shortCode` - Original URL retrieval
  - GET `/health` - Application health monitoring
  - GET `/stats` - Statistics and debugging
  - Comprehensive error handling and validation

### Protocol Design

#### HTTP Request Flow

```
Client → POST /url → Server
├─ Validates URL and clientId
├─ Generates unique short code
├─ Persists mapping to file
└─ Returns 202 Accepted (processing acknowledgment)
```

#### SSE Delivery Flow

```
Server → SSE Event → Client
├─ Delivers shortened URL with deliveryId
├─ Uses Server-Sent Events protocol
├─ Automatic browser reconnection on disconnect
└─ Heartbeat for connection monitoring
```

#### URL Retrieval Flow

```
Client → GET /:shortCode → Server
├─ Validates short code format
├─ Looks up original URL
└─ Returns JSON: {"url": "original-url"}
```

### Data Structures

#### URL Mapping

```typescript
interface UrlMapping {
  shortCode: string; // 5-character identifier
  originalUrl: string; // Original URL
  createdAt: Date; // Creation timestamp
}
```

#### Client Connection

```typescript
interface ClientConnection {
  id: string; // Unique client identifier
  ws: WebSocket; // WebSocket connection
  lastSeen: Date; // Last activity timestamp
}
```

#### Pending Delivery

```typescript
interface PendingDelivery {
  clientId: string; // Target client
  message: ShortenResponse; // Delivery payload
  attempts: number; // Retry count
  lastAttempt: Date; // Last delivery attempt
  maxAttempts: number; // Maximum retry limit
}
```

### Error Handling

#### Connection Issues

- **Client Disconnection**: Automatic cleanup of pending deliveries
- **Network Interruption**: Retry mechanism with exponential backoff
- **Invalid Client**: Validation before processing requests

#### Data Issues

- **Invalid URLs**: Format validation with descriptive errors
- **Code Collisions**: Automatic regeneration with maximum attempt limit
- **File System Errors**: Graceful handling with error logging

#### Application Issues

- **Server Overload**: Health monitoring and connection limits
- **Memory Management**: Automatic cleanup of stale connections
- **Graceful Shutdown**: SIGINT/SIGTERM handling

### Security Features

#### Input Validation

- URL format validation
- Parameter presence checking
- Short code format validation (5 characters exactly)
- Client ID validation

#### Data Protection

- No sensitive data exposure
- Secure file operations
- CORS configuration
- Error message sanitization

### Performance Optimizations

#### Memory Management

- In-memory Map for fast URL lookups
- Automatic cleanup of disconnected clients
- Bounded retry attempts to prevent memory leaks

#### I/O Operations

- Asynchronous file operations
- Batched data persistence
- Efficient WebSocket message handling

#### Scalability Considerations

- Stateless HTTP endpoints
- File-based storage (easily replaceable with database)
- Horizontal scaling friendly (with shared storage)

### Testing Strategy

#### Automated Test Client

- WebSocket connection establishment
- URL shortening workflow
- Acknowledgment mechanism
- Error handling scenarios

#### Manual Testing Scenarios

- Invalid URL formats
- Missing required parameters
- Client disconnection during delivery
- Network interruption simulation
- Concurrent request handling

### Deployment Considerations

#### Environment Configuration

- Configurable ports (HTTP and WebSocket)
- Environment-specific settings
- Logging level configuration

#### Monitoring

- Health check endpoint
- Statistics endpoint
- Connection count tracking
- Delivery success/failure metrics

#### Maintenance

- Log file management
- Data backup considerations
- Application restart procedures
- Dependency updates

## Future Enhancements

### Scalability

- Database integration (PostgreSQL, MongoDB)
- Redis caching layer
- Load balancer configuration
- Horizontal scaling support

### Features

- Custom short codes
- URL expiration
- Click tracking and analytics
- Rate limiting per client
- Bulk URL operations

### Security

- Authentication/authorization
- API key management
- Rate limiting
- Input sanitization enhancements

### Monitoring

- Metrics collection (Prometheus)
- Alerting system
- Performance monitoring
- Error tracking (Sentry)

This architecture provides a robust, scalable foundation that meets all challenge requirements while being production-ready and maintainable.

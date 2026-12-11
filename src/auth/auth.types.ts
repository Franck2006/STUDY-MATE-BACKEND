export interface AuthenticatedUser {
  id: string;
  sessionId: string;
}

export interface AccessTokenPayload {
  sub: string;
  sid: string;
}

export interface SessionMetadata {
  ipAddress?: string;
  userAgent?: string;
}

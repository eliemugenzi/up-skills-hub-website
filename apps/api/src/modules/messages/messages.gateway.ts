import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { type OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import {
  AUTH_COOKIES,
  MESSAGES_SOCKET_PATH,
  Role,
  type SocketMessagePayload,
  type SocketReadPayload,
  type SocketUnreadPayload,
} from '@up-skills-hub/shared';
import { type Server, type Socket } from 'socket.io';

interface AccessClaims {
  sub: string;
  role: Role;
  pwd: boolean;
  exp: number;
}

/** Reads one cookie from a raw Cookie header. */
export function cookieFrom(header: string | undefined, name: string): string | null {
  for (const part of (header ?? '').split(';')) {
    const index = part.indexOf('=');
    if (index > 0 && part.slice(0, index).trim() === name) {
      try {
        return decodeURIComponent(part.slice(index + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

const userRoom = (userId: string) => `user:${userId}`;

/**
 * The live side of messages (E4, T4): a signed-in employer or trainee opens
 * one socket and receives new lines and read receipts for their threads.
 * Served under /api so the web app's /api proxy carries it, with the same
 * httpOnly access cookie as the REST API. Sending stays a REST call, so
 * validation, files and permissions live in one place.
 */
@WebSocketGateway({ path: MESSAGES_SOCKET_PATH, addTrailingSlash: false, serveClient: false })
export class MessagesGateway implements OnGatewayConnection {
  private readonly logger = new Logger(MessagesGateway.name);

  @WebSocketServer()
  private readonly server?: Server;

  constructor(private readonly jwt: JwtService) {}

  handleConnection(socket: Socket): void {
    const token = cookieFrom(socket.handshake.headers.cookie, AUTH_COOKIES.ACCESS_TOKEN);
    let claims: AccessClaims | null = null;
    try {
      claims = token ? this.jwt.verify<AccessClaims>(token, { algorithms: ['HS256'] }) : null;
    } catch {
      claims = null;
    }
    const allowed =
      claims && !claims.pwd && (claims.role === Role.EMPLOYER || claims.role === Role.TRAINEE);
    if (!claims || !allowed) {
      // The client refreshes its cookie and reconnects on this message.
      socket.emit('unauthorized');
      socket.disconnect(true);
      return;
    }
    void socket.join(userRoom(claims.sub));
    // Close when the access token runs out; the client refreshes and reconnects.
    const ms = claims.exp * 1000 - Date.now();
    const timer = setTimeout(() => socket.disconnect(true), Math.max(ms, 0));
    socket.once('disconnect', () => clearTimeout(timer));
  }

  toUser(userId: string, event: 'message', payload: SocketMessagePayload): void;
  toUser(userId: string, event: 'read', payload: SocketReadPayload): void;
  toUser(userId: string, event: 'unread', payload: SocketUnreadPayload): void;
  toUser(userId: string, event: string, payload: unknown): void {
    if (!this.server) {
      this.logger.debug('Socket server not ready; live update skipped.');
      return;
    }
    this.server.to(userRoom(userId)).emit(event, payload);
  }
}

// Tracks which socket ids belong to which user so we only flip a user to
// "offline" when their LAST connection (tab/device) disconnects, not the
// first. For a multi-instance deployment this map would move to Redis
// (see note in chat.socket.ts) — kept in-memory here since this slice runs
// as a single Node process.
class PresenceTracker {
  private userIdToSocketIds = new Map<string, Set<string>>();

  addConnection(userId: string, socketId: string): { isFirstConnection: boolean } {
    const existing = this.userIdToSocketIds.get(userId);
    if (existing) {
      existing.add(socketId);
      return { isFirstConnection: false };
    }
    this.userIdToSocketIds.set(userId, new Set([socketId]));
    return { isFirstConnection: true };
  }

  removeConnection(userId: string, socketId: string): { isLastConnection: boolean } {
    const existing = this.userIdToSocketIds.get(userId);
    if (!existing) return { isLastConnection: true };

    existing.delete(socketId);
    if (existing.size === 0) {
      this.userIdToSocketIds.delete(userId);
      return { isLastConnection: true };
    }
    return { isLastConnection: false };
  }

  isOnline(userId: string): boolean {
    return this.userIdToSocketIds.has(userId);
  }

  onlineUserIds(): string[] {
    return Array.from(this.userIdToSocketIds.keys());
  }
}

export const presenceTracker = new PresenceTracker();

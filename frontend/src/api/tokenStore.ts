// Access token lives in memory only — never localStorage/sessionStorage —
// so an XSS payload can't read it off disk. It's lost on hard refresh, which
// is fine: the httpOnly refresh cookie silently re-issues a new one on boot
// (see AuthProvider's bootstrap effect).
let accessToken: string | null = null;

export const tokenStore = {
  get: (): string | null => accessToken,
  set: (token: string | null): void => {
    accessToken = token;
  },
};

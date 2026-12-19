export interface HostProfile {
  id: string;
  email: string | null;
  displayName: string;
  avatarUrl: string | null;
  spotifyConnected: boolean;
}

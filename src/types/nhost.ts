export type NhostSession = {
  accessToken?: string;
  accessTokenExpiresIn?: number;
  refreshTokenId?: string;
  decodedToken?: {
    exp?: number;
    iat?: number;
  };
  user?: {
    id: string;
    email?: string;
    displayName?: string;
  };
};

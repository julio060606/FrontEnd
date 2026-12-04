export interface UserProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: 'ROLE_USER' | 'ROLE_ADMIN';
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  user: UserProfile;
  requiresTwoFactor?: boolean;
  challengeToken?: string;
  maskedEmail?: string;
  message?: string;
}

export interface AuthError {
  message: string;
  status: number;
}

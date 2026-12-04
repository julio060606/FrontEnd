import axios from 'axios';
import { AuthResponse, UserProfile } from '../types/auth.types';
import {
  LoginFormValues,
  RegisterFormValues,
  ForgotPasswordFormValues,
  ResetPasswordFormValues,
} from '../validations/auth.schema';
import { MOCK_AUTH_RESPONSE, MOCK_TEST_USER } from '../mocks/authMocks';

const USE_MOCKS = false;
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';

const simulateDelay = <T>(data: T, ms: number = 400): Promise<T> => {
  return new Promise((resolve) => setTimeout(() => resolve(data), ms));
};

const persistSession = (authData: AuthResponse, rememberMe: boolean): void => {
  if (!authData.accessToken || !authData.user) return;
  if (rememberMe) {
    localStorage.setItem('auth_token', authData.accessToken);
    localStorage.setItem('auth_user', JSON.stringify(authData.user));
  } else {
    sessionStorage.setItem('auth_token', authData.accessToken);
    sessionStorage.setItem('auth_user', JSON.stringify(authData.user));
  }
  window.dispatchEvent(new Event('chasquifly:auth-change'));
};

export const authService = {
  /**
   * Inicia sesión con credenciales de usuario (Paso 1: puede requerir desafío 2FA)
   */
  async login(credentials: LoginFormValues): Promise<AuthResponse> {
    if (USE_MOCKS) {
      await simulateDelay(null, 500);

      if (credentials.email.toLowerCase() === 'error@correo.com') {
        throw new Error('Credenciales inválidas. Verifique su correo o contraseña.');
      }

      const response: AuthResponse = {
        ...MOCK_AUTH_RESPONSE,
        user: {
          ...MOCK_TEST_USER,
          email: credentials.email,
        },
      };

      persistSession(response, credentials.rememberMe);
      return response;
    }

    try {
      const response = await axios.post<AuthResponse>(`${API_BASE_URL}/auth/login`, {
        email: credentials.email.trim(),
        password: credentials.password,
      });

      const authData = response.data;
      if (!authData.requiresTwoFactor && authData.accessToken) {
        persistSession(authData, credentials.rememberMe);
      }

      return authData;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Credenciales inválidas. Verifique su correo o contraseña.');
    }
  },

  /**
   * Verifica el código OTP de 6 dígitos enviado al correo (Paso 2 de Login 2FA)
   */
  async verifyTwoFactor(
    challengeToken: string,
    code: string,
    rememberMe: boolean = false
  ): Promise<AuthResponse> {
    try {
      const response = await axios.post<AuthResponse>(`${API_BASE_URL}/auth/verify-2fa`, {
        challengeToken,
        code: code.trim(),
      });

      const authData = response.data;
      persistSession(authData, rememberMe);
      return authData;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Código de verificación incorrecto o expirado.');
    }
  },

  /**
   * Reenvía un nuevo código OTP de 6 dígitos para el inicio de sesión actual
   */
  async resendTwoFactor(challengeToken: string): Promise<{ message: string }> {
    try {
      const response = await axios.post<{ message?: string }>(`${API_BASE_URL}/auth/resend-2fa`, {
        challengeToken,
      });
      return {
        message: response.data?.message || 'Se envió un nuevo código de verificación a tu correo.',
      };
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('No se pudo reenviar el código. Intente iniciar sesión nuevamente.');
    }
  },

  /**
   * Registra una nueva cuenta de usuario
   */
  async register(data: RegisterFormValues): Promise<{ userId: string; message: string }> {
    if (USE_MOCKS) {
      await simulateDelay(null, 600);

      if (data.email.toLowerCase() === 'existente@correo.com') {
        throw new Error('El correo electrónico ya se encuentra registrado.');
      }

      return {
        userId: 'usr-' + Math.random().toString(36).substring(2, 9),
        message: 'Usuario registrado exitosamente',
      };
    }

    try {
      const response = await axios.post<AuthResponse>(`${API_BASE_URL}/auth/register`, {
        firstName: data.firstName.trim(),
        lastName: data.lastName.trim(),
        email: data.email.trim(),
        password: data.password,
        phone: data.phone?.trim() || null,
      });

      return {
        userId: response.data.user.id,
        message: 'Usuario registrado exitosamente',
      };
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('El correo electrónico ya se encuentra registrado.');
    }
  },

  /**
   * Solicita código OTP de 6 dígitos para recuperación de contraseña vía Brevo
   */
  async forgotPassword(data: ForgotPasswordFormValues): Promise<{ message: string }> {
    if (USE_MOCKS) {
      await simulateDelay(null, 500);
      return {
        message: `Hemos enviado un código de verificación a ${data.email}`,
      };
    }

    try {
      const response = await axios.post<{ message?: string }>(`${API_BASE_URL}/auth/forgot-password`, {
        email: data.email.trim(),
      });
      return {
        message:
          response.data?.message ||
          'Si el correo está registrado, recibirás un código de verificación de 6 dígitos.',
      };
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('No se pudo procesar la solicitud de recuperación.');
    }
  },

  /**
   * Restablece la contraseña validando el código OTP enviado al correo
   */
  async resetPassword(email: string, data: ResetPasswordFormValues): Promise<{ message: string }> {
    if (USE_MOCKS) {
      await simulateDelay(null, 500);
      return {
        message: 'Tu contraseña ha sido actualizada con éxito',
      };
    }

    try {
      const response = await axios.post<{ message?: string }>(`${API_BASE_URL}/auth/reset-password`, {
        email: email.trim(),
        code: data.code.trim(),
        newPassword: data.password,
      });
      return {
        message:
          response.data?.message ||
          'Tu contraseña ha sido restablecida exitosamente. Ya puedes iniciar sesión.',
      };
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Código inválido o expirado. Verifica los datos e intenta nuevamente.');
    }
  },

  /**
   * Cierra la sesión activa
   */
  async logout(): Promise<void> {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    sessionStorage.removeItem('auth_token');
    sessionStorage.removeItem('auth_user');
    window.dispatchEvent(new Event('chasquifly:auth-change'));
  },

  /**
   * Retorna el perfil del usuario autenticado actualmente
   */
  getCurrentUser(): UserProfile | null {
    const raw = localStorage.getItem('auth_user') || sessionStorage.getItem('auth_user');
    return raw ? JSON.parse(raw) : null;
  },

  /**
   * Retorna el token JWT activo
   */
  getToken(): string | null {
    return localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token');
  },

  /**
   * Indica si existe una sesión activa
   */
  isAuthenticated(): boolean {
    return Boolean(this.getToken());
  },
};

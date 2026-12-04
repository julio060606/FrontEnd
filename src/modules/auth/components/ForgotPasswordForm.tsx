import React, { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Box,
  Typography,
  Stack,
  TextField,
  Button,
  Alert,
  CircularProgress,
  Link,
} from '@mui/material';
import {
  forgotPasswordSchema,
  ForgotPasswordFormValues,
  resetPasswordSchema,
  ResetPasswordFormValues,
} from '../../../validations/auth.schema';
import { authService } from '../../../services/authService';

export interface ForgotPasswordFormProps {
  onSuccess?: (message: string) => void;
}

export const ForgotPasswordForm: React.FC<ForgotPasswordFormProps> = ({ onSuccess }) => {
  const [step, setStep] = useState<'REQUEST_OTP' | 'RESET_PASSWORD'>('REQUEST_OTP');
  const [targetEmail, setTargetEmail] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const requestForm = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
    mode: 'onTouched',
  });

  const resetForm = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { code: '', password: '', confirmPassword: '' },
    mode: 'onTouched',
  });

  const onRequestOtp = async (data: ForgotPasswordFormValues) => {
    try {
      setErrorMessage(null);
      setInfoMessage(null);
      const result = await authService.forgotPassword(data);
      setTargetEmail(data.email.trim());
      setInfoMessage(result.message);
      resetForm.reset({ code: '', password: '', confirmPassword: '' });
      setStep('RESET_PASSWORD');
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Ocurrió un error al solicitar el código de recuperación.');
      }
    }
  };

  const onResetPassword = async (data: ResetPasswordFormValues) => {
    try {
      setErrorMessage(null);
      const result = await authService.resetPassword(targetEmail, data);
      onSuccess?.(result.message);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Ocurrió un error al restablecer la contraseña.');
      }
    }
  };

  const handleResendCode = async () => {
    if (!targetEmail) return;
    try {
      setErrorMessage(null);
      const result = await authService.forgotPassword({ email: targetEmail });
      setInfoMessage(result.message);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMessage(err.message);
      }
    }
  };

  if (step === 'RESET_PASSWORD') {
    const { errors, isSubmitting } = resetForm.formState;

    return (
      <Box component="form" onSubmit={resetForm.handleSubmit(onResetPassword)} noValidate sx={{ width: '100%' }}>
        <Stack spacing={1.75}>
          {infoMessage && (
            <Alert severity="info" sx={{ borderRadius: 1.5, fontSize: '0.85rem' }}>
              {infoMessage}
            </Alert>
          )}

          {errorMessage && (
            <Alert severity="error" sx={{ borderRadius: 1.5, fontSize: '0.85rem' }}>
              {errorMessage}
            </Alert>
          )}

          <Stack spacing={0.5}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.8125rem' }}>
              Código de 6 dígitos enviado a {targetEmail}
            </Typography>
            <Controller
              name="code"
              control={resetForm.control}
              render={({ field }) => (
                <TextField
                  {...field}
                  onChange={(e) => field.onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  fullWidth
                  size="small"
                  placeholder="000000"
                  inputProps={{
                    inputMode: 'numeric',
                    maxLength: 6,
                    style: {
                      textAlign: 'center',
                      letterSpacing: '0.45em',
                      fontSize: '1.15rem',
                      fontWeight: 700,
                    },
                  }}
                  error={!!errors.code}
                  helperText={errors.code?.message}
                  disabled={isSubmitting}
                />
              )}
            />
          </Stack>

          <Stack spacing={0.5}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.8125rem' }}>
              Nueva contraseña
            </Typography>
            <Controller
              name="password"
              control={resetForm.control}
              render={({ field }) => (
                <TextField
                  {...field}
                  fullWidth
                  size="small"
                  type="password"
                  placeholder="Mínimo 8 caracteres, 1 mayúscula y 1 número"
                  autoComplete="new-password"
                  error={!!errors.password}
                  helperText={errors.password?.message}
                  disabled={isSubmitting}
                />
              )}
            />
          </Stack>

          <Stack spacing={0.5}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.8125rem' }}>
              Confirmar nueva contraseña
            </Typography>
            <Controller
              name="confirmPassword"
              control={resetForm.control}
              render={({ field }) => (
                <TextField
                  {...field}
                  fullWidth
                  size="small"
                  type="password"
                  placeholder="Repite tu nueva contraseña"
                  autoComplete="new-password"
                  error={!!errors.confirmPassword}
                  helperText={errors.confirmPassword?.message}
                  disabled={isSubmitting}
                />
              )}
            />
          </Stack>

          <Button
            type="submit"
            variant="contained"
            color="primary"
            size="large"
            fullWidth
            disabled={isSubmitting}
            sx={{ py: 1.1, fontSize: '1rem', fontWeight: 700, borderRadius: 1 }}
          >
            {isSubmitting ? <CircularProgress size={24} sx={{ color: '#FFFFFF' }} /> : 'Restablecer contraseña'}
          </Button>

          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Link
              component="button"
              type="button"
              underline="hover"
              onClick={() => {
                setStep('REQUEST_OTP');
                setErrorMessage(null);
                setInfoMessage(null);
              }}
              sx={{ color: 'text.secondary', fontSize: '0.8125rem', fontWeight: 600, cursor: 'pointer' }}
            >
              ← Cambiar correo
            </Link>

            <Link
              component="button"
              type="button"
              underline="hover"
              onClick={handleResendCode}
              sx={{ color: 'primary.main', fontSize: '0.8125rem', fontWeight: 600, cursor: 'pointer' }}
            >
              Reenviar código
            </Link>
          </Stack>
        </Stack>
      </Box>
    );
  }

  const { errors, isSubmitting } = requestForm.formState;

  return (
    <Box component="form" onSubmit={requestForm.handleSubmit(onRequestOtp)} noValidate sx={{ width: '100%' }}>
      <Stack spacing={1.75}>
        {errorMessage && (
          <Alert severity="error" sx={{ borderRadius: 1.5, fontSize: '0.85rem' }}>
            {errorMessage}
          </Alert>
        )}

        <Stack spacing={0.5}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.8125rem' }}>
            Correo electrónico registrado
          </Typography>
          <Controller
            name="email"
            control={requestForm.control}
            render={({ field }) => (
              <TextField
                {...field}
                fullWidth
                size="small"
                placeholder="ejemplo@correo.com"
                type="email"
                autoComplete="email"
                error={!!errors.email}
                helperText={errors.email?.message}
                disabled={isSubmitting}
              />
            )}
          />
        </Stack>

        <Button
          type="submit"
          variant="contained"
          color="primary"
          size="large"
          fullWidth
          disabled={isSubmitting}
          sx={{
            py: 1.1,
            fontSize: '1rem',
            fontWeight: 700,
            borderRadius: 1,
          }}
        >
          {isSubmitting ? (
            <CircularProgress size={24} sx={{ color: '#FFFFFF' }} />
          ) : (
            'Enviar código de verificación'
          )}
        </Button>
      </Stack>
    </Box>
  );
};

export default ForgotPasswordForm;

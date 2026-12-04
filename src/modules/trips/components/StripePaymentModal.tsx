import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import SmsOutlinedIcon from '@mui/icons-material/SmsOutlined';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import { paymentService } from '@/services/paymentService';
import { authService } from '@/services/authService';
import {
  CheckoutResponseData,
  ConfirmPaymentResponseData,
} from '@/types/payment.types';
import AlertItemCard from '@/modules/alerts/components/AlertItemCard';

export interface StripePaymentModalProps {
  open: boolean;
  onClose: () => void;
  tripId?: string;
  flightId?: string;
  flightLabel?: string;
  initialPhone?: string | null;
  onActivated?: (result: ConfirmPaymentResponseData) => void;
}

type ModalStep = 'PHONE_INPUT' | 'LOADING_CHECKOUT' | 'SIMULATED_GATEWAY' | 'SUCCESS';

export const StripePaymentModal: React.FC<StripePaymentModalProps> = ({
  open,
  onClose,
  tripId,
  flightId,
  flightLabel,
  initialPhone,
  onActivated,
}) => {
  const currentUser = authService.getCurrentUser();
  const knownPhone = initialPhone ?? currentUser?.phone ?? '';

  const [step, setStep] = useState<ModalStep>('LOADING_CHECKOUT');
  const [phoneInput, setPhoneInput] = useState<string>(knownPhone || '');
  const [checkoutData, setCheckoutData] = useState<CheckoutResponseData | null>(null);
  const [confirmResult, setConfirmResult] = useState<ConfirmPaymentResponseData | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const startCheckout = useCallback(
    async (phoneToSend?: string) => {
      setStep('LOADING_CHECKOUT');
      setErrorMsg(null);
      try {
        const data = await paymentService.initiateCheckout({
          tripId,
          flightId,
          phone: phoneToSend,
        });

        if (String(data.mode).toUpperCase() === 'LIVE') {
          paymentService.savePendingSession({
            paymentId: data.paymentId,
            stripeSessionId: data.stripeSessionId,
            tripId: data.tripId || tripId,
          });
          window.location.href = data.checkoutUrl;
          return;
        }

        setCheckoutData(data);
        setStep('SIMULATED_GATEWAY');
      } catch (err: any) {
        setErrorMsg(err?.message || 'No se pudo iniciar el checkout con Stripe.');
        setStep('PHONE_INPUT');
      }
    },
    [tripId, flightId]
  );

  useEffect(() => {
    if (!open) return;

    setConfirmResult(null);
    setCheckoutData(null);
    setErrorMsg(null);
    setSubmitting(false);

    const existingPhone = (initialPhone ?? authService.getCurrentUser()?.phone ?? '').trim();
    setPhoneInput(existingPhone);

    if (existingPhone) {
      startCheckout(existingPhone);
    } else {
      setStep('PHONE_INPUT');
    }
  }, [open, initialPhone, startCheckout]);

  const handleConfirm = async (simulateSuccess: boolean) => {
    if (!checkoutData) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const result = await paymentService.confirmPayment({
        paymentId: checkoutData.paymentId,
        stripeSessionId: checkoutData.stripeSessionId,
        simulateSuccess,
      });

      if (!simulateSuccess || !result.personalizedTrackingActive) {
        setErrorMsg(
          result.notificationMessage ||
            'El pago fue rechazado por el emisor de prueba. Puedes intentar nuevamente.'
        );
        return;
      }

      setConfirmResult(result);
      setStep('SUCCESS');
      onActivated?.(result);
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          (simulateSuccess
            ? 'No se pudo confirmar el pago.'
            : 'Pago simulado rechazado. El seguimiento sigue inactivo.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{ sx: { borderRadius: 3, p: 0.5 } }}
    >
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Stack direction="row" spacing={1.25} alignItems="center">
          <CreditCardIcon color="primary" />
          <Box>
            <Typography variant="h6" fontWeight={800} color="secondary.main">
              Seguimiento Personalizado · Stripe
            </Typography>
            {flightLabel && (
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                {flightLabel}
              </Typography>
            )}
          </Box>
        </Stack>
        <IconButton onClick={onClose} disabled={submitting} size="small" aria-label="Cerrar pasarela">
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers>
        {errorMsg && (
          <Alert severity="error" icon={<ErrorOutlineIcon />} sx={{ mb: 2, borderRadius: 2 }}>
            {errorMsg}
          </Alert>
        )}

        {step === 'LOADING_CHECKOUT' && (
          <Stack spacing={2} alignItems="center" sx={{ py: 5 }}>
            <CircularProgress size={38} />
            <Typography variant="body2" color="text.secondary" fontWeight={600}>
              Preparando sesión segura de pago ($5.00 USD)...
            </Typography>
          </Stack>
        )}

        {step === 'PHONE_INPUT' && (
          <Stack spacing={2.5} sx={{ py: 1 }}>
            <Alert severity="info" sx={{ borderRadius: 2 }}>
              Activa alertas en tiempo real por <strong>Correo y SMS</strong> por un pago único de{' '}
              <strong>$5.00 USD</strong> para este vuelo.
            </Alert>

            <Box>
              <Typography variant="subtitle2" fontWeight={700} color="secondary.main" gutterBottom>
                Número celular para alertas SMS (opcional)
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.25 }}>
                Aún no tienes un celular registrado. Ingresa tu número en formato internacional para recibir SMS simulados y guardarlo en tu perfil.
              </Typography>
              <TextField
                fullWidth
                size="small"
                label="Celular (ej. +51987654321)"
                placeholder="+51987654321"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
              />
            </Box>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <Button
                variant="contained"
                color="primary"
                fullWidth
                onClick={() => startCheckout(phoneInput)}
                sx={{ fontWeight: 700, py: 1.1 }}
              >
                Continuar al pago ($5.00 USD)
              </Button>
            </Stack>
          </Stack>
        )}

        {step === 'SIMULATED_GATEWAY' && checkoutData && (
          <Stack spacing={2.25} sx={{ py: 0.5 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Chip
                icon={<LockOutlinedIcon fontSize="small" />}
                label="Stripe Checkout · Modo Simulado"
                color="info"
                size="small"
                sx={{ fontWeight: 700 }}
              />
              <Typography variant="h5" fontWeight={800} color="primary.main">
                ${Number(checkoutData.amount ?? 5).toFixed(2)} {checkoutData.currency || 'USD'}
              </Typography>
            </Stack>

            {checkoutData.benefitSummary && (
              <Alert severity="info" sx={{ borderRadius: 2 }}>
                {checkoutData.benefitSummary}
              </Alert>
            )}

            {/* Tarjeta demo */}
            <Paper
              variant="outlined"
              sx={{
                p: 2,
                borderRadius: 2.5,
                background: 'linear-gradient(135deg, #1B2A4A 0%, #2A3F6D 100%)',
                color: '#FFFFFF',
              }}
            >
              <Stack spacing={1.5}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.75)', fontWeight: 700 }}>
                    TARJETA DE PRUEBA STRIPE
                  </Typography>
                  <Typography variant="subtitle2" fontWeight={800}>
                    VISA
                  </Typography>
                </Stack>
                <Typography variant="h6" sx={{ letterSpacing: '0.16em', fontWeight: 700, color: '#FFFFFF' }}>
                  •••• •••• •••• 4242
                </Typography>
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.85)' }}>
                    EXP: 12/28
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.85)' }}>
                    CVC: 424
                  </Typography>
                </Stack>
              </Stack>
            </Paper>

            {/* Destinos de notificación registrados */}
            <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 2, bgcolor: 'background.default' }}>
              <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                DESTINOS REGISTRADOS PARA ALERTAS
              </Typography>
              <Stack spacing={0.75}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <EmailOutlinedIcon fontSize="small" color="primary" />
                  <Typography variant="body2" fontWeight={600}>
                    {checkoutData.registeredEmail || currentUser?.email || 'Correo de usuario'}
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={1} alignItems="center">
                  <SmsOutlinedIcon fontSize="small" color="info" />
                  <Typography variant="body2" fontWeight={600}>
                    {checkoutData.registeredPhone || 'Sin número celular registrado'}
                  </Typography>
                </Stack>
              </Stack>
            </Paper>

            <Divider />

            <Stack spacing={1.25}>
              <Button
                variant="contained"
                color="primary"
                size="large"
                fullWidth
                disabled={submitting}
                onClick={() => handleConfirm(true)}
                sx={{ fontWeight: 800, py: 1.25, borderRadius: 2 }}
              >
                {submitting ? (
                  <CircularProgress size={22} sx={{ color: '#fff' }} />
                ) : (
                  `Pagar $${Number(checkoutData.amount ?? 5).toFixed(2)} ${checkoutData.currency || 'USD'} (Simular Éxito)`
                )}
              </Button>

              <Button
                variant="outlined"
                color="error"
                fullWidth
                disabled={submitting}
                onClick={() => handleConfirm(false)}
                sx={{ fontWeight: 700, borderRadius: 2 }}
              >
                Simular Rechazo
              </Button>
            </Stack>
          </Stack>
        )}

        {step === 'SUCCESS' && confirmResult && (
          <Stack spacing={2} sx={{ py: 1 }}>
            <Alert
              severity="success"
              icon={<CheckCircleOutlineIcon />}
              sx={{ borderRadius: 2 }}
            >
              <Typography variant="subtitle2" fontWeight={800}>
                ¡Seguimiento en Tiempo Real Activo!
              </Typography>
              <Typography variant="body2" sx={{ mt: 0.5 }}>
                {confirmResult.notificationMessage}
              </Typography>
            </Alert>

            {Array.isArray(confirmResult.initialAlerts) && confirmResult.initialAlerts.length > 0 && (
              <Box>
                <Typography variant="subtitle2" fontWeight={700} color="secondary.main" sx={{ mb: 1 }}>
                  Primeras alertas enviadas ({confirmResult.initialAlerts.length})
                </Typography>
                <Stack spacing={1.25}>
                  {confirmResult.initialAlerts.map((alert, idx) => (
                    <AlertItemCard
                      key={alert.alertId || alert.id || `initial-alert-${idx}`}
                      alert={alert}
                    />
                  ))}
                </Stack>
              </Box>
            )}
          </Stack>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 1.5 }}>
        <Button onClick={onClose} disabled={submitting} variant={step === 'SUCCESS' ? 'contained' : 'text'}>
          {step === 'SUCCESS' ? 'Listo' : 'Cancelar'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default StripePaymentModal;

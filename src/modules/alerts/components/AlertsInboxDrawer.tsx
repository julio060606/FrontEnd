import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Drawer,
  FormControlLabel,
  IconButton,
  Stack,
  Switch,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import RefreshIcon from '@mui/icons-material/Refresh';
import BoltIcon from '@mui/icons-material/Bolt';
import { alertService } from '@/services/alertService';
import { FlightAlert, TripTrackingStatus } from '@/types/alert.types';
import AlertItemCard from './AlertItemCard';

export interface AlertsInboxDrawerProps {
  open: boolean;
  onClose: () => void;
  tripId?: string;
  tripLabel?: string;
  onSimulateEventClick?: (tripId: string) => void;
}

export const AlertsInboxDrawer: React.FC<AlertsInboxDrawerProps> = ({
  open,
  onClose,
  tripId,
  tripLabel,
  onSimulateEventClick,
}) => {
  const [alerts, setAlerts] = useState<FlightAlert[]>([]);
  const [trackingStatus, setTrackingStatus] = useState<TripTrackingStatus | null>(null);
  const [unreadOnly, setUnreadOnly] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadAlerts = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    setError(null);
    try {
      const [fetchedAlerts, fetchedTracking] = await Promise.all([
        alertService.getAlerts({ tripId, unreadOnly }),
        tripId ? alertService.getTripTrackingStatus(tripId).catch(() => null) : Promise.resolve(null),
      ]);
      setAlerts(fetchedAlerts);
      setTrackingStatus(fetchedTracking);
    } catch (err: any) {
      setError(err?.message || 'No se pudieron cargar las notificaciones.');
    } finally {
      setLoading(false);
    }
  }, [open, tripId, unreadOnly]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  useEffect(() => {
    if (!open) return;
    const handleAlertsChange = () => {
      loadAlerts();
    };
    window.addEventListener('chasquifly:alerts-change', handleAlertsChange);
    return () => window.removeEventListener('chasquifly:alerts-change', handleAlertsChange);
  }, [open, loadAlerts]);

  const handleMarkAsRead = async (alertId: string) => {
    setMarkingId(alertId);
    try {
      await alertService.markAsRead(alertId);
      setAlerts((prev) =>
        unreadOnly
          ? prev.filter((a) => (a.alertId || a.id) !== alertId)
          : prev.map((a) => ((a.alertId || a.id) === alertId ? { ...a, isRead: true } : a))
      );
    } catch (err: any) {
      setError(err?.message || 'No se pudo marcar como leída.');
    } finally {
      setMarkingId(null);
    }
  };

  const handleMarkAllAsRead = async () => {
    setMarkingAll(true);
    try {
      await alertService.markAllAsRead();
      setAlerts((prev) => (unreadOnly ? [] : prev.map((a) => ({ ...a, isRead: true }))));
    } catch (err: any) {
      setError(err?.message || 'No se pudieron marcar todas como leídas.');
    } finally {
      setMarkingAll(false);
    }
  };

  const hasUnread = alerts.some((a) => !a.isRead);

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{
        sx: {
          width: { xs: '100%', sm: 440 },
          p: 2.5,
          bgcolor: 'background.default',
        },
      }}
    >
      <Stack spacing={2} sx={{ height: '100%' }}>
        {/* Header */}
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Stack direction="row" spacing={1} alignItems="center">
            <NotificationsActiveIcon color="primary" />
            <Box>
              <Typography variant="h6" fontWeight={800} color="secondary.main">
                {tripLabel ? `Alertas · ${tripLabel}` : 'Bandeja de Alertas'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Notificaciones en tiempo real por Correo y SMS
              </Typography>
            </Box>
          </Stack>
          <IconButton onClick={onClose} aria-label="Cerrar bandeja de alertas">
            <CloseIcon />
          </IconButton>
        </Stack>

        {/* Estado de tracking del viaje si aplica */}
        {trackingStatus && (
          <Alert
            severity={trackingStatus.personalizedTracking ? 'success' : 'info'}
            sx={{ borderRadius: 2 }}
          >
            <Stack spacing={0.5}>
              <Stack direction="row" spacing={1} alignItems="center">
                <Chip
                  size="small"
                  label={
                    trackingStatus.personalizedTracking
                      ? 'Seguimiento en Tiempo Real Activo'
                      : trackingStatus.trackingStatus || 'INACTIVE'
                  }
                  color={trackingStatus.personalizedTracking ? 'success' : 'default'}
                  sx={{ fontWeight: 700 }}
                />
              </Stack>
              {trackingStatus.trackingInfoMessage && (
                <Typography variant="caption" sx={{ display: 'block', mt: 0.5 }}>
                  {trackingStatus.trackingInfoMessage}
                </Typography>
              )}
              {(trackingStatus.notifyEmail || trackingStatus.notifyPhone) && (
                <Typography variant="caption" color="text.secondary">
                  Canales: {trackingStatus.notifyEmail || '—'} · {trackingStatus.notifyPhone || 'Sin celular'}
                </Typography>
              )}
            </Stack>
          </Alert>
        )}

        {/* Controles y filtros */}
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          flexWrap="wrap"
          sx={{ gap: 1 }}
        >
          <FormControlLabel
            control={
              <Switch
                size="small"
                color="primary"
                checked={unreadOnly}
                onChange={(e) => setUnreadOnly(e.target.checked)}
              />
            }
            label={<Typography variant="caption" fontWeight={600}>Solo no leídas</Typography>}
          />

          <Stack direction="row" spacing={1}>
            <IconButton size="small" onClick={loadAlerts} title="Actualizar alertas" disabled={loading}>
              <RefreshIcon fontSize="small" />
            </IconButton>
            {hasUnread && (
              <Button
                size="small"
                variant="outlined"
                startIcon={<DoneAllIcon />}
                disabled={markingAll}
                onClick={handleMarkAllAsRead}
                sx={{ fontSize: '0.75rem', fontWeight: 700 }}
              >
                Marcar todas
              </Button>
            )}
          </Stack>
        </Stack>

        {tripId && onSimulateEventClick && (
          <Button
            variant="contained"
            color="secondary"
            size="small"
            startIcon={<BoltIcon />}
            onClick={() => onSimulateEventClick(tripId)}
            sx={{ fontWeight: 700, borderRadius: 2 }}
          >
            Simular evento en tiempo real
          </Button>
        )}

        <Divider />

        {/* Contenido */}
        <Box sx={{ flex: 1, overflowY: 'auto', pr: 0.5 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
              {error}
            </Alert>
          )}

          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 5 }}>
              <CircularProgress size={32} />
            </Box>
          ) : alerts.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6, px: 2 }}>
              <NotificationsActiveIcon sx={{ fontSize: 44, color: 'text.disabled', mb: 1 }} />
              <Typography variant="subtitle2" fontWeight={700} color="text.secondary">
                {unreadOnly
                  ? 'No tienes alertas sin leer'
                  : 'Aún no hay notificaciones registradas'}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                Activa el seguimiento personalizado en tus viajes para recibir alertas en tiempo real por Email y SMS.
              </Typography>
            </Box>
          ) : (
            <Stack spacing={1.5}>
              {alerts.map((alert, idx) => (
                <AlertItemCard
                  key={alert.alertId || alert.id || `alert-${idx}`}
                  alert={alert}
                  onMarkAsRead={handleMarkAsRead}
                  marking={markingId === (alert.alertId || alert.id)}
                />
              ))}
            </Stack>
          )}
        </Box>
      </Stack>
    </Drawer>
  );
};

export default AlertsInboxDrawer;

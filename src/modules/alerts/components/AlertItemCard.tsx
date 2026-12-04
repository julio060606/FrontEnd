import React from 'react';
import {
  Box,
  Card,
  CardContent,
  Chip,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import SmsOutlinedIcon from '@mui/icons-material/SmsOutlined';
import DoneIcon from '@mui/icons-material/Done';
import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord';
import { FlightAlert } from '@/types/alert.types';

export interface AlertItemCardProps {
  alert: FlightAlert;
  onMarkAsRead?: (alertId: string) => void;
  marking?: boolean;
}

const formatSentAt = (sentAt?: string): string => {
  if (!sentAt) return '';
  const d = new Date(sentAt);
  if (isNaN(d.getTime())) return sentAt;
  return d.toLocaleString('es-PE', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const AlertItemCard: React.FC<AlertItemCardProps> = ({
  alert,
  onMarkAsRead,
  marking = false,
}) => {
  const alertId = alert.alertId || alert.id || '';
  const isSms = String(alert.channel || '').toUpperCase() === 'SMS';
  const recipient = isSms
    ? alert.recipientPhone || 'Celular registrado'
    : alert.recipientEmail || 'Correo registrado';

  return (
    <Card
      variant="outlined"
      sx={{
        borderRadius: 2.5,
        borderColor: alert.isRead ? 'divider' : 'primary.main',
        bgcolor: alert.isRead ? 'background.paper' : 'rgba(160, 27, 45, 0.03)',
        transition: 'all 0.2s ease',
      }}
    >
      <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
        <Stack spacing={1}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
              <Chip
                size="small"
                icon={isSms ? <SmsOutlinedIcon fontSize="small" /> : <EmailOutlinedIcon fontSize="small" />}
                label={isSms ? 'SMS' : 'EMAIL'}
                color={isSms ? 'info' : 'primary'}
                variant={alert.isRead ? 'outlined' : 'filled'}
                sx={{ fontWeight: 700, height: 24 }}
              />
              {!alert.isRead && (
                <Chip
                  size="small"
                  icon={<FiberManualRecordIcon sx={{ fontSize: '10px !important' }} />}
                  label="Nueva"
                  color="error"
                  variant="outlined"
                  sx={{ height: 22, fontSize: '0.7rem', fontWeight: 700 }}
                />
              )}
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                {recipient}
              </Typography>
            </Stack>

            <Stack direction="row" spacing={0.5} alignItems="center">
              {alert.sentAt && (
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                  {formatSentAt(alert.sentAt)}
                </Typography>
              )}
              {!alert.isRead && onMarkAsRead && alertId && (
                <Tooltip title="Marcar como leída">
                  <span>
                    <IconButton
                      size="small"
                      color="primary"
                      disabled={marking}
                      onClick={() => onMarkAsRead(alertId)}
                      aria-label="Marcar alerta como leída"
                    >
                      <DoneIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
              )}
            </Stack>
          </Stack>

          {alert.subject && (
            <Typography variant="subtitle2" fontWeight={700} color="secondary.main">
              {alert.subject}
            </Typography>
          )}

          <Box
            sx={{
              p: 1.25,
              borderRadius: 1.5,
              bgcolor: 'background.default',
              border: '1px solid',
              borderColor: 'divider',
            }}
          >
            <Typography variant="body2" color="text.primary" sx={{ fontSize: '0.84rem', lineHeight: 1.45 }}>
              {alert.messagePayload}
            </Typography>
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
};

export default AlertItemCard;

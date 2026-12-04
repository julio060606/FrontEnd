import React from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import BoltIcon from '@mui/icons-material/Bolt';
import LockOpenIcon from '@mui/icons-material/LockOpen';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import SmsOutlinedIcon from '@mui/icons-material/SmsOutlined';
import { UserTrip } from '@/services/tripService';
import { resolveAirlineBookingUrl } from '@/services/flightDetailService';

export interface TripCardProps {
  trip: UserTrip;
  onActivateTracking: (trip: UserTrip) => void;
  onViewAlerts: (trip: UserTrip) => void;
  onSimulateEvent: (trip: UserTrip) => void;
  onDeleteTrip?: (tripId: string) => void;
  compact?: boolean;
}

export const TripCard: React.FC<TripCardProps> = ({
  trip,
  onActivateTracking,
  onViewAlerts,
  onSimulateEvent,
  onDeleteTrip,
  compact = false,
}) => {
  const isTracked = trip.personalizedTracking === true;
  const depDate = trip.flight?.departureTime ? new Date(trip.flight.departureTime) : null;
  const formattedDate =
    depDate && !isNaN(depDate.getTime())
      ? depDate.toLocaleDateString('es-PE', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

  const departureDateIso =
    typeof trip.flight?.departureTime === 'string' && /^\d{4}-\d{2}-\d{2}/.test(trip.flight.departureTime)
      ? trip.flight.departureTime.slice(0, 10)
      : depDate && !isNaN(depDate.getTime())
      ? depDate.toISOString().split('T')[0]
      : undefined;

  const airlineBookingUrl = resolveAirlineBookingUrl({
    airlineCode: trip.flight?.airline?.iataCode || (trip.flight?.airline as any)?.code,
    airlineName: trip.flight?.airline?.name,
    originIata: trip.flight?.origin?.iataCode,
    destinationIata: trip.flight?.destination?.iataCode,
    departureDate: departureDateIso,
  });

  return (
    <Card
      variant="outlined"
      sx={{
        borderRadius: 3,
        borderColor: isTracked ? 'success.main' : 'divider',
        boxShadow: '0px 4px 16px rgba(0, 0, 0, 0.04)',
      }}
    >
      <CardContent sx={{ p: compact ? 2 : 2.75, '&:last-child': { pb: compact ? 2 : 2.75 } }}>
        <Stack spacing={1.5}>
          {/* Header Vuelo + Precio + Eliminar */}
          <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
            <Box>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                <Typography variant="subtitle1" fontWeight={800} color="secondary.main">
                  {trip.flight?.flightNumber || 'Vuelo'}
                </Typography>
                {trip.flight?.airline?.name && (
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                    · {trip.flight.airline.name}
                  </Typography>
                )}
                {isTracked && (
                  <Chip
                    size="small"
                    color="success"
                    icon={<CheckCircleIcon />}
                    label="Seguimiento en Tiempo Real Activo"
                    sx={{ fontWeight: 700 }}
                  />
                )}
              </Stack>

              <Typography variant="body2" color="text.primary" fontWeight={700} sx={{ mt: 0.75 }}>
                {trip.flight?.origin?.city || 'Origen'} ({trip.flight?.origin?.iataCode}) ➔{' '}
                {trip.flight?.destination?.city || 'Destino'} ({trip.flight?.destination?.iataCode})
              </Typography>

              {formattedDate && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                  Salida: {formattedDate}
                  {trip.flight?.gate ? ` · Puerta ${trip.flight.gate}` : ''}
                  {trip.flight?.terminal ? ` · Terminal ${trip.flight.terminal}` : ''}
                </Typography>
              )}
            </Box>

            <Stack direction="row" spacing={0.5} alignItems="center">
              {trip.flight?.basePrice !== undefined && trip.flight?.basePrice !== null && (
                <Typography variant="subtitle2" fontWeight={800} color="primary.main">
                  USD ${trip.flight.basePrice}
                </Typography>
              )}
              {onDeleteTrip && (
                <IconButton
                  size="small"
                  color="error"
                  onClick={() => onDeleteTrip(trip.tripId)}
                  title="Eliminar de Mis Viajes"
                  aria-label="Eliminar de Mis Viajes"
                >
                  <DeleteOutlineIcon fontSize="small" />
                </IconButton>
              )}
            </Stack>
          </Stack>

          {trip.notes && (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                display: 'block',
                fontStyle: 'italic',
                bgcolor: 'background.default',
                px: 1.25,
                py: 0.75,
                borderRadius: 1.5,
              }}
            >
              {trip.notes}
            </Typography>
          )}

          <Divider />

          {/* Bloque de Seguimiento Personalizado */}
          {isTracked ? (
            <Stack spacing={1.25}>
              <Alert severity="success" sx={{ borderRadius: 2, py: 0.75 }}>
                <Typography variant="caption" fontWeight={600} sx={{ display: 'block' }}>
                  {trip.trackingInfoMessage ||
                    'Seguimiento en tiempo real activo. Recibirás alertas inmediatas en tu correo y celular registrados.'}
                </Typography>
                {(trip.notifyEmail || trip.notifyPhone) && (
                  <Stack direction="row" spacing={2} flexWrap="wrap" sx={{ mt: 0.75 }}>
                    {trip.notifyEmail && (
                      <Stack direction="row" spacing={0.5} alignItems="center">
                        <EmailOutlinedIcon sx={{ fontSize: 14 }} />
                        <Typography variant="caption" fontWeight={700}>
                          {trip.notifyEmail}
                        </Typography>
                      </Stack>
                    )}
                    {trip.notifyPhone && (
                      <Stack direction="row" spacing={0.5} alignItems="center">
                        <SmsOutlinedIcon sx={{ fontSize: 14 }} />
                        <Typography variant="caption" fontWeight={700}>
                          {trip.notifyPhone}
                        </Typography>
                      </Stack>
                    )}
                  </Stack>
                )}
              </Alert>

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                <Button
                  variant="outlined"
                  color="primary"
                  size="small"
                  fullWidth
                  startIcon={<NotificationsActiveIcon />}
                  onClick={() => onViewAlerts(trip)}
                  sx={{ fontWeight: 700, borderRadius: 1.5 }}
                >
                  Ver alertas
                </Button>
                <Button
                  variant="contained"
                  color="secondary"
                  size="small"
                  fullWidth
                  startIcon={<BoltIcon />}
                  onClick={() => onSimulateEvent(trip)}
                  sx={{ fontWeight: 700, borderRadius: 1.5 }}
                >
                  Simular evento en tiempo real
                </Button>
              </Stack>
            </Stack>
          ) : (
            <Stack spacing={1.25}>
              <Alert severity="info" sx={{ borderRadius: 2, py: 0.75 }}>
                <Typography variant="caption" fontWeight={600}>
                  {trip.trackingInfoMessage ||
                    'Adquiere el seguimiento personalizado por $5.00 USD para recibir alertas en tiempo real por Email y SMS.'}
                </Typography>
              </Alert>

              <Button
                variant="contained"
                color="primary"
                size="small"
                fullWidth
                startIcon={<LockOpenIcon />}
                onClick={() => onActivateTracking(trip)}
                sx={{ fontWeight: 700, py: 1, borderRadius: 1.5 }}
              >
                Activar Seguimiento Personalizado ($5.00 USD)
              </Button>
            </Stack>
          )}

          {/* Enlace oficial de aerolínea */}
          <Button
            component="a"
            href={airlineBookingUrl}
            target="_blank"
            rel="noopener noreferrer"
            variant="text"
            color="secondary"
            size="small"
            fullWidth
            endIcon={
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                <polyline points="15 3 21 3 21 9" />
                <line x1="10" y1="14" x2="21" y2="3" />
              </svg>
            }
            sx={{ fontWeight: 700, fontSize: '0.8rem' }}
          >
            Ir al sitio de la aerolínea
          </Button>
        </Stack>
      </CardContent>
    </Card>
  );
};

export default TripCard;

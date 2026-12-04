import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Container,
  Grid,
  Typography,
  Stack,
  Breadcrumbs,
  Link,
  Skeleton,
  Snackbar,
  Alert,
  Paper,
  Button,
  Chip,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import BoltIcon from '@mui/icons-material/Bolt';
import LockOpenIcon from '@mui/icons-material/LockOpen';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import SmsOutlinedIcon from '@mui/icons-material/SmsOutlined';
import FlightDetailHeader from '../components/FlightDetailHeader';
import FlightAmenitiesAndPolicies from '../components/FlightAmenitiesAndPolicies';
import FareSummary from '../components/FareSummary';
import AlternativeFlights from '../components/AlternativeFlights';
import { flightDetailService } from '../../../services/flightDetailService';
import { tripService, UserTrip } from '../../../services/tripService';
import { authService } from '../../../services/authService';
import { FlightDetail, AlternativeFlight } from '../../../types/flightDetail.types';
import { StripePaymentModal, SimulateEventModal } from '../../trips';
import { AlertsInboxDrawer } from '../../alerts';

export interface FlightDetailPageProps {
  flightId?: string;
  onNavigateBack?: () => void;
}

export const FlightDetailPage: React.FC<FlightDetailPageProps> = ({
  flightId: propFlightId,
  onNavigateBack,
}) => {
  const { id: routeFlightId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const activeFlightId = routeFlightId || propFlightId || 'la-2045-detail';

  const [flight, setFlight] = useState<FlightDetail | null>(null);
  const [matchingTrip, setMatchingTrip] = useState<UserTrip | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [paymentModalOpen, setPaymentModalOpen] = useState<boolean>(false);
  const [simulatorOpen, setSimulatorOpen] = useState<boolean>(false);
  const [alertsDrawerOpen, setAlertsDrawerOpen] = useState<boolean>(false);

  const [snackbarOpen, setSnackbarOpen] = useState<boolean>(false);
  const [snackbarMessage, setSnackbarMessage] = useState<string>('');
  const [snackbarSeverity, setSnackbarSeverity] = useState<'success' | 'info' | 'warning' | 'error'>('success');

  const syncMatchingTrip = useCallback(async (loadedFlight?: FlightDetail | null) => {
    if (!authService.isAuthenticated()) {
      setMatchingTrip(null);
      return;
    }
    try {
      const trips = await tripService.getUserTrips();
      const targetId = loadedFlight?.id || activeFlightId;
      const targetNumber = loadedFlight?.flightNumber;
      const found = trips.find(
        (t) =>
          t.flight?.flightId === targetId ||
          t.flight?.flightId === activeFlightId ||
          (targetNumber && t.flight?.flightNumber === targetNumber)
      );
      setMatchingTrip(found || null);
    } catch {
      // ignore trip sync failure
    }
  }, [activeFlightId]);

  useEffect(() => {
    let isMounted = true;

    const loadFlightDetails = async () => {
      try {
        setIsLoading(true);
        const data = await flightDetailService.getFlightDetailById(activeFlightId);
        if (isMounted) {
          setFlight(data);
          await syncMatchingTrip(data);
        }
      } catch (error) {
        console.error('Error al cargar detalle del vuelo:', error);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    loadFlightDetails();

    return () => {
      isMounted = false;
    };
  }, [activeFlightId, syncMatchingTrip]);

  useEffect(() => {
    const handleTripsChange = () => {
      syncMatchingTrip(flight);
    };
    window.addEventListener('chasquifly:trips-change', handleTripsChange);
    window.addEventListener('chasquifly:auth-change', handleTripsChange);
    return () => {
      window.removeEventListener('chasquifly:trips-change', handleTripsChange);
      window.removeEventListener('chasquifly:auth-change', handleTripsChange);
    };
  }, [flight, syncMatchingTrip]);

  const handleSelectAlternative = (alt: AlternativeFlight) => {
    navigate(`/flights/${alt.id}`);
  };

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setSnackbarMessage('¡Enlace del vuelo copiado al portapapeles!');
      setSnackbarSeverity('info');
      setSnackbarOpen(true);
    }
  };

  const handleSaveToTrips = async () => {
    const user = authService.getCurrentUser();
    if (!user) {
      setSnackbarMessage('Debes iniciar sesión para guardar vuelos en tu itinerario personal.');
      setSnackbarSeverity('warning');
      setSnackbarOpen(true);
      window.dispatchEvent(new CustomEvent('chasquifly:open-login'));
      return;
    }

    try {
      const flightLabel = flight ? `${flight.flightNumber} (${flight.originIata} ➔ ${flight.destinationIata})` : 'Vuelo';
      await tripService.saveTrip(activeFlightId, `Vuelo guardado: ${flightLabel}`);
      await syncMatchingTrip(flight);
      setSnackbarMessage(`¡${flightLabel} guardado en Mis Viajes exitosamente!`);
      setSnackbarSeverity('success');
      setSnackbarOpen(true);
    } catch (err: any) {
      console.error('Error al guardar viaje:', err);
      setSnackbarMessage(err.message || 'No se pudo guardar el vuelo en Mis Viajes.');
      setSnackbarSeverity('error');
      setSnackbarOpen(true);
    }
  };

  const handleActivatePersonalizedTracking = () => {
    if (!authService.isAuthenticated()) {
      navigate('/login');
      return;
    }
    setPaymentModalOpen(true);
  };

  const flightLabel = flight
    ? `${flight.flightNumber} (${flight.originIata} ➔ ${flight.destinationIata})`
    : 'Vuelo';
  const isTrackingActive = matchingTrip?.personalizedTracking === true;

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      {/* Contenido Principal */}
      <Box component="main" sx={{ flexGrow: 1, py: { xs: 3, md: 5 }, px: { xs: 2, sm: 4, lg: 8 } }}>
        <Container maxWidth="xl" disableGutters>
          {/* Breadcrumbs de Navegación */}
          <Breadcrumbs
            separator="›"
            aria-label="breadcrumb"
            sx={{
              mb: { xs: 3, md: 4 },
              '& .MuiBreadcrumbs-separator': { color: 'text.secondary', fontSize: '1rem' },
            }}
          >
            <Link
              underline="hover"
              color="text.secondary"
              onClick={() => navigate('/')}
              sx={{ fontSize: '0.8125rem', fontWeight: 500, cursor: 'pointer' }}
            >
              Inicio
            </Link>
            <Link
              underline="hover"
              color="text.secondary"
              onClick={() => {
                if (onNavigateBack) onNavigateBack();
                else navigate('/flights');
              }}
              sx={{ fontSize: '0.8125rem', fontWeight: 500, cursor: 'pointer' }}
            >
              Resultados de búsqueda
            </Link>
            <Typography color="primary.main" sx={{ fontSize: '0.8125rem', fontWeight: 600 }}>
              {flight ? `Detalle ${flight.flightNumber}` : 'Detalle del vuelo'}
            </Typography>
          </Breadcrumbs>

          {isLoading || !flight ? (
            <Grid container spacing={4}>
              <Grid item xs={12} lg={8}>
                <Skeleton variant="rounded" height={280} sx={{ borderRadius: 4, mb: 3 }} />
                <Skeleton variant="rounded" height={220} sx={{ borderRadius: 4 }} />
              </Grid>
              <Grid item xs={12} lg={4}>
                <Skeleton variant="rounded" height={360} sx={{ borderRadius: 4 }} />
              </Grid>
            </Grid>
          ) : (
            <Stack spacing={4}>
              {/* Layout Superior: Detalles + Resumen de Tarifa */}
              <Grid container spacing={{ xs: 3, lg: 4 }} alignItems="flex-start">
                {/* Columna Izquierda: Información de Vuelo, Seguimiento Personalizado & Políticas */}
                <Grid item xs={12} lg={7.5} xl={8}>
                  <Stack spacing={3}>
                    <FlightDetailHeader flight={flight} />

                    {/* Tarjeta de Seguimiento Personalizado en Tiempo Real */}
                    <Paper
                      elevation={0}
                      sx={{
                        p: { xs: 2.5, sm: 3 },
                        borderRadius: 4,
                        border: 1,
                        borderColor: isTrackingActive ? 'success.main' : 'divider',
                        bgcolor: 'background.paper',
                        boxShadow: '0px 4px 20px rgba(0, 0, 0, 0.05)',
                      }}
                    >
                      <Stack spacing={2}>
                        <Stack
                          direction={{ xs: 'column', sm: 'row' }}
                          justifyContent="space-between"
                          alignItems={{ xs: 'flex-start', sm: 'center' }}
                          spacing={1}
                        >
                          <Stack direction="row" spacing={1} alignItems="center">
                            <NotificationsActiveIcon color={isTrackingActive ? 'success' : 'primary'} />
                            <Typography variant="h4" fontWeight={800} color="secondary.main">
                              Seguimiento Personalizado en Tiempo Real
                            </Typography>
                          </Stack>

                          {isTrackingActive ? (
                            <Chip
                              color="success"
                              icon={<CheckCircleIcon />}
                              label="Seguimiento en Tiempo Real Activo"
                              sx={{ fontWeight: 700 }}
                            />
                          ) : (
                            <Chip
                              color="primary"
                              variant="outlined"
                              label="$5.00 USD · Pago único"
                              sx={{ fontWeight: 700 }}
                            />
                          )}
                        </Stack>

                        {isTrackingActive && matchingTrip ? (
                          <>
                            <Alert severity="success" sx={{ borderRadius: 2 }}>
                              <Typography variant="body2" fontWeight={600}>
                                {matchingTrip.trackingInfoMessage ||
                                  'Tu seguimiento personalizado está activo. Recibirás alertas inmediatas por correo y SMS.'}
                              </Typography>
                              {(matchingTrip.notifyEmail || matchingTrip.notifyPhone) && (
                                <Stack direction="row" spacing={2.5} flexWrap="wrap" sx={{ mt: 1 }}>
                                  {matchingTrip.notifyEmail && (
                                    <Stack direction="row" spacing={0.5} alignItems="center">
                                      <EmailOutlinedIcon fontSize="small" />
                                      <Typography variant="caption" fontWeight={700}>
                                        {matchingTrip.notifyEmail}
                                      </Typography>
                                    </Stack>
                                  )}
                                  {matchingTrip.notifyPhone && (
                                    <Stack direction="row" spacing={0.5} alignItems="center">
                                      <SmsOutlinedIcon fontSize="small" />
                                      <Typography variant="caption" fontWeight={700}>
                                        {matchingTrip.notifyPhone}
                                      </Typography>
                                    </Stack>
                                  )}
                                </Stack>
                              )}
                            </Alert>

                            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                              <Button
                                variant="outlined"
                                color="primary"
                                startIcon={<NotificationsActiveIcon />}
                                onClick={() => setAlertsDrawerOpen(true)}
                                sx={{ fontWeight: 700, borderRadius: 2 }}
                              >
                                Ver alertas
                              </Button>
                              <Button
                                variant="contained"
                                color="secondary"
                                startIcon={<BoltIcon />}
                                onClick={() => setSimulatorOpen(true)}
                                sx={{ fontWeight: 700, borderRadius: 2 }}
                              >
                                Simular evento en tiempo real
                              </Button>
                            </Stack>
                          </>
                        ) : (
                          <>
                            <Typography variant="body2" color="text.secondary">
                              {matchingTrip?.trackingInfoMessage ||
                                'Adquiere el seguimiento personalizado por $5.00 USD para recibir notificaciones instantáneas por Email y SMS ante cambios de puerta, embarque, demoras o cancelaciones.'}
                            </Typography>

                            <Box>
                              <Button
                                variant="contained"
                                color="primary"
                                size="large"
                                startIcon={<LockOpenIcon />}
                                onClick={handleActivatePersonalizedTracking}
                                sx={{ fontWeight: 700, borderRadius: 2 }}
                              >
                                Activar Seguimiento Personalizado ($5.00 USD)
                              </Button>
                            </Box>
                          </>
                        )}
                      </Stack>
                    </Paper>

                    <FlightAmenitiesAndPolicies items={flight.amenitiesAndPolicies} />
                  </Stack>
                </Grid>

                {/* Columna Derecha: Tarjeta de Resumen de Tarifa y Redirección */}
                <Grid item xs={12} lg={4.5} xl={4}>
                  <FareSummary
                    fareSummary={flight.fareSummary}
                    airlineName={flight.airline.name}
                    externalBookingUrl={flight.externalBookingUrl}
                    onShareClick={handleShare}
                    onSaveToTripsClick={handleSaveToTrips}
                  />
                </Grid>
              </Grid>

              {/* Layout Inferior: Vuelos Alternativos Recomendados */}
              <Box sx={{ pt: { xs: 2, md: 3 } }}>
                <AlternativeFlights
                  alternatives={flight.alternatives}
                  onSelectAlternative={handleSelectAlternative}
                />
              </Box>
            </Stack>
          )}
        </Container>
      </Box>

      {/* Modal de Pago Stripe ($5.00 USD) */}
      <StripePaymentModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        tripId={matchingTrip?.tripId}
        flightId={matchingTrip ? undefined : flight?.id || activeFlightId}
        flightLabel={flightLabel}
        initialPhone={matchingTrip?.notifyPhone}
        onActivated={(res) => {
          syncMatchingTrip(flight);
          setSnackbarMessage(res.notificationMessage || '¡Seguimiento en tiempo real activado!');
          setSnackbarSeverity('success');
          setSnackbarOpen(true);
        }}
      />

      {/* Modal Simular Evento */}
      {matchingTrip && (
        <SimulateEventModal
          open={simulatorOpen}
          onClose={() => setSimulatorOpen(false)}
          tripId={matchingTrip.tripId}
          flightLabel={flightLabel}
          onSimulated={(msg) => {
            setSnackbarMessage(msg);
            setSnackbarSeverity('success');
            setSnackbarOpen(true);
          }}
          onPaymentRequired={() => {
            setSimulatorOpen(false);
            setPaymentModalOpen(true);
          }}
        />
      )}

      {/* Drawer Alertas del Vuelo */}
      {matchingTrip && (
        <AlertsInboxDrawer
          open={alertsDrawerOpen}
          onClose={() => setAlertsDrawerOpen(false)}
          tripId={matchingTrip.tripId}
          tripLabel={flightLabel}
          onSimulateEventClick={() => {
            setAlertsDrawerOpen(false);
            setSimulatorOpen(true);
          }}
        />
      )}

      {/* Feedback Snackbar */}
      <Snackbar
        open={snackbarOpen}
        autoHideDuration={4000}
        onClose={() => setSnackbarOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setSnackbarOpen(false)}
          severity={snackbarSeverity}
          sx={{ width: '100%', borderRadius: 2, boxShadow: 3 }}
        >
          {snackbarMessage}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default FlightDetailPage;

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Grid,
  Paper,
  Skeleton,
  Snackbar,
  Stack,
  Typography,
} from '@mui/material';
import FlightTakeoffIcon from '@mui/icons-material/FlightTakeoff';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import PhoneIphoneIcon from '@mui/icons-material/PhoneIphone';
import BookmarkBorderIcon from '@mui/icons-material/BookmarkBorder';
import SearchIcon from '@mui/icons-material/Search';
import { authService } from '@/services/authService';
import { tripService, UserTrip } from '@/services/tripService';
import { paymentService } from '@/services/paymentService';
import { userService } from '@/services/userService';
import { ConfirmPaymentResponseData } from '@/types/payment.types';
import { UserMeProfile } from '@/types/user.types';
import TripCard from '../components/TripCard';
import StripePaymentModal from '../components/StripePaymentModal';
import SimulateEventModal from '../components/SimulateEventModal';
import AlertsInboxDrawer from '@/modules/alerts/components/AlertsInboxDrawer';
import AlertItemCard from '@/modules/alerts/components/AlertItemCard';

export const MyTripsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isAuthenticated = authService.isAuthenticated();

  const [trips, setTrips] = useState<UserTrip[]>([]);
  const [profile, setProfile] = useState<UserMeProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [confirmingStripeReturn, setConfirmingStripeReturn] = useState<boolean>(false);
  const [liveReturnResult, setLiveReturnResult] = useState<ConfirmPaymentResponseData | null>(null);
  const [paymentBannerError, setPaymentBannerError] = useState<string | null>(null);

  // Modales y drawers
  const [paymentModalTrip, setPaymentModalTrip] = useState<UserTrip | null>(null);
  const [simulatorTrip, setSimulatorTrip] = useState<UserTrip | null>(null);
  const [alertsDrawerTrip, setAlertsDrawerTrip] = useState<UserTrip | null>(null);
  const [globalAlertsOpen, setGlobalAlertsOpen] = useState<boolean>(false);

  const [snackbar, setSnackbar] = useState<{
    open: boolean;
    message: string;
    severity: 'success' | 'info' | 'warning' | 'error';
  }>({ open: false, message: '', severity: 'success' });

  const processedStripeSessionRef = useRef<string | null>(null);

  const loadTripsAndProfile = useCallback(async () => {
    if (!authService.isAuthenticated()) {
      setTrips([]);
      setProfile(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [fetchedTrips, fetchedProfile] = await Promise.all([
        tripService.getUserTrips(),
        userService.getMe().catch(() => null),
      ]);
      setTrips(fetchedTrips);
      if (fetchedProfile) setProfile(fetchedProfile);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTripsAndProfile();

    const handleRefresh = () => {
      loadTripsAndProfile();
    };
    window.addEventListener('chasquifly:trips-change', handleRefresh);
    window.addEventListener('chasquifly:auth-change', handleRefresh);
    return () => {
      window.removeEventListener('chasquifly:trips-change', handleRefresh);
      window.removeEventListener('chasquifly:auth-change', handleRefresh);
    };
  }, [loadTripsAndProfile]);

  // Manejar retorno de Stripe Checkout LIVE (?payment=success&session_id=... o ?payment=cancel)
  useEffect(() => {
    const paymentStatus = searchParams.get('payment');
    const sessionId = searchParams.get('session_id');

    if (!paymentStatus) return;

    if (paymentStatus === 'cancel') {
      setPaymentBannerError('El pago en Stripe fue cancelado. Tu viaje aún no tiene seguimiento activo.');
      setSearchParams({}, { replace: true });
      return;
    }

    if (paymentStatus === 'success' && sessionId && authService.isAuthenticated()) {
      if (processedStripeSessionRef.current === sessionId) return;
      processedStripeSessionRef.current = sessionId;

      const confirmLiveCheckout = async () => {
        setConfirmingStripeReturn(true);
        setPaymentBannerError(null);
        try {
          const pending = paymentService.getPendingSession(sessionId);
          const result = await paymentService.confirmPayment({
            paymentId: pending?.paymentId,
            stripeSessionId: sessionId,
            simulateSuccess: true,
          });
          setLiveReturnResult(result);
          await loadTripsAndProfile();
        } catch (err: any) {
          setPaymentBannerError(
            err?.message || 'No se pudo confirmar el pago de Stripe. Contacta soporte si el cargo fue aplicado.'
          );
        } finally {
          setConfirmingStripeReturn(false);
          setSearchParams({}, { replace: true });
        }
      };

      confirmLiveCheckout();
    }
  }, [searchParams, setSearchParams, loadTripsAndProfile]);

  const handleActivateTracking = (trip: UserTrip) => {
    if (!authService.isAuthenticated()) {
      navigate('/login');
      return;
    }
    setPaymentModalTrip(trip);
  };

  const handleDeleteTrip = async (tripId: string) => {
    try {
      await tripService.deleteTrip(tripId);
      setTrips((prev) => prev.filter((t) => t.tripId !== tripId));
      setSnackbar({
        open: true,
        message: 'Vuelo eliminado de Mis Vuelos.',
        severity: 'info',
      });
    } catch {
      setSnackbar({
        open: true,
        message: 'No se pudo eliminar el viaje.',
        severity: 'error',
      });
    }
  };

  const formatTripLabel = (trip: UserTrip): string => {
    const fn = trip.flight?.flightNumber || 'Vuelo';
    const orig = trip.flight?.origin?.iataCode || '';
    const dest = trip.flight?.destination?.iataCode || '';
    return orig && dest ? `${fn} (${orig} ➔ ${dest})` : fn;
  };

  const currentUser = authService.getCurrentUser();
  const displayEmail = profile?.email || currentUser?.email || '';
  const displayPhone = profile?.phone ?? currentUser?.phone ?? '';

  return (
    <Box sx={{ minHeight: '85vh', bgcolor: 'background.default', py: { xs: 4, md: 6 } }}>
      <Container maxWidth="lg">
        <Stack spacing={3.5}>
          {/* Header de página */}
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            spacing={2}
          >
            <Stack direction="row" spacing={1.5} alignItems="center">
              <FlightTakeoffIcon color="primary" sx={{ fontSize: 36 }} />
              <Box>
                <Typography variant="h1" sx={{ fontSize: { xs: '1.7rem', md: '2.1rem' }, color: 'secondary.main' }}>
                  Mis Vuelos
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Gestiona tus itinerarios guardados, activa seguimiento en tiempo real y revisa tus alertas Email/SMS.
                </Typography>
              </Box>
            </Stack>

            {isAuthenticated && (
              <Stack direction="row" spacing={1.25} flexWrap="wrap">
                <Button
                  variant="outlined"
                  color="secondary"
                  startIcon={<PhoneIphoneIcon />}
                  onClick={() => navigate('/perfil')}
                  sx={{ fontWeight: 700, borderRadius: 2 }}
                >
                  {displayPhone ? `Celular: ${displayPhone}` : 'Registrar celular'}
                </Button>
                <Button
                  variant="contained"
                  color="primary"
                  startIcon={<NotificationsActiveIcon />}
                  onClick={() => setGlobalAlertsOpen(true)}
                  sx={{ fontWeight: 700, borderRadius: 2 }}
                >
                  Todas mis alertas
                </Button>
              </Stack>
            )}
          </Stack>

          {/* Confirmando pago Live */}
          {confirmingStripeReturn && (
            <Alert severity="info" icon={<CircularProgress size={20} />} sx={{ borderRadius: 2.5 }}>
              Confirmando pago con Stripe y activando seguimiento personalizado...
            </Alert>
          )}

          {/* Error retorno Stripe */}
          {paymentBannerError && (
            <Alert severity="warning" onClose={() => setPaymentBannerError(null)} sx={{ borderRadius: 2.5 }}>
              {paymentBannerError}
            </Alert>
          )}

          {/* Éxito retorno Stripe Live */}
          {liveReturnResult && liveReturnResult.personalizedTrackingActive && (
            <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3, borderColor: 'success.main' }}>
              <Stack spacing={2}>
                <Alert
                  severity="success"
                  onClose={() => setLiveReturnResult(null)}
                  sx={{ borderRadius: 2 }}
                >
                  <Typography variant="subtitle2" fontWeight={800}>
                    ¡Seguimiento en Tiempo Real Activo!
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 0.25 }}>
                    {liveReturnResult.notificationMessage}
                  </Typography>
                </Alert>
                {liveReturnResult.initialAlerts?.length > 0 && (
                  <Stack spacing={1}>
                    <Typography variant="caption" fontWeight={700} color="text.secondary">
                      Alertas iniciales generadas:
                    </Typography>
                    <Grid container spacing={1.5}>
                      {liveReturnResult.initialAlerts.map((alert, idx) => (
                        <Grid item xs={12} md={6} key={alert.alertId || alert.id || `live-init-${idx}`}>
                          <AlertItemCard alert={alert} />
                        </Grid>
                      ))}
                    </Grid>
                  </Stack>
                )}
              </Stack>
            </Paper>
          )}

          {/* Sin sesión */}
          {!isAuthenticated ? (
            <Paper sx={{ p: { xs: 3, md: 5 }, textAlign: 'center', borderRadius: 4 }}>
              <FlightTakeoffIcon sx={{ fontSize: 52, color: 'primary.main', mb: 1.5 }} />
              <Typography variant="h4" fontWeight={800} color="secondary.main" gutterBottom>
                Inicia sesión para ver tus vuelos guardados
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 480, mx: 'auto', mb: 3 }}>
                Guarda tus vuelos favoritos, activa el seguimiento personalizado por $5.00 USD y recibe notificaciones en tiempo real por correo y SMS.
              </Typography>
              <Button
                variant="contained"
                color="primary"
                size="large"
                onClick={() => navigate('/login')}
                sx={{ fontWeight: 700, borderRadius: 2 }}
              >
                Iniciar sesión
              </Button>
            </Paper>
          ) : (
            <>
              {/* Info canales registrados */}
              {displayEmail && (
                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2.5, bgcolor: 'background.paper' }}>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    justifyContent="space-between"
                    alignItems={{ xs: 'flex-start', sm: 'center' }}
                    spacing={1.5}
                  >
                    <Typography variant="body2" color="text.secondary">
                      Alertas configuradas para: <strong>{displayEmail}</strong> · Celular:{' '}
                      <strong>{displayPhone || 'No registrado aún'}</strong>
                    </Typography>
                    {!displayPhone && (
                      <Button
                        size="small"
                        variant="text"
                        color="primary"
                        onClick={() => navigate('/perfil')}
                        sx={{ fontWeight: 700 }}
                      >
                        Agregar celular para SMS →
                      </Button>
                    )}
                  </Stack>
                </Paper>
              )}

              {/* Lista de viajes */}
              {loading ? (
                <Grid container spacing={2.5}>
                  {[1, 2].map((item) => (
                    <Grid item xs={12} md={6} key={item}>
                      <Skeleton variant="rounded" height={260} sx={{ borderRadius: 3 }} />
                    </Grid>
                  ))}
                </Grid>
              ) : trips.length === 0 ? (
                <Paper sx={{ p: 5, textAlign: 'center', borderRadius: 4 }}>
                  <BookmarkBorderIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
                  <Typography variant="h5" fontWeight={700} color="secondary.main" gutterBottom>
                    Aún no tienes vuelos en tu itinerario
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                    Busca un vuelo y presiona &quot;Guardar viaje&quot; para seguir su estado y activar alertas personalizadas.
                  </Typography>
                  <Button
                    variant="contained"
                    color="primary"
                    startIcon={<SearchIcon />}
                    onClick={() => navigate('/flights')}
                    sx={{ fontWeight: 700 }}
                  >
                    Buscar vuelos
                  </Button>
                </Paper>
              ) : (
                <Grid container spacing={2.5}>
                  {trips.map((trip) => (
                    <Grid item xs={12} md={6} key={trip.tripId}>
                      <TripCard
                        trip={trip}
                        onActivateTracking={handleActivateTracking}
                        onViewAlerts={(t) => setAlertsDrawerTrip(t)}
                        onSimulateEvent={(t) => setSimulatorTrip(t)}
                        onDeleteTrip={handleDeleteTrip}
                      />
                    </Grid>
                  ))}
                </Grid>
              )}
            </>
          )}
        </Stack>
      </Container>

      {/* Modal de Pago Stripe ($5.00 USD) */}
      <StripePaymentModal
        open={Boolean(paymentModalTrip)}
        onClose={() => setPaymentModalTrip(null)}
        tripId={paymentModalTrip?.tripId}
        flightId={paymentModalTrip?.flight?.flightId}
        flightLabel={paymentModalTrip ? formatTripLabel(paymentModalTrip) : undefined}
        initialPhone={paymentModalTrip?.notifyPhone ?? displayPhone}
        onActivated={(res) => {
          loadTripsAndProfile();
          setSnackbar({
            open: true,
            message: res.notificationMessage || '¡Seguimiento en tiempo real activado!',
            severity: 'success',
          });
        }}
      />

      {/* Modal Simular Evento */}
      {simulatorTrip && (
        <SimulateEventModal
          open={Boolean(simulatorTrip)}
          onClose={() => setSimulatorTrip(null)}
          tripId={simulatorTrip.tripId}
          flightLabel={formatTripLabel(simulatorTrip)}
          onSimulated={(msg) => {
            setSnackbar({ open: true, message: msg, severity: 'success' });
            loadTripsAndProfile();
          }}
          onPaymentRequired={() => {
            const targetTrip = simulatorTrip;
            setSimulatorTrip(null);
            setPaymentModalTrip(targetTrip);
          }}
        />
      )}

      {/* Drawer Alertas del Viaje */}
      <AlertsInboxDrawer
        open={Boolean(alertsDrawerTrip)}
        onClose={() => setAlertsDrawerTrip(null)}
        tripId={alertsDrawerTrip?.tripId}
        tripLabel={alertsDrawerTrip ? formatTripLabel(alertsDrawerTrip) : undefined}
        onSimulateEventClick={() => {
          const target = alertsDrawerTrip;
          setAlertsDrawerTrip(null);
          if (target) setSimulatorTrip(target);
        }}
      />

      {/* Drawer Global de Alertas */}
      <AlertsInboxDrawer
        open={globalAlertsOpen}
        onClose={() => setGlobalAlertsOpen(false)}
      />

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4500}
        onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
          severity={snackbar.severity}
          sx={{ width: '100%', borderRadius: 2 }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default MyTripsPage;

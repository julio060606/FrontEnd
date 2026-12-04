import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Box,
  Container,
  Typography,
  Stack,
  Grid,
  Skeleton,
  Snackbar,
  Alert,
  Paper,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import FlightTrackerSearch from '../components/FlightTrackerSearch';
import FlightStatusBanner from '../components/FlightStatusBanner';
import FlightTimelineProgressBar from '../components/FlightTimelineProgressBar';
import FlightLiveInfoCard from '../components/FlightLiveInfoCard';
import FlightChronology from '../components/FlightChronology';
import FlightNotificationToggles from '../components/FlightNotificationToggles';
import StatusChip from '../../live-board/components/StatusChip';
import { trackerService } from '../../../services/trackerService';
import { liveBoardService } from '../../../services/liveBoardService';
import { FlightTrackDetail } from '../../../types/tracker.types';
import { LiveBoardType, LiveFlight } from '../../../types/liveBoard.types';

const FIDS_AIRPORTS = [
  { code: 'LIM', label: 'Lima (LIM)' },
  { code: 'CUZ', label: 'Cusco (CUZ)' },
  { code: 'AQP', label: 'Arequipa (AQP)' },
  { code: 'PIU', label: 'Piura (PIU)' },
  { code: 'IQT', label: 'Iquitos (IQT)' },
  { code: 'TRU', label: 'Trujillo (TRU)' },
  { code: 'CIX', label: 'Chiclayo (CIX)' },
];

const getTodayIsoDate = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const FlightTrackerPage: React.FC = () => {
  const { flightId: routeFlightId } = useParams<{ flightId: string }>();
  const defaultDate = getTodayIsoDate();

  const [activeFlightNumber, setActiveFlightNumber] = useState<string>(routeFlightId || '');
  const [selectedDate, setSelectedDate] = useState<string>(defaultDate);
  const [flightData, setFlightData] = useState<FlightTrackDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(routeFlightId));
  const [trackError, setTrackError] = useState<string | null>(null);

  // Estado del Tablero FIDS en vivo (sin auto-polling ni setInterval)
  const [boardAirport, setBoardAirport] = useState<string>('LIM');
  const [boardType, setBoardType] = useState<LiveBoardType>('DEPARTURES');
  const [liveBoardFlights, setLiveBoardFlights] = useState<LiveFlight[]>([]);
  const [quickFlights, setQuickFlights] = useState<LiveFlight[]>([]);
  const [isLoadingBoard, setIsLoadingBoard] = useState<boolean>(true);
  const [boardError, setBoardError] = useState<string | null>(null);

  const [snackbarOpen, setSnackbarOpen] = useState<boolean>(false);
  const [snackbarMessage, setSnackbarMessage] = useState<string>('');
  const hasAutoTrackedInitialRef = useRef<boolean>(false);

  const fetchTrackData = useCallback(async (flightNum: string, date: string) => {
    const cleanCode = flightNum.trim().toUpperCase();
    if (!cleanCode) return;

    try {
      setIsLoading(true);
      setTrackError(null);
      setActiveFlightNumber(cleanCode);
      const data = await trackerService.trackFlight(cleanCode, date);
      setFlightData(data);
    } catch (error: any) {
      setFlightData(null);
      setTrackError(
        error?.message || `No se encontró información en vivo para el vuelo ${cleanCode}`
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  // 1. Si llega un flightId en la URL (/tracker/:flightId), rastrearlo una sola vez
  useEffect(() => {
    if (routeFlightId) {
      hasAutoTrackedInitialRef.current = true;
      fetchTrackData(routeFlightId, defaultDate);
    }
  }, [routeFlightId, defaultDate, fetchTrackData]);

  // 2. Cargar tablero FIDS real bajo demanda (al montar y al cambiar aeropuerto/tipo — CERO auto-polling)
  useEffect(() => {
    let isMounted = true;

    const loadLiveBoard = async () => {
      try {
        setIsLoadingBoard(true);
        setBoardError(null);
        const flights = await liveBoardService.getLiveFlights({
          airport: boardAirport,
          type: boardType,
        });

        if (!isMounted) return;

        setLiveBoardFlights(flights);

        // Alimentar los chips de acceso rápido "Vuelos en vivo" desde el tablero inicial (LIM / DEPARTURES)
        if (boardAirport === 'LIM' && boardType === 'DEPARTURES') {
          setQuickFlights(flights.slice(0, 4));
        }

        // Si no se especificó vuelo en la URL, rastrear automáticamente el primer vuelo real en vivo una sola vez
        if (!hasAutoTrackedInitialRef.current && flights.length > 0) {
          hasAutoTrackedInitialRef.current = true;
          fetchTrackData(flights[0].flightNumber, defaultDate);
        }
      } catch (error) {
        if (!isMounted) return;
        setLiveBoardFlights([]);
        setBoardError('No se pudo cargar el tablero FIDS en vivo en este momento.');
      } finally {
        if (isMounted) {
          setIsLoadingBoard(false);
        }
      }
    };

    loadLiveBoard();

    return () => {
      isMounted = false;
    };
  }, [boardAirport, boardType, defaultDate, fetchTrackData]);

  const handleSearch = (flightNumber: string, date: string) => {
    setSelectedDate(date);
    fetchTrackData(flightNumber, date);
    setSnackbarMessage(`Consultando telemetría en vivo para el vuelo ${flightNumber}`);
    setSnackbarOpen(true);
  };

  const handleNotificationsChange = () => {
    setSnackbarMessage('Preferencias de alerta actualizadas correctamente');
    setSnackbarOpen(true);
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      {/* Contenido Principal */}
      <Box component="main" sx={{ flexGrow: 1, py: { xs: 4, md: 6 }, px: { xs: 2, sm: 4, lg: 8 } }}>
        <Container maxWidth="xl" disableGutters>
          <Stack spacing={4}>
            {/* Título de la Sección */}
            <Box>
              <Typography
                variant="h1"
                sx={{
                  color: 'secondary.main',
                  fontWeight: 800,
                  fontSize: { xs: '1.75rem', md: '2rem' },
                }}
              >
                Seguimiento de vuelo en tiempo real
              </Typography>
              <Typography variant="body1" sx={{ color: 'text.secondary', fontSize: '1rem', mt: 0.5 }}>
                Telemetría en vivo, estado de puertas de embarque y tablero FIDS de operaciones
              </Typography>
            </Box>

            {/* Buscador de Vuelo + Chips dinámicos de Vuelos en vivo */}
            <FlightTrackerSearch
              initialFlightNumber={activeFlightNumber}
              initialDate={selectedDate}
              liveQuickFlights={quickFlights}
              isLoadingLiveFlights={isLoadingBoard && quickFlights.length === 0}
              onSearch={handleSearch}
              isLoading={isLoading}
            />

            {/* Estado de Rastreo del Vuelo */}
            {isLoading ? (
              <Stack spacing={3}>
                <Skeleton variant="rounded" height={64} sx={{ borderRadius: 3 }} />
                <Grid container spacing={3}>
                  <Grid item xs={12} lg={8}>
                    <Skeleton variant="rounded" height={260} sx={{ borderRadius: 4 }} />
                  </Grid>
                  <Grid item xs={12} lg={4}>
                    <Skeleton variant="rounded" height={260} sx={{ borderRadius: 4 }} />
                  </Grid>
                </Grid>
                <Skeleton variant="rounded" height={220} sx={{ borderRadius: 4 }} />
              </Stack>
            ) : trackError ? (
              <Alert
                severity="warning"
                variant="outlined"
                sx={{
                  borderRadius: 3,
                  bgcolor: 'background.paper',
                  py: 2,
                  px: 3,
                  alignItems: 'center',
                }}
              >
                <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'secondary.main' }}>
                  {trackError}
                </Typography>
                <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
                  Verifica el código IATA del vuelo (ej. LP2127, LA2127) o selecciona uno de los vuelos activos en el tablero FIDS.
                </Typography>
              </Alert>
            ) : flightData ? (
              <Stack spacing={3.5}>
                {/* Banner Informativo si el vuelo está programado a futuro */}
                {flightData.isUpcoming && flightData.timeUntilDeparture && (
                  <Paper
                    elevation={0}
                    sx={{
                      p: 2.5,
                      bgcolor: 'rgba(2, 132, 199, 0.08)',
                      border: '1px solid rgba(2, 132, 199, 0.3)',
                      borderRadius: 3,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 2,
                    }}
                  >
                    <AccessTimeIcon sx={{ color: '#0284c7', fontSize: 36, flexShrink: 0 }} />
                    <Box>
                      <Typography variant="subtitle1" sx={{ color: '#0369a1', fontWeight: 800 }}>
                        Vuelo Programado ({flightData.timeUntilDeparture})
                      </Typography>
                      <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
                        Tu vuelo {flightData.flightNumber} ({flightData.originIata} ➔ {flightData.destinationIata}) saldrá el{' '}
                        <strong>{flightData.dateFormatted}</strong> a las <strong>{flightData.scheduledDepartureTime}</strong>.
                      </Typography>
                    </Box>
                  </Paper>
                )}

                {/* Banner de Estado en Vivo */}
                <FlightStatusBanner flight={flightData} />

                {/* Fila Superior: Barra de Progreso y Ficha Técnica */}
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', lg: 'row' },
                    alignItems: 'stretch',
                    gap: 4,
                    width: '100%',
                  }}
                >
                  <Box sx={{ flex: '1 1 0', display: 'flex', width: '100%', minWidth: 0 }}>
                    <FlightTimelineProgressBar flight={flightData} />
                  </Box>

                  <Box sx={{ width: { xs: '100%', lg: 440 }, flexShrink: 0, display: 'flex' }}>
                    <FlightLiveInfoCard flight={flightData} />
                  </Box>
                </Box>

                {/* Cronología e Historial de Eventos */}
                <FlightChronology
                  events={flightData.chronology}
                  flightStatus={flightData.status}
                />

                {/* Configuración de Alertas y Notificaciones */}
                <FlightNotificationToggles
                  initialSettings={flightData.notificationSettings}
                  onChange={handleNotificationsChange}
                />
              </Stack>
            ) : (
              <Paper
                elevation={0}
                sx={{
                  p: 4,
                  textAlign: 'center',
                  borderRadius: 3,
                  border: 1,
                  borderColor: 'divider',
                  bgcolor: 'background.paper',
                }}
              >
                <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'secondary.main' }}>
                  Ingresa un código de vuelo para consultar su estado en vivo
                </Typography>
                <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
                  También puedes seleccionar un vuelo desde el tablero FIDS de operaciones abajo.
                </Typography>
              </Paper>
            )}

            {/* Tablero FIDS en vivo (GET /api/v1/flight-status/live) */}
            <Paper
              elevation={0}
              sx={{
                p: { xs: 2.5, sm: 3 },
                borderRadius: 4,
                border: 1,
                borderColor: 'divider',
                bgcolor: 'background.paper',
                boxShadow: '0px 4px 20px rgba(0, 0, 0, 0.04)',
              }}
            >
              <Stack spacing={2.5}>
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  justifyContent="space-between"
                  alignItems={{ xs: 'flex-start', sm: 'center' }}
                  spacing={2}
                >
                  <Box>
                    <Typography variant="h3" sx={{ color: 'secondary.main', fontWeight: 800, fontSize: '1.15rem' }}>
                      Tablero FIDS en vivo
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      Operaciones reales reportadas por aeropuerto (consulta bajo demanda)
                    </Typography>
                  </Box>

                  <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" sx={{ gap: 1 }}>
                    <Box component="label" htmlFor="fids-airport-select" sx={{ display: 'none' }}>
                      Aeropuerto FIDS
                    </Box>
                    <select
                      id="fids-airport-select"
                      aria-label="Aeropuerto FIDS"
                      value={boardAirport}
                      onChange={(e) => setBoardAirport(e.target.value)}
                      style={{
                        padding: '8px 12px',
                        borderRadius: 6,
                        border: '1px solid #D9DFE7',
                        backgroundColor: '#FFFFFF',
                        color: '#1E293B',
                        fontSize: '0.85rem',
                        fontWeight: 600,
                        fontFamily: 'inherit',
                        cursor: 'pointer',
                      }}
                    >
                      {FIDS_AIRPORTS.map((apt) => (
                        <option key={apt.code} value={apt.code}>
                          {apt.label}
                        </option>
                      ))}
                    </select>

                    <Button
                      size="small"
                      variant={boardType === 'DEPARTURES' ? 'contained' : 'outlined'}
                      color="primary"
                      onClick={() => setBoardType('DEPARTURES')}
                      sx={{ fontWeight: 700, borderRadius: 1.5 }}
                    >
                      Salidas
                    </Button>
                    <Button
                      size="small"
                      variant={boardType === 'ARRIVALS' ? 'contained' : 'outlined'}
                      color="primary"
                      onClick={() => setBoardType('ARRIVALS')}
                      sx={{ fontWeight: 700, borderRadius: 1.5 }}
                    >
                      Llegadas
                    </Button>
                  </Stack>
                </Stack>

                {isLoadingBoard ? (
                  <Stack spacing={1.5}>
                    {Array.from({ length: 4 }).map((_, idx) => (
                      <Skeleton key={`fids-row-skeleton-${idx}`} variant="rounded" height={44} />
                    ))}
                  </Stack>
                ) : boardError ? (
                  <Alert severity="info" sx={{ borderRadius: 2 }}>
                    {boardError}
                  </Alert>
                ) : liveBoardFlights.length === 0 ? (
                  <Typography variant="body2" sx={{ color: 'text.secondary', py: 2, textAlign: 'center' }}>
                    No se encontraron vuelos en vivo para {boardAirport} ({boardType === 'DEPARTURES' ? 'Salidas' : 'Llegadas'}).
                  </Typography>
                ) : (
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Vuelo</TableCell>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Aerolínea</TableCell>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>
                            {boardType === 'DEPARTURES' ? 'Destino' : 'Origen'}
                          </TableCell>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Hora</TableCell>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Puerta / Term.</TableCell>
                          <TableCell sx={{ fontWeight: 700, color: 'text.secondary' }}>Estado</TableCell>
                          <TableCell align="right" sx={{ fontWeight: 700, color: 'text.secondary' }}>Acción</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {liveBoardFlights.slice(0, 12).map((row) => (
                          <TableRow key={row.id} hover>
                            <TableCell sx={{ fontWeight: 800, color: 'secondary.main' }}>
                              {row.flightNumber}
                            </TableCell>
                            <TableCell>{row.airline}</TableCell>
                            <TableCell>{row.locationLabel}</TableCell>
                            <TableCell sx={{ fontWeight: 600 }}>{row.scheduledTime}</TableCell>
                            <TableCell>
                              {row.gate} / {row.terminal}
                            </TableCell>
                            <TableCell>
                              <StatusChip status={row.status} delayMinutes={row.delayMinutes} />
                            </TableCell>
                            <TableCell align="right">
                              <Button
                                size="small"
                                variant="text"
                                color="primary"
                                onClick={() => handleSearch(row.flightNumber, selectedDate)}
                                sx={{ fontWeight: 700 }}
                              >
                                Rastrear
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </Stack>
            </Paper>
          </Stack>
        </Container>
      </Box>

      {/* Feedback flotante para interacción de usuario */}
      <Snackbar
        open={snackbarOpen}
        autoHideDuration={3000}
        onClose={() => setSnackbarOpen(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setSnackbarOpen(false)}
          severity="info"
          variant="filled"
          sx={{ width: '100%', borderRadius: 2, fontWeight: 600 }}
        >
          {snackbarMessage}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default FlightTrackerPage;

import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Container,
  Typography,
  Stack,
  Button,
  Grid,
  Paper,
  CircularProgress,
} from '@mui/material';
import { homeService } from '../../../services/homeService';
import { flightService } from '../../../services/flightService';
import {
  AiComparisonScenario,
  AirportOption,
  FlightComparisonOption,
  TripType,
} from '../../../types/home.types';
import { FlightItem } from '../../../types/flight.types';

export interface AiFlightComparisonProps {
  onCompareClick?: (scenario: AiComparisonScenario) => void;
}

const formatLocalIsoDate = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getTodayIsoDate = (): string => formatLocalIsoDate(new Date());

const getTomorrowIsoDate = (): string => {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return formatLocalIsoDate(tomorrow);
};

const formatFlightOptionLabel = (flight: FlightItem): string => {
  const formattedPrice = Number.isFinite(flight.price) ? flight.price.toFixed(2) : '0.00';
  const currencyLabel = flight.currency === 'USD' ? `$${formattedPrice} USD` : `${flight.currency} ${formattedPrice}`;
  return `${flight.airline.name} (${flight.flightNumber}) - ${flight.originIata} → ${flight.destinationIata} - ${currencyLabel} - ${flight.durationFormatted}`;
};

const mapFlightItemToComparisonOption = (flight: FlightItem): FlightComparisonOption => ({
  id: flight.id,
  airlineName: flight.airline.name,
  origin: flight.originIata,
  destination: flight.destinationIata,
  price: flight.price,
  currency: flight.currency || 'USD',
  durationFormatted: flight.durationFormatted,
  stopsCount: flight.stopsCount,
  flightNumber: flight.flightNumber,
});

const controlStyles: React.CSSProperties = {
  width: '100%',
  padding: '12px 14px',
  borderRadius: 6,
  border: '1px solid #D9DFE7',
  backgroundColor: '#FFFFFF',
  color: '#1E293B',
  fontSize: '0.875rem',
  fontWeight: 600,
  fontFamily: 'inherit',
  outline: 'none',
  cursor: 'pointer',
};

export const AiFlightComparison: React.FC<AiFlightComparisonProps> = ({
  onCompareClick,
}) => {
  const todayIso = useMemo(() => getTodayIsoDate(), []);
  const [airports, setAirports] = useState<AirportOption[]>([]);
  const [isLoadingAirports, setIsLoadingAirports] = useState<boolean>(true);
  const [originIata, setOriginIata] = useState<string>('LIM');
  const [destinationIata, setDestinationIata] = useState<string>('CUZ');
  const [departureDate, setDepartureDate] = useState<string>(() => getTomorrowIsoDate());
  const [modality, setModality] = useState<TripType>('ROUND_TRIP');

  const [availableFlights, setAvailableFlights] = useState<FlightItem[]>([]);
  const [isLoadingFlights, setIsLoadingFlights] = useState<boolean>(true);
  const [selectedFlight1Id, setSelectedFlight1Id] = useState<string>('');
  const [selectedFlight2Id, setSelectedFlight2Id] = useState<string>('');

  // 1. Cargar lista real de aeropuertos desde GET /api/v1/airports
  useEffect(() => {
    let isMounted = true;

    const loadAirports = async () => {
      try {
        setIsLoadingAirports(true);
        const airportList = await homeService.getAirports();
        if (!isMounted) return;

        setAirports(airportList);
        if (airportList.length > 0) {
          const hasLim = airportList.some((a) => a.iataCode.toUpperCase() === 'LIM');
          const hasCuz = airportList.some((a) => a.iataCode.toUpperCase() === 'CUZ');
          const nextOrigin = hasLim ? 'LIM' : airportList[0].iataCode.toUpperCase();
          const fallbackDest =
            airportList.find((a) => a.iataCode.toUpperCase() !== nextOrigin)?.iataCode.toUpperCase() ||
            nextOrigin;
          const nextDestination = hasCuz && nextOrigin !== 'CUZ' ? 'CUZ' : fallbackDest;

          setOriginIata(nextOrigin);
          setDestinationIata(nextDestination);
        }
      } catch (error) {
        console.error('Error al cargar aeropuertos para el comparador rápido:', error);
      } finally {
        if (isMounted) {
          setIsLoadingAirports(false);
        }
      }
    };

    loadAirports();

    return () => {
      isMounted = false;
    };
  }, []);

  // 2. Consultar vuelos reales desde GET /api/v1/flights/search al cambiar origen, destino o fecha
  useEffect(() => {
    let isMounted = true;

    if (!originIata || !destinationIata || originIata === destinationIata) {
      setAvailableFlights([]);
      setSelectedFlight1Id('');
      setSelectedFlight2Id('');
      setIsLoadingFlights(false);
      return () => {
        isMounted = false;
      };
    }

    const loadFlights = async () => {
      try {
        setIsLoadingFlights(true);
        const results = await flightService.searchFlights(
          {
            originIata,
            destinationIata,
            departureDate,
            tripType: modality,
          },
          undefined,
          'PRICE_ASC'
        );

        if (!isMounted) return;

        setAvailableFlights(results);
        if (results.length >= 2) {
          setSelectedFlight1Id(results[0].id);
          setSelectedFlight2Id(results[1].id);
        } else if (results.length === 1) {
          setSelectedFlight1Id(results[0].id);
          setSelectedFlight2Id('');
        } else {
          setSelectedFlight1Id('');
          setSelectedFlight2Id('');
        }
      } catch (error) {
        console.error('Error al buscar vuelos para el comparador rápido:', error);
        if (isMounted) {
          setAvailableFlights([]);
          setSelectedFlight1Id('');
          setSelectedFlight2Id('');
        }
      } finally {
        if (isMounted) {
          setIsLoadingFlights(false);
        }
      }
    };

    loadFlights();

    return () => {
      isMounted = false;
    };
  }, [originIata, destinationIata, departureDate, modality]);

  const selectedFlight1 = useMemo(
    () => availableFlights.find((f) => f.id === selectedFlight1Id),
    [availableFlights, selectedFlight1Id]
  );

  const selectedFlight2 = useMemo(
    () => availableFlights.find((f) => f.id === selectedFlight2Id),
    [availableFlights, selectedFlight2Id]
  );

  const canCompare = Boolean(
    !isLoadingFlights &&
      selectedFlight1 &&
      selectedFlight2 &&
      selectedFlight1.id !== selectedFlight2.id
  );

  const handleFlight1Change = (nextId: string) => {
    setSelectedFlight1Id(nextId);
    if (nextId === selectedFlight2Id) {
      const alternative = availableFlights.find((f) => f.id !== nextId);
      setSelectedFlight2Id(alternative?.id ?? '');
    }
  };

  const handleFlight2Change = (nextId: string) => {
    setSelectedFlight2Id(nextId);
    if (nextId === selectedFlight1Id) {
      const alternative = availableFlights.find((f) => f.id !== nextId);
      setSelectedFlight1Id(alternative?.id ?? '');
    }
  };

  const handleCompareSubmit = () => {
    if (!selectedFlight1 || !selectedFlight2 || selectedFlight1.id === selectedFlight2.id) {
      return;
    }

    const originAirport = airports.find((a) => a.iataCode.toUpperCase() === originIata);
    const destinationAirport = airports.find((a) => a.iataCode.toUpperCase() === destinationIata);

    const scenario: AiComparisonScenario = {
      id: `quick-compare-${selectedFlight1.id}-${selectedFlight2.id}`,
      origin: originAirport ? `${originAirport.city} (${originAirport.iataCode})` : originIata,
      destination: destinationAirport
        ? `${destinationAirport.city} (${destinationAirport.iataCode})`
        : destinationIata,
      dateFormatted: departureDate,
      modality: modality === 'ROUND_TRIP' ? 'Ida y vuelta' : 'Solo ida',
      flight1: mapFlightItemToComparisonOption(selectedFlight1),
      flight2: mapFlightItemToComparisonOption(selectedFlight2),
    };

    onCompareClick?.(scenario);
  };

  return (
    <Box
      component="section"
      sx={{
        py: { xs: 6, md: 8 },
        px: { xs: 2, sm: 4, lg: 8 },
        bgcolor: 'customBackgrounds.appBase',
        borderTop: 1,
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <Container maxWidth="xl" disableGutters>
        <Stack spacing={4}>
          {/* Header with AI Pill Badge */}
          <Stack spacing={1.5} alignItems="flex-start">
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1,
                px: 1.75,
                py: 0.75,
                bgcolor: 'soft.primary',
                border: 1,
                borderColor: 'warning.main',
                borderRadius: '100px',
              }}
            >
              <Box sx={{ color: 'primary.main', display: 'flex' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                  <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3z" />
                </svg>
              </Box>
              <Typography
                variant="caption"
                sx={{
                  color: 'primary.main',
                  fontWeight: 700,
                  fontSize: '0.75rem',
                  letterSpacing: '0.04em',
                }}
              >
                RECOMENDACIÓN IA
              </Typography>
            </Box>

            <Typography
              variant="h2"
              sx={{
                color: 'secondary.main',
                fontWeight: 800,
                fontSize: { xs: '1.5rem', md: '1.75rem' },
                lineHeight: 1.3,
              }}
            >
              ¿No sabes cuál vuelo elegir?
            </Typography>
          </Stack>

          {/* Selectores Interactivos conectados a GET /api/v1/airports */}
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6} md={3}>
              <Stack spacing={0.75}>
                <Typography
                  component="label"
                  htmlFor="quick-compare-origin"
                  variant="caption"
                  sx={{ color: 'text.secondary', fontWeight: 600 }}
                >
                  Origen
                </Typography>
                <select
                  id="quick-compare-origin"
                  value={originIata}
                  disabled={isLoadingAirports || airports.length === 0}
                  onChange={(e) => setOriginIata(e.target.value)}
                  style={controlStyles}
                >
                  {airports.length === 0 ? (
                    <option value={originIata}>Cargando aeropuertos...</option>
                  ) : (
                    airports.map((airport) => (
                      <option key={`origin-${airport.iataCode}`} value={airport.iataCode.toUpperCase()}>
                        {airport.city} ({airport.iataCode.toUpperCase()})
                      </option>
                    ))
                  )}
                </select>
              </Stack>
            </Grid>

            <Grid item xs={12} sm={6} md={3}>
              <Stack spacing={0.75}>
                <Typography
                  component="label"
                  htmlFor="quick-compare-destination"
                  variant="caption"
                  sx={{ color: 'text.secondary', fontWeight: 600 }}
                >
                  Destino
                </Typography>
                <select
                  id="quick-compare-destination"
                  value={destinationIata}
                  disabled={isLoadingAirports || airports.length === 0}
                  onChange={(e) => setDestinationIata(e.target.value)}
                  style={controlStyles}
                >
                  {airports.length === 0 ? (
                    <option value={destinationIata}>Cargando aeropuertos...</option>
                  ) : (
                    airports.map((airport) => (
                      <option key={`dest-${airport.iataCode}`} value={airport.iataCode.toUpperCase()}>
                        {airport.city} ({airport.iataCode.toUpperCase()})
                      </option>
                    ))
                  )}
                </select>
              </Stack>
            </Grid>

            <Grid item xs={12} sm={6} md={3}>
              <Stack spacing={0.75}>
                <Typography
                  component="label"
                  htmlFor="quick-compare-date"
                  variant="caption"
                  sx={{ color: 'text.secondary', fontWeight: 600 }}
                >
                  Fecha
                </Typography>
                <input
                  id="quick-compare-date"
                  type="date"
                  min={todayIso}
                  value={departureDate}
                  onChange={(e) => setDepartureDate(e.target.value)}
                  onClick={(e) => {
                    try {
                      e.currentTarget.showPicker?.();
                    } catch {
                      // Algunos navegadores no permiten showPicker programático
                    }
                  }}
                  style={controlStyles}
                />
              </Stack>
            </Grid>

            <Grid item xs={12} sm={6} md={3}>
              <Stack spacing={0.75}>
                <Typography
                  component="label"
                  htmlFor="quick-compare-modality"
                  variant="caption"
                  sx={{ color: 'text.secondary', fontWeight: 600 }}
                >
                  Modalidad
                </Typography>
                <select
                  id="quick-compare-modality"
                  value={modality}
                  onChange={(e) => setModality(e.target.value as TripType)}
                  style={controlStyles}
                >
                  <option value="ONE_WAY">Solo ida</option>
                  <option value="ROUND_TRIP">Ida y vuelta</option>
                </select>
              </Stack>
            </Grid>
          </Grid>

          {/* Selectores de Vuelo 1 y Vuelo 2 + VS + Botón Comparar */}
          <Stack spacing={2}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Typography variant="h5" sx={{ color: 'secondary.main', fontWeight: 600, fontSize: '1rem' }}>
                Selecciona 2 vuelos para comparar
              </Typography>
              {isLoadingFlights && <CircularProgress size={18} color="primary" />}
            </Stack>

            <Stack
              direction={{ xs: 'column', md: 'row' }}
              alignItems={{ xs: 'stretch', md: 'center' }}
              spacing={2}
            >
              {/* Flight 1 Selector */}
              <Paper
                elevation={0}
                sx={{
                  flex: 1,
                  p: 2,
                  borderRadius: 1.5,
                  border: 1,
                  borderColor: 'divider',
                  bgcolor: 'background.paper',
                }}
              >
                <Typography
                  component="label"
                  htmlFor="quick-compare-flight-1"
                  variant="caption"
                  sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 0.75 }}
                >
                  Vuelo 1
                </Typography>
                <select
                  id="quick-compare-flight-1"
                  value={selectedFlight1Id}
                  disabled={isLoadingFlights || availableFlights.length === 0}
                  onChange={(e) => handleFlight1Change(e.target.value)}
                  style={controlStyles}
                >
                  {isLoadingFlights ? (
                    <option value="">Buscando vuelos disponibles...</option>
                  ) : availableFlights.length === 0 ? (
                    <option value="">Sin vuelos disponibles para esta ruta</option>
                  ) : (
                    availableFlights.map((flight) => (
                      <option key={`flight-1-${flight.id}`} value={flight.id}>
                        {formatFlightOptionLabel(flight)}
                      </option>
                    ))
                  )}
                </select>
              </Paper>

              {/* VS Badge */}
              <Box
                sx={{
                  width: 40,
                  height: 40,
                  bgcolor: 'primary.main',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  alignSelf: 'center',
                  flexShrink: 0,
                  boxShadow: '0 2px 8px rgba(160, 27, 45, 0.3)',
                }}
              >
                <Typography
                  sx={{
                    color: '#FFFFFF',
                    fontSize: '0.875rem',
                    fontStyle: 'italic',
                    fontWeight: 900,
                  }}
                >
                  VS
                </Typography>
              </Box>

              {/* Flight 2 Selector */}
              <Paper
                elevation={0}
                sx={{
                  flex: 1,
                  p: 2,
                  borderRadius: 1.5,
                  border: 1,
                  borderColor: 'divider',
                  bgcolor: 'background.paper',
                }}
              >
                <Typography
                  component="label"
                  htmlFor="quick-compare-flight-2"
                  variant="caption"
                  sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 0.75 }}
                >
                  Vuelo 2
                </Typography>
                <select
                  id="quick-compare-flight-2"
                  value={selectedFlight2Id}
                  disabled={isLoadingFlights || availableFlights.length < 2}
                  onChange={(e) => handleFlight2Change(e.target.value)}
                  style={controlStyles}
                >
                  {isLoadingFlights ? (
                    <option value="">Buscando vuelos disponibles...</option>
                  ) : availableFlights.length < 2 ? (
                    <option value="">Se requieren al menos 2 vuelos</option>
                  ) : (
                    availableFlights.map((flight) => (
                      <option
                        key={`flight-2-${flight.id}`}
                        value={flight.id}
                        disabled={flight.id === selectedFlight1Id}
                      >
                        {formatFlightOptionLabel(flight)}
                      </option>
                    ))
                  )}
                </select>
              </Paper>

              {/* Compare Action Button */}
              <Button
                variant="contained"
                color="secondary"
                disabled={!canCompare}
                onClick={handleCompareSubmit}
                endIcon={
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="5" y1="12" x2="19" y2="12"></line>
                    <polyline points="12 5 19 12 12 19"></polyline>
                  </svg>
                }
                sx={{
                  height: { xs: 48, md: 52 },
                  px: 3,
                  borderRadius: 1.5,
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  whiteSpace: 'nowrap',
                }}
              >
                Comparar
              </Button>
            </Stack>

            {originIata === destinationIata && (
              <Typography variant="caption" sx={{ color: 'error.main', fontWeight: 600 }}>
                Selecciona un aeropuerto de origen y destino diferentes para comparar vuelos.
              </Typography>
            )}
          </Stack>
        </Stack>
      </Container>
    </Box>
  );
};

export default AiFlightComparison;

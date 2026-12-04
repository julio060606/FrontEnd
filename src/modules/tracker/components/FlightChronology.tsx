import React from 'react';
import {
  Alert,
  Box,
  Typography,
  Paper,
} from '@mui/material';
import {
  FlightChronologyEvent,
  FlightStatusType,
} from '../../../types/tracker.types';

export interface FlightChronologyProps {
  events: FlightChronologyEvent[];
  flightStatus?: FlightStatusType;
}

export const FlightChronology: React.FC<FlightChronologyProps> = ({
  events,
  flightStatus,
}) => {
  if (!events || events.length === 0) {
    return null;
  }

  const isCancelledFlight =
    flightStatus === 'CANCELLED' || events.every((event) => event.status === 'cancelled');

  return (
    <Paper
      elevation={0}
      sx={{
        width: '100%',
        p: { xs: 3, sm: 4 },
        bgcolor: '#FFFFFF',
        borderRadius: '16px',
        border: '1px solid #E2DBD7',
        boxShadow: '0px 4px 20px rgba(0, 0, 0, 0.05)',
      }}
    >
      <Typography
        sx={{
          color: '#1B2A4A',
          fontWeight: 800,
          fontSize: '18px',
          fontFamily: 'Inter',
          mb: isCancelledFlight ? 2 : 3,
        }}
      >
        Historial y Cronología del Vuelo
      </Typography>

      {isCancelledFlight && (
        <Alert
          severity="error"
          sx={{
            mb: 3,
            borderRadius: 2,
            fontWeight: 600,
          }}
        >
          Este vuelo se encuentra cancelado. Los horarios programados quedan sin efecto.
        </Alert>
      )}

      <Box sx={{ width: '100%', display: 'flex', flexDirection: 'column' }}>
        {events.map((event, index) => {
          const isLast = index === events.length - 1;
          const isCurrent = event.status === 'current';
          const isDelayed = event.status === 'delayed';
          const isCancelled = event.status === 'cancelled';
          const isUpcoming = event.status === 'upcoming';
          const isHighlighted = isCurrent || isDelayed || isCancelled;

          const timeColor = isCancelled
            ? '#DC2626'
            : isDelayed
            ? '#D97706'
            : isCurrent
            ? '#10B981'
            : isUpcoming
            ? '#9E9490'
            : '#6B615E';

          const titleColor = isCancelled
            ? '#B91C1C'
            : isDelayed
            ? '#B45309'
            : isCurrent
            ? '#10B981'
            : isUpcoming
            ? '#9E9490'
            : '#1B2A4A';

          const lineColor = isCancelled ? '#FECACA' : '#E2DBD7';

          return (
            <Box
              key={event.id}
              sx={{
                display: 'flex',
                alignItems: 'flex-start',
                position: 'relative',
              }}
            >
              {/* 1. Columna Hora */}
              <Box sx={{ width: { xs: 65, sm: 90 }, flexShrink: 0, pt: '2px' }}>
                <Typography
                  sx={{
                    fontSize: '14px',
                    fontFamily: 'Inter',
                    fontWeight: isHighlighted ? 700 : isUpcoming ? 500 : 600,
                    color: timeColor,
                    textDecoration: isCancelled ? 'line-through' : 'none',
                  }}
                >
                  {event.time}
                </Typography>
              </Box>

              {/* 2. Columna Timeline (Línea Continua y Nodo Centrado) */}
              <Box
                sx={{
                  width: 32,
                  display: 'flex',
                  justifyContent: 'center',
                  flexShrink: 0,
                  position: 'relative',
                  alignSelf: 'stretch',
                }}
              >
                {/* Línea vertical continua */}
                {!isLast && (
                  <Box
                    sx={{
                      position: 'absolute',
                      top: 14,
                      bottom: 0,
                      left: '50%',
                      transform: 'translateX(-50%)',
                      width: '2px',
                      bgcolor: lineColor,
                      zIndex: 1,
                    }}
                  />
                )}

                {/* Nodo / Bullet */}
                <Box
                  sx={{
                    mt: isHighlighted ? '2px' : '4px',
                    zIndex: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {isCancelled ? (
                    <Box
                      sx={{
                        width: 14,
                        height: 14,
                        bgcolor: '#DC2626',
                        borderRadius: '50%',
                        boxShadow: '0 0 0 4px #FEE2E2',
                      }}
                    />
                  ) : isDelayed ? (
                    <Box
                      sx={{
                        width: 14,
                        height: 14,
                        bgcolor: '#D97706',
                        borderRadius: '50%',
                        boxShadow: '0 0 0 4px #FEF3C7',
                      }}
                    />
                  ) : isCurrent ? (
                    <Box
                      sx={{
                        width: 14,
                        height: 14,
                        bgcolor: '#10B981',
                        borderRadius: '50%',
                        boxShadow: '0 0 0 4px #DCFCE7',
                      }}
                    />
                  ) : isUpcoming ? (
                    <Box
                      sx={{
                        width: 10,
                        height: 10,
                        bgcolor: '#D0C7C2',
                        borderRadius: '50%',
                      }}
                    />
                  ) : (
                    <Box
                      sx={{
                        width: 10,
                        height: 10,
                        bgcolor: '#A01B2D',
                        borderRadius: '50%',
                      }}
                    />
                  )}
                </Box>
              </Box>

              {/* 3. Columna Descripción del Evento */}
              <Box
                sx={{
                  flex: 1,
                  pl: 2,
                  pb: isLast ? 0 : 3,
                }}
              >
                <Typography
                  sx={{
                    fontSize: '14px',
                    fontFamily: 'Inter',
                    fontWeight: isHighlighted ? 700 : isUpcoming ? 500 : 600,
                    color: titleColor,
                    lineHeight: 1.3,
                  }}
                >
                  {event.title}
                </Typography>
                <Typography
                  sx={{
                    fontSize: '13px',
                    fontFamily: 'Inter',
                    fontWeight: 400,
                    color: isCancelled ? '#991B1B' : isUpcoming ? '#9E9490' : '#6B615E',
                    lineHeight: 1.45,
                    mt: 0.5,
                  }}
                >
                  {event.description}
                </Typography>
              </Box>
            </Box>
          );
        })}
      </Box>
    </Paper>
  );
};

export default FlightChronology;

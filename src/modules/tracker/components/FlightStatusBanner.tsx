import React from 'react';
import {
  Box,
  Typography,
  Stack,
  Divider,
} from '@mui/material';
import { FlightTrackDetail } from '../../../types/tracker.types';
import { getStatusBadgeStyle } from '../../live-board/components/StatusChip';

export interface FlightStatusBannerProps {
  flight: FlightTrackDetail;
}

export const FlightStatusBanner: React.FC<FlightStatusBannerProps> = ({ flight }) => {
  const badgeStyle = getStatusBadgeStyle(flight.status);

  return (
    <Box
      sx={{
        width: '100%',
        px: { xs: 2.5, sm: 3 },
        py: 2,
        bgcolor: '#FEF1EF',
        borderRadius: '12px',
        border: '1px solid #FDE8EC',
        display: 'flex',
        flexDirection: { xs: 'column', sm: 'row' },
        justifyContent: 'space-between',
        alignItems: { xs: 'flex-start', sm: 'center' },
        gap: 2,
      }}
    >
      {/* Información del Vuelo y Ruta */}
      <Stack
        direction="row"
        alignItems="center"
        spacing={{ xs: 1.5, sm: 2 }}
        divider={<Divider orientation="vertical" flexItem sx={{ borderColor: '#FDE8EC', my: 0.5 }} />}
      >
        <Typography
          variant="h3"
          sx={{
            color: '#A01B2D',
            fontWeight: 800,
            fontSize: { xs: '1rem', sm: '1.125rem' },
          }}
        >
          Vuelo {flight.flightNumber}
        </Typography>

        <Typography
          variant="body1"
          sx={{
            color: '#801524',
            fontWeight: 600,
            fontSize: { xs: '0.8125rem', sm: '0.875rem' },
          }}
        >
          {flight.originCity} ({flight.originIata}) a {flight.destinationCity} ({flight.destinationIata})
        </Typography>
      </Stack>

      {/* Badges de Estado en Tiempo Real */}
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
        {/* Status Badge dinámico según estado real AirLabs */}
        <Box
          sx={{
            px: 1.5,
            py: 0.75,
            bgcolor: badgeStyle.bgColor,
            borderRadius: '100px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 0.75,
          }}
        >
          <Box
            sx={{
              width: 8,
              height: 8,
              bgcolor: badgeStyle.dotColor,
              borderRadius: '50%',
            }}
          />
          <Typography
            variant="caption"
            sx={{
              color: badgeStyle.textColor,
              fontWeight: 700,
              fontSize: '0.8125rem',
            }}
          >
            {flight.statusLabel || badgeStyle.label}
          </Typography>
        </Box>

        {/* Punctuality Chip */}
        <Box
          sx={{
            px: 1.5,
            py: 0.75,
            bgcolor: '#FDE8EC',
            borderRadius: '100px',
            display: 'inline-flex',
            alignItems: 'center',
          }}
        >
          <Typography
            variant="caption"
            sx={{
              color: '#A01B2D',
              fontWeight: 700,
              fontSize: '0.8125rem',
            }}
          >
            {flight.punctualityLabel}
          </Typography>
        </Box>
      </Stack>
    </Box>
  );
};

export default FlightStatusBanner;

import React from 'react';
import { Chip } from '@mui/material';
import { LiveFlightStatus } from '../../../types/liveBoard.types';

export interface StatusChipProps {
  status: LiveFlightStatus;
  delayMinutes?: number;
}

export interface StatusBadgeStyle {
  label: string;
  bgColor: string;
  textColor: string;
  dotColor: string;
}

export const getStatusBadgeStyle = (
  status: LiveFlightStatus,
  delayMinutes?: number,
): StatusBadgeStyle => {
  switch (status) {
    case 'ON_TIME':
      return {
        label: 'A tiempo',
        bgColor: '#DCFCE7',
        textColor: '#15803D',
        dotColor: '#15803D',
      };
    case 'SCHEDULED':
      return {
        label: 'Programado',
        bgColor: '#DBEAFE',
        textColor: '#1D4ED8',
        dotColor: '#1D4ED8',
      };
    case 'BOARDING':
      return {
        label: 'Embarcando',
        bgColor: '#FEF3C7',
        textColor: '#B45309',
        dotColor: '#D97706',
      };
    case 'DEPARTED':
    case 'IN_FLIGHT':
      return {
        label: 'En vuelo',
        bgColor: '#DBEAFE',
        textColor: '#1D4ED8',
        dotColor: '#2563EB',
      };
    case 'DELAYED':
      return {
        label: delayMinutes ? `Demorado +${delayMinutes} min` : 'Demorado',
        bgColor: '#FFEDD5',
        textColor: '#C2410C',
        dotColor: '#EA580C',
      };
    case 'LANDED':
      return {
        label: 'Aterrizado',
        bgColor: '#DCFCE7',
        textColor: '#15803D',
        dotColor: '#16A34A',
      };
    case 'CANCELLED':
      return {
        label: 'Cancelado',
        bgColor: '#FEE2E2',
        textColor: '#B91C1C',
        dotColor: '#DC2626',
      };
    default:
      return {
        label: 'Programado',
        bgColor: '#DBEAFE',
        textColor: '#1D4ED8',
        dotColor: '#1D4ED8',
      };
  }
};

export const StatusChip: React.FC<StatusChipProps> = ({ status, delayMinutes }) => {
  const style = getStatusBadgeStyle(status, delayMinutes);

  return (
    <Chip
      label={style.label}
      size="small"
      sx={{
        bgcolor: style.bgColor,
        color: style.textColor,
        fontWeight: 700,
        fontSize: '0.75rem',
      }}
    />
  );
};

export default StatusChip;

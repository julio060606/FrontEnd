import React, { useState } from 'react';
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import BoltIcon from '@mui/icons-material/Bolt';
import { alertService, PaymentRequiredError } from '@/services/alertService';
import { SimulationEventType } from '@/types/alert.types';

export interface SimulateEventModalProps {
  open: boolean;
  onClose: () => void;
  tripId: string;
  flightLabel?: string;
  onSimulated?: (message: string) => void;
  onPaymentRequired?: () => void;
}

const EVENT_OPTIONS: { value: SimulationEventType; label: string; description: string }[] = [
  {
    value: 'GATE_CHANGE',
    label: 'Cambio de puerta (GATE_CHANGE)',
    description: 'Notifica al pasajero un cambio de puerta y/o terminal en tiempo real.',
  },
  {
    value: 'BOARDING',
    label: 'Embarque abierto (BOARDING)',
    description: 'Avisa que el abordaje de pasajeros ha comenzado en la puerta asignada.',
  },
  {
    value: 'DELAYED',
    label: 'Vuelo demorado (DELAYED)',
    description: 'Genera una alerta de retraso en la salida del vuelo.',
  },
  {
    value: 'CANCELLED',
    label: 'Vuelo cancelado (CANCELLED)',
    description: 'Envía aviso urgente de cancelación por Email y SMS.',
  },
  {
    value: 'REMINDER_3H',
    label: 'Recordatorio 3 horas antes (REMINDER_3H)',
    description: 'Recordatorio previo al check-in y salida del vuelo.',
  },
];

export const SimulateEventModal: React.FC<SimulateEventModalProps> = ({
  open,
  onClose,
  tripId,
  flightLabel,
  onSimulated,
  onPaymentRequired,
}) => {
  const [eventType, setEventType] = useState<SimulationEventType>('GATE_CHANGE');
  const [newGate, setNewGate] = useState<string>('B14');
  const [newTerminal, setNewTerminal] = useState<string>('T2');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const needsGateFields = eventType === 'GATE_CHANGE' || eventType === 'BOARDING';
  const selectedOption = EVENT_OPTIONS.find((opt) => opt.value === eventType);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await alertService.simulateEvent(tripId, {
        eventType,
        newGate: needsGateFields ? newGate : undefined,
        newTerminal: needsGateFields ? newTerminal : undefined,
      });
      onSimulated?.(
        res?.message || `Evento ${eventType} simulado: alertas EMAIL y SMS generadas.`
      );
      onClose();
    } catch (err: any) {
      if (err instanceof PaymentRequiredError) {
        onClose();
        onPaymentRequired?.();
        return;
      }
      setError(err?.message || 'Error al simular el evento.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onClose={loading ? undefined : onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <BoltIcon color="primary" />
          <div>
            <Typography variant="h6" fontWeight={800} color="secondary.main">
              Simular Evento en Tiempo Real
            </Typography>
            {flightLabel && (
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                {flightLabel}
              </Typography>
            )}
          </div>
        </Stack>
        <IconButton onClick={onClose} disabled={loading} size="small">
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <form onSubmit={handleSubmit}>
        <DialogContent dividers>
          <Stack spacing={2.25}>
            {error && (
              <Alert severity="error" sx={{ borderRadius: 2 }}>
                {error}
              </Alert>
            )}

            <FormControl fullWidth size="small">
              <InputLabel id="simulate-event-type-label">Tipo de evento</InputLabel>
              <Select
                labelId="simulate-event-type-label"
                label="Tipo de evento"
                value={eventType}
                onChange={(e) => setEventType(e.target.value as SimulationEventType)}
              >
                {EVENT_OPTIONS.map((opt) => (
                  <MenuItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {selectedOption && (
              <Typography variant="caption" color="text.secondary">
                {selectedOption.description}
              </Typography>
            )}

            {needsGateFields && (
              <Stack direction="row" spacing={1.5}>
                <TextField
                  label="Nueva Puerta"
                  size="small"
                  fullWidth
                  value={newGate}
                  onChange={(e) => setNewGate(e.target.value)}
                  placeholder="B14"
                />
                <TextField
                  label="Terminal"
                  size="small"
                  fullWidth
                  value={newTerminal}
                  onChange={(e) => setNewTerminal(e.target.value)}
                  placeholder="T2"
                />
              </Stack>
            )}
          </Stack>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="contained"
            color="primary"
            disabled={loading}
            startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <BoltIcon />}
            sx={{ fontWeight: 700 }}
          >
            {loading ? 'Simulando...' : 'Disparar alerta'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};

export default SimulateEventModal;

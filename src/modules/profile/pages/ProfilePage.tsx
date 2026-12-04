import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Container,
  Grid,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import PhoneIphoneIcon from '@mui/icons-material/PhoneIphone';
import FlightTakeoffIcon from '@mui/icons-material/FlightTakeoff';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import TrackChangesIcon from '@mui/icons-material/TrackChanges';
import SaveIcon from '@mui/icons-material/Save';
import { authService } from '@/services/authService';
import { userService } from '@/services/userService';
import { UserMeProfile } from '@/types/user.types';

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const isAuthenticated = authService.isAuthenticated();
  const currentUser = authService.getCurrentUser();

  const [profile, setProfile] = useState<UserMeProfile | null>(null);
  const [phone, setPhone] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    if (!authService.isAuthenticated()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await userService.getMe();
      setProfile(data);
      setPhone(data.phone || '');
    } catch (err: any) {
      setError(err?.message || 'No se pudo cargar tu perfil.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSavePhone = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = phone.trim();
    if (!cleaned) {
      setError('Ingresa un número de celular válido (ej. +51987654321).');
      return;
    }
    if (!/^\+?[0-9]{7,15}$/.test(cleaned.replace(/\s+/g, ''))) {
      setError('Formato inválido. Usa formato internacional como +51987654321.');
      return;
    }

    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const updated = await userService.updatePhone(cleaned.replace(/\s+/g, ''));
      setProfile(updated);
      setPhone(updated?.phone ?? cleaned);
      setSuccessMsg('Número celular actualizado correctamente. Las alertas SMS llegarán a este número.');
    } catch (err: any) {
      setError(err?.message || 'No se pudo actualizar el número celular.');
    } finally {
      setSaving(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <Box sx={{ minHeight: '80vh', bgcolor: 'background.default', py: 8 }}>
        <Container maxWidth="sm">
          <Paper sx={{ p: 4, textAlign: 'center', borderRadius: 4 }}>
            <AccountCircleIcon sx={{ fontSize: 56, color: 'primary.main', mb: 1 }} />
            <Typography variant="h4" fontWeight={800} color="secondary.main" gutterBottom>
              Inicia sesión para ver tu perfil
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Administra tu correo y número celular para recibir alertas de vuelo en tiempo real.
            </Typography>
            <Button variant="contained" color="primary" onClick={() => navigate('/login')}>
              Iniciar sesión
            </Button>
          </Paper>
        </Container>
      </Box>
    );
  }

  return (
    <Box sx={{ minHeight: '85vh', bgcolor: 'background.default', py: { xs: 4, md: 6 } }}>
      <Container maxWidth="md">
        <Stack spacing={3.5}>
          {/* Header */}
          <Stack direction="row" spacing={1.5} alignItems="center">
            <AccountCircleIcon color="primary" sx={{ fontSize: 40 }} />
            <Box>
              <Typography variant="h1" sx={{ fontSize: { xs: '1.7rem', md: '2rem' }, color: 'secondary.main' }}>
                Mi Perfil y Alertas
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {currentUser?.firstName ? `${currentUser.firstName} ${currentUser.lastName || ''}` : 'Cuenta ChasquiFly'}
              </Typography>
            </Box>
          </Stack>

          {error && (
            <Alert severity="error" onClose={() => setError(null)} sx={{ borderRadius: 2 }}>
              {error}
            </Alert>
          )}
          {successMsg && (
            <Alert severity="success" onClose={() => setSuccessMsg(null)} sx={{ borderRadius: 2 }}>
              {successMsg}
            </Alert>
          )}

          {loading ? (
            <Stack spacing={2}>
              <Grid container spacing={2}>
                {[1, 2, 3].map((i) => (
                  <Grid item xs={12} sm={4} key={i}>
                    <Skeleton variant="rounded" height={110} sx={{ borderRadius: 3 }} />
                  </Grid>
                ))}
              </Grid>
              <Skeleton variant="rounded" height={240} sx={{ borderRadius: 3 }} />
            </Stack>
          ) : (
            <>
              {/* KPIs del usuario */}
              <Grid container spacing={2}>
                <Grid item xs={12} sm={4}>
                  <Card variant="outlined" sx={{ borderRadius: 3 }}>
                    <CardContent>
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <FlightTakeoffIcon color="primary" />
                        <Box>
                          <Typography variant="h4" fontWeight={800} color="secondary.main">
                            {profile?.savedTripsCount ?? 0}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" fontWeight={600}>
                            Viajes guardados
                          </Typography>
                        </Box>
                      </Stack>
                    </CardContent>
                  </Card>
                </Grid>

                <Grid item xs={12} sm={4}>
                  <Card variant="outlined" sx={{ borderRadius: 3 }}>
                    <CardContent>
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <TrackChangesIcon color="success" />
                        <Box>
                          <Typography variant="h4" fontWeight={800} color="secondary.main">
                            {profile?.activeTrackedTripsCount ?? 0}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" fontWeight={600}>
                            Seguimientos activos
                          </Typography>
                        </Box>
                      </Stack>
                    </CardContent>
                  </Card>
                </Grid>

                <Grid item xs={12} sm={4}>
                  <Card variant="outlined" sx={{ borderRadius: 3 }}>
                    <CardContent>
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <NotificationsActiveIcon color="warning" />
                        <Box>
                          <Typography variant="h4" fontWeight={800} color="secondary.main">
                            {profile?.unreadAlertsCount ?? 0}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" fontWeight={600}>
                            Alertas sin leer
                          </Typography>
                        </Box>
                      </Stack>
                    </CardContent>
                  </Card>
                </Grid>
              </Grid>

              {/* Formulario de Contacto y Celular SMS */}
              <Paper sx={{ p: { xs: 2.5, md: 3.5 }, borderRadius: 3 }}>
                <form onSubmit={handleSavePhone}>
                  <Stack spacing={2.5}>
                    <Typography variant="h5" fontWeight={800} color="secondary.main">
                      Canales de Notificación
                    </Typography>

                    <TextField
                      label="Correo electrónico registrado"
                      value={profile?.email || currentUser?.email || ''}
                      InputProps={{
                        readOnly: true,
                        startAdornment: <EmailOutlinedIcon sx={{ mr: 1, color: 'text.secondary' }} />,
                      }}
                      disabled
                      fullWidth
                      size="small"
                    />

                    <Box>
                      <TextField
                        label="Celular para alertas SMS"
                        placeholder="+51987654321"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        InputProps={{
                          startAdornment: <PhoneIphoneIcon sx={{ mr: 1, color: 'primary.main' }} />,
                        }}
                        helperText="Ingresa tu número con código de país (ej. +51987654321) para recibir alertas SMS en tiempo real."
                        fullWidth
                        size="small"
                      />
                    </Box>

                    <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1.5}>
                      <Button
                        variant="outlined"
                        color="secondary"
                        onClick={() => navigate('/mis-vuelos')}
                        sx={{ fontWeight: 700 }}
                      >
                        Ir a Mis Vuelos
                      </Button>
                      <Button
                        type="submit"
                        variant="contained"
                        color="primary"
                        disabled={saving}
                        startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
                        sx={{ fontWeight: 700, px: 3 }}
                      >
                        {saving ? 'Guardando...' : 'Guardar celular'}
                      </Button>
                    </Stack>
                  </Stack>
                </form>
              </Paper>
            </>
          )}
        </Stack>
      </Container>
    </Box>
  );
};

export default ProfilePage;

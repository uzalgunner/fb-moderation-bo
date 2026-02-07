import React, { useState } from 'react';
import { Box, Button, Container, Paper, Typography, CircularProgress, Alert } from '@mui/material';
import FacebookIcon from '@mui/icons-material/Facebook';
import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5001/api';

/**
 * Login Component
 * Handles Facebook OAuth authentication
 */
function Login() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleFacebookLogin = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Call mock login endpoint to get a valid JWT token
      const response = await axios.post(`${API_URL}/auth/mock-login`);
      
      if (response.data.success) {
        // Store the valid token
        localStorage.setItem('token', response.data.data.token);
        // Redirect to dashboard
        window.location.href = '/dashboard';
      } else {
        setError('Login failed. Please try again.');
      }
    } catch (err) {
      console.error('Login error:', err);
      setError(err.response?.data?.message || 'Failed to connect to server. Make sure the backend is running.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      }}
    >
      <Container maxWidth="sm">
        <Paper
          elevation={3}
          sx={{
            p: 4,
            textAlign: 'center',
            borderRadius: 2,
          }}
        >
          <Typography variant="h4" component="h1" gutterBottom fontWeight="bold">
            Facebook Moderation Bot
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
            AI-powered comment moderation for your Facebook pages
          </Typography>
          
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          
          <Button
            variant="contained"
            size="large"
            startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <FacebookIcon />}
            onClick={handleFacebookLogin}
            disabled={loading}
            sx={{
              backgroundColor: '#1877f2',
              '&:hover': {
                backgroundColor: '#166fe5',
              },
              py: 1.5,
              px: 4,
              fontSize: '1.1rem',
            }}
          >
            {loading ? 'Logging in...' : 'Login with Facebook'}
          </Button>
          
          <Typography variant="caption" display="block" sx={{ mt: 3 }} color="text.secondary">
            By logging in, you agree to our terms and conditions
          </Typography>
        </Paper>
      </Container>
    </Box>
  );
}

export default Login;

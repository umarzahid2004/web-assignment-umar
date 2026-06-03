// App State
let accessToken = null;
let tokenExpiryTimer = null;
let tokenExpirationTimestamp = null; // Milliseconds timestamp of expiration

// DOM Elements
const authEmailInput = document.getElementById('auth-email');
const authPasswordInput = document.getElementById('auth-password');
const btnLogin = document.getElementById('btn-login');
const btnLogout = document.getElementById('btn-logout');
const loginForm = document.getElementById('login-form');
const sessionBadge = document.getElementById('session-badge');
const accessTokenRaw = document.getElementById('access-token-raw');
const btnExpireToken = document.getElementById('btn-expire-token');
const btnTamperToken = document.getElementById('btn-tamper-token');
const btnSilentRefresh = document.getElementById('btn-silent-refresh');
const tokenTimerText = document.getElementById('token-timer-text');
const tokenTimerBar = document.getElementById('token-timer-bar');
const jwtPayloadDecoded = document.getElementById('jwt-payload-decoded');
const btnCallFree = document.getElementById('btn-call-free');
const btnCallPremium = document.getElementById('btn-call-premium');
const premiumPrompt = document.getElementById('premium-prompt');
const btnCallPurge = document.getElementById('btn-call-purge');
const responseStatusCode = document.getElementById('response-status-code');
const responseTime = document.getElementById('response-time');
const apiResponseJson = document.getElementById('api-response-json');
const logsStream = document.getElementById('logs-stream');
const btnClearLogs = document.getElementById('btn-clear-logs');
const profileButtons = document.querySelectorAll('.profile-btn');

// Console Logging Helpers
const logToConsole = (message, type = 'system') => {
  const entry = document.createElement('div');
  entry.className = `log-entry log-${type}`;
  
  const timestamp = new Date().toLocaleTimeString([], { hour12: false });
  entry.textContent = `[${timestamp}] ${message}`;
  
  logsStream.appendChild(entry);
  logsStream.scrollTop = logsStream.scrollHeight;
};

// Clear Console
btnClearLogs.addEventListener('click', () => {
  logsStream.innerHTML = '';
  logToConsole('Console cleared.', 'system');
});

// Profile Selection Presets
profileButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    const email = btn.getAttribute('data-email');
    const password = btn.getAttribute('data-password');
    
    authEmailInput.value = email;
    authPasswordInput.value = password;
    
    logToConsole(`Loaded preset credentials for ${email.split('@')[0]}`, 'info');
  });
});

// Decode JWT Client-Side (Base64 URL Decoder)
const parseJwt = (token) => {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      window.atob(base64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch (err) {
    return null;
  }
};

// Update Session UI
const updateSessionUI = (userRole) => {
  if (userRole) {
    sessionBadge.textContent = userRole.replace('_', ' ');
    sessionBadge.className = `badge badge-${userRole.toLowerCase().replace('_', '-')}`;
    btnLogout.disabled = false;
    btnLogin.disabled = true;
    btnExpireToken.disabled = false;
    btnTamperToken.disabled = false;
  } else {
    sessionBadge.textContent = 'Unauthenticated';
    sessionBadge.className = 'badge badge-inactive';
    btnLogout.disabled = true;
    btnLogin.disabled = false;
    btnExpireToken.disabled = true;
    btnTamperToken.disabled = true;
    
    // Clear display text
    accessTokenRaw.textContent = 'No active session. Authenticate to generate token.';
    jwtPayloadDecoded.textContent = JSON.stringify({ status: 'No active session' }, null, 2);
    tokenTimerText.textContent = 'No active token';
    tokenTimerBar.style.width = '0%';
  }
};

// Token Timer Expiry Manager
const startTokenTimer = (expTimestamp) => {
  if (tokenExpiryTimer) clearInterval(tokenExpiryTimer);
  
  tokenExpirationTimestamp = expTimestamp * 1000; // convert to ms
  const totalDuration = tokenExpirationTimestamp - Date.now();
  
  const updateTimer = () => {
    const timeLeft = tokenExpirationTimestamp - Date.now();
    
    if (timeLeft <= 0) {
      clearInterval(tokenExpiryTimer);
      tokenTimerText.textContent = 'Token Expired (0.0s)';
      tokenTimerBar.style.width = '0%';
      tokenTimerBar.style.backgroundColor = 'var(--accent-red)';
      logToConsole('Access Token lifetime has expired locally.', 'warn');
      return;
    }
    
    const percentLeft = (timeLeft / totalDuration) * 100;
    const secondsLeft = (timeLeft / 1000).toFixed(1);
    
    tokenTimerText.textContent = `Expires in ${secondsLeft}s`;
    tokenTimerBar.style.width = `${percentLeft}%`;
    
    // Dynamically color bar based on urgency
    if (percentLeft > 50) {
      tokenTimerBar.style.backgroundColor = 'var(--accent-cyan)';
    } else if (percentLeft > 15) {
      tokenTimerBar.style.backgroundColor = 'var(--accent-orange)';
    } else {
      tokenTimerBar.style.backgroundColor = 'var(--accent-red)';
    }
  };
  
  updateTimer();
  tokenExpiryTimer = setInterval(updateTimer, 1000);
};

// Handle Successful Login / Token Refresh
const handleNewToken = (token) => {
  accessToken = token;
  accessTokenRaw.textContent = token;
  
  const payload = parseJwt(token);
  if (payload) {
    jwtPayloadDecoded.textContent = JSON.stringify(payload, null, 2);
    updateSessionUI(payload.role);
    startTokenTimer(payload.exp);
  }
};

// Fetch wrapper with automatic Refresh Token Silent Interception
const secureRequest = async (url, options = {}) => {
  const startTime = Date.now();
  
  // 1. Pre-flight Check: Has the access token expired locally?
  if (accessToken && tokenExpirationTimestamp && Date.now() >= tokenExpirationTimestamp) {
    logToConsole('Local pre-flight check: Access Token has expired. Intercepting and performing silent refresh...', 'info');
    const refreshSuccess = await performSilentRefresh();
    if (!refreshSuccess) {
      logToConsole('Silent refresh failed during interception. Cancelling request.', 'error');
      throw new Error('Authentication expired');
    }
  }

  // 2. Attach Authorization Header
  options.headers = options.headers || {};
  if (accessToken) {
    options.headers['Authorization'] = `Bearer ${accessToken}`;
  }

  logToConsole(`Sending ${options.method || 'GET'} request to ${url}...`, 'network');

  try {
    const response = await fetch(url, options);
    const endTime = Date.now();
    
    responseStatusCode.textContent = `${response.status} ${response.statusText}`;
    responseTime.textContent = `${endTime - startTime}ms`;
    
    // Handle 401 Unauthorized status (e.g. token expired, or token corrupted on server)
    if (response.status === 401) {
      logToConsole(`Server returned 401 Unauthorized for ${url}`, 'warn');
      const responseData = await response.json();
      apiResponseJson.textContent = JSON.stringify(responseData, null, 2);
      
      // If error message indicates token expiration, attempt recovery via silent refresh
      if (responseData.error && responseData.error.includes('expired')) {
        logToConsole('Detected server-side token expiration. Retrying via silent refresh...', 'info');
        const refreshSuccess = await performSilentRefresh();
        if (refreshSuccess) {
          logToConsole('Silent refresh succeeded. Retrying original request...', 'info');
          // Retry the request with new access token
          options.headers['Authorization'] = `Bearer ${accessToken}`;
          return await secureRequest(url, options);
        }
      }
      return responseData;
    }

    const responseData = await response.json();
    apiResponseJson.textContent = JSON.stringify(responseData, null, 2);

    if (response.ok) {
      logToConsole(`Request to ${url} succeeded [${response.status}]`, 'success');
    } else {
      logToConsole(`Request to ${url} failed [${response.status}]: ${responseData.error || 'Unknown error'}`, 'error');
    }
    
    return responseData;
  } catch (err) {
    const endTime = Date.now();
    responseTime.textContent = `${endTime - startTime}ms`;
    responseStatusCode.textContent = 'Network Error';
    apiResponseJson.textContent = JSON.stringify({ error: err.message }, null, 2);
    logToConsole(`Network connection failed: ${err.message}`, 'error');
    throw err;
  }
};

// Silent Refresh Session (/api/auth/refresh)
const performSilentRefresh = async () => {
  logToConsole('Requesting silent token refresh from server...', 'network');
  try {
    const response = await fetch('/api/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });

    if (response.ok) {
      const data = await response.json();
      logToConsole('Silent refresh succeeded. New Access Token issued.', 'success');
      handleNewToken(data.accessToken);
      return true;
    } else {
      const data = await response.json().catch(() => ({}));
      logToConsole(`Silent refresh failed [${response.status}]: ${data.error || 'Session invalid'}`, 'error');
      // Session has completely expired or refresh token is revoked
      accessToken = null;
      tokenExpirationTimestamp = null;
      if (tokenExpiryTimer) clearInterval(tokenExpiryTimer);
      updateSessionUI(null);
      return false;
    }
  } catch (err) {
    logToConsole(`Silent refresh connection failed: ${err.message}`, 'error');
    return false;
  }
};

// Login Action
loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const email = authEmailInput.value;
  const password = authPasswordInput.value;
  
  logToConsole(`Initiating login for ${email}...`, 'network');
  
  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email, password })
    });
    
    const data = await response.json();
    
    if (response.ok) {
      logToConsole('Login successful.', 'success');
      handleNewToken(data.accessToken);
    } else {
      logToConsole(`Login failed [${response.status}]: ${data.error}`, 'error');
      responseStatusCode.textContent = `${response.status} ${response.statusText}`;
      apiResponseJson.textContent = JSON.stringify(data, null, 2);
    }
  } catch (err) {
    logToConsole(`Login connection failed: ${err.message}`, 'error');
  }
});

// Logout Action
btnLogout.addEventListener('click', async () => {
  logToConsole('Initiating logout session...', 'network');
  try {
    const response = await fetch('/api/auth/logout', {
      method: 'POST'
    });
    
    if (response.ok) {
      logToConsole('Logout completed. Local session cleared.', 'success');
    } else {
      logToConsole('Logout request failed, cleaning local session anyway.', 'warn');
    }
  } catch (err) {
    logToConsole(`Logout request failed: ${err.message}, clearing local session`, 'warn');
  } finally {
    // Always clear client-side state
    accessToken = null;
    tokenExpirationTimestamp = null;
    if (tokenExpiryTimer) clearInterval(tokenExpiryTimer);
    updateSessionUI(null);
    apiResponseJson.textContent = JSON.stringify({ status: 'Awaiting sandbox request...' }, null, 2);
    responseStatusCode.textContent = '-';
  }
});

// Force Expire Token (Client-side simulation)
btnExpireToken.addEventListener('click', () => {
  if (!accessToken) return;
  
  // Set expiration timestamp to 1 second in the past
  tokenExpirationTimestamp = Date.now() - 1000;
  
  logToConsole('Simulated: Access token set to expired state locally. Next sandbox call will trigger silent refresh.', 'warn');
  
  tokenTimerText.textContent = 'Token Expired (Simulated)';
  tokenTimerBar.style.width = '0%';
  tokenTimerBar.style.backgroundColor = 'var(--accent-red)';
});

// Tamper with Token (Corrupt signature)
btnTamperToken.addEventListener('click', () => {
  if (!accessToken) return;
  
  // Append invalid characters to corrupt signature verification
  accessToken = accessToken + 'invalidSignatureCode';
  accessTokenRaw.textContent = accessToken;
  
  logToConsole('Simulated: Access token signature corrupted. Server will reject this token with signature invalidation.', 'warn');
});

// Manual Silent Refresh Trigger
btnSilentRefresh.addEventListener('click', async () => {
  await performSilentRefresh();
});

// API Endpoint Test Execution
btnCallFree.addEventListener('click', () => {
  secureRequest('/api/ai/free-model', { method: 'GET' });
});

btnCallPremium.addEventListener('click', () => {
  const promptValue = premiumPrompt.value || 'Optimize neural architecture for low latency.';
  secureRequest('/api/ai/premium-model', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: promptValue })
  });
});

btnCallPurge.addEventListener('click', () => {
  secureRequest('/api/ai/purge-cache', { method: 'DELETE' });
});

import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { authApi } from '../../api/auth.api';
import { tokenStore } from '../../api/tokenStore';
import { User } from '../../types';

interface AuthState {
  user: User | null;
  status: 'idle' | 'loading' | 'authenticated' | 'unauthenticated';
  error: string | null;
}

const initialState: AuthState = {
  user: null,
  status: 'idle',
  error: null,
};

function extractErrorMessage(err: unknown): string {
  if (err && typeof err === 'object' && 'response' in err) {
    const response = (err as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return 'Something went wrong. Please try again.';
}

export const registerThunk = createAsyncThunk(
  'auth/register',
  async (input: { email: string; username: string; password: string; displayName: string }, { rejectWithValue }) => {
    try {
      const { user, accessToken } = await authApi.register(input);
      tokenStore.set(accessToken);
      return user;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  }
);

export const loginThunk = createAsyncThunk(
  'auth/login',
  async (input: { email: string; password: string; rememberMe?: boolean }, { rejectWithValue }) => {
    try {
      const { user, accessToken } = await authApi.login(input);
      tokenStore.set(accessToken);
      return user;
    } catch (err) {
      return rejectWithValue(extractErrorMessage(err));
    }
  }
);

// Attempts to silently restore a session on app boot using the httpOnly
// refresh cookie. Resolves to `null` rather than rejecting on failure, since
// "not logged in" is an expected outcome here, not an error state.
export const bootstrapSessionThunk = createAsyncThunk('auth/bootstrap', async () => {
  try {
    const { user, accessToken } = await authApi.refresh();
    tokenStore.set(accessToken);
    return user;
  } catch {
    return null;
  }
});

export const logoutThunk = createAsyncThunk('auth/logout', async () => {
  await authApi.logout();
  tokenStore.set(null);
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setUserOnlineStatus(state, action: PayloadAction<{ userId: string; isOnline: boolean }>) {
      if (state.user?.id === action.payload.userId) {
        state.user.isOnline = action.payload.isOnline;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(registerThunk.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(registerThunk.fulfilled, (state, action) => {
        state.status = 'authenticated';
        state.user = action.payload;
      })
      .addCase(registerThunk.rejected, (state, action) => {
        state.status = 'unauthenticated';
        state.error = (action.payload as string) ?? 'Registration failed';
      })
      .addCase(loginThunk.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loginThunk.fulfilled, (state, action) => {
        state.status = 'authenticated';
        state.user = action.payload;
      })
      .addCase(loginThunk.rejected, (state, action) => {
        state.status = 'unauthenticated';
        state.error = (action.payload as string) ?? 'Login failed';
      })
      .addCase(bootstrapSessionThunk.pending, (state) => {
        state.status = 'loading';
      })
      .addCase(bootstrapSessionThunk.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = action.payload ? 'authenticated' : 'unauthenticated';
      })
      .addCase(logoutThunk.fulfilled, (state) => {
        state.user = null;
        state.status = 'unauthenticated';
      });
  },
});

export const { setUserOnlineStatus } = authSlice.actions;
export default authSlice.reducer;

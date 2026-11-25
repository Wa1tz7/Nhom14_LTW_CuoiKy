import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import apiClient from '../services/apiClient';

const fetchAllPages = async (endpoint) => {
  const all = [];
  for (let page = 1; page <= 200; page += 1) {
    const separator = endpoint.includes('?') ? '&' : '?';
    const response = await apiClient(`${endpoint}${separator}page=${page}&limit=100`);
    if (!Array.isArray(response?.data)) {
      throw new Error('API trả về danh sách không hợp lệ');
    }
    all.push(...response.data);
    const totalPages = Number(response.totalPages);
    if (Number.isInteger(totalPages) && totalPages >= 0) {
      if (page >= totalPages) return all;
    } else if (response.data.length < 100) {
      return all;
    }
  }
  throw new Error('Dữ liệu quá lớn, cần bổ sung bộ lọc/phân trang');
};

export const loadReadingsSheet = createAsyncThunk(
  'readings/loadSheet',
  async (month, { rejectWithValue }) => {
    try {
      const [rooms, agreements, history] = await Promise.all([
        fetchAllPages('/rooms'),
        fetchAllPages('/agreements'),
        fetchAllPages('/readings')
      ]);
      return { month, rooms, agreements, history };
    } catch (error) {
      return rejectWithValue(error.message || 'Không tải được bảng chỉ số');
    }
  }
);

export const saveBulkReadings = createAsyncThunk(
  'readings/saveBulk',
  async ({ month, readings }, { rejectWithValue }) => {
    try {
      return await apiClient('/readings/bulk', {
        method: 'POST',
        body: JSON.stringify({ month, readings })
      });
    } catch (error) {
      return rejectWithValue(error.message || 'Không lưu được chỉ số');
    }
  }
);

const readingsSlice = createSlice({
  name: 'readings',
  initialState: {
    month: '',
    rooms: [],
    agreements: [],
    history: [],
    loading: false,
    saving: false,
    error: null,
    saveResult: null,
    currentRequestId: null
  },
  reducers: {
    clearReadingsStatus(state) {
      state.error = null;
      state.saveResult = null;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadReadingsSheet.pending, (state, action) => {
        state.loading = true;
        state.error = null;
        state.currentRequestId = action.meta.requestId;
      })
      .addCase(loadReadingsSheet.fulfilled, (state, action) => {
        if (state.currentRequestId !== action.meta.requestId) return;
        Object.assign(state, action.payload);
        state.loading = false;
        state.currentRequestId = null;
      })
      .addCase(loadReadingsSheet.rejected, (state, action) => {
        if (state.currentRequestId !== action.meta.requestId) return;
        state.loading = false;
        state.currentRequestId = null;
        state.error = action.payload || 'Không tải được dữ liệu';
      })
      .addCase(saveBulkReadings.pending, (state) => {
        state.saving = true;
        state.error = null;
        state.saveResult = null;
      })
      .addCase(saveBulkReadings.fulfilled, (state, action) => {
        state.saving = false;
        state.saveResult = action.payload;
      })
      .addCase(saveBulkReadings.rejected, (state, action) => {
        state.saving = false;
        state.error = action.payload || 'Không lưu được chỉ số';
      });
  }
});

export const { clearReadingsStatus } = readingsSlice.actions;
export default readingsSlice.reducer;

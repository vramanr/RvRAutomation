import { createContext, useContext, useReducer } from 'react';

const initialState = {
  provider: localStorage.getItem('llm_provider') || 'anthropic',
  apiKey: localStorage.getItem('api_key') || '',
  model: localStorage.getItem('llm_model') || 'claude-sonnet-4-6',
  apiValid: null,

  url: '',
  steps: [{ id: crypto.randomUUID(), text: '' }],
  headless: false,
  maxRetries: 2,

  activeStep: 0,
  runId: null,
  running: false,
  logs: [],
  progress: 0,
  report: null,

  aiGenerating: false,
  settingsOpen: false,
};

function reducer(state, action) {
  switch (action.type) {
    case 'SET_PROVIDER':
      localStorage.setItem('llm_provider', action.payload);
      return { ...state, provider: action.payload, apiValid: null };
    case 'SET_API_KEY':
      localStorage.setItem('api_key', action.payload);
      return { ...state, apiKey: action.payload, apiValid: null };
    case 'SET_MODEL':
      localStorage.setItem('llm_model', action.payload);
      return { ...state, model: action.payload };
    case 'SET_API_VALID':
      return { ...state, apiValid: action.payload };
    case 'SET_URL':
      return { ...state, url: action.payload };
    case 'SET_STEPS':
      return { ...state, steps: action.payload };
    case 'SET_HEADLESS':
      return { ...state, headless: action.payload };
    case 'SET_MAX_RETRIES':
      return { ...state, maxRetries: action.payload };
    case 'SET_ACTIVE_STEP':
      return { ...state, activeStep: action.payload };
    case 'SET_SETTINGS_OPEN':
      return { ...state, settingsOpen: action.payload };
    case 'START_RUN':
      return { ...state, runId: action.payload, running: true, logs: [], progress: 0, report: null, activeStep: 1 };
    case 'ADD_LOG':
      return { ...state, logs: [...state.logs, action.payload] };
    case 'UPDATE_LOG': {
      const logs = state.logs.map(l => l.id === action.payload.id ? { ...l, ...action.payload } : l);
      return { ...state, logs };
    }
    case 'SET_PROGRESS':
      return { ...state, progress: action.payload };
    case 'SET_REPORT':
      return { ...state, report: action.payload, running: false };
    case 'SET_RUNNING':
      return { ...state, running: action.payload };
    case 'RUN_ERROR':
      return { ...state, running: false };
    case 'SET_AI_GENERATING':
      return { ...state, aiGenerating: action.payload };
    case 'RESET_RUN':
      return { ...state, runId: null, running: false, logs: [], progress: 0, report: null };
    default:
      return state;
  }
}

const StoreContext = createContext();

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  return (
    <StoreContext.Provider value={{ state, dispatch }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  return useContext(StoreContext);
}

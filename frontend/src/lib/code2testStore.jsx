import { createContext, useContext, useReducer, useCallback } from 'react';

const initialState = {
  projects: [],
  activeProject: null,
  activeStep: 0, // 0=Upload, 1=Analyze, 2=Review, 3=Export

  uploading: false,
  analyzing: false,
  generating: false,
  exporting: false,

  pollTimer: null,
};

function reducer(state, action) {
  switch (action.type) {
    case 'SET_PROJECTS':
      return { ...state, projects: action.payload };
    case 'SET_ACTIVE_PROJECT':
      return { ...state, activeProject: action.payload };
    case 'UPDATE_ACTIVE_PROJECT':
      return {
        ...state,
        activeProject: state.activeProject
          ? { ...state.activeProject, ...action.payload }
          : action.payload,
      };
    case 'SET_ACTIVE_STEP':
      return { ...state, activeStep: action.payload };
    case 'SET_UPLOADING':
      return { ...state, uploading: action.payload };
    case 'SET_ANALYZING':
      return { ...state, analyzing: action.payload };
    case 'SET_GENERATING':
      return { ...state, generating: action.payload };
    case 'SET_EXPORTING':
      return { ...state, exporting: action.payload };
    case 'SET_POLL_TIMER':
      return { ...state, pollTimer: action.payload };
    case 'CLEAR_PROJECT':
      return { ...state, activeProject: null, activeStep: 0 };
    default:
      return state;
  }
}

const Code2TestStoreContext = createContext();

export function Code2TestStoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  const pollProject = useCallback((projectId, dispatch) => {
    const intervalId = setInterval(async () => {
      try {
        const res = await fetch(`/api/code2test/projects/${projectId}`);
        const data = await res.json();
        dispatch({ type: 'UPDATE_ACTIVE_PROJECT', payload: data });

        if (!['analyzing', 'generating'].includes(data.status)) {
          clearInterval(intervalId);
          dispatch({ type: 'SET_POLL_TIMER', payload: null });
          dispatch({ type: 'SET_ANALYZING', payload: false });
          dispatch({ type: 'SET_GENERATING', payload: false });
        }
      } catch {
        clearInterval(intervalId);
        dispatch({ type: 'SET_POLL_TIMER', payload: null });
      }
    }, 2000);
    return intervalId;
  }, []);

  return (
    <Code2TestStoreContext.Provider value={{ state, dispatch, pollProject }}>
      {children}
    </Code2TestStoreContext.Provider>
  );
}

export function useCode2TestStore() {
  return useContext(Code2TestStoreContext);
}

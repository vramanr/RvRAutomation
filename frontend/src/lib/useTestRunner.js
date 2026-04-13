import { useRef, useCallback } from 'react';
import { useStore } from './store';
import { startTestRun, connectWebSocket, getTestRun } from './api';

export function useTestRunner() {
  const { state, dispatch } = useStore();
  const wsRef = useRef(null);
  const totalRef = useRef(0);
  const doneRef = useRef(0);

  const canRun =
    state.url.trim() &&
    state.steps.some(s => s.text.trim()) &&
    state.apiKey.trim() &&
    state.apiValid === true;

  const run = useCallback(async () => {
    const stepTexts = state.steps.map(s => s.text.trim()).filter(Boolean);
    if (!state.url.trim() || stepTexts.length === 0) return;

    try {
      const { run_id } = await startTestRun({
        url: state.url,
        test_cases: stepTexts.map((text, i) => ({ id: `tc-${i + 1}`, description: text })),
        llm_settings: {
          provider: state.provider,
          api_key: state.apiKey,
          model: state.model,
        },
        headless: state.headless,
        max_retries: state.maxRetries,
      });

      totalRef.current = 0;
      doneRef.current = 0;
      dispatch({ type: 'START_RUN', payload: run_id });

      wsRef.current = connectWebSocket(run_id, (msg) => {
        switch (msg.type) {
          case 'log':
            dispatch({
              type: 'ADD_LOG',
              payload: {
                id: crypto.randomUUID(),
                type: 'log',
                status: 'log',
                content: msg.data.message,
              },
            });
            break;

          case 'step_update': {
            const logId = `step-${msg.data.test_case_id}-${msg.data.step_number}`;
            if (msg.data.status === 'running') {
              totalRef.current++;
              dispatch({
                type: 'ADD_LOG',
                payload: {
                  id: logId,
                  type: 'running',
                  status: 'running',
                  content: msg.data.action,
                  stepNumber: msg.data.step_number,
                  testCaseId: msg.data.test_case_id,
                },
              });
            } else {
              doneRef.current++;
              dispatch({
                type: 'UPDATE_LOG',
                payload: {
                  id: logId,
                  type: msg.data.status,
                  status: msg.data.status,
                  reasoning: msg.data.reasoning,
                },
              });
              if (totalRef.current > 0) {
                dispatch({
                  type: 'SET_PROGRESS',
                  payload: Math.round((doneRef.current / totalRef.current) * 100),
                });
              }
            }
            break;
          }

          case 'run_complete':
            dispatch({ type: 'SET_PROGRESS', payload: 100 });
            getTestRun(run_id).then(r => dispatch({ type: 'SET_REPORT', payload: r }));
            wsRef.current?.close();
            break;

          case 'error':
            dispatch({
              type: 'ADD_LOG',
              payload: {
                id: crypto.randomUUID(),
                type: 'error',
                status: 'error',
                content: msg.data.message,
              },
            });
            dispatch({ type: 'RUN_ERROR' });
            wsRef.current?.close();
            break;
        }
      });
    } catch (e) {
      dispatch({
        type: 'ADD_LOG',
        payload: {
          id: crypto.randomUUID(),
          type: 'error',
          status: 'error',
          content: `Failed to start: ${e.message}`,
        },
      });
      dispatch({ type: 'RUN_ERROR' });
    }
  }, [state, dispatch]);

  return { canRun, run, running: state.running };
}

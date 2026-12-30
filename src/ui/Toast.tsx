import { hideToast, useToast } from './toastStore';

export function Toast() {
  const message = useToast();
  return (
    <div className="toast" role="status">
      {message && (
        <p>
          {message.text}
          {message.action && (
            <button
              type="button"
              onClick={() => {
                message.action?.run();
                hideToast();
              }}
            >
              {message.action.label}
            </button>
          )}
        </p>
      )}
    </div>
  );
}

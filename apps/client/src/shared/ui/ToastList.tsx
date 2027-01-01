import { Toasts, useToasts } from "#shared/toast";

export const ToastList = () => (
  <div aria-live="polite" className="pointer-events-none fixed inset-x-4 top-4 z-10 flex flex-col items-center gap-2">
    {useToasts().map((toast) => (
      <button
        key={toast.id}
        type="button"
        onClick={() => Toasts.dismiss(toast.id)}
        className="pointer-events-auto min-h-12 max-w-md rounded-2xl bg-ink px-5 py-3 text-left font-medium text-base text-white shadow-lg"
      >
        {toast.text}
      </button>
    ))}
  </div>
);

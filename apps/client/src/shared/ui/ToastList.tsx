import { Toasts, useToasts } from "#shared/toast";
import styles from "#shared/ui/ToastList.module.css";

export const ToastList = () => (
  <div aria-live="polite" className={styles.list}>
    {useToasts().map((toast) => (
      <button key={toast.id} type="button" onClick={() => Toasts.dismiss(toast.id)} className={styles.toast}>
        {toast.text}
      </button>
    ))}
  </div>
);

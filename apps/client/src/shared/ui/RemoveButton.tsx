import styles from "#shared/ui/RemoveButton.module.css";

/** A cross at the end of a row. The label says what it removes. */
export const RemoveButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" aria-label={label} onClick={onClick} className={styles.button}>
    <svg aria-hidden="true" viewBox="0 0 16 16" className={styles.cross}>
      <path d="M3 3l10 10M13 3L3 13" />
    </svg>
  </button>
);

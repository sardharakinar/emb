import styles from './ListingSkeleton.module.scss';

export function ListingSkeleton({ rows = 5, grid = false }: { rows?: number; grid?: boolean }) {
  return (
    <div className="page" aria-busy="true">
      <div className={`skeleton ${styles.title}`} />
      <div className={styles.layout}>
        <div className={`skeleton ${styles.side}`} />
        <div className={grid ? 'grid-cards' : styles.list}>
          {Array.from({ length: rows }, (_, i) => <div key={i} className={`skeleton ${styles.item}`} />)}
        </div>
      </div>
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="page" aria-busy="true">
      <div className={`skeleton ${styles.title}`} />
      <div className={styles.layout}>
        <div className={styles.list}>
          <div className={`skeleton ${styles.block}`} />
          <div className={`skeleton ${styles.item}`} />
        </div>
        <div className={`skeleton ${styles.side}`} />
      </div>
    </div>
  );
}

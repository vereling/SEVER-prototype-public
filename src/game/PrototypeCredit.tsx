export function PrototypeCredit() {
  return (
    <p className="sever-prototype-credit">
      <span>A combat prototype for</span>
      <strong>Reckless Roger the Bullet Dodger</strong>
    </p>
  );
}

/** Shared by server-rendered boot and the in-game loading fallback. */
export function BootBrand() {
  return (
    <div className="sever-boot-brand">
      <div className="sever-boot-logo" role="img" aria-label="SEVER" />
      <PrototypeCredit />
    </div>
  );
}
